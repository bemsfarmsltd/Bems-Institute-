// Quiz engine: question types, grading, shuffled papers, attempt rules.
//
// Question types:
//   SINGLE      one correct option (correctOption)
//   MULTIPLE    every correct option must be chosen and nothing else (correctOptions)
//   TRUE_FALSE  options ["True", "False"], one correct (correctOption)
//   SHORT_TEXT  typed answer, matched against acceptedAnswers ignoring case,
//               extra spaces and a trailing full stop
// Each question is worth `points` (all or nothing). The score is the share of
// points earned, as a whole percentage; pass at or above quiz.passingScore.
//
// Students never get correct answers before submitting: the paper they take
// has options (in their original index, possibly shuffled) and no answers.
// After submitting they get a review with the right answers and explanations.

import type { Question, Quiz } from "@prisma/client";

export const QUESTION_TYPES = ["SINGLE", "MULTIPLE", "TRUE_FALSE", "SHORT_TEXT"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];
/** Seconds after the deadline we still accept answers (slow phones, networks). */
export const SUBMIT_GRACE_SECONDS = 60;

export type Answer = number | number[] | string;
export type Answers = Record<string, Answer>;

type Q = Pick<Question, "id" | "type" | "prompt" | "options" | "correctOption" | "correctOptions" | "acceptedAnswers" | "points" | "explanation" | "imageUrl">;

function typeOf(q: Pick<Question, "type">): QuestionType {
  return (QUESTION_TYPES as readonly string[]).includes(q.type) ? (q.type as QuestionType) : "SINGLE";
}

export function normaliseText(s: string): string {
  return s.trim().replace(/\s+/g, " ").replace(/\.$/, "").toLowerCase();
}

/** The correct option indexes for a choice question, sorted. */
export function correctIndexes(q: Q): number[] {
  if (typeOf(q) === "MULTIPLE") return [...new Set(q.correctOptions)].sort((a, b) => a - b);
  return [q.correctOption];
}

export function isCorrect(q: Q, answer: Answer | undefined): boolean {
  if (answer === undefined || answer === null) return false;
  const type = typeOf(q);
  if (type === "SHORT_TEXT") {
    if (typeof answer !== "string" || !answer.trim()) return false;
    const given = normaliseText(answer);
    return q.acceptedAnswers.some((a) => normaliseText(a) === given);
  }
  if (type === "MULTIPLE") {
    if (!Array.isArray(answer)) return false;
    const chosen = [...new Set(answer.filter((n) => Number.isInteger(n)))].sort((a, b) => a - b);
    const right = correctIndexes(q);
    return chosen.length === right.length && chosen.every((n, i) => n === right[i]);
  }
  return typeof answer === "number" && answer === q.correctOption;
}

/** Keeps only well-formed answers for known questions (anything else is dropped). */
export function cleanAnswers(questions: Q[], raw: unknown): Answers {
  const out: Answers = {};
  if (!raw || typeof raw !== "object") return out;
  const input = raw as Record<string, unknown>;
  for (const q of questions) {
    const a = input[q.id];
    const type = typeOf(q);
    if (type === "SHORT_TEXT") {
      if (typeof a === "string") out[q.id] = a.slice(0, 200);
    } else if (type === "MULTIPLE") {
      if (Array.isArray(a)) out[q.id] = [...new Set(a.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < q.options.length))];
    } else if (Number.isInteger(a) && (a as number) >= 0 && (a as number) < q.options.length) {
      out[q.id] = a as number;
    }
  }
  return out;
}

export interface ReviewItem {
  questionId: string;
  type: QuestionType;
  prompt: string;
  imageUrl: string | null;
  options: string[];
  yourAnswer: Answer | null;
  /** Option indexes for choice questions; the accepted answers for SHORT_TEXT. */
  correctAnswer: number[] | string[];
  correct: boolean;
  points: number;
  pointsEarned: number;
  explanation: string;
}

export interface Graded {
  score: number;
  passed: boolean;
  pointsEarned: number;
  pointsPossible: number;
  review: ReviewItem[];
}

export function grade(quiz: Pick<Quiz, "passingScore">, questions: Q[], answers: Answers): Graded {
  let earned = 0;
  let possible = 0;
  const review = questions.map((q): ReviewItem => {
    const points = Math.max(q.points, 0);
    const correct = isCorrect(q, answers[q.id]);
    possible += points;
    if (correct) earned += points;
    const type = typeOf(q);
    return {
      questionId: q.id,
      type,
      prompt: q.prompt,
      imageUrl: q.imageUrl ?? null,
      options: q.options,
      yourAnswer: answers[q.id] ?? null,
      correctAnswer: type === "SHORT_TEXT" ? q.acceptedAnswers : correctIndexes(q),
      correct,
      points,
      pointsEarned: correct ? points : 0,
      explanation: q.explanation ?? ""
    };
  });
  const score = possible > 0 ? Math.round((earned / possible) * 100) : 0;
  return { score, passed: possible > 0 && score >= quiz.passingScore, pointsEarned: earned, pointsPossible: possible, review };
}

// ---- Papers (what the student sees) -----------------------------------------

export interface PaperEntry {
  questionId: string;
  optionOrder: number[];
}

function shuffled<T>(items: T[], random: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** The order a student gets: questions (by `order`, maybe shuffled) and each question's option order. */
export function makePaper(
  quiz: Pick<Quiz, "shuffleQuestions" | "shuffleOptions">,
  questions: (Q & { order: number; createdAt: Date })[],
  random: () => number = Math.random
): PaperEntry[] {
  const base = [...questions].sort((a, b) => a.order - b.order || a.createdAt.getTime() - b.createdAt.getTime());
  const ordered = quiz.shuffleQuestions ? shuffled(base, random) : base;
  return ordered.map((q) => {
    const indexes = q.options.map((_, i) => i);
    // True/False stays True then False.
    const optionOrder = quiz.shuffleOptions && typeOf(q) !== "TRUE_FALSE" ? shuffled(indexes, random) : indexes;
    return { questionId: q.id, optionOrder };
  });
}

export interface PaperQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  imageUrl: string | null;
  points: number;
  /** In display order; `index` is what to send back as the answer. */
  options: { index: number; text: string }[];
}

/** The questions to show, in paper order, with no answers. Questions removed since are skipped. */
export function paperQuestions(paper: PaperEntry[], questions: Q[]): PaperQuestion[] {
  const byId = new Map(questions.map((q) => [q.id, q]));
  const out: PaperQuestion[] = [];
  for (const entry of paper) {
    const q = byId.get(entry.questionId);
    if (!q) continue;
    const order = entry.optionOrder.filter((i) => i < q.options.length);
    for (let i = 0; i < q.options.length; i++) if (!order.includes(i)) order.push(i);
    out.push({ id: q.id, type: typeOf(q), prompt: q.prompt, imageUrl: q.imageUrl ?? null, points: q.points, options: order.map((i) => ({ index: i, text: q.options[i] })) });
  }
  return out;
}

// ---- Attempt rules -------------------------------------------------------------

export interface AttemptRules {
  attemptsUsed: number;
  attemptsLeft: number | null;
  nextAllowedAt: Date | null;
  /** Why a new attempt can't start now, or null. */
  blocked: string | null;
}

export function attemptRules(
  quiz: Pick<Quiz, "maxAttempts" | "retakeCooldownMinutes">,
  attempts: { createdAt: Date }[],
  now: Date,
  isStaff: boolean
): AttemptRules {
  const attemptsUsed = attempts.length;
  if (isStaff) return { attemptsUsed, attemptsLeft: null, nextAllowedAt: null, blocked: null };
  const attemptsLeft = quiz.maxAttempts ? Math.max(quiz.maxAttempts - attemptsUsed, 0) : null;
  if (attemptsLeft === 0) {
    return { attemptsUsed, attemptsLeft, nextAllowedAt: null, blocked: `You've used all ${quiz.maxAttempts} attempts for this quiz.` };
  }
  const last = attempts.reduce<Date | null>((m, a) => (!m || a.createdAt > m ? a.createdAt : m), null);
  if (last && quiz.retakeCooldownMinutes > 0) {
    const next = new Date(last.getTime() + quiz.retakeCooldownMinutes * 60_000);
    if (next > now) return { attemptsUsed, attemptsLeft, nextAllowedAt: next, blocked: "You can retake this quiz after the waiting time." };
  }
  return { attemptsUsed, attemptsLeft, nextAllowedAt: null, blocked: null };
}

// ---- Authoring (validation) ----------------------------------------------------

export class QuestionInputError extends Error {}

export interface QuestionInput {
  type: QuestionType;
  prompt: string;
  options: string[];
  correctOption: number;
  correctOptions: number[];
  acceptedAnswers: string[];
  points: number;
  explanation: string | null;
  imageUrl: string | null;
}

function text(v: unknown, field: string, max: number, required: boolean): string {
  const s = typeof v === "string" ? v.trim() : "";
  if (required && !s) throw new QuestionInputError(`${field} is required.`);
  if (s.length > max) throw new QuestionInputError(`${field} must be ${max} characters or fewer.`);
  return s;
}

/** Validates a whole question from an editor. Throws QuestionInputError with a message to show. */
export function parseQuestion(body: Record<string, unknown>): QuestionInput {
  const type = (QUESTION_TYPES as readonly string[]).includes(body.type as string) ? (body.type as QuestionType) : null;
  if (!type) throw new QuestionInputError(`type must be one of ${QUESTION_TYPES.join(", ")}.`);
  const prompt = text(body.prompt, "prompt", 1000, true);
  const explanation = text(body.explanation, "explanation", 2000, false) || null;
  const points = body.points === undefined ? 1 : Number(body.points);
  if (!Number.isInteger(points) || points < 1 || points > 10) throw new QuestionInputError("points must be a whole number from 1 to 10.");
  let imageUrl: string | null = null;
  if (body.imageUrl) {
    imageUrl = text(body.imageUrl, "imageUrl", 500, false);
    try {
      if (new URL(imageUrl).protocol !== "https:") throw new Error();
    } catch {
      throw new QuestionInputError("imageUrl must be a full https:// link.");
    }
  }

  if (type === "SHORT_TEXT") {
    const raw = Array.isArray(body.acceptedAnswers) ? body.acceptedAnswers : [];
    const accepted = [...new Set(raw.map((a) => text(a, "accepted answer", 100, false)).filter(Boolean))];
    if (accepted.length < 1 || accepted.length > 10) throw new QuestionInputError("Give 1 to 10 accepted answers.");
    return { type, prompt, options: [], correctOption: 0, correctOptions: [], acceptedAnswers: accepted, points, explanation, imageUrl };
  }

  const options = type === "TRUE_FALSE" ? ["True", "False"] : (Array.isArray(body.options) ? body.options : []).map((o) => text(o, "option", 300, true));
  const maxOptions = type === "MULTIPLE" ? 8 : 6;
  if (options.length < 2 || options.length > maxOptions) throw new QuestionInputError(`Give 2 to ${maxOptions} options.`);
  if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) throw new QuestionInputError("Options must all be different.");
  // MULTIPLE reads correctOptions; SINGLE / TRUE_FALSE read correctOption
  // (editors send both, with correctOptions empty for one-answer types).
  const list = Array.isArray(body.correctOptions) ? body.correctOptions : [];
  const rawCorrect =
    type === "MULTIPLE"
      ? list
      : body.correctOption !== undefined && body.correctOption !== null
        ? [body.correctOption]
        : list;
  const correct = [...new Set(rawCorrect.map(Number))].sort((a, b) => a - b);
  if (correct.some((n) => !Number.isInteger(n) || n < 0 || n >= options.length)) throw new QuestionInputError("A correct answer points to an option that doesn't exist.");
  if (type === "MULTIPLE" ? correct.length < 1 : correct.length !== 1) {
    throw new QuestionInputError(type === "MULTIPLE" ? "Mark at least one correct option." : "Mark exactly one correct option.");
  }
  return { type, prompt, options, correctOption: correct[0], correctOptions: correct, acceptedAnswers: [], points, explanation, imageUrl };
}
