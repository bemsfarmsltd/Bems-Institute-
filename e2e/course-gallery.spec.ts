import { expect, test, type Locator, type Page } from "@playwright/test";

const COURSE_SLUGS = [
  "web-dev",
  "ai-automation",
  "product-design",
  "cybersecurity"
];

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

async function courseTitleFromTile(tile: Locator) {
  const label = await tile.getAttribute("aria-label");
  if (!label?.endsWith(" course")) {
    throw new Error("Course gallery links must have their course title as an accessible label.");
  }
  return label.slice(0, -" course".length);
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

test("the eight gallery tiles link to their matching course pages", async ({ page }) => {
  await page.goto("/");

  const gallery = page.locator("#courses");
  const tiles = gallery.getByRole("link", { name: / course$/ });
  await expect(page.getByRole("heading", { name: "Inside our courses", exact: true })).toBeVisible();
  await expect(tiles).toHaveCount(8);

  const actualHrefs = await tiles.evaluateAll((links) =>
    links.map((link) => link.getAttribute("href")).sort()
  );
  const expectedHrefs = COURSE_SLUGS.flatMap((slug) => [
    `/courses/${slug}`,
    `/courses/${slug}`
  ]).sort();
  expect(actualHrefs).toEqual(expectedHrefs);
});

test("the gallery overlay appears on hover and keyboard focus", async ({ page }) => {
  test.skip(
    test.info().project.name !== "desktop-chromium",
    "Hover and keyboard overlay checks run in the desktop project."
  );

  await page.goto("/");
  const gallery = page.locator("#courses");
  const tile = gallery.locator('a[href="/courses/web-dev"]').first();
  const overlay = tile.locator(":scope > div").last();

  await expect(tile).toBeVisible();
  await expect(overlay).toHaveCSS("opacity", "0");
  await tile.hover();
  await expect(overlay).toHaveCSS("opacity", "1");

  await page.mouse.move(0, 0);
  await expect(overlay).toHaveCSS("opacity", "0");
  await gallery.getByRole("link", { name: "Browse all courses", exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(tile).toBeFocused();
  await expect(overlay).toHaveCSS("opacity", "1");
});

test.describe("touch gallery", () => {
  test.use({ hasTouch: true });

  test("phone gallery tiles show titles and open the course when tapped", async ({ page }) => {
    test.skip(
      test.info().project.name !== "phone-chromium",
      "The 375px label and tap check runs in the phone project."
    );

    await page.goto("/");
    const gallery = page.locator("#courses");
    const tiles = gallery.getByRole("link", { name: / course$/ });
    await expect(tiles).toHaveCount(8);

    for (const slug of COURSE_SLUGS) {
      const courseTiles = gallery.locator(`a[href="/courses/${slug}"]`);
      await expect(courseTiles).toHaveCount(2);
      for (const tile of await courseTiles.all()) {
        const title = await courseTitleFromTile(tile);
        await expect(tile.getByText(title, { exact: true }).first()).toBeVisible();
      }
    }

    const tile = gallery.locator('a[href="/courses/web-dev"]').first();
    const title = await courseTitleFromTile(tile);
    await tile.tap();
    await expect(page).toHaveURL(/\/courses\/web-dev$/);
    await expect(page.getByRole("heading", { name: title, exact: true, level: 1 })).toBeVisible();
  });
});

test("home has no course-card section or sideways scrolling at standard widths", async ({
  page
}) => {
  test.skip(
    test.info().project.name !== "desktop-chromium",
    "Viewport checks run once in the desktop project."
  );

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Inside our courses", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Most Popular Courses", exact: true })).toHaveCount(0);
  await expect(page.locator("main #courses")).toHaveCount(1);
  await expect(page.locator("main #courses article")).toHaveCount(0);

  for (const width of [375, 768, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth
    }));
    expect(dimensions.viewport).toBe(width);
    expect(
      dimensions.content,
      `home page should not scroll sideways at ${width}px`
    ).toBeLessThanOrEqual(dimensions.viewport);
  }
});
