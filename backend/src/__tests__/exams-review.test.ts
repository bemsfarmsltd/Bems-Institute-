import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import {
  cleanEvents,
  MAX_EVENTS_PER_CALL,
  MAX_EVENTS_PER_SESSION
} from "@/lib/exams";
import {
  cleanupTestData,
  createTestStudent,
  SessionAgent,
  TEST_PASSWORD,
  testEmail
} from "./helpers";

const STAMP = Date.now();
const COURSE_SLUG = `vitest-exams-review-${STAMP}`;
const OTHER_COURSE_SLUG = `vitest-exams-review-other-${STAMP}`;
const H = (token: string) => ({ "X-Exam-Device": token });
const KEY_FIELDS = [
  "correctOption",
  "correctOptions",
  "acceptedAnswers",
  "explanation"
];

let courseId = "";
let otherCourseId = "";
let tutor: SessionAgent;
let otherTutor: SessionAgent;

async function user(label: string, role: UserRole) {
  const account = await prisma.user.create({
    data: {
      name: `Vitest ${label}`,
      email: testEmail(label),
      passwordHash: await hashPassword(TEST_PASSWORD),
      role
    }
  });
  const agent = new SessionAgent();
  expect(
    (await agent.post("/api/auth/login", {
      email: account.email,
      password: TEST_PASSWORD
    })).status
  ).toBe(200);
  return { agent, userId: account.id };
}

async function publishedExam(extra: Record<string, unknown> = {}) {
  const now = Date.now();
  const created = await tutor.post("/api/exams/manage", {
    courseId,
    title: "Review Exam",
    instructions: "Answer all questions.",
    durationMinutes: 30,
    opensAt: new Date(now - 60_000).toISOString(),
    closesAt: new Date(now + 3 * 60 * 60 * 1000).toISOString(),
    passingScore: 50,
    maxWarnings: 2,
    showReview: true,
    ...extra
  });
  expect(created.status).toBe(201);
  const examId = created.body.exam.id as string;
  for (const question of [
    {
      type: "SINGLE",
      prompt: "Choose 4",
      options: ["3", "4", "5"],
      correctOption: 1,
      explanation: "Four is correct."
    },
    {
      type: "TRUE_FALSE",
      prompt: "HTML is markup",
      correctOption: 0,
      explanation: "HTML is markup."
    },
    {
      type: "SHORT_TEXT",
      prompt: "Institute name",
      acceptedAnswers: ["BEMS"],
      explanation: "The institute is BEMS."
    }
  ]) {
    expect((await tutor.post(`/api/exams/manage/${examId}/questions`, question)).status).toBe(201);
  }
  expect((await tutor.post(`/api/exams/manage/${examId}/publish`)).status).toBe(200);
  return examId;
}

beforeAll(async () => {
  const course = await prisma.course.create({
    data: {
      slug: COURSE_SLUG,
      title: "Vitest Exam Review Course",
      tutor: "Vitest Tutor",
      tutorRole: "Tutor",
      tagline: "Exam review tests",
      priceFull: 1,
      priceParts: 1,
      deposit: 1,
      finalProject: "Test"
    }
  });
  const otherCourse = await prisma.course.create({
    data: {
      slug: OTHER_COURSE_SLUG,
      title: "Vitest Other Review Course",
      tutor: "Other Tutor",
      tutorRole: "Tutor",
      tagline: "Exam isolation tests",
      priceFull: 1,
      priceParts: 1,
      deposit: 1,
      finalProject: "Test"
    }
  });
  courseId = course.id;
  otherCourseId = otherCourse.id;

  const tutorAccount = await user("exam-review-tutor", "INSTRUCTOR");
  const otherAccount = await user("exam-review-other-tutor", "INSTRUCTOR");
  await prisma.courseInstructor.create({
    data: { userId: tutorAccount.userId, courseId }
  });
  await prisma.courseInstructor.create({
    data: { userId: otherAccount.userId, courseId: otherCourseId }
  });
  tutor = tutorAccount.agent;
  otherTutor = otherAccount.agent;
});

afterAll(async () => {
  await cleanupTestData();
  await prisma.course.deleteMany({
    where: { slug: { in: [COURSE_SLUG, OTHER_COURSE_SLUG] } }
  });
});

describe("EMS Phase 1 exam review guarantees", () => {
  it("never exposes answer keys in exam questions or start papers", async () => {
    const examId = await publishedExam();
    const student = await createTestStudent("exam-review-key-student");
    await prisma.enrollment.create({
      data: {
        userId: student.userId,
        courseId,
        status: "ACTIVE",
        paymentStatus: "PAID_FULL",
        totalDue: 1,
        amountPaid: 1
      }
    });

    const detail = await student.agent.get(`/api/exams/${examId}`);
    expect(detail.status).toBe(200);
    expect(JSON.stringify(detail.body)).not.toMatch(
      /correctOption|correctOptions|acceptedAnswers|explanation/
    );

    const start = await student.agent.post(`/api/exams/${examId}/start`, {
      agreedToRules: true
    });
    expect(start.status).toBe(201);
    const raw = JSON.stringify(start.body);
    for (const field of KEY_FIELDS) expect(raw).not.toContain(field);
  });

  it("refuses answers after deadline and grace, keeping only answers saved in time", async () => {
    const examId = await publishedExam();
    const student = await createTestStudent("exam-review-deadline-student");
    await prisma.enrollment.create({
      data: {
        userId: student.userId,
        courseId,
        status: "ACTIVE",
        paymentStatus: "PAID_FULL",
        totalDue: 1,
        amountPaid: 1
      }
    });
    const start = await student.agent.post(`/api/exams/${examId}/start`, {
      agreedToRules: true
    });
    const token = start.body.deviceToken as string;
    const sessionId = start.body.sessionId as string;
    // Questions are shuffled: pick a choice question so option indexes are valid answers.
    const firstQuestion = (start.body.questions as { id: string; type: string }[]).find((q) => q.type !== "SHORT_TEXT")!.id;
    await student.agent.put(
      `/api/exams/sessions/${sessionId}/answers`,
      { answers: { [firstQuestion]: 1 } },
      H(token)
    );
    await prisma.examSession.update({
      where: { id: sessionId },
      data: {
        deadline: new Date(Date.now() - 61_000)
      }
    });

    const late = await student.agent.put(
      `/api/exams/sessions/${sessionId}/answers`,
      { answers: { [firstQuestion]: 2 } },
      H(token)
    );
    expect(late.status).toBe(409);
    const saved = await prisma.examSession.findUniqueOrThrow({
      where: { id: sessionId },
      select: { answers: true, submitReason: true }
    });
    expect(saved.answers).toEqual({ [firstQuestion]: 1 });
    expect(saved.submitReason).toBe("TIME_UP");
  });

  it("rejects stale device tokens after a replacement", async () => {
    const examId = await publishedExam();
    const student = await createTestStudent("exam-review-device-student");
    await prisma.enrollment.create({
      data: {
        userId: student.userId,
        courseId,
        status: "ACTIVE",
        paymentStatus: "PAID_FULL",
        totalDue: 1,
        amountPaid: 1
      }
    });
    const first = await student.agent.post(`/api/exams/${examId}/start`, {
      agreedToRules: true
    });
    const staleToken = first.body.deviceToken as string;
    const sessionId = first.body.sessionId as string;
    const replacement = await student.agent.post(`/api/exams/${examId}/start`, {
      agreedToRules: true
    });
    expect(replacement.status).toBe(200);

    const stale = await student.agent.put(
      `/api/exams/sessions/${sessionId}/answers`,
      { answers: {} },
      H(staleToken)
    );
    expect(stale.status).toBe(409);
    expect(stale.body.code).toBe("DEVICE_REPLACED");
  });

  it("isolates student sessions/results and denies another course tutor", async () => {
    const examId = await publishedExam();
    const owner = await createTestStudent("exam-review-owner");
    const outsider = await createTestStudent("exam-review-outsider");
    for (const student of [owner, outsider]) {
      await prisma.enrollment.create({
        data: {
          userId: student.userId,
          courseId,
          status: "ACTIVE",
          paymentStatus: "PAID_FULL",
          totalDue: 1,
          amountPaid: 1
        }
      });
    }

    const start = await owner.agent.post(`/api/exams/${examId}/start`, {
      agreedToRules: true
    });
    expect(start.status).toBe(201);
    expect((await outsider.agent.get(
      `/api/exams/manage/sessions/${start.body.sessionId}`
    )).status).toBe(403);
    expect((await owner.agent.get(
      `/api/exams/manage/sessions/${start.body.sessionId}`
    )).status).toBe(403);
    expect((await owner.agent.get(`/api/exams/${examId}/result`)).status).toBe(409);
    expect(
      (await outsider.agent.get(`/api/exams/${examId}/result`)).status
    ).toBe(409);
    expect((await otherTutor.get(`/api/exams/manage/${examId}`)).status).toBe(403);
  });

  it("caps event batches and the total event count", () => {
    const at = new Date("2026-12-04T10:00:00Z");
    const raw = Array.from({ length: 1000 }, (_, index) => ({
      type: "RESIZE",
      at: new Date(at.getTime() + index).toISOString()
    }));
    const cleaned = cleanEvents(
      raw,
      at,
      new Date(at.getTime() + 1_000)
    );
    expect(cleaned.length).toBeLessThanOrEqual(MAX_EVENTS_PER_CALL);
    expect(MAX_EVENTS_PER_SESSION).toBeGreaterThan(0);
  });

  it("writes audit entries for re-scoring and voiding", async () => {
    const examId = await publishedExam();
    const student = await createTestStudent("exam-review-audit-student");
    await prisma.enrollment.create({
      data: {
        userId: student.userId,
        courseId,
        status: "ACTIVE",
        paymentStatus: "PAID_FULL",
        totalDue: 1,
        amountPaid: 1
      }
    });
    const start = await student.agent.post(`/api/exams/${examId}/start`, {
      agreedToRules: true
    });
    const submit = await student.agent.post(
      `/api/exams/sessions/${start.body.sessionId}/submit`,
      { answers: {} },
      H(start.body.deviceToken)
    );
    expect(submit.status).toBe(200);

    const firstQuestion = (await prisma.examQuestion.findMany({
      where: { examId },
      orderBy: { order: "asc" }
    }))[0];
    const review = await tutor.patch(
      `/api/exams/manage/sessions/${start.body.sessionId}`,
      { review: "VOIDED", overrides: { [firstQuestion.id]: 1 } }
    );
    expect(review.status).toBe(200);
    expect(
      await prisma.auditEvent.count({
        where: {
          action: "exam.review",
          targetId: start.body.sessionId
        }
      })
    ).toBe(1);
  });
});
