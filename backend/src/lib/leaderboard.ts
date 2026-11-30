import { prisma } from "@/lib/prisma";
import { BADGES } from "@/lib/badges";

// Points (XP), levels and the leaderboard: the one place points are worked
// out. Everything comes from real activity already recorded elsewhere:
//   15 per lesson finished
//   the best score on each quiz (0–100; retakes don't add up)
//   100 per certificate
//   25 per badge earned
// Levels go up every 250 points (all-time). "This month" counts only what
// happened in the current Lagos calendar month, so newer students can rank.

export const POINT_RULES = [
  { key: "lesson", label: "Each lesson you finish", points: 15 as number | null },
  { key: "quiz", label: "Your best score on each quiz (out of 100)", points: null as number | null },
  { key: "certificate", label: "Each certificate", points: 100 as number | null },
  { key: "badge", label: "Each badge", points: 25 as number | null }
];
export const POINTS_PER_LEVEL = 250;
const LESSON_POINTS = 15;
const CERT_POINTS = 100;
const BADGE_POINTS = 25;

// Level titles indexed by level number (1-based). The last entry repeats.
const LEVEL_TITLES = ["Lab Apprentice", "Lab Technician", "Lab Associate", "Senior Lab Apprentice", "Lab Specialist", "Lab Master"];

export function levelFor(xp: number) {
  const level = Math.floor(xp / POINTS_PER_LEVEL) + 1;
  return {
    level,
    levelTitle: LEVEL_TITLES[Math.min(level, LEVEL_TITLES.length) - 1],
    xpIntoLevel: xp % POINTS_PER_LEVEL,
    xpForNextLevel: POINTS_PER_LEVEL
  };
}

/** The first moment of the current Lagos calendar month. */
export function lagosMonthStart(now: Date): Date {
  const [y, m] = now.toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" }).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1, -1)); // 00:00 Lagos (UTC+1)
}

/** "Ada Okafor" → "Ada O." (others on the leaderboard never see a full name). */
export function publicName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return parts[0] || "Student";
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

const BADGE_INFO = new Map(BADGES.map((b) => [b.id, { id: b.id, title: b.title, icon: b.icon }]));

interface Activity {
  lessons: { completedAt: Date | null }[];
  quizzes: { quizId: string; score: number; createdAt: Date }[];
  certificates: { issuedAt: Date }[];
  badges: { badgeId: string; earnedAt: Date }[];
}

/** Points from activity, optionally only what happened on or after `since`. */
export function pointsFrom(a: Activity, since?: Date): number {
  const inRange = (d: Date | null) => !since || (d !== null && d >= since);
  const best = new Map<string, number>();
  for (const q of a.quizzes) if (inRange(q.createdAt)) best.set(q.quizId, Math.max(best.get(q.quizId) ?? 0, q.score));
  return (
    a.lessons.filter((l) => inRange(l.completedAt)).length * LESSON_POINTS +
    [...best.values()].reduce((s, v) => s + v, 0) +
    a.certificates.filter((c) => inRange(c.issuedAt)).length * CERT_POINTS +
    a.badges.filter((b) => inRange(b.earnedAt)).length * BADGE_POINTS
  );
}

export interface LeaderboardRow {
  rank: number;
  userId: string;
  name: string;
  track: string;
  /** Points for the chosen period. */
  xpPoints: number;
  /** All-time points (levels always use these). */
  totalXp: number;
  level: number;
  levelTitle: string;
  streakDays: number;
  badges: string[];
  badgeDetails: { id: string; title: string; icon: string }[];
  badgesCount: number;
  isMe: boolean;
}

export type Period = "all" | "month";

const studentSelect = {
  id: true,
  name: true,
  progress: { where: { isCompleted: true }, select: { completedAt: true } },
  quizAttempts: { select: { quizId: true, score: true, createdAt: true } },
  certificates: { select: { issuedAt: true } },
  badges: { select: { badgeId: true, earnedAt: true } },
  learningProfile: { select: { learningStreak: true, leaderboardOptOut: true } },
  enrollments: { orderBy: { createdAt: "asc" as const }, take: 1, select: { course: { select: { title: true } } } }
};

function loadStudents() {
  return prisma.user.findMany({ where: { role: "STUDENT", deactivatedAt: null }, select: studentSelect });
}

type Student = Awaited<ReturnType<typeof loadStudents>>[number];

const activityOf = (s: Student): Activity => ({ lessons: s.progress, quizzes: s.quizAttempts, certificates: s.certificates, badges: s.badges });

function toRow(s: Student, callerId: string, since: Date | undefined): LeaderboardRow {
  const activity = activityOf(s);
  const totalXp = pointsFrom(activity);
  const lvl = levelFor(totalXp);
  const details = s.badges.map((b) => BADGE_INFO.get(b.badgeId)).filter((b): b is { id: string; title: string; icon: string } => Boolean(b));
  const isMe = s.id === callerId;
  return {
    rank: 0,
    userId: s.id,
    name: isMe ? s.name : publicName(s.name),
    track: s.enrollments[0]?.course.title ?? "Not enrolled yet",
    xpPoints: since ? pointsFrom(activity, since) : totalXp,
    totalXp,
    level: lvl.level,
    levelTitle: lvl.levelTitle,
    streakDays: s.learningProfile?.learningStreak ?? 0,
    badges: details.map((b) => b.id),
    badgeDetails: details,
    badgesCount: details.length,
    isMe
  };
}

function rank(students: Student[], callerId: string, since: Date | undefined): LeaderboardRow[] {
  const rows = students
    .filter((s) => !s.learningProfile?.leaderboardOptOut)
    .map((s) => toRow(s, callerId, since))
    .filter((r) => r.xpPoints > 0)
    .sort((a, b) => b.xpPoints - a.xpPoints || b.totalXp - a.totalXp);
  rows.forEach((row, i) => {
    row.rank = i > 0 && rows[i - 1].xpPoints === row.xpPoints ? rows[i - 1].rank : i + 1;
  });
  return rows;
}

/**
 * Ranked students with points for the period. Students who opted out are
 * left out, and so is anyone with no points yet. Ties share a rank.
 */
export async function computeLeaderboard(callerId: string, period: Period = "all", now: Date = new Date()): Promise<LeaderboardRow[]> {
  return rank(await loadStudents(), callerId, period === "month" ? lagosMonthStart(now) : undefined);
}

/** The caller's own points, level and ranks (dashboard card and navbar chip). Null for non-students. */
export async function myPoints(userId: string, now: Date = new Date()) {
  const students = await loadStudents();
  const me = students.find((s) => s.id === userId);
  if (!me) return null;
  const activity = activityOf(me);
  const totalXp = pointsFrom(activity);
  const monthStart = lagosMonthStart(now);
  const hidden = Boolean(me.learningProfile?.leaderboardOptOut);
  const rankIn = (since: Date | undefined) => {
    if (hidden) return null;
    const rows = rank(students, userId, since);
    const mine = rows.find((r) => r.isMe);
    return mine ? { rank: mine.rank, of: rows.length } : null;
  };
  return {
    totalXp,
    monthXp: pointsFrom(activity, monthStart),
    ...levelFor(totalXp),
    streakDays: me.learningProfile?.learningStreak ?? 0,
    hiddenFromLeaderboard: hidden,
    rank: { allTime: rankIn(undefined), thisMonth: rankIn(monthStart) },
    rules: POINT_RULES,
    pointsPerLevel: POINTS_PER_LEVEL
  };
}
