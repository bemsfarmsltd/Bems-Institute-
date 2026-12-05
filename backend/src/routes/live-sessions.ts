import { Router } from "express";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasCourseAccess, isStaff as isTeachingStaff } from "@/lib/api-auth";
import type { SessionPayload } from "@/lib/session";
import { frontendUrl } from "@/lib/email";
import { endsAt, sessionIcs, sessionStatus } from "@/lib/live-sessions";

// The public live-session schedule (TASKS.md "Live sessions API"). Anyone
// can browse PUBLIC sessions; the course's confirmed students and teaching
// staff also see STUDENTS-only sessions, the join link and recordings.
const router = Router();
const DAY = 24 * 60 * 60 * 1000;

const include = { course: { select: { id: true, title: true, slug: true, tutor: true } } } as const;
type Row = Prisma.LiveSessionGetPayload<{ include: typeof include }>;

/** The courses this caller has full access to ("all" for teaching staff). */
async function accessibleCourses(user: SessionPayload | null): Promise<Set<string> | "all"> {
  if (!user) return new Set();
  if (isTeachingStaff(user)) return "all";
  const enrollments = await prisma.enrollment.findMany({ where: { userId: user.id }, select: { courseId: true, status: true, paymentStatus: true } });
  return new Set(enrollments.filter(hasCourseAccess).map((e) => e.courseId));
}

function view(s: Row, access: Set<string> | "all", now: Date) {
  const member = access === "all" || access.has(s.courseId);
  const status = sessionStatus(s, now);
  const open = status !== "PAST" && status !== "CANCELLED";
  return {
    id: s.id,
    course: { id: s.course.id, title: s.course.title, slug: s.course.slug, tutor: s.course.tutor },
    title: s.title,
    description: s.description,
    type: s.type === "WELCOME" ? "ORIENTATION" : "CLASS",
    scheduledAt: s.scheduledAt.toISOString(),
    endsAt: endsAt(s).toISOString(),
    durationMinutes: s.durationMinutes,
    location: s.location,
    visibility: s.visibility,
    status,
    cancelReason: s.cancelledAt ? s.cancelReason : null,
    // You're a confirmed student of this course (or teaching staff).
    hasAccess: member,
    // Students join from the course classroom (POST /api/classroom/sessions/:id/join
    // records the join and checks the window), so only teaching staff get
    // the raw link here.
    joinUrl: access === "all" && open ? s.meetingUrl : null,
    classroomUrl: member ? `/classroom/${s.course.slug}` : null,
    recordingUrl: member ? s.recordingUrl : null,
    hasRecording: Boolean(s.recordingUrl)
  };
}

function visibleWhere(access: Set<string> | "all"): Prisma.LiveSessionWhereInput {
  if (access === "all") return {};
  return { OR: [{ visibility: "PUBLIC" }, { courseId: { in: [...access] } }] };
}

// ?range=upcoming (default: not yet ended, next 90 days) | past (ended, last 90 days); ?courseId= to filter.
router.get("/", async (req, res) => {
  const user = await getSessionUser(req).catch(() => null);
  const access = await accessibleCourses(user);
  const now = new Date();
  const past = req.query.range === "past";
  const courseId = typeof req.query.courseId === "string" && req.query.courseId ? req.query.courseId : undefined;
  // Ended = start + duration; sessions are at most 8 hours, so filter on the
  // start with that margin and finish the check below.
  const rows = await prisma.liveSession.findMany({
    where: {
      AND: [
        visibleWhere(access),
        courseId ? { courseId } : {},
        { course: { isPublished: true } },
        past
          ? { scheduledAt: { gte: new Date(now.getTime() - 90 * DAY), lte: now } }
          : { scheduledAt: { gte: new Date(now.getTime() - 8 * 60 * 60 * 1000), lte: new Date(now.getTime() + 90 * DAY) } }
      ]
    },
    include,
    orderBy: { scheduledAt: past ? "desc" : "asc" },
    take: 200
  });
  const sessions = rows
    .map((s) => view(s, access, now))
    .filter((s) => (past ? s.status === "PAST" : s.status !== "PAST"));
  return res.json({ sessions, signedIn: Boolean(user) });
});

router.get("/:id", async (req, res) => {
  const user = await getSessionUser(req).catch(() => null);
  const access = await accessibleCourses(user);
  const s = await prisma.liveSession.findFirst({ where: { AND: [{ id: req.params.id }, visibleWhere(access), { course: { isPublished: true } }] }, include });
  if (!s) return res.status(404).json({ error: "Session not found." });
  return res.json({ session: view(s, access, new Date()) });
});

// "Add to calendar": a .ics file. Same visibility as the page; never includes the join link.
router.get("/:id/calendar.ics", async (req, res) => {
  const user = await getSessionUser(req).catch(() => null);
  const access = await accessibleCourses(user);
  const s = await prisma.liveSession.findFirst({ where: { AND: [{ id: req.params.id }, visibleWhere(access), { course: { isPublished: true } }] }, include });
  if (!s) return res.status(404).json({ error: "Session not found." });
  res.setHeader("Content-Type", "text/calendar; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="bems-live-session-${s.id}.ics"`);
  return res.send(sessionIcs(s, s.course.title, frontendUrl(`/live/${s.id}`)));
});

export default router;
