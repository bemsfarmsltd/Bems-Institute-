import { Router, type Request, type Response } from "express";
import type { LiveSession, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/api-auth";
import type { SessionPayload } from "@/lib/session";
import { can } from "@/lib/permissions";
import { createNotification } from "@/lib/notifications";
import { sendEmail, frontendUrl } from "@/lib/email";
import { sendPush } from "@/lib/push";
import { endsAt } from "@/lib/live-sessions";
import { writeAttendance } from "@/lib/attendance";
import { createMeetSpace, isMeetConfigured, meetOrganizer, MeetError } from "@/lib/google-meet";
import {
  classRole,
  classStudents,
  joinOpen,
  joinOpensAt,
  memberCourseIds,
  setupMeet,
  shortName,
  suggestionRows,
  syncMeet,
  type ClassRole
} from "@/lib/classroom";

// The course classroom (EMS Phase 2, TASKS.md "Classroom API"): stream,
// comments, materials, people and live classes. Members only: the course's
// confirmed students, its assigned tutors (CourseInstructor) and admins.
// Class links are only handed out through POST /sessions/:id/join, inside
// the join window, so a student's page never carries the raw link.
const router = Router();

const POSTS_PER_PAGE = 20;
const MAX_POST = 5000;
const MAX_COMMENT = 1000;
const COMMENTS_PER_MINUTE = 10;

class InputError extends Error {}

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);
const isModerator = (role: ClassRole) => role === "tutor" || role === "admin";

function text(v: unknown, field: string, max: number, required: boolean): string | null {
  if (v === undefined || v === null || v === "") {
    if (required) throw new InputError(`${field} is required.`);
    return null;
  }
  if (typeof v !== "string") throw new InputError(`${field} must be text.`);
  const t = v.trim();
  if (!t) {
    if (required) throw new InputError(`${field} is required.`);
    return null;
  }
  if (t.length > max) throw new InputError(`${field} must be ${max} characters or fewer.`);
  return t;
}

function httpsLink(v: unknown, field: string, required = false): string | null {
  const s = text(v, field, 500, required);
  if (s === null) return null;
  try {
    if (new URL(s).protocol !== "https:") throw new Error();
  } catch {
    throw new InputError(`${field} must be a full https:// link.`);
  }
  return s;
}

function badInput(res: Response, err: unknown) {
  if (err instanceof InputError) return res.status(400).json({ error: err.message });
  throw err;
}

async function signedIn(req: Request, res: Response): Promise<SessionPayload | null> {
  const s = await getSessionUser(req);
  if (!s) {
    res.status(401).json({ error: "Not authenticated." });
    return null;
  }
  return s;
}

const NOT_MEMBER = "This classroom is for the course's confirmed students and tutors.";

/** The course by slug and the caller's role in it; answers 404/403 itself. */
async function classContext(req: Request, res: Response) {
  const s = await signedIn(req, res);
  if (!s) return null;
  const course = await prisma.course.findUnique({ where: { slug: req.params.slug }, select: { id: true, slug: true, title: true, tagline: true, color: true, badge: true, tutor: true, tutorPhotoUrl: true, isPublished: true } });
  if (!course) {
    res.status(404).json({ error: "Class not found." });
    return null;
  }
  const role = await classRole(s, course.id);
  if (!role || (!course.isPublished && role === "student")) {
    res.status(403).json({ error: NOT_MEMBER });
    return null;
  }
  return { s, course, role };
}

/** The caller's role in a course found through one of its rows. */
async function roleIn(req: Request, res: Response, courseId: string | undefined) {
  const s = await signedIn(req, res);
  if (!s) return null;
  if (!courseId) {
    res.status(404).json({ error: "Not found." });
    return null;
  }
  const role = await classRole(s, courseId);
  if (!role) {
    res.status(403).json({ error: NOT_MEMBER });
    return null;
  }
  return { s, role };
}

async function courseTutors(courseId: string, fallback: { tutor: string; tutorPhotoUrl: string | null }) {
  const rows = await prisma.courseInstructor.findMany({ where: { courseId }, include: { user: { select: { id: true, name: true, avatarUrl: true, deactivatedAt: true } } }, orderBy: { createdAt: "asc" } });
  const tutors = rows.filter((r) => !r.user.deactivatedAt).map((r) => ({ id: r.user.id, name: r.user.name, photoUrl: r.user.avatarUrl }));
  return tutors.length ? tutors : [{ id: null, name: fallback.tutor, photoUrl: fallback.tutorPhotoUrl }];
}

// ---- Views --------------------------------------------------------------------

type PostRow = Prisma.ClassPostGetPayload<{ include: typeof postInclude }>;
const authorSelect = { select: { id: true, name: true, role: true, avatarUrl: true } } as const;
const postInclude = {
  author: authorSelect,
  _count: { select: { comments: { where: { deletedAt: null } } } },
  comments: { where: { deletedAt: null }, orderBy: { createdAt: "desc" }, take: 2, include: { author: authorSelect } }
} satisfies Prisma.ClassPostInclude;

type Author = { id: string; name: string; role: string; avatarUrl: string | null };
const authorRole = (a: Author) => (a.role === "ADMIN" ? "admin" : a.role === "INSTRUCTOR" ? "tutor" : "student");

/** Students are shown to classmates by short name; tutors see full names. */
function authorView(a: Author, viewer: ClassRole) {
  const role = authorRole(a);
  return { id: a.id, name: role === "student" && viewer === "student" ? shortName(a.name) : a.name, role, avatarUrl: a.avatarUrl };
}

function commentView(c: { id: string; body: string; createdAt: Date; author: Author }, viewer: { s: SessionPayload; role: ClassRole }) {
  return { id: c.id, author: authorView(c.author, viewer.role), body: c.body, createdAt: c.createdAt.toISOString(), canDelete: c.author.id === viewer.s.id || isModerator(viewer.role) };
}

function postView(p: PostRow, viewer: { s: SessionPayload; role: ClassRole }) {
  return {
    id: p.id,
    author: authorView(p.author, viewer.role),
    body: p.body,
    linkUrl: p.linkUrl,
    pinned: p.pinned,
    createdAt: p.createdAt.toISOString(),
    editedAt: iso(p.editedAt),
    commentCount: p._count.comments,
    latestComments: [...p.comments].reverse().map((c) => commentView(c, viewer)),
    canEdit: isModerator(viewer.role)
  };
}

function sessionView(s: LiveSession, role: ClassRole, now: Date, myAttendance?: boolean | null) {
  const tutor = isModerator(role);
  const ended = now >= endsAt(s);
  return {
    id: s.id,
    title: s.title,
    description: s.description,
    type: s.type === "WELCOME" ? "ORIENTATION" : "CLASS",
    scheduledAt: s.scheduledAt.toISOString(),
    endsAt: endsAt(s).toISOString(),
    durationMinutes: s.durationMinutes,
    location: s.location,
    meetProvider: s.meetProvider,
    // Tutors can open their class any time before it ends; students in the join window.
    canJoin: tutor ? Boolean(!s.cancelledAt && s.meetingUrl && !ended) : joinOpen(s, now),
    joinOpensAt: joinOpensAt(s).toISOString(),
    hasLink: Boolean(s.meetingUrl),
    recordingUrl: s.recordingUrl,
    cancelled: Boolean(s.cancelledAt),
    cancelReason: s.cancelledAt ? s.cancelReason : null,
    ...(role === "student" ? { myAttendance: myAttendance ?? null } : {}),
    ...(tutor
      ? { meetingUrl: s.meetingUrl, meetAccess: s.meetAccess, meetError: s.meetError, attendanceSyncedAt: iso(s.attendanceSyncedAt), recordingFoundUrl: s.recordingFoundUrl }
      : {})
  };
}

async function nextSession(courseId: string, now: Date) {
  const rows = await prisma.liveSession.findMany({
    where: { courseId, cancelledAt: null, scheduledAt: { gte: new Date(now.getTime() - 8 * 60 * 60 * 1000) } },
    orderBy: { scheduledAt: "asc" },
    take: 10
  });
  return rows.find((s) => endsAt(s) > now) ?? null;
}

async function attendanceRate(userId: string, courseId: string): Promise<number | null> {
  const records = await prisma.attendanceRecord.findMany({ where: { userId, session: { courseId } }, select: { present: true } });
  if (records.length === 0) return null;
  return Math.round((records.filter((r) => r.present).length / records.length) * 100);
}

/** In-app, push and email to the course's students. Never fails the request. */
function tellClass(courseId: string, note: { title: string; message: string; link: string; email?: boolean }) {
  void (async () => {
    for (const u of await classStudents(courseId)) {
      try {
        await createNotification({ userId: u.id, title: note.title, message: note.message, category: "CLASS", linkUrl: note.link });
        await sendPush(u.id, { title: note.title, body: note.message, url: note.link }).catch(() => 0);
        if (note.email) await sendEmail({ to: u.email, subject: note.title, text: `${note.message}\n\n${frontendUrl(note.link)}` });
      } catch (err) {
        console.error("Classroom notice failed:", err);
      }
    }
  })().catch((err) => console.error("Classroom notice failed:", err));
}

const clip = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

// ---- Routes with an id first (so a course slug can't shadow them) ----------

// ---- Posts ----

async function postContext(req: Request, res: Response) {
  const post = await prisma.classPost.findUnique({ where: { id: req.params.id }, include: { course: { select: { slug: true } } } });
  if (!post || post.deletedAt) {
    res.status(404).json({ error: "Post not found." });
    return null;
  }
  const ctx = await roleIn(req, res, post.courseId);
  return ctx ? { ...ctx, post } : null;
}

router.patch("/posts/:id", async (req, res) => {
  const ctx = await postContext(req, res);
  if (!ctx) return;
  if (!isModerator(ctx.role)) return res.status(403).json({ error: "Only the course's tutors can edit posts." });
  const body = req.body ?? {};
  const data: Prisma.ClassPostUpdateInput = {};
  try {
    if (body.body !== undefined) data.body = text(body.body, "body", MAX_POST, true)!;
    if (body.linkUrl !== undefined) data.linkUrl = httpsLink(body.linkUrl, "linkUrl");
  } catch (err) {
    return badInput(res, err);
  }
  if (data.body !== undefined || data.linkUrl !== undefined) data.editedAt = new Date();
  if (body.pinned !== undefined) data.pinned = body.pinned === true;
  if (Object.keys(data).length === 0) return res.status(400).json({ error: "Nothing to change." });
  const post = await prisma.classPost.update({ where: { id: ctx.post.id }, data, include: postInclude });
  return res.json({ post: postView(post, ctx) });
});

router.delete("/posts/:id", async (req, res) => {
  const ctx = await postContext(req, res);
  if (!ctx) return;
  if (!isModerator(ctx.role)) return res.status(403).json({ error: "Only the course's tutors can delete posts." });
  await prisma.classPost.update({ where: { id: ctx.post.id }, data: { deletedAt: new Date() } });
  return res.json({ ok: true });
});

router.get("/posts/:id/comments", async (req, res) => {
  const ctx = await postContext(req, res);
  if (!ctx) return;
  const comments = await prisma.classComment.findMany({ where: { postId: ctx.post.id, deletedAt: null }, include: { author: authorSelect }, orderBy: { createdAt: "asc" }, take: 500 });
  return res.json({ comments: comments.map((c) => commentView(c, ctx)) });
});

router.post("/posts/:id/comments", async (req, res) => {
  const ctx = await postContext(req, res);
  if (!ctx) return;
  let body: string;
  try {
    body = text(req.body?.body, "body", MAX_COMMENT, true)!;
  } catch (err) {
    return badInput(res, err);
  }
  const recent = await prisma.classComment.count({ where: { authorId: ctx.s.id, createdAt: { gt: new Date(Date.now() - 60_000) } } });
  if (recent >= COMMENTS_PER_MINUTE) return res.status(429).json({ error: "You're commenting very fast. Wait a minute and try again." });
  const comment = await prisma.classComment.create({ data: { postId: ctx.post.id, authorId: ctx.s.id, body }, include: { author: authorSelect } });
  if (ctx.post.authorId !== ctx.s.id) {
    void createNotification({ userId: ctx.post.authorId, title: "New comment on your class post", message: clip(body, 140), category: "CLASS", linkUrl: `/classroom/${ctx.post.course.slug}` });
  }
  return res.json({ comment: commentView(comment, ctx) });
});

router.delete("/comments/:id", async (req, res) => {
  const comment = await prisma.classComment.findUnique({ where: { id: req.params.id }, include: { post: { select: { courseId: true, deletedAt: true } } } });
  if (!comment || comment.deletedAt || comment.post.deletedAt) return res.status(404).json({ error: "Comment not found." });
  const ctx = await roleIn(req, res, comment.post.courseId);
  if (!ctx) return;
  if (comment.authorId !== ctx.s.id && !isModerator(ctx.role)) return res.status(403).json({ error: "You can only delete your own comments." });
  await prisma.classComment.update({ where: { id: comment.id }, data: { deletedAt: new Date() } });
  return res.json({ ok: true });
});

// ---- Materials ----

async function materialContext(req: Request, res: Response) {
  const material = await prisma.classMaterial.findUnique({ where: { id: req.params.id } });
  if (!material) {
    res.status(404).json({ error: "Material not found." });
    return null;
  }
  const ctx = await roleIn(req, res, material.courseId);
  if (!ctx) return null;
  if (!isModerator(ctx.role)) {
    res.status(403).json({ error: "Only the course's tutors can change materials." });
    return null;
  }
  return { ...ctx, material };
}

router.patch("/materials/:id", async (req, res) => {
  const ctx = await materialContext(req, res);
  if (!ctx) return;
  const body = req.body ?? {};
  const data: Prisma.ClassMaterialUpdateInput = {};
  try {
    if (body.title !== undefined) data.title = text(body.title, "title", 120, true)!;
    if (body.description !== undefined) data.description = text(body.description, "description", 1000, false);
    if (body.url !== undefined) data.url = httpsLink(body.url, "url", true)!;
  } catch (err) {
    return badInput(res, err);
  }
  if (Object.keys(data).length === 0) return res.status(400).json({ error: "Nothing to change." });
  const material = await prisma.classMaterial.update({ where: { id: ctx.material.id }, data });
  return res.json({ material: materialView(material) });
});

router.delete("/materials/:id", async (req, res) => {
  const ctx = await materialContext(req, res);
  if (!ctx) return;
  await prisma.classMaterial.delete({ where: { id: ctx.material.id } });
  return res.json({ ok: true });
});

function materialView(m: { id: string; title: string; description: string | null; url: string; position: number; createdAt: Date; updatedAt: Date }) {
  return { id: m.id, title: m.title, description: m.description, url: m.url, position: m.position, createdAt: m.createdAt.toISOString(), updatedAt: m.updatedAt.toISOString() };
}

// ---- Live classes ----

async function liveContext(req: Request, res: Response) {
  const live = await prisma.liveSession.findUnique({ where: { id: req.params.id } });
  if (!live) {
    res.status(404).json({ error: "Class not found." });
    return null;
  }
  const ctx = await roleIn(req, res, live.courseId);
  return ctx ? { ...ctx, live } : null;
}

async function tutorLiveContext(req: Request, res: Response) {
  const ctx = await liveContext(req, res);
  if (!ctx) return null;
  if (!isModerator(ctx.role)) {
    res.status(403).json({ error: "Only the course's tutors can do this." });
    return null;
  }
  return ctx;
}

// The class link, from 15 minutes before the start until the end. Records the join.
router.post("/sessions/:id/join", async (req, res) => {
  const ctx = await liveContext(req, res);
  if (!ctx) return;
  const { live, role, s } = ctx;
  const now = new Date();
  if (live.cancelledAt) return res.status(409).json({ error: "This class was cancelled." });
  if (now >= endsAt(live)) return res.status(409).json({ error: "This class has ended." });
  if (!live.meetingUrl) return res.status(409).json({ error: "The class link isn't ready yet. Check back closer to the start." });
  if (role === "student" && !joinOpen(live, now)) return res.status(409).json({ error: "Join opens 15 minutes before the class starts.", joinOpensAt: joinOpensAt(live).toISOString() });
  const recent = await prisma.classJoin.findFirst({ where: { sessionId: live.id, userId: s.id, joinedAt: { gt: new Date(now.getTime() - 60_000) } }, select: { id: true } });
  if (!recent) await prisma.classJoin.create({ data: { sessionId: live.id, userId: s.id } });
  return res.json({ url: live.meetingUrl });
});

// Create (or retry) the class's Google Meet room. Body: { meetAccess?: "OPEN" | "ASK" }.
router.post("/sessions/:id/meet", async (req, res) => {
  const ctx = await tutorLiveContext(req, res);
  if (!ctx) return;
  if (!isMeetConfigured()) return res.status(409).json({ error: "Google Meet is not set up yet. Paste a meeting link instead." });
  if (ctx.live.cancelledAt) return res.status(409).json({ error: "This class was cancelled." });
  if (new Date() >= endsAt(ctx.live)) return res.status(409).json({ error: "This class has ended." });
  const access = req.body?.meetAccess === "ASK" ? "ASK" : req.body?.meetAccess === "OPEN" ? "OPEN" : undefined;
  const updated = await setupMeet(ctx.live.id, access);
  return res.status(updated.meetError ? 502 : 200).json({ session: sessionView(updated, ctx.role, new Date()), error: updated.meetError ?? undefined });
});

// Pull the Meet attendance list and recording now.
router.post("/sessions/:id/sync", async (req, res) => {
  const ctx = await tutorLiveContext(req, res);
  if (!ctx) return;
  if (!ctx.live.meetSpace) return res.status(409).json({ error: "This class has no Google Meet room, so there's nothing to sync. Mark attendance by hand." });
  if (!isMeetConfigured()) return res.status(409).json({ error: "Google Meet is not set up." });
  if (new Date() < ctx.live.scheduledAt) return res.status(409).json({ error: "This class hasn't started yet." });
  try {
    const updated = await syncMeet(ctx.live.id);
    const participants = await prisma.meetParticipant.count({ where: { sessionId: updated.id } });
    return res.json({ syncedAt: iso(updated.attendanceSyncedAt), participants, recordingFoundUrl: updated.recordingFoundUrl });
  } catch (err) {
    if (err instanceof MeetError) return res.status(502).json({ error: err.message });
    throw err;
  }
});

router.get("/sessions/:id/attendance-suggestions", async (req, res) => {
  const ctx = await tutorLiveContext(req, res);
  if (!ctx) return;
  return res.json({ syncedAt: iso(ctx.live.attendanceSyncedAt), meetProvider: ctx.live.meetProvider, rows: await suggestionRows(ctx.live) });
});

// Body: { marks?: { [userId]: boolean } }. Without marks, every present/absent suggestion is accepted (unknowns are left alone).
router.post("/sessions/:id/attendance/accept", async (req, res) => {
  const ctx = await tutorLiveContext(req, res);
  if (!ctx) return;
  if (ctx.live.cancelledAt) return res.status(409).json({ error: "This class was cancelled." });
  if (new Date() < ctx.live.scheduledAt) return res.status(409).json({ error: "This class hasn't started yet." });
  const raw = req.body?.marks;
  if (raw !== undefined && (typeof raw !== "object" || raw === null || Array.isArray(raw) || Object.values(raw).some((v) => typeof v !== "boolean"))) {
    return res.status(400).json({ error: "marks must map student ids to true or false." });
  }
  const marks = (raw ?? {}) as Record<string, boolean>;
  const rows = await suggestionRows(ctx.live);
  const out = [];
  let leftUnmarked = 0;
  for (const r of rows) {
    const present = r.student.id in marks ? marks[r.student.id] : r.suggestion === "present" ? true : r.suggestion === "absent" ? false : null;
    if (present === null) {
      leftUnmarked++;
      continue;
    }
    out.push({ userId: r.student.id, present, source: "MEET_SUGGESTION" as const, minutes: r.meetMinutes });
  }
  const result = await writeAttendance(ctx.live, out);
  return res.json({ ok: true, marked: result.marked, leftUnmarked });
});

// Publish the found (or a given) recording link to the class. Body: { url? }.
router.post("/sessions/:id/recording", async (req, res) => {
  const ctx = await tutorLiveContext(req, res);
  if (!ctx) return;
  let url: string | null;
  try {
    url = httpsLink(req.body?.url, "url") ?? ctx.live.recordingFoundUrl;
  } catch (err) {
    return badInput(res, err);
  }
  if (!url) return res.status(400).json({ error: "No recording was found yet. Paste the link, or Sync now first." });
  const updated = await prisma.liveSession.update({ where: { id: ctx.live.id }, data: { recordingUrl: url } });
  const course = await prisma.course.findUnique({ where: { id: updated.courseId }, select: { slug: true, title: true } });
  if (course && !ctx.live.recordingUrl) {
    tellClass(updated.courseId, { title: `Recording ready: ${updated.title}`, message: `${course.title}: the class recording is up.`, link: `/classroom/${course.slug}` });
  }
  return res.json({ session: sessionView(updated, ctx.role, new Date()) });
});

// ---- My classes and course routes (by slug) --------------------------------

router.get("/", async (req, res) => {
  const s = await signedIn(req, res);
  if (!s) return;
  const ids = await memberCourseIds(s);
  const courses = await prisma.course.findMany({
    where: ids === null ? { isPublished: true } : { id: { in: ids }, ...(s.role === "STUDENT" ? { isPublished: true } : {}) },
    select: { id: true, slug: true, title: true, color: true, badge: true, tutor: true, tutorPhotoUrl: true },
    orderBy: { title: "asc" }
  });
  const now = new Date();
  const seen = new Map((await prisma.classSeen.findMany({ where: { userId: s.id } })).map((r) => [r.courseId, r.seenAt]));
  const student = s.role === "STUDENT";
  const classes = await Promise.all(
    courses.map(async (c) => {
      const role: ClassRole = ids === null ? "admin" : student ? "student" : "tutor";
      const next = await nextSession(c.id, now);
      return {
        course: { id: c.id, slug: c.slug, title: c.title, color: c.color, badge: c.badge },
        role,
        tutors: await courseTutors(c.id, c),
        nextSession: next ? sessionView(next, role, now) : null,
        newPosts: await prisma.classPost.count({ where: { courseId: c.id, deletedAt: null, authorId: { not: s.id }, ...(seen.has(c.id) ? { createdAt: { gt: seen.get(c.id)! } } : {}) } }),
        attendanceRate: student ? await attendanceRate(s.id, c.id) : null
      };
    })
  );
  return res.json({ classes, meetAvailable: isMeetConfigured() });
});

router.get("/:slug", async (req, res) => {
  const ctx = await classContext(req, res);
  if (!ctx) return;
  const { course, role } = ctx;
  const now = new Date();
  const [pinned, posts, materials, students, next] = await Promise.all([
    prisma.classPost.findMany({ where: { courseId: course.id, deletedAt: null, pinned: true }, include: postInclude, orderBy: { createdAt: "desc" }, take: 20 }),
    prisma.classPost.count({ where: { courseId: course.id, deletedAt: null } }),
    prisma.classMaterial.count({ where: { courseId: course.id } }),
    classStudents(course.id),
    nextSession(course.id, now)
  ]);
  return res.json({
    course: { id: course.id, slug: course.slug, title: course.title, tagline: course.tagline, color: course.color, badge: course.badge },
    tutors: await courseTutors(course.id, course),
    role,
    pinned: pinned.map((p) => postView(p, ctx)),
    nextSession: next ? sessionView(next, role, now) : null,
    counts: { posts, materials, students: students.length },
    meetAvailable: isMeetConfigured()
  });
});

// The stream (unpinned posts; pinned ones come with GET /:slug), 20 a page, newest first.
router.get("/:slug/posts", async (req, res) => {
  const ctx = await classContext(req, res);
  if (!ctx) return;
  const before = typeof req.query.before === "string" ? new Date(req.query.before) : null;
  if (before && Number.isNaN(before.getTime())) return res.status(400).json({ error: "before must be a date." });
  const rows = await prisma.classPost.findMany({
    where: { courseId: ctx.course.id, deletedAt: null, pinned: false, ...(before ? { createdAt: { lt: before } } : {}) },
    include: postInclude,
    orderBy: { createdAt: "desc" },
    take: POSTS_PER_PAGE + 1
  });
  const page = rows.slice(0, POSTS_PER_PAGE);
  if (!before) {
    await prisma.classSeen.upsert({ where: { userId_courseId: { userId: ctx.s.id, courseId: ctx.course.id } }, update: { seenAt: new Date() }, create: { userId: ctx.s.id, courseId: ctx.course.id } });
  }
  return res.json({ posts: page.map((p) => postView(p, ctx)), nextBefore: rows.length > POSTS_PER_PAGE ? page[page.length - 1].createdAt.toISOString() : null });
});

// Body: { body, linkUrl?, pinned?, notify? (default true) }.
router.post("/:slug/posts", async (req, res) => {
  const ctx = await classContext(req, res);
  if (!ctx) return;
  if (!isModerator(ctx.role)) return res.status(403).json({ error: "Only the course's tutors can post announcements." });
  const b = req.body ?? {};
  let body: string;
  let linkUrl: string | null;
  try {
    body = text(b.body, "body", MAX_POST, true)!;
    linkUrl = httpsLink(b.linkUrl, "linkUrl");
  } catch (err) {
    return badInput(res, err);
  }
  const post = await prisma.classPost.create({ data: { courseId: ctx.course.id, authorId: ctx.s.id, body, linkUrl, pinned: b.pinned === true }, include: postInclude });
  if (b.notify !== false) {
    tellClass(ctx.course.id, { title: `New in ${ctx.course.title}`, message: clip(body, 200), link: `/classroom/${ctx.course.slug}`, email: true });
  }
  return res.json({ post: postView(post, ctx) });
});

router.get("/:slug/materials", async (req, res) => {
  const ctx = await classContext(req, res);
  if (!ctx) return;
  const rows = await prisma.classMaterial.findMany({ where: { courseId: ctx.course.id }, orderBy: [{ position: "asc" }, { createdAt: "asc" }] });
  return res.json({ materials: rows.map(materialView), canEdit: isModerator(ctx.role) });
});

// Body: { title, description?, url } (https links only).
router.post("/:slug/materials", async (req, res) => {
  const ctx = await classContext(req, res);
  if (!ctx) return;
  if (!isModerator(ctx.role)) return res.status(403).json({ error: "Only the course's tutors can add materials." });
  const b = req.body ?? {};
  let data;
  try {
    data = { title: text(b.title, "title", 120, true)!, description: text(b.description, "description", 1000, false), url: httpsLink(b.url, "url", true)! };
  } catch (err) {
    return badInput(res, err);
  }
  const last = await prisma.classMaterial.findFirst({ where: { courseId: ctx.course.id }, orderBy: { position: "desc" }, select: { position: true } });
  const material = await prisma.classMaterial.create({ data: { ...data, courseId: ctx.course.id, position: (last?.position ?? -1) + 1 } });
  return res.json({ material: materialView(material) });
});

// Body: { ids: string[] }, every material of the course, in the new order.
router.put("/:slug/materials/order", async (req, res) => {
  const ctx = await classContext(req, res);
  if (!ctx) return;
  if (!isModerator(ctx.role)) return res.status(403).json({ error: "Only the course's tutors can reorder materials." });
  const ids: unknown = req.body?.ids;
  const existing = (await prisma.classMaterial.findMany({ where: { courseId: ctx.course.id }, select: { id: true } })).map((m) => m.id);
  if (!Array.isArray(ids) || ids.length !== existing.length || new Set(ids).size !== ids.length || !ids.every((id) => typeof id === "string" && existing.includes(id))) {
    return res.status(400).json({ error: "ids must list every material of this class once." });
  }
  await prisma.$transaction((ids as string[]).map((id, position) => prisma.classMaterial.update({ where: { id }, data: { position } })));
  const rows = await prisma.classMaterial.findMany({ where: { courseId: ctx.course.id }, orderBy: { position: "asc" } });
  return res.json({ materials: rows.map(materialView) });
});

// Tutors, then classmates by short name. No emails or phone numbers.
router.get("/:slug/people", async (req, res) => {
  const ctx = await classContext(req, res);
  if (!ctx) return;
  const students = await classStudents(ctx.course.id);
  return res.json({
    tutors: await courseTutors(ctx.course.id, ctx.course),
    classmates: students.map((u) => ({ id: u.id, name: shortName(u.name), avatarUrl: u.avatarUrl, isYou: u.id === ctx.s.id })),
    count: students.length
  });
});

router.get("/:slug/sessions", async (req, res) => {
  const ctx = await classContext(req, res);
  if (!ctx) return;
  const now = new Date();
  const rows = await prisma.liveSession.findMany({
    where: { courseId: ctx.course.id, scheduledAt: { gte: new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000) } },
    orderBy: { scheduledAt: "asc" },
    take: 300
  });
  const mine =
    ctx.role === "student"
      ? new Map((await prisma.attendanceRecord.findMany({ where: { userId: ctx.s.id, sessionId: { in: rows.map((r) => r.id) } }, select: { sessionId: true, present: true } })).map((r) => [r.sessionId, r.present]))
      : new Map<string, boolean>();
  const view = (r: LiveSession) => sessionView(r, ctx.role, now, mine.has(r.id) ? mine.get(r.id)! : null);
  const upcoming = rows.filter((r) => endsAt(r) > now).map(view);
  const past = rows.filter((r) => endsAt(r) <= now).reverse().slice(0, 50).map(view);
  return res.json({ upcoming, past });
});

router.get("/:slug/attendance/mine", async (req, res) => {
  const ctx = await classContext(req, res);
  if (!ctx) return;
  const records = await prisma.attendanceRecord.findMany({
    where: { userId: ctx.s.id, session: { courseId: ctx.course.id } },
    include: { session: { select: { id: true, title: true, scheduledAt: true } } },
    orderBy: { session: { scheduledAt: "desc" } }
  });
  return res.json({
    sessions: records.map((r) => ({ id: r.session.id, title: r.session.title, scheduledAt: r.session.scheduledAt.toISOString(), present: r.present })),
    rate: records.length ? Math.round((records.filter((r) => r.present).length / records.length) * 100) : null
  });
});

export default router;

// ---- Admin -> Integrations (settings.manage), mounted at /api/admin/integrations ----

export const googleIntegrationRouter = Router();

async function settingsAdmin(req: Request, res: Response) {
  const s = await getSessionUser(req);
  if (!s || !can(s, "settings.manage")) {
    res.status(403).json({ error: "You don't have access to this." });
    return null;
  }
  return s;
}

googleIntegrationRouter.get("/google", async (req, res) => {
  if (!(await settingsAdmin(req, res))) return;
  const settings = await prisma.siteSettings.findUnique({ where: { id: "singleton" }, select: { googleLastSyncAt: true, googleLastError: true } });
  return res.json({ configured: isMeetConfigured(), organizer: meetOrganizer(), lastSyncAt: iso(settings?.googleLastSyncAt), lastError: settings?.googleLastError ?? null });
});

// Creates a throwaway Meet room to prove the setup works. Never shows keys.
googleIntegrationRouter.post("/google/test", async (req, res) => {
  if (!(await settingsAdmin(req, res))) return;
  if (!isMeetConfigured()) return res.status(409).json({ ok: false, error: "Google Meet is not set up: GOOGLE_SERVICE_ACCOUNT_JSON and GOOGLE_MEET_ORGANIZER are needed in Render." });
  try {
    const room = await createMeetSpace("OPEN");
    await prisma.siteSettings.upsert({ where: { id: "singleton" }, update: { googleLastError: null }, create: { id: "singleton" } });
    return res.json({ ok: true, meetingUrl: room.meetingUrl });
  } catch (err) {
    const message = err instanceof MeetError ? err.message : "Google Meet could not be reached.";
    await prisma.siteSettings.upsert({ where: { id: "singleton" }, update: { googleLastError: message }, create: { id: "singleton", googleLastError: message } });
    return res.status(502).json({ ok: false, error: message });
  }
});
