// Report cards (EMS Phase 3). A tutor makes a "round" for a course (e.g.
// "Mid-course report"); every student in the class gets a card worked out
// from what the site already records: exams, live-class attendance, graded
// projects and practice quizzes. Tutors can adjust a score (with a note)
// and add a comment, then release the round. Released cards are frozen,
// numbered and checkable on the public verify page.
//
// Rules (agreed defaults, 2026-12-05; admins can change weights per course
// and the grade bands in settings):
// - Weights: exams 60, attendance 15, projects 15, quizzes 10. A part with
//   nothing to count (e.g. a course with no exams) is left out and the
//   other weights are scaled up, so the total is still out of 100.
// - Exams: only published exams whose window has closed by the round's date
//   AND whose results are released. Best non-voided paper; a missed exam or
//   an all-voided one counts as 0.
// - Attendance: regular classes (not orientation, not cancelled) held after
//   the student registered and before the round's date, where the tutor
//   took attendance. Not marked present = absent.
// - Projects: graded scores. In a FINAL round a project not handed in counts
//   as 0; in a MID round only graded work counts. Work handed in but not yet
//   graded never counts (the tutor gets a warning instead).
// - Quizzes are practice: best on-time score for each quiz tried.
// - Grades: A 70+, B 60-69, C 50-59, D 45-49, F below 45. No class position
//   unless an admin turns it on.

import { randomInt } from "node:crypto";
import type { Prisma, ReportCard, ReportRound } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { bestPaper, closesAtFor } from "@/lib/exams";
import { classStudents } from "@/lib/classroom";

export const COMPONENT_KEYS = ["exams", "attendance", "projects", "quizzes"] as const;
export type ComponentKey = (typeof COMPONENT_KEYS)[number];
export type Weights = Record<ComponentKey, number>;

export const COMPONENT_LABELS: Record<ComponentKey, string> = {
  exams: "Exams",
  attendance: "Attendance",
  projects: "Projects",
  quizzes: "Quizzes"
};

export const DEFAULT_WEIGHTS: Weights = { exams: 60, attendance: 15, projects: 15, quizzes: 10 };

export interface Band {
  grade: string;
  min: number;
  remark: string;
}

export const DEFAULT_SCALE: Band[] = [
  { grade: "A", min: 70, remark: "Excellent" },
  { grade: "B", min: 60, remark: "Very good" },
  { grade: "C", min: 50, remark: "Good" },
  { grade: "D", min: 45, remark: "Pass" },
  { grade: "F", min: 0, remark: "Fail" }
];

export const ROUND_KINDS = ["MID", "FINAL"] as const;
export type RoundKind = (typeof ROUND_KINDS)[number];

export const MAX_COMMENT = 1000;
export const MAX_NOTE = 300;
export const MAX_TITLE = 120;

export class ReportInputError extends Error {}

// ---- Settings -------------------------------------------------------------------

const isInt = (v: unknown, lo: number, hi: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;

/** Whole-number weights from 0 to 100 that add up to 100. */
export function parseWeights(raw: unknown): Weights {
  const body = (raw ?? {}) as Record<string, unknown>;
  const out = {} as Weights;
  for (const k of COMPONENT_KEYS) {
    if (!isInt(body[k], 0, 100)) throw new ReportInputError(`${COMPONENT_LABELS[k]} weight must be a whole number from 0 to 100.`);
    out[k] = body[k] as number;
  }
  const sum = COMPONENT_KEYS.reduce((t, k) => t + out[k], 0);
  if (sum !== 100) throw new ReportInputError(`The weights must add up to 100 (they add up to ${sum}).`);
  return out;
}

/** 2-10 bands, unique grades and minimums, one starting at 0; returned highest first. */
export function parseScale(raw: unknown): Band[] {
  if (!Array.isArray(raw) || raw.length < 2 || raw.length > 10) throw new ReportInputError("Give between 2 and 10 grade bands.");
  const bands = raw.map((b, i) => {
    const r = (b ?? {}) as Record<string, unknown>;
    const grade = typeof r.grade === "string" ? r.grade.trim() : "";
    const remark = typeof r.remark === "string" ? r.remark.trim() : "";
    if (!grade || grade.length > 3) throw new ReportInputError(`Band ${i + 1}: the grade must be 1 to 3 characters.`);
    if (!isInt(r.min, 0, 100)) throw new ReportInputError(`Band ${i + 1}: the minimum must be a whole number from 0 to 100.`);
    if (remark.length > 40) throw new ReportInputError(`Band ${i + 1}: the remark can be at most 40 characters.`);
    return { grade, min: r.min as number, remark };
  });
  if (new Set(bands.map((b) => b.grade.toUpperCase())).size !== bands.length) throw new ReportInputError("Each grade can appear only once.");
  if (new Set(bands.map((b) => b.min)).size !== bands.length) throw new ReportInputError("Each band needs a different minimum.");
  if (!bands.some((b) => b.min === 0)) throw new ReportInputError("One band must start at 0.");
  return bands.sort((a, b) => b.min - a.min);
}

export async function courseWeights(courseId: string): Promise<{ weights: Weights; isDefault: boolean }> {
  const p = await prisma.courseGradingPolicy.findUnique({ where: { courseId } });
  if (!p) return { weights: { ...DEFAULT_WEIGHTS }, isDefault: true };
  return { weights: { exams: p.examWeight, attendance: p.attendanceWeight, projects: p.projectWeight, quizzes: p.quizWeight }, isDefault: false };
}

export async function reportSettings(): Promise<{ scale: Band[]; showPosition: boolean }> {
  const s = await prisma.siteSettings.findUnique({ where: { id: "singleton" }, select: { reportScale: true, reportShowPosition: true } });
  let scale = DEFAULT_SCALE;
  if (s?.reportScale) {
    try {
      scale = parseScale(s.reportScale);
    } catch {
      scale = DEFAULT_SCALE;
    }
  }
  return { scale, showPosition: s?.reportShowPosition ?? false };
}

// ---- Arithmetic -----------------------------------------------------------------

export function gradeFor(total: number, scale: Band[]): Band {
  const sorted = [...scale].sort((a, b) => b.min - a.min);
  return sorted.find((b) => total >= b.min) ?? sorted[sorted.length - 1];
}

const average = (xs: number[]): number | null => (xs.length ? xs.reduce((t, x) => t + x, 0) / xs.length : null);
const round1 = (x: number) => Math.round(x * 10) / 10;

/** Weighted total of the parts that have a score, scaled back to 100; null when none do. */
export function combine(scores: Partial<Record<ComponentKey, number | null>>, weights: Weights): number | null {
  let sumW = 0;
  let sum = 0;
  for (const k of COMPONENT_KEYS) {
    const s = scores[k];
    if (s == null || !weights[k]) continue;
    sumW += weights[k];
    sum += weights[k] * s;
  }
  return sumW ? Math.round(sum / sumW) : null;
}

/** Competition ranking (1, 2, 2, 4); null totals get no position. */
export function ranks(totals: (number | null)[]): (number | null)[] {
  return totals.map((t) => (t == null ? null : totals.filter((o) => o != null && o > t).length + 1));
}

// ---- Working out a round -----------------------------------------------------------

export interface ComponentItem {
  label: string;
  score: number | null; // null = shown but not counted (e.g. not graded yet)
  status: string; //       "scored" | "missed" | "voided" | "not_submitted" | "present" | "absent"
}

export interface Component {
  key: ComponentKey;
  label: string;
  weight: number;
  auto: number | null; //  what the site worked out (one decimal)
  score: number | null; // what counts: the tutor's change or auto
  overridden: boolean;
  note: string | null;
  detail: string;
  items: ComponentItem[];
}

export type Overrides = Partial<Record<ComponentKey, { score: number; note: string }>>;

export interface StudentScores {
  auto: Record<ComponentKey, number | null>;
  detail: Record<ComponentKey, string>;
  items: Record<ComponentKey, ComponentItem[]>;
}

export interface CourseFacts {
  scores: Map<string, StudentScores>;
  warnings: string[];
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Every student's automatic scores for a course at a moment, plus warnings for the tutor. */
export async function courseFacts(courseId: string, userIds: string[], kind: RoundKind, asOf: Date): Promise<CourseFacts> {
  const [exams, sessions, grants, classes, records, assignments, submissions, attempts, enrollments] = await Promise.all([
    prisma.exam.findMany({ where: { courseId, status: "PUBLISHED", opensAt: { lte: asOf } }, orderBy: { opensAt: "asc" } }),
    prisma.examSession.findMany({ where: { exam: { courseId }, userId: { in: userIds }, submittedAt: { not: null } } }),
    prisma.examGrant.findMany({ where: { exam: { courseId }, userId: { in: userIds } } }),
    prisma.liveSession.findMany({
      where: { courseId, type: "CLASS", cancelledAt: null, scheduledAt: { lte: asOf }, attendance: { some: {} } },
      orderBy: { scheduledAt: "asc" },
      select: { id: true, title: true, scheduledAt: true }
    }),
    prisma.attendanceRecord.findMany({ where: { session: { courseId }, userId: { in: userIds }, present: true }, select: { sessionId: true, userId: true } }),
    prisma.assignment.findMany({ where: { courseId }, orderBy: [{ order: "asc" }, { createdAt: "asc" }] }),
    prisma.submission.findMany({ where: { assignment: { courseId }, userId: { in: userIds } } }),
    prisma.quizAttempt.findMany({
      where: { quiz: { courseId }, userId: { in: userIds }, late: false, createdAt: { lte: asOf } },
      select: { quizId: true, userId: true, score: true, quiz: { select: { title: true } } }
    }),
    prisma.enrollment.findMany({ where: { courseId, userId: { in: userIds } }, select: { userId: true, createdAt: true } })
  ]);

  const warnings: string[] = [];
  const unreleased = exams.filter((e) => e.closesAt <= asOf && !e.resultsReleasedAt);
  if (unreleased.length) warnings.push(`Results not released for ${unreleased.map((e) => `"${e.title}"`).join(", ")}, so ${unreleased.length === 1 ? "it isn't" : "they aren't"} counted. Release results first, then refresh.`);
  const ungraded = submissions.filter((s) => s.score == null && s.createdAt <= asOf);
  if (ungraded.length) warnings.push(`${plural(ungraded.length, "project")} handed in but not graded yet ${ungraded.length === 1 ? "isn't" : "aren't"} counted. Grade ${ungraded.length === 1 ? "it" : "them"}, then refresh.`);
  if (!classes.length) warnings.push("No class with attendance taken yet, so attendance isn't counted.");

  const released = exams.filter((e) => e.resultsReleasedAt);
  const presentSet = new Set(records.map((r) => `${r.sessionId}:${r.userId}`));
  const joinedAt = new Map(enrollments.map((e) => [e.userId, e.createdAt]));

  const scores = new Map<string, StudentScores>();
  for (const userId of userIds) {
    // Exams
    const examItems: ComponentItem[] = [];
    for (const exam of released) {
      const grant = grants.find((g) => g.examId === exam.id && g.userId === userId);
      const mine = sessions.filter((s) => s.examId === exam.id && s.userId === userId && s.submittedAt! <= asOf);
      const best = bestPaper(mine);
      if (best) {
        const voided = best.review === "VOIDED";
        examItems.push({ label: exam.title, score: voided ? 0 : best.score ?? 0, status: voided ? "voided" : "scored" });
      } else if (closesAtFor(exam, grant) <= asOf) {
        examItems.push({ label: exam.title, score: 0, status: "missed" });
      }
    }

    // Attendance: classes since the student registered (from the start of that day).
    const since = new Date(joinedAt.get(userId) ?? 0);
    since.setUTCHours(0, 0, 0, 0);
    const mineClasses = classes.filter((c) => c.scheduledAt >= since);
    const attItems: ComponentItem[] = mineClasses.map((c) => {
      const here = presentSet.has(`${c.id}:${userId}`);
      return { label: c.title, score: here ? 100 : 0, status: here ? "present" : "absent" };
    });
    const presentCount = attItems.filter((i) => i.status === "present").length;

    // Projects
    const projItems: ComponentItem[] = [];
    for (const a of assignments) {
      const sub = submissions.find((s) => s.assignmentId === a.id && s.userId === userId && s.createdAt <= asOf);
      if (sub && sub.score != null) projItems.push({ label: a.title, score: sub.score, status: "scored" });
      else if (sub) projItems.push({ label: a.title, score: null, status: "not_graded" });
      else if (kind === "FINAL") projItems.push({ label: a.title, score: 0, status: "not_submitted" });
    }

    // Quizzes: best on-time score per quiz.
    const best = new Map<string, { title: string; score: number }>();
    for (const at of attempts) {
      if (at.userId !== userId) continue;
      const prev = best.get(at.quizId);
      if (!prev || at.score > prev.score) best.set(at.quizId, { title: at.quiz.title, score: at.score });
    }
    const quizItems: ComponentItem[] = [...best.values()].map((q) => ({ label: q.title, score: q.score, status: "scored" }));

    const avg = (items: ComponentItem[]) => {
      const a = average(items.filter((i) => i.score != null).map((i) => i.score!));
      return a == null ? null : round1(a);
    };
    const counted = (items: ComponentItem[]) => items.filter((i) => i.score != null).length;

    scores.set(userId, {
      auto: {
        exams: avg(examItems),
        attendance: attItems.length ? round1((presentCount / attItems.length) * 100) : null,
        projects: avg(projItems),
        quizzes: avg(quizItems)
      },
      detail: {
        exams: examItems.length ? `${plural(examItems.length, "exam")}` : "No exam results yet",
        attendance: attItems.length ? `Present at ${presentCount} of ${plural(attItems.length, "class", "classes")}` : "No classes yet",
        projects: counted(projItems) ? `${plural(counted(projItems), "project")} counted` : "No graded projects yet",
        quizzes: quizItems.length ? `${plural(quizItems.length, "quiz", "quizzes")} tried` : "No quizzes tried"
      },
      items: { exams: examItems, attendance: attItems, projects: projItems, quizzes: quizItems }
    });
  }
  return { scores, warnings };
}

export function readOverrides(raw: Prisma.JsonValue | null | undefined): Overrides {
  const out: Overrides = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const k of COMPONENT_KEYS) {
    const v = (raw as Record<string, unknown>)[k] as { score?: unknown; note?: unknown } | undefined;
    if (v && isInt(v.score, 0, 100)) out[k] = { score: v.score as number, note: typeof v.note === "string" ? v.note : "" };
  }
  return out;
}

/** The card's parts from automatic scores and the tutor's changes. */
export function buildComponents(s: StudentScores, weights: Weights, overrides: Overrides): Component[] {
  return COMPONENT_KEYS.map((key) => {
    const o = overrides[key];
    return {
      key,
      label: COMPONENT_LABELS[key],
      weight: weights[key],
      auto: s.auto[key],
      score: o ? o.score : s.auto[key],
      overridden: !!o,
      note: o ? o.note : null,
      detail: s.detail[key],
      items: s.items[key]
    };
  });
}

/** Totals, grades and positions for a set of cards' components. */
export function gradeCards(
  cards: { id: string; components: Component[] }[],
  weights: Weights,
  scale: Band[],
  showPosition: boolean
): Map<string, { total: number | null; grade: string | null; remark: string | null; position: number | null; classSize: number | null }> {
  const totals = cards.map((c) => combine(Object.fromEntries(c.components.map((p) => [p.key, p.score])), weights));
  const pos = ranks(totals);
  const classSize = totals.filter((t) => t != null).length;
  const out = new Map();
  cards.forEach((c, i) => {
    const t = totals[i];
    const band = t == null ? null : gradeFor(t, scale);
    out.set(c.id, {
      total: t,
      grade: band?.grade ?? null,
      remark: band?.remark ?? null,
      position: showPosition && t != null ? pos[i] : null,
      classSize: showPosition && t != null ? classSize : null
    });
  });
  return out;
}

/**
 * Brings a draft round up to date: today's weights, bands and position
 * setting; a card for every student now in the class; fresh scores (keeping
 * the tutor's changes and comments). A student who left the class loses
 * their draft card unless the tutor has written on it.
 */
export async function refreshRound(roundId: string): Promise<{ warnings: string[] }> {
  const round = await prisma.reportRound.findUniqueOrThrow({ where: { id: roundId }, include: { cards: true } });
  if (round.status !== "DRAFT") throw new ReportInputError("This round has been released, so it can't change.");
  const [{ weights }, settings, students] = await Promise.all([courseWeights(round.courseId), reportSettings(), classStudents(round.courseId)]);

  const studentIds = new Set(students.map((s) => s.id));
  const keep = round.cards.filter((c) => studentIds.has(c.userId) || c.comment || Object.keys(readOverrides(c.overrides)).length);
  const drop = round.cards.filter((c) => !keep.includes(c));
  const userIds = [...new Set([...students.map((s) => s.id), ...keep.map((c) => c.userId)])];

  const facts = await courseFacts(round.courseId, userIds, round.kind as RoundKind, round.asOf);
  const existing = new Map(keep.map((c) => [c.userId, c]));
  const built = userIds.map((userId) => ({
    id: userId,
    components: buildComponents(facts.scores.get(userId)!, weights, readOverrides(existing.get(userId)?.overrides))
  }));
  const grades = gradeCards(built, weights, settings.scale, settings.showPosition);
  const now = new Date();

  await prisma.$transaction([
    prisma.reportCard.deleteMany({ where: { id: { in: drop.map((c) => c.id) } } }),
    prisma.reportRound.update({
      where: { id: roundId },
      data: { weights: weights as unknown as Prisma.InputJsonValue, scale: settings.scale as unknown as Prisma.InputJsonValue, showPosition: settings.showPosition }
    }),
    ...built.map((b) => {
      const g = grades.get(b.id)!;
      const data = { components: b.components as unknown as Prisma.InputJsonValue, ...g, computedAt: now };
      return prisma.reportCard.upsert({
        where: { roundId_userId: { roundId, userId: b.id } },
        update: data,
        create: { roundId, userId: b.id, courseId: round.courseId, ...data }
      });
    })
  ]);
  return { warnings: facts.warnings };
}

/** Re-totals a draft round's cards from their stored parts after a tutor changed a score (positions need every card). */
export async function regradeRound(round: ReportRound & { cards: ReportCard[] }): Promise<void> {
  const weights = round.weights as unknown as Weights;
  const scale = round.scale as unknown as Band[];
  const built = round.cards.map((c) => {
    const overrides = readOverrides(c.overrides);
    const components = (c.components as unknown as Component[]).map((p) => {
      const o = overrides[p.key];
      return { ...p, score: o ? o.score : p.auto, overridden: !!o, note: o ? o.note : null };
    });
    return { id: c.id, components };
  });
  const grades = gradeCards(built, weights, scale, round.showPosition);
  await prisma.$transaction(
    built.map((b) => prisma.reportCard.update({ where: { id: b.id }, data: { components: b.components as unknown as Prisma.InputJsonValue, ...grades.get(b.id)! } }))
  );
}

// ---- Numbers ----------------------------------------------------------------------

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** BEMS-RC-2026-000123-K7QX: in order from a sequence, with a random end. */
export async function nextCardNumber(at: Date): Promise<string> {
  const [{ n }] = await prisma.$queryRaw<{ n: bigint }[]>`SELECT nextval('report_card_number_seq') AS n`;
  const code = Array.from({ length: 4 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
  return `BEMS-RC-${at.getUTCFullYear()}-${String(n).padStart(6, "0")}-${code}`;
}

export const NUMBER_PATTERN = /^BEMS-RC-\d{4}-\d{6}-[A-Z0-9]{4}$/;
