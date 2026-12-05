import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { E2E_PASSWORD, E2E_POINTS_STUDENTS, E2E_USERS } from "./test-data";

const COURSE_SLUG = "e2e-test-course";
const COURSE_TITLE = "E2E Test Course";
const SOON_SESSION_ID = "e2e-classroom-soon";
const PAST_SESSION_ID = "e2e-classroom-past";
const SUGGESTION_SESSION_ID = "e2e-classroom-suggestions";

function assertThrowawayDatabase() {
  const connectionString = process.env.DATABASE_URL;
  if (process.env.E2E_TEST_DATABASE !== "1" || !connectionString) {
    throw new Error("Classroom browser tests require the isolated E2E database.");
  }
  const database = new URL(connectionString);
  if (
    !["localhost", "127.0.0.1"].includes(database.hostname) ||
    database.pathname !== "/bems_e2e_test"
  ) {
    throw new Error(
      "Classroom browser tests are restricted to the local bems_e2e_test database."
    );
  }
}

async function resetClassroomFixtures() {
  assertThrowawayDatabase();
  const { prisma } = await import("../backend/src/lib/prisma");
  try {
    const course = await prisma.course.findUniqueOrThrow({
      where: { slug: COURSE_SLUG },
      select: { id: true }
    });
    const ids = [SOON_SESSION_ID, PAST_SESSION_ID, SUGGESTION_SESSION_ID];
    await prisma.classPost.deleteMany({ where: { courseId: course.id } });
    await prisma.classMaterial.deleteMany({ where: { courseId: course.id } });
    await prisma.classSeen.deleteMany({ where: { courseId: course.id } });
    await prisma.classJoin.deleteMany({ where: { sessionId: { in: ids } } });
    await prisma.meetParticipant.deleteMany({
      where: { sessionId: SUGGESTION_SESSION_ID }
    });
    await prisma.attendanceRecord.deleteMany({ where: { sessionId: { in: ids } } });
    await prisma.notification.deleteMany({
      where: {
        user: { email: E2E_POINTS_STUDENTS.desktop.email },
        title: { startsWith: `New in ${COURSE_TITLE}` }
      }
    });

    await prisma.liveSession.update({
      where: { id: SOON_SESSION_ID },
      data: {
        // Outside the 15-minute join window; the join test moves it inside.
        scheduledAt: new Date(Date.now() + 30 * 60_000),
        durationMinutes: 60,
        cancelledAt: null
      }
    });
    await prisma.liveSession.update({
      where: { id: PAST_SESSION_ID },
      data: {
        scheduledAt: new Date(Date.now() - 3 * 60 * 60_000),
        durationMinutes: 60,
        cancelledAt: null
      }
    });
    await prisma.liveSession.update({
      where: { id: SUGGESTION_SESSION_ID },
      data: {
        scheduledAt: new Date(Date.now() - 2 * 60 * 60_000),
        durationMinutes: 60,
        cancelledAt: null,
        meetProvider: "GOOGLE_MEET",
        meetSpace: "spaces/e2e-classroom-suggestions",
        attendanceSyncedAt: new Date()
      }
    });

    const student = await prisma.user.findUniqueOrThrow({
      where: { email: E2E_POINTS_STUDENTS.desktop.email },
      select: { id: true }
    });
    await prisma.attendanceRecord.create({
      data: { sessionId: PAST_SESSION_ID, userId: student.id, present: true }
    });
    await prisma.classJoin.create({
      data: { sessionId: SUGGESTION_SESSION_ID, userId: student.id }
    });
    await prisma.meetParticipant.create({
      data: {
        sessionId: SUGGESTION_SESSION_ID,
        participant: "conferenceRecords/e2e/participants/classroom-student",
        displayName: E2E_POINTS_STUDENTS.desktop.name,
        minutes: 45,
        matchedUserId: student.id
      }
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

async function markReturningVisitor(context: BrowserContext) {
  await context.addInitScript(() => {
    for (const key of ["home", "dashboard", "course-detail"]) {
      window.localStorage.setItem(`bems_tour_seen_${key}`, "1");
    }
  });
}

async function signInStudent(page: Page, which: "desktop" | "phone" = "desktop") {
  await signInAs(page, E2E_POINTS_STUDENTS[which].email);
}

async function signInTutor(page: Page) {
  const tutor = E2E_USERS.find((account) => account.key === "tutor");
  if (!tutor) throw new Error("The E2E Tutor fixture is missing.");
  await signInAs(page, tutor.email);
}

async function pageWidth(page: Page) {
  return page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth
  }));
}

test.beforeEach(async ({ page }) => {
  await resetClassroomFixtures();
  await page.addInitScript(() => {
    for (const key of ["home", "dashboard", "course-detail"]) {
      window.localStorage.setItem(`bems_tour_seen_${key}`, "1");
    }
  });
});

test("tutor posts an announcement, student sees it, and notification is sent", async ({
  browser
}) => {
  test.skip(test.info().project.name !== "desktop-chromium");

  const tutorContext = await browser.newContext();
  const studentContext = await browser.newContext();
  await markReturningVisitor(tutorContext);
  await markReturningVisitor(studentContext);
  const tutor = await tutorContext.newPage();
  const student = await studentContext.newPage();
  try {
    await signInTutor(tutor);
    await tutor.goto(`/classroom/${COURSE_SLUG}`);

    const announcement = `E2E announcement ${Date.now()}`;
    await tutor
      .getByPlaceholder("Share an update, reminder, or study prompt with the class...")
      .fill(announcement);
    await tutor.getByRole("button", { name: "Post", exact: true }).click();
    await expect(tutor.getByText(announcement, { exact: true })).toBeVisible();

    await signInStudent(student);
    await student.goto(`/classroom/${COURSE_SLUG}`);
    await expect(student.getByText(announcement, { exact: true })).toBeVisible();

    assertThrowawayDatabase();
    const { prisma } = await import("../backend/src/lib/prisma");
    try {
      await expect
        .poll(() =>
          prisma.notification.count({
            where: {
              user: { email: E2E_POINTS_STUDENTS.desktop.email },
              title: `New in ${COURSE_TITLE}`,
              message: announcement
            }
          })
        )
        .toBe(1);
    } finally {
      await prisma.$disconnect();
    }
  } finally {
    await studentContext.close();
    await tutorContext.close();
  }
});

test("student comments on a post and tutor deletes the comment", async ({
  browser
}) => {
  test.skip(test.info().project.name !== "desktop-chromium");

  const tutorContext = await browser.newContext();
  const studentContext = await browser.newContext();
  await markReturningVisitor(tutorContext);
  await markReturningVisitor(studentContext);
  const tutor = await tutorContext.newPage();
  const student = await studentContext.newPage();

  try {
    await signInTutor(tutor);
    await tutor.goto(`/classroom/${COURSE_SLUG}`);
    const message = `Comment target ${Date.now()}`;
    await tutor
      .getByPlaceholder("Share an update, reminder, or study prompt with the class...")
      .fill(message);
    await tutor.getByRole("button", { name: "Post", exact: true }).click();

    await signInStudent(student);
    await student.goto(`/classroom/${COURSE_SLUG}`);
    const post = student.locator("article").filter({ hasText: message });
    const comment = `Student comment ${Date.now()}`;
    await post.getByPlaceholder("Add a comment...").fill(comment);
    await post.getByRole("button", { name: "Send", exact: true }).click();
    await expect(post.getByText(comment, { exact: true })).toBeVisible();

    await tutor.reload();
    const tutorPost = tutor.locator("article").filter({ hasText: message });
    await expect(tutorPost.getByText(comment, { exact: true })).toBeVisible();
    await tutorPost.getByRole("button", { name: "Delete comment" }).click();
    await expect(tutorPost.getByText(comment, { exact: true })).toHaveCount(0);
  } finally {
    await studentContext.close();
    await tutorContext.close();
  }
});

test("tutor adds and reorders classroom materials", async ({ page }) => {
  await signInTutor(page);
  await page.goto(`/classroom/${COURSE_SLUG}`);
  await page.getByRole("button", { name: "Materials", exact: true }).click();

  for (const title of ["E2E Slides", "E2E Recording"]) {
    await page.getByPlaceholder("Title (e.g. Week 2 Slides)").fill(title);
    await page.getByPlaceholder("https:// link").fill(
      `https://materials.example.test/${encodeURIComponent(title)}`
    );
    await page.getByRole("button", { name: "Add material", exact: true }).click();
    // Wait for the save to finish (the form clears) before typing the next one.
    await expect(page.locator("main ul li").filter({ hasText: title })).toHaveCount(1);
    await expect(page.getByPlaceholder("Title (e.g. Week 2 Slides)")).toHaveValue("");
  }
  const rows = page.locator("main ul li");
  await expect(rows.nth(0)).toContainText("E2E Slides");
  await expect(rows.nth(1)).toContainText("E2E Recording");
  await rows.nth(1).getByRole("button", { name: "Move material up" }).click();
  await expect(rows.nth(0)).toContainText("E2E Recording");
  await expect(rows.nth(1)).toContainText("E2E Slides");
});

test("join stays disabled before the join window and opens the meeting link within it", async ({
  page
}) => {
  await signInStudent(page);
  await page.goto(`/classroom/${COURSE_SLUG}`);
  await page.getByRole("button", { name: "Live classes", exact: true }).click();
  const join = page
    .locator("div")
    .filter({ hasText: "E2E Classroom Starting Soon" })
    .getByRole("button", { name: "Opens 15 min before", exact: true })
    .first();
  await expect(join).toBeDisabled();

  assertThrowawayDatabase();
  const { prisma } = await import("../backend/src/lib/prisma");
  try {
    await prisma.liveSession.update({
      where: { id: SOON_SESSION_ID },
      data: { scheduledAt: new Date(Date.now() - 5 * 60_000) }
    });
  } finally {
    await prisma.$disconnect();
  }
  await page.reload();
  await page.getByRole("button", { name: "Live classes", exact: true }).click();
  const joinNow = page
    .locator("div")
    .filter({ hasText: "E2E Classroom Starting Soon" })
    .getByRole("button", { name: "Join class", exact: true })
    .first();
  // The test meeting address doesn't exist: serve a placeholder so the new tab keeps its URL.
  await page.context().route("https://meet.example.test/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<p>Meeting</p>" })
  );
  const popupPromise = page.waitForEvent("popup");
  await joinNow.click();
  const popup = await popupPromise;
  await expect(popup).toHaveURL("https://meet.example.test/e2e-classroom-soon");
  await popup.close();
});

test("past class shows its recording and attendance", async ({ page }) => {
  await signInStudent(page);
  await page.goto(`/classroom/${COURSE_SLUG}`);
  await page.getByRole("button", { name: "Live classes", exact: true }).click();
  const past = page.locator("div").filter({
    hasText: "E2E Classroom Past Session"
  });
  await expect(past.getByText("Present", { exact: true })).toBeVisible();
  await expect(
    past.getByRole("link", { name: "Watch recording", exact: false })
  ).toHaveAttribute(
    "href",
    "https://drive.example.test/e2e-classroom-recording"
  );
});

test("tutor accepts Meet attendance suggestions", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop-chromium");
  await signInTutor(page);
  await page.goto("/instructor/attendance");
  await page.getByLabel("Course", { exact: true }).selectOption({ label: COURSE_TITLE });
  await expect(
    page.getByText("E2E Classroom Attendance Suggestions", { exact: true })
  ).toBeVisible();
  await page
    .getByText("E2E Classroom Attendance Suggestions", { exact: true })
    .first()
    .click();
  await expect(page.getByRole("heading", { name: "Google Meet Sync & Suggestions" })).toBeVisible();
  await expect(
    page.getByRole("cell", { name: E2E_POINTS_STUDENTS.desktop.name, exact: true }).first()
  ).toBeVisible();
  await page.getByRole("button", { name: "Accept all", exact: true }).click();
  await expect(
    page.getByText("Attendance suggestions accepted and saved.", { exact: true })
  ).toBeVisible();

  assertThrowawayDatabase();
  const { prisma } = await import("../backend/src/lib/prisma");
  try {
    const student = await prisma.user.findUniqueOrThrow({
      where: { email: E2E_POINTS_STUDENTS.desktop.email },
      select: { id: true }
    });
    const attendance = await prisma.attendanceRecord.findUnique({
      where: {
        sessionId_userId: {
          sessionId: SUGGESTION_SESSION_ID,
          userId: student.id
        }
      }
    });
    expect(attendance).toMatchObject({
      present: true,
      source: "MEET_SUGGESTION",
      minutes: 45
    });
  } finally {
    await prisma.$disconnect();
  }
});

test("non-members cannot open a course classroom", async ({ page }) => {
  const student = E2E_USERS.find((account) => account.key === "student");
  if (!student) throw new Error("The E2E Student fixture is missing.");
  await signInAs(page, student.email);
  await page.goto(`/classroom/${COURSE_SLUG}`);
  await expect(
    page.getByText(
      "This classroom is for the course's confirmed students and tutors.",
      { exact: true }
    )
  ).toBeVisible();
});

test("classroom pages fit a 375px viewport", async ({ page }) => {
  test.skip(test.info().project.name !== "phone-chromium");

  await signInStudent(page, "phone");
  await page.goto("/classroom");
  let dimensions = await pageWidth(page);
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
  await page.locator(`a[href="/classroom/${COURSE_SLUG}"]`).click();

  for (const tab of [
    "Stream",
    "Live classes",
    "Materials",
    "People (2)",
    "My attendance"
  ]) {
    await page.getByRole("button", { name: tab, exact: true }).click();
    dimensions = await pageWidth(page);
    expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
  }
});
