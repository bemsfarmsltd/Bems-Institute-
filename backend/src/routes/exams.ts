import { Router, type Request, type Response } from "express";
import type { Exam, ExamSession, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasCourseAccess, isEnrolled, isLearner } from "@/lib/api-auth";
import type { SessionPayload } from "@/lib/session";
import { audit } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";
import { frontendUrl, sendEmail } from "@/lib/email";
import { toCsv } from "@/lib/csv";
import { cleanAnswers, paperQuestions, parseQuestion, QuestionInputError, type PaperEntry } from "@/lib/quiz";
import {
  bestPaper, checkWindow, deadlinePassed, cleanEvents, closesAtFor, countWarnings, DEVICE_HEADER, drawPaper, ExamInputError, finaliseExpired,
  MAX_EVENTS_PER_SESSION, newDeviceToken, OFFLINE_GAP_MS, paperQuestionList, parseExamInput, scorePaper, serverEvent,
  sessionAnswers, sessionOverrides, studentView, submitSession, tokenMatches, touchSession, type ExamWithQuestions, type Overrides
} from "@/lib/exams";

// Exams (EMS Phase 1). Students: /mine, /:id, /:id/start, session saves,
// events, submit, /:id/result. Tutors of the course and admins: /manage/**.
// Rules and guarantees: lib/exams.ts. Contract: TASKS.md "Exam API".
const router = Router();

// ---- Shared helpers ------------------------------------------------------------

const loadExam = (id: string) => prisma.exam.findUnique({ where: { id }, include: { questions: true } });

const rolesOf = (s: SessionPayload) => [s.role, ...(s.roles ?? [])];
const isAdminUser = (s: SessionPayload) => rolesOf(s).includes("ADMIN");

/** Course ids this user may manage exams for; null = every course (admins). */
async function manageableCourses(s: SessionPayload): Promise<string[] | null> {
  if (isAdminUser(s)) return null;
  if (!rolesOf(s).includes("INSTRUCTOR")) return [];
  return (await prisma.courseInstructor.findMany({ where: { userId: s.id }, select: { courseId: true } })).map((c) => c.courseId);
}

async function canManage(s: SessionPayload, courseId: string): Promise<boolean> {
  const ids = await manageableCourses(s);
  return ids === null || ids.includes(courseId);
}

const clientIp = (req: Request) => (req.ip || "").slice(0, 64);
const clientUa = (req: Request) => String(req.headers["user-agent"] || "").slice(0, 300);
const actor = (s: SessionPayload) => ({ id: s.id, name: s.name });
const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

const lagos = (d: Date) =>
  new Intl.DateTimeFormat("en-NG", { timeZone: "Africa/Lagos", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(d);

function badInput(res: Response, err: unknown) {
  if (err instanceof ExamInputError || err instanceof QuestionInputError) return res.status(400).json({ error: err.message });
  throw err;
}

function examRules(exam: Exam) {
  return { requireFullscreen: exam.requireFullscreen, blockCopyPaste: exam.blockCopyPaste, maxWarnings: exam.maxWarnings };
}

/** What a writing tab needs: the paper (no answers), saved answers, deadline and warnings. */
function paperBody(exam: ExamWithQuestions, s: ExamSession, deviceToken: string, now: Date) {
  const paper = s.paper as unknown as PaperEntry[];
  const questions = paperQuestionList(paper, exam.questions);
  return {
    sessionId: s.id,
    deviceToken,
    startedAt: s.startedAt.toISOString(),
    deadline: s.deadline.toISOString(),
    serverTime: now.toISOString(),
    warnings: s.warnings,
    maxWarnings: exam.maxWarnings,
    rules: examRules(exam),
    exam: { id: exam.id, title: exam.title },
    questions: paperQuestions(paper, questions),
    answers: sessionAnswers(s, questions)
  };
}

// ---- Tutors and admins: /manage ------------------------------------------------

async function staffSession(req: Request, res: Response): Promise<SessionPayload | null> {
  const s = await getSessionUser(req);
  if (!s) {
    res.status(401).json({ error: "Not authenticated." });
    return null;
  }
  if (!isAdminUser(s) && !rolesOf(s).includes("INSTRUCTOR")) {
    res.status(403).json({ error: "Only tutors and admins can manage exams." });
    return null;
  }
  return s;
}

/** The exam, if this tutor/admin may manage it (404/403 sent otherwise). */
async function managedExam(req: Request, res: Response, s: SessionPayload, id: string): Promise<ExamWithQuestions | null> {
  const exam = await loadExam(id);
  if (!exam) {
    res.status(404).json({ error: "Exam not found." });
    return null;
  }
  if (!(await canManage(s, exam.courseId))) {
    res.status(403).json({ error: "You can only manage exams for courses you teach." });
    return null;
  }
  return exam;
}

function manageBody(exam: ExamWithQuestions, started: boolean) {
  const { questions, ...rest } = exam;
  return {
    ...rest,
    opensAt: exam.opensAt.toISOString(),
    closesAt: exam.closesAt.toISOString(),
    publishedAt: iso(exam.publishedAt),
    resultsReleasedAt: iso(exam.resultsReleasedAt),
    started,
    questionCount: questions.length,
    questions: [...questions].sort((a, b) => a.order - b.order || a.createdAt.getTime() - b.createdAt.getTime())
  };
}

const hasStarted = async (examId: string) => (await prisma.examSession.count({ where: { examId } })) > 0;
const LOCKED = "Someone has started this exam, so its questions and settings are locked. Only the instructions and a later closing time can change.";

/** Students who can currently use the course (paid and confirmed). */
async function courseStudents(courseId: string) {
  const rows = await prisma.enrollment.findMany({
    where: { courseId, user: { role: "STUDENT", deactivatedAt: null } },
    select: { status: true, paymentStatus: true, user: { select: { id: true, name: true, email: true } } }
  });
  return rows.filter((r) => hasCourseAccess(r)).map((r) => r.user);
}

/** Tells students in the app and by email. Never fails the request. */
function tell(users: { id: string; email: string }[], note: { title: string; message: string; category: "CLASS" | "GRADING"; link: string }) {
  void (async () => {
    for (const u of users) {
      try {
        await createNotification({ userId: u.id, title: note.title, message: note.message, category: note.category, linkUrl: note.link });
        await sendEmail({ to: u.email, subject: note.title, text: `${note.message}\n\n${frontendUrl(note.link)}` });
      } catch (err) {
        console.error("Exam notice failed:", err);
      }
    }
  })();
}

router.get("/manage", async (req, res) => {
  const s = await staffSession(req, res);
  if (!s) return;
  const ids = await manageableCourses(s);
  const courseId = typeof req.query.courseId === "string" ? req.query.courseId : undefined;
  if (courseId && ids !== null && !ids.includes(courseId)) return res.status(403).json({ error: "You can only manage exams for courses you teach." });
  const where: Prisma.ExamWhereInput = courseId ? { courseId } : ids === null ? {} : { courseId: { in: ids } };
  const exams = await prisma.exam.findMany({
    where,
    orderBy: { opensAt: "desc" },
    include: {
      course: { select: { id: true, title: true, slug: true } },
      _count: { select: { questions: true } },
      sessions: { select: { userId: true, submittedAt: true, review: true } }
    }
  });
  return res.json({
    exams: exams.map(({ sessions, _count, ...e }) => ({
      id: e.id, title: e.title, course: e.course, status: e.status, opensAt: e.opensAt.toISOString(), closesAt: e.closesAt.toISOString(),
      durationMinutes: e.durationMinutes, questionCount: _count.questions, resultsReleasedAt: iso(e.resultsReleasedAt),
      started: new Set(sessions.map((x) => x.userId)).size,
      writing: sessions.filter((x) => !x.submittedAt).length,
      submitted: sessions.filter((x) => x.submittedAt).length,
      flagged: sessions.filter((x) => x.review === "FLAGGED").length
    }))
  });
});

router.post("/manage", async (req, res) => {
  const s = await staffSession(req, res);
  if (!s) return;
  const courseId = typeof req.body?.courseId === "string" ? req.body.courseId : "";
  const course = courseId ? await prisma.course.findUnique({ where: { id: courseId }, select: { id: true } }) : null;
  if (!course) return res.status(400).json({ error: "Choose a course." });
  if (!(await canManage(s, courseId))) return res.status(403).json({ error: "You can only manage exams for courses you teach." });
  let input;
  try {
    input = parseExamInput(req.body ?? {}, false);
    checkWindow(input as Exam);
  } catch (err) {
    return badInput(res, err);
  }
  const exam = await prisma.exam.create({
    data: { ...(input as Prisma.ExamUncheckedCreateInput), courseId, createdById: s.id },
    include: { questions: true }
  });
  await audit({ actor: actor(s), action: "exam.create", targetType: "Exam", targetId: exam.id, summary: `Created exam "${exam.title}"` });
  return res.status(201).json({ exam: manageBody(exam, false) });
});

// -- One paper (session) --

async function managedSession(req: Request, res: Response, s: SessionPayload) {
  const session = await prisma.examSession.findUnique({ where: { id: req.params.sessionId } });
  if (!session) {
    res.status(404).json({ error: "Paper not found." });
    return null;
  }
  const exam = await managedExam(req, res, s, session.examId);
  if (!exam) return null;
  return { session, exam };
}

router.get("/manage/sessions/:sessionId", async (req, res) => {
  const s = await staffSession(req, res);
  if (!s) return;
  const found = await managedSession(req, res, s);
  if (!found) return;
  const { exam } = found;
  await finaliseExpired(exam, new Date());
  const session = (await prisma.examSession.findUnique({ where: { id: found.session.id } }))!;
  const [student, events] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.userId }, select: { id: true, name: true } }),
    prisma.examEvent.findMany({ where: { sessionId: session.id }, orderBy: { at: "asc" }, take: MAX_EVENTS_PER_SESSION + 50 })
  ]);
  const questions = paperQuestionList(session.paper as unknown as PaperEntry[], exam.questions);
  const graded = scorePaper(exam, questions, sessionAnswers(session, questions), sessionOverrides(session));
  return res.json({
    session: {
      id: session.id, examId: exam.id, examTitle: exam.title, student, attemptNo: session.attemptNo,
      startedAt: session.startedAt.toISOString(), deadline: session.deadline.toISOString(), submittedAt: iso(session.submittedAt),
      submitReason: session.submitReason, score: session.score, passed: session.passed, pointsEarned: session.pointsEarned, pointsPossible: session.pointsPossible,
      warnings: session.warnings, review: session.review, reviewNote: session.reviewNote, reviewedAt: iso(session.reviewedAt),
      startIp: session.startIp, lastIp: session.lastIp, startUserAgent: session.startUserAgent, lastUserAgent: session.lastUserAgent,
      lastSeenAt: session.lastSeenAt.toISOString(), overrides: sessionOverrides(session) ?? {}
    },
    questions: graded.review,
    events: events.map((e) => ({ id: e.id, type: e.type, at: e.at.toISOString(), counted: e.counted, detail: e.detail ?? null }))
  });
});

router.patch("/manage/sessions/:sessionId", async (req, res) => {
  const s = await staffSession(req, res);
  if (!s) return;
  const found = await managedSession(req, res, s);
  if (!found) return;
  const { session, exam } = found;
  if (!session.submittedAt) return res.status(409).json({ error: "This paper is still being written." });
  const review = req.body?.review;
  if (review !== undefined && !["CLEAR", "FLAGGED", "VOIDED", "PENDING"].includes(review)) return res.status(400).json({ error: "review must be CLEAR, FLAGGED, VOIDED or PENDING." });
  const note = req.body?.note;
  if (note !== undefined && note !== null && (typeof note !== "string" || note.length > 2000)) return res.status(400).json({ error: "note must be text of 2000 characters or fewer." });

  const questions = paperQuestionList(session.paper as unknown as PaperEntry[], exam.questions);
  let overrides = sessionOverrides(session);
  if (req.body?.overrides !== undefined) {
    const raw = req.body.overrides;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return res.status(400).json({ error: "overrides must map question ids to points." });
    const next: Overrides = { ...(overrides ?? {}) };
    for (const [qid, v] of Object.entries(raw as Record<string, unknown>)) {
      const q = questions.find((x) => x.id === qid);
      if (!q) return res.status(400).json({ error: "An override names a question that isn't on this paper." });
      if (v === null) {
        delete next[qid];
        continue;
      }
      if (!Number.isInteger(v) || (v as number) < 0 || (v as number) > q.points) return res.status(400).json({ error: `Points for a question must be from 0 to ${q.points}.` });
      next[qid] = v as number;
    }
    overrides = Object.keys(next).length ? next : null;
  }
  const graded = scorePaper(exam, questions, sessionAnswers(session, questions), overrides);
  const updated = await prisma.examSession.update({
    where: { id: session.id },
    data: {
      overrides: overrides ?? (null as unknown as Prisma.InputJsonValue),
      score: graded.score, pointsEarned: graded.pointsEarned, passed: graded.passed,
      ...(review !== undefined ? { review, reviewedById: s.id, reviewedAt: new Date() } : {}),
      ...(note !== undefined ? { reviewNote: note || null } : {})
    }
  });
  await audit({
    actor: actor(s), action: "exam.review", targetType: "ExamSession", targetId: session.id,
    summary: `Reviewed a paper for "${exam.title}": ${updated.review}, score ${updated.score}%`,
    details: { examId: exam.id, userId: session.userId, review: updated.review, scoreBefore: session.score, scoreAfter: updated.score, overrides: (overrides ?? {}) as Prisma.InputJsonValue }
  });
  return res.json({ session: { id: updated.id, review: updated.review, reviewNote: updated.reviewNote, score: updated.score, passed: updated.passed, pointsEarned: updated.pointsEarned, overrides: overrides ?? {} } });
});

router.post("/manage/sessions/:sessionId/extra-time", async (req, res) => {
  const s = await staffSession(req, res);
  if (!s) return;
  const found = await managedSession(req, res, s);
  if (!found) return;
  const { session, exam } = found;
  const minutes = Number(req.body?.minutes);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 120) return res.status(400).json({ error: "minutes must be a whole number from 1 to 120." });
  await finaliseExpired(exam, new Date());
  const updated = await prisma.examSession.updateMany({
    where: { id: session.id, submittedAt: null },
    data: { deadline: new Date(session.deadline.getTime() + minutes * 60_000) }
  });
  if (updated.count === 0) return res.status(409).json({ error: "This paper has already been submitted." });
  const fresh = (await prisma.examSession.findUnique({ where: { id: session.id } }))!;
  await audit({ actor: actor(s), action: "exam.extra_time", targetType: "ExamSession", targetId: session.id, summary: `Gave ${minutes} extra minutes on "${exam.title}"`, details: { examId: exam.id, userId: session.userId, minutes } });
  return res.json({ deadline: fresh.deadline.toISOString() });
});

// -- One exam --

router.get("/manage/:id", async (req, res) => {
  const s = await staffSession(req, res);
  if (!s) return;
  const exam = await managedExam(req, res, s, req.params.id);
  if (!exam) return;
  return res.json({ exam: manageBody(exam, await hasStarted(exam.id)) });
});

router.patch("/manage/:id", async (req, res) => {
  const s = await staffSession(req, res);
  if (!s) return;
  const exam = await managedExam(req, res, s, req.params.id);
  if (!exam) return;
  let input;
  try {
    input = parseExamInput(req.body ?? {}, true);
  } catch (err) {
    return badInput(res, err);
  }
  const started = await hasStarted(exam.id);
  if (started) {
    const other = Object.keys(input).filter((k) => k !== "instructions" && k !== "closesAt");
    if (other.length) return res.status(409).json({ error: LOCKED });
    if (input.closesAt && input.closesAt < exam.closesAt) return res.status(409).json({ error: "Once someone has started, the closing time can only move later." });
  }
  try {
    checkWindow({ ...exam, ...input } as Exam);
    const count = input.questionsPerPaper ?? exam.questionsPerPaper;
    if (exam.status === "PUBLISHED" && count && count > exam.questions.length) throw new ExamInputError("questionsPerPaper is more than the questions in the bank.");
  } catch (err) {
    return badInput(res, err);
  }
  const updated = await prisma.exam.update({ where: { id: exam.id }, data: input as Prisma.ExamUpdateInput, include: { questions: true } });
  await audit({ actor: actor(s), action: "exam.update", targetType: "Exam", targetId: exam.id, summary: `Updated exam "${updated.title}"`, details: { fields: Object.keys(input) } });
  return res.json({ exam: manageBody(updated, started) });
});

router.delete("/manage/:id", async (req, res) => {
  const s = await staffSession(req, res);
  if (!s) return;
  const exam = await managedExam(req, res, s, req.params.id);
  if (!exam) return;
  if (await hasStarted(exam.id)) return res.status(409).json({ error: "Someone has started this exam, so it can't be deleted." });
  await prisma.exam.delete({ where: { id: exam.id } });
  await audit({ actor: actor(s), action: "exam.delete", targetType: "Exam", targetId: exam.id, summary: `Deleted exam "${exam.title}"` });
  return res.json({ ok: true });
});

/** Question edits are allowed only before anyone starts (papers point at the questions). */
async function editableExam(req: Request, res: Response) {
  const s = await staffSession(req, res);
  if (!s) return null;
  const exam = await managedExam(req, res, s, req.params.id);
  if (!exam) return null;
  if (await hasStarted(exam.id)) {
    res.status(409).json({ error: LOCKED });
    return null;
  }
  return { s, exam };
}

router.post("/manage/:id/questions", async (req, res) => {
  const found = await editableExam(req, res);
  if (!found) return;
  if (found.exam.questions.length >= 500) return res.status(400).json({ error: "An exam can hold at most 500 questions." });
  let q;
  try {
    q = parseQuestion(req.body ?? {});
  } catch (err) {
    return badInput(res, err);
  }
  const order = found.exam.questions.reduce((m, x) => Math.max(m, x.order), 0) + 1;
  const question = await prisma.examQuestion.create({ data: { ...q, examId: found.exam.id, order } });
  return res.status(201).json({ question });
});

router.patch("/manage/:id/questions/:qid", async (req, res) => {
  const found = await editableExam(req, res);
  if (!found) return;
  const existing = found.exam.questions.find((q) => q.id === req.params.qid);
  if (!existing) return res.status(404).json({ error: "Question not found." });
  let q;
  try {
    q = parseQuestion({ ...existing, ...(req.body ?? {}) });
  } catch (err) {
    return badInput(res, err);
  }
  const question = await prisma.examQuestion.update({ where: { id: existing.id }, data: q });
  return res.json({ question });
});

router.delete("/manage/:id/questions/:qid", async (req, res) => {
  const found = await editableExam(req, res);
  if (!found) return;
  if (!found.exam.questions.some((q) => q.id === req.params.qid)) return res.status(404).json({ error: "Question not found." });
  await prisma.examQuestion.delete({ where: { id: req.params.qid } });
  return res.json({ ok: true });
});

router.put("/manage/:id/order", async (req, res) => {
  const found = await editableExam(req, res);
  if (!found) return;
  const ids = Array.isArray(req.body?.ids) ? (req.body.ids as unknown[]) : null;
  const known = new Set(found.exam.questions.map((q) => q.id));
  if (!ids || ids.length !== known.size || new Set(ids).size !== ids.length || ids.some((id) => typeof id !== "string" || !known.has(id))) {
    return res.status(400).json({ error: "ids must list every question of this exam once." });
  }
  await prisma.$transaction((ids as string[]).map((id, i) => prisma.examQuestion.update({ where: { id }, data: { order: i + 1 } })));
  return res.json({ ok: true });
});

router.post("/manage/:id/import-quiz", async (req, res) => {
  const found = await editableExam(req, res);
  if (!found) return;
  const quiz = typeof req.body?.quizId === "string" ? await prisma.quiz.findUnique({ where: { id: req.body.quizId }, include: { questions: true } }) : null;
  if (!quiz || quiz.courseId !== found.exam.courseId) return res.status(400).json({ error: "Choose a quiz from this exam's course." });
  if (found.exam.questions.length + quiz.questions.length > 500) return res.status(400).json({ error: "An exam can hold at most 500 questions." });
  let order = found.exam.questions.reduce((m, x) => Math.max(m, x.order), 0);
  const sorted = [...quiz.questions].sort((a, b) => a.order - b.order || a.createdAt.getTime() - b.createdAt.getTime());
  await prisma.examQuestion.createMany({
    data: sorted.map((q) => ({
      examId: found.exam.id, type: q.type, prompt: q.prompt, options: q.options, correctOption: q.correctOption, correctOptions: q.correctOptions,
      acceptedAnswers: q.acceptedAnswers, points: q.points, imageUrl: q.imageUrl, explanation: q.explanation, order: ++order
    }))
  });
  return res.json({ imported: sorted.length });
});

router.post("/manage/:id/publish", async (req, res) => {
  const s = await staffSession(req, res);
  if (!s) return;
  const exam = await managedExam(req, res, s, req.params.id);
  if (!exam) return;
  if (exam.status === "PUBLISHED") return res.status(409).json({ error: "This exam is already published." });
  try {
    if (exam.questions.length === 0) throw new ExamInputError("Add at least one question first.");
    if (exam.questionsPerPaper && exam.questionsPerPaper > exam.questions.length) throw new ExamInputError("questionsPerPaper is more than the questions in the bank.");
    checkWindow(exam);
    if (exam.closesAt <= new Date()) throw new ExamInputError("The closing time has already passed.");
  } catch (err) {
    return badInput(res, err);
  }
  const updated = await prisma.exam.update({ where: { id: exam.id }, data: { status: "PUBLISHED", publishedAt: new Date() }, include: { questions: true } });
  const course = await prisma.course.findUnique({ where: { id: exam.courseId }, select: { title: true } });
  await audit({ actor: actor(s), action: "exam.publish", targetType: "Exam", targetId: exam.id, summary: `Published exam "${exam.title}"` });
  tell(await courseStudents(exam.courseId), {
    title: `New exam: ${exam.title}`,
    message: `${course?.title ?? "Your course"}: "${exam.title}" opens ${lagos(exam.opensAt)} and closes ${lagos(exam.closesAt)} (Lagos time). It lasts ${exam.durationMinutes} minutes.`,
    category: "CLASS",
    link: `/exams/${exam.id}`
  });
  return res.json({ exam: manageBody(updated, false) });
});

router.post("/manage/:id/unpublish", async (req, res) => {
  const s = await staffSession(req, res);
  if (!s) return;
  const exam = await managedExam(req, res, s, req.params.id);
  if (!exam) return;
  if (await hasStarted(exam.id)) return res.status(409).json({ error: "Someone has started this exam, so it can't be unpublished." });
  const updated = await prisma.exam.update({ where: { id: exam.id }, data: { status: "DRAFT", publishedAt: null }, include: { questions: true } });
  await audit({ actor: actor(s), action: "exam.unpublish", targetType: "Exam", targetId: exam.id, summary: `Unpublished exam "${exam.title}"` });
  return res.json({ exam: manageBody(updated, false) });
});

router.get("/manage/:id/live", async (req, res) => {
  const s = await staffSession(req, res);
  if (!s) return;
  const exam = await managedExam(req, res, s, req.params.id);
  if (!exam) return;
  const now = new Date();
  await finaliseExpired(exam, now);
  const [sessions, students] = await Promise.all([
    prisma.examSession.findMany({ where: { examId: exam.id }, include: { user: { select: { id: true, name: true } } }, orderBy: { startedAt: "asc" } }),
    courseStudents(exam.courseId)
  ]);
  const writing = sessions.filter((x) => !x.submittedAt).map((x) => {
    const paper = x.paper as unknown as PaperEntry[];
    const questions = paperQuestionList(paper, exam.questions);
    return {
      sessionId: x.id, student: x.user, attemptNo: x.attemptNo, startedAt: x.startedAt.toISOString(), deadline: x.deadline.toISOString(),
      answered: Object.keys(sessionAnswers(x, questions)).length, total: questions.length, warnings: x.warnings,
      lastSeenAt: x.lastSeenAt.toISOString(), online: now.getTime() - x.lastSeenAt.getTime() <= OFFLINE_GAP_MS
    };
  });
  const startedUsers = new Set(sessions.map((x) => x.userId));
  return res.json({
    serverTime: now.toISOString(),
    writing,
    submitted: new Set(sessions.filter((x) => x.submittedAt).map((x) => x.userId)).size,
    notStarted: students.filter((u) => !startedUsers.has(u.id)).length
  });
});

router.get("/manage/:id/results", async (req, res) => {
  const s = await staffSession(req, res);
  if (!s) return;
  const exam = await managedExam(req, res, s, req.params.id);
  if (!exam) return;
  await finaliseExpired(exam, new Date());
  const sessions = await prisma.examSession.findMany({
    where: { examId: exam.id, submittedAt: { not: null } },
    include: { user: { select: { id: true, name: true } } },
    orderBy: [{ submittedAt: "asc" }]
  });
  const rows = sessions.map((x) => ({
    sessionId: x.id, student: x.user, attemptNo: x.attemptNo, startedAt: x.startedAt.toISOString(), submittedAt: iso(x.submittedAt),
    submitReason: x.submitReason, score: x.score, passed: x.passed, warnings: x.warnings, review: x.review
  }));
  const valid = sessions.filter((x) => x.review !== "VOIDED");
  const summary = {
    submitted: sessions.length,
    average: valid.length ? Math.round(valid.reduce((t, x) => t + (x.score ?? 0), 0) / valid.length) : null,
    passRate: valid.length ? Math.round((valid.filter((x) => x.passed).length / valid.length) * 100) : null,
    flagged: sessions.filter((x) => x.review === "FLAGGED").length,
    voided: sessions.length - valid.length,
    resultsReleasedAt: iso(exam.resultsReleasedAt)
  };
  if (req.query.format === "csv") {
    const csv = toCsv(
      rows.map((r) => ({ student: r.student.name, studentId: r.student.id, attempt: r.attemptNo, startedAt: r.startedAt, submittedAt: r.submittedAt, submitReason: r.submitReason, score: r.score, passed: r.passed ? "yes" : "no", warnings: r.warnings, review: r.review })),
      ["student", "studentId", "attempt", "startedAt", "submittedAt", "submitReason", "score", "passed", "warnings", "review"]
    );
    const name = exam.title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "exam";
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${name}-results.csv"`);
    return res.send(csv);
  }
  return res.json({ summary, rows });
});

router.post("/manage/:id/extra-attempt", async (req, res) => {
  const s = await staffSession(req, res);
  if (!s) return;
  const exam = await managedExam(req, res, s, req.params.id);
  if (!exam) return;
  if (exam.resultsReleasedAt) return res.status(409).json({ error: "Results have been released, so no more attempts can be given." });
  const userId = typeof req.body?.userId === "string" ? req.body.userId : "";
  if (!userId || !(await isEnrolled(userId, exam.courseId))) return res.status(400).json({ error: "Choose a student of this course." });
  let closesAt: Date | null = null;
  if (req.body?.closesAt !== undefined && req.body.closesAt !== null) {
    closesAt = new Date(req.body.closesAt);
    if (Number.isNaN(closesAt.getTime()) || closesAt <= new Date()) return res.status(400).json({ error: "closesAt must be a future date and time." });
  }
  const grant = await prisma.examGrant.upsert({
    where: { examId_userId: { examId: exam.id, userId } },
    create: { examId: exam.id, userId, extraAttempts: 1, closesAt, grantedById: s.id },
    update: { extraAttempts: { increment: 1 }, ...(closesAt ? { closesAt } : {}), grantedById: s.id }
  });
  await audit({ actor: actor(s), action: "exam.extra_attempt", targetType: "Exam", targetId: exam.id, summary: `Gave an extra attempt on "${exam.title}"`, details: { userId, extraAttempts: grant.extraAttempts, closesAt: iso(grant.closesAt) } });
  return res.json({ grant: { userId, extraAttempts: grant.extraAttempts, closesAt: iso(grant.closesAt) } });
});

router.post("/manage/:id/release", async (req, res) => {
  const s = await staffSession(req, res);
  if (!s) return;
  const exam = await managedExam(req, res, s, req.params.id);
  if (!exam) return;
  if (exam.status !== "PUBLISHED") return res.status(409).json({ error: "Publish the exam first." });
  if (exam.resultsReleasedAt) return res.status(409).json({ error: "Results are already released." });
  const now = new Date();
  await finaliseExpired(exam, now);
  const writing = await prisma.examSession.count({ where: { examId: exam.id, submittedAt: null } });
  if (writing) return res.status(409).json({ error: `${writing} student${writing === 1 ? " is" : "s are"} still writing. Release results after they finish.` });
  // With answers shown, releasing while others can still start would hand them the answers.
  const grants = await prisma.examGrant.findMany({ where: { examId: exam.id } });
  const lastClose = grants.reduce((m, g) => (g.closesAt && g.closesAt > m ? g.closesAt : m), exam.closesAt);
  if (exam.showReview && lastClose > now) return res.status(409).json({ error: "This exam shows the answers with results, so release them after it closes." });
  await prisma.exam.update({ where: { id: exam.id }, data: { resultsReleasedAt: now } });
  await audit({ actor: actor(s), action: "exam.release", targetType: "Exam", targetId: exam.id, summary: `Released results for "${exam.title}"` });
  const users = await prisma.user.findMany({
    where: { examSessions: { some: { examId: exam.id, submittedAt: { not: null } } } },
    select: { id: true, email: true }
  });
  tell(users, { title: `Results released: ${exam.title}`, message: `Your result for "${exam.title}" is ready.`, category: "GRADING", link: `/exams/${exam.id}/result` });
  return res.json({ resultsReleasedAt: now.toISOString(), notified: users.length });
});

// ---- Students --------------------------------------------------------------------

async function studentSession(req: Request, res: Response): Promise<SessionPayload | null> {
  const s = await getSessionUser(req);
  if (!s) {
    res.status(401).json({ error: "Not authenticated." });
    return null;
  }
  if (!isLearner(s)) {
    res.status(403).json({ error: "Exams are written from a student account." });
    return null;
  }
  return s;
}

/** A published exam this student may see (404/403 sent otherwise). */
async function studentExam(req: Request, res: Response, s: SessionPayload, id: string): Promise<ExamWithQuestions | null> {
  const exam = await loadExam(id);
  if (!exam || exam.status !== "PUBLISHED") {
    res.status(404).json({ error: "Exam not found." });
    return null;
  }
  if (!(await isEnrolled(s.id, exam.courseId))) {
    res.status(403).json({ error: "This exam is for confirmed students of the course." });
    return null;
  }
  return exam;
}

async function mySessions(examId: string, userId: string) {
  return prisma.examSession.findMany({ where: { examId, userId }, orderBy: { attemptNo: "asc" } });
}

const myGrant = (examId: string, userId: string) => prisma.examGrant.findUnique({ where: { examId_userId: { examId, userId } } });

function resultSummary(exam: Exam, counted: ExamSession | null) {
  if (!exam.resultsReleasedAt || !counted) return null;
  const voided = counted.review === "VOIDED";
  return { score: voided ? null : counted.score, passed: voided ? false : !!counted.passed, voided };
}

router.get("/mine", async (req, res) => {
  const s = await studentSession(req, res);
  if (!s) return;
  const enrollments = await prisma.enrollment.findMany({ where: { userId: s.id }, select: { courseId: true, status: true, paymentStatus: true } });
  const courseIds = enrollments.filter((e) => hasCourseAccess(e)).map((e) => e.courseId);
  if (!courseIds.length) return res.json({ exams: [] });
  const now = new Date();
  const exams = await prisma.exam.findMany({
    where: { courseId: { in: courseIds }, status: "PUBLISHED" },
    include: { questions: true, course: { select: { id: true, title: true, slug: true } } },
    orderBy: { opensAt: "asc" }
  });
  const out = [];
  for (const exam of exams) {
    let sessions = await mySessions(exam.id, s.id);
    if (sessions.some((x) => !x.submittedAt)) {
      await finaliseExpired(exam, now, s.id);
      sessions = await mySessions(exam.id, s.id);
    }
    const grant = await myGrant(exam.id, s.id);
    const view = studentView(exam, sessions, grant, now);
    out.push({
      id: exam.id, title: exam.title, course: exam.course, opensAt: exam.opensAt.toISOString(), closesAt: closesAtFor(exam, grant).toISOString(),
      durationMinutes: exam.durationMinutes, questionCount: exam.questionsPerPaper ?? exam.questions.length,
      state: view.state, attemptsLeft: view.attemptsLeft, result: resultSummary(exam, view.counted)
    });
  }
  return res.json({ exams: out });
});

router.get("/:id", async (req, res) => {
  const s = await studentSession(req, res);
  if (!s) return;
  const exam = await studentExam(req, res, s, req.params.id);
  if (!exam) return;
  const now = new Date();
  await finaliseExpired(exam, now, s.id);
  const [sessions, grant, course] = await Promise.all([
    mySessions(exam.id, s.id), myGrant(exam.id, s.id),
    prisma.course.findUnique({ where: { id: exam.courseId }, select: { id: true, title: true, slug: true } })
  ]);
  const view = studentView(exam, sessions, grant, now);
  return res.json({
    id: exam.id, title: exam.title, instructions: exam.instructions, course,
    opensAt: exam.opensAt.toISOString(), closesAt: closesAtFor(exam, grant).toISOString(), durationMinutes: exam.durationMinutes,
    questionCount: exam.questionsPerPaper ?? exam.questions.length, passingScore: exam.passingScore,
    maxAttempts: exam.maxAttempts + (grant?.extraAttempts ?? 0), attemptsUsed: view.attemptsUsed, attemptsLeft: view.attemptsLeft,
    rules: examRules(exam), state: view.state, canStart: view.canStart, blockedReason: view.blockedReason,
    inProgress: view.inProgress ? { sessionId: view.inProgress.id, deadline: view.inProgress.deadline.toISOString() } : null,
    result: resultSummary(exam, view.counted), serverTime: now.toISOString()
  });
});

router.post("/:id/start", async (req, res) => {
  const s = await studentSession(req, res);
  if (!s) return;
  const exam = await studentExam(req, res, s, req.params.id);
  if (!exam) return;
  if (req.body?.agreedToRules !== true) return res.status(400).json({ error: "Please read and agree to the exam rules first." });
  const now = new Date();
  await finaliseExpired(exam, now, s.id);
  const [sessions, grant] = await Promise.all([mySessions(exam.id, s.id), myGrant(exam.id, s.id)]);
  const view = studentView(exam, sessions, grant, now);

  // Resume: same paper, a new device token; the old tab stops working.
  if (view.inProgress) {
    const current = view.inProgress;
    const { token, hash } = newDeviceToken();
    const sameTab = tokenMatches(req.headers[DEVICE_HEADER], current.deviceTokenHash);
    if (!sameTab) await serverEvent(current.id, "DEVICE_CHANGE", now, { resumed: true });
    await touchSession(current, clientIp(req), clientUa(req), now);
    const updated = await prisma.examSession.update({ where: { id: current.id }, data: { deviceTokenHash: hash } });
    return res.json(paperBody(exam, updated, token, now));
  }

  if (!view.canStart) return res.status(409).json({ error: view.blockedReason, code: "CANNOT_START", state: view.state });
  if (exam.questions.length === 0) return res.status(409).json({ error: "This exam has no questions yet.", code: "CANNOT_START" });

  const { token, hash } = newDeviceToken();
  const closesAt = closesAtFor(exam, grant);
  const deadline = new Date(Math.min(now.getTime() + exam.durationMinutes * 60_000, closesAt.getTime()));
  try {
    const created = await prisma.examSession.create({
      data: {
        examId: exam.id, userId: s.id, attemptNo: sessions.length + 1, startedAt: now, deadline, lastSeenAt: now,
        paper: drawPaper(exam) as unknown as Prisma.InputJsonValue, deviceTokenHash: hash,
        startIp: clientIp(req) || null, lastIp: clientIp(req) || null, startUserAgent: clientUa(req) || null, lastUserAgent: clientUa(req) || null
      }
    });
    return res.status(201).json(paperBody(exam, created, token, now));
  } catch (err) {
    // Two starts at once (double click, two tabs): the unique attempt number lets only one through.
    if ((err as { code?: string }).code === "P2002") return res.status(409).json({ error: "This exam is already starting. Please try again.", code: "RETRY" });
    throw err;
  }
});

/** The writing tab's session: theirs, still open, from the current device. Sends 4xx/409 otherwise. */
async function writingSession(req: Request, res: Response) {
  const s = await studentSession(req, res);
  if (!s) return null;
  const session = await prisma.examSession.findUnique({ where: { id: req.params.sessionId } });
  if (!session || session.userId !== s.id) {
    res.status(404).json({ error: "Exam paper not found." });
    return null;
  }
  const exam = await loadExam(session.examId);
  if (!exam) {
    res.status(404).json({ error: "Exam not found." });
    return null;
  }
  if (session.submittedAt) {
    res.status(409).json({ error: "This exam has been submitted.", code: "SUBMITTED", reason: session.submitReason });
    return null;
  }
  if (!tokenMatches(req.headers[DEVICE_HEADER], session.deviceTokenHash)) {
    res.status(409).json({ error: "This exam was opened on another device. Continue there.", code: "DEVICE_REPLACED" });
    return null;
  }
  const now = new Date();
  if (deadlinePassed(session.deadline, now)) {
    await submitSession(exam, session, "TIME_UP", now);
    res.status(409).json({ error: "Time is up. Your saved answers were submitted.", code: "SUBMITTED", reason: "TIME_UP" });
    return null;
  }
  return { s, session, exam, now };
}

router.put("/sessions/:sessionId/answers", async (req, res) => {
  const w = await writingSession(req, res);
  if (!w) return;
  const { session, exam, now } = w;
  const questions = paperQuestionList(session.paper as unknown as PaperEntry[], exam.questions);
  const incoming = cleanAnswers(questions, req.body?.answers);
  const answers = { ...sessionAnswers(session, questions), ...incoming };
  await touchSession(session, clientIp(req), clientUa(req), now);
  await prisma.examSession.update({ where: { id: session.id }, data: { answers: answers as Prisma.InputJsonValue, answersSavedAt: now } });
  return res.json({ savedAt: now.toISOString(), deadline: session.deadline.toISOString(), serverTime: now.toISOString() });
});

router.post("/sessions/:sessionId/events", async (req, res) => {
  const w = await writingSession(req, res);
  if (!w) return;
  const { session, exam, now } = w;
  await touchSession(session, clientIp(req), clientUa(req), now);
  const room = Math.max(MAX_EVENTS_PER_SESSION - session.eventCount, 0);
  const events = cleanEvents(req.body?.events, session.startedAt, now).slice(0, room);
  let warnings = session.warnings;
  if (events.length) {
    const counted = countWarnings(exam, events, session.warnings, session.lastWarningAt);
    await prisma.examEvent.createMany({
      data: events.map((e, i) => ({ sessionId: session.id, type: e.type, at: e.at, counted: counted.flags[i], detail: e.detail }))
    });
    const added = counted.warnings - session.warnings;
    const updated = await prisma.examSession.update({
      where: { id: session.id },
      data: { eventCount: { increment: events.length }, ...(added ? { warnings: { increment: added }, lastWarningAt: counted.lastWarningAt } : {}) }
    });
    warnings = updated.warnings;
  }
  let autoSubmitted = false;
  if (exam.maxWarnings && warnings >= exam.maxWarnings) {
    const fresh = (await prisma.examSession.findUnique({ where: { id: session.id } }))!;
    const done = await submitSession(exam, fresh, "WARNINGS", now);
    if (done) {
      await serverEvent(session.id, "AUTO_SUBMIT", now, { warnings });
      autoSubmitted = true;
    }
  }
  return res.json({ warnings, maxWarnings: exam.maxWarnings, autoSubmitted, serverTime: now.toISOString(), deadline: session.deadline.toISOString() });
});

router.post("/sessions/:sessionId/submit", async (req, res) => {
  const w = await writingSession(req, res);
  if (!w) return;
  const { session, exam, now } = w;
  const questions = paperQuestionList(session.paper as unknown as PaperEntry[], exam.questions);
  const done = await submitSession(exam, session, "STUDENT", now, cleanAnswers(questions, req.body?.answers));
  if (!done) return res.status(409).json({ error: "This exam has been submitted.", code: "SUBMITTED" });
  return res.json({ submittedAt: done.submittedAt!.toISOString(), reason: done.submitReason, resultsReleased: !!exam.resultsReleasedAt });
});

router.get("/:id/result", async (req, res) => {
  const s = await studentSession(req, res);
  if (!s) return;
  const exam = await studentExam(req, res, s, req.params.id);
  if (!exam) return;
  if (!exam.resultsReleasedAt) return res.status(409).json({ error: "Your tutor hasn't released results yet.", code: "NOT_RELEASED" });
  const counted = bestPaper((await mySessions(exam.id, s.id)).filter((x) => x.submittedAt));
  if (!counted) return res.status(404).json({ error: "You didn't submit this exam." });
  const voided = counted.review === "VOIDED";
  let review = null;
  if (exam.showReview && !voided) {
    const questions = paperQuestionList(counted.paper as unknown as PaperEntry[], exam.questions);
    review = scorePaper(exam, questions, sessionAnswers(counted, questions), sessionOverrides(counted)).review;
  }
  return res.json({
    examId: exam.id, title: exam.title, passingScore: exam.passingScore, voided,
    score: voided ? null : counted.score, passed: voided ? false : !!counted.passed,
    pointsEarned: voided ? null : counted.pointsEarned, pointsPossible: counted.pointsPossible,
    submittedAt: iso(counted.submittedAt), submitReason: counted.submitReason, review
  });
});

export default router;
