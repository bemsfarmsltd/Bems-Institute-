import { Router } from "express";
import { prisma } from "@/lib/prisma";
import { getSessionUser, isStaff, isAdmin, isLearner, hasCourseAccess } from "@/lib/api-auth";
import { checkAndNotifyMissedClasses, notifyWelcomeSessionNoShow } from "@/lib/attendance";
import { createNotification } from "@/lib/notifications";
import { sendPush } from "@/lib/push";
import { parseSessionFields, SessionInputError } from "@/lib/live-sessions";

const router = Router();

router.get("/sessions", async (req, res) => {
  const session = await getSessionUser(req);
  if (!isStaff(session)) {
    return res.status(403).json({ error: "Staff access required." });
  }

  const courseId = typeof req.query.courseId === "string" ? req.query.courseId : undefined;
  const sessions = await prisma.liveSession.findMany({
    where: courseId ? { courseId } : {},
    include: { _count: { select: { attendance: true } } },
    orderBy: { scheduledAt: "desc" }
  });

  return res.json({
    sessions: sessions.map((s) => ({
      id: s.id,
      courseId: s.courseId,
      title: s.title,
      scheduledAt: s.scheduledAt,
      meetingUrl: s.meetingUrl,
      recordingUrl: s.recordingUrl,
      type: s.type,
      description: s.description,
      durationMinutes: s.durationMinutes,
      location: s.location,
      visibility: s.visibility,
      cancelledAt: s.cancelledAt,
      cancelReason: s.cancelReason,
      markedCount: s._count.attendance
    }))
  });
});

/** Tells the course's confirmed students about a change (in-app + push). */
async function tellStudents(courseId: string, title: string, message: string, sessionId: string) {
  const enrollments = await prisma.enrollment.findMany({
    where: { courseId, user: { role: "STUDENT", deactivatedAt: null } },
    select: { userId: true, status: true, paymentStatus: true }
  });
  for (const e of enrollments.filter(hasCourseAccess)) {
    await createNotification({ userId: e.userId, title, message, category: "CLASS", linkUrl: `/live/${sessionId}` });
    await sendPush(e.userId, { title, body: message, url: `/live/${sessionId}` }).catch(() => 0);
  }
}

function lagosWhen(d: Date): string {
  return d.toLocaleString("en-GB", { timeZone: "Africa/Lagos", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

// Edit a session: any of title, scheduledAt, meetingUrl, recordingUrl,
// description, durationMinutes, location, visibility. PRD §7's recordings
// are attached here after the session (no Zoom API fetches them). Moving a
// session tells the students.
router.patch("/sessions/:id", async (req, res) => {
  const session = await getSessionUser(req);
  if (!isStaff(session)) {
    return res.status(403).json({ error: "Staff access required." });
  }
  let fields;
  try {
    fields = parseSessionFields(req.body ?? {});
  } catch (err) {
    if (err instanceof SessionInputError) return res.status(400).json({ error: err.message });
    throw err;
  }
  delete fields.type;
  if (Object.keys(fields).length === 0) return res.status(400).json({ error: "Nothing to change." });

  const existing = await prisma.liveSession.findUnique({ where: { id: req.params.id }, include: { course: { select: { title: true } } } });
  if (!existing) {
    return res.status(404).json({ error: "Session not found." });
  }
  const updated = await prisma.liveSession.update({ where: { id: existing.id }, data: fields });
  const moved = fields.scheduledAt && fields.scheduledAt.getTime() !== existing.scheduledAt.getTime();
  if (moved && !existing.cancelledAt && updated.scheduledAt > new Date()) {
    await tellStudents(existing.courseId, `Live session moved: ${updated.title}`, `${existing.course.title}: now ${lagosWhen(updated.scheduledAt)} (Lagos time).`, existing.id);
  }
  return res.json({ session: updated });
});

// Cancel a session (kept on the schedule as "Cancelled"); students are told.
router.post("/sessions/:id/cancel", async (req, res) => {
  const session = await getSessionUser(req);
  if (!isStaff(session)) {
    return res.status(403).json({ error: "Staff access required." });
  }
  const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 300) : "";
  const existing = await prisma.liveSession.findUnique({ where: { id: req.params.id }, include: { course: { select: { title: true } } } });
  if (!existing) return res.status(404).json({ error: "Session not found." });
  const claimed = await prisma.liveSession.updateMany({ where: { id: existing.id, cancelledAt: null }, data: { cancelledAt: new Date(), cancelReason: reason || null } });
  if (claimed.count === 0) return res.status(409).json({ error: "This session is already cancelled." });
  if (existing.scheduledAt > new Date()) {
    await tellStudents(existing.courseId, `Live session cancelled: ${existing.title}`, `${existing.course.title}, ${lagosWhen(existing.scheduledAt)}.${reason ? ` ${reason}` : ""}`, existing.id);
  }
  return res.json({ session: await prisma.liveSession.findUnique({ where: { id: existing.id } }) });
});

router.post("/sessions", async (req, res) => {
  const session = await getSessionUser(req);
  if (!isStaff(session)) {
    return res.status(403).json({ error: "Staff access required." });
  }

  const body = req.body ?? {};
  const courseId = typeof body.courseId === "string" ? body.courseId : "";
  if (!courseId) return res.status(400).json({ error: "courseId, title, and a valid scheduledAt are required." });
  let fields;
  try {
    fields = parseSessionFields(body, ["title", "scheduledAt"]);
  } catch (err) {
    if (err instanceof SessionInputError) return res.status(400).json({ error: err.message === "title is required." || err.message === "scheduledAt is required." ? "courseId, title, and a valid scheduledAt are required." : err.message });
    throw err;
  }
  const course = await prisma.course.findUnique({ where: { id: courseId }, select: { id: true } });
  if (!course) return res.status(404).json({ error: "Course not found." });

  const created = await prisma.liveSession.create({
    data: { ...fields, courseId, title: fields.title!, scheduledAt: fields.scheduledAt!, type: fields.type ?? "CLASS" }
  });
  return res.json({ session: created });
});

// Upcoming/live sessions this caller can see — students only see sessions
// for courses they're enrolled in; staff see everything, since courses
// aren't assigned to individual instructors in this app.
router.get("/live", async (req, res) => {
  const session = await getSessionUser(req);
  if (!session) {
    return res.status(401).json({ error: "Not authenticated." });
  }

  // Office-only accounts (finance, admissions, management) don't attend classes.
  if (!isStaff(session) && !isLearner(session)) {
    return res.status(403).json({ error: "Class links are for students and tutors." });
  }

  let courseIds: string[] | undefined;
  if (!isStaff(session)) {
    // Only courses the student can open (paid AND confirmed): an unpaid
    // registration must not get the class meeting links.
    const enrollments = await prisma.enrollment.findMany({
      where: { userId: session.id },
      select: { courseId: true, status: true, paymentStatus: true }
    });
    courseIds = enrollments.filter(hasCourseAccess).map((e) => e.courseId);
    if (courseIds.length === 0) {
      return res.json({ sessions: [] });
    }
  }

  // Live/upcoming sessions (recent past + future), OR any older session
  // that has a recording attached — PRD §7's "mandatory recordings
  // uploaded for revision" is useless if past sessions just disappear the
  // moment they're no longer live.
  const windowStart = new Date(Date.now() - 2 * 60 * 60 * 1000);
  const sessions = await prisma.liveSession.findMany({
    where: {
      OR: [{ scheduledAt: { gte: windowStart }, cancelledAt: null }, { recordingUrl: { not: null } }],
      ...(courseIds ? { courseId: { in: courseIds } } : {})
    },
    include: { course: { select: { title: true, tutor: true, tutorRole: true } } },
    orderBy: { scheduledAt: "desc" }
  });

  const now = Date.now();
  const LIVE_WINDOW_MS = 90 * 60 * 1000;

  return res.json({
    sessions: sessions.map((s) => {
      const scheduledMs = s.scheduledAt.getTime();
      const isLiveNow = Math.abs(now - scheduledMs) <= LIVE_WINDOW_MS;
      // A session outside the live window is only "UPCOMING" if it's
      // actually in the future — one that's already passed (the ones kept
      // around specifically because they have a recording) is "PAST".
      const status = isLiveNow ? "LIVE_NOW" : scheduledMs > now ? "UPCOMING" : "PAST";
      return {
        id: s.id,
        courseId: s.courseId,
        courseTitle: s.course.title,
        instructor: s.course.tutor,
        instructorRole: s.course.tutorRole,
        title: s.title,
        scheduledAt: s.scheduledAt,
        meetingUrl: s.meetingUrl,
        recordingUrl: s.recordingUrl,
        status
      };
    })
  });
});

// The enrolled roster for this session's course, each with their existing
// attendance record for THIS session if one has already been marked.
router.get("/sessions/:id/roster", async (req, res) => {
  const session = await getSessionUser(req);
  if (!isStaff(session)) {
    return res.status(403).json({ error: "Staff access required." });
  }

  const liveSession = await prisma.liveSession.findUnique({ where: { id: req.params.id } });
  if (!liveSession) {
    return res.status(404).json({ error: "Session not found." });
  }

  const [enrollments, records] = await Promise.all([
    prisma.enrollment.findMany({
      // Students who can be in class: an abandoned checkout or an unconfirmed
      // registration also has an enrollment row, but isn't in the class.
      where: {
        courseId: liveSession.courseId,
        paymentStatus: { in: ["PARTIAL", "PAID_FULL"] },
        status: { notIn: ["PENDING", "WITHDRAWN"] }
      },
      include: { user: { select: { id: true, name: true, email: true } } }
    }),
    prisma.attendanceRecord.findMany({ where: { sessionId: liveSession.id } })
  ]);

  const recordByUser = new Map(records.map((r) => [r.userId, r.present]));

  return res.json({
    session: { id: liveSession.id, title: liveSession.title, scheduledAt: liveSession.scheduledAt },
    roster: enrollments.map((e) => ({
      userId: e.user.id,
      name: e.user.name,
      // Contact details are admin-only (docs/admin-audit.md B9).
      email: isAdmin(session) ? e.user.email : "",
      present: recordByUser.has(e.user.id) ? recordByUser.get(e.user.id) : null
    }))
  });
});

// Bulk-mark attendance for a session, then check each newly-absent student
// against the "missed 2 in a row" rule.
router.post("/sessions/:id/mark", async (req, res) => {
  const session = await getSessionUser(req);
  if (!isStaff(session)) {
    return res.status(403).json({ error: "Staff access required." });
  }

  const liveSession = await prisma.liveSession.findUnique({ where: { id: req.params.id } });
  if (!liveSession) {
    return res.status(404).json({ error: "Session not found." });
  }

  const records = Array.isArray(req.body?.records) ? req.body.records : [];
  const typeValid = records.filter(
    (r: unknown): r is { userId: string; present: boolean } =>
      !!r && typeof r === "object" && typeof (r as { userId?: unknown }).userId === "string" && typeof (r as { present?: unknown }).present === "boolean"
  );

  if (typeValid.length === 0) {
    return res.status(400).json({ error: "records must be a non-empty array of { userId, present }." });
  }

  // Only mark students actually enrolled in this session's course — without
  // this, any valid user id in the system could get an attendance record
  // (present or absent) for a course they never enrolled in.
  const enrolledIds = new Set(
    (await prisma.enrollment.findMany({ where: { courseId: liveSession.courseId }, select: { userId: true } })).map(
      (e) => e.userId
    )
  );
  const valid = typeValid.filter((r: { userId: string; present: boolean }) => enrolledIds.has(r.userId));
  const skipped = typeValid.length - valid.length;

  for (const r of valid) {
    await prisma.attendanceRecord.upsert({
      where: { sessionId_userId: { sessionId: liveSession.id, userId: r.userId } },
      update: { present: r.present, markedAt: new Date() },
      create: { sessionId: liveSession.id, userId: r.userId, present: r.present }
    });
  }

  // Not awaited — both checks wait ~2s per student to confirm real WhatsApp
  // delivery, which would make marking attendance for a class with several
  // no-shows take tens of seconds if awaited in this loop. Already
  // fire-and-forget (errors swallowed below); finishes in the background
  // after the response is sent.
  for (const r of valid.filter((v: { userId: string; present: boolean }) => !v.present)) {
    if (liveSession.type === "WELCOME") {
      // A welcome session only happens once per cohort — unlike a regular
      // class, a single miss is already the full no-show, so this notifies
      // immediately rather than waiting for a "missed 2 in a row" pattern.
      notifyWelcomeSessionNoShow(r.userId, liveSession.title).catch(() => null);
    } else {
      checkAndNotifyMissedClasses(r.userId, liveSession.courseId).catch(() => null);
    }
  }

  return res.json({ ok: true, marked: valid.length, skippedNotEnrolled: skipped });
});

// A student's own attendance history for a course, for their dashboard.
router.get("/mine", async (req, res) => {
  const session = await getSessionUser(req);
  if (!session) {
    return res.status(401).json({ error: "Not authenticated." });
  }

  const courseId = typeof req.query.courseId === "string" ? req.query.courseId : undefined;
  const records = await prisma.attendanceRecord.findMany({
    where: { userId: session.id, ...(courseId ? { session: { courseId } } : {}) },
    include: { session: { select: { title: true, scheduledAt: true, courseId: true } } },
    orderBy: { session: { scheduledAt: "desc" } }
  });

  return res.json({
    records: records.map((r) => ({
      sessionTitle: r.session.title,
      scheduledAt: r.session.scheduledAt,
      courseId: r.session.courseId,
      present: r.present
    }))
  });
});

export default router;
