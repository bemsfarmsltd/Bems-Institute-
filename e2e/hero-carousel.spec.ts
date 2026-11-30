import { expect, test, type Page } from "@playwright/test";
import { E2E_PASSWORD, E2E_USERS } from "./test-data";

const TEST_SLIDE_PREFIX = "E2E Hero Browser Slide";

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
    throw new Error("Browser tests require the isolated E2E database.");
  }

  const database = new URL(connectionString);
  if (
    !["localhost", "127.0.0.1"].includes(database.hostname) ||
    database.pathname !== "/bems_e2e_test"
  ) {
    throw new Error("Browser tests are restricted to the local bems_e2e_test database.");
  }
}

async function cleanTestSlides() {
  assertThrowawayDatabase();
  const { prisma } = await import("../backend/src/lib/prisma");
  await prisma.heroSlide.deleteMany({
    where: { title: { startsWith: TEST_SLIDE_PREFIX } }
  });
}

test.beforeEach(async ({ page }) => {
  pageErrors = [];
  serverErrors = [];
  watchPage(page);
  // A first visit opens the "Academy Tour", whose overlay covers the page;
  // these tests are about the carousel, so start as a returning visitor.
  await page.addInitScript(() => {
    for (const key of ["home", "subscriptions", "course-detail", "dashboard"]) {
      window.localStorage.setItem(`bems_tour_seen_${key}`, "1");
    }
  });
  await cleanTestSlides();
});

test.afterEach(async () => {
  await cleanTestSlides();
  expect(pageErrors, "uncaught page errors").toEqual([]);
  expect(serverErrors, "HTTP 5xx responses").toEqual([]);
});

async function signInAs(page: Page, key: "admin") {
  const account = E2E_USERS.find((user) => user.key === key);
  if (!account) throw new Error(`E2E ${key} fixture is missing.`);

  await page.goto("/login");
  await page.getByLabel("Email address *", { exact: true }).fill(account.email);
  await page.getByLabel("Password *", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await page.waitForURL((url) => url.pathname !== "/login");
}

async function openHomePageSlides(page: Page) {
  await page.goto("/admin");
  if (page.viewportSize()?.width === 375) {
    await page.getByRole("button", { name: "Open admin navigation" }).click();
  }
  await page.getByRole("button", { name: "Admin Settings", exact: true }).first().click();
  await page.getByRole("button", { name: "Home page slides", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Home page slides", exact: true })).toBeVisible();
}

async function pageWidth(page: Page) {
  return await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth
  }));
}

test("carousel arrows, dots, Pause/Play, and keyboard controls work", async ({ page }) => {
  test.skip(
    test.info().project.name !== "desktop-chromium",
    "Carousel interaction checks run in the desktop project."
  );

  await page.goto("/");
  const carousel = page.getByRole("region", { name: "Featured highlights" });
  const activeSlide = carousel.locator(
    '[aria-roledescription="slide"][aria-hidden="false"]'
  );
  await expect(carousel).toBeVisible();
  await expect(carousel.locator('[aria-roledescription="slide"]')).toHaveCount(4);
  await expect(activeSlide).toHaveAttribute("aria-label", "1 of 4");

  await page.getByRole("button", { name: "Next slide", exact: true }).click();
  await expect(activeSlide).toHaveAttribute("aria-label", "2 of 4");
  await page.getByRole("button", { name: "Previous slide", exact: true }).click();
  await expect(activeSlide).toHaveAttribute("aria-label", "1 of 4");

  await page.getByRole("button", { name: "Go to slide 3 of 4", exact: true }).click();
  await expect(activeSlide).toHaveAttribute("aria-label", "3 of 4");
  const pauseButton = page.getByRole("button", { name: "Pause slides", exact: true });
  await pauseButton.click();
  await expect(page.getByRole("button", { name: "Play slides", exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Go to slide 3 of 4", exact: true })
  ).toHaveAttribute("aria-current", "true");

  // Move focus off the carousel (it pauses while focused) without a click.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.mouse.move(1350, 850);
  await page.waitForTimeout(7_200);
  await expect(activeSlide).toHaveAttribute("aria-label", "3 of 4");

  await page.getByRole("button", { name: "Play slides", exact: true }).click();
  await expect(page.getByRole("button", { name: "Pause slides", exact: true })).toBeVisible();
  await carousel.press("ArrowRight");
  await expect(activeSlide).toHaveAttribute("aria-label", "4 of 4");
  await carousel.press("ArrowLeft");
  await expect(activeSlide).toHaveAttribute("aria-label", "3 of 4");
});

test("reduced motion disables automatic carousel advance", async ({ page }) => {
  test.skip(
    test.info().project.name !== "desktop-chromium",
    "Reduced-motion timing check runs in the desktop project."
  );

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const carousel = page.getByRole("region", { name: "Featured highlights" });
  const activeSlide = carousel.locator(
    '[aria-roledescription="slide"][aria-hidden="false"]'
  );
  await expect(carousel).toBeVisible();
  await expect(carousel.locator('[aria-roledescription="slide"]')).toHaveCount(4);
  await expect(activeSlide).toHaveAttribute("aria-label", "1 of 4");
  await expect
    .poll(() => page.evaluate(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches))
    .toBe(true);

  await page.mouse.move(1350, 850);
  await expect(carousel).not.toBeFocused();
  await page.waitForTimeout(7_200);
  await expect(activeSlide).toHaveAttribute("aria-label", "1 of 4");
});

test("admin can add, switch off, and reorder a home page slide", async ({ page }) => {
  test.skip(
    test.info().project.name !== "desktop-chromium",
    "Slide management interaction checks run in the desktop project."
  );

  await signInAs(page, "admin");
  await openHomePageSlides(page);

  const title = `${TEST_SLIDE_PREFIX} ${Date.now()}`;
  await page.getByRole("button", { name: "Add Slide", exact: true }).click();
  await page.getByLabel("Title (max 80 chars)", { exact: true }).fill(title);
  await page
    .getByLabel("Image description (alt text, required)", { exact: true })
    .fill("A browser-test hero slide.");
  await page.getByRole("button", { name: "Save Slide", exact: true }).click();
  await expect(page.getByText("Slide added.", { exact: true })).toBeVisible();

  const slideRow = page.getByText(title, { exact: true }).locator("xpath=../../..");
  await expect(slideRow.getByRole("switch", { name: "On", exact: true })).toHaveAttribute(
    "aria-checked",
    "true"
  );
  await slideRow.getByRole("button", { name: `Move ${title} up`, exact: true }).click();
  await expect(
    slideRow.getByRole("button", { name: `Move ${title} down`, exact: true })
  ).toBeEnabled();

  await slideRow.getByRole("switch", { name: "On", exact: true }).click();
  const offSwitch = slideRow.getByRole("switch", { name: "Off", exact: true });
  await expect(offSwitch).toHaveAttribute("aria-checked", "false");

  page.once("dialog", (dialog) => dialog.accept());
  await slideRow.getByRole("button", { name: `Delete ${title}`, exact: true }).click();
  await expect(page.getByText("Slide deleted.", { exact: true })).toBeVisible();
  await expect(page.getByText(title, { exact: true })).toHaveCount(0);
});

test("home and Home page slides fit a 375px viewport", async ({ page }) => {
  test.skip(
    test.info().project.name !== "phone-chromium",
    "The 375px layout check runs in the phone project."
  );
  expect(page.viewportSize()?.width).toBe(375);

  await page.goto("/");
  await expect(page.getByRole("region", { name: "Featured highlights" })).toBeVisible();
  let dimensions = await pageWidth(page);
  expect(dimensions.content, "home page should fit a 375px viewport").toBeLessThanOrEqual(
    dimensions.viewport
  );

  await signInAs(page, "admin");
  await openHomePageSlides(page);
  dimensions = await pageWidth(page);
  expect(
    dimensions.content,
    "Admin Home page slides should fit a 375px viewport"
  ).toBeLessThanOrEqual(dimensions.viewport);
});
