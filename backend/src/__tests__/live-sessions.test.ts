import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { runReminders } from "@/lib/reminders";
import { sessionStatus, sessionIcs, parseSessionFields, SessionInputError } from "@/lib/live-sessions";
import { createTestAdmin, createTestStudent, cleanupTestData, SessionAgent, TEST_PASSWORD, testEmail } from "./helpers";

const SLUG = `vitest-live-${Date.now()}`;
const HIDDEN = `vitest-live-hidden-${Date.now()}`;
let courseId = "";
let hiddenCourseId = "";
const MIN = 60_000;

async function staff(label: string, role: UserRole) {
  const email = testEmail(label);
  await prisma.user.create({ data: { name: `Vitest ${label}`, email, passwordHash: await hashPassword(TEST_PASSWORD), role } });
  const agent = new SessionAgent();
  expect((await agent.post("/api/auth/login", { email, password: TEST_PASSWORD })).status).toBe(200);
  return agent;
}

async function confirmed(label: string) {
  const s = await createTestStudent(label);
  await prisma.enrollment.create({ data: { userId: s.userId, courseId, status: "ACTIVE", paymentStatus: "PAID_FULL", totalDue: 1, amountPaid: 1 } });
  return s;
}

const session = (data: Record<string, unknown>) =>
  prisma.liveSession.create({ data: { courseId, title: "Vitest Session", scheduledAt: new Date(Date.now() + 3 * 24 * 60 * MIN), meetingUrl: "https://meet.example.com/abc", ...data } as never });

beforeAll(async () => {
  courseId = (await prisma.course.create({ data: { slug: SLUG, title: "Vitest Live Course", tutor: "Tutor T", tutorRole: "Tutor", tagline: "x", priceFull: 1, priceParts: 1, deposit: 1, finalProject: "x" } })).id;
  hiddenCourseId = (await prisma.course.create({ data: { slug: HIDDEN, title: "Vitest Unpublished", tutor: "T", tutorRole: "Tutor", tagline: "x", priceFull: 1, priceParts: 1, deposit: 1, finalProject: "x", isPublished: false } })).id;
});

afterAll(async () => {
  await cleanupTestData();
  await prisma.course.deleteMany({ where: { slug: { in: [SLUG, HIDDEN] } } });
});

describe("session rules", () => {
  it("works out status from start, length and cancellation", () => {
    const now = new Date("2026-12-01T12:00:00Z");
    const at = (mins: number, extra: Record<string, unknown> = {}) => ({ scheduledAt: new Date(now.getTime() + mins * MIN), durationMinutes: 60, cancelledAt: null, ...extra });
    expect(sessionStatus(at(60), now)).toBe("UPCOMING");
    expect(sessionStatus(at(10), now)).toBe("STARTING_SOON");
    expect(sessionStatus(at(-30), now)).toBe("LIVE_NOW");
    expect(sessionStatus(at(-60), now)).toBe("PAST");
    expect(sessionStatus(at(60, { cancelledAt: now }), now)).toBe("CANCELLED");
  });

  it("validates tutor input", () => {
    expect(parseSessionFields({ title: " Q&A ", durationMinutes: 90, location: "HYBRID", visibility: "STUDENTS", meetingUrl: "" })).toMatchObject({ title: "Q&A", durationMinutes: 90, location: "HYBRID", visibility: "STUDENTS", meetingUrl: null });
    for (const bad of [{ title: "" }, { meetingUrl: "http://zoom.us/x" }, { durationMinutes: 5 }, { location: "MOON" }, { visibility: "SECRET" }, { scheduledAt: "soon" }]) {
      expect(() => parseSessionFields(bad), JSON.stringify(bad)).toThrow(SessionInputError);
    }
    expect(() => parseSessionFields({}, ["title"])).toThrow(/title is required/);
  });

  it("makes a calendar file without the join link", () => {
    const ics = sessionIcs({ id: "s1", title: "Grid, Flexbox; and you", scheduledAt: new Date("2026-12-05T15:00:00Z"), durationMinutes: 90, description: "Bring a laptop", location: "UMUAHIA_LAB", cancelledAt: null }, "Web Development", "https://www.bemsinstitute.com/live/s1", new Date("2026-12-01T00:00:00Z"));
    expect(ics).toContain("DTSTART:20261205T150000Z");
    expect(ics).toContain("DTEND:20261205T163000Z");
    expect(ics).toContain("SUMMARY:Grid\\, Flexbox\\; and you (Web Development)");
    expect(ics).toContain("LOCATION:BEMS lab\\, Umuahia");
    expect(ics).toContain("STATUS:CONFIRMED");
    expect(ics).not.toMatch(/meet\.|zoom/);
  });
});

describe("the public schedule", () => {
  it("shows public sessions to everyone and the join link only to the course's students", async () => {
    const pub = await session({ title: "Vitest Public Q&A", visibility: "PUBLIC", description: "Open Q&A", location: "HYBRID", durationMinutes: 90 });
    const priv = await session({ title: "Vitest Students Only", visibility: "STUDENTS", recordingUrl: "https://rec.example.com/1" });
    const cancelled = await session({ title: "Vitest Cancelled", visibility: "PUBLIC", cancelledAt: new Date(), cancelReason: "Tutor unwell" });
    await prisma.liveSession.create({ data: { courseId: hiddenCourseId, title: "Vitest Unpublished Session", scheduledAt: new Date(Date.now() + 60 * MIN) } });
    const past = await session({ title: "Vitest Past", visibility: "PUBLIC", scheduledAt: new Date(Date.now() - 3 * 60 * MIN), recordingUrl: "https://rec.example.com/2" });

    const visitor = await new SessionAgent().get("/api/live-sessions");
    expect(visitor.status).toBe(200);
    const vRows = visitor.body.sessions.filter((s: { course: { id: string } }) => s.course.id === courseId || s.course.id === hiddenCourseId);
    const vTitles = vRows.map((s: { title: string }) => s.title);
    expect(vTitles).toEqual(expect.arrayContaining(["Vitest Public Q&A", "Vitest Cancelled"]));
    expect(vTitles).not.toContain("Vitest Students Only");
    expect(vTitles).not.toContain("Vitest Unpublished Session");
    expect(vTitles).not.toContain("Vitest Past");
    const vPub = vRows.find((s: { id: string }) => s.id === pub.id);
    expect(vPub).toMatchObject({ hasAccess: false, joinUrl: null, recordingUrl: null, status: "UPCOMING", location: "HYBRID", durationMinutes: 90, description: "Open Q&A", type: "CLASS", course: { slug: SLUG, tutor: "Tutor T" } });
    expect(vRows.find((s: { id: string }) => s.id === cancelled.id)).toMatchObject({ status: "CANCELLED", cancelReason: "Tutor unwell", joinUrl: null });
    expect((await new SessionAgent().get(`/api/live-sessions/${priv.id}`)).status).toBe(404);

    const student = await confirmed("live-student");
    const sRows = (await student.agent.get(`/api/live-sessions?courseId=${courseId}`)).body.sessions;
    expect(sRows.find((s: { id: string }) => s.id === priv.id)).toMatchObject({ hasAccess: true, joinUrl: null, classroomUrl: `/classroom/${SLUG}`, recordingUrl: "https://rec.example.com/1" });
    expect(JSON.stringify(sRows)).not.toContain("meet.example.com");
    expect(sRows.find((s: { id: string }) => s.id === cancelled.id).joinUrl).toBeNull();

    // Past sessions: recordings for students only.
    const vPast = (await new SessionAgent().get(`/api/live-sessions?range=past&courseId=${courseId}`)).body.sessions.find((s: { id: string }) => s.id === past.id);
    expect(vPast).toMatchObject({ status: "PAST", recordingUrl: null, hasRecording: true });
    const sPast = (await student.agent.get(`/api/live-sessions?range=past&courseId=${courseId}`)).body.sessions.find((s: { id: string }) => s.id === past.id);
    expect(sPast.recordingUrl).toBe("https://rec.example.com/2");

    // A signed-in student of another course is a visitor here; office staff too.
    const other = await createTestStudent("live-other");
    expect((await other.agent.get(`/api/live-sessions/${priv.id}`)).status).toBe(404);
    const finance = await staff("live-finance", "FINANCE");
    expect((await finance.get(`/api/live-sessions/${pub.id}`)).body.session.joinUrl).toBeNull();

    const ics = await new SessionAgent().get(`/api/live-sessions/${pub.id}/calendar.ics`);
    expect(ics.status).toBe(200);
    expect(ics.headers["content-type"]).toMatch(/text\/calendar/);
    expect(ics.text).toContain("SUMMARY:Vitest Public Q&A (Vitest Live Course)");
    expect(ics.text).not.toContain("meet.example.com");
    expect((await new SessionAgent().get(`/api/live-sessions/${priv.id}/calendar.ics`)).status).toBe(404);
  });
});

describe("tutors manage sessions", () => {
  it("create with details, edit (moving tells students), cancel (tells students, once)", async () => {
    const admin = await createTestAdmin("live-admin");
    const finance = await staff("live-mgr-finance", "FINANCE");
    const student = await confirmed("live-told");
    const when = new Date(Date.now() + 5 * 24 * 60 * MIN).toISOString();

    expect((await finance.post("/api/attendance/sessions", { courseId, title: "x", scheduledAt: when })).status).toBe(403);
    expect((await admin.agent.post("/api/attendance/sessions", { courseId, scheduledAt: when })).status).toBe(400);
    expect((await admin.agent.post("/api/attendance/sessions", { courseId, title: "x", scheduledAt: when, meetingUrl: "http://zoom.us/1" })).body.error).toMatch(/https/);
    expect((await admin.agent.post("/api/attendance/sessions", { courseId: "nope", title: "x", scheduledAt: when })).status).toBe(404);

    const created = await admin.agent.post("/api/attendance/sessions", { courseId, title: "Vitest Portfolio Clinic", scheduledAt: when, meetingUrl: "https://meet.example.com/clinic", description: "Bring your portfolio", durationMinutes: 45, location: "UMUAHIA_LAB", visibility: "PUBLIC" });
    expect(created.status).toBe(200);
    expect(created.body.session).toMatchObject({ durationMinutes: 45, location: "UMUAHIA_LAB", visibility: "PUBLIC", type: "CLASS" });
    const id = created.body.session.id;

    expect((await admin.agent.patch(`/api/attendance/sessions/${id}`, {})).status).toBe(400);
    // Older screen: recording only, no notice.
    expect((await admin.agent.patch(`/api/attendance/sessions/${id}`, { recordingUrl: "https://rec.example.com/9" })).status).toBe(200);
    expect(await prisma.notification.count({ where: { userId: student.userId, linkUrl: `/live/${id}` } })).toBe(0);
    const later = new Date(Date.now() + 6 * 24 * 60 * MIN).toISOString();
    const moved = await admin.agent.patch(`/api/attendance/sessions/${id}`, { scheduledAt: later, title: "Vitest Portfolio Clinic (moved)" });
    expect(moved.body.session.title).toBe("Vitest Portfolio Clinic (moved)");
    const notes = await prisma.notification.findMany({ where: { userId: student.userId, linkUrl: `/live/${id}` } });
    expect(notes.map((n) => n.title)).toEqual(["Live session moved: Vitest Portfolio Clinic (moved)"]);

    const cancel = await admin.agent.post(`/api/attendance/sessions/${id}/cancel`, { reason: "Lab closed for repairs" });
    expect(cancel.status).toBe(200);
    expect(cancel.body.session.cancelledAt).toBeTruthy();
    expect((await admin.agent.post(`/api/attendance/sessions/${id}/cancel`, {})).status).toBe(409);
    const cancelNote = await prisma.notification.findFirst({ where: { userId: student.userId, title: { startsWith: "Live session cancelled" } } });
    expect(cancelNote?.message).toContain("Lab closed for repairs");
    const list = (await admin.agent.get(`/api/attendance/sessions?courseId=${courseId}`)).body.sessions.find((s: { id: string }) => s.id === id);
    expect(list).toMatchObject({ cancelReason: "Lab closed for repairs", location: "UMUAHIA_LAB" });
  });

  it("reminders skip cancelled sessions and remind again after a move", async () => {
    const student = await confirmed("live-remind");
    const now = new Date("2026-11-23T10:00:00Z"); // 11:00 Lagos
    const kept = await session({ title: "Vitest Reminded", scheduledAt: new Date(now.getTime() + 40 * MIN) });
    await session({ title: "Vitest Cancelled Reminder", scheduledAt: new Date(now.getTime() + 30 * MIN), cancelledAt: now });
    await runReminders(now);
    const titles = async () => (await prisma.notification.findMany({ where: { userId: student.userId, title: { startsWith: "Live session starts" } } })).map((n) => n.message);
    expect(await titles()).toEqual([expect.stringContaining("Vitest Reminded")]);
    await prisma.liveSession.update({ where: { id: kept.id }, data: { scheduledAt: new Date(now.getTime() + 50 * MIN) } });
    await runReminders(now);
    expect(await titles()).toHaveLength(2);
  });
});
