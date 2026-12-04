// Exam engine (EMS Phase 1): windows and attempts, papers, saving, warnings,
// automatic submission and scoring. Routes: routes/exams.ts. Plan and API:
// TASKS.md "EMS Phase 1".
//
// What the server guarantees, whatever the browser does:
//   - a paper can only start inside the exam's window, within the attempts
//     allowed, by a confirmed student of the course;
//   - answer keys never leave the server before results are released (and
//     only then when the exam shows a review);
//   - the deadline is kept here; answers arriving after it (plus a short
//     grace for slow networks) are refused and the paper is submitted with
//     what was saved in time;
//   - one device at a time: each start/resume issues a new device token and
//     the old tab's token stops working;
//   - integrity events are capped, merged and counted here; reaching the
//     exam's warning limit submits the paper.
// The browser's reports are evidence for the tutor's review, not proof.

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { Exam, ExamGrant, ExamQuestion, ExamSession, ExamSubmitReason, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { cleanAnswers, grade, makePaper, SUBMIT_GRACE_SECONDS, type Answers, type Graded, type PaperEntry } from "@/lib/quiz";

/** Events that add a warning (when the exam's matching rule is on). */
export const COUNTED_EVENTS = ["FULLSCREEN_EXIT", "TAB_HIDDEN", "WINDOW_BLUR", "COPY", "PASTE"] as const;
/** Events the browser may report that are only logged. */
export const LOGGED_EVENTS = ["CUT", "CONTEXT_MENU", "SHORTCUT", "PRINT", "FULLSCREEN_UNSUPPORTED", "RESIZE", "MULTI_SCREEN"] as const;
/** Events only the server writes. */
export const SERVER_EVENTS = ["DEVICE_CHANGE", "IP_CHANGE", "OFFLINE_GAP", "AUTO_SUBMIT"] as const;
export const CLIENT_EVENTS: readonly string[] = [...COUNTED_EVENTS, ...LOGGED_EVENTS];

export const MAX_EVENTS_PER_CALL = 50;
export const MAX_EVENTS_PER_SESSION = 1000;
/** Counted events closer together than this are one warning (leaving full screen also blurs the window). */
export const WARNING_MERGE_MS = 3000;
/** No heartbeat for longer than this is recorded as a connection gap. */
export const OFFLINE_GAP_MS = 60_000;
export const DEVICE_HEADER = "x-exam-device";

export type ExamWithQuestions = Exam & { questions: ExamQuestion[] };

// ---- Device tokens --------------------------------------------------------------

export function newDeviceToken(): { token: string; hash: string } {
  const token = randomBytes(24).toString("base64url");
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function tokenMatches(token: unknown, hash: string): boolean {
  if (typeof token !== "string" || !token || token.length > 200) return false;
  const a = Buffer.from(hashToken(token), "hex");
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

// ---- Windows, attempts and states ---------------------------------------------

/** When this student's window closes (a tutor's grant may give them longer). */
export function closesAtFor(exam: Pick<Exam, "closesAt">, grant: Pick<ExamGrant, "closesAt"> | null | undefined): Date {
  return grant?.closesAt && grant.closesAt > exam.closesAt ? grant.closesAt : exam.closesAt;
}

export function attemptsAllowed(exam: Pick<Exam, "maxAttempts">, grant: Pick<ExamGrant, "extraAttempts"> | null | undefined): number {
  return exam.maxAttempts + Math.max(grant?.extraAttempts ?? 0, 0);
}

export function deadlinePassed(deadline: Date, now: Date): boolean {
  return now.getTime() > deadline.getTime() + SUBMIT_GRACE_SECONDS * 1000;
}

export type ExamState = "upcoming" | "open" | "in_progress" | "submitted" | "missed" | "released";

export interface StudentView {
  state: ExamState;
  attemptsUsed: number;
  attemptsLeft: number;
  canStart: boolean;
  blockedReason: string | null;
  inProgress: ExamSession | null;
  /** The paper whose score counts: best non-voided submitted paper. */
  counted: ExamSession | null;
}

/** Where a student stands on an exam. `sessions` are theirs, already finalised if expired. */
export function studentView(
  exam: Pick<Exam, "opensAt" | "closesAt" | "maxAttempts" | "resultsReleasedAt" | "status">,
  sessions: ExamSession[],
  grant: Pick<ExamGrant, "extraAttempts" | "closesAt"> | null,
  now: Date
): StudentView {
  const inProgress = sessions.find((s) => !s.submittedAt) ?? null;
  const submitted = sessions.filter((s) => s.submittedAt);
  const attemptsUsed = sessions.length;
  const attemptsLeft = Math.max(attemptsAllowed(exam, grant) - attemptsUsed, 0);
  const closesAt = closesAtFor(exam, grant);
  const counted = bestPaper(submitted);

  let blockedReason: string | null = null;
  if (exam.status !== "PUBLISHED") blockedReason = "This exam isn't open.";
  else if (exam.resultsReleasedAt) blockedReason = "Results for this exam have been released, so it's closed.";
  else if (now < exam.opensAt) blockedReason = "This exam hasn't opened yet.";
  else if (now >= closesAt) blockedReason = "This exam has closed.";
  else if (attemptsLeft === 0) blockedReason = "You've used all your attempts for this exam.";

  let state: ExamState;
  if (inProgress) state = "in_progress";
  else if (exam.resultsReleasedAt && submitted.length) state = "released";
  else if (!blockedReason) state = "open";
  else if (now < exam.opensAt) state = "upcoming";
  else if (submitted.length) state = "submitted";
  else state = "missed";

  return { state, attemptsUsed, attemptsLeft, canStart: !!inProgress || !blockedReason, blockedReason: inProgress ? null : blockedReason, inProgress, counted };
}

/** The best non-voided submitted paper; a voided one only when all are voided. */
export function bestPaper(submitted: ExamSession[]): ExamSession | null {
  const valid = submitted.filter((s) => s.review !== "VOIDED");
  const pool = valid.length ? valid : submitted;
  return pool.reduce<ExamSession | null>((best, s) => (!best || (s.score ?? 0) > (best.score ?? 0) ? s : best), null);
}

// ---- Papers and scoring ---------------------------------------------------------

/** Draws a paper: the exam's questions (maybe shuffled), cut to questionsPerPaper. */
export function drawPaper(exam: ExamWithQuestions, random: () => number = Math.random): PaperEntry[] {
  const paper = makePaper(exam, exam.questions, random);
  return exam.questionsPerPaper && exam.questionsPerPaper < paper.length ? paper.slice(0, exam.questionsPerPaper) : paper;
}

/** The exam questions on a paper, in paper order (questions deleted since are skipped). */
export function paperQuestionList(paper: PaperEntry[], questions: ExamQuestion[]): ExamQuestion[] {
  const byId = new Map(questions.map((q) => [q.id, q]));
  return paper.map((p) => byId.get(p.questionId)).filter((q): q is ExamQuestion => !!q);
}

export type Overrides = Record<string, number>;

/** Grades a paper, then applies the tutor's per-question point overrides. */
export function scorePaper(exam: Pick<Exam, "passingScore">, questions: ExamQuestion[], answers: Answers, overrides: Overrides | null): Graded {
  const graded = grade(exam, questions, answers);
  if (!overrides) return graded;
  let earned = 0;
  const review = graded.review.map((r) => {
    const o = overrides[r.questionId];
    const pointsEarned = Number.isInteger(o) ? Math.min(Math.max(o, 0), r.points) : r.pointsEarned;
    earned += pointsEarned;
    return { ...r, pointsEarned, correct: pointsEarned === r.points && r.points > 0 };
  });
  const score = graded.pointsPossible > 0 ? Math.round((earned / graded.pointsPossible) * 100) : 0;
  return { ...graded, review, pointsEarned: earned, score, passed: graded.pointsPossible > 0 && score >= exam.passingScore };
}

export function sessionAnswers(s: Pick<ExamSession, "answers">, questions: ExamQuestion[]): Answers {
  return cleanAnswers(questions, s.answers);
}

export function sessionOverrides(s: Pick<ExamSession, "overrides">): Overrides | null {
  return s.overrides && typeof s.overrides === "object" && !Array.isArray(s.overrides) ? (s.overrides as Overrides) : null;
}

// ---- Submission -----------------------------------------------------------------

/**
 * Submits a paper once (a double click or a race submits it only once) and
 * scores it with the answers saved on the server, plus `finalAnswers` when
 * they arrived in time. Returns the updated session, or null if it was
 * already submitted.
 */
export async function submitSession(
  exam: ExamWithQuestions,
  session: ExamSession,
  reason: ExamSubmitReason,
  now: Date,
  finalAnswers?: Answers
): Promise<ExamSession | null> {
  const questions = paperQuestionList(session.paper as unknown as PaperEntry[], exam.questions);
  const answers = { ...sessionAnswers(session, questions), ...(finalAnswers ?? {}) };
  const graded = scorePaper(exam, questions, answers, sessionOverrides(session));
  // A paper that ran out of time is stamped at its deadline, not when someone noticed.
  const submittedAt = reason === "TIME_UP" && session.deadline < now ? session.deadline : now;
  const claimed = await prisma.examSession.updateMany({
    where: { id: session.id, submittedAt: null },
    data: {
      submittedAt, submitReason: reason, answers: answers as Prisma.InputJsonValue, ...(finalAnswers ? { answersSavedAt: now } : {}),
      score: graded.score, pointsEarned: graded.pointsEarned, pointsPossible: graded.pointsPossible, passed: graded.passed
    }
  });
  if (claimed.count === 0) return null;
  return prisma.examSession.findUnique({ where: { id: session.id } });
}

/** Submits every paper of this exam whose time ran out (TIME_UP, saved answers only). */
export async function finaliseExpired(exam: ExamWithQuestions, now: Date, userId?: string): Promise<void> {
  const open = await prisma.examSession.findMany({ where: { examId: exam.id, submittedAt: null, ...(userId ? { userId } : {}) } });
  for (const s of open) if (deadlinePassed(s.deadline, now)) await submitSession(exam, s, "TIME_UP", now);
}

// ---- Integrity events ------------------------------------------------------------

export interface IncomingEvent {
  type: string;
  at: Date;
  detail: Prisma.InputJsonValue | undefined;
}

/** Keeps known browser events, with times clamped to the paper's life and small details. */
export function cleanEvents(raw: unknown, startedAt: Date, now: Date): IncomingEvent[] {
  if (!Array.isArray(raw)) return [];
  const out: IncomingEvent[] = [];
  for (const e of raw.slice(0, MAX_EVENTS_PER_CALL)) {
    if (!e || typeof e !== "object") continue;
    const { type, at, detail } = e as Record<string, unknown>;
    if (typeof type !== "string" || !CLIENT_EVENTS.includes(type)) continue;
    const t = typeof at === "string" || typeof at === "number" ? new Date(at) : now;
    const time = Number.isNaN(t.getTime()) ? now : new Date(Math.min(Math.max(t.getTime(), startedAt.getTime()), now.getTime()));
    let d: Prisma.InputJsonValue | undefined;
    if (detail !== undefined && detail !== null) {
      const json = JSON.stringify(detail);
      d = json.length <= 500 ? (JSON.parse(json) as Prisma.InputJsonValue) : { truncated: json.slice(0, 500) };
    }
    out.push({ type, at: time, detail: d });
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}

export function isCounted(exam: Pick<Exam, "requireFullscreen" | "blockCopyPaste">, type: string): boolean {
  if (type === "FULLSCREEN_EXIT") return exam.requireFullscreen;
  if (type === "COPY" || type === "PASTE") return exam.blockCopyPaste;
  return type === "TAB_HIDDEN" || type === "WINDOW_BLUR";
}

/**
 * Which events add a warning: counted types, merged when within
 * WARNING_MERGE_MS of the previous warning. Returns per-event flags, the new
 * warning total and the last warning time.
 */
export function countWarnings(
  exam: Pick<Exam, "requireFullscreen" | "blockCopyPaste">,
  events: IncomingEvent[],
  warnings: number,
  lastWarningAt: Date | null
): { flags: boolean[]; warnings: number; lastWarningAt: Date | null } {
  let last = lastWarningAt;
  let total = warnings;
  const flags = events.map((e) => {
    if (!isCounted(exam, e.type)) return false;
    if (last && Math.abs(e.at.getTime() - last.getTime()) < WARNING_MERGE_MS) return false;
    last = e.at;
    total += 1;
    return true;
  });
  return { flags, warnings: total, lastWarningAt: last };
}

/** Writes a server-side event (device change, IP change, connection gap, auto-submit). */
export async function serverEvent(sessionId: string, type: (typeof SERVER_EVENTS)[number], at: Date, detail?: Prisma.InputJsonValue) {
  await prisma.examSession.update({ where: { id: sessionId }, data: { eventCount: { increment: 1 } } });
  await prisma.examEvent.create({ data: { sessionId, type, at, detail } });
}

/** Records connection gaps and IP/browser changes on every request a writing tab makes. */
export async function touchSession(session: ExamSession, ip: string, userAgent: string, now: Date): Promise<void> {
  const gap = now.getTime() - session.lastSeenAt.getTime();
  if (gap > OFFLINE_GAP_MS) await serverEvent(session.id, "OFFLINE_GAP", now, { seconds: Math.round(gap / 1000) });
  if (session.lastIp && ip && session.lastIp !== ip) await serverEvent(session.id, "IP_CHANGE", now, { from: session.lastIp, to: ip });
  if (session.lastUserAgent && userAgent && session.lastUserAgent !== userAgent) await serverEvent(session.id, "DEVICE_CHANGE", now, { browserChanged: true });
  await prisma.examSession.update({ where: { id: session.id }, data: { lastSeenAt: now, lastIp: ip || session.lastIp, lastUserAgent: userAgent || session.lastUserAgent } });
}

// ---- Authoring --------------------------------------------------------------------

export class ExamInputError extends Error {}

export interface ExamInput {
  title?: string;
  instructions?: string;
  durationMinutes?: number;
  opensAt?: Date;
  closesAt?: Date;
  passingScore?: number;
  maxAttempts?: number;
  questionsPerPaper?: number | null;
  shuffleQuestions?: boolean;
  shuffleOptions?: boolean;
  showReview?: boolean;
  requireFullscreen?: boolean;
  blockCopyPaste?: boolean;
  maxWarnings?: number | null;
}

function int(v: unknown, field: string, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new ExamInputError(`${field} must be a whole number from ${min} to ${max}.`);
  return n;
}

function date(v: unknown, field: string): Date {
  const d = typeof v === "string" || typeof v === "number" ? new Date(v) : null;
  if (!d || Number.isNaN(d.getTime())) throw new ExamInputError(`${field} must be a date and time.`);
  return d;
}

/** Validates exam settings. `partial` for PATCH (only the fields sent). */
export function parseExamInput(body: Record<string, unknown>, partial: boolean): ExamInput {
  const out: ExamInput = {};
  const has = (k: string) => body[k] !== undefined;
  if (!partial || has("title")) {
    const t = typeof body.title === "string" ? body.title.trim() : "";
    if (!t) throw new ExamInputError("title is required.");
    if (t.length > 200) throw new ExamInputError("title must be 200 characters or fewer.");
    out.title = t;
  }
  if (has("instructions")) {
    const s = typeof body.instructions === "string" ? body.instructions.trim() : "";
    if (s.length > 5000) throw new ExamInputError("instructions must be 5000 characters or fewer.");
    out.instructions = s;
  }
  if (!partial || has("durationMinutes")) out.durationMinutes = int(body.durationMinutes, "durationMinutes", 1, 600);
  if (!partial || has("opensAt")) out.opensAt = date(body.opensAt, "opensAt");
  if (!partial || has("closesAt")) out.closesAt = date(body.closesAt, "closesAt");
  if (has("passingScore")) out.passingScore = int(body.passingScore, "passingScore", 0, 100);
  if (has("maxAttempts")) out.maxAttempts = int(body.maxAttempts, "maxAttempts", 1, 10);
  if (has("questionsPerPaper")) out.questionsPerPaper = body.questionsPerPaper === null ? null : int(body.questionsPerPaper, "questionsPerPaper", 1, 500);
  if (has("maxWarnings")) out.maxWarnings = body.maxWarnings === null ? null : int(body.maxWarnings, "maxWarnings", 1, 20);
  for (const k of ["shuffleQuestions", "shuffleOptions", "showReview", "requireFullscreen", "blockCopyPaste"] as const) {
    if (has(k)) {
      if (typeof body[k] !== "boolean") throw new ExamInputError(`${k} must be true or false.`);
      out[k] = body[k] as boolean;
    }
  }
  return out;
}

/** Checks the window against the duration (for create, update and publish). */
export function checkWindow(e: Pick<Exam, "opensAt" | "closesAt" | "durationMinutes">): void {
  if (e.closesAt <= e.opensAt) throw new ExamInputError("closesAt must be after opensAt.");
  if (e.closesAt.getTime() - e.opensAt.getTime() < e.durationMinutes * 60_000) {
    throw new ExamInputError("The window between opensAt and closesAt must be at least as long as the exam.");
  }
}
