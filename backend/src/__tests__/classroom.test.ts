import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from "vitest";
import { generateKeyPairSync } from "crypto";
import type { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { matchStudent, shortName, suggest, runMeetSync } from "@/lib/classroom";
import { resetMeetToken } from "@/lib/google-meet";
import { cleanupTestData, createTestAdmin, createTestStudent, SessionAgent, TEST_PASSWORD, testEmail } from "./helpers";

const SLUG = `vitest-class-${Date.now()}`;
const OTHER = `vitest-class-other-${Date.now()}`;
const MIN = 60_000;
let courseId = "";
let otherCourseId = "";

let tutor: SessionAgent;
let tutorId = "";
let outsiderTutor: SessionAgent;
let admin: SessionAgent;
let ada: { agent: SessionAgent; userId: string };
let bola: { agent: SessionAgent; userId: string };
let pending: { agent: SessionAgent; userId: string };

async function staff(label: string, role: UserRole) {
  const email = testEmail(label);
  const user = await prisma.user.create({ data: { name: `Vitest ${label}`, email, passwordHash: await hashPassword(TEST_PASSWORD), role } });
  const agent = new SessionAgent();
  expect((await agent.post("/api/auth/login", { email, password: TEST_PASSWORD })).status).toBe(200);
  return { agent, userId: user.id };
}

async function student(label: string, name: string, enrol: { status: "ACTIVE" | "PENDING"; paymentStatus: "PAID_FULL" | "PENDING" } | null) {
  const s = await createTestStudent(label);
  await prisma.user.update({ where: { id: s.userId }, data: { name, phone: "+2348000000000" } });
  if (enrol) await prisma.enrollment.create({ data: { userId: s.userId, courseId, ...enrol, totalDue: 1, amountPaid: 1 } });
  return s;
}

const liveSession = (data: Record<string, unknown>) =>
  prisma.liveSession.create({ data: { courseId, title: "Vitest Class", scheduledAt: new Date(Date.now() + 3 * 24 * 60 * MIN), meetingUrl: "https://meet.example.com/abc-defg-hij", ...data } as never });

beforeAll(async () => {
  const course = (slug: string) => ({ slug, title: `Vitest Classroom ${slug}`, tutor: "Tutor T", tutorRole: "Tutor", tagline: "x", priceFull: 1, priceParts: 1, deposit: 1, finalProject: "x" });
  courseId = (await prisma.course.create({ data: course(SLUG) })).id;
  otherCourseId = (await prisma.course.create({ data: course(OTHER) })).id;
  const t = await staff("class-tutor", "INSTRUCTOR");
  tutor = t.agent;
  tutorId = t.userId;
  await prisma.courseInstructor.create({ data: { userId: tutorId, courseId } });
  const o = await staff("class-outsider", "INSTRUCTOR");
  outsiderTutor = o.agent;
  await prisma.courseInstructor.create({ data: { userId: o.userId, courseId: otherCourseId } });
  admin = (await createTestAdmin("class-admin")).agent;
  ada = await student("class-ada", "Ada Okafor", { status: "ACTIVE", paymentStatus: "PAID_FULL" });
  bola = await student("class-bola", "Bola Adeyemi Johnson", { status: "ACTIVE", paymentStatus: "PAID_FULL" });
  pending = await student("class-pending", "Pending Person", { status: "PENDING", paymentStatus: "PAID_FULL" });
});

afterAll(async () => {
  await cleanupTestData();
  await prisma.course.deleteMany({ where: { slug: { in: [SLUG, OTHER] } } });
});

describe("classroom rules", () => {
  it("shortens names for the People list", () => {
    expect(shortName("Ada Okafor")).toBe("Ada O.");
    expect(shortName("  bola adeyemi johnson ")).toBe("bola J.");
    expect(shortName("Cher")).toBe("Cher");
  });

  it("matches Meet names to students only when it is clear", () => {
    const students = [
      { id: "a", name: "Ada Okafor" },
      { id: "b", name: "Bola Adeyemi Johnson" },
      { id: "c", name: "Chidi Okafor" },
      { id: "d", name: "Ada Nwosu" }
    ];
    expect(matchStudent("Ada Okafor", students)).toBe("a");
    expect(matchStudent("OKAFOR, ADA", students)).toBe("a");
    expect(matchStudent("Bola Johnson", students)).toBe("b");
    expect(matchStudent("Chidi", students)).toBe("c");
    expect(matchStudent("Ada", students)).toBeNull(); // two Adas
    expect(matchStudent("Okafor", students)).toBeNull();
    expect(matchStudent("Galaxy S21", students)).toBeNull();
  });

  it("suggests present only for a site join plus half the class in Meet", () => {
    const base = { synced: true, durationMinutes: 60 };
    expect(suggest({ ...base, joinedViaSite: true, meetMinutes: 30 })).toBe("present");
    expect(suggest({ ...base, joinedViaSite: false, meetMinutes: 50 })).toBe("unknown");
    expect(suggest({ ...base, joinedViaSite: true, meetMinutes: null })).toBe("unknown");
    expect(suggest({ ...base, joinedViaSite: true, meetMinutes: 10 })).toBe("absent");
    expect(suggest({ ...base, joinedViaSite: false, meetMinutes: null })).toBe("absent");
    expect(suggest({ ...base, synced: false, joinedViaSite: true, meetMinutes: null })).toBe("unknown");
  });
});

describe("membership", () => {
  it("lets in confirmed students, the course's tutors and admins only", async () => {
    expect((await ada.agent.get(`/api/classroom/${SLUG}`)).body.role).toBe("student");
    expect((await tutor.get(`/api/classroom/${SLUG}`)).body.role).toBe("tutor");
    expect((await admin.get(`/api/classroom/${SLUG}`)).body.role).toBe("admin");
    expect((await pending.agent.get(`/api/classroom/${SLUG}`)).status).toBe(403);
    expect((await outsiderTutor.get(`/api/classroom/${SLUG}`)).status).toBe(403);
    expect((await new SessionAgent().get(`/api/classroom/${SLUG}`)).status).toBe(401);
    expect((await ada.agent.get(`/api/classroom/no-such-class-${Date.now()}`)).status).toBe(404);
    for (const path of ["posts", "materials", "people", "sessions"]) {
      expect((await pending.agent.get(`/api/classroom/${SLUG}/${path}`)).status, path).toBe(403);
    }
  });

  it("lists my classes", async () => {
    const mine = await ada.agent.get("/api/classroom");
    expect(mine.status).toBe(200);
    expect(mine.body.classes.map((c: { course: { slug: string } }) => c.course.slug)).toEqual([SLUG]);
    expect(mine.body.classes[0].tutors[0].name).toBe("Vitest class-tutor");
    expect((await pending.agent.get("/api/classroom")).body.classes).toEqual([]);
    expect((await outsiderTutor.get("/api/classroom")).body.classes.map((c: { course: { slug: string } }) => c.course.slug)).toEqual([OTHER]);
  });
});

describe("stream", () => {
  let postId = "";

  it("tutors post, students are told and see it", async () => {
    expect((await ada.agent.post(`/api/classroom/${SLUG}/posts`, { body: "Hi" })).status).toBe(403);
    expect((await tutor.post(`/api/classroom/${SLUG}/posts`, { body: "x", linkUrl: "http://insecure.example.com" })).status).toBe(400);
    const res = await tutor.post(`/api/classroom/${SLUG}/posts`, { body: "Welcome to class! Read chapter 1.", linkUrl: "https://example.com/ch1" });
    expect(res.status).toBe(200);
    postId = res.body.post.id;
    expect(res.body.post.author.role).toBe("tutor");

    const before = await ada.agent.get("/api/classroom");
    expect(before.body.classes[0].newPosts).toBe(1);
    const stream = await ada.agent.get(`/api/classroom/${SLUG}/posts`);
    expect(stream.body.posts[0]).toMatchObject({ id: postId, body: "Welcome to class! Read chapter 1.", canEdit: false, commentCount: 0 });
    expect((await ada.agent.get("/api/classroom")).body.classes[0].newPosts).toBe(0);

    await vi.waitFor(async () => {
      expect(await prisma.notification.count({ where: { userId: ada.userId, title: { startsWith: "New in Vitest Classroom" } } })).toBe(1);
    });
    expect(await prisma.notification.count({ where: { userId: pending.userId, title: { startsWith: "New in" } } })).toBe(0);
  });

  it("pinned posts come with the class, not the stream", async () => {
    const pin = await tutor.patch(`/api/classroom/posts/${postId}`, { pinned: true });
    expect(pin.body.post.pinned).toBe(true);
    expect((await bola.agent.get(`/api/classroom/${SLUG}`)).body.pinned.map((p: { id: string }) => p.id)).toEqual([postId]);
    expect((await bola.agent.get(`/api/classroom/${SLUG}/posts`)).body.posts).toEqual([]);
    expect((await bola.agent.patch(`/api/classroom/posts/${postId}`, { pinned: false })).status).toBe(403);
    const edit = await tutor.patch(`/api/classroom/posts/${postId}`, { body: "Welcome! Read chapter 1 and 2.", pinned: false });
    expect(edit.body.post.editedAt).toBeTruthy();
  });

  it("members comment; classmates see short names; tutors moderate", async () => {
    const c = await ada.agent.post(`/api/classroom/posts/${postId}/comments`, { body: "Thanks!" });
    expect(c.status).toBe(200);
    expect((await ada.agent.post(`/api/classroom/posts/${postId}/comments`, { body: "x".repeat(1001) })).status).toBe(400);
    expect((await pending.agent.post(`/api/classroom/posts/${postId}/comments`, { body: "Me too" })).status).toBe(403);

    const seenByBola = await bola.agent.get(`/api/classroom/posts/${postId}/comments`);
    expect(seenByBola.body.comments[0]).toMatchObject({ body: "Thanks!", canDelete: false, author: { name: "Ada O.", role: "student" } });
    expect((await tutor.get(`/api/classroom/posts/${postId}/comments`)).body.comments[0].author.name).toBe("Ada Okafor");
    expect((await bola.agent.get(`/api/classroom/${SLUG}/posts`)).body.posts[0].latestComments).toHaveLength(1);

    expect((await bola.agent.delete(`/api/classroom/comments/${c.body.comment.id}`)).status).toBe(403);
    expect((await tutor.delete(`/api/classroom/comments/${c.body.comment.id}`)).status).toBe(200);
    expect((await bola.agent.get(`/api/classroom/posts/${postId}/comments`)).body.comments).toEqual([]);
    expect(await prisma.notification.count({ where: { userId: tutorId, title: "New comment on your class post" } })).toBe(1);
  });

  it("limits comments to 10 a minute", async () => {
    for (let i = 0; i < 10; i++) {
      expect((await bola.agent.post(`/api/classroom/posts/${postId}/comments`, { body: `c${i}` })).status).toBe(200);
    }
    expect((await bola.agent.post(`/api/classroom/posts/${postId}/comments`, { body: "one more" })).status).toBe(429);
  });

  it("deleted posts disappear", async () => {
    expect((await ada.agent.delete(`/api/classroom/posts/${postId}`)).status).toBe(403);
    expect((await tutor.delete(`/api/classroom/posts/${postId}`)).status).toBe(200);
    expect((await ada.agent.get(`/api/classroom/${SLUG}/posts`)).body.posts).toEqual([]);
    expect((await ada.agent.get(`/api/classroom/posts/${postId}/comments`)).status).toBe(404);
  });
});

describe("materials and people", () => {
  it("tutors add, edit, reorder and delete links", async () => {
    expect((await ada.agent.post(`/api/classroom/${SLUG}/materials`, { title: "x", url: "https://x.example.com" })).status).toBe(403);
    expect((await tutor.post(`/api/classroom/${SLUG}/materials`, { title: "x", url: "ftp://x" })).status).toBe(400);
    const a = (await tutor.post(`/api/classroom/${SLUG}/materials`, { title: "Slides", url: "https://drive.example.com/1" })).body.material;
    const b = (await tutor.post(`/api/classroom/${SLUG}/materials`, { title: "Video", description: "Week 1", url: "https://youtube.example.com/2" })).body.material;
    expect([a.position, b.position]).toEqual([0, 1]);
    expect((await tutor.put(`/api/classroom/${SLUG}/materials/order`, { ids: [b.id] })).status).toBe(400);
    const ordered = await tutor.put(`/api/classroom/${SLUG}/materials/order`, { ids: [b.id, a.id] });
    expect(ordered.body.materials.map((m: { id: string }) => m.id)).toEqual([b.id, a.id]);
    expect((await tutor.patch(`/api/classroom/materials/${a.id}`, { title: "Slides (v2)" })).body.material.title).toBe("Slides (v2)");
    const list = await ada.agent.get(`/api/classroom/${SLUG}/materials`);
    expect(list.body).toMatchObject({ canEdit: false, materials: [{ title: "Video" }, { title: "Slides (v2)" }] });
    expect((await ada.agent.delete(`/api/classroom/materials/${a.id}`)).status).toBe(403);
    expect((await tutor.delete(`/api/classroom/materials/${a.id}`)).status).toBe(200);
  });

  it("People shows short names and no contact details", async () => {
    const res = await ada.agent.get(`/api/classroom/${SLUG}/people`);
    expect(res.body.count).toBe(2);
    expect(res.body.classmates.map((c: { name: string }) => c.name).sort()).toEqual(["Ada O.", "Bola J."]);
    const raw = JSON.stringify(res.body);
    expect(raw).not.toContain("@example.com");
    expect(raw).not.toContain("+234");
    expect(raw).not.toContain("Okafor");
  });
});

describe("live classes", () => {
  it("hands out the link only inside the join window, to members, and records the join", async () => {
    const later = await liveSession({ title: "Later class", scheduledAt: new Date(Date.now() + 30 * MIN) });
    const soon = await liveSession({ title: "Soon class", scheduledAt: new Date(Date.now() + 10 * MIN) });

    const list = await ada.agent.get(`/api/classroom/${SLUG}/sessions`);
    const byTitle = (t: string) => list.body.upcoming.find((s: { title: string }) => s.title === t);
    expect(byTitle("Later class")).toMatchObject({ canJoin: false, hasLink: true });
    expect(byTitle("Soon class").canJoin).toBe(true);
    expect(JSON.stringify(list.body)).not.toContain("meet.example.com");
    expect((await tutor.get(`/api/classroom/${SLUG}/sessions`)).body.upcoming[0].meetingUrl).toContain("meet.example.com");

    expect((await ada.agent.post(`/api/classroom/sessions/${later.id}/join`)).status).toBe(409);
    expect((await pending.agent.post(`/api/classroom/sessions/${soon.id}/join`)).status).toBe(403);
    expect((await outsiderTutor.post(`/api/classroom/sessions/${soon.id}/join`)).status).toBe(403);
    const join = await ada.agent.post(`/api/classroom/sessions/${soon.id}/join`);
    expect(join.body.url).toBe("https://meet.example.com/abc-defg-hij");
    await ada.agent.post(`/api/classroom/sessions/${soon.id}/join`);
    expect(await prisma.classJoin.count({ where: { sessionId: soon.id, userId: ada.userId } })).toBe(1);
    expect((await tutor.post(`/api/classroom/sessions/${later.id}/join`)).status).toBe(200);
  });

  it("past classes show my attendance and the published recording", async () => {
    const past = await liveSession({ title: "Past class", scheduledAt: new Date(Date.now() - 3 * 60 * MIN), recordingUrl: "https://drive.example.com/rec" });
    await prisma.attendanceRecord.create({ data: { sessionId: past.id, userId: ada.userId, present: true } });
    const list = await ada.agent.get(`/api/classroom/${SLUG}/sessions`);
    expect(list.body.past.find((s: { id: string }) => s.id === past.id)).toMatchObject({ myAttendance: true, recordingUrl: "https://drive.example.com/rec", canJoin: false });
    const mine = await ada.agent.get(`/api/classroom/${SLUG}/attendance/mine`);
    expect(mine.body).toMatchObject({ rate: 100, sessions: [{ id: past.id, present: true }] });
    expect((await ada.agent.post(`/api/classroom/sessions/${past.id}/join`)).status).toBe(409);
  });

  it("turns the Meet list into suggestions the tutor accepts", async () => {
    const s = await liveSession({ title: "Synced class", scheduledAt: new Date(Date.now() - 2 * 60 * MIN), durationMinutes: 60, meetProvider: "GOOGLE_MEET", meetSpace: "spaces/vitest", attendanceSyncedAt: new Date() });
    await prisma.classJoin.create({ data: { sessionId: s.id, userId: ada.userId } });
    await prisma.meetParticipant.createMany({
      data: [
        { sessionId: s.id, participant: "conferenceRecords/c/participants/1", displayName: "Ada Okafor", minutes: 40, matchedUserId: ada.userId },
        { sessionId: s.id, participant: "conferenceRecords/c/participants/2", displayName: "Galaxy S21", minutes: 55 }
      ]
    });
    expect((await ada.agent.get(`/api/classroom/sessions/${s.id}/attendance-suggestions`)).status).toBe(403);
    const sug = await tutor.get(`/api/classroom/sessions/${s.id}/attendance-suggestions`);
    const row = (id: string) => sug.body.rows.find((r: { student: { id: string } }) => r.student.id === id);
    expect(row(ada.userId)).toMatchObject({ joinedViaSite: true, meetMinutes: 40, matchedName: "Ada Okafor", suggestion: "present", current: null });
    expect(row(bola.userId)).toMatchObject({ joinedViaSite: false, meetMinutes: null, suggestion: "absent" });
    expect(sug.body.rows).toHaveLength(2);

    expect((await tutor.post(`/api/classroom/sessions/${s.id}/attendance/accept`, { marks: { [bola.userId]: "yes" } })).status).toBe(400);
    const accepted = await tutor.post(`/api/classroom/sessions/${s.id}/attendance/accept`, {});
    expect(accepted.body).toMatchObject({ marked: 2, leftUnmarked: 0 });
    const records = await prisma.attendanceRecord.findMany({ where: { sessionId: s.id } });
    expect(records.find((r) => r.userId === ada.userId)).toMatchObject({ present: true, source: "MEET_SUGGESTION", minutes: 40 });
    expect(records.find((r) => r.userId === bola.userId)).toMatchObject({ present: false, source: "MEET_SUGGESTION" });

    // A tutor's change wins over the suggestion.
    await tutor.post(`/api/classroom/sessions/${s.id}/attendance/accept`, { marks: { [bola.userId]: true } });
    expect((await prisma.attendanceRecord.findFirst({ where: { sessionId: s.id, userId: bola.userId } }))?.present).toBe(true);
  });

  it("accepted absences run the existing missed-2-in-a-row rule", async () => {
    const first = await liveSession({ title: "Missed one", scheduledAt: new Date(Date.now() - 30 * 60 * MIN) });
    await prisma.attendanceRecord.create({ data: { sessionId: first.id, userId: bola.userId, present: false } });
    const second = await liveSession({ title: "Missed two", scheduledAt: new Date(Date.now() - 2 * MIN), meetSpace: "spaces/vitest2", attendanceSyncedAt: new Date() });
    await prisma.notification.deleteMany({ where: { userId: bola.userId, category: "ATTENDANCE" } });
    // Only the two most recent records count for the rule, so remove the newer ones from earlier tests.
    await prisma.attendanceRecord.deleteMany({ where: { userId: bola.userId, sessionId: { notIn: [first.id] } } });
    await tutor.post(`/api/classroom/sessions/${second.id}/attendance/accept`, { marks: { [bola.userId]: false } });
    await vi.waitFor(async () => {
      expect(await prisma.notification.count({ where: { userId: bola.userId, category: "ATTENDANCE" } })).toBe(1);
    }, { timeout: 8000 });
  });

  it("publishes a recording to the class", async () => {
    const s = await liveSession({ title: "Recorded class", scheduledAt: new Date(Date.now() - 2 * 60 * MIN), recordingFoundUrl: "https://drive.google.com/file/d/abc" });
    expect((await ada.agent.post(`/api/classroom/sessions/${s.id}/recording`, {})).status).toBe(403);
    const res = await tutor.post(`/api/classroom/sessions/${s.id}/recording`, {});
    expect(res.body.session.recordingUrl).toBe("https://drive.google.com/file/d/abc");
    const none = await liveSession({ title: "No recording", scheduledAt: new Date(Date.now() - 2 * 60 * MIN) });
    expect((await tutor.post(`/api/classroom/sessions/${none.id}/recording`, {})).status).toBe(400);
  });

  it("without Google set up, Meet actions explain and classes use pasted links", async () => {
    const s = await liveSession({ title: "Manual class" });
    expect((await tutor.post(`/api/classroom/sessions/${s.id}/meet`, {})).status).toBe(409);
    expect((await tutor.post(`/api/classroom/sessions/${s.id}/sync`, {})).status).toBe(409);
    const list = await admin.get(`/api/attendance/sessions?courseId=${courseId}`);
    expect(list.body.meetAvailable).toBe(false);
    expect(await runMeetSync()).toEqual({ configured: false, synced: 0, failed: 0 });
    const status = await admin.get("/api/admin/integrations/google");
    expect(status.body).toMatchObject({ configured: false, organizer: null });
    expect((await tutor.get("/api/admin/integrations/google")).status).toBe(403);
  });
});

describe("Google Meet (mocked)", () => {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
  const KEY_MARKER = privateKey.split("\n")[1];
  const realFetch = globalThis.fetch;
  let refuse = false;
  const calls: string[] = [];

  function mockGoogle() {
    process.env.GOOGLE_SERVICE_ACCOUNT_JSON = JSON.stringify({ client_email: "bems-meet@vitest.iam.gserviceaccount.com", private_key: privateKey });
    process.env.GOOGLE_MEET_ORGANIZER = "classes@vitest.example.com";
    resetMeetToken();
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input instanceof Request ? input.url : input);
      if (!url.includes("googleapis.com")) return realFetch(input, init);
      calls.push(`${init?.method ?? "GET"} ${url}`);
      const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
      if (url.startsWith("https://oauth2.googleapis.com/token")) return json({ access_token: "vitest-token", expires_in: 3600 });
      if (refuse) return json({ error: { code: 403, message: "Meet API has not been enabled for this project." } }, 403);
      if (url.endsWith("/v2/spaces")) {
        const access = JSON.parse(String(init?.body)).config.accessType;
        return json({ name: `spaces/${access.toLowerCase()}-room`, meetingUri: "https://meet.google.com/vit-estr-oom", meetingCode: "vit-estr-oom" });
      }
      if (url.includes(":endActiveConference")) return json({});
      if (url.includes("/v2/conferenceRecords?")) return json({ conferenceRecords: [{ name: "conferenceRecords/rec1" }] });
      if (url.includes("/conferenceRecords/rec1/participants?")) {
        return json({ participants: [{ name: "conferenceRecords/rec1/participants/p1", signedinUser: { user: "users/1", displayName: "Ada Okafor" } }, { name: "conferenceRecords/rec1/participants/p2", anonymousUser: { displayName: "Bola" } }] });
      }
      if (url.includes("/participants/p1/participantSessions")) {
        return json({ participantSessions: [{ startTime: "2026-12-05T10:00:00Z", endTime: "2026-12-05T10:20:00Z" }, { startTime: "2026-12-05T10:25:00Z", endTime: "2026-12-05T10:50:00Z" }] });
      }
      if (url.includes("/participants/p2/participantSessions")) return json({ participantSessions: [{ startTime: "2026-12-05T10:00:00Z", endTime: "2026-12-05T10:05:00Z" }] });
      if (url.includes("/recordings")) return json({ recordings: [{ state: "FILE_GENERATED", driveDestination: { exportUri: "https://drive.google.com/file/d/rec1/view" } }] });
      return json({ error: { message: "unexpected" } }, 404);
    });
  }

  afterAll(async () => {
    // The status row is shared: leave no test error or sync time behind.
    await prisma.siteSettings.updateMany({ data: { googleLastError: null, googleLastSyncAt: null } });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
    delete process.env.GOOGLE_MEET_ORGANIZER;
    resetMeetToken();
    refuse = false;
  });

  it("creates a Meet room with the class, and joins hand out its link", async () => {
    mockGoogle();
    const res = await tutor.post("/api/attendance/sessions", { courseId, title: "Meet class", scheduledAt: new Date(Date.now() + 5 * MIN).toISOString(), meetAccess: "ASK" });
    expect(res.status).toBe(200);
    expect(res.body.meetAvailable).toBe(true);
    expect(res.body.session).toMatchObject({ meetProvider: "GOOGLE_MEET", meetSpace: "spaces/trusted-room", meetingUrl: "https://meet.google.com/vit-estr-oom", meetAccess: "ASK", meetError: null });
    expect((await ada.agent.post(`/api/classroom/sessions/${res.body.session.id}/join`)).body.url).toBe("https://meet.google.com/vit-estr-oom");

    // A pasted link opts out of the automatic room.
    const manual = await tutor.post("/api/attendance/sessions", { courseId, title: "Pasted", scheduledAt: new Date(Date.now() + 60 * MIN).toISOString(), meetingUrl: "https://zoom.example.com/j/1" });
    expect(manual.body.session).toMatchObject({ meetProvider: "MANUAL", meetSpace: null });

    // Cancelling ends the call.
    await tutor.post(`/api/attendance/sessions/${res.body.session.id}/cancel`, { reason: "Tutor ill" });
    expect(calls.some((c) => c.includes("spaces/trusted-room:endActiveConference"))).toBe(true);
  });

  it("a Google refusal still saves the class with meetError, and never shows the key", async () => {
    mockGoogle();
    refuse = true;
    const log = vi.spyOn(console, "error");
    const res = await tutor.post("/api/attendance/sessions", { courseId, title: "Refused class", scheduledAt: new Date(Date.now() + 60 * MIN).toISOString() });
    expect(res.status).toBe(200);
    expect(res.body.session.meetError).toMatch(/Google refused to create the Meet room \(403: Meet API has not been enabled/);
    expect(res.body.session.meetingUrl).toBeNull();
    const retry = await tutor.post(`/api/classroom/sessions/${res.body.session.id}/meet`, {});
    expect(retry.status).toBe(502);
    refuse = false;
    const ok = await tutor.post(`/api/classroom/sessions/${res.body.session.id}/meet`, { meetAccess: "OPEN" });
    expect(ok.status).toBe(200);
    expect(ok.body.session).toMatchObject({ meetError: null, meetAccess: "OPEN", meetingUrl: "https://meet.google.com/vit-estr-oom" });

    const status = await admin.get("/api/admin/integrations/google");
    expect(status.body).toMatchObject({ configured: true, organizer: "classes@vitest.example.com" });
    const everything = JSON.stringify([res.body, retry.body, ok.body, status.body, log.mock.calls]);
    expect(everything).not.toContain(KEY_MARKER);
    expect(everything).not.toContain("PRIVATE KEY");
    expect(everything).not.toContain("vitest-token");
  });

  it("syncs the attendance list and recording, then suggests", async () => {
    mockGoogle();
    const s = await liveSession({ title: "Sync me", scheduledAt: new Date(Date.now() - 2 * 60 * MIN), durationMinutes: 60, meetProvider: "GOOGLE_MEET", meetSpace: "spaces/open-room" });
    await prisma.classJoin.create({ data: { sessionId: s.id, userId: ada.userId } });
    const sync = await tutor.post(`/api/classroom/sessions/${s.id}/sync`, {});
    expect(sync.status).toBe(200);
    expect(sync.body).toMatchObject({ participants: 2, recordingFoundUrl: "https://drive.google.com/file/d/rec1/view" });
    const p = await prisma.meetParticipant.findMany({ where: { sessionId: s.id }, orderBy: { participant: "asc" } });
    expect(p.map((x) => [x.displayName, x.minutes, x.matchedUserId])).toEqual([
      ["Ada Okafor", 45, ada.userId],
      ["Bola", 5, bola.userId]
    ]);
    const sug = await tutor.get(`/api/classroom/sessions/${s.id}/attendance-suggestions`);
    const row = (id: string) => sug.body.rows.find((r: { student: { id: string } }) => r.student.id === id);
    expect(row(ada.userId).suggestion).toBe("present");
    expect(row(bola.userId)).toMatchObject({ suggestion: "absent", meetMinutes: 5 });

    // The scheduled job skips it now (synced within the hour).
    expect(await runMeetSync()).toMatchObject({ configured: true, synced: 0 });
    await prisma.liveSession.update({ where: { id: s.id }, data: { attendanceSyncedAt: new Date(Date.now() - 2 * 60 * MIN) } });
    expect((await runMeetSync()).synced).toBeGreaterThanOrEqual(1);
  });

  it("admins can test the connection", async () => {
    mockGoogle();
    const ok = await admin.post("/api/admin/integrations/google/test", {});
    expect(ok.body).toMatchObject({ ok: true, meetingUrl: "https://meet.google.com/vit-estr-oom" });
    refuse = true;
    const bad = await admin.post("/api/admin/integrations/google/test", {});
    expect(bad.status).toBe(502);
    expect(bad.body.error).toMatch(/Google refused/);
    expect((await tutor.post("/api/admin/integrations/google/test", {})).status).toBe(403);
    expect((await admin.get("/api/admin/integrations/google")).body.lastError).toMatch(/Google refused/);
  });
});
