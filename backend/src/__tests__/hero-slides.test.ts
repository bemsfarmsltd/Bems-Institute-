import { describe, it, expect, afterAll } from "vitest";
import type { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { createTestAdmin, cleanupTestData, SessionAgent, TEST_PASSWORD, testEmail } from "./helpers";

// The starting slides come from the migration; tests add their own and
// put everything back afterwards.
const created: string[] = [];

afterAll(async () => {
  await prisma.heroSlide.deleteMany({ where: { id: { in: created } } });
  await cleanupTestData();
});

async function staff(label: string, role: UserRole) {
  const email = testEmail(label);
  await prisma.user.create({ data: { name: `Vitest ${label}`, email, passwordHash: await hashPassword(TEST_PASSWORD), role } });
  const agent = new SessionAgent();
  expect((await agent.post("/api/auth/login", { email, password: TEST_PASSWORD })).status).toBe(200);
  return agent;
}

describe("hero carousel", () => {
  it("lists active slides in order for everyone", async () => {
    const res = await new SessionAgent().get("/api/settings/hero-slides");
    expect(res.status).toBe(200);
    expect(res.body.slides.length).toBeGreaterThanOrEqual(1);
    expect(res.body.slides.length).toBeLessThanOrEqual(6);
    const orders = res.body.slides.map((s: { order: number }) => s.order);
    expect([...orders].sort((a, b) => a - b)).toEqual(orders);
    expect(res.body.slides.every((s: { active: boolean; imageAlt: string }) => s.active && s.imageAlt)).toBe(true);
  });

  it("lets admins add, edit, reorder, switch off and delete slides (validated, audited)", async () => {
    const admin = await createTestAdmin("hero-admin");
    const mgmt = await staff("hero-mgmt", "MANAGEMENT");
    expect((await mgmt.get("/api/admin/hero-slides")).status).toBe(403);
    expect((await mgmt.post("/api/admin/hero-slides", { title: "x" })).status).toBe(403);

    const bad = [
      { imageUrl: "/images/hero/x.webp", imageAlt: "Alt" },
      { title: "T", imageUrl: "javascript:alert(1)", imageAlt: "Alt" },
      { title: "T", imageUrl: "//evil.example/x.png", imageAlt: "Alt" },
      { title: "T", imageUrl: "http://example.com/x.png", imageAlt: "Alt" },
      { title: "T", imageUrl: "/images/hero/x.webp" },
      { title: "T", imageUrl: "/images/hero/x.webp", imageAlt: "Alt", ctaHref: "ftp://x" },
      { title: "x".repeat(81), imageUrl: "/images/hero/x.webp", imageAlt: "Alt" }
    ];
    for (const b of bad) expect((await admin.agent.post("/api/admin/hero-slides", b)).status, JSON.stringify(b)).toBe(400);

    // Switched off, so the 6-slide limit doesn't get in the way.
    const add = await admin.agent.post("/api/admin/hero-slides", { title: "Vitest slide", subtitle: "Sub", imageUrl: "https://cdn.example.com/a.webp", imageAlt: "A laptop", ctaLabel: "Go", ctaHref: "/courses", active: false });
    expect(add.status).toBe(200);
    created.push(add.body.slide.id);
    expect(add.body.slide).toMatchObject({ title: "Vitest slide", active: false, ctaHref: "/courses" });
    expect((await new SessionAgent().get("/api/settings/hero-slides")).body.slides.map((s: { id: string }) => s.id)).not.toContain(add.body.slide.id);

    const edit = await admin.agent.patch(`/api/admin/hero-slides/${add.body.slide.id}`, { title: "Vitest slide edited", ctaHref: "" });
    expect(edit.body.slide).toMatchObject({ title: "Vitest slide edited", ctaHref: null });
    expect((await admin.agent.patch(`/api/admin/hero-slides/${add.body.slide.id}`, {})).status).toBe(400);
    expect((await admin.agent.patch(`/api/admin/hero-slides/nope`, { title: "x" })).status).toBe(404);

    // Turning on a 7th active slide is refused.
    const activeCount = await prisma.heroSlide.count({ where: { active: true } });
    const fillers: string[] = [];
    for (let i = activeCount; i < 6; i++) {
      const f = await admin.agent.post("/api/admin/hero-slides", { title: `Vitest filler ${i}`, imageUrl: "/images/hero/hero-1.webp", imageAlt: "Filler" });
      expect(f.status).toBe(200);
      fillers.push(f.body.slide.id);
      created.push(f.body.slide.id);
    }
    const seventh = await admin.agent.patch(`/api/admin/hero-slides/${add.body.slide.id}`, { active: true });
    expect(seventh.status).toBe(400);
    expect(seventh.body.error).toMatch(/At most 6/);
    for (const id of fillers) expect((await admin.agent.delete(`/api/admin/hero-slides/${id}`)).status).toBe(200);

    const all = (await admin.agent.get("/api/admin/hero-slides")).body.slides.map((s: { id: string }) => s.id);
    expect((await admin.agent.put("/api/admin/hero-slides/order", { slideIds: all.slice(1) })).status).toBe(400);
    const reordered = await admin.agent.put("/api/admin/hero-slides/order", { slideIds: [add.body.slide.id, ...all.filter((id: string) => id !== add.body.slide.id)] });
    expect(reordered.body.slides[0].id).toBe(add.body.slide.id);
    // Put the starting order back for anything else that reads it.
    await admin.agent.put("/api/admin/hero-slides/order", { slideIds: all });

    expect((await admin.agent.delete(`/api/admin/hero-slides/${add.body.slide.id}`)).status).toBe(200);
    expect(await prisma.auditEvent.count({ where: { action: { startsWith: "hero.slide_" }, targetId: add.body.slide.id } })).toBe(3);
  });
});
