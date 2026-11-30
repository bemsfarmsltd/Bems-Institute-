import { expect, test, type Page } from "@playwright/test";
import { E2E_PASSWORD, E2E_USERS } from "./test-data";

const QUIZ_COURSE = "e2e-quiz-course";
const QUIZ_ID = "e2e-all-question-types";
const QUIZ_TITLE = "E2E All Question Types Quiz";
const QUIZ_PATH = `/learn/${QUIZ_COURSE}/quiz/${QUIZ_ID}`;

const QUESTIONS = {
  single: "E2E single-choice question",
  multiple: "E2E multiple-select question",
  trueFalse: "E2E true-or-false question",
  shortText: "E2E short-text question"
};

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

async function resetQuizAttempts() {
  const connectionString = process.env.DATABASE_URL;
  if (process.env.E2E_TEST_DATABASE !== "1" || !connectionString) {
    throw new Error("Quiz browser tests require the isolated E2E database.");
  }

  const database = new URL(connectionString);
  if (
    !["localhost", "127.0.0.1"].includes(database.hostname) ||
    database.pathname !== "/bems_e2e_test"
  ) {
    throw new Error("Quiz browser tests are restricted to the local bems_e2e_test database.");
  }

  const { prisma } = await import("../backend/src/lib/prisma");
  try {
    const [student, quiz] = await Promise.all([
      prisma.user.findUniqueOrThrow({
        where: { email: "e2e-student@example.test" },
        select: { id: true }
      }),
      prisma.quiz.findUniqueOrThrow({
        where: { id: QUIZ_ID },
        select: { id: true }
      })
    ]);

    await prisma.quizSession.deleteMany({
      where: { userId: student.id, quizId: quiz.id }
    });
    await prisma.quizAttempt.deleteMany({
      where: { userId: student.id, quizId: quiz.id }
    });
  } finally {
    await prisma.$disconnect();
  }
}

test.beforeEach(async ({ page }) => {
  pageErrors = [];
  serverErrors = [];
  watchPage(page);
  await resetQuizAttempts();
});

test.afterEach(async () => {
  expect(pageErrors, "uncaught page errors").toEqual([]);
  expect(serverErrors, "HTTP 5xx responses").toEqual([]);
});

async function signInAsE2EStudent(page: Page) {
  const student = E2E_USERS.find((account) => account.key === "student");
  if (!student) throw new Error("E2E Student fixture is missing.");

  await page.goto("/login");
  await page.getByLabel("Email address *", { exact: true }).fill(student.email);
  await page.getByLabel("Password *", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await page.waitForURL((url) => url.pathname !== "/login");
}

async function startQuiz(page: Page) {
  await page.goto(QUIZ_PATH);
  await expect(page.getByRole("heading", { name: QUIZ_TITLE, level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Start Quiz", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: QUESTIONS.single, level: 2 })
  ).toBeVisible();
}

async function submitQuiz(page: Page) {
  await page.getByRole("button", { name: "Submit Quiz", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Submit your quiz?" })).toBeVisible();
  await page.getByRole("button", { name: "Yes, submit", exact: true }).click();
  await expect(page.getByRole("heading", { name: /^Score:/ })).toBeVisible();
}

test("student answers every question type and reviews the submitted quiz", async ({
  page
}) => {
  await signInAsE2EStudent(page);
  await startQuiz(page);

  await page.getByRole("radio", { name: "Correct single answer", exact: true }).check();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: QUESTIONS.multiple, level: 2 })
  ).toBeVisible();
  await page.getByRole("checkbox", { name: "Correct multiple A", exact: true }).check();
  await page.getByRole("checkbox", { name: "Correct multiple B", exact: true }).check();

  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: QUESTIONS.trueFalse, level: 2 })
  ).toBeVisible();
  await page.getByRole("radio", { name: "True", exact: true }).click();

  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: QUESTIONS.shortText, level: 2 })
  ).toBeVisible();
  await page.getByLabel("Your answer", { exact: true }).fill("BEMS");
  await submitQuiz(page);

  await expect(page.getByRole("heading", { name: "Score: 100%" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Answer Review" })).toBeVisible();
  for (const prompt of Object.values(QUESTIONS)) {
    await expect(page.getByRole("heading", { name: prompt })).toBeVisible();
  }
  await expect(page.getByText("The single-choice answer is correct.")).toBeVisible();
  await expect(
    page.getByText("Select both correct options and no distractors.")
  ).toBeVisible();
  await expect(page.getByText("The seeded statement is true.")).toBeVisible();
  await expect(page.getByText("The accepted short answer is BEMS.")).toBeVisible();
});

test("student sees the attempt limit after submitting the only allowed attempt", async ({
  page
}) => {
  await signInAsE2EStudent(page);
  await startQuiz(page);
  await page.getByRole("button", { name: "Finish & Submit", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Submit your quiz?" })).toBeVisible();
  await page.getByRole("button", { name: "Yes, submit", exact: true }).click();
  await expect(page.getByRole("heading", { name: /^Score:/ })).toBeVisible();

  await expect(
    page.getByText("You've used all 1 attempts for this quiz.", { exact: true })
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Retake Quiz" })).toBeHidden();
});

test("the quiz timer is visible and submits answers automatically at expiry", async ({
  page
}) => {
  test.setTimeout(90_000);
  await signInAsE2EStudent(page);
  await page.goto(QUIZ_PATH);
  await expect(page.getByRole("heading", { name: QUIZ_TITLE, level: 1 })).toBeVisible();
  await expect(page.getByText("1 mins", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Start Quiz", exact: true }).click();

  await expect(page.getByText(/^\d{2}:\d{2}$/)).toBeVisible();
  await expect(page.getByRole("heading", { name: /^Score:/ })).toBeVisible({
    timeout: 75_000
  });
  await expect(page.getByRole("heading", { name: "Answer Review" })).toBeVisible();
});

test("the new home page is usable at the configured phone and desktop viewports", async ({
  page
}) => {
  const viewport = page.viewportSize();
  expect([375, 1366]).toContain(viewport?.width);

  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Learn in Umuahia, earn anywhere/i, level: 1 })
  ).toBeVisible();
  // The hero's button (the devices badge further down is a second "Browse courses" link).
  await expect(
    page.getByRole("region", { name: "Featured highlights" }).getByRole("link", { name: "Browse courses" }).first()
  ).toBeVisible();

  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth
  }));
  expect(dimensions.content, "home page should fit the viewport").toBeLessThanOrEqual(
    dimensions.viewport
  );
});
