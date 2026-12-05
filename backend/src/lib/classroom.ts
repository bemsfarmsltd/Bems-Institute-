// The course classroom (EMS Phase 2): who's a member, the Meet attendance
// suggestions, and the Meet room/sync jobs. Routes are in routes/classroom.ts.

import type { LiveSession } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hasCourseAccess } from "@/lib/api-auth";
import type { SessionPayload } from "@/lib/session";
import { endsAt, JOIN_OPENS_MINUTES } from "@/lib/live-sessions";
import { createMeetSpace, endMeetConference, fetchMeetAttendance, isMeetConfigured, MeetError, type MeetAccess } from "@/lib/google-meet";

export type ClassRole = "student" | "tutor" | "admin";

const rolesOf = (s: SessionPayload) => [s.role, ...(s.roles ?? [])];

/** The caller's place in a course's classroom, or null for non-members. */
export async function classRole(s: SessionPayload, courseId: string): Promise<ClassRole | null> {
  const roles = rolesOf(s);
  if (roles.includes("ADMIN")) return "admin";
  if (roles.includes("INSTRUCTOR")) {
    const link = await prisma.courseInstructor.findUnique({ where: { userId_courseId: { userId: s.id, courseId } }, select: { id: true } });
    return link ? "tutor" : null;
  }
  if (s.role === "STUDENT") {
    const e = await prisma.enrollment.findUnique({ where: { userId_courseId: { userId: s.id, courseId } }, select: { status: true, paymentStatus: true } });
    return hasCourseAccess(e) ? "student" : null;
  }
  return null;
}

/** Course ids where the caller is a member (null = every course, for admins). */
export async function memberCourseIds(s: SessionPayload): Promise<string[] | null> {
  const roles = rolesOf(s);
  if (roles.includes("ADMIN")) return null;
  if (roles.includes("INSTRUCTOR")) {
    return (await prisma.courseInstructor.findMany({ where: { userId: s.id }, select: { courseId: true } })).map((c) => c.courseId);
  }
  if (s.role !== "STUDENT") return [];
  const rows = await prisma.enrollment.findMany({ where: { userId: s.id }, select: { courseId: true, status: true, paymentStatus: true } });
  return rows.filter(hasCourseAccess).map((r) => r.courseId);
}

/** The course's students who can be in class (paid and confirmed, active accounts). */
export async function classStudents(courseId: string) {
  const rows = await prisma.enrollment.findMany({
    where: { courseId, user: { role: "STUDENT", deactivatedAt: null } },
    select: { status: true, paymentStatus: true, user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
    orderBy: { user: { name: "asc" } }
  });
  return rows.filter(hasCourseAccess).map((r) => r.user);
}

/** "Ada Okafor" -> "Ada O." (People tab: no full names or contact details). */
export function shortName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Student";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

// ---- Live classes ---------------------------------------------------------

export function joinOpensAt(s: Pick<LiveSession, "scheduledAt">): Date {
  return new Date(s.scheduledAt.getTime() - JOIN_OPENS_MINUTES * 60_000);
}

/** Inside the join window (15 minutes before the start until the end), not cancelled, with a link. */
export function joinOpen(s: Pick<LiveSession, "scheduledAt" | "durationMinutes" | "cancelledAt" | "meetingUrl">, now: Date): boolean {
  if (s.cancelledAt || !s.meetingUrl) return false;
  return now >= joinOpensAt(s) && now < endsAt(s);
}

// ---- Meet rooms -------------------------------------------------------------

async function noteGoogle(error: string | null) {
  const data = error ? { googleLastError: error.slice(0, 300) } : { googleLastSyncAt: new Date(), googleLastError: null };
  await prisma.siteSettings.upsert({ where: { id: "singleton" }, update: data, create: { id: "singleton", ...data } }).catch(() => null);
}

const errorText = (err: unknown) => (err instanceof MeetError ? err.message : "Google Meet could not be reached. Try again.");

/** Creates (or re-creates) the class's Meet room. A refusal is saved as meetError, never thrown. */
export async function setupMeet(sessionId: string, access?: MeetAccess): Promise<LiveSession> {
  const s = await prisma.liveSession.findUniqueOrThrow({ where: { id: sessionId } });
  const meetAccess: MeetAccess = access ?? (s.meetAccess === "ASK" ? "ASK" : "OPEN");
  try {
    const room = await createMeetSpace(meetAccess);
    await noteGoogle(null);
    return prisma.liveSession.update({
      where: { id: s.id },
      data: { meetProvider: "GOOGLE_MEET", meetSpace: room.space, meetingUrl: room.meetingUrl, meetingCode: room.meetingCode, meetAccess, meetError: null }
    });
  } catch (err) {
    const message = errorText(err);
    console.error(`[google-meet] room for session ${s.id} not created: ${message}`);
    await noteGoogle(message);
    return prisma.liveSession.update({ where: { id: s.id }, data: { meetAccess, meetError: message } });
  }
}

/** Best effort: ends a cancelled class's call in progress. */
export async function closeMeet(s: Pick<LiveSession, "id" | "meetSpace">): Promise<void> {
  if (!s.meetSpace || !isMeetConfigured()) return;
  await endMeetConference(s.meetSpace).catch((err) => console.error(`[google-meet] could not end the call for session ${s.id}: ${errorText(err)}`));
}

// ---- Matching Meet names to students --------------------------------------

function tokens(name: string): string[] {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

/**
 * The student a Meet display name most likely belongs to, or null. A match
 * needs two name words in common, or a one-word name equal to exactly one
 * student's first name. Ties match nobody. A suggestion only: the tutor confirms.
 */
export function matchStudent(displayName: string, students: { id: string; name: string }[]): string | null {
  const p = tokens(displayName);
  if (p.length === 0) return null;
  let best: string | null = null;
  let bestScore = 0;
  let tie = false;
  for (const st of students) {
    const s = tokens(st.name);
    const score = p.filter((t) => s.includes(t)).length;
    if (score > bestScore) {
      best = st.id;
      bestScore = score;
      tie = false;
    } else if (score === bestScore && score > 0) {
      tie = true;
    }
  }
  if (bestScore >= 2 && !tie) return best;
  if (p.length === 1) {
    const firsts = students.filter((st) => tokens(st.name)[0] === p[0]);
    if (firsts.length === 1) return firsts[0].id;
  }
  return null;
}

export type Suggestion = "present" | "absent" | "unknown";

/**
 * Present: joined through the site AND in the Meet call for at least half
 * the class. In the call that long but not through the site, or through the
 * site but not found on the Meet list: unknown. On the list for less than
 * half: absent. Neither: absent. Before any Meet sync, everyone is unknown.
 */
export function suggest(input: { synced: boolean; joinedViaSite: boolean; meetMinutes: number | null; durationMinutes: number }): Suggestion {
  if (!input.synced) return "unknown";
  if (input.meetMinutes === null) return input.joinedViaSite ? "unknown" : "absent";
  if (input.meetMinutes * 2 >= input.durationMinutes) return input.joinedViaSite ? "present" : "unknown";
  return "absent";
}

export async function suggestionRows(s: LiveSession) {
  const [students, joins, participants, records] = await Promise.all([
    classStudents(s.courseId),
    prisma.classJoin.findMany({ where: { sessionId: s.id }, select: { userId: true } }),
    prisma.meetParticipant.findMany({ where: { sessionId: s.id } }),
    prisma.attendanceRecord.findMany({ where: { sessionId: s.id }, select: { userId: true, present: true } })
  ]);
  const joined = new Set(joins.map((j) => j.userId));
  const current = new Map(records.map((r) => [r.userId, r.present]));
  const synced = Boolean(s.meetSpace && s.attendanceSyncedAt);
  return students.map((st) => {
    const mine = participants.filter((p) => p.matchedUserId === st.id);
    const meetMinutes = mine.length ? mine.reduce((sum, p) => sum + p.minutes, 0) : null;
    return {
      student: { id: st.id, name: st.name },
      joinedViaSite: joined.has(st.id),
      meetMinutes,
      matchedName: mine.length ? [...new Set(mine.map((p) => p.displayName))].join(", ") : null,
      suggestion: suggest({ synced, joinedViaSite: joined.has(st.id), meetMinutes, durationMinutes: s.durationMinutes }),
      current: current.has(st.id) ? current.get(st.id)! : null
    };
  });
}

// ---- Sync -------------------------------------------------------------------

/** Pulls the Meet attendance list and recording for one class. Throws MeetError on refusal. */
export async function syncMeet(sessionId: string): Promise<LiveSession> {
  const s = await prisma.liveSession.findUniqueOrThrow({ where: { id: sessionId } });
  if (!s.meetSpace) throw new MeetError("This class has no Google Meet room to sync.");
  let result;
  try {
    result = await fetchMeetAttendance(s.meetSpace);
  } catch (err) {
    await noteGoogle(errorText(err));
    throw err instanceof MeetError ? err : new MeetError(errorText(err));
  }
  const students = await classStudents(s.courseId);
  for (const a of result.attendees) {
    const data = {
      displayName: a.displayName,
      googleUser: a.googleUser,
      firstJoinAt: a.firstJoinAt,
      lastLeaveAt: a.lastLeaveAt,
      minutes: a.minutes,
      matchedUserId: matchStudent(a.displayName, students)
    };
    await prisma.meetParticipant.upsert({
      where: { sessionId_participant: { sessionId: s.id, participant: a.participant } },
      update: data,
      create: { sessionId: s.id, participant: a.participant, ...data }
    });
  }
  await noteGoogle(null);
  return prisma.liveSession.update({
    where: { id: s.id },
    data: { attendanceSyncedAt: new Date(), ...(result.recordingUrl ? { recordingFoundUrl: result.recordingUrl } : {}) }
  });
}

const HOUR = 60 * 60 * 1000;

/**
 * The scheduled sync (called with the 15-minute reminders job): classes
 * with a Meet room that ended in the last 36 hours, at most once an hour
 * each, until 6 hours after the end (Meet lists and recordings can lag).
 */
export async function runMeetSync(now = new Date()): Promise<{ configured: boolean; synced: number; failed: number }> {
  if (!isMeetConfigured()) return { configured: false, synced: 0, failed: 0 };
  const candidates = await prisma.liveSession.findMany({
    where: { meetSpace: { not: null }, cancelledAt: null, scheduledAt: { gte: new Date(now.getTime() - 48 * HOUR), lte: now } },
    orderBy: { scheduledAt: "asc" }
  });
  const due = candidates.filter((s) => {
    const end = endsAt(s).getTime();
    if (end > now.getTime() || end < now.getTime() - 36 * HOUR) return false;
    const last = s.attendanceSyncedAt?.getTime() ?? 0;
    if (last > end + 6 * HOUR) return false;
    return last < now.getTime() - HOUR;
  });
  let synced = 0;
  let failed = 0;
  for (const s of due.slice(0, 10)) {
    try {
      await syncMeet(s.id);
      synced++;
    } catch (err) {
      failed++;
      console.error(`[google-meet] sync for session ${s.id} failed: ${errorText(err)}`);
    }
  }
  return { configured: true, synced, failed };
}
