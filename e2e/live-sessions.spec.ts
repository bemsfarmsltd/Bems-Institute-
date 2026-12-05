import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { E2E_PASSWORD, E2E_USERS } from "./test-data";

const PUBLIC_SESSION_ID = "e2e-live-public-session";
const STUDENTS_SESSION_TITLE = "E2E Students-Only Live Session";
const PUBLIC_SESSION_TITLE = "E2E Public Live Session";
const PUBLIC_SESSION_DESCRIPTION = "A public session for browser-test coverage.";
const PUBLIC_MEETING_URL = "https://meet.example.test/e2e-public";
const STUDENTS_MEETING_URL = "https://meet.example.test/e2e-students";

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
});

test.afterEach(async () => {
  expect(pageErrors, "uncaught page errors").toEqual([]);
  expect(serverErrors, "HTTP 5xx responses").toEqual([]);
});

async function signInAs(page: Page, key: "student" | "tutor") {
  const account = E2E_USERS.find((user) => user.key === key);
  if (!account) throw new Error(`E2E ${key} fixture is missing.`);

  await page.goto("/login");
  await page.getByLabel("Email address *", { exact: true }).fill(account.email);
  await page.getByLabel("Password *", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await page.waitForURL((url) => url.pathname !== "/login");
}

function localDateTimeInHours(hours: number) {
  const date = new Date(Date.now() + hours * 60 * 60 * 1000);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

test("a visitor can view a public session and download its calendar without a join link", async ({
  page
}) => {
  await page.goto("/live");
  await expect(page.getByRole("heading", { name: "Live sessions", level: 1 })).toBeVisible();

  const publicSession = page.locator("article").filter({ hasText: PUBLIC_SESSION_TITLE });
  await expect(publicSession).toBeVisible();
  await expect(publicSession.getByRole("link", { name: "Enrol to join", exact: true })).toHaveAttribute(
    "href",
    "/courses/e2e-quiz-course"
  );
  await expect(publicSession.locator(`a[href="${PUBLIC_MEETING_URL}"]`)).toHaveCount(0);
  await expect(page.getByText(STUDENTS_SESSION_TITLE, { exact: true })).toHaveCount(0);
  await expect(page.locator(`a[href="${STUDENTS_MEETING_URL}"]`)).toHaveCount(0);

  await publicSession
    .getByRole("link", { name: PUBLIC_SESSION_TITLE, exact: true })
    .click();
  await expect(page).toHaveURL(new RegExp(`/live/${PUBLIC_SESSION_ID}$`));
  await expect(page.getByText(PUBLIC_SESSION_DESCRIPTION, { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Enrol to join", exact: true })).toBeVisible();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("link", { name: "Add to calendar", exact: true }).click();
  const calendar = await downloadPromise;
  expect(calendar.suggestedFilename()).toBe(`bems-live-session-${PUBLIC_SESSION_ID}.ics`);
  const calendarPath = await calendar.path();
  if (!calendarPath) throw new Error("The live-session calendar download has no file.");
  const calendarContents = await readFile(calendarPath, "utf8");
  expect(calendarContents).toContain(
    "SUMMARY:E2E Public Live Session (E2E Quiz Course)"
  );
  expect(calendarContents).toContain(`/live/${PUBLIC_SESSION_ID}`);
  expect(calendarContents).not.toContain(PUBLIC_MEETING_URL);
});

test("a confirmed student sees the students-only session and joins from the classroom", async ({ page }) => {
  await signInAs(page, "student");
  await page.goto("/live");
  await expect(page.getByRole("heading", { name: "Live sessions", level: 1 })).toBeVisible();

  const studentsSession = page.locator("article").filter({ hasText: STUDENTS_SESSION_TITLE });
  await expect(studentsSession).toBeVisible();
  await expect(
    studentsSession.getByRole("link", { name: "Join in your classroom", exact: true })
  ).toHaveAttribute("href", "/classroom/e2e-quiz-course");
  await expect(page.locator(`a[href="${STUDENTS_MEETING_URL}"]`)).toHaveCount(0);
});

test("a tutor can schedule, edit, and cancel a live session", async ({ page }) => {
  await signInAs(page, "tutor");
  await page.goto("/instructor/attendance");
  await expect(
    page.getByRole("heading", { name: "Live Sessions & Attendance", exact: true })
  ).toBeVisible();

  const courseSelect = page.getByLabel("Course", { exact: true });
  await expect(courseSelect.locator("option", { hasText: "E2E Quiz Course" })).toHaveCount(1);
  await courseSelect.selectOption({ label: "E2E Quiz Course" });

  const title = `E2E Tutor Session ${Date.now()}`;
  const editedTitle = `${title} (edited)`;
  await page.getByLabel("Title", { exact: true }).fill(title);
  await page.getByLabel("Date & time", { exact: true }).fill(localDateTimeInHours(4));
  await page.getByLabel("Length (minutes)", { exact: true }).fill("45");
  await page.getByLabel("Place", { exact: true }).selectOption("UMUAHIA_LAB");
  await page.getByLabel("Who can see it", { exact: true }).selectOption("STUDENTS");
  await page
    .getByLabel("Meeting link (https://) — optional", { exact: true })
    .fill("https://meet.example.test/e2e-tutor");
  await page
    .getByLabel("Description — optional", { exact: true })
    .fill("A session created and managed by the browser test.");
  await page.getByRole("button", { name: "Create Session", exact: true }).click();
  await expect(page.getByText("Live session created.", { exact: true })).toBeVisible();

  const sessionRow = page.getByText(title, { exact: true }).locator("xpath=../..");
  await sessionRow.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Edit Live Session" })).toBeVisible();
  await page.getByLabel("Title", { exact: true }).last().fill(editedTitle);
  await page
    .getByLabel("Description", { exact: true })
    .fill("Updated by the live-session browser test.");
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(page.getByText("Live session updated.", { exact: true })).toBeVisible();

  const editedSessionRow = page.getByText(editedTitle, { exact: true }).locator("xpath=../..");
  await editedSessionRow.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Cancel Live Session?" })).toBeVisible();
  await page.getByLabel("Reason (optional)", { exact: true }).fill("E2E test cancellation");
  await page.getByRole("button", { name: "Confirm Cancel", exact: true }).click();
  await expect(
    page.getByText("Session cancelled and students notified.", { exact: true })
  ).toBeVisible();
  await expect(editedSessionRow.getByText("Cancelled", { exact: true })).toBeVisible();
  await expect(editedSessionRow.getByText("Reason: E2E test cancellation")).toBeVisible();
});

test("the live schedule fits a 375px viewport", async ({ page }) => {
  test.skip(
    test.info().project.name !== "phone-chromium",
    "The 375px layout check runs in the phone project."
  );
  expect(page.viewportSize()?.width).toBe(375);

  await page.goto("/live");
  await expect(page.getByRole("heading", { name: "Live sessions", level: 1 })).toBeVisible();
  await expect(
    page.locator("article").filter({ hasText: PUBLIC_SESSION_TITLE })
  ).toBeVisible();

  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth
  }));
  expect(dimensions.content, "live schedule should fit a 375px viewport").toBeLessThanOrEqual(
    dimensions.viewport
  );
});
