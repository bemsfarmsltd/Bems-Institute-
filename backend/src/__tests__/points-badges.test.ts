import { describe, it, expect, afterAll, beforeAll } from "vitest";
import { prisma } from "@/lib/prisma";
import { pointsFrom, levelFor, lagosMonthStart, publicName } from "@/lib/leaderboard";
import { BADGES } from "@/lib/badges";
import { createTestAdmin, createTestStudent, cleanupTestData, SessionAgent } from "./helpers";

const SLUG = `vitest-points-${Date.now()}`;
let courseId = "";
let lessonIds: string[] = [];
let quizId = "";

beforeAll(async () => {
  const course = await prisma.course.create({
    data: {
      slug: SLUG, title: "Vitest Points", tutor: "T", tutorRole: "Tutor", tagline: "x", priceFull: 1, priceParts: 1, deposit: 1, finalProject: "x",
      modules: { create: { title: "M", order: 1, lessons: { create: [1, 2, 3].map((n) => ({ title: `L${n}`, slug: `l${n}`, description: "d", order: n, duration: "10:00" })) } } },
      quizzes: { create: { title: "Q", description: "d", questions: { create: { prompt: "?", options: ["a", "b"], correctOption: 0, correctOptions: [0] } } } }
    },
    include: { modules: { include: { lessons: true } }, quizzes: true }
  });
  courseId = course.id;
  lessonIds = course.modules[0].lessons.map((l) => l.id);
  quizId = course.quizzes[0].id;
});

afterAll(async () => {
  await cleanupTestData();
  await prisma.course.deleteMany({ where: { slug: SLUG } });
});

describe("points rules", () => {
  it("adds lessons, best quiz scores, certificates and badges; a month counts only that month", () => {
    const jan = new Date("2026-01-15T10:00:00Z");
    const dec = new Date("2026-12-03T10:00:00Z");
    const activity = {
      lessons: [{ completedAt: jan }, { completedAt: dec }, { completedAt: null }],
      quizzes: [{ quizId: "q1", score: 60, createdAt: jan }, { quizId: "q1", score: 90, createdAt: dec }, { quizId: "q2", score: 40, createdAt: jan }],
      certificates: [{ issuedAt: dec }],
      badges: [{ badgeId: "first-lesson", earnedAt: jan }, { badgeId: "streak-3", earnedAt: dec }]
    };
    // 3×15 + (90 + 40) + 100 + 2×25 = 325
    expect(pointsFrom(activity)).toBe(325);
    // December only: 1 lesson 15 + q1 best in Dec 90 + cert 100 + 1 badge 25 = 230
    expect(pointsFrom(activity, lagosMonthStart(dec))).toBe(230);
    expect(levelFor(325)).toMatchObject({ level: 2, levelTitle: "Lab Technician", xpIntoLevel: 75, xpForNextLevel: 250 });
    expect(levelFor(0)).toMatchObject({ level: 1, levelTitle: "Lab Apprentice" });
    expect(lagosMonthStart(new Date("2026-12-01T00:30:00Z")).toISOString()).toBe("2026-11-30T23:00:00.000Z");
    expect(publicName("Ada Chioma Okafor")).toBe("Ada O.");
    expect(publicName("Tobi")).toBe("Tobi");
  });

  it("every badge has a goal the dashboard can show progress for", () => {
    const zero = { lessonsCompleted: 0, modulesCompleted: 0, bestCoursePercent: 0, coursesCompleted: 0, longestDayStreak: 2, weeksOnGoal: 0, bestWeeklyRun: 0, projectsSubmitted: 0, bestProjectScore: null, bestQuizScore: 70, certificates: 0 };
    for (const b of BADGES) {
      const [current, target] = b.goal(zero);
      expect(target, b.id).toBeGreaterThan(0);
      expect(current, b.id).toBeGreaterThanOrEqual(0);
    }
    expect(BADGES.find((b) => b.id === "streak-7")!.goal(zero)).toEqual([2, 7]);
    expect(BADGES.find((b) => b.id === "quiz-ace")!.goal(zero)).toEqual([70, 100]);
  });
});

describe("leaderboard and my points", () => {
  it("ranks real activity, shortens others' names, hides opt-outs, and shows my points with badge progress", async () => {
    const ada = await createTestStudent("points-ada");
    await prisma.user.update({ where: { id: ada.userId }, data: { name: "Vitest Ada Okafor" } });
    const ben = await createTestStudent("points-ben");
    const quiet = await createTestStudent("points-quiet");
    for (const s of [ada, ben, quiet]) {
      await prisma.enrollment.create({ data: { userId: s.userId, courseId, status: "ACTIVE", paymentStatus: "PAID_FULL", totalDue: 1, amountPaid: 1 } });
    }
    // Ada: 3 lessons (45) + quiz 100 = 145 before badges; Ben: 1 lesson (15).
    for (const id of lessonIds) await prisma.userProgress.create({ data: { userId: ada.userId, lessonId: id, isCompleted: true, completedAt: new Date() } });
    await prisma.quizAttempt.create({ data: { userId: ada.userId, quizId, score: 100, passed: true, answers: {} } });
    await prisma.userProgress.create({ data: { userId: ben.userId, lessonId: lessonIds[0], isCompleted: true, completedAt: new Date() } });
    await prisma.userProgress.create({ data: { userId: quiet.userId, lessonId: lessonIds[0], isCompleted: true, completedAt: new Date() } });
    expect((await quiet.agent.patch("/api/lms/leaderboard/visibility", { hidden: "yes" })).status).toBe(400);
    expect((await quiet.agent.patch("/api/lms/leaderboard/visibility", { hidden: true })).body).toEqual({ hiddenFromLeaderboard: true });

    // My points (this also awards badges from the activity above).
    const mine = await ada.agent.get("/api/lms/points/me");
    expect(mine.status).toBe(200);
    expect(mine.body.points).toMatchObject({ level: expect.any(Number), hiddenFromLeaderboard: false, pointsPerLevel: 250 });
    const earned = mine.body.badges.filter((b: { earned: boolean }) => b.earned).map((b: { id: string }) => b.id);
    expect(earned).toEqual(expect.arrayContaining(["first-lesson", "module-complete", "course-complete", "quiz-ace"]));
    const streak7 = mine.body.badges.find((b: { id: string }) => b.id === "streak-7");
    expect(streak7).toMatchObject({ earned: false, progress: { target: 7 } });
    expect(mine.body.badges.find((b: { id: string }) => b.id === "quiz-ace").progress).toEqual({ current: 100, target: 100, percent: 100 });

    // Points now include those badges.
    const again = (await ada.agent.get("/api/lms/points/me")).body.points;
    expect(again.totalXp).toBe(45 + 100 + earned.length * 25);
    expect(again.monthXp).toBe(again.totalXp);
    expect(again.rank.allTime.rank).toBeGreaterThanOrEqual(1);

    const board = await ben.agent.get("/api/lms/leaderboard?period=month");
    expect(board.body.period).toBe("month");
    const rows = board.body.leaderboard as { userId: string; name: string; isMe: boolean; badgeDetails: unknown[]; xpPoints: number }[];
    const adaRow = rows.find((r) => r.userId === ada.userId)!;
    expect(adaRow.name).toBe("Vitest O.");
    expect(adaRow.badgeDetails.length).toBe(earned.length);
    expect(rows.find((r) => r.userId === ben.userId)).toMatchObject({ isMe: true, name: expect.stringMatching(/^Vitest points-ben/) });
    expect(rows.some((r) => r.userId === quiet.userId)).toBe(false);
    expect((await quiet.agent.get("/api/lms/points/me")).body.points).toMatchObject({ hiddenFromLeaderboard: true, rank: { allTime: null, thisMonth: null } });

    // Staff have no points of their own.
    const admin = await createTestAdmin("points-admin");
    expect((await admin.agent.get("/api/lms/points/me")).body).toEqual({ points: null, badges: [] });
    expect((await admin.agent.patch("/api/lms/leaderboard/visibility", { hidden: true })).status).toBe(400);
    expect((await new SessionAgent().get("/api/lms/leaderboard")).status).toBe(401);
  });
});
