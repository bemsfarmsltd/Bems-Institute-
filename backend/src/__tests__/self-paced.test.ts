import { describe, it, expect, afterAll, beforeAll } from "vitest";
import type { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { coursePace } from "@/lib/my-space";
import { createTestAdmin, createTestStudent, cleanupTestData, SessionAgent, TEST_PASSWORD, testEmail } from "./helpers";

// Courses are self-paced (Udemy/Coursera style): catalogue card figures,
// editable course details and free previews, dashboard targets on the
// settings row, and a pace estimate instead of a cohort countdown.

const SLUG = `vitest-self-paced-${Date.now()}`;
let courseId = "";
let previewLessonId = "";
let lockedLessonId = "";

async function staff(label: string, role: UserRole) {
  const email = testEmail(label);
  await prisma.user.create({ data: { name: `Vitest ${label}`, email, passwordHash: await hashPassword(TEST_PASSWORD), role } });
  const agent = new SessionAgent();
  expect((await agent.post("/api/auth/login", { email, password: TEST_PASSWORD })).status).toBe(200);
  return agent;
}

beforeAll(async () => {
  const course = await prisma.course.create({
    data: {
      slug: SLUG, title: "Vitest Self-Paced", tutor: "Vitest Tutor", tutorRole: "Tutor", tagline: "For tests",
      priceFull: 50000, priceParts: 60000, deposit: 20000, finalProject: "Test project", level: "Intermediate",
      modules: {
        create: {
          title: "Module 1", order: 1,
          lessons: {
            create: [
              { title: "Welcome", slug: "welcome", description: "Intro", duration: "10:00", order: 1, isFreePreview: true, videoUrl: "preview-video" },
              { title: "Deep dive", slug: "deep-dive", description: "Paid", duration: "1:05:00", order: 2, videoUrl: "paid-video" }
            ]
          }
        }
      }
    },
    include: { modules: { include: { lessons: true } } }
  });
  courseId = course.id;
  previewLessonId = course.modules[0].lessons.find((l) => l.slug === "welcome")!.id;
  lockedLessonId = course.modules[0].lessons.find((l) => l.slug === "deep-dive")!.id;
});

afterAll(async () => {
  await cleanupTestData();
  await prisma.course.deleteMany({ where: { slug: SLUG } });
});

describe("catalogue", () => {
  it("shows level and card figures, and only preview videos to visitors", async () => {
    const student = await createTestStudent("sp-catalog-student");
    const other = await createTestStudent("sp-catalog-other");
    await prisma.enrollment.create({ data: { userId: student.userId, courseId, status: "ACTIVE", paymentStatus: "PAID_FULL", totalDue: 50000, amountPaid: 50000 } });
    await prisma.enrollment.create({ data: { userId: other.userId, courseId, status: "PENDING", paymentStatus: "PENDING", totalDue: 50000 } });
    await prisma.review.create({ data: { userId: student.userId, courseId, rating: 4 } });
    await prisma.review.create({ data: { userId: other.userId, courseId, rating: 5 } });

    const res = await new SessionAgent().get("/api/lms/catalog");
    expect(res.status).toBe(200);
    const c = res.body.courses.find((x: { slug: string }) => x.slug === SLUG);
    expect(c.level).toBe("Intermediate");
    // Only confirmed students count; a pending registration doesn't.
    expect(c.stats).toEqual({ lessons: 2, previewLessons: 1, totalMinutes: 75, students: 1, rating: { average: 4.5, count: 2 } });
    const lessons = c.modules[0].lessons;
    expect(lessons.find((l: { id: string }) => l.id === previewLessonId).videoUrl).toBe("preview-video");
    expect(lessons.find((l: { id: string }) => l.id === lockedLessonId).videoUrl).toBe("");
  });
});

describe("editing course details and previews", () => {
  it("lets admins edit details (validated, audited); others can't", async () => {
    const admin = await createTestAdmin("sp-edit-admin");
    const finance = await staff("sp-edit-finance", "FINANCE");
    expect((await finance.patch(`/api/admin/courses/${courseId}`, { tagline: "x" })).status).toBe(403);

    expect((await admin.agent.patch(`/api/admin/courses/${courseId}`, { level: "Expert" })).status).toBe(400);
    expect((await admin.agent.patch(`/api/admin/courses/${courseId}`, { title: "  " })).status).toBe(400);
    expect((await admin.agent.patch(`/api/admin/courses/${courseId}`, { deposit: 70000 })).status).toBe(400);
    expect((await admin.agent.patch(`/api/admin/courses/${courseId}`, { priceFull: 1.5 })).status).toBe(400);
    expect((await admin.agent.patch(`/api/admin/courses/${courseId}`, {})).status).toBe(400);
    expect((await admin.agent.patch(`/api/admin/courses/nope`, { tagline: "x" })).status).toBe(404);

    const ok = await admin.agent.patch(`/api/admin/courses/${courseId}`, { tagline: "  Learn at your pace  ", level: "Advanced", priceFull: 55000 });
    expect(ok.status).toBe(200);
    expect(ok.body.course).toMatchObject({ tagline: "Learn at your pace", level: "Advanced", priceFull: 55000 });
    const event = await prisma.auditEvent.findFirst({ where: { action: "course.updated", targetId: courseId }, orderBy: { createdAt: "desc" } });
    expect(event?.details).toMatchObject({ fields: ["tagline", "level", "priceFull"], before: { priceFull: 50000 }, after: { priceFull: 55000 } });
  });

  it("lets admins set or clear the tutor's photo, shown in the catalogue", async () => {
    const admin = await createTestAdmin("sp-photo-admin");
    for (const bad of ["javascript:alert(1)", "http://example.com/a.jpg", "//evil.example/a.jpg", "photo.jpg", "/" + "a".repeat(500)]) {
      expect((await admin.agent.patch(`/api/admin/courses/${courseId}`, { tutorPhotoUrl: bad })).status).toBe(400);
    }
    const set = await admin.agent.patch(`/api/admin/courses/${courseId}`, { tutorPhotoUrl: " /images/tutors/victor.webp " });
    expect(set.status).toBe(200);
    expect(set.body.course.tutorPhotoUrl).toBe("/images/tutors/victor.webp");
    const catalog = await new SessionAgent().get("/api/lms/catalog");
    expect(catalog.body.courses.find((x: { slug: string }) => x.slug === SLUG).tutorPhotoUrl).toBe("/images/tutors/victor.webp");
    expect((await admin.agent.patch(`/api/admin/courses/${courseId}`, { tutorPhotoUrl: "https://res.cloudinary.com/x/t.jpg" })).body.course.tutorPhotoUrl).toBe("https://res.cloudinary.com/x/t.jpg");
    const cleared = await admin.agent.patch(`/api/admin/courses/${courseId}`, { tutorPhotoUrl: "" });
    expect(cleared.body.course.tutorPhotoUrl).toBeNull();
  });

  it("lets admins choose free preview lessons", async () => {
    const admin = await createTestAdmin("sp-preview-admin");
    const finance = await staff("sp-preview-finance", "FINANCE");
    expect((await finance.patch(`/api/admin/lessons/${lockedLessonId}`, { isFreePreview: true })).status).toBe(403);
    expect((await admin.agent.patch(`/api/admin/lessons/${lockedLessonId}`, { isFreePreview: "yes" })).status).toBe(400);
    expect((await admin.agent.patch(`/api/admin/lessons/nope`, { isFreePreview: true })).status).toBe(404);

    const on = await admin.agent.patch(`/api/admin/lessons/${lockedLessonId}`, { isFreePreview: true });
    expect(on.status).toBe(200);
    expect(on.body.lesson.isFreePreview).toBe(true);
    const visitor = await new SessionAgent().get("/api/lms/catalog");
    const lesson = visitor.body.courses.find((x: { slug: string }) => x.slug === SLUG).modules[0].lessons.find((l: { id: string }) => l.id === lockedLessonId);
    expect(lesson.videoUrl).toBe("paid-video");
    expect(await prisma.auditEvent.count({ where: { action: "lesson.preview_changed", targetId: lockedLessonId } })).toBe(1);
    await admin.agent.patch(`/api/admin/lessons/${lockedLessonId}`, { isFreePreview: false });
  });
});

describe("dashboard targets", () => {
  it("live on the settings row; /targets and the old /cohort both save them", async () => {
    const admin = await createTestAdmin("sp-targets-admin");
    const before = await prisma.siteSettings.findUnique({ where: { id: "singleton" } });
    try {
      const mgmt = await staff("sp-targets-mgmt", "MANAGEMENT");
      expect((await mgmt.patch("/api/admin/targets", { targetStudents: 5 })).status).toBe(403);
      expect((await admin.agent.patch("/api/admin/targets", { targetRevenue: -1 })).status).toBe(400);

      const saved = await admin.agent.patch("/api/admin/targets", { targetStudents: 120, targetRevenue: 9000000 });
      expect(saved.status).toBe(200);
      expect(saved.body.targets).toMatchObject({ targetStudents: 120, targetRevenue: 9000000 });
      expect((await admin.agent.patch("/api/admin/cohort", { estimatedAdViews: 4000 })).body.cohort).toMatchObject({ estimatedAdViews: 4000, targetStudents: 120 });

      const analytics = await admin.agent.get("/api/admin/analytics");
      expect(analytics.body).toMatchObject({ targetStudents: 120, targetRevenue: 9000000, estimatedAdViews: 4000 });
    } finally {
      if (before) {
        await prisma.siteSettings.update({ where: { id: "singleton" }, data: { targetStudents: before.targetStudents, targetRevenue: before.targetRevenue, estimatedAdViews: before.estimatedAdViews } });
      }
    }
  });
});

describe("pace instead of a cohort countdown", () => {
  it("works out lesson time left and weeks to finish at the student's weekly hours", () => {
    const now = new Date("2026-12-01T10:00:00Z");
    const enrolledAt = new Date("2026-11-01T10:00:00Z");
    const lessons = [
      { id: "a", duration: "30:00" },
      { id: "b", duration: "1:30:00" },
      { id: "c", duration: "4:00:00" }
    ];
    const pace = coursePace(lessons, new Set(["a"]), 2, enrolledAt, now);
    expect(pace).toMatchObject({ minutesLeft: 330, weeklyHours: 2, weeksLeft: 3 });
    expect(pace.finishBy?.toISOString()).toBe("2026-12-22T10:00:00.000Z");
    // No weekly hours given, or nothing left: no estimate.
    expect(coursePace(lessons, new Set(), null, enrolledAt, now)).toMatchObject({ minutesLeft: 360, weeksLeft: null, finishBy: null });
    expect(coursePace(lessons, new Set(["a", "b", "c"]), 5, enrolledAt, now)).toMatchObject({ minutesLeft: 0, weeksLeft: null });
  });

  it("My Space has pace and no cohort; classmates' goals cover the whole course", async () => {
    const me = await createTestStudent("sp-space-me");
    const mate = await createTestStudent("sp-space-mate");
    const pending = await createTestStudent("sp-space-pending");
    await prisma.learningProfile.create({ data: { userId: me.userId, weeklyHours: 1, onboardedAt: new Date() } });
    await prisma.enrollment.create({ data: { userId: me.userId, courseId, status: "ACTIVE", paymentStatus: "PAID_FULL", totalDue: 1, amountPaid: 1, goalStatement: "My goal" } });
    await prisma.enrollment.create({ data: { userId: mate.userId, courseId, status: "ACTIVE", paymentStatus: "PAID_FULL", totalDue: 1, amountPaid: 1, goalStatement: "Mate goal" } });
    await prisma.enrollment.create({ data: { userId: pending.userId, courseId, status: "PENDING", paymentStatus: "PENDING", totalDue: 1, goalStatement: "Not confirmed yet" } });

    const space = await me.agent.get("/api/lms/my-space");
    expect(space.status).toBe(200);
    const c = space.body.courses.find((x: { courseId: string }) => x.courseId === courseId);
    expect(c.cohort).toBeNull();
    expect(c.pace).toMatchObject({ minutesLeft: 75, weeklyHours: 1, weeksLeft: 2 });

    const goals = (await me.agent.get(`/api/lms/class-goals?courseId=${courseId}`)).body.goals.map((g: { goalStatement: string }) => g.goalStatement);
    expect(goals).toEqual(expect.arrayContaining(["My goal", "Mate goal"]));
    expect(goals).not.toContain("Not confirmed yet");
  });
});
