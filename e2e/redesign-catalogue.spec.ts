import { expect, test, type Page } from "@playwright/test";

const COURSE_TITLE = "E2E Test Course";
const COURSE_SLUG = "e2e-test-course";
const PREVIEW_TITLE = "E2E Free Preview Lesson";
// The catalogue search box (its own label).
const CATALOGUE_SEARCH = { name: "Search by course title, topic, or tutor" } as const;
// Each lesson row links with the lesson name, e.g. "Watch preview: <title>".
const PREVIEW_LINK = { name: `Watch preview: ${PREVIEW_TITLE}` } as const;

// With motion on, the site smooth-scrolls, and Playwright's scroll-into-view
// on a phone can keep chasing a moving target. These tests check behaviour,
// not animation, so run them the way reduced-motion users see the site.
test.use({ reducedMotion: "reduce" });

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

test.beforeEach(async ({ page }) => {
  pageErrors = [];
  serverErrors = [];
  watchPage(page);
  await page.route(
    "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    (route) =>
      route.fulfill({
        status: 200,
        contentType: "video/mp4",
        body: Buffer.alloc(0)
      })
  );
});

test.afterEach(async () => {
  expect(pageErrors, "uncaught page errors").toEqual([]);
  expect(serverErrors, "HTTP 5xx responses").toEqual([]);
});

async function assertNoHorizontalOverflow(page: Page) {
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth
  }));
  expect(dimensions.content, "page content should fit the viewport").toBeLessThanOrEqual(
    dimensions.viewport
  );
}

async function openPreviewModule(page: Page, withKeyboard = false) {
  const moduleToggle = page.getByRole("button", { name: /E2E Preview Module/ });
  if ((await moduleToggle.getAttribute("aria-expanded")) !== "true") {
    if (withKeyboard) {
      await moduleToggle.focus();
      await page.keyboard.press("Enter");
    } else {
      await moduleToggle.click();
    }
  }
  await expect(moduleToggle).toHaveAttribute("aria-expanded", "true");
}

// Below the lg breakpoint the filter sidebar is a panel opened by "Filters".
async function openFiltersIfCollapsed(page: Page) {
  const open = page.getByRole("button", { name: /^Filters/ });
  if (await open.isVisible()) {
    if ((await open.getAttribute("aria-expanded")) !== "true") await open.click();
  }
}

async function closeFiltersIfPanel(page: Page) {
  const close = page.getByRole("button", { name: "Close filters" });
  if (await close.isVisible()) await close.click();
}

test("home leads through the filtered catalogue to the course enrol box", async ({
  page
}) => {
  // The home page's own search bar was removed at the owner's request; the
  // hero's "Browse courses" leads to the catalogue, which has the search.
  // Start as a returning visitor so the first-visit tour isn't over the link.
  await page.addInitScript(() => window.localStorage.setItem("bems_tour_seen_home", "1"));
  await page.goto("/");
  await page.getByRole("link", { name: "Browse courses" }).first().click();
  await expect(page).toHaveURL(/\/courses(?:\?.*)?$/);

  const catalogSearch = page.getByRole("searchbox", CATALOGUE_SEARCH);
  await catalogSearch.fill("E2E");
  await expect(catalogSearch).toHaveValue("E2E");
  await expect(page.getByText("E2E Intermediate Analytics")).toBeVisible();
  await expect(page.getByRole("link", { name: COURSE_TITLE, exact: true })).toBeVisible();

  // On phones the filters are in a panel behind the "Filters" button.
  await openFiltersIfCollapsed(page);
  const beginnerFilter = page.getByRole("checkbox", { name: "Beginner", exact: true });
  await beginnerFilter.focus();
  await page.keyboard.press("Space");
  await expect(beginnerFilter).toBeChecked();
  await expect(page.getByText("E2E Intermediate Analytics")).toBeHidden();
  await closeFiltersIfPanel(page);
  await expect(page.getByRole("link", { name: COURSE_TITLE, exact: true })).toBeVisible();

  // "All levels" clears the level filter.
  await openFiltersIfCollapsed(page);
  const allLevels = page.getByRole("checkbox", { name: "All levels", exact: true });
  await allLevels.focus();
  await page.keyboard.press("Space");
  await expect(allLevels).toBeChecked();
  await expect(beginnerFilter).not.toBeChecked();
  await expect(page.getByText("E2E Intermediate Analytics")).toBeAttached();

  const shortLengthFilter = page.getByRole("checkbox", { name: "Under 2 hrs", exact: true });
  await shortLengthFilter.focus();
  await page.keyboard.press("Space");
  await expect(shortLengthFilter).toBeChecked();
  await expect(page.getByText("E2E Intermediate Analytics")).toBeHidden();
  await closeFiltersIfPanel(page);
  await expect(page.getByRole("link", { name: COURSE_TITLE, exact: true })).toBeVisible();

  await page.getByRole("link", { name: COURSE_TITLE, exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/courses/${COURSE_SLUG}$`));
  await expect(page.getByRole("heading", { name: COURSE_TITLE, level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: /enroll/i }).first()).toBeVisible();
});

test("a signed-out visitor can open the seeded free preview lesson", async ({ page }) => {
  await page.goto(`/courses/${COURSE_SLUG}`);
  await openPreviewModule(page);
  await page.getByRole("link", PREVIEW_LINK).click();

  await expect(page).toHaveURL(new RegExp(`/learn/${COURSE_SLUG}/e2e-test-free-preview$`));
  await expect(page.getByRole("heading", { name: PREVIEW_TITLE, level: 1 })).toBeVisible();
  await expect(page.getByText("Free Preview").first()).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Sign in required" })
  ).toBeHidden();
});

test("catalogue filters and the course lesson list are keyboard operable", async ({
  page
}) => {
  await page.goto("/courses");
  await openFiltersIfCollapsed(page);

  const beginnerFilter = page.getByRole("checkbox", { name: "Beginner", exact: true });
  await beginnerFilter.focus();
  await page.keyboard.press("Space");
  await expect(beginnerFilter).toBeChecked();

  const shortLengthFilter = page.getByRole("checkbox", { name: "Under 2 hrs", exact: true });
  await shortLengthFilter.focus();
  await page.keyboard.press("Space");
  await expect(shortLengthFilter).toBeChecked();
  await closeFiltersIfPanel(page);

  await page.goto(`/courses/${COURSE_SLUG}`);
  await openPreviewModule(page, true);

  const previewLesson = page.getByRole("link", PREVIEW_LINK);
  await expect(previewLesson).toBeVisible();
  await previewLesson.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/learn/${COURSE_SLUG}/e2e-test-free-preview$`));
});

test("the home, catalogue, course page, and preview fit a 375px viewport", async ({
  page
}) => {
  test.skip(page.viewportSize()?.width !== 375, "phone viewport only");

  await page.goto("/");
  await assertNoHorizontalOverflow(page);

  await page.goto("/courses");
  await expect(page.getByRole("searchbox", CATALOGUE_SEARCH)).toBeVisible();
  await assertNoHorizontalOverflow(page);

  await page.goto(`/courses/${COURSE_SLUG}`);
  await expect(page.getByRole("heading", { name: COURSE_TITLE, level: 1 })).toBeVisible();
  await assertNoHorizontalOverflow(page);

  await openPreviewModule(page);
  await page.getByRole("link", PREVIEW_LINK).click();
  await expect(page.getByRole("heading", { name: PREVIEW_TITLE, level: 1 })).toBeVisible();
  await assertNoHorizontalOverflow(page);
});

test("the catalogue switches between list and grid and remembers the choice", async ({ page }) => {
  await page.goto("/courses");
  await expect(page.getByRole("heading", { name: "All Courses", level: 1 })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Home" })).toBeVisible();

  const list = page.getByRole("button", { name: "List view", exact: true });
  const grid = page.getByRole("button", { name: "Grid view", exact: true });
  await expect(list).toHaveAttribute("aria-pressed", "true");

  const card = page.getByRole("list", { name: "Courses" }).getByRole("listitem").filter({
    has: page.getByRole("link", { name: COURSE_TITLE, exact: true })
  });
  await expect(card.getByText("by E2E Tutor")).toBeVisible();
  await expect(card.getByRole("link", { name: `View more: ${COURSE_TITLE}` })).toHaveAttribute(
    "href",
    `/courses/${COURSE_SLUG}`
  );

  await grid.click();
  await expect(grid).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.getByRole("button", { name: "Grid view", exact: true })).toHaveAttribute("aria-pressed", "true");

  // An instructor filter narrows the list; the count says so.
  await openFiltersIfCollapsed(page);
  await page.getByRole("checkbox", { name: "E2E Tutor", exact: true }).check();
  await closeFiltersIfPanel(page);
  await expect(page.getByText(/^Showing \d+ of \d+ courses?$/)).toBeVisible();
  await expect(page.getByRole("link", { name: COURSE_TITLE, exact: true })).toBeVisible();
});
