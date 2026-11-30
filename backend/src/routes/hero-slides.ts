import { Router } from "express";
import type { HeroSlide } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/api-auth";
import { can } from "@/lib/permissions";
import { audit } from "@/lib/audit";

// Home page hero carousel. Public: the active slides in order. Admins
// (settings.manage): add, edit, reorder, switch off, delete.
// See TASKS.md "Hero carousel API".
export const publicHeroRouter = Router();
export const adminHeroRouter = Router();

export const MAX_ACTIVE_SLIDES = 6;

class SlideInputError extends Error {}

/** A path on this site ("/courses", "/images/hero/a.webp", "/#pricing") or a full https link. */
function siteOrHttps(v: string, field: string): string {
  if (v.startsWith("/") && !v.startsWith("//")) return v;
  try {
    if (new URL(v).protocol === "https:") return v;
  } catch {
    // fall through
  }
  throw new SlideInputError(`${field} must be a path on this site (starting with /) or a full https:// link.`);
}

function text(v: unknown, field: string, max: number, required: boolean): string | null {
  const s = typeof v === "string" ? v.trim() : "";
  if (required && !s) throw new SlideInputError(`${field} is required.`);
  if (s.length > max) throw new SlideInputError(`${field} must be ${max} characters or fewer.`);
  return s || null;
}

/** Validates the fields present (all required when creating). */
function parseSlide(body: Record<string, unknown>, creating: boolean) {
  const out: Partial<Pick<HeroSlide, "title" | "subtitle" | "imageUrl" | "imageAlt" | "ctaLabel" | "ctaHref" | "active">> = {};
  const has = (k: string) => creating || body[k] !== undefined;
  if (has("title")) out.title = text(body.title, "title", 80, true)!;
  if (has("subtitle")) out.subtitle = text(body.subtitle, "subtitle", 200, false);
  if (has("imageUrl")) out.imageUrl = siteOrHttps(text(body.imageUrl, "imageUrl", 500, true)!, "imageUrl");
  if (has("imageAlt")) out.imageAlt = text(body.imageAlt, "imageAlt (a description of the image)", 150, true)!;
  if (has("ctaLabel")) out.ctaLabel = text(body.ctaLabel, "ctaLabel", 40, false);
  if (has("ctaHref")) {
    const href = text(body.ctaHref, "ctaHref", 500, false);
    out.ctaHref = href ? siteOrHttps(href, "ctaHref") : null;
  }
  if (body.active !== undefined) {
    if (typeof body.active !== "boolean") throw new SlideInputError("active must be true or false.");
    out.active = body.active;
  }
  return out;
}

function slideView(s: HeroSlide) {
  return { id: s.id, title: s.title, subtitle: s.subtitle, imageUrl: s.imageUrl, imageAlt: s.imageAlt, ctaLabel: s.ctaLabel, ctaHref: s.ctaHref, order: s.order, active: s.active };
}

const ordered = { orderBy: [{ order: "asc" as const }, { createdAt: "asc" as const }] };

publicHeroRouter.get("/hero-slides", async (_req, res) => {
  const slides = await prisma.heroSlide.findMany({ where: { active: true }, ...ordered, take: MAX_ACTIVE_SLIDES });
  return res.json({ slides: slides.map(slideView) });
});

async function requireAdmin(req: Parameters<typeof getSessionUser>[0]) {
  const session = await getSessionUser(req);
  return session && can(session, "settings.manage") ? session : null;
}

adminHeroRouter.get("/hero-slides", async (req, res) => {
  if (!(await requireAdmin(req))) return res.status(403).json({ error: "You don't have access to this." });
  const slides = await prisma.heroSlide.findMany(ordered);
  return res.json({ slides: slides.map(slideView), maxActive: MAX_ACTIVE_SLIDES });
});

const tooMany = () => `At most ${MAX_ACTIVE_SLIDES} slides can be shown. Switch one off first.`;

adminHeroRouter.post("/hero-slides", async (req, res) => {
  const session = await requireAdmin(req);
  if (!session) return res.status(403).json({ error: "You don't have access to this." });
  let data;
  try {
    data = parseSlide(req.body ?? {}, true);
  } catch (err) {
    if (err instanceof SlideInputError) return res.status(400).json({ error: err.message });
    throw err;
  }
  const active = data.active ?? true;
  if (active && (await prisma.heroSlide.count({ where: { active: true } })) >= MAX_ACTIVE_SLIDES) return res.status(400).json({ error: tooMany() });
  const last = await prisma.heroSlide.aggregate({ _max: { order: true } });
  const slide = await prisma.heroSlide.create({ data: { ...(data as Required<typeof data>), active, order: (last._max.order ?? 0) + 1 } });
  await audit({ actor: session, action: "hero.slide_added", targetType: "settings", targetId: slide.id, summary: `Hero slide added: ${slide.title}` });
  return res.json({ slide: slideView(slide) });
});

adminHeroRouter.patch("/hero-slides/:id", async (req, res) => {
  const session = await requireAdmin(req);
  if (!session) return res.status(403).json({ error: "You don't have access to this." });
  let data;
  try {
    data = parseSlide(req.body ?? {}, false);
  } catch (err) {
    if (err instanceof SlideInputError) return res.status(400).json({ error: err.message });
    throw err;
  }
  if (Object.keys(data).length === 0) return res.status(400).json({ error: "Nothing to change." });
  const existing = await prisma.heroSlide.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: "Slide not found." });
  if (data.active && !existing.active && (await prisma.heroSlide.count({ where: { active: true } })) >= MAX_ACTIVE_SLIDES) {
    return res.status(400).json({ error: tooMany() });
  }
  const slide = await prisma.heroSlide.update({ where: { id: existing.id }, data });
  await audit({ actor: session, action: "hero.slide_updated", targetType: "settings", targetId: slide.id, summary: `Hero slide updated: ${slide.title}`, details: { fields: Object.keys(data) } });
  return res.json({ slide: slideView(slide) });
});

adminHeroRouter.delete("/hero-slides/:id", async (req, res) => {
  const session = await requireAdmin(req);
  if (!session) return res.status(403).json({ error: "You don't have access to this." });
  const existing = await prisma.heroSlide.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: "Slide not found." });
  await prisma.heroSlide.delete({ where: { id: existing.id } });
  await audit({ actor: session, action: "hero.slide_deleted", targetType: "settings", targetId: existing.id, summary: `Hero slide deleted: ${existing.title}` });
  return res.json({ ok: true });
});

// Every slide id once, in the order to show them.
adminHeroRouter.put("/hero-slides/order", async (req, res) => {
  const session = await requireAdmin(req);
  if (!session) return res.status(403).json({ error: "You don't have access to this." });
  const all = await prisma.heroSlide.findMany({ select: { id: true } });
  const ids: unknown = req.body?.slideIds;
  const current = new Set(all.map((s) => s.id));
  if (!Array.isArray(ids) || ids.length !== current.size || new Set(ids).size !== ids.length || !ids.every((id) => typeof id === "string" && current.has(id))) {
    return res.status(400).json({ error: "slideIds must list every slide exactly once." });
  }
  await prisma.$transaction(ids.map((id, i) => prisma.heroSlide.update({ where: { id: id as string }, data: { order: i + 1 } })));
  const slides = await prisma.heroSlide.findMany(ordered);
  return res.json({ slides: slides.map(slideView) });
});
