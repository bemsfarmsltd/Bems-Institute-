import { expect, test, type Page } from "@playwright/test";
import { E2E_PASSWORD, E2E_POINTS_STUDENTS } from "./test-data";

const COURSE_SLUG = "e2e-test-course";
const COURSE_PATH = `/courses/${COURSE_SLUG}`;
const PREVIEW_TITLE = "E2E Free Preview Lesson";
const PREVIEW_PATH = `/learn/${COURSE_SLUG}/e2e-test-free-preview`;
const LOCKED_TITLE = "E2E Enrolled Lesson";
const LOCKED_PATH = `/learn/${COURSE_SLUG}/e2e-test-locked-lesson`;

let pageErrors: string[] = [];
let serverErrors: string[] = [];

function watchPage(page: Page) {
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 500) {
      serverErrors.push(`${response.status()} ${response.url()}`);
    }
  });
}

async function openCourse(page: Page) {
  await page.goto(COURSE_PATH);
  await expect(
    page.getByRole("heading", { name: "E2E Test Course", level: 1, exact: true })
  ).toBeVisible();
}

async function signInAsEnrolledStudent(page: Page) {
  await page.goto("/login");
  await page
    .getByLabel("Email address *", { exact: true })
    .fill(E2E_POINTS_STUDENTS.desktop.email);
  await page.getByLabel("Password *", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await page.waitForURL((url) => url.pathname !== "/login");
}

test.beforeEach(async ({ page }) => {
  pageErrors = [];
  serverErrors = [];
  watchPage(page);
  await page.addInitScript(() => {
    for (const key of ["home", "subscriptions", "course-detail", "dashboard"]) {
      window.localStorage.setItem(`bems_tour_seen_${key}`, "1");
    }
  });
});

test.afterEach(async () => {
  expect(pageErrors, "uncaught page errors").toEqual([]);
  expect(serverErrors, "HTTP 5xx responses").toEqual([]);
});

test("course header, breadcrumbs, tutor link, and empty reviews are correct", async ({
  page
}) => {
  await openCourse(page);

  const breadcrumb = page.getByRole("navigation", { name: "Breadcrumb" });
  await expect(
    breadcrumb.getByRole("link", { name: "Home", exact: true })
  ).toHaveAttribute("href", "/");
  await expect(
    breadcrumb.getByRole("link", { name: "Courses", exact: true })
  ).toHaveAttribute("href", "/courses");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(
    page.getByRole("link", { name: "E2E Tutor", exact: true })
  ).toHaveAttribute("href", "#instructor");

  const header = page.locator("main header");
  await expect(header.getByText(/^\d+\.\d+$/)).toHaveCount(0);
  await expect(header.getByText(/\(\d+ reviews?\)/)).toHaveCount(0);

  const reviews = page.locator("#reviews");
  await reviews.scrollIntoViewIfNeeded();
  await expect(
    reviews.getByRole("heading", { name: "No reviews yet", exact: true })
  ).toBeVisible();
});

test("course section tabs navigate to and identify each section", async ({
  page
}) => {
  await openCourse(page);

  const tabs = page.getByRole("navigation", { name: "Course sections" });
  const sections = [
    { label: "Description", id: "description", heading: "Course description" },
    { label: "Instructor", id: "instructor", heading: "Instructor" },
    { label: "Syllabus", id: "syllabus", heading: "Syllabus" },
    { label: "Reviews", id: "reviews", heading: "Learner reviews" }
  ];

  for (const section of sections) {
    const tab = tabs.getByRole("link", { name: section.label, exact: true });
    await tab.click();
    await page.waitForURL((url) => url.hash === `#${section.id}`);
    await expect(tab).toHaveAttribute("aria-current", "location");
    const target = page.locator(`#${section.id}`);
    await expect(target).toBeInViewport();
    await expect(
      target.getByRole("heading", { name: section.heading, exact: true })
    ).toBeVisible();
  }
});

test("visitor checkout, preview, and share links point to the right destinations", async ({
  page
}) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await openCourse(page);

  const enrolment = page.getByRole("complementary", {
    name: "Enrolment",
    exact: true
  });
  const enrollNow = enrolment.getByRole("link", {
    name: "Enroll now",
    exact: true
  });
  const enrollHref = await enrollNow.getAttribute("href");
  if (!enrollHref) throw new Error("The enrolment link is missing its destination.");
  const enrollUrl = new URL(enrollHref, page.url());
  expect(enrollUrl.pathname).toBe("/subscriptions");
  const courseId = enrollUrl.searchParams.get("course");
  expect(courseId).toBeTruthy();

  const installmentHref = await enrolment
    .getByRole("link", { name: "Pay in 3 parts", exact: true })
    .getAttribute("href");
  if (!installmentHref) {
    throw new Error("The installment link is missing its destination.");
  }
  const installmentUrl = new URL(installmentHref, page.url());
  expect(installmentUrl.pathname).toBe("/subscriptions");
  expect(installmentUrl.searchParams.get("course")).toBe(courseId);
  expect(installmentUrl.searchParams.get("plan")).toBe("installment");

  const shares = [
    { platform: "WhatsApp", host: "wa.me" },
    { platform: "Facebook", host: "www.facebook.com" },
    { platform: "X", host: "x.com" },
    { platform: "LinkedIn", host: "www.linkedin.com" }
  ];
  for (const share of shares) {
    const link = enrolment.getByRole("link", {
      name: `Share on ${share.platform}`,
      exact: true
    });
    await expect(link).toHaveAttribute("target", "_blank");
    const href = await link.getAttribute("href");
    if (!href) throw new Error(`The ${share.platform} share link has no destination.`);
    expect(new URL(href).hostname).toBe(share.host);
  }

  await enrolment.getByRole("button", { name: "Copy link", exact: true }).click();
  await expect(
    enrolment.getByRole("button", { name: "Link copied", exact: true })
  ).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(`https://www.bemsinstitute.com/courses/${COURSE_SLUG}`);

  const previewLink = enrolment.getByRole("link", {
    name: `Play free preview: ${PREVIEW_TITLE}`,
    exact: true
  });
  await expect(previewLink).toHaveAttribute("href", PREVIEW_PATH);
  await previewLink.click();
  await page.waitForURL((url) => url.pathname === PREVIEW_PATH);
  await expect(
    page.getByRole("heading", { name: PREVIEW_TITLE, level: 1, exact: true })
  ).toBeVisible();
});

test("syllabus starts open and its other module works by keyboard", async ({
  page
}) => {
  await openCourse(page);

  const syllabus = page.locator("#syllabus");
  const firstModule = syllabus.getByRole("button", {
    name: /E2E Preview Module/
  });
  const secondModule = syllabus.getByRole("button", {
    name: /E2E Locked Module/
  });
  await expect(firstModule).toHaveAttribute("aria-expanded", "true");
  await expect(secondModule).toHaveAttribute("aria-expanded", "false");

  await secondModule.focus();
  await expect(secondModule).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(secondModule).toHaveAttribute("aria-expanded", "true");
  const previewLink = syllabus.getByRole("link", {
    name: `Watch preview: ${PREVIEW_TITLE}`,
    exact: true
  });
  await expect(previewLink).toHaveAttribute("href", PREVIEW_PATH);
  await expect(
    syllabus.getByRole("link", { name: `Unlock: ${LOCKED_TITLE}`, exact: true })
  ).toHaveAttribute("href", LOCKED_PATH);
  await previewLink.click();
  await page.waitForURL((url) => url.pathname === PREVIEW_PATH);
  await expect(
    page.getByRole("heading", { name: PREVIEW_TITLE, level: 1, exact: true })
  ).toBeVisible();
});

test("enrolled student sees Continue learning instead of the enrolment price", async ({
  page
}) => {
  await signInAsEnrolledStudent(page);
  await openCourse(page);

  const enrolment = page.getByRole("complementary", {
    name: "Enrolment",
    exact: true
  });
  await expect(enrolment.getByText("Enrolled", { exact: true })).toBeVisible();
  await expect(
    enrolment.getByRole("link", { name: "Continue learning", exact: true })
  ).toBeVisible();
  await expect(
    enrolment.getByRole("link", { name: "Enroll now", exact: true })
  ).toHaveCount(0);
  await expect(
    enrolment.getByRole("link", { name: "Pay in 3 parts", exact: true })
  ).toHaveCount(0);
  await expect(enrolment.getByText("one-time", { exact: true })).toHaveCount(0);
});

test("375px course page has no horizontal overflow and keeps Enroll now visible", async ({
  page
}) => {
  test.skip(
    test.info().project.name !== "phone-chromium",
    "The 375px layout check runs in the phone project."
  );

  await openCourse(page);
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth
  }));
  expect(
    dimensions.content,
    "course page should fit a 375px viewport"
  ).toBeLessThanOrEqual(dimensions.viewport);

  const stickyEnrollLink = page
    .getByRole("link", { name: "Enroll now", exact: true })
    .last();
  await expect(stickyEnrollLink).toBeVisible();
  await expect(stickyEnrollLink).toBeInViewport();
});
