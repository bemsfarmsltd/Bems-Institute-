import { Router, type Request, type Response } from "express";
import { Prisma, type ReportCard, type ReportRound } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/api-auth";
import type { SessionPayload } from "@/lib/session";
import { can } from "@/lib/permissions";
import { audit } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";
import { frontendUrl, sendEmail } from "@/lib/email";
import { toCsv } from "@/lib/csv";
import { checkUsageQuota, recordAttempt } from "@/lib/rate-limit";
import {
  COMPONENT_KEYS, COMPONENT_LABELS, courseWeights, DEFAULT_SCALE, DEFAULT_WEIGHTS, MAX_COMMENT, MAX_NOTE, MAX_TITLE, nextCardNumber,
  NUMBER_PATTERN, parseScale, parseWeights, readOverrides, refreshRound, regradeRound, reportSettings, ReportInputError, ROUND_KINDS,
  type Component, type ComponentKey, type Overrides, type RoundKind
} from "@/lib/report-cards";

// Report cards (EMS Phase 3). Rules: lib/report-cards.ts. Contract: TASKS.md
// "Report card API".
//   Students: GET /mine, GET /:id (their own released cards).
//   Anyone:   GET /verify/:number.
//   Tutors of the course and admins: /manage/** (make, refresh, adjust, release).
//   Management (reports.view): read-only /manage views.
//   Admins: course weights (courses.manage), grade bands (settings.manage), revoke.
const router = Router();

const rolesOf = (s: SessionPayload) => [s.role, ...(s.roles ?? [])];
const isAdminUser = (s: SessionPayload) => rolesOf(s).includes("ADMIN");
const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);
const actor = (s: SessionPayload) => ({ id: s.id, name: s.name });

type Access = "manage" | "view";

/** Course ids the user can manage (null = all); and whether they can view all read-only. */
async function courseAccess(s: SessionPayload): Promise<{ manage: string[] | null; viewAll: boolean }> {
  if (isAdminUser(s)) return { manage: null, viewAll: true };
  const manage = rolesOf(s).includes("INSTRUCTOR")
    ? (await prisma.courseInstructor.findMany({ where: { userId: s.id }, select: { courseId: true } })).map((c) => c.courseId)
    : [];
  return { manage, viewAll: can(s, "reports.view") };
}

async function accessTo(s: SessionPayload, courseId: string): Promise<Access | null> {
  const a = await courseAccess(s);
  if (a.manage === null || a.manage.includes(courseId)) return "manage";
  return a.viewAll ? "view" : null;
}

async function staff(req: Request, res: Response): Promise<SessionPayload | null> {
  const s = await getSessionUser(req);
  if (!s) {
    res.status(401).json({ error: "Please sign in." });
    return null;
  }
  const a = await courseAccess(s);
  if (a.manage !== null && a.manage.length === 0 && !a.viewAll) {
    res.status(403).json({ error: "You don't have access to report cards." });
    return null;
  }
  return s;
}

function badInput(res: Response, err: unknown) {
  if (err instanceof ReportInputError) return res.status(400).json({ error: err.message });
  throw err;
}

function parseKind(v: unknown): RoundKind {
  if (!ROUND_KINDS.includes(v as RoundKind)) throw new ReportInputError("Kind must be MID or FINAL.");
  return v as RoundKind;
}

function parseTitle(v: unknown): string {
  const t = typeof v === "string" ? v.trim() : "";
  if (!t || t.length > MAX_TITLE) throw new ReportInputError(`Give a title of up to ${MAX_TITLE} characters.`);
  return t;
}

function parseAsOf(v: unknown, now: Date): Date {
  if (v == null || v === "") return now;
  const d = new Date(String(v));
  if (Number.isNaN(d.getTime())) throw new ReportInputError("The date isn't valid.");
  if (d.getTime() > now.getTime() + 60_000) throw new ReportInputError("The date can't be in the future.");
  return d;
}

// ---- Views ---------------------------------------------------------------------------

type CardWithCourse = ReportCard & {
  round: ReportRound;
  course: { id: string; title: string; slug: string };
  user: { id: string; name: string };
};

/** The full card, as the student, tutors and the print page see it. */
function cardView(c: CardWithCourse) {
  return {
    id: c.id,
    number: c.number,
    status: c.revokedAt ? "REVOKED" : c.round.status,
    student: { id: c.user.id, name: c.user.name },
    course: c.course,
    round: { id: c.round.id, title: c.round.title, kind: c.round.kind, asOf: c.round.asOf.toISOString() },
    components: c.components as unknown as Component[],
    total: c.total,
    grade: c.grade,
    remark: c.remark,
    position: c.position,
    classSize: c.classSize,
    scale: c.round.scale,
    comment: c.comment,
    releasedAt: iso(c.round.releasedAt),
    releasedByName: c.round.releasedByName,
    revokedAt: iso(c.revokedAt),
    revokeReason: c.revokeReason,
    verifyUrl: c.number ? frontendUrl(`/verify/report/${c.number}`) : null,
    computedAt: c.computedAt.toISOString()
  };
}

function roundSummary(r: ReportRound & { _count?: { cards: number } }) {
  return {
    id: r.id,
    courseId: r.courseId,
    title: r.title,
    kind: r.kind,
    asOf: r.asOf.toISOString(),
    status: r.status,
    weights: r.weights,
    showPosition: r.showPosition,
    cardCount: r._count?.cards ?? null,
    releasedAt: iso(r.releasedAt),
    releasedByName: r.releasedByName,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString()
  };
}

const cardInclude = {
  round: true,
  course: { select: { id: true, title: true, slug: true } },
  user: { select: { id: true, name: true } }
} as const;

// ---- Students --------------------------------------------------------------------

router.get("/mine", async (req, res) => {
  const s = await getSessionUser(req);
  if (!s) return res.status(401).json({ error: "Please sign in." });
  const cards = await prisma.reportCard.findMany({
    where: { userId: s.id, round: { status: "RELEASED" } },
    include: cardInclude,
    orderBy: { round: { releasedAt: "desc" } }
  });
  return res.json({
    cards: cards.map((c) => ({
      id: c.id,
      number: c.number,
      status: c.revokedAt ? "REVOKED" : "RELEASED",
      course: c.course,
      title: c.round.title,
      kind: c.round.kind,
      total: c.total,
      grade: c.grade,
      remark: c.remark,
      releasedAt: iso(c.round.releasedAt)
    }))
  });
});

// ---- Public check -------------------------------------------------------------------

router.get("/verify/:number", async (req, res) => {
  const ip = (req.ip || "unknown").slice(0, 64);
  const key = `report-verify:${ip}`;
  const quota = await checkUsageQuota(key, 30, 10 * 60_000);
  if (quota.blocked) return res.status(429).json({ error: "Too many checks. Please wait a few minutes." });
  await recordAttempt(key, true);
  const number = String(req.params.number).trim().toUpperCase();
  const notFound = () => res.status(404).json({ valid: false, error: "No report card has this number. Check it and try again." });
  if (!NUMBER_PATTERN.test(number)) return notFound();
  const c = await prisma.reportCard.findUnique({ where: { number }, include: cardInclude });
  if (!c || c.round.status !== "RELEASED") return notFound();
  return res.json({
    valid: !c.revokedAt,
    number: c.number,
    status: c.revokedAt ? "REVOKED" : "RELEASED",
    studentName: c.user.name,
    course: c.course.title,
    title: c.round.title,
    total: c.total,
    grade: c.grade,
    remark: c.remark,
    releasedAt: iso(c.round.releasedAt),
    revokedAt: iso(c.revokedAt)
  });
});

// ---- Settings: grade bands and position ---------------------------------------------------

router.get("/settings", async (req, res) => {
  const s = await staff(req, res);
  if (!s) return;
  const settings = await reportSettings();
  return res.json({ ...settings, defaults: { scale: DEFAULT_SCALE, weights: DEFAULT_WEIGHTS }, canEdit: can(s, "settings.manage") });
});

router.put("/settings", async (req, res) => {
  const s = await getSessionUser(req);
  if (!s || !can(s, "settings.manage")) return res.status(403).json({ error: "Only admins can change grade bands." });
  try {
    const data: Prisma.SiteSettingsUpdateInput = {};
    if (req.body?.scale !== undefined) data.reportScale = req.body.scale === null ? Prisma.DbNull : (parseScale(req.body.scale) as unknown as Prisma.InputJsonValue);
    if (req.body?.showPosition !== undefined) {
      if (typeof req.body.showPosition !== "boolean") throw new ReportInputError("showPosition must be true or false.");
      data.reportShowPosition = req.body.showPosition;
    }
    await prisma.siteSettings.upsert({ where: { id: "singleton" }, update: data, create: { id: "singleton", ...(data as Prisma.SiteSettingsCreateInput) } });
  } catch (err) {
    return badInput(res, err);
  }
  const settings = await reportSettings();
  await audit({ actor: actor(s), action: "report_cards.settings", targetType: "SiteSettings", targetId: "singleton", summary: `Report card grade bands: ${settings.scale.map((b) => `${b.grade} ${b.min}+`).join(", ")}; position ${settings.showPosition ? "on" : "off"}`, details: settings as unknown as Prisma.InputJsonValue });
  return res.json({ ...settings, defaults: { scale: DEFAULT_SCALE, weights: DEFAULT_WEIGHTS }, canEdit: true });
});

// ---- Tutors, admins, management: /manage --------------------------------------------------

router.get("/manage/courses", async (req, res) => {
  const s = await staff(req, res);
  if (!s) return;
  const a = await courseAccess(s);
  const where: Prisma.CourseWhereInput = a.manage === null || a.viewAll ? {} : { id: { in: a.manage } };
  const courses = await prisma.course.findMany({
    where,
    orderBy: { title: "asc" },
    select: {
      id: true, title: true, slug: true, gradingPolicy: true,
      reportRounds: { orderBy: { createdAt: "desc" }, take: 1, select: { id: true, title: true, status: true, releasedAt: true, createdAt: true } },
      _count: { select: { reportRounds: true } }
    }
  });
  return res.json({
    courses: courses.map((c) => ({
      id: c.id,
      title: c.title,
      slug: c.slug,
      access: a.manage === null || a.manage.includes(c.id) ? "manage" : "view",
      weights: c.gradingPolicy
        ? { exams: c.gradingPolicy.examWeight, attendance: c.gradingPolicy.attendanceWeight, projects: c.gradingPolicy.projectWeight, quizzes: c.gradingPolicy.quizWeight }
        : DEFAULT_WEIGHTS,
      weightsAreDefault: !c.gradingPolicy,
      roundCount: c._count.reportRounds,
      latestRound: c.reportRounds[0]
        ? { ...c.reportRounds[0], releasedAt: iso(c.reportRounds[0].releasedAt), createdAt: c.reportRounds[0].createdAt.toISOString() }
        : null
    }))
  });
});

router.get("/manage/courses/:courseId", async (req, res) => {
  const s = await staff(req, res);
  if (!s) return;
  const course = await prisma.course.findUnique({ where: { id: req.params.courseId }, select: { id: true, title: true, slug: true } });
  if (!course) return res.status(404).json({ error: "Course not found." });
  const access = await accessTo(s, course.id);
  if (!access) return res.status(403).json({ error: "You don't have access to this course." });
  const [{ weights, isDefault }, rounds] = await Promise.all([
    courseWeights(course.id),
    prisma.reportRound.findMany({ where: { courseId: course.id }, orderBy: { createdAt: "desc" }, include: { _count: { select: { cards: true } } } })
  ]);
  return res.json({ course, access, weights, weightsAreDefault: isDefault, canEditWeights: can(s, "courses.manage"), rounds: rounds.map(roundSummary) });
});

router.put("/manage/courses/:courseId/weights", async (req, res) => {
  const s = await getSessionUser(req);
  if (!s || !can(s, "courses.manage")) return res.status(403).json({ error: "Only admins can change a course's weights." });
  const course = await prisma.course.findUnique({ where: { id: req.params.courseId }, select: { id: true, title: true } });
  if (!course) return res.status(404).json({ error: "Course not found." });
  let w;
  try {
    w = parseWeights(req.body);
  } catch (err) {
    return badInput(res, err);
  }
  const data = { examWeight: w.exams, attendanceWeight: w.attendance, projectWeight: w.projects, quizWeight: w.quizzes, updatedById: s.id };
  await prisma.courseGradingPolicy.upsert({ where: { courseId: course.id }, update: data, create: { courseId: course.id, ...data } });
  await audit({ actor: actor(s), action: "report_cards.weights", targetType: "Course", targetId: course.id, summary: `Report card weights for ${course.title}: exams ${w.exams}, attendance ${w.attendance}, projects ${w.projects}, quizzes ${w.quizzes}`, details: w });
  return res.json({ weights: w, weightsAreDefault: false });
});

router.post("/manage/courses/:courseId/rounds", async (req, res) => {
  const s = await staff(req, res);
  if (!s) return;
  const course = await prisma.course.findUnique({ where: { id: req.params.courseId }, select: { id: true, title: true } });
  if (!course) return res.status(404).json({ error: "Course not found." });
  if ((await accessTo(s, course.id)) !== "manage") return res.status(403).json({ error: "Only the course's tutors and admins can make report cards." });
  let title: string, kind: RoundKind, asOf: Date;
  try {
    title = parseTitle(req.body?.title);
    kind = parseKind(req.body?.kind ?? "FINAL");
    asOf = parseAsOf(req.body?.asOf, new Date());
  } catch (err) {
    return badInput(res, err);
  }
  const round = await prisma.reportRound.create({
    data: { courseId: course.id, title, kind, asOf, weights: DEFAULT_WEIGHTS, scale: DEFAULT_SCALE as unknown as Prisma.InputJsonValue, createdById: s.id }
  });
  const { warnings } = await refreshRound(round.id);
  await audit({ actor: actor(s), action: "report_cards.round_create", targetType: "ReportRound", targetId: round.id, summary: `Started report cards "${title}" for ${course.title}` });
  return res.status(201).json(await roundDetail(round.id, "manage", warnings));
});

async function loadRound(req: Request, res: Response, s: SessionPayload, need: Access) {
  const round = await prisma.reportRound.findUnique({ where: { id: req.params.id } });
  if (!round) {
    res.status(404).json({ error: "Report card round not found." });
    return null;
  }
  const access = await accessTo(s, round.courseId);
  if (!access || (need === "manage" && access !== "manage")) {
    res.status(403).json({ error: need === "manage" ? "Only the course's tutors and admins can change report cards." : "You don't have access to this course." });
    return null;
  }
  return { round, access };
}

async function roundDetail(roundId: string, access: Access, warnings: string[] | null) {
  const round = await prisma.reportRound.findUniqueOrThrow({
    where: { id: roundId },
    include: {
      course: { select: { id: true, title: true, slug: true } },
      cards: { include: { user: { select: { id: true, name: true, email: true } } }, orderBy: { user: { name: "asc" } } }
    }
  });
  return {
    round: { ...roundSummary({ ...round, _count: { cards: round.cards.length } }), scale: round.scale, course: round.course },
    access,
    warnings,
    cards: round.cards.map((c) => ({
      id: c.id,
      number: c.number,
      student: c.user,
      components: c.components as unknown as Component[],
      total: c.total,
      grade: c.grade,
      remark: c.remark,
      position: c.position,
      classSize: c.classSize,
      comment: c.comment,
      revokedAt: iso(c.revokedAt),
      revokeReason: c.revokeReason,
      computedAt: c.computedAt.toISOString()
    }))
  };
}

router.get("/manage/rounds/:id", async (req, res) => {
  const s = await staff(req, res);
  if (!s) return;
  const got = await loadRound(req, res, s, "view");
  if (!got) return;
  // Warnings are worked out again so the tutor sees what isn't counted yet.
  let warnings: string[] | null = null;
  if (got.round.status === "DRAFT" && got.access === "manage") warnings = (await refreshRound(got.round.id)).warnings;
  return res.json(await roundDetail(got.round.id, got.access, warnings));
});

router.patch("/manage/rounds/:id", async (req, res) => {
  const s = await staff(req, res);
  if (!s) return;
  const got = await loadRound(req, res, s, "manage");
  if (!got) return;
  if (got.round.status !== "DRAFT") return res.status(409).json({ error: "This round has been released, so it can't change." });
  const data: Prisma.ReportRoundUpdateInput = {};
  try {
    if (req.body?.title !== undefined) data.title = parseTitle(req.body.title);
    if (req.body?.kind !== undefined) data.kind = parseKind(req.body.kind);
    if (req.body?.asOf !== undefined) data.asOf = parseAsOf(req.body.asOf, new Date());
  } catch (err) {
    return badInput(res, err);
  }
  await prisma.reportRound.update({ where: { id: got.round.id }, data });
  const { warnings } = await refreshRound(got.round.id);
  return res.json(await roundDetail(got.round.id, "manage", warnings));
});

router.delete("/manage/rounds/:id", async (req, res) => {
  const s = await staff(req, res);
  if (!s) return;
  const got = await loadRound(req, res, s, "manage");
  if (!got) return;
  if (got.round.status !== "DRAFT") return res.status(409).json({ error: "Released report cards can't be deleted. An admin can revoke a card instead." });
  await prisma.reportRound.delete({ where: { id: got.round.id } });
  await audit({ actor: actor(s), action: "report_cards.round_delete", targetType: "ReportRound", targetId: got.round.id, summary: `Deleted draft report cards "${got.round.title}"` });
  return res.status(204).end();
});

router.post("/manage/rounds/:id/refresh", async (req, res) => {
  const s = await staff(req, res);
  if (!s) return;
  const got = await loadRound(req, res, s, "manage");
  if (!got) return;
  if (got.round.status !== "DRAFT") return res.status(409).json({ error: "This round has been released, so it can't change." });
  const { warnings } = await refreshRound(got.round.id);
  return res.json(await roundDetail(got.round.id, "manage", warnings));
});

router.post("/manage/rounds/:id/release", async (req, res) => {
  const s = await staff(req, res);
  if (!s) return;
  const got = await loadRound(req, res, s, "manage");
  if (!got) return;
  if (got.round.status !== "DRAFT") return res.status(409).json({ error: "This round has already been released." });
  // Last refresh, so the released cards match today's records.
  await refreshRound(got.round.id);
  const now = new Date();
  // Claim the release first, so two clicks can't release (and email) twice.
  const claimed = await prisma.reportRound.updateMany({
    where: { id: got.round.id, status: "DRAFT" },
    data: { status: "RELEASED", releasedAt: now, releasedById: s.id, releasedByName: s.name }
  });
  if (claimed.count === 0) return res.status(409).json({ error: "This round has already been released." });
  const round = await prisma.reportRound.findUniqueOrThrow({
    where: { id: got.round.id },
    include: { course: { select: { title: true } }, cards: { include: { user: { select: { id: true, name: true, email: true } } } } }
  });
  for (const c of round.cards) {
    await prisma.reportCard.update({ where: { id: c.id }, data: { number: await nextCardNumber(now) } });
  }
  await audit({ actor: actor(s), action: "report_cards.release", targetType: "ReportRound", targetId: round.id, summary: `Released ${round.cards.length} report cards "${round.title}" for ${round.course.title}` });

  // Tell each student (best effort; a failed email doesn't undo the release).
  for (const c of round.cards) {
    const link = `/report-cards/${c.id}`;
    await createNotification({ userId: c.user.id, title: "Your report card is ready", message: `${round.title}, ${round.course.title}`, category: "GRADING", linkUrl: link });
    const firstName = c.user.name.trim().split(/\s+/)[0] || "there";
    await sendEmail({
      to: c.user.email,
      subject: `Your report card: ${round.course.title}`,
      text: `Hi ${firstName},\n\nYour report card "${round.title}" for ${round.course.title} is ready.\n\nSee it and download a PDF here: ${frontendUrl(link)}\n\nBEMS Institute`
    }).catch(() => undefined);
  }
  return res.json(await roundDetail(round.id, "manage", null));
});

router.get("/manage/rounds/:id/export.csv", async (req, res) => {
  const s = await staff(req, res);
  if (!s) return;
  const got = await loadRound(req, res, s, "view");
  if (!got) return;
  const d = await roundDetail(got.round.id, got.access, null);
  const columns = ["Student", "Email", ...COMPONENT_KEYS.map((k) => COMPONENT_LABELS[k]), "Total", "Grade", "Remark", "Position", "Comment", "Number", "Status"];
  const rows = d.cards.map((c) => ({
    Student: c.student.name,
    Email: c.student.email,
    ...Object.fromEntries(COMPONENT_KEYS.map((k) => [COMPONENT_LABELS[k], c.components.find((x) => x.key === k)?.score ?? ""])),
    Total: c.total ?? "",
    Grade: c.grade ?? "",
    Remark: c.remark ?? "",
    Position: c.position == null ? "" : `${c.position} of ${c.classSize}`,
    Comment: c.comment ?? "",
    Number: c.number ?? "",
    Status: c.revokedAt ? "Revoked" : d.round.status === "RELEASED" ? "Released" : "Draft"
  }));
  const safe = d.round.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase().slice(0, 60);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="report-cards-${safe}.csv"`);
  return res.send(toCsv(rows, columns));
});

router.patch("/manage/cards/:id", async (req, res) => {
  const s = await staff(req, res);
  if (!s) return;
  const card = await prisma.reportCard.findUnique({ where: { id: req.params.id }, include: { round: true } });
  if (!card) return res.status(404).json({ error: "Report card not found." });
  if ((await accessTo(s, card.courseId)) !== "manage") return res.status(403).json({ error: "Only the course's tutors and admins can change report cards." });
  if (card.round.status !== "DRAFT") return res.status(409).json({ error: "This report card has been released, so it can't change." });

  const data: Prisma.ReportCardUpdateInput = {};
  const changes: string[] = [];
  try {
    if (req.body?.comment !== undefined) {
      const comment = req.body.comment === null ? "" : String(req.body.comment).trim();
      if (comment.length > MAX_COMMENT) throw new ReportInputError(`The comment can be at most ${MAX_COMMENT} characters.`);
      data.comment = comment || null;
    }
    if (req.body?.overrides !== undefined) {
      const raw = req.body.overrides;
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new ReportInputError("overrides must be an object.");
      const current: Overrides = readOverrides(card.overrides);
      for (const [key, v] of Object.entries(raw as Record<string, unknown>)) {
        if (!COMPONENT_KEYS.includes(key as ComponentKey)) throw new ReportInputError(`Unknown part "${key}".`);
        const k = key as ComponentKey;
        if (v === null) {
          if (current[k]) changes.push(`${COMPONENT_LABELS[k]} back to the site's score`);
          delete current[k];
          continue;
        }
        const o = v as { score?: unknown; note?: unknown };
        if (typeof o.score !== "number" || !Number.isInteger(o.score) || o.score < 0 || o.score > 100) throw new ReportInputError(`${COMPONENT_LABELS[k]}: the score must be a whole number from 0 to 100.`);
        const note = typeof o.note === "string" ? o.note.trim() : "";
        if (!note) throw new ReportInputError(`${COMPONENT_LABELS[k]}: say why you changed the score.`);
        if (note.length > MAX_NOTE) throw new ReportInputError(`${COMPONENT_LABELS[k]}: the note can be at most ${MAX_NOTE} characters.`);
        current[k] = { score: o.score, note };
        changes.push(`${COMPONENT_LABELS[k]} set to ${o.score} (${note})`);
      }
      data.overrides = current as unknown as Prisma.InputJsonValue;
    }
  } catch (err) {
    return badInput(res, err);
  }
  await prisma.reportCard.update({ where: { id: card.id }, data });
  if (data.overrides !== undefined) {
    await regradeRound(await prisma.reportRound.findUniqueOrThrow({ where: { id: card.roundId }, include: { cards: true } }));
    if (changes.length) {
      const student = await prisma.user.findUnique({ where: { id: card.userId }, select: { name: true } });
      await audit({ actor: actor(s), action: "report_cards.adjust", targetType: "ReportCard", targetId: card.id, summary: `Report card for ${student?.name ?? "a student"}: ${changes.join("; ")}` });
    }
  }
  const updated = await prisma.reportCard.findUniqueOrThrow({ where: { id: card.id }, include: cardInclude });
  return res.json({ card: cardView(updated) });
});

router.post("/manage/cards/:id/revoke", async (req, res) => {
  const s = await getSessionUser(req);
  if (!s || !can(s, "courses.manage")) return res.status(403).json({ error: "Only admins can revoke a report card." });
  const card = await prisma.reportCard.findUnique({ where: { id: req.params.id }, include: { round: true, user: { select: { name: true } } } });
  if (!card) return res.status(404).json({ error: "Report card not found." });
  if (card.round.status !== "RELEASED") return res.status(409).json({ error: "Only released report cards can be revoked. Change or delete the draft instead." });
  if (card.revokedAt) return res.status(409).json({ error: "This report card is already revoked." });
  const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
  if (!reason || reason.length > MAX_NOTE) return res.status(400).json({ error: `Give a reason of up to ${MAX_NOTE} characters.` });
  await prisma.reportCard.update({ where: { id: card.id }, data: { revokedAt: new Date(), revokeReason: reason } });
  await audit({ actor: actor(s), action: "report_cards.revoke", targetType: "ReportCard", targetId: card.id, summary: `Revoked report card ${card.number} for ${card.user.name}: ${reason}` });
  const updated = await prisma.reportCard.findUniqueOrThrow({ where: { id: card.id }, include: cardInclude });
  return res.json({ card: cardView(updated) });
});

// ---- One card (keep last: /:id matches anything) ---------------------------------------------

router.get("/:id", async (req, res) => {
  const s = await getSessionUser(req);
  if (!s) return res.status(401).json({ error: "Please sign in." });
  const c = await prisma.reportCard.findUnique({ where: { id: req.params.id }, include: cardInclude });
  const notFound = () => res.status(404).json({ error: "Report card not found." });
  if (!c) return notFound();
  if (c.userId === s.id) {
    if (c.round.status !== "RELEASED") return notFound();
    return res.json({ card: cardView(c), access: "student" });
  }
  const access = await accessTo(s, c.courseId);
  if (!access) return notFound();
  return res.json({ card: cardView(c), access });
});

export default router;
