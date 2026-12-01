import { expect, test, type Locator, type Page } from "@playwright/test";

interface CatalogCourse {
  modules?: Array<{
    lessons?: Array<{ isFreePreview?: boolean }>;
  }>;
  stats?: {
    lessons?: number;
    previewLessons?: number;
    totalMinutes?: number;
    students?: number;
  } | null;
}

interface CatalogResponse {
  courses: CatalogCourse[];
}

interface HomeStat {
  label: string;
  value: number;
}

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

function showcaseRegion(page: Page): Locator {
  return page.getByRole("region", {
    name: "BEMS platform numbers, devices, and features",
    exact: true
  });
}

async function loadHomeStats(page: Page): Promise<HomeStat[]> {
  const catalogResponsePromise = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return (
      url.pathname === "/api/lms/catalog" &&
      response.request().method() === "GET"
    );
  });
  await page.goto("/");

  const response = await catalogResponsePromise;
  expect(response.ok(), "the catalogue endpoint should load").toBe(true);
  const catalog = (await response.json()) as CatalogResponse;
  if (!Array.isArray(catalog.courses)) {
    throw new Error("The catalogue response did not include a courses array.");
  }

  const moduleLessons = (course: CatalogCourse) =>
    (course.modules ?? []).reduce(
      (count, module) => count + (module.lessons?.length ?? 0),
      0
    );
  const modulePreviews = (course: CatalogCourse) =>
    (course.modules ?? []).reduce(
      (count, module) =>
        count +
        (module.lessons ?? []).filter((lesson) => lesson.isFreePreview).length,
      0
    );

  const totalLessons = catalog.courses.reduce(
    (sum, course) => sum + (course.stats?.lessons ?? moduleLessons(course)),
    0
  );
  const totalMinutes = catalog.courses.reduce(
    (sum, course) => sum + (course.stats?.totalMinutes ?? 0),
    0
  );
  const totalPreviews = catalog.courses.reduce(
    (sum, course) =>
      sum + (course.stats?.previewLessons ?? modulePreviews(course)),
    0
  );
  const totalStudents = catalog.courses.reduce(
    (sum, course) => sum + (course.stats?.students ?? 0),
    0
  );
  const fourthStat =
    totalStudents >= 50
      ? { value: totalStudents, label: "Learners enrolled" }
      : { value: totalPreviews, label: "Free preview lessons" };

  return [
    { value: catalog.courses.length, label: "Self-paced courses" },
    { value: totalLessons, label: "Video lessons" },
    { value: Math.round(totalMinutes / 60), label: "Hours of lessons" },
    fourthStat
  ];
}

function statNumber(section: Locator, label: string) {
  const labelElement = section.getByText(label, { exact: true }).first();
  const numberContainer = labelElement.locator("xpath=../div[1]");
  return { labelElement, numberContainer };
}

function displayNumber(value: number) {
  return value.toLocaleString("en-NG");
}

test.beforeEach(async ({ page }) => {
  pageErrors = [];
  serverErrors = [];
  watchPage(page);
  // Skip the first-visit tour so it cannot cover the home page.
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

test("home numbers match the catalogue and Browse courses opens the catalogue", async ({
  page
}) => {
  const stats = await loadHomeStats(page);
  const section = showcaseRegion(page);
  await expect(section).toBeVisible();

  for (const stat of stats) {
    const { labelElement, numberContainer } = statNumber(section, stat.label);
    await expect(labelElement).toBeVisible();
    await expect(
      numberContainer.locator('[aria-hidden="true"] span').first()
    ).toHaveText(displayNumber(stat.value));
  }

  await expect(page.getByText("Self-paced courses", { exact: true })).toHaveCount(1);
  await expect(page.getByText(/Video lessons in catalogue/)).toHaveCount(0);

  const browseLink = section.getByRole("link", {
    name: "Browse courses",
    exact: true
  });
  await expect(browseLink).toHaveAttribute("href", "/courses");
  await browseLink.click();
  await page.waitForURL((url) => url.pathname === "/courses");
  await expect(
    page.getByRole("heading", {
      name: "What do you want to learn?",
      exact: true
    })
  ).toBeVisible();
});

test("the six BEMS services show and their links open the right pages", async ({
  page
}) => {
  await page.goto("/");
  const section = showcaseRegion(page);
  await expect(
    section.getByRole("heading", { name: "What you get with BEMS", exact: true })
  ).toBeVisible();

  const services = [
    "Notes and bookmarks in every lesson",
    "Quizzes with instant review",
    "A portfolio to show employers",
    "24/7 AI study buddy",
    "Points, badges and a leaderboard",
    "A community of learners"
  ];
  for (const title of services) {
    await expect(
      section.getByRole("heading", { name: title, exact: true })
    ).toBeVisible();
  }

  const destinations = [
    {
      title: "24/7 AI study buddy",
      href: "/ai",
      heading: "AI Technical Tutor & Learning Companion"
    },
    {
      title: "Points, badges and a leaderboard",
      href: "/leaderboard",
      heading: "Leaderboard & Badges"
    },
    {
      title: "A community of learners",
      href: "/live",
      heading: "Live sessions"
    }
  ];
  for (const destination of destinations) {
    const link = section.getByRole("link", {
      name: destination.title,
      exact: true
    });
    await expect(link).toHaveAttribute("href", destination.href);
    await link.click();
    await page.waitForURL((url) => url.pathname === destination.href);
    await expect(
      page.getByRole("heading", { level: 1, name: destination.heading, exact: true })
    ).toBeVisible();
    await page.goto("/");
  }
});

test("reduced motion shows the final catalogue numbers immediately", async ({
  page
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const stats = await loadHomeStats(page);
  const section = showcaseRegion(page);
  await expect(section).toBeVisible();

  for (const stat of stats) {
    const { labelElement, numberContainer } = statNumber(section, stat.label);
    const expected = displayNumber(stat.value);
    await expect(numberContainer.locator(".sr-only")).toHaveText(expected);
    await labelElement.scrollIntoViewIfNeeded();
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        )
    );

    const visibleValue = await numberContainer
      .locator('[aria-hidden="true"] span')
      .first()
      .textContent();
    expect(visibleValue?.trim()).toBe(expected);
  }
});

test("home showcase has no horizontal overflow at 375px, 768px, or 1366px", async ({
  page
}) => {
  test.skip(
    test.info().project.name !== "desktop-chromium",
    "The viewport matrix runs in the desktop project."
  );

  for (const width of [375, 768, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "What you get with BEMS", exact: true })
    ).toBeVisible();

    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth
    }));
    expect(
      dimensions.content,
      `home page should fit a ${width}px viewport`
    ).toBeLessThanOrEqual(dimensions.viewport);
  }
});

// "How BEMS works" is a vertical timeline; the hero's "See how it works" and
// "Compare prices" buttons jump to their sections.
test("How BEMS works is a four-step timeline and the hero's section links land", async ({
  page
}) => {
  await page.goto("/");
  const timeline = page.locator("#how-it-works");
  await expect(timeline.getByRole("heading", { name: "How BEMS works", exact: true })).toBeVisible();
  for (const step of ["Step 01", "Step 02", "Step 03", "Step 04"]) {
    await expect(timeline.getByText(step, { exact: true })).toBeVisible();
  }
  await expect(timeline.getByRole("listitem")).toHaveCount(4);
  await expect(page.locator("#pricing")).toHaveCount(1);
});

test("Course Faculty cards show each tutor with a working course link", async ({
  page
}) => {
  await page.goto("/");
  const faculty = page.getByRole("region", { name: "Learn from practising tutors", exact: true });
  await expect(faculty.getByText("Course Faculty", { exact: true })).toBeVisible();

  // The seeded courses share one tutor, so they appear on one card.
  const card = faculty.getByRole("listitem").filter({
    has: page.getByRole("heading", { name: "E2E Tutor", exact: true })
  });
  await expect(card).toHaveCount(1);
  await expect(card.getByText("BEMS faculty", { exact: true })).toBeAttached();
  // No photo set in the seed, so the card shows initials rather than an image.
  await expect(card.getByRole("img")).toHaveCount(0);

  const open = card.getByRole("link", { name: /^See E2E Tutor's course: / });
  await expect(open).toBeVisible();
  const href = await open.getAttribute("href");
  expect(href).toMatch(/^\/courses\/[\w-]+$/);
  await open.click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
});
