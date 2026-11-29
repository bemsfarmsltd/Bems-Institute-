import { Router } from "express";
import type { Prisma, Question, Quiz } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser, isEnrolled, isStaff as isTeachingStaff, isLearner } from "@/lib/api-auth";
import type { SessionPayload as SessionUser } from "@/lib/session";
import { recordQuestionAnswered, recordQuizCompleted, touchLearningStreak } from "@/lib/learning-engine";
import { createNotification } from "@/lib/notifications";
import { syncBadges } from "@/lib/my-space";
import {
  attemptRules, cleanAnswers, grade, makePaper, paperQuestions, SUBMIT_GRACE_SECONDS,
  type Answers, type PaperEntry
} from "@/lib/quiz";

// Taking a quiz: status → start (a shuffled paper, with a deadline when the
// quiz is timed) → submit (graded, with a review). See lib/quiz.ts and
// TASKS.md "Quiz upgrades API".
const router = Router();

type QuizWithQuestions = Quiz & { questions: Question[] };

async function loadQuiz(id: string): Promise<QuizWithQuestions | null> {
  return prisma.quiz.findUnique({ where: { id }, include: { questions: true } });
}

/** Teaching staff always; a confirmed student of the course otherwise. */
async function canTake(session: SessionUser, quiz: Pick<Quiz, "courseId">): Promise<boolean> {
  if (isTeachingStaff(session)) return true;
  return isLearner(session) && (await isEnrolled(session.id, quiz.courseId));
}

function quizRules(quiz: Quiz) {
  return {
    passingScore: quiz.passingScore,
    timeLimitMinutes: quiz.timeLimitMinutes,
    maxAttempts: quiz.maxAttempts,
    retakeCooldownMinutes: quiz.retakeCooldownMinutes,
    shuffleQuestions: quiz.shuffleQuestions,
    shuffleOptions: quiz.shuffleOptions
  };
}

/** Records a graded attempt and everything that follows it (learning events, streak, badges, notice). */
export async function finishAttempt(params: {
  userId: string;
  quiz: QuizWithQuestions;
  answers: Answers;
  timeTakenSeconds: number | null;
  late?: boolean;
  tx?: Prisma.TransactionClient;
}) {
  const { userId, quiz, answers, timeTakenSeconds, late = false } = params;
  const graded = late ? { ...grade(quiz, quiz.questions, {}), passed: false } : grade(quiz, quiz.questions, answers);
  const db = params.tx ?? prisma;
  const attempt = await db.quizAttempt.create({
    data: {
      userId, quizId: quiz.id, score: graded.score, passed: graded.passed, answers: answers as Prisma.InputJsonValue,
      pointsEarned: graded.pointsEarned, pointsPossible: graded.pointsPossible, timeTakenSeconds, late
    }
  });
  return { attempt, graded };
}

/** After the attempt is saved: learning engine, streak, notification, badges. Never fails the request. */
async function afterAttempt(userId: string, quiz: QuizWithQuestions, graded: ReturnType<typeof grade>) {
  try {
    for (const r of graded.review) {
      await recordQuestionAnswered({ userId, courseId: quiz.courseId, questionId: r.questionId, correct: r.correct });
    }
    await recordQuizCompleted({ userId, courseId: quiz.courseId, quizId: quiz.id, score: graded.score, passed: graded.passed });
    await touchLearningStreak(userId);
    await createNotification({
      userId,
      title: graded.passed ? `Quiz Passed (${graded.score}%): ${quiz.title}` : `Quiz Completed (${graded.score}%): ${quiz.title}`,
      message: graded.passed
        ? "Your LearnIQ Concept Mastery scores and study recommendations have been updated."
        : `Passing score is ${quiz.passingScore}%. Check the review for explanations, and your LearnIQ Insights for lessons to revisit.`,
      category: "GAMIFICATION",
      linkUrl: "/dashboard"
    });
    await syncBadges(userId);
  } catch (err) {
    console.error("Quiz follow-up failed:", err);
  }
}

export { afterAttempt };

function resultBody(quiz: Quiz, userId: string, attempt: { id: string; createdAt: Date; timeTakenSeconds: number | null; late: boolean }, graded: ReturnType<typeof grade>, answers: Answers) {
  return {
    attemptId: attempt.id,
    quizId: quiz.id,
    userId,
    score: graded.score,
    passed: graded.passed,
    passingScore: quiz.passingScore,
    pointsEarned: graded.pointsEarned,
    pointsPossible: graded.pointsPossible,
    timeTakenSeconds: attempt.timeTakenSeconds,
    late: attempt.late,
    selectedAnswers: answers,
    attemptedAt: attempt.createdAt.toISOString(),
    review: graded.review
  };
}

const deadlinePassed = (deadline: Date | null, now: Date) => !!deadline && now.getTime() > deadline.getTime() + SUBMIT_GRACE_SECONDS * 1000;

/** An open session whose time ran out with nothing submitted counts as an attempt scoring 0. */
async function closeExpiredSessions(userId: string, quiz: QuizWithQuestions, now: Date) {
  const open = await prisma.quizSession.findMany({ where: { userId, quizId: quiz.id, submittedAt: null } });
  for (const s of open) {
    if (!deadlinePassed(s.deadline, now)) continue;
    const claimed = await prisma.quizSession.updateMany({ where: { id: s.id, submittedAt: null }, data: { submittedAt: now } });
    if (claimed.count === 0) continue;
    const timeTakenSeconds = s.deadline ? Math.round((s.deadline.getTime() - s.startedAt.getTime()) / 1000) : null;
    const { attempt } = await finishAttempt({ userId, quiz, answers: {}, timeTakenSeconds, late: true });
    await prisma.quizSession.update({ where: { id: s.id }, data: { attemptId: attempt.id } });
  }
}

router.get("/:id/status", async (req, res) => {
  const session = await getSessionUser(req);
  if (!session) return res.status(401).json({ error: "Not authenticated." });
  const quiz = await loadQuiz(req.params.id);
  if (!quiz) return res.status(404).json({ error: "Quiz not found." });
  if (!(await canTake(session, quiz))) return res.status(403).json({ error: "You must be enrolled in this course to take its quiz." });

  const now = new Date();
  await closeExpiredSessions(session.id, quiz, now);
  const [attempts, open] = await Promise.all([
    prisma.quizAttempt.findMany({ where: { userId: session.id, quizId: quiz.id }, orderBy: { createdAt: "desc" } }),
    prisma.quizSession.findFirst({ where: { userId: session.id, quizId: quiz.id, submittedAt: null }, orderBy: { startedAt: "desc" } })
  ]);
  const rules = attemptRules(quiz, attempts, now, isTeachingStaff(session));
  return res.json({
    quiz: { id: quiz.id, title: quiz.title, description: quiz.description, questionCount: quiz.questions.length, pointsPossible: quiz.questions.reduce((s, q) => s + q.points, 0), ...quizRules(quiz) },
    attempts: attempts.map((a) => ({ id: a.id, score: a.score, passed: a.passed, late: a.late, timeTakenSeconds: a.timeTakenSeconds, attemptedAt: a.createdAt.toISOString() })),
    bestScore: attempts.length ? Math.max(...attempts.map((a) => a.score)) : null,
    passed: attempts.some((a) => a.passed),
    attemptsUsed: rules.attemptsUsed,
    attemptsLeft: rules.attemptsLeft,
    nextAllowedAt: rules.nextAllowedAt?.toISOString() ?? null,
    canStart: !!open || !rules.blocked,
    blockedReason: open ? null : rules.blocked,
    inProgress: open ? { sessionId: open.id, startedAt: open.startedAt.toISOString(), deadline: open.deadline?.toISOString() ?? null } : null
  });
});

// Starts a new paper, or returns the one already in progress (a reload resumes it).
router.post("/:id/start", async (req, res) => {
  const session = await getSessionUser(req);
  if (!session) return res.status(401).json({ error: "Not authenticated." });
  const quiz = await loadQuiz(req.params.id);
  if (!quiz) return res.status(404).json({ error: "Quiz not found." });
  if (!(await canTake(session, quiz))) return res.status(403).json({ error: "You must be enrolled in this course to take its quiz." });
  if (quiz.questions.length === 0) return res.status(400).json({ error: "This quiz has no questions yet." });

  const now = new Date();
  await closeExpiredSessions(session.id, quiz, now);
  let open = await prisma.quizSession.findFirst({ where: { userId: session.id, quizId: quiz.id, submittedAt: null }, orderBy: { startedAt: "desc" } });
  if (!open) {
    const attempts = await prisma.quizAttempt.findMany({ where: { userId: session.id, quizId: quiz.id }, select: { createdAt: true } });
    const rules = attemptRules(quiz, attempts, now, isTeachingStaff(session));
    if (rules.blocked) {
      return res.status(409).json({ error: rules.blocked, attemptsLeft: rules.attemptsLeft, nextAllowedAt: rules.nextAllowedAt?.toISOString() ?? null });
    }
    const paper = makePaper(quiz, quiz.questions);
    open = await prisma.quizSession.create({
      data: {
        userId: session.id, quizId: quiz.id, startedAt: now, paper: paper as unknown as Prisma.InputJsonValue,
        deadline: quiz.timeLimitMinutes ? new Date(now.getTime() + quiz.timeLimitMinutes * 60_000) : null
      }
    });
  }
  return res.json({
    sessionId: open.id,
    startedAt: open.startedAt.toISOString(),
    deadline: open.deadline?.toISOString() ?? null,
    serverTime: now.toISOString(),
    quiz: { id: quiz.id, title: quiz.title, ...quizRules(quiz) },
    questions: paperQuestions(open.paper as unknown as PaperEntry[], quiz.questions)
  });
});

router.post("/sessions/:sessionId/submit", async (req, res) => {
  const session = await getSessionUser(req);
  if (!session) return res.status(401).json({ error: "Not authenticated." });
  const qs = await prisma.quizSession.findUnique({ where: { id: req.params.sessionId } });
  if (!qs || qs.userId !== session.id) return res.status(404).json({ error: "Quiz not found." });
  if (qs.submittedAt) return res.status(409).json({ error: "This quiz was already submitted." });
  const quiz = await loadQuiz(qs.quizId);
  if (!quiz) return res.status(404).json({ error: "Quiz not found." });
  if (!(await canTake(session, quiz))) return res.status(403).json({ error: "You must be enrolled in this course to take its quiz." });

  const now = new Date();
  const late = deadlinePassed(qs.deadline, now);
  const answers = cleanAnswers(quiz.questions, req.body?.answers);
  const endAt = late && qs.deadline ? qs.deadline : now;
  const timeTakenSeconds = Math.max(0, Math.round((endAt.getTime() - qs.startedAt.getTime()) / 1000));

  const done = await prisma.$transaction(async (tx) => {
    // Claim the session so a double-click submits once.
    const claimed = await tx.quizSession.updateMany({ where: { id: qs.id, submittedAt: null }, data: { submittedAt: now } });
    if (claimed.count === 0) return null;
    const { attempt, graded } = await finishAttempt({ userId: session.id, quiz, answers, timeTakenSeconds, late, tx });
    await tx.quizSession.update({ where: { id: qs.id }, data: { attemptId: attempt.id } });
    return { attempt, graded };
  });
  if (!done) return res.status(409).json({ error: "This quiz was already submitted." });

  await afterAttempt(session.id, quiz, done.graded);
  const attempts = await prisma.quizAttempt.findMany({ where: { userId: session.id, quizId: quiz.id }, select: { createdAt: true } });
  const rules = attemptRules(quiz, attempts, new Date(), isTeachingStaff(session));
  return res.json({
    result: resultBody(quiz, session.id, done.attempt, done.graded, answers),
    attemptsLeft: rules.attemptsLeft,
    nextAllowedAt: rules.nextAllowedAt?.toISOString() ?? null,
    ...(late ? { message: "Time ran out before your answers arrived, so this attempt scored 0." } : {})
  });
});

// A past attempt's review (your answers, the right ones, explanations).
router.get("/attempts/:attemptId", async (req, res) => {
  const session = await getSessionUser(req);
  if (!session) return res.status(401).json({ error: "Not authenticated." });
  const attempt = await prisma.quizAttempt.findUnique({ where: { id: req.params.attemptId } });
  if (!attempt || (attempt.userId !== session.id && !isTeachingStaff(session))) return res.status(404).json({ error: "Attempt not found." });
  const quiz = await loadQuiz(attempt.quizId);
  if (!quiz) return res.status(404).json({ error: "Quiz not found." });
  const answers = cleanAnswers(quiz.questions, attempt.answers);
  const graded = grade(quiz, quiz.questions, attempt.late ? {} : answers);
  // The stored score is what counted; the review reflects today's questions.
  return res.json({ result: { ...resultBody(quiz, attempt.userId, attempt, graded, answers), score: attempt.score, passed: attempt.passed } });
});

export default router;
