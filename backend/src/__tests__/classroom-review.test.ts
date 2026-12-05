import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { generateKeyPairSync } from "crypto";
import { prisma } from "@/lib/prisma";
import { resetMeetToken } from "@/lib/google-meet";
import {
  cleanupTestData,
  createTestStudent,
  SessionAgent,
  TEST_PASSWORD
} from "./helpers";

const SLUG = `vitest-classroom-review-${Date.now()}`;
const MINUTE = 60_000;

let courseId = "";
let tutor: SessionAgent;
let tutorId = "";
let outsiderTutor: SessionAgent;
let confirmed: Array<{ agent: SessionAgent; userId: string; email: string }> = [];
let unpaid: { agent: SessionAgent; userId: string };
let pending: { agent: SessionAgent; userId: string };

async function createEnrolledStudent(label: string, access: "paid" | "unpaid" | "pending") {
  const student = await createTestStudent(label);
  const status = access === "pending" ? "PENDING" : "ACTIVE";
  const paymentStatus = access === "paid" ? "PAID_FULL" : "PENDING";
  await prisma.enrollment.create({
    data: {
      userId: student.userId,
      courseId,
      status,
      paymentStatus,
      amountPaid: paymentStatus === "PAID_FULL" ? 1 : 0,
      totalDue: 1
    }
  });
  return student;
}

async function makeSession(title: string, scheduledAt: Date, extra: Record<string, unknown> = {}) {
  return prisma.liveSession.create({
    data: {
      courseId,
      title,
      scheduledAt,
      meetingUrl: "https://meet.example.test/classroom-review",
      ...extra
    } as never
  });
}

beforeAll(async () => {
  const course = await prisma.course.create({
    data: {
      slug: SLUG,
      title: `Review Classroom ${SLUG}`,
      tutor: "Review Tutor",
      tutorRole: "Tutor",
      tagline: "Test-only classroom",
      priceFull: 1,
      priceParts: 1,
      deposit: 1,
      finalProject: "Test"
    }
  });
  courseId = course.id;

  const tutorUser = await createTestStudent("classroom-review-tutor");
  tutorId = tutorUser.userId;
  await prisma.user.update({
    where: { id: tutorId },
    data: { role: "INSTRUCTOR" }
  });
  tutor = new SessionAgent();
  await tutor.post("/api/auth/login", {
    email: tutorUser.email,
    password: TEST_PASSWORD
  });
  await prisma.courseInstructor.create({ data: { userId: tutorId, courseId } });

  const outside = await createTestStudent("classroom-review-outside-tutor");
  await prisma.user.update({
    where: { id: outside.userId },
    data: { role: "INSTRUCTOR" }
  });
  outsiderTutor = new SessionAgent();
  await outsiderTutor.post("/api/auth/login", {
    email: outside.email,
    password: TEST_PASSWORD
  });

  confirmed = [
    await createEnrolledStudent("classroom-review-ada", "paid"),
    await createEnrolledStudent("classroom-review-bola", "paid"),
    await createEnrolledStudent("classroom-review-chidi", "paid")
  ];
  unpaid = await createEnrolledStudent("classroom-review-unpaid", "unpaid");
  pending = await createEnrolledStudent("classroom-review-pending", "pending");

  for (const student of confirmed.slice(0, 2)) {
    await prisma.user.update({
      where: { id: student.userId },
      data: { phone: "+2348000000000" }
    });
  }
});

beforeEach(async () => {
  await prisma.classPost.deleteMany({ where: { courseId } });
  await prisma.classMaterial.deleteMany({ where: { courseId } });
  await prisma.classSeen.deleteMany({ where: { courseId } });
  await prisma.liveSession.deleteMany({ where: { courseId } });
  await prisma.notification.deleteMany({
    where: {
      userId: { in: confirmed.map((student) => student.userId) },
      category: "ATTENDANCE"
    }
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  delete process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  delete process.env.GOOGLE_MEET_ORGANIZER;
  resetMeetToken();
});

afterAll(async () => {
  await prisma.siteSettings.updateMany({
    data: { googleLastError: null, googleLastSyncAt: null }
  });
  await cleanupTestData();
  await prisma.course.deleteMany({ where: { id: courseId } });
});

describe("classroom access and privacy", () => {
  it("allows only confirmed paid students and assigned tutors", async () => {
    expect((await confirmed[0].agent.get(`/api/classroom/${SLUG}`)).status).toBe(200);
    expect((await tutor.get(`/api/classroom/${SLUG}`)).status).toBe(200);
    expect((await unpaid.agent.get(`/api/classroom/${SLUG}`)).status).toBe(403);
    expect((await pending.agent.get(`/api/classroom/${SLUG}`)).status).toBe(403);
    expect((await outsiderTutor.get(`/api/classroom/${SLUG}`)).status).toBe(403);

    for (const route of ["posts", "materials", "people", "sessions", "attendance/mine"]) {
      expect(
        (await unpaid.agent.get(`/api/classroom/${SLUG}/${route}`)).status,
        route
      ).toBe(403);
      expect(
        (await pending.agent.get(`/api/classroom/${SLUG}/${route}`)).status,
        route
      ).toBe(403);
    }
  });

  it("never exposes a join URL before the window or to non-members", async () => {
    const live = await makeSession(
      "Review upcoming",
      new Date(Date.now() + 30 * MINUTE)
    );
    const response = await confirmed[0].agent.get(`/api/classroom/${SLUG}/sessions`);
    expect(response.status).toBe(200);
    expect(JSON.stringify(response.body)).not.toContain(live.meetingUrl);
    expect(response.body.upcoming[0]).toMatchObject({
      id: live.id,
      canJoin: false,
      hasLink: true
    });
    expect(
      (await confirmed[0].agent.post(`/api/classroom/sessions/${live.id}/join`, {})).status
    ).toBe(409);
    expect(
      (await unpaid.agent.post(`/api/classroom/sessions/${live.id}/join`, {})).status
    ).toBe(403);
    expect(
      (await outsiderTutor.post(`/api/classroom/sessions/${live.id}/join`, {})).status
    ).toBe(403);

    await prisma.liveSession.update({
      where: { id: live.id },
      data: { scheduledAt: new Date(Date.now() + 10 * MINUTE) }
    });
    expect(
      (await confirmed[0].agent.post(`/api/classroom/sessions/${live.id}/join`, {})).body.url
    ).toBe(live.meetingUrl);
  });

  it("returns only short student names and no contact details in People", async () => {
    await prisma.user.update({
      where: { id: confirmed[0].userId },
      data: { name: "Ada Okafor", phone: "+2348000000001" }
    });
    await prisma.user.update({
      where: { id: confirmed[1].userId },
      data: { name: "Bola Adeyemi Johnson", phone: "+2348000000002" }
    });
    const response = await confirmed[0].agent.get(`/api/classroom/${SLUG}/people`);
    expect(response.status).toBe(200);
    expect(response.body.count).toBe(3);
    expect(response.body.classmates.map((person: { name: string }) => person.name).sort()).toEqual([
      "Ada O.",
      "Bola J.",
      "Vitest C."
    ]);
    const serialized = JSON.stringify(response.body);
    expect(serialized).not.toContain("@example.com");
    expect(serialized).not.toContain("+234");
    expect(serialized).not.toContain("Okafor");
    expect(serialized).not.toContain("Adeyemi");
  });
});

describe("classroom interactions", () => {
  it("limits each student's comments to ten per minute", async () => {
    const post = await tutor.post(`/api/classroom/${SLUG}/posts`, {
      body: "Rate-limit target",
      notify: false
    });
    expect(post.status).toBe(200);
    for (let count = 0; count < 10; count++) {
      expect(
        (await confirmed[0].agent.post(
          `/api/classroom/posts/${post.body.post.id}/comments`,
          { body: `Comment ${count}` }
        )).status
      ).toBe(200);
    }
    expect(
      (await confirmed[0].agent.post(
        `/api/classroom/posts/${post.body.post.id}/comments`,
        { body: "One too many" }
      )).status
    ).toBe(429);
  });

  it("accepts only clear Meet suggestions and runs the existing consecutive-absence rule", async () => {
    const history = await makeSession(
      "Earlier absence",
      new Date(Date.now() - 4 * 60 * MINUTE)
    );
    await prisma.attendanceRecord.create({
      data: {
        sessionId: history.id,
        userId: confirmed[2].userId,
        present: false
      }
    });
    const current = await makeSession(
      "Meet suggestions",
      new Date(Date.now() - 2 * 60 * MINUTE),
      {
        durationMinutes: 60,
        meetProvider: "GOOGLE_MEET",
        meetSpace: "spaces/review-classroom",
        attendanceSyncedAt: new Date()
      }
    );
    await prisma.classJoin.createMany({
      data: [
        { sessionId: current.id, userId: confirmed[0].userId },
        { sessionId: current.id, userId: confirmed[1].userId }
      ]
    });
    await prisma.meetParticipant.createMany({
      data: [
        {
          sessionId: current.id,
          participant: "conferenceRecords/review/participants/ada",
          displayName: "Ada Okafor",
          minutes: 45,
          matchedUserId: confirmed[0].userId
        },
        {
          sessionId: current.id,
          participant: "conferenceRecords/review/participants/unknown",
          displayName: "Unknown device",
          minutes: 55
        }
      ]
    });

    const suggestions = await tutor.get(
      `/api/classroom/sessions/${current.id}/attendance-suggestions`
    );
    const row = (index: number) =>
      suggestions.body.rows.find(
        (item: { student: { id: string } }) =>
          item.student.id === confirmed[index].userId
      );
    expect(row(0)).toMatchObject({
      joinedViaSite: true,
      meetMinutes: 45,
      suggestion: "present"
    });
    expect(row(1)).toMatchObject({
      joinedViaSite: true,
      meetMinutes: null,
      suggestion: "unknown"
    });
    expect(row(2)).toMatchObject({
      joinedViaSite: false,
      meetMinutes: null,
      suggestion: "absent"
    });

    const accepted = await tutor.post(
      `/api/classroom/sessions/${current.id}/attendance/accept`,
      {}
    );
    expect(accepted.body).toMatchObject({ marked: 2, leftUnmarked: 1 });
    expect(
      await prisma.attendanceRecord.findUnique({
        where: {
          sessionId_userId: {
            sessionId: current.id,
            userId: confirmed[0].userId
          }
        }
      })
    ).toMatchObject({ present: true, source: "MEET_SUGGESTION", minutes: 45 });
    expect(
      await prisma.attendanceRecord.findUnique({
        where: {
          sessionId_userId: {
            sessionId: current.id,
            userId: confirmed[2].userId
          }
        }
      })
    ).toMatchObject({ present: false, source: "MEET_SUGGESTION" });

    await vi.waitFor(async () => {
      expect(
        await prisma.notification.count({
          where: {
            userId: confirmed[2].userId,
            title: "We miss you in class!"
          }
        })
      ).toBe(1);
    });
  });

  it("saves a Google refusal without leaking the service-account key", async () => {
    const { privateKey } = generateKeyPairSync("rsa", {
      modulusLength: 2048,
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
      publicKeyEncoding: { type: "spki", format: "pem" }
    });
    const keyMarker = privateKey.split("\n")[1];
    process.env.GOOGLE_SERVICE_ACCOUNT_JSON = JSON.stringify({
      client_email: "classroom-review@vitest.example.test",
      private_key: privateKey
    });
    process.env.GOOGLE_MEET_ORGANIZER = "classes@vitest.example.test";
    const originalFetch = globalThis.fetch;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input instanceof Request ? input.url : input);
      if (!url.includes("googleapis.com")) return originalFetch(input, init);
      if (url.startsWith("https://oauth2.googleapis.com/token")) {
        return new Response(
          JSON.stringify({ access_token: "classroom-review-token", expires_in: 3600 }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({
          error: {
            code: 403,
            message: "Meet API has not been enabled for this project."
          }
        }),
        { status: 403, headers: { "Content-Type": "application/json" } }
      );
    });
    const log = vi.spyOn(console, "error");
    const response = await tutor.post("/api/attendance/sessions", {
      courseId,
      title: "Google refusal review",
      scheduledAt: new Date(Date.now() + 30 * MINUTE).toISOString()
    });
    expect(response.status).toBe(200);
    expect(response.body.session.meetError).toContain(
      "Google refused to create the Meet room"
    );
    expect(response.body.session.meetingUrl).toBeNull();
    const observable = JSON.stringify([response.body, log.mock.calls]);
    expect(observable).not.toContain(keyMarker);
    expect(observable).not.toContain("PRIVATE KEY");
    expect(observable).not.toContain("classroom-review-token");
  });
});
