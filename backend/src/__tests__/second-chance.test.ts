import { describe, it, expect, afterAll } from "vitest";
import { prisma } from "@/lib/prisma";
import { createTestStudent, createTestAdmin, cleanupTestData } from "./helpers";

// PRD §4.2: "A second chance... once. That turns a drop-out into a
// finisher instead of a refund." Lifetime, not per-course. Courses are
// self-paced, so it reopens the same course; there's no cohort to move to.
describe("second chance rejoin", () => {
  afterAll(cleanupTestData);

  it("waives the remaining balance, reopens the course, and blocks a second use", async () => {
    const student = await createTestStudent("second-chance");
    const admin = await createTestAdmin("second-chance-admin");

    await student.agent.post("/api/lms/enroll", {
      courseId: "web-dev",
      paymentMethod: "bank",
      paymentPlan: "installment",
      bankReference: "VITEST-2ND-CHANCE"
    });

    const roster = await admin.agent.get("/api/admin/roster");
    const row = roster.body.roster.find((r: { email: string }) => r.email === student.email);
    expect(row.totalDue).toBe(90000);
    // New registrations aren't put in a cohort any more.
    const enr = await prisma.enrollment.findUniqueOrThrow({ where: { id: row.id } });
    expect(enr.cohortId).toBeNull();

    // Partial payment, then dropped.
    await admin.agent.post(`/api/admin/enrollments/${row.id}/payment`, { status: "PARTIAL", amountPaid: 35000 });
    const dropped = await admin.agent.patch(`/api/admin/enrollments/${row.id}/status`, { status: "DROPPED" });
    expect(dropped.status).toBe(200);

    // No body needed (an older screen's targetCohortId is ignored).
    const activate = await admin.agent.post(`/api/admin/enrollments/${row.id}/second-chance`, {});
    expect(activate.status).toBe(200);
    expect(activate.body.waivedAmount).toBe(55000); // 90000 - 35000
    expect(activate.body.enrollment.paymentStatus).toBe("PAID_FULL");
    expect(activate.body.enrollment.amountPaid).toBe(90000);
    expect(activate.body.enrollment.status).toBe("ACTIVE");
    expect(activate.body.enrollment.cohortId).toBeNull();

    // Access is restored — the whole point of a second chance.
    const progress = await student.agent.post("/api/lms/progress", { lessonId: "les-1" });
    expect(progress.status).toBe(200);

    // One-time: a second attempt is rejected.
    const secondAttempt = await admin.agent.post(`/api/admin/enrollments/${row.id}/second-chance`, {});
    expect(secondAttempt.status).toBe(400);
    expect(secondAttempt.body.error).toMatch(/already used/i);
  });
});
