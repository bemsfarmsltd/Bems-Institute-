import { describe, it, expect, afterAll, beforeAll } from "vitest";
import { prisma } from "@/lib/prisma";
import { createTestStudent, cleanupTestData, SessionAgent } from "./helpers";

// The course page shows a star breakdown of real reviews and, in "What our
// learners say", only graduate stories an admin has published.

const SLUG = `vitest-course-page-${Date.now()}`;
let courseId = "";

beforeAll(async () => {
  const course = await prisma.course.create({
    data: {
      slug: SLUG, title: "Vitest Course Page", tutor: "Vitest Tutor", tutorRole: "Tutor", tagline: "For tests",
      priceFull: 50000, priceParts: 60000, deposit: 20000, finalProject: "Test project"
    }
  });
  courseId = course.id;
});

afterAll(async () => {
  await cleanupTestData();
  await prisma.course.deleteMany({ where: { slug: SLUG } });
});

describe("course page data", () => {
  it("returns how many reviews gave each star rating", async () => {
    const empty = await new SessionAgent().get(`/api/lms/reviews?courseId=${courseId}`);
    expect(empty.status).toBe(200);
    expect(empty.body).toMatchObject({ average: 0, count: 0, distribution: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 } });

    const ratings = [5, 5, 4, 2];
    for (const [i, rating] of ratings.entries()) {
      const s = await createTestStudent(`cp-review-${i}`);
      await prisma.review.create({ data: { userId: s.userId, courseId, rating, comment: `Review ${i}` } });
    }
    const res = await new SessionAgent().get(`/api/lms/reviews?courseId=${courseId}`);
    expect(res.body.count).toBe(4);
    expect(res.body.average).toBe(4);
    expect(res.body.distribution).toEqual({ "1": 0, "2": 1, "3": 0, "4": 1, "5": 2 });
  });

  it("lists only published graduate stories, with the course they belong to", async () => {
    const shown = await createTestStudent("cp-grad-shown");
    const hidden = await createTestStudent("cp-grad-hidden");
    await prisma.graduateOutcome.create({ data: { userId: shown.userId, courseId, headline: "Junior developer", quote: "It worked", published: true } });
    await prisma.graduateOutcome.create({ data: { userId: hidden.userId, courseId, headline: "Not yet consented", published: false } });

    const res = await new SessionAgent().get("/api/graduates");
    expect(res.status).toBe(200);
    const mine = res.body.outcomes.filter((o: { courseId: string }) => o.courseId === courseId);
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ headline: "Junior developer", courseSlug: SLUG, courseTitle: "Vitest Course Page" });
  });
});
