import { expect, test, type Page } from "@playwright/test";
import { E2E_PASSWORD, E2E_POINTS_STUDENTS } from "./test-data";

const LESSON_PATH = "/learn/e2e-test-course/e2e-test-free-preview";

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

function assertThrowawayDatabase() {
  const connectionString = process.env.DATABASE_URL;
  if (process.env.E2E_TEST_DATABASE !== "1" || !connectionString) {
    throw new Error("Points browser tests require the isolated E2E database.");
  }

  const database = new URL(connectionString);
  if (
    !["localhost", "127.0.0.1"].includes(database.hostname) ||
    database.pathname !== "/bems_e2e_test"
  ) {
    throw new Error("Points browser tests are restricted to the local bems_e2e_test database.");
  }
}

function pointsStudentForPage(page: Page) {
  return page.viewportSize()?.width === 375
    ? E2E_POINTS_STUDENTS.phone
    : E2E_POINTS_STUDENTS.desktop;
}

async function resetPointsActivity(studentEmail: string) {
  assertThrowawayDatabase();
  const { prisma } = await import("../backend/src/lib/prisma");
  try {
    const student = await prisma.user.findUniqueOrThrow({
      where: { email: studentEmail },
      select: { id: true }
    });

    await prisma.userProgress.deleteMany({ where: { userId: student.id } });
    await prisma.userBadge.deleteMany({ where: { userId: student.id } });
    await prisma.notification.deleteMany({ where: { userId: student.id } });
    await prisma.learningEvent.deleteMany({ where: { userId: student.id } });
    // Welcome setup done, so the dashboard doesn't send them to /welcome.
    const onboarded = { goalType: "JOB", weeklyHours: 3, experienceLevel: "BEGINNER", onboardedAt: new Date() };
    await prisma.learningProfile.upsert({
      where: { userId: student.id },
      update: { learningStreak: 0, leaderboardOptOut: false, ...onboarded },
      create: { userId: student.id, ...onboarded }
    });
  } finally {
    await prisma.$disconnect();
  }
}

async function signInAsPointsStudent(page: Page) {
  const student = pointsStudentForPage(page);
  await page.goto("/login");
  await page.getByLabel("Email address *", { exact: true }).fill(student.email);
  await page.getByLabel("Password *", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await page.waitForURL((url) => url.pathname !== "/login");
}

async function expectNoHorizontalOverflow(page: Page, description: string) {
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth
  }));
  expect(dimensions.content, description).toBeLessThanOrEqual(dimensions.viewport);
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

test.describe("points and badges", () => {
  test.beforeEach(async ({ page }) => {
    await resetPointsActivity(pointsStudentForPage(page).email);
  });

  test.afterEach(async ({ page }) => {
    await resetPointsActivity(pointsStudentForPage(page).email);
  });

  test("a student finishes a lesson and sees XP and a new badge", async ({ page }) => {
    await signInAsPointsStudent(page);
    await page.goto(LESSON_PATH);
    await page.getByRole("button", { name: "Mark Complete", exact: true }).click();

    const completedButton = page.getByRole("button", { name: /Completed/ });
    await expect(completedButton).toBeVisible();
    await expect(completedButton).toContainText("+15 XP");

    await page.goto("/dashboard");
    await expect(
      page.getByRole("status").filter({ hasText: "First Step" })
    ).toContainText("First Step");
    await expect(page.getByRole("heading", { name: "Your progress", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Milestone Badges", exact: true })).toBeVisible();
  });

  test("the dashboard shows the progress card and points rules", async ({ page }) => {
    await signInAsPointsStudent(page);
    await page.goto("/dashboard");

    await expect(page.getByRole("heading", { name: "Your progress", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "How points work", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "How points work" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Milestone Badges", exact: true })).toBeVisible();
  });

  test("leaderboard tabs, opt-out, and shortened peer names work", async ({ page }) => {
    const student = pointsStudentForPage(page);
    await signInAsPointsStudent(page);
    await page.goto(LESSON_PATH);
    await page.getByRole("button", { name: "Mark Complete", exact: true }).click();
    await expect(page.getByRole("button", { name: /Completed/ })).toContainText("+15 XP");

    await page.goto("/leaderboard");
    const main = page.getByRole("main");
    const thisMonth = page.getByRole("tab", { name: "This month", exact: true });
    const allTime = page.getByRole("tab", { name: "All time", exact: true });
    await expect(thisMonth).toHaveAttribute("aria-selected", "true");
    await expect(main.getByText("First L.", { exact: true }).first()).toBeVisible();
    await expect(main.getByText(student.name, { exact: false }).first()).toBeVisible();

    await allTime.click();
    await expect(allTime).toHaveAttribute("aria-selected", "true");
    await expect(main.getByText("First L.", { exact: true }).first()).toBeVisible();
    await expect(main.getByText(student.name, { exact: false }).first()).toBeVisible();

    await thisMonth.click();
    const hideSwitch = page.getByRole("switch", {
      name: /Hide me from the leaderboard/
    });
    await hideSwitch.click();
    await expect(hideSwitch).toHaveAttribute("aria-checked", "true");
    await expect(main.getByText(student.name, { exact: false })).toHaveCount(0);
    await expect(main.getByText("First L.", { exact: true }).first()).toBeVisible();
  });
});

// The owner removed the "Why learn with BEMS" section; the hero carousel
// grew to fill the screen below the menu bar instead.
test("the home hero fills the screen and the old features section is gone", async ({
  page
}) => {
  const viewport = page.viewportSize();
  expect([375, 1366]).toContain(viewport?.width);

  await page.goto("/");
  const carousel = page.getByRole("region", { name: "Featured highlights" });
  await expect(carousel).toBeVisible();
  const box = await carousel.boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(viewport!.width < 800 ? 520 : 620);
  await expect(page.getByRole("heading", { name: "Why learn with BEMS", exact: true })).toHaveCount(0);
  await expectNoHorizontalOverflow(page, "home page should fit the viewport");
});
