import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { ExamSession, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { cleanEvents, countWarnings, scorePaper, studentView, isCounted, MAX_EVENTS_PER_CALL } from "@/lib/exams";
import { createTestStudent, cleanupTestData, SessionAgent, TEST_PASSWORD, testEmail } from "./helpers";

// EMS Phase 1 exams: the window, attempts, one device at a time, saved
// answers, time-up, warnings, tutor review and release. See lib/exams.ts.

const STAMP = Date.now();
const SLUG = `vitest-exam-${STAMP}`;
const OTHER_SLUG = `vitest-exam-other-${STAMP}`;
let courseId = "";
let otherCourseId = "";
const H = (token: string) => ({ "X-Exam-Device": token });
const KEY_FIELDS = ["correctOption", "correctOptions", "acceptedAnswers", "explanation"];

async function user(label: string, role: UserRole) {
  const email = testEmail(label);
  const u = await prisma.user.create({ data: { name: `Vitest ${label}`, email, passwordHash: await hashPassword(TEST_PASSWORD), role } });
  const agent = new SessionAgent();
  expect((await agent.post("/api/auth/login", { email, password: TEST_PASSWORD })).status).toBe(200);
  return { agent, userId: u.id };
}

async function student(label: string, course = courseId) {
  const s = await createTestStudent(label);
  await prisma.enrollment.create({ data: { userId: s.userId, courseId: course, status: "ACTIVE", paymentStatus: "PAID_FULL", totalDue: 1, amountPaid: 1 } });
  return s;
}

let tutor: SessionAgent;
let admin: SessionAgent;

const hour = 3600_000;
function examBody(extra: Record<string, unknown> = {}) {
  return {
    courseId, title: "Vitest Exam", instructions: "Answer all.", durationMinutes: 30,
    opensAt: new Date(Date.now() - hour).toISOString(), closesAt: new Date(Date.now() + 3 * hour).toISOString(),
    passingScore: 50, maxWarnings: 2, ...extra
  };
}
const QUESTIONS = [
  { type: "SINGLE", prompt: "2+2?", options: ["3", "4", "5"], correctOption: 1, explanation: "Sums." },
  { type: "TRUE_FALSE", prompt: "HTML is markup?", correctOption: 0 },
  { type: "SHORT_TEXT", prompt: "Tag for a link?", acceptedAnswers: ["a", "anchor"] }
];

/** A published exam with the three questions; returns its id. */
async function publishedExam(extra: Record<string, unknown> = {}) {
  const created = await tutor.post("/api/exams/manage", examBody(extra));
  expect(created.status).toBe(201);
  const id = created.body.exam.id as string;
  for (const q of QUESTIONS) expect((await tutor.post(`/api/exams/manage/${id}/questions`, q)).status).toBe(201);
  const pub = await tutor.post(`/api/exams/manage/${id}/publish`);
  expect(pub.status).toBe(200);
  return id;
}

/** Answers for every question on a paper, all correct. */
async function rightAnswers(examId: string, questions: { id: string; prompt: string }[]) {
  const qs = await prisma.examQuestion.findMany({ where: { examId } });
  const out: Record<string, unknown> = {};
  for (const p of questions) {
    const q = qs.find((x) => x.id === p.id)!;
    out[q.id] = q.type === "SHORT_TEXT" ? q.acceptedAnswers[0] : q.correctOption;
  }
  return out;
}

beforeAll(async () => {
  const c = await prisma.course.create({ data: { slug: SLUG, title: "Vitest Exam Course", tutor: "T", tutorRole: "Tutor", tagline: "x", priceFull: 1, priceParts: 1, deposit: 1, finalProject: "x" } });
  const o = await prisma.course.create({ data: { slug: OTHER_SLUG, title: "Vitest Other Course", tutor: "T", tutorRole: "Tutor", tagline: "x", priceFull: 1, priceParts: 1, deposit: 1, finalProject: "x" } });
  courseId = c.id;
  otherCourseId = o.id;
  const t = await user("exam-tutor", "INSTRUCTOR");
  await prisma.courseInstructor.create({ data: { userId: t.userId, courseId } });
  tutor = t.agent;
  admin = (await user("exam-admin", "ADMIN")).agent;
});

afterAll(async () => {
  await cleanupTestData();
  await prisma.course.deleteMany({ where: { slug: { in: [SLUG, OTHER_SLUG] } } });
});

describe("exam rules (unit)", () => {
  const exam = { requireFullscreen: true, blockCopyPaste: true };
  const at = (ms: number) => new Date(1_000_000 + ms);

  it("merges counted events close together into one warning and ignores logged-only ones", () => {
    const events = [
      { type: "FULLSCREEN_EXIT", at: at(0), detail: undefined },
      { type: "WINDOW_BLUR", at: at(500), detail: undefined },
      { type: "CONTEXT_MENU", at: at(4000), detail: undefined },
      { type: "TAB_HIDDEN", at: at(10_000), detail: undefined }
    ];
    const r = countWarnings(exam, events, 0, null);
    expect(r.flags).toEqual([true, false, false, true]);
    expect(r.warnings).toBe(2);
  });

  it("doesn't count full screen or copy/paste when those rules are off", () => {
    const relaxed = { requireFullscreen: false, blockCopyPaste: false };
    expect(isCounted(relaxed, "FULLSCREEN_EXIT")).toBe(false);
    expect(isCounted(relaxed, "PASTE")).toBe(false);
    expect(isCounted(relaxed, "TAB_HIDDEN")).toBe(true);
  });

  it("keeps only known browser events, clamps their times and caps a batch", () => {
    const start = new Date("2026-12-04T10:00:00Z");
    const now = new Date("2026-12-04T10:10:00Z");
    const raw = [
      { type: "AUTO_SUBMIT", at: now.toISOString() },
      { type: "COPY", at: "2020-01-01T00:00:00Z" },
      { type: "PASTE", at: "2030-01-01T00:00:00Z", detail: { x: "y".repeat(2000) } },
      ...Array.from({ length: 100 }, () => ({ type: "RESIZE" }))
    ];
    const events = cleanEvents(raw, start, now);
    expect(events.length).toBe(MAX_EVENTS_PER_CALL - 1);
    expect(events.some((e) => e.type === "AUTO_SUBMIT")).toBe(false);
    expect(events.find((e) => e.type === "COPY")!.at).toEqual(start);
    expect(events.find((e) => e.type === "PASTE")!.at).toEqual(now);
    expect(JSON.stringify(events.find((e) => e.type === "PASTE")!.detail).length).toBeLessThan(600);
  });

  it("applies a tutor's point overrides to the score", () => {
    const q = { id: "q1", examId: "e", type: "SHORT_TEXT", prompt: "p", options: [], correctOption: 0, correctOptions: [], acceptedAnswers: ["yes"], points: 4, imageUrl: null, order: 1, explanation: null, createdAt: new Date(), updatedAt: new Date() };
    expect(scorePaper({ passingScore: 50 }, [q], { q1: "yep" }, null).score).toBe(0);
    const r = scorePaper({ passingScore: 50 }, [q], { q1: "yep" }, { q1: 3 });
    expect(r.score).toBe(75);
    expect(r.passed).toBe(true);
  });

  it("works out a student's state", () => {
    const now = new Date();
    const exam = { opensAt: new Date(now.getTime() - hour), closesAt: new Date(now.getTime() + hour), maxAttempts: 1, resultsReleasedAt: null, status: "PUBLISHED" as const };
    expect(studentView(exam, [], null, now).state).toBe("open");
    expect(studentView({ ...exam, opensAt: new Date(now.getTime() + hour), closesAt: new Date(now.getTime() + 2 * hour) }, [], null, now).state).toBe("upcoming");
    expect(studentView({ ...exam, closesAt: new Date(now.getTime() - 1) }, [], null, now).state).toBe("missed");
    const done = { submittedAt: now, score: 80, review: "PENDING" } as ExamSession;
    expect(studentView(exam, [done], null, now).state).toBe("submitted");
    expect(studentView(exam, [done], { extraAttempts: 1, closesAt: null }, now).state).toBe("open");
    expect(studentView({ ...exam, resultsReleasedAt: now }, [done], null, now).state).toBe("released");
  });
});

describe("exams (API)", () => {
  it("lets only the course's tutors and admins manage its exams", async () => {
    const other = await user("exam-other-tutor", "INSTRUCTOR");
    expect((await other.agent.post("/api/exams/manage", examBody())).status).toBe(403);
    expect((await other.agent.post("/api/exams/manage", examBody({ courseId: otherCourseId }))).status).toBe(403);
    const s = await student("exam-not-staff");
    expect((await s.agent.get("/api/exams/manage")).status).toBe(403);
    const created = await admin.post("/api/exams/manage", examBody());
    expect(created.status).toBe(201);
    expect((await other.agent.get(`/api/exams/manage/${created.body.exam.id}`)).status).toBe(403);
    expect((await tutor.get(`/api/exams/manage/${created.body.exam.id}`)).status).toBe(200);
  });

  it("validates settings and refuses to publish an empty exam", async () => {
    expect((await tutor.post("/api/exams/manage", examBody({ durationMinutes: 0 }))).status).toBe(400);
    const tooShort = examBody({ durationMinutes: 120, opensAt: new Date().toISOString(), closesAt: new Date(Date.now() + hour).toISOString() });
    expect((await tutor.post("/api/exams/manage", tooShort)).status).toBe(400);
    const created = await tutor.post("/api/exams/manage", examBody());
    const pub = await tutor.post(`/api/exams/manage/${created.body.exam.id}/publish`);
    expect(pub.status).toBe(400);
    expect(pub.body.error).toMatch(/question/i);
    // Drafts are invisible to students.
    const s = await student("exam-draft");
    expect((await s.agent.get(`/api/exams/${created.body.exam.id}`)).status).toBe(404);
  });

  it("runs a paper: rules agreement, no answer keys, saving, resuming, one device, submitting", async () => {
    const id = await publishedExam();
    const s = await student("exam-writer");
    const outsider = await createTestStudent("exam-outsider");

    const mine = await s.agent.get("/api/exams/mine");
    expect(mine.body.exams.find((e: { id: string }) => e.id === id).state).toBe("open");
    expect((await outsider.agent.get(`/api/exams/${id}`)).status).toBe(403);
    expect((await tutor.post(`/api/exams/${id}/start`, { agreedToRules: true })).status).toBe(403);
    expect((await s.agent.post(`/api/exams/${id}/start`, {})).status).toBe(400);

    const start = await s.agent.post(`/api/exams/${id}/start`, { agreedToRules: true });
    expect(start.status).toBe(201);
    const raw = JSON.stringify(start.body);
    for (const k of KEY_FIELDS) expect(raw).not.toContain(k);
    expect(start.body.questions).toHaveLength(3);
    const token1 = start.body.deviceToken as string;
    const sessionId = start.body.sessionId as string;

    const answers = await rightAnswers(id, start.body.questions);
    const [firstId] = Object.keys(answers);
    expect((await s.agent.put(`/api/exams/sessions/${sessionId}/answers`, { answers: { [firstId]: answers[firstId] } })).status).toBe(409);
    const saved = await s.agent.put(`/api/exams/sessions/${sessionId}/answers`, { answers: { [firstId]: answers[firstId] } }, H(token1));
    expect(saved.status).toBe(200);

    // A reload in the same tab sends its token: same paper, saved answer, no device change.
    const reload = await s.agent.post(`/api/exams/${id}/start`, { agreedToRules: true }, H(token1));
    expect(reload.status).toBe(200);
    expect(reload.body.sessionId).toBe(sessionId);
    expect(reload.body.answers[firstId]).toEqual(answers[firstId]);
    const token2 = reload.body.deviceToken as string;
    expect(await prisma.examEvent.count({ where: { sessionId, type: "DEVICE_CHANGE" } })).toBe(0);

    // Another device takes over; the old tab is refused.
    const other = await s.agent.post(`/api/exams/${id}/start`, { agreedToRules: true });
    expect(other.status).toBe(200);
    const token3 = other.body.deviceToken as string;
    expect(await prisma.examEvent.count({ where: { sessionId, type: "DEVICE_CHANGE" } })).toBe(1);
    const stale = await s.agent.put(`/api/exams/sessions/${sessionId}/answers`, { answers }, H(token2));
    expect(stale.status).toBe(409);
    expect(stale.body.code).toBe("DEVICE_REPLACED");

    const submit = await s.agent.post(`/api/exams/sessions/${sessionId}/submit`, { answers }, H(token3));
    expect(submit.status).toBe(200);
    expect(submit.body.reason).toBe("STUDENT");
    const again = await s.agent.post(`/api/exams/sessions/${sessionId}/submit`, { answers }, H(token3));
    expect(again.body.code).toBe("SUBMITTED");
    const row = await prisma.examSession.findUnique({ where: { id: sessionId } });
    expect(row!.score).toBe(100);

    // One attempt allowed; results stay hidden until release.
    const retry = await s.agent.post(`/api/exams/${id}/start`, { agreedToRules: true });
    expect(retry.status).toBe(409);
    expect(retry.body.code).toBe("CANNOT_START");
    const early = await s.agent.get(`/api/exams/${id}/result`);
    expect(early.status).toBe(409);
    expect(early.body.code).toBe("NOT_RELEASED");
    expect((await s.agent.get(`/api/exams/${id}`)).body.state).toBe("submitted");
  });

  it("submits with the saved answers when time runs out, refusing late answers", async () => {
    const id = await publishedExam();
    const s = await student("exam-late");
    const start = await s.agent.post(`/api/exams/${id}/start`, { agreedToRules: true });
    const answers = await rightAnswers(id, start.body.questions);
    const [firstId] = Object.keys(answers);
    await s.agent.put(`/api/exams/sessions/${start.body.sessionId}/answers`, { answers: { [firstId]: answers[firstId] } }, H(start.body.deviceToken));
    await prisma.examSession.update({ where: { id: start.body.sessionId }, data: { deadline: new Date(Date.now() - 5 * 60_000) } });

    const late = await s.agent.put(`/api/exams/sessions/${start.body.sessionId}/answers`, { answers }, H(start.body.deviceToken));
    expect(late.status).toBe(409);
    expect(late.body.code).toBe("SUBMITTED");
    const row = await prisma.examSession.findUnique({ where: { id: start.body.sessionId } });
    expect(row!.submitReason).toBe("TIME_UP");
    expect(Object.keys(row!.answers as object)).toEqual([firstId]);
    expect(row!.submittedAt!.getTime()).toBe(row!.deadline.getTime());
    expect(row!.score).toBeLessThan(100);
  });

  it("caps a paper's deadline at the closing time", async () => {
    const id = await publishedExam({ durationMinutes: 60, opensAt: new Date(Date.now() - 2 * hour).toISOString(), closesAt: new Date(Date.now() + 10 * 60_000).toISOString() });
    const s = await student("exam-cap");
    const start = await s.agent.post(`/api/exams/${id}/start`, { agreedToRules: true });
    const exam = await prisma.exam.findUnique({ where: { id } });
    expect(new Date(start.body.deadline).getTime()).toBe(exam!.closesAt.getTime());
  });

  it("counts warnings and submits the paper at the limit", async () => {
    const id = await publishedExam({ maxWarnings: 2 });
    const s = await student("exam-warn");
    const start = await s.agent.post(`/api/exams/${id}/start`, { agreedToRules: true });
    const url = `/api/exams/sessions/${start.body.sessionId}/events`;
    // Pretend the paper began a minute ago so the first warning is well before the second.
    await prisma.examSession.update({ where: { id: start.body.sessionId }, data: { startedAt: new Date(Date.now() - 60_000) } });
    const t0 = Date.now() - 30_000;

    const heartbeat = await s.agent.post(url, { events: [] }, H(start.body.deviceToken));
    expect(heartbeat.body).toMatchObject({ warnings: 0, autoSubmitted: false });
    const first = await s.agent.post(url, {
      events: [
        { type: "FULLSCREEN_EXIT", at: new Date(t0).toISOString() },
        { type: "WINDOW_BLUR", at: new Date(t0 + 200).toISOString() },
        { type: "CONTEXT_MENU", at: new Date(t0 + 300).toISOString() }
      ]
    }, H(start.body.deviceToken));
    expect(first.body).toMatchObject({ warnings: 1, maxWarnings: 2, autoSubmitted: false });
    const second = await s.agent.post(url, { events: [{ type: "TAB_HIDDEN", at: new Date(Date.now()).toISOString() }] }, H(start.body.deviceToken));
    expect(second.body).toMatchObject({ warnings: 2, autoSubmitted: true });

    const row = await prisma.examSession.findUnique({ where: { id: start.body.sessionId }, include: { events: true } });
    expect(row!.submitReason).toBe("WARNINGS");
    expect(row!.events.map((e) => e.type)).toEqual(expect.arrayContaining(["FULLSCREEN_EXIT", "WINDOW_BLUR", "CONTEXT_MENU", "TAB_HIDDEN", "AUTO_SUBMIT"]));
    expect(row!.events.filter((e) => e.counted)).toHaveLength(2);
    expect((await s.agent.post(url, { events: [] }, H(start.body.deviceToken))).body.code).toBe("SUBMITTED");
  });

  it("locks questions and settings once someone starts, except instructions and a later close", async () => {
    const id = await publishedExam();
    const s = await student("exam-lock");
    await s.agent.post(`/api/exams/${id}/start`, { agreedToRules: true });
    expect((await tutor.patch(`/api/exams/manage/${id}`, { durationMinutes: 90 })).status).toBe(409);
    expect((await tutor.post(`/api/exams/manage/${id}/questions`, QUESTIONS[0])).status).toBe(409);
    expect((await tutor.delete(`/api/exams/manage/${id}`)).status).toBe(409);
    expect((await tutor.post(`/api/exams/manage/${id}/unpublish`)).status).toBe(409);
    const exam = await prisma.exam.findUnique({ where: { id } });
    expect((await tutor.patch(`/api/exams/manage/${id}`, { closesAt: new Date(exam!.closesAt.getTime() - 60_000).toISOString() })).status).toBe(409);
    const later = await tutor.patch(`/api/exams/manage/${id}`, { instructions: "New note.", closesAt: new Date(exam!.closesAt.getTime() + hour).toISOString() });
    expect(later.status).toBe(200);
  });

  it("draws questionsPerPaper questions and imports a quiz's questions", async () => {
    const created = await tutor.post("/api/exams/manage", examBody({ questionsPerPaper: 2 }));
    const id = created.body.exam.id;
    const quiz = await prisma.quiz.create({
      data: { title: "Q", description: "d", courseId, questions: { create: [
        { type: "SINGLE", prompt: "a?", options: ["1", "2"], correctOption: 0, order: 1 },
        { type: "SINGLE", prompt: "b?", options: ["1", "2"], correctOption: 1, order: 2 },
        { type: "SINGLE", prompt: "c?", options: ["1", "2"], correctOption: 0, order: 3 }
      ] } }
    });
    const imported = await tutor.post(`/api/exams/manage/${id}/import-quiz`, { quizId: quiz.id });
    expect(imported.body.imported).toBe(3);
    expect((await tutor.post(`/api/exams/manage/${id}/publish`)).status).toBe(200);
    const s = await student("exam-draw");
    const start = await s.agent.post(`/api/exams/${id}/start`, { agreedToRules: true });
    expect(start.body.questions).toHaveLength(2);
  });

  it("gives an extra attempt, extra time, live view, review with audit, and release", async () => {
    const id = await publishedExam();
    const a = await student("exam-a");
    const b = await student("exam-b");

    const startA = await a.agent.post(`/api/exams/${id}/start`, { agreedToRules: true });
    const answersA = await rightAnswers(id, startA.body.questions);
    const startB = await b.agent.post(`/api/exams/${id}/start`, { agreedToRules: true });

    const live = await tutor.get(`/api/exams/manage/${id}/live`);
    expect(live.body.writing).toHaveLength(2);
    expect(live.body.writing[0]).toMatchObject({ total: 3, online: true });

    const extra = await tutor.post(`/api/exams/manage/sessions/${startB.body.sessionId}/extra-time`, { minutes: 10 });
    expect(new Date(extra.body.deadline).getTime() - new Date(startB.body.deadline).getTime()).toBe(10 * 60_000);

    // Can't release while someone is writing.
    expect((await tutor.post(`/api/exams/manage/${id}/release`)).status).toBe(409);

    await a.agent.post(`/api/exams/sessions/${startA.body.sessionId}/submit`, { answers: answersA }, H(startA.body.deviceToken));
    await b.agent.post(`/api/exams/sessions/${startB.body.sessionId}/submit`, { answers: {} }, H(startB.body.deviceToken));

    // B had a power cut: an extra attempt.
    expect((await b.agent.post(`/api/exams/${id}/start`, { agreedToRules: true })).status).toBe(409);
    const grant = await tutor.post(`/api/exams/manage/${id}/extra-attempt`, { userId: b.userId });
    expect(grant.body.grant.extraAttempts).toBe(1);
    const retry = await b.agent.post(`/api/exams/${id}/start`, { agreedToRules: true });
    expect(retry.status).toBe(201);
    await b.agent.post(`/api/exams/sessions/${retry.body.sessionId}/submit`, { answers: await rightAnswers(id, retry.body.questions) }, H(retry.body.deviceToken));

    // The tutor's view of A's paper has answers, keys and the timeline; A is voided.
    const detail = await tutor.get(`/api/exams/manage/sessions/${startA.body.sessionId}`);
    expect(detail.body.questions).toHaveLength(3);
    expect(detail.body.questions[0]).toHaveProperty("correctAnswer");
    const voided = await tutor.patch(`/api/exams/manage/sessions/${startA.body.sessionId}`, { review: "VOIDED", note: "Opened notes in another window." });
    expect(voided.body.session.review).toBe("VOIDED");
    expect(await prisma.auditEvent.count({ where: { action: "exam.review", targetId: startA.body.sessionId } })).toBe(1);

    const results = await tutor.get(`/api/exams/manage/${id}/results`);
    expect(results.body.summary).toMatchObject({ submitted: 3, voided: 1, average: 50 });
    const csv = await tutor.get(`/api/exams/manage/${id}/results?format=csv`);
    expect(csv.headers["content-type"]).toMatch(/text\/csv/);
    expect(csv.text.split("\n")[0]).toContain("submitReason");

    const release = await tutor.post(`/api/exams/manage/${id}/release`);
    expect(release.status).toBe(200);
    const ra = await a.agent.get(`/api/exams/${id}/result`);
    expect(ra.body).toMatchObject({ voided: true, score: null, passed: false, review: null });
    const rb = await b.agent.get(`/api/exams/${id}/result`);
    expect(rb.body).toMatchObject({ voided: false, score: 100, passed: true, review: null });
    // Released exams are closed to new attempts.
    expect((await tutor.post(`/api/exams/manage/${id}/extra-attempt`, { userId: a.userId })).status).toBe(409);
  });

  it("re-scores with point overrides, and shows the review only when the exam allows it", async () => {
    const id = await publishedExam({ showReview: true, closesAt: new Date(Date.now() + 40 * 60_000).toISOString() });
    const s = await student("exam-override");
    const start = await s.agent.post(`/api/exams/${id}/start`, { agreedToRules: true });
    const answers = await rightAnswers(id, start.body.questions);
    const short = (await prisma.examQuestion.findMany({ where: { examId: id } })).find((q) => q.type === "SHORT_TEXT")!;
    answers[short.id] = "a link tag";
    await s.agent.post(`/api/exams/sessions/${start.body.sessionId}/submit`, { answers }, H(start.body.deviceToken));
    expect((await prisma.examSession.findUnique({ where: { id: start.body.sessionId } }))!.score).toBe(67);

    expect((await tutor.patch(`/api/exams/manage/sessions/${start.body.sessionId}`, { overrides: { [short.id]: 5 } })).status).toBe(400);
    const fixed = await tutor.patch(`/api/exams/manage/sessions/${start.body.sessionId}`, { overrides: { [short.id]: 1 }, review: "CLEAR" });
    expect(fixed.body.session.score).toBe(100);

    // Shows answers, so it can't be released while the window is open.
    expect((await tutor.post(`/api/exams/manage/${id}/release`)).status).toBe(409);
    await prisma.exam.update({ where: { id }, data: { closesAt: new Date(Date.now() - 1000) } });
    expect((await tutor.post(`/api/exams/manage/${id}/release`)).status).toBe(200);
    const result = await s.agent.get(`/api/exams/${id}/result`);
    expect(result.body.score).toBe(100);
    expect(result.body.review).toHaveLength(3);
  });
});
