import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { grade, isCorrect, makePaper, attemptRules, parseQuestion, QuestionInputError, cleanAnswers } from "@/lib/quiz";
import { createTestAdmin, createTestStudent, cleanupTestData, SessionAgent, TEST_PASSWORD, testEmail } from "./helpers";

const SLUG = `vitest-quiz-${Date.now()}`;
let courseId = "";

const base = { explanation: "Because.", imageUrl: null, points: 1, acceptedAnswers: [] as string[], correctOptions: [] as number[], correctOption: 0 };
const single = { ...base, id: "s", type: "SINGLE", prompt: "2+2?", options: ["3", "4", "5"], correctOption: 1, correctOptions: [1] };
const multi = { ...base, id: "m", type: "MULTIPLE", prompt: "Even numbers?", options: ["1", "2", "3", "4"], correctOption: 1, correctOptions: [1, 3], points: 2 };
const tf = { ...base, id: "t", type: "TRUE_FALSE", prompt: "HTML is a language?", options: ["True", "False"], correctOption: 0, correctOptions: [0] };
const short = { ...base, id: "x", type: "SHORT_TEXT", prompt: "Tag for a link?", options: [], acceptedAnswers: ["a", "anchor"] };

async function staff(label: string, role: UserRole) {
  const email = testEmail(label);
  await prisma.user.create({ data: { name: `Vitest ${label}`, email, passwordHash: await hashPassword(TEST_PASSWORD), role } });
  const agent = new SessionAgent();
  expect((await agent.post("/api/auth/login", { email, password: TEST_PASSWORD })).status).toBe(200);
  return agent;
}

async function makeQuiz(rules: Record<string, unknown> = {}) {
  return prisma.quiz.create({
    data: {
      title: "Vitest Quiz", description: "Test", passingScore: 60, courseId, ...rules,
      questions: {
        create: [
          { type: "SINGLE", prompt: "2+2?", options: ["3", "4", "5"], correctOption: 1, correctOptions: [1], explanation: "Basic sums.", order: 1 },
          { type: "MULTIPLE", prompt: "Even numbers?", options: ["1", "2", "3", "4"], correctOption: 1, correctOptions: [1, 3], points: 2, order: 2 },
          { type: "TRUE_FALSE", prompt: "HTML is a markup language?", options: ["True", "False"], correctOption: 0, correctOptions: [0], order: 3 },
          { type: "SHORT_TEXT", prompt: "Tag for a link?", options: [], correctOption: 0, acceptedAnswers: ["a", "anchor"], order: 4 }
        ]
      }
    },
    include: { questions: true }
  });
}

async function enrolledStudent(label: string) {
  const s = await createTestStudent(label);
  await prisma.enrollment.create({ data: { userId: s.userId, courseId, status: "ACTIVE", paymentStatus: "PAID_FULL", totalDue: 1, amountPaid: 1 } });
  return s;
}

beforeAll(async () => {
  const c = await prisma.course.create({ data: { slug: SLUG, title: "Vitest Quiz Course", tutor: "T", tutorRole: "Tutor", tagline: "x", priceFull: 1, priceParts: 1, deposit: 1, finalProject: "x" } });
  courseId = c.id;
});

afterAll(async () => {
  await cleanupTestData();
  await prisma.course.deleteMany({ where: { slug: SLUG } });
});

describe("grading", () => {
  it("handles every question type, all or nothing per question", () => {
    expect(isCorrect(single, 1)).toBe(true);
    expect(isCorrect(single, 0)).toBe(false);
    expect(isCorrect(multi, [3, 1])).toBe(true);
    expect(isCorrect(multi, [1])).toBe(false); // missing one
    expect(isCorrect(multi, [1, 2, 3])).toBe(false); // one extra
    expect(isCorrect(tf, 0)).toBe(true);
    expect(isCorrect(short, "  Anchor. ")).toBe(true);
    expect(isCorrect(short, "link")).toBe(false);
    expect(isCorrect(short, "")).toBe(false);

    // 1 + 2 + 1 + 1 = 5 points; miss the 2-point MULTIPLE → 3/5 = 60%, pass at 60.
    const g = grade({ passingScore: 60 }, [single, multi, tf, short], { s: 1, m: [1], t: 0, x: "a" });
    expect(g).toMatchObject({ pointsEarned: 3, pointsPossible: 5, score: 60, passed: true });
    expect(g.review.find((r) => r.questionId === "m")).toMatchObject({ correct: false, correctAnswer: [1, 3], pointsEarned: 0, points: 2 });
    expect(g.review.find((r) => r.questionId === "x")?.correctAnswer).toEqual(["a", "anchor"]);
    expect(grade({ passingScore: 60 }, [], {})).toMatchObject({ score: 0, passed: false });
  });

  it("drops malformed answers", () => {
    expect(cleanAnswers([single, multi, short], { s: 9, m: [1, 1, 7, "2"], x: 5, extra: 1 })).toEqual({ m: [1] });
  });
});

describe("papers and attempt rules", () => {
  it("shuffles questions and options, keeping True/False in order", () => {
    const qs = [single, multi, tf].map((q, i) => ({ ...q, order: i, createdAt: new Date(0) }));
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const paper = makePaper({ shuffleQuestions: true, shuffleOptions: true }, qs, random);
    expect(paper.map((p) => p.questionId).sort()).toEqual(["m", "s", "t"]);
    expect(paper.find((p) => p.questionId === "t")?.optionOrder).toEqual([0, 1]);
    for (const p of paper) expect([...p.optionOrder].sort()).toEqual(qs.find((q) => q.id === p.questionId)!.options.map((_, i) => i));
    const plain = makePaper({ shuffleQuestions: false, shuffleOptions: false }, qs);
    expect(plain).toEqual([{ questionId: "s", optionOrder: [0, 1, 2] }, { questionId: "m", optionOrder: [0, 1, 2, 3] }, { questionId: "t", optionOrder: [0, 1] }]);
  });

  it("limits attempts and spaces retakes; staff are never blocked", () => {
    const now = new Date("2026-12-01T12:00:00Z");
    const ago = (m: number) => ({ createdAt: new Date(now.getTime() - m * 60_000) });
    expect(attemptRules({ maxAttempts: 2, retakeCooldownMinutes: 0 }, [ago(90), ago(30)], now, false)).toMatchObject({ attemptsLeft: 0, blocked: expect.stringMatching(/all 2 attempts/) });
    const cool = attemptRules({ maxAttempts: 3, retakeCooldownMinutes: 60 }, [ago(30)], now, false);
    expect(cool).toMatchObject({ attemptsLeft: 2, blocked: expect.any(String) });
    expect(cool.nextAllowedAt?.toISOString()).toBe("2026-12-01T12:30:00.000Z");
    expect(attemptRules({ maxAttempts: 3, retakeCooldownMinutes: 60 }, [ago(61)], now, false).blocked).toBeNull();
    expect(attemptRules({ maxAttempts: 1, retakeCooldownMinutes: 60 }, [ago(1)], now, true).blocked).toBeNull();
  });

  it("validates questions from the editor", () => {
    expect(parseQuestion({ type: "TRUE_FALSE", prompt: "Q", correctOption: 1 })).toMatchObject({ options: ["True", "False"], correctOption: 1, correctOptions: [1] });
    // What the admin editor sends: both fields, with correctOptions empty for one-answer types.
    expect(parseQuestion({ type: "TRUE_FALSE", prompt: "Q", options: ["True", "False"], correctOption: 0, correctOptions: [] })).toMatchObject({ correctOption: 0, correctOptions: [0] });
    expect(parseQuestion({ type: "SINGLE", prompt: "Q", options: ["a", "b", "c"], correctOption: 2, correctOptions: [] })).toMatchObject({ correctOption: 2, correctOptions: [2] });
    expect(parseQuestion({ type: "MULTIPLE", prompt: "Q", options: ["a", "b", "c"], correctOption: 0, correctOptions: [1, 2] })).toMatchObject({ correctOptions: [1, 2] });
    expect(parseQuestion({ type: "MULTIPLE", prompt: "Q", options: ["a", "b", "c"], correctOptions: [2, 0] })).toMatchObject({ correctOption: 0, correctOptions: [0, 2] });
    expect(parseQuestion({ type: "SHORT_TEXT", prompt: "Q", acceptedAnswers: [" a ", "a", "b"] })).toMatchObject({ options: [], acceptedAnswers: ["a", "b"] });
    const bad: Record<string, unknown>[] = [
      { type: "ESSAY", prompt: "Q" },
      { type: "SINGLE", prompt: " ", options: ["a", "b"], correctOption: 0 },
      { type: "SINGLE", prompt: "Q", options: ["a"], correctOption: 0 },
      { type: "SINGLE", prompt: "Q", options: ["a", "A"], correctOption: 0 },
      { type: "SINGLE", prompt: "Q", options: ["a", "b"], correctOptions: [0, 1] },
      { type: "SINGLE", prompt: "Q", options: ["a", "b"], correctOption: 5 },
      { type: "MULTIPLE", prompt: "Q", options: ["a", "b"], correctOptions: [] },
      { type: "SHORT_TEXT", prompt: "Q", acceptedAnswers: [] },
      { type: "SINGLE", prompt: "Q", options: ["a", "b"], correctOption: 0, points: 0 },
      { type: "SINGLE", prompt: "Q", options: ["a", "b"], correctOption: 0, imageUrl: "http://x.test/a.png" }
    ];
    for (const b of bad) expect(() => parseQuestion(b), JSON.stringify(b)).toThrow(QuestionInputError);
  });
});

describe("taking a quiz", () => {
  it("start gives a paper without answers; submit grades it with a review, once", async () => {
    const quiz = await makeQuiz({ maxAttempts: 3 });
    const { agent } = await enrolledStudent("quiz-take");
    const outsider = await createTestStudent("quiz-outsider");
    expect((await outsider.agent.post(`/api/quizzes/${quiz.id}/start`, {})).status).toBe(403);

    const status = await agent.get(`/api/quizzes/${quiz.id}/status`);
    expect(status.body).toMatchObject({ attemptsUsed: 0, attemptsLeft: 3, canStart: true, inProgress: null, quiz: { questionCount: 4, pointsPossible: 5 } });

    const start = await agent.post(`/api/quizzes/${quiz.id}/start`, {});
    expect(start.status).toBe(200);
    expect(start.body.deadline).toBeNull();
    expect(start.body.questions).toHaveLength(4);
    const raw = JSON.stringify(start.body);
    expect(raw).not.toMatch(/correctOption|acceptedAnswers|explanation|anchor/);
    const multiQ = start.body.questions.find((q: { type: string }) => q.type === "MULTIPLE");
    expect(multiQ.options.map((o: { index: number }) => o.index).sort()).toEqual([0, 1, 2, 3]);
    // A reload resumes the same paper.
    const again = await agent.post(`/api/quizzes/${quiz.id}/start`, {});
    expect(again.body.sessionId).toBe(start.body.sessionId);
    expect(again.body.questions.map((q: { id: string }) => q.id)).toEqual(start.body.questions.map((q: { id: string }) => q.id));

    const ids = Object.fromEntries(quiz.questions.map((q) => [q.type, q.id]));
    const submit = await agent.post(`/api/quizzes/sessions/${start.body.sessionId}/submit`, { answers: { [ids.SINGLE]: 1, [ids.MULTIPLE]: [1, 3], [ids.TRUE_FALSE]: 1, [ids.SHORT_TEXT]: "Anchor" } });
    expect(submit.status).toBe(200);
    expect(submit.body.result).toMatchObject({ score: 80, passed: true, pointsEarned: 4, pointsPossible: 5, late: false });
    expect(submit.body.attemptsLeft).toBe(2);
    expect(submit.body.result.review.find((r: { questionId: string }) => r.questionId === ids.SINGLE)).toMatchObject({ correct: true, explanation: "Basic sums." });
    expect(submit.body.result.review.find((r: { questionId: string }) => r.questionId === ids.TRUE_FALSE)).toMatchObject({ correct: false, correctAnswer: [0] });
    expect((await agent.post(`/api/quizzes/sessions/${start.body.sessionId}/submit`, { answers: {} })).status).toBe(409);
    expect((await outsider.agent.post(`/api/quizzes/sessions/${start.body.sessionId}/submit`, { answers: {} })).status).toBe(404);

    const review = await agent.get(`/api/quizzes/attempts/${submit.body.result.attemptId}`);
    expect(review.body.result).toMatchObject({ score: 80, passed: true });
    expect((await outsider.agent.get(`/api/quizzes/attempts/${submit.body.result.attemptId}`)).status).toBe(404);
  });

  it("enforces attempt limits and the wait between retakes", async () => {
    const quiz = await makeQuiz({ maxAttempts: 1 });
    const { agent } = await enrolledStudent("quiz-limit");
    const s = await agent.post(`/api/quizzes/${quiz.id}/start`, {});
    await agent.post(`/api/quizzes/sessions/${s.body.sessionId}/submit`, { answers: {} });
    const blocked = await agent.post(`/api/quizzes/${quiz.id}/start`, {});
    expect(blocked.status).toBe(409);
    expect(blocked.body.error).toMatch(/all 1 attempts/);
    expect((await agent.get(`/api/quizzes/${quiz.id}/status`)).body).toMatchObject({ canStart: false, attemptsLeft: 0 });
    // The older one-step submit obeys the same limit.
    expect((await agent.post("/api/lms/quiz-attempts", { quizId: quiz.id, answers: {} })).status).toBe(409);

    const cooled = await makeQuiz({ retakeCooldownMinutes: 30 });
    const s2 = await agent.post(`/api/quizzes/${cooled.id}/start`, {});
    await agent.post(`/api/quizzes/sessions/${s2.body.sessionId}/submit`, { answers: {} });
    const wait = await agent.post(`/api/quizzes/${cooled.id}/start`, {});
    expect(wait.status).toBe(409);
    expect(new Date(wait.body.nextAllowedAt).getTime()).toBeGreaterThan(Date.now() + 25 * 60_000);
  });

  it("times quizzes on the server: late answers score 0, abandoned papers count", async () => {
    const quiz = await makeQuiz({ timeLimitMinutes: 10 });
    const { agent, userId } = await enrolledStudent("quiz-timed");
    expect((await agent.post("/api/lms/quiz-attempts", { quizId: quiz.id, answers: {} })).status).toBe(400);

    const s = await agent.post(`/api/quizzes/${quiz.id}/start`, {});
    expect(new Date(s.body.deadline).getTime() - new Date(s.body.startedAt).getTime()).toBe(10 * 60_000);
    // Time ran out long ago (past the grace period).
    await prisma.quizSession.update({ where: { id: s.body.sessionId }, data: { startedAt: new Date(Date.now() - 20 * 60_000), deadline: new Date(Date.now() - 10 * 60_000) } });
    const ids = Object.fromEntries(quiz.questions.map((q) => [q.type, q.id]));
    const late = await agent.post(`/api/quizzes/sessions/${s.body.sessionId}/submit`, { answers: { [ids.SINGLE]: 1 } });
    expect(late.status).toBe(200);
    expect(late.body.result).toMatchObject({ late: true, score: 0, passed: false, timeTakenSeconds: 600 });
    expect(late.body.message).toMatch(/Time ran out/);

    // Started, then abandoned past the deadline: counts as a 0 when they come back.
    const s2 = await agent.post(`/api/quizzes/${quiz.id}/start`, {});
    await prisma.quizSession.update({ where: { id: s2.body.sessionId }, data: { deadline: new Date(Date.now() - 5 * 60_000) } });
    const status = await agent.get(`/api/quizzes/${quiz.id}/status`);
    expect(status.body.attemptsUsed).toBe(2);
    expect(status.body.inProgress).toBeNull();
    const attempts = await prisma.quizAttempt.findMany({ where: { userId, quizId: quiz.id } });
    expect(attempts.every((a) => a.late && a.score === 0)).toBe(true);
  });

  it("the catalogue shows answer keys to staff only; the old submit returns a review", async () => {
    const quiz = await makeQuiz();
    const { agent } = await enrolledStudent("quiz-catalog");
    const studentQuiz = (await agent.get("/api/lms/catalog")).body.quizzes.find((q: { id: string }) => q.id === quiz.id);
    expect(studentQuiz.questions.every((q: { correctOption: number; explanation: string; acceptedAnswers?: unknown }) => q.correctOption === -1 && q.explanation === "" && q.acceptedAnswers === undefined)).toBe(true);
    expect(studentQuiz.questions.map((q: { type: string }) => q.type)).toEqual(["SINGLE", "MULTIPLE", "TRUE_FALSE", "SHORT_TEXT"]);
    const admin = await createTestAdmin("quiz-catalog-admin");
    const staffQuiz = (await admin.agent.get("/api/lms/catalog")).body.quizzes.find((q: { id: string }) => q.id === quiz.id);
    expect(staffQuiz.questions[1].correctOptions).toEqual([1, 3]);

    const ids = Object.fromEntries(quiz.questions.map((q) => [q.type, q.id]));
    const old = await agent.post("/api/lms/quiz-attempts", { quizId: quiz.id, answers: { [ids.SINGLE]: 1, [ids.MULTIPLE]: [1, 3], [ids.TRUE_FALSE]: 0, [ids.SHORT_TEXT]: "a" } });
    expect(old.status).toBe(200);
    expect(old.body.result).toMatchObject({ score: 100, passed: true });
    expect(old.body.result.review).toHaveLength(4);
  });
});

describe("quiz editor", () => {
  it("lets admins change rules and questions (validated, audited); others can't", async () => {
    const quiz = await makeQuiz();
    const admin = await createTestAdmin("quiz-editor-admin");
    const finance = await staff("quiz-editor-finance", "FINANCE");
    expect((await finance.patch(`/api/admin/quizzes/${quiz.id}`, { passingScore: 50 })).status).toBe(403);
    expect((await finance.post(`/api/admin/quizzes/${quiz.id}/questions`, { type: "TRUE_FALSE", prompt: "Q", correctOption: 0 })).status).toBe(403);

    expect((await admin.agent.patch(`/api/admin/quizzes/${quiz.id}`, { timeLimitMinutes: 0 })).status).toBe(400);
    expect((await admin.agent.patch(`/api/admin/quizzes/${quiz.id}`, { shuffleOptions: "yes" })).status).toBe(400);
    const rules = await admin.agent.patch(`/api/admin/quizzes/${quiz.id}`, { timeLimitMinutes: 15, maxAttempts: 2, retakeCooldownMinutes: 60, passingScore: 75, shuffleQuestions: false });
    expect(rules.status).toBe(200);
    expect(rules.body.quiz).toMatchObject({ timeLimitMinutes: 15, maxAttempts: 2, retakeCooldownMinutes: 60, passingScore: 75, shuffleQuestions: false });
    expect((await admin.agent.patch(`/api/admin/quizzes/${quiz.id}`, { timeLimitMinutes: null, maxAttempts: null })).body.quiz).toMatchObject({ timeLimitMinutes: null, maxAttempts: null });

    const bad = await admin.agent.post(`/api/admin/quizzes/${quiz.id}/questions`, { type: "SINGLE", prompt: "Q", options: ["a", "b"], correctOptions: [0, 1] });
    expect(bad.status).toBe(400);
    expect(bad.body.error).toMatch(/exactly one/);
    const added = await admin.agent.post(`/api/admin/quizzes/${quiz.id}/questions`, { type: "MULTIPLE", prompt: "Pick two", options: ["a", "b", "c"], correctOptions: [0, 2], points: 3, explanation: "a and c" });
    expect(added.status).toBe(200);
    expect(added.body.question).toMatchObject({ type: "MULTIPLE", correctOptions: [0, 2], points: 3, order: 5 });
    const edited = await admin.agent.patch(`/api/admin/questions/${added.body.question.id}`, { type: "SHORT_TEXT", prompt: "Type it", acceptedAnswers: ["yes"] });
    expect(edited.body.question).toMatchObject({ type: "SHORT_TEXT", options: [], acceptedAnswers: ["yes"], points: 1 });

    const all = (await admin.agent.get(`/api/admin/quizzes/${quiz.id}`)).body.quiz.questions.map((q: { id: string }) => q.id);
    expect((await admin.agent.put(`/api/admin/quizzes/${quiz.id}/order`, { questionIds: all.slice(1) })).status).toBe(400);
    const reordered = await admin.agent.put(`/api/admin/quizzes/${quiz.id}/order`, { questionIds: [...all].reverse() });
    expect(reordered.body.quiz.questions.map((q: { id: string }) => q.id)).toEqual([...all].reverse());

    expect((await admin.agent.delete(`/api/admin/questions/${added.body.question.id}`)).status).toBe(200);
    expect(await prisma.auditEvent.count({ where: { targetId: quiz.id, action: { startsWith: "quiz." } } })).toBe(5);

    const lonely = await prisma.quiz.create({ data: { title: "One", description: "", courseId, questions: { create: { prompt: "Only", options: ["a", "b"], correctOption: 0, correctOptions: [0] } } }, include: { questions: true } });
    expect((await admin.agent.delete(`/api/admin/questions/${lonely.questions[0].id}`)).status).toBe(400);
  });
});
