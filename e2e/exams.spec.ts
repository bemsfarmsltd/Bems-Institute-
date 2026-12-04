import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { E2E_PASSWORD, E2E_POINTS_STUDENTS, E2E_USERS } from "./test-data";

const OPEN_EXAM_ID = "e2e-open-exam";
const OPEN_EXAM_TITLE = "E2E Open Exam";

function assertThrowawayDatabase() {
  const connectionString = process.env.DATABASE_URL;
  if (process.env.E2E_TEST_DATABASE !== "1" || !connectionString) {
    throw new Error("Exam browser tests require the isolated E2E database.");
  }
  const database = new URL(connectionString);
  if (
    !["localhost", "127.0.0.1"].includes(database.hostname) ||
    database.pathname !== "/bems_e2e_test"
  ) {
    throw new Error(
      "Exam browser tests are restricted to the local bems_e2e_test database."
    );
  }
}

async function resetExamSessions() {
  assertThrowawayDatabase();
  const { prisma } = await import("../backend/src/lib/prisma");
  try {
    await prisma.examSession.deleteMany({
      where: { examId: { in: [OPEN_EXAM_ID, "e2e-upcoming-exam"] } }
    });
    await prisma.exam.updateMany({
      where: { id: OPEN_EXAM_ID },
      data: { closesAt: new Date(Date.now() + 24 * 60 * 60 * 1000), resultsReleasedAt: null }
    });
  } finally {
    await prisma.$disconnect();
  }
}

async function signInAs(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email address *", { exact: true }).fill(email);
  await page.getByLabel("Password *", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await page.waitForURL((url) => url.pathname !== "/login");
}

async function signInStudent(page: Page, which: "desktop" | "phone" = "desktop") {
  await signInAs(page, E2E_POINTS_STUDENTS[which].email);
}

async function stubFullscreen(context: BrowserContext) {
  await context.addInitScript(() => {
    Object.defineProperty(document.documentElement, "requestFullscreen", {
      configurable: true,
      value: async () => undefined
    });
    Object.defineProperty(document, "fullscreenElement", {
      configurable: true,
      get: () => document.documentElement
    });
    Object.defineProperty(document, "exitFullscreen", {
      configurable: true,
      value: async () => undefined
    });
  });
}

async function startExam(page: Page) {
  await page.goto(`/exams/${OPEN_EXAM_ID}`);
  await expect(
    page.getByRole("heading", { name: OPEN_EXAM_TITLE, level: 1 })
  ).toBeVisible();
  const start = page.getByRole("button", { name: "Start exam", exact: true });
  await expect(start).toBeDisabled();
  await page
    .getByText("I understand and agree to these exam rules.", { exact: true })
    .click();
  await expect(start).toBeEnabled();
  await start.click();
  await page.waitForURL((url) => url.pathname === `/exams/${OPEN_EXAM_ID}/write`);
  await expect(page.getByRole("heading", { name: OPEN_EXAM_TITLE, level: 1 })).toBeVisible();
}

async function answerAndSubmit(page: Page) {
  await page.getByRole("radio", { name: "4", exact: true }).check();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("radio", { name: "True", exact: true }).check();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page
    .getByLabel("Type your answer below:", { exact: true })
    .fill("BEMS");
  await page.getByRole("button", { name: "Submit exam", exact: true }).click();
  await page.getByRole("button", { name: "Confirm submit", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Exam submitted", exact: true })
  ).toBeVisible();
}

async function pageWidth(page: Page) {
  return page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth
  }));
}

test.beforeEach(async ({ page }) => {
  await resetExamSessions();
  await page.addInitScript(
    ({ examId }) => {
      for (const key of ["home", "dashboard", "exams"]) {
        window.localStorage.setItem(`bems_tour_seen_${key}`, "1");
      }
      window.sessionStorage.removeItem(`bems_exam_device_${examId}`);
      window.sessionStorage.removeItem(`bems_exam_paper_${examId}`);

      Object.defineProperty(document.documentElement, "requestFullscreen", {
        configurable: true,
        value: async () => undefined
      });
      Object.defineProperty(document, "fullscreenElement", {
        configurable: true,
        get: () => document.documentElement
      });
      Object.defineProperty(document, "exitFullscreen", {
        configurable: true,
        value: async () => undefined
      });
    },
    { examId: OPEN_EXAM_ID }
  );
});

test("student can write, reload mid-exam, and submit with results pending", async ({ page }) => {
  await signInStudent(page);
  await page.goto("/exams");
  await expect(page.getByRole("heading", { name: "My Exams", level: 1 })).toBeVisible();
  // "Open now" is also the badge on each open exam, so check the section headings.
  await expect(page.getByRole("heading", { name: "Open now", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Upcoming", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: OPEN_EXAM_TITLE, level: 3 })).toBeVisible();

  await page
    .getByRole("link", { name: "Open exam", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: OPEN_EXAM_TITLE, level: 1 })
  ).toBeVisible();
  const start = page.getByRole("button", { name: "Start exam", exact: true });
  await expect(start).toBeDisabled();
  await page
    .getByText("I understand and agree to these exam rules.", { exact: true })
    .click();
  await start.click();
  await page.waitForURL((url) => url.pathname === `/exams/${OPEN_EXAM_ID}/write`);

  await page.getByRole("radio", { name: "4", exact: true }).check();
  await expect(page.getByText(/Saved/)).toBeVisible();
  await page.reload();
  // A reload drops full screen; the player asks the student to go back in.
  await page.getByRole("button", { name: "Enter full screen", exact: true }).click({ timeout: 5_000 }).catch(() => {});
  await expect(page.getByRole("radio", { name: "4", exact: true })).toBeChecked();

  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("radio", { name: "True", exact: true }).check();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByLabel("Type your answer below:", { exact: true }).fill("BEMS");
  await page.getByRole("button", { name: "Submit exam", exact: true }).click();
  await page.getByRole("button", { name: "Confirm submit", exact: true }).click();
  await expect(
    page.getByText("Submitted. Your tutor will release results.", { exact: true })
  ).toBeVisible();

  await page.goto("/exams");
  await expect(page.getByText("Submitted, results pending", { exact: true })).toBeVisible();
});

test("warning limit submits the paper automatically", async ({ page }) => {
  await signInStudent(page);
  await startExam(page);

  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden"
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(11_000);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));

  await expect(
    page.getByText(/Your exam was submitted automatically after 2 warnings\./)
  ).toBeVisible({ timeout: 30_000 });
});

test("second device replaces the first writing tab", async ({ browser }) => {
  test.skip(test.info().project.name !== "desktop-chromium");

  const firstContext = await browser.newContext();
  const secondContext = await browser.newContext();
  await stubFullscreen(firstContext);
  await stubFullscreen(secondContext);
  const first = await firstContext.newPage();
  const second = await secondContext.newPage();
  await signInStudent(first);
  await startExam(first);

  // The paper is already in progress, so the second device sees Resume, not Start.
  await signInStudent(second);
  await second.goto(`/exams/${OPEN_EXAM_ID}`);
  await second.getByText("I understand and agree to these exam rules.", { exact: true }).click();
  await second.getByRole("button", { name: "Resume exam", exact: true }).click();
  await second.waitForURL((url) => url.pathname === `/exams/${OPEN_EXAM_ID}/write`);

  await expect(
    first.getByText("This exam was opened on another device. Continue there.", {
      exact: true
    })
  ).toBeVisible({ timeout: 30_000 });
  await secondContext.close();
  await firstContext.close();
});

test("time-up submits saved answers automatically", async ({ page }) => {
  await signInStudent(page);
  await startExam(page);
  await page.getByRole("radio", { name: "4", exact: true }).check();

  assertThrowawayDatabase();
  const { prisma } = await import("../backend/src/lib/prisma");
  try {
    await prisma.examSession.updateMany({
      where: { examId: OPEN_EXAM_ID, submittedAt: null },
      data: { deadline: new Date(Date.now() + 3_000) }
    });
  } finally {
    await prisma.$disconnect();
  }

  await expect(
    page.getByText("Time is up. Your saved answers were submitted.", { exact: true })
  ).toBeVisible({ timeout: 30_000 });
});

test("tutor sees warnings, voids a session, and releases it to the student", async ({
  browser
}) => {
  test.skip(test.info().project.name !== "desktop-chromium");

  const studentContext = await browser.newContext();
  const tutorContext = await browser.newContext();
  const student = await studentContext.newPage();
  const tutor = await tutorContext.newPage();
  await stubFullscreen(studentContext);
  await stubFullscreen(tutorContext);

  await signInStudent(student);
  await startExam(student);

  const tutorAccount = E2E_USERS.find((account) => account.key === "tutor");
  if (!tutorAccount) throw new Error("The E2E Tutor fixture is missing.");
  await signInAs(tutor, tutorAccount.email);
  await tutor.goto(`/instructor/exams/${OPEN_EXAM_ID}/live`);
  await expect(tutor.getByText("E2E Points Student", { exact: true })).toBeVisible({
    timeout: 30_000
  });

  await answerAndSubmit(student);

  assertThrowawayDatabase();
  const { prisma } = await import("../backend/src/lib/prisma");
  let sessionId = "";
  try {
    const studentUser = await prisma.user.findUniqueOrThrow({
      where: { email: E2E_POINTS_STUDENTS.desktop.email },
      select: { id: true }
    });
    const session = await prisma.examSession.findFirstOrThrow({
      where: { examId: OPEN_EXAM_ID, userId: studentUser.id },
      select: { id: true }
    });
    sessionId = session.id;
  } finally {
    await prisma.$disconnect();
  }

  await tutor.goto(`/instructor/exams/${OPEN_EXAM_ID}/results`);
  await expect(tutor.getByText("E2E Points Student", { exact: true })).toBeVisible();
  await tutor.getByRole("link", { name: "Review", exact: true }).click();
  await expect(tutor).toHaveURL(
    new RegExp(`/instructor/exams/sessions/${sessionId}$`)
  );
  await tutor.getByRole("button", { name: "Void", exact: true }).click();
  await expect(tutor.getByText(/Review: VOIDED/)).toBeVisible();

  await tutor.goto(`/instructor/exams/${OPEN_EXAM_ID}/results`);
  await prismaCloseExamWindow();
  await tutor.reload();
  await tutor.getByRole("button", { name: "Release results", exact: true }).click();
  await tutor
    .getByRole("button", { name: "Confirm release", exact: true })
    .click();
  await expect(tutor.getByText("Results released to students.", { exact: true })).toBeVisible();

  await student.goto(`/exams/${OPEN_EXAM_ID}/result`);
  await expect(student.getByText("Voided", { exact: true })).toBeVisible();

  await studentContext.close();
  await tutorContext.close();
});

async function prismaCloseExamWindow() {
  assertThrowawayDatabase();
  const { prisma } = await import("../backend/src/lib/prisma");
  try {
    await prisma.exam.update({
      where: { id: OPEN_EXAM_ID },
      data: { closesAt: new Date(Date.now() - 60_000) }
    });
  } finally {
    await prisma.$disconnect();
  }
}

test("phone intro, player, and result layouts do not overflow", async ({ page }) => {
  test.skip(test.info().project.name !== "phone-chromium");

  await signInStudent(page, "phone");
  await page.goto(`/exams/${OPEN_EXAM_ID}`);
  let dimensions = await pageWidth(page);
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);

  await startExam(page);
  dimensions = await pageWidth(page);
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);

  await page.goto(`/exams/${OPEN_EXAM_ID}/result`);
  dimensions = await pageWidth(page);
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
});
