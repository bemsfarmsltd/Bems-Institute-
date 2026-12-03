import { expect, test, type Page } from "@playwright/test";
import { E2E_PASSWORD, E2E_POINTS_STUDENTS, E2E_USERS } from "./test-data";

const COURSE_A = { slug: "web-dev", title: "Web Development", id: "web-dev" };
const COURSE_B = {
  slug: "ai-automation",
  title: "AI & Automation",
  id: "ai-automation"
};
const TEST_COURSE = {
  slug: "e2e-test-course",
  title: "E2E Test Course",
  id: "e2e-test-course"
};
// The site's service worker fetches scripts itself, which page.route can't
// intercept; block it so the card test can stand in for Paystack's script.
test.use({ serviceWorkers: "block" });

const CART_KEY = "bems_cart_v1";
const ATTRIBUTION_KEY = "bems_attribution_source";
const ORDER_KEY = "bems_last_order";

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

async function addCourseToCart(
  page: Page,
  course: { slug: string; title: string }
) {
  await page.goto(`/courses/${course.slug}`);
  await expect(
    page.getByRole("heading", { name: course.title, level: 1, exact: true })
  ).toBeVisible();
  await page.getByRole("button", { name: "Add to cart", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "In cart · View cart", exact: true })
  ).toBeVisible();
}

async function signInAs(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email address *", { exact: true }).fill(email);
  await page.getByLabel("Password *", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await page.waitForURL((url) => url.pathname !== "/login");
}

async function signInAsPointsStudent(page: Page, which: "desktop" | "phone") {
  await signInAs(page, E2E_POINTS_STUDENTS[which].email);
}

async function payTodayAmount(page: Page) {
  const amount = await page
    .getByRole("complementary", { name: "Order details", exact: true })
    .getByText("Pay today", { exact: true })
    .locator("..")
    .locator("span")
    .nth(1)
    .textContent();
  if (!amount) throw new Error("The cart does not show a Pay today amount.");
  return Number(amount.replace(/[^\d]/g, ""));
}

function assertThrowawayDatabase() {
  const connectionString = process.env.DATABASE_URL;
  if (process.env.E2E_TEST_DATABASE !== "1" || !connectionString) {
    throw new Error("Cart browser tests require the isolated E2E database.");
  }

  const database = new URL(connectionString);
  if (
    !["localhost", "127.0.0.1"].includes(database.hostname) ||
    database.pathname !== "/bems_e2e_test"
  ) {
    throw new Error(
      "Cart browser tests are restricted to the local bems_e2e_test database."
    );
  }
}

async function expectPendingBankRegistrations(reference: string) {
  assertThrowawayDatabase();
  const { prisma } = await import("../backend/src/lib/prisma");

  try {
    const student = await prisma.user.findUniqueOrThrow({
      where: { email: E2E_POINTS_STUDENTS.desktop.email },
      select: { id: true }
    });
    const registrations = await prisma.enrollment.findMany({
      where: {
        userId: student.id,
        paymentReference: reference,
        courseId: { in: [COURSE_A.id, COURSE_B.id] }
      },
      select: {
        courseId: true,
        paymentStatus: true,
        paymentPlan: true,
        amountPaid: true,
        deliveryMode: true
      },
      orderBy: { courseId: "asc" }
    });

    expect(registrations).toHaveLength(2);
    expect(registrations.map((registration) => registration.courseId)).toEqual([
      COURSE_B.id,
      COURSE_A.id
    ]);
    for (const registration of registrations) {
      expect(registration.paymentStatus).toBe("PENDING");
      expect(registration.amountPaid).toBe(0);
      expect(registration.deliveryMode).toBe("VIRTUAL_ZOOM");
    }
    expect(
      registrations.find((registration) => registration.courseId === COURSE_A.id)
        ?.paymentPlan
    ).toBe("installment");
    expect(
      registrations.find((registration) => registration.courseId === COURSE_B.id)
        ?.paymentPlan
    ).toBe("full");
  } finally {
    await prisma.$disconnect();
  }
}

async function pageWidth(page: Page) {
  return page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth
  }));
}

test.beforeEach(async ({ page }) => {
  pageErrors = [];
  serverErrors = [];
  watchPage(page);
  await page.addInitScript(
    ({ cartKey, attributionKey, orderKey }) => {
      // Init scripts run on every page load and in every frame (Paystack's
      // window adds frames that share the site's storage): start each test
      // with an empty cart once, from the top page only.
      if (window.top !== window) return;
      for (const key of ["home", "subscriptions", "course-detail", "dashboard"]) {
        window.localStorage.setItem(`bems_tour_seen_${key}`, "1");
      }
      if (window.sessionStorage.getItem("e2e_cart_reset")) return;
      window.sessionStorage.setItem("e2e_cart_reset", "1");
      window.localStorage.removeItem(cartKey);
      window.localStorage.removeItem(attributionKey);
      window.sessionStorage.removeItem(orderKey);
    },
    {
      cartKey: CART_KEY,
      attributionKey: ATTRIBUTION_KEY,
      orderKey: ORDER_KEY
    }
  );
});

test.afterEach(async () => {
  expect(pageErrors, "uncaught page errors").toEqual([]);
  expect(serverErrors, "HTTP 5xx responses").toEqual([]);
});

test("flyer subscription links retain their plan and attribution; bare subscriptions go to courses", async ({
  page
}) => {
  await page.goto(
    `/subscriptions?course=${TEST_COURSE.id}&plan=installment&utm_source=qr_flyer`
  );
  await page.waitForURL((url) => url.pathname === "/checkout");
  await expect(page.getByRole("heading", { name: "Checkout" })).toBeVisible();
  await expect(page.locator("main").getByText(TEST_COURSE.title, { exact: true })).toBeVisible();
  await expect(page.getByText(/3 parts: .* today, .* in all/)).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate((key) => window.localStorage.getItem(key), ATTRIBUTION_KEY)
    )
    .toBe("qr_flyer");

  await page.goto("/subscriptions");
  await page.waitForURL((url) => url.pathname === "/courses");
  await expect(
    page.getByRole("heading", { name: "All Courses", exact: true })
  ).toBeVisible();
});

test("cart adds two courses, changes the due-today total, removes a course, and persists after reload", async ({
  page
}) => {
  await addCourseToCart(page, COURSE_A);
  await addCourseToCart(page, COURSE_B);

  const cartBadge = page.getByRole("link", {
    name: "Cart, 2 courses",
    exact: true
  });
  await expect(cartBadge).toBeVisible();
  await cartBadge.click();
  await expect(page.getByRole("heading", { name: "Shopping cart" })).toBeVisible();
  await expect(page.getByText("2 courses in cart", { exact: true })).toBeVisible();

  const before = await payTodayAmount(page);
  const webDevLine = page
    .locator("main")
    .getByRole("listitem")
    .filter({
      has: page.getByRole("link", { name: COURSE_A.title, exact: true })
    });
  await webDevLine
    .getByRole("button", { name: /3 parts: .* today, .* in all/ })
    .click();
  await expect(webDevLine.getByRole("button", { name: /3 parts:/ })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  const after = await payTodayAmount(page);
  expect(after).toBeLessThan(before);

  await page
    .getByRole("button", { name: `Remove ${COURSE_B.title}`, exact: true })
    .click();
  await expect(page.getByText("1 course in cart", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Cart, 1 course", exact: true })
  ).toBeVisible();

  await page.reload();
  await expect(page.locator("main").getByText(COURSE_A.title, { exact: true })).toBeVisible();
  await expect(page.locator("main").getByText(COURSE_B.title, { exact: true })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /3 parts: .* today, .* in all/ })
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: "Cart, 1 course" })).toBeVisible();
});

test("visitor checkout keeps its cart after signing in", async ({ page }) => {
  await addCourseToCart(page, COURSE_A);
  await addCourseToCart(page, COURSE_B);
  await page.goto("/checkout");
  await expect(page.getByText("Sign in to pay", { exact: true })).toBeVisible();
  await expect(page.locator("main").getByText(COURSE_A.title, { exact: true })).toBeVisible();
  await expect(page.locator("main").getByText(COURSE_B.title, { exact: true })).toBeVisible();

  await page
    .locator("main")
    .getByRole("link", { name: "Sign in", exact: true })
    .click();
  await page.waitForURL((url) => url.pathname === "/login");
  const student = E2E_USERS.find((account) => account.key === "student");
  if (!student) throw new Error("The E2E Student fixture is missing.");

  await page.getByLabel("Email address *", { exact: true }).fill(student.email);
  await page.getByLabel("Password *", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await page.waitForURL((url) => url.pathname === "/checkout");
  await expect(page.locator("main").getByText(COURSE_A.title, { exact: true })).toBeVisible();
  await expect(page.locator("main").getByText(COURSE_B.title, { exact: true })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Cart, 2 courses", exact: true })
  ).toBeVisible();
});

test("signed-in student places one two-course bank-transfer order", async ({
  page
}) => {
  test.skip(
    test.info().project.name !== "desktop-chromium",
    "The database-backed bank-transfer order runs once in the desktop project."
  );

  await addCourseToCart(page, COURSE_A);
  await addCourseToCart(page, COURSE_B);
  await signInAsPointsStudent(page, "desktop");

  await page.goto("/cart");
  const webDevLine = page
    .locator("main")
    .getByRole("listitem")
    .filter({
      has: page.getByRole("link", { name: COURSE_A.title, exact: true })
    });
  await webDevLine
    .getByRole("button", { name: /3 parts: .* today, .* in all/ })
    .click();
  await page.getByRole("link", { name: "Proceed to checkout" }).click();
  await page.waitForURL((url) => url.pathname === "/checkout");

  await page.getByRole("radio", { name: "Virtual class" }).check();
  await expect(
    page.getByRole("radio", { name: "Bank transfer" })
  ).toBeVisible();
  await page.getByRole("radio", { name: "Bank transfer" }).check();
  await expect(page.getByText("E2E Test Bank", { exact: true })).toBeVisible();
  await expect(page.getByText("0123456789", { exact: true })).toBeVisible();

  const reference = `E2E-Cart-Order-${Date.now()}`;
  await page
    .getByLabel("Transfer reference or narration you used", { exact: true })
    .fill(reference);
  await page.getByRole("checkbox").check();
  await page
    .getByRole("button", { name: /: place order$/i })
    .click();
  await page.waitForURL((url) => url.pathname === "/order-complete");

  await expect(
    page.getByRole("heading", { name: "Order complete", exact: true })
  ).toBeVisible();
  await expect(page.locator("main").getByText(COURSE_A.title, { exact: true })).toBeVisible();
  await expect(page.locator("main").getByText(COURSE_B.title, { exact: true })).toBeVisible();
  await expect(page.getByText(`Ref: ${reference}`, { exact: true })).toBeVisible();
  await expect(
    page.getByText(/Admissions will match your bank transfer first/)
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Cart, 0 courses", exact: true })
  ).toBeVisible();

  await expectPendingBankRegistrations(reference);
});

test("checkout requires a class choice and agreement to the terms", async ({
  page
}) => {
  await addCourseToCart(page, COURSE_A);
  await signInAsPointsStudent(page, "phone");
  await page.goto("/checkout");
  await page.getByRole("radio", { name: "Bank transfer" }).check();
  await page
    .getByLabel("Transfer reference or narration you used", { exact: true })
    .fill(`E2E-Validation-${Date.now()}`);

  const placeOrder = page.getByRole("button", { name: /: place order$/i });
  await placeOrder.click();
  await expect(
    page.getByRole("alert").getByText("Please choose a physical class or a virtual class.")
  ).toBeVisible();
  await expect(page).toHaveURL(/\/checkout$/);

  await page.getByRole("radio", { name: "Virtual class" }).check();
  await placeOrder.click();
  await expect(
    page
      .getByRole("alert")
      .getByText("Please agree to the Terms of Admission and Privacy Policy.")
  ).toBeVisible();
  await expect(page).toHaveURL(/\/checkout$/);
});

test("card checkout sends both courses and plans to Paystack without completing payment", async ({
  page
}) => {
  test.skip(
    test.info().project.name !== "desktop-chromium",
    "The Paystack request test runs once in the desktop project."
  );

  await addCourseToCart(page, COURSE_A);
  await addCourseToCart(page, COURSE_B);
  await page
    .getByRole("link", { name: "Cart, 2 courses", exact: true })
    .first()
    .click();
  const webDevLine = page
    .locator("main")
    .getByRole("listitem")
    .filter({
      has: page.getByRole("link", { name: COURSE_A.title, exact: true })
    });
  await webDevLine
    .getByRole("button", { name: /3 parts: .* today, .* in all/ })
    .click();
  await signInAsPointsStudent(page, "phone");

  await page.route("https://js.paystack.co/v1/inline.js", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `window.PaystackPop = {
        setup: function (options) {
          window.__e2ePaystackOptions = {
            amount: options.amount,
            currency: options.currency,
            reference: options.ref
          };
          return {
            openIframe: function () { window.__e2ePaystackOpened = true; }
          };
        }
      };`
    })
  );
  await page.goto("/checkout");
  await page.getByRole("radio", { name: "Physical class" }).check();
  await page.getByRole("checkbox").check();
  // Paystack's script loads only when the student pays, never on page load.
  expect(
    await page.evaluate(() => Boolean((window as Window & { PaystackPop?: unknown }).PaystackPop))
  ).toBe(false);

  const requestPromise = page.waitForRequest(
    (request) =>
      new URL(request.url()).pathname === "/api/payments/order/init" &&
      request.method() === "POST"
  );
  const responsePromise = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/payments/order/init" &&
      response.request().method() === "POST"
  );
  await page.getByRole("button", { name: /^Pay ₦/ }).click();
  const request = await requestPromise;
  const response = await responsePromise;
  expect(response.ok()).toBe(true);

  const body = request.postDataJSON() as {
    items: Array<{ courseId: string; paymentPlan: string }>;
    deliveryMode: string;
  };
  expect(body.items).toEqual([
    { courseId: COURSE_A.id, paymentPlan: "installment" },
    { courseId: COURSE_B.id, paymentPlan: "full" }
  ]);
  expect(body.deliveryMode).toBe("PHYSICAL_LAB");
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (
            window as Window & {
              __e2ePaystackOpened?: boolean;
            }
          ).__e2ePaystackOpened
      )
    )
    .toBe(true);
});

test("cart, checkout, and order-complete fit a 375px viewport", async ({
  page
}) => {
  test.skip(
    test.info().project.name !== "phone-chromium",
    "Phone layout checks run in the phone project."
  );

  await addCourseToCart(page, COURSE_A);
  await page.goto("/cart");
  let dimensions = await pageWidth(page);
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);

  await page.goto("/checkout");
  await expect(page.getByRole("heading", { name: "Checkout" })).toBeVisible();
  dimensions = await pageWidth(page);
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);

  await page.addInitScript(
    ({ orderKey, order }) => {
      window.sessionStorage.setItem(orderKey, JSON.stringify(order));
    },
    {
      orderKey: ORDER_KEY,
      order: {
        reference: "E2E-PHONE-LAYOUT",
        method: "bank",
        awaitingApproval: true,
        courses: [
          {
            courseId: COURSE_A.id,
            slug: COURSE_A.slug,
            title: COURSE_A.title,
            plan: "installment",
            paidToday: 35000,
            total: 90000
          }
        ],
        paidToday: 35000,
        placedAt: new Date().toISOString()
      }
    }
  );
  await page.goto("/order-complete");
  await expect(
    page.getByRole("heading", { name: "Order complete", exact: true })
  ).toBeVisible();
  dimensions = await pageWidth(page);
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
});
