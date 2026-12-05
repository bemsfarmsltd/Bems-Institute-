import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { Prisma, type UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { combine, DEFAULT_SCALE, DEFAULT_WEIGHTS, gradeFor, NUMBER_PATTERN, parseScale, parseWeights, ranks, ReportInputError } from "@/lib/report-cards";
import { cleanupTestData, createTestAdmin, createTestStudent, SessionAgent, TEST_PASSWORD, testEmail } from "./helpers";

const SLUG = `vitest-rc-${Date.now()}`;
const OTHER = `vitest-rc-other-${Date.now()}`;
const DAY = 24 * 60 * 60_000;
const ago = (days: number) => new Date(Date.now() - days * DAY);
let courseId = "";

let tutor: SessionAgent;
let outsiderTutor: SessionAgent;
let manager: SessionAgent;
let admin: SessionAgent;
let ada: { agent: SessionAgent; userId: string };
let bola: { agent: SessionAgent; userId: string };
let pending: { agent: SessionAgent; userId: string };

async function staff(label: string, role: UserRole) {
  const email = testEmail(label);
  const user = await prisma.user.create({ data: { name: `Vitest ${label}`, email, passwordHash: await hashPassword(TEST_PASSWORD), role } });
  const agent = new SessionAgent();
  expect((await agent.post("/api/auth/login", { email, password: TEST_PASSWORD })).status).toBe(200);
  return { agent, userId: user.id };
}

async function student(label: string, name: string, status: "ACTIVE" | "PENDING") {
  const s = await createTestStudent(label);
  await prisma.user.update({ where: { id: s.userId }, data: { name } });
  await prisma.enrollment.create({ data: { userId: s.userId, courseId, status, paymentStatus: "PAID_FULL", totalDue: 1, amountPaid: 1, createdAt: ago(30) } });
  return s;
}

async function examPaper(examId: string, userId: string, attemptNo: number, score: number, review: "PENDING" | "VOIDED" = "PENDING") {
  await prisma.examSession.create({
    data: { examId, userId, attemptNo, startedAt: ago(5), deadline: ago(5), paper: [], deviceTokenHash: "x", submittedAt: ago(5), score, passed: score >= 50, review }
  });
}

const part = (card: { components: { key: string; score: number | null }[] }, key: string) => card.components.find((c) => c.key === key)!;

beforeAll(async () => {
  const course = (slug: string) => ({ slug, title: `Vitest Report ${slug}`, tutor: "Tutor T", tutorRole: "Tutor", tagline: "x", priceFull: 1, priceParts: 1, deposit: 1, finalProject: "x" });
  courseId = (await prisma.course.create({ data: course(SLUG) })).id;
  const otherId = (await prisma.course.create({ data: course(OTHER) })).id;
  const t = await staff("rc-tutor", "INSTRUCTOR");
  tutor = t.agent;
  await prisma.courseInstructor.create({ data: { userId: t.userId, courseId } });
  const o = await staff("rc-outsider", "INSTRUCTOR");
  outsiderTutor = o.agent;
  await prisma.courseInstructor.create({ data: { userId: o.userId, courseId: otherId } });
  manager = (await staff("rc-manager", "MANAGEMENT")).agent;
  admin = (await createTestAdmin("rc-admin")).agent;
  ada = await student("rc-ada", "Ada Okafor", "ACTIVE");
  bola = await student("rc-bola", "Bola Johnson", "ACTIVE");
  pending = await student("rc-pending", "Pending Person", "PENDING");

  // Exams: one closed and released (counted), one closed but not released (warned), one still open (ignored).
  const exam = (title: string, released: boolean, closesAt: Date) =>
    prisma.exam.create({ data: { courseId, title, durationMinutes: 30, opensAt: ago(10), closesAt, status: "PUBLISHED", resultsReleasedAt: released ? ago(1) : null } });
  const mid = await exam("Midterm", true, ago(4));
  await examPaper(mid.id, ada.userId, 1, 60);
  await examPaper(mid.id, ada.userId, 2, 80);
  const hidden = await exam("Unreleased test", false, ago(3));
  await examPaper(hidden.id, ada.userId, 1, 10);
  await exam("Open exam", true, new Date(Date.now() + DAY));

  // Classes: two regular classes with attendance; orientation and cancelled ones don't count.
  const cls = (title: string, extra: Record<string, unknown> = {}) =>
    prisma.liveSession.create({ data: { courseId, title, scheduledAt: ago(7), ...extra } as never });
  const c1 = await cls("Class 1");
  const c2 = await cls("Class 2");
  const welcome = await cls("Orientation", { type: "WELCOME" });
  const cancelled = await cls("Cancelled", { cancelledAt: ago(8) });
  await prisma.attendanceRecord.createMany({
    data: [
      { sessionId: c1.id, userId: ada.userId, present: true },
      { sessionId: c2.id, userId: ada.userId, present: true },
      { sessionId: c1.id, userId: bola.userId, present: true },
      { sessionId: welcome.id, userId: bola.userId, present: false },
      { sessionId: cancelled.id, userId: bola.userId, present: false }
    ]
  });

  // Projects: Ada graded 90 on the first; Bola handed in but not graded; nobody did the second.
  const a1 = await prisma.assignment.create({ data: { courseId, title: "Project 1", brief: "x", requirements: [], rubric: [], type: "MILESTONE", order: 1 } });
  await prisma.assignment.create({ data: { courseId, title: "Project 2", brief: "x", requirements: [], rubric: [], type: "CAPSTONE", order: 2 } });
  await prisma.submission.create({ data: { assignmentId: a1.id, userId: ada.userId, githubUrl: "https://github.com/x/y", score: 90, status: "GRADED", createdAt: ago(6) } });
  await prisma.submission.create({ data: { assignmentId: a1.id, userId: bola.userId, githubUrl: "https://github.com/x/z", createdAt: ago(6) } });

  // Quizzes: Ada's best on-time score is 70 (a late 100 doesn't count).
  const quiz = await prisma.quiz.create({ data: { courseId, title: "Quiz 1", description: "x" } });
  await prisma.quizAttempt.createMany({
    data: [
      { quizId: quiz.id, userId: ada.userId, score: 50, passed: false, answers: {}, createdAt: ago(6) },
      { quizId: quiz.id, userId: ada.userId, score: 70, passed: true, answers: {}, createdAt: ago(5) },
      { quizId: quiz.id, userId: ada.userId, score: 100, passed: true, answers: {}, late: true, createdAt: ago(5) }
    ]
  });
});

afterAll(async () => {
  await prisma.siteSettings.updateMany({ where: { id: "singleton" }, data: { reportScale: Prisma.DbNull, reportShowPosition: false } });
  await cleanupTestData();
  await prisma.course.deleteMany({ where: { slug: { in: [SLUG, OTHER] } } });
});

describe("report card rules", () => {
  it("checks weights add up to 100", () => {
    expect(parseWeights({ exams: 50, attendance: 20, projects: 20, quizzes: 10 })).toEqual({ exams: 50, attendance: 20, projects: 20, quizzes: 10 });
    expect(() => parseWeights({ exams: 50, attendance: 20, projects: 20, quizzes: 5 })).toThrow(ReportInputError);
    expect(() => parseWeights({ exams: 50.5, attendance: 19.5, projects: 20, quizzes: 10 })).toThrow(ReportInputError);
    expect(() => parseWeights({ exams: 100 })).toThrow(ReportInputError);
  });

  it("checks grade bands", () => {
    expect(parseScale([{ grade: "F", min: 0, remark: "" }, { grade: "P", min: 50, remark: "Pass" }]).map((b) => b.grade)).toEqual(["P", "F"]);
    expect(() => parseScale([{ grade: "A", min: 50, remark: "" }, { grade: "B", min: 40, remark: "" }])).toThrow(/start at 0/);
    expect(() => parseScale([{ grade: "A", min: 0, remark: "" }, { grade: "a", min: 40, remark: "" }])).toThrow(/once/);
    expect(() => parseScale([{ grade: "A", min: 0, remark: "" }])).toThrow(ReportInputError);
  });

  it("grades on the default bands", () => {
    expect(gradeFor(70, DEFAULT_SCALE).grade).toBe("A");
    expect(gradeFor(69, DEFAULT_SCALE).grade).toBe("B");
    expect(gradeFor(50, DEFAULT_SCALE).grade).toBe("C");
    expect(gradeFor(45, DEFAULT_SCALE).grade).toBe("D");
    expect(gradeFor(44, DEFAULT_SCALE).grade).toBe("F");
    expect(gradeFor(0, DEFAULT_SCALE).grade).toBe("F");
  });

  it("leaves out parts with nothing to count and scales the rest", () => {
    expect(combine({ exams: 80, attendance: 100, projects: 90, quizzes: 70 }, DEFAULT_WEIGHTS)).toBe(84);
    expect(combine({ exams: 0, attendance: 50, projects: null, quizzes: null }, DEFAULT_WEIGHTS)).toBe(10);
    expect(combine({}, DEFAULT_WEIGHTS)).toBeNull();
    expect(ranks([90, 80, 80, null, 70])).toEqual([1, 2, 2, null, 4]);
  });
});

let roundId = "";
let adaCardId = "";
let bolaCardId = "";

describe("making report cards", () => {
  it("keeps report cards to the course's tutors, admins and management", async () => {
    expect((await new SessionAgent().get("/api/report-cards/manage/courses")).status).toBe(401);
    expect((await ada.agent.get("/api/report-cards/manage/courses")).status).toBe(403);
    expect((await outsiderTutor.post(`/api/report-cards/manage/courses/${courseId}/rounds`, { title: "Nope", kind: "MID" })).status).toBe(403);
    expect((await manager.post(`/api/report-cards/manage/courses/${courseId}/rounds`, { title: "Nope", kind: "MID" })).status).toBe(403);
    const mine = await tutor.get("/api/report-cards/manage/courses");
    expect(mine.body.courses.map((c: { id: string }) => c.id)).toEqual([courseId]);
    expect(mine.body.courses[0]).toMatchObject({ access: "manage", weights: DEFAULT_WEIGHTS, weightsAreDefault: true });
  });

  it("works out a mid-course card from exams, attendance, projects and quizzes", async () => {
    expect((await tutor.post(`/api/report-cards/manage/courses/${courseId}/rounds`, { title: "", kind: "MID" })).status).toBe(400);
    expect((await tutor.post(`/api/report-cards/manage/courses/${courseId}/rounds`, { title: "X", kind: "TERM" })).status).toBe(400);
    const res = await tutor.post(`/api/report-cards/manage/courses/${courseId}/rounds`, { title: "Mid-course report", kind: "MID" });
    expect(res.status).toBe(201);
    roundId = res.body.round.id;
    expect(res.body.round).toMatchObject({ status: "DRAFT", kind: "MID", cardCount: 2 });
    expect(res.body.warnings.join(" ")).toMatch(/Unreleased test/);
    expect(res.body.warnings.join(" ")).toMatch(/1 project handed in but not graded/);

    const cards = res.body.cards;
    expect(cards.map((c: { student: { name: string } }) => c.student.name)).toEqual(["Ada Okafor", "Bola Johnson"]);
    const [a, b] = cards;
    adaCardId = a.id;
    bolaCardId = b.id;
    expect(part(a, "exams").score).toBe(80);
    expect(part(a, "attendance").score).toBe(100);
    expect(part(a, "projects").score).toBe(90);
    expect(part(a, "quizzes").score).toBe(70);
    expect(a).toMatchObject({ total: 84, grade: "A", remark: "Excellent", position: null, number: null });

    expect(part(b, "exams").score).toBe(0); // missed
    expect(part(b, "attendance").score).toBe(50);
    expect(part(b, "projects").score).toBeNull(); // not graded yet
    expect(part(b, "quizzes").score).toBeNull();
    expect(b).toMatchObject({ total: 10, grade: "F" });
  });

  it("counts projects not handed in as 0 in a final round", async () => {
    const res = await tutor.post(`/api/report-cards/manage/courses/${courseId}/rounds`, { title: "Final", kind: "FINAL" });
    const [a, b] = res.body.cards;
    expect(part(a, "projects").score).toBe(45);
    expect(part(b, "projects").score).toBe(0);
    expect((await tutor.delete(`/api/report-cards/manage/rounds/${res.body.round.id}`)).status).toBe(204);
  });

  it("lets the tutor change a score with a reason, and comment", async () => {
    const path = `/api/report-cards/manage/cards/${bolaCardId}`;
    expect((await tutor.patch(path, { overrides: { exams: { score: 40 } } })).status).toBe(400);
    expect((await tutor.patch(path, { overrides: { exams: { score: 140, note: "x" } } })).status).toBe(400);
    expect((await outsiderTutor.patch(path, { comment: "Hi" })).status).toBe(403);
    const res = await tutor.patch(path, { overrides: { exams: { score: 40, note: "Sat the make-up paper" } }, comment: "Keep coming to class." });
    expect(res.status).toBe(200);
    expect(part(res.body.card, "exams")).toMatchObject({ score: 40, auto: 0, overridden: true, note: "Sat the make-up paper" });
    expect(res.body.card).toMatchObject({ total: 42, grade: "F", comment: "Keep coming to class." });
    // A refresh keeps the change and the comment.
    const again = await tutor.post(`/api/report-cards/manage/rounds/${roundId}/refresh`);
    const b = again.body.cards.find((c: { id: string }) => c.id === bolaCardId);
    expect(b).toMatchObject({ total: 42, comment: "Keep coming to class." });
    // Back to the site's score.
    const back = await tutor.patch(path, { overrides: { exams: null } });
    expect(back.body.card.total).toBe(10);
    await tutor.patch(path, { overrides: { exams: { score: 40, note: "Sat the make-up paper" } } });
  });

  it("lets management look but not change anything", async () => {
    const res = await manager.get(`/api/report-cards/manage/rounds/${roundId}`);
    expect(res.status).toBe(200);
    expect(res.body.access).toBe("view");
    expect((await manager.post(`/api/report-cards/manage/rounds/${roundId}/refresh`)).status).toBe(403);
    expect((await manager.patch(`/api/report-cards/manage/cards/${adaCardId}`, { comment: "x" })).status).toBe(403);
    expect((await outsiderTutor.get(`/api/report-cards/manage/rounds/${roundId}`)).status).toBe(403);
  });

  it("hides drafts from students", async () => {
    expect((await ada.agent.get(`/api/report-cards/${adaCardId}`)).status).toBe(404);
    expect((await ada.agent.get("/api/report-cards/mine")).body.cards).toEqual([]);
    expect((await pending.agent.get(`/api/report-cards/${adaCardId}`)).status).toBe(404);
  });

  it("exports the round as CSV", async () => {
    const res = await tutor.get(`/api/report-cards/manage/rounds/${roundId}/export.csv`);
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/text\/csv/);
    expect(res.text).toMatch(/Ada Okafor/);
    expect(res.text.split("\n")[0]).toMatch(/Exams.*Attendance.*Projects.*Quizzes.*Total.*Grade/);
  });
});

describe("releasing", () => {
  let adaNumber = "";

  it("numbers the cards, tells the students and freezes the round", async () => {
    const res = await tutor.post(`/api/report-cards/manage/rounds/${roundId}/release`);
    expect(res.status).toBe(200);
    expect(res.body.round.status).toBe("RELEASED");
    for (const c of res.body.cards) expect(c.number).toMatch(NUMBER_PATTERN);
    adaNumber = res.body.cards[0].number;
    expect(await prisma.notification.count({ where: { userId: ada.userId, linkUrl: `/report-cards/${adaCardId}` } })).toBe(1);

    expect((await tutor.post(`/api/report-cards/manage/rounds/${roundId}/release`)).status).toBe(409);
    expect((await tutor.post(`/api/report-cards/manage/rounds/${roundId}/refresh`)).status).toBe(409);
    expect((await tutor.patch(`/api/report-cards/manage/cards/${adaCardId}`, { comment: "late" })).status).toBe(409);
    expect((await tutor.delete(`/api/report-cards/manage/rounds/${roundId}`)).status).toBe(409);
  });

  it("shows students their own card only", async () => {
    const mine = await ada.agent.get("/api/report-cards/mine");
    expect(mine.body.cards).toHaveLength(1);
    expect(mine.body.cards[0]).toMatchObject({ id: adaCardId, grade: "A", total: 84, title: "Mid-course report" });
    const card = await ada.agent.get(`/api/report-cards/${adaCardId}`);
    expect(card.status).toBe(200);
    expect(card.body.access).toBe("student");
    expect(card.body.card).toMatchObject({ status: "RELEASED", releasedByName: "Vitest rc-tutor", student: { name: "Ada Okafor" } });
    expect(card.body.card.verifyUrl).toContain(`/verify/report/${adaNumber}`);
    expect((await bola.agent.get(`/api/report-cards/${adaCardId}`)).status).toBe(404);
  });

  it("lets anyone check a number, without the breakdown", async () => {
    const res = await new SessionAgent().get(`/api/report-cards/verify/${adaNumber}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ valid: true, studentName: "Ada Okafor", grade: "A", total: 84, status: "RELEASED" });
    expect(res.body.components).toBeUndefined();
    expect((await new SessionAgent().get(`/api/report-cards/verify/${adaNumber.slice(0, -4)}AAAA`)).status).toBe(404);
    expect((await new SessionAgent().get("/api/report-cards/verify/not-a-number")).status).toBe(404);
  });

  it("lets only admins revoke, and the check then says so", async () => {
    expect((await tutor.post(`/api/report-cards/manage/cards/${adaCardId}/revoke`, { reason: "Wrong" })).status).toBe(403);
    expect((await admin.post(`/api/report-cards/manage/cards/${adaCardId}/revoke`, {})).status).toBe(400);
    const res = await admin.post(`/api/report-cards/manage/cards/${adaCardId}/revoke`, { reason: "Exam score was entered wrongly" });
    expect(res.status).toBe(200);
    expect(res.body.card.status).toBe("REVOKED");
    expect((await admin.post(`/api/report-cards/manage/cards/${adaCardId}/revoke`, { reason: "again" })).status).toBe(409);
    const check = await new SessionAgent().get(`/api/report-cards/verify/${adaNumber}`);
    expect(check.body).toMatchObject({ valid: false, status: "REVOKED" });
  });
});

describe("admin settings", () => {
  it("lets admins set a course's weights and the bands, and new rounds use them", async () => {
    const w = `/api/report-cards/manage/courses/${courseId}/weights`;
    expect((await tutor.put(w, { exams: 50, attendance: 20, projects: 20, quizzes: 10 })).status).toBe(403);
    expect((await admin.put(w, { exams: 50, attendance: 20, projects: 20, quizzes: 20 })).status).toBe(400);
    expect((await admin.put(w, { exams: 40, attendance: 40, projects: 10, quizzes: 10 })).status).toBe(200);

    expect((await tutor.put("/api/report-cards/settings", { showPosition: true })).status).toBe(403);
    expect((await admin.put("/api/report-cards/settings", { scale: [{ grade: "A", min: 10, remark: "" }] })).status).toBe(400);
    const set = await admin.put("/api/report-cards/settings", { showPosition: true, scale: [{ grade: "P", min: 40, remark: "Pass" }, { grade: "F", min: 0, remark: "Fail" }] });
    expect(set.status).toBe(200);
    expect(set.body).toMatchObject({ showPosition: true, scale: [{ grade: "P" }, { grade: "F" }] });

    const res = await tutor.post(`/api/report-cards/manage/courses/${courseId}/rounds`, { title: "With new rules", kind: "MID" });
    expect(res.body.round.weights).toEqual({ exams: 40, attendance: 40, projects: 10, quizzes: 10 });
    const [a, b] = res.body.cards;
    // Ada: (40*80 + 40*100 + 10*90 + 10*70) / 100 = 88. Bola: (40*0 + 40*50) / 80 = 25.
    expect(a).toMatchObject({ total: 88, grade: "P", position: 1, classSize: 2 });
    expect(b).toMatchObject({ total: 25, grade: "F", position: 2, classSize: 2 });

    const reset = await admin.put("/api/report-cards/settings", { scale: null, showPosition: false });
    expect(reset.body.scale).toEqual(DEFAULT_SCALE);
  });
});
