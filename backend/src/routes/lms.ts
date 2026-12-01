import { Router } from "express";
import { prisma } from "@/lib/prisma";
import { getSessionUser, isEnrolled, hasCourseAccess, isStaff as isTeachingStaff, isLearner } from "@/lib/api-auth";
import { mapCourse, mapQuiz, mapAssignment, mapCertificate, mapSubmission } from "@/lib/lms-mappers";
import {
  recordLessonCompleted,
  recordQuestionAnswered,
  recordQuizCompleted,
  recordAssignmentSubmitted,
  touchLearningStreak
} from "@/lib/learning-engine";
import { createNotification, notifyStaff, formatRelativeTime } from "@/lib/notifications";
import { computeLeaderboard, myPoints } from "@/lib/leaderboard";
import { ensurePlacementSeeking } from "@/lib/job-placements";
import { sendWhatsAppMessage } from "@/lib/twilio";
import { checkUsageQuota, recordAttempt, rateLimitMessage } from "@/lib/rate-limit";
import type { QuizResult, CourseStats } from "@/types/lms";
import type { NotificationCategory } from "@prisma/client";
import { getBankTransferDetails } from "@/lib/site-settings";
import { getCommunityUrl } from "@/lib/community";
import { getMySpace, saveSpaceProfile, ProfileError, syncBadges, durationMinutes } from "@/lib/my-space";
import { markBadgesSeen } from "@/lib/badges";
import { safeLink } from "@/lib/portfolio";
import { attemptRules, cleanAnswers } from "@/lib/quiz";
import { finishAttempt, afterAttempt } from "@/routes/quizzes";

const router = Router();

// Public: course catalog (content, not enrollment-gated) plus the full
// certificate registry, which is intentionally public — /verify and
// /certificate let anyone look up a credential by ID without signing in.
// Browsing structure/pricing is public; real lesson videos and quiz answer
// keys are NOT — those are gated per-course below by enrollment/staff role,
// computed from the caller's own session (optional here, not required).
router.get("/catalog", async (req, res) => {
  const session = await getSessionUser(req).catch(() => null);
  const isStaff = isTeachingStaff(session);

  let enrolledCourseIds = new Set<string>();
  if (session && !isStaff) {
    // Same rule as isEnrolled(): an enrollment row alone (e.g. a Paystack
    // checkout that was opened and abandoned) must not reveal paid lesson
    // videos or quiz answer keys — only a paid, admin-confirmed one does.
    const enrollments = await prisma.enrollment.findMany({
      where: { userId: session.id },
      select: { courseId: true, status: true, paymentStatus: true }
    });
    enrolledCourseIds = new Set(enrollments.filter(hasCourseAccess).map((e) => e.courseId));
  }

  const [courses, quizzes, assignments, certificates, studentCounts, ratings] = await Promise.all([
    prisma.course.findMany({ where: { isPublished: true }, include: { modules: { include: { lessons: true } } } }),
    prisma.quiz.findMany({ include: { questions: true } }),
    prisma.assignment.findMany(),
    prisma.certificate.findMany({ include: { user: { select: { name: true } }, course: { select: { title: true } } } }),
    prisma.enrollment.groupBy({ by: ["courseId"], where: { status: { in: ["ACTIVE", "COMPLETED"] } }, _count: { _all: true } }),
    prisma.review.groupBy({ by: ["courseId"], _avg: { rating: true }, _count: { _all: true } })
  ]);

  const canSeeCourse = (courseId: string) => isStaff || enrolledCourseIds.has(courseId);
  const studentsBy = new Map(studentCounts.map((r) => [r.courseId, r._count._all]));
  const ratingBy = new Map(ratings.map((r) => [r.courseId, r]));
  const stats = (c: (typeof courses)[number]): CourseStats => {
    const lessons = c.modules.flatMap((m) => m.lessons);
    const r = ratingBy.get(c.id);
    return {
      lessons: lessons.length,
      previewLessons: lessons.filter((l) => l.isFreePreview).length,
      totalMinutes: lessons.reduce((sum, l) => sum + durationMinutes(l.duration), 0),
      students: studentsBy.get(c.id) ?? 0,
      rating: { average: r?._avg.rating != null ? Math.round(r._avg.rating * 10) / 10 : null, count: r?._count._all ?? 0 }
    };
  };

  return res.json({
    courses: courses.map((c) => ({ ...mapCourse(c, canSeeCourse(c.id)), stats: stats(c) })),
    // Answer keys only for teaching staff: students get the right answers
    // and explanations in the review after they submit (routes/quizzes.ts).
    quizzes: quizzes.map((q) => mapQuiz(q, isStaff)),
    assignments: assignments.map(mapAssignment),
    certificates: certificates.map(mapCertificate)
  });
});

// Auth required, any role: points and ranks from real activity (see
// lib/leaderboard.ts). ?period=month for this Lagos month, else all time.
// Top 50, plus your own row if you're further down. Others' names are
// shortened to "First L."; students who opted out aren't listed.
router.get("/leaderboard", async (req, res) => {
  const session = await getSessionUser(req);
  if (!session) {
    return res.status(401).json({ error: "Not authenticated." });
  }
  const period = req.query.period === "month" ? "month" : "all";
  const all = await computeLeaderboard(session.id, period);
  const top = all.slice(0, 50);
  const me = all.find((r) => r.isMe);
  const leaderboard = me && !top.includes(me) ? [...top, me] : top;
  return res.json({ leaderboard, period, totalRanked: all.length });
});

// The signed-in student's points, level, ranks and badges (with progress
// towards the ones not earned yet). Null points for staff accounts.
router.get("/points/me", async (req, res) => {
  const session = await getSessionUser(req);
  if (!session) {
    return res.status(401).json({ error: "Not authenticated." });
  }
  const points = await myPoints(session.id);
  if (!points) return res.json({ points: null, badges: [] });
  const space = await getMySpace({ id: session.id, role: session.role });
  return res.json({ points, badges: space.badges });
});

// Show or hide yourself on the leaderboard: { hidden: boolean }.
router.patch("/leaderboard/visibility", async (req, res) => {
  const session = await getSessionUser(req);
  if (!session) {
    return res.status(401).json({ error: "Not authenticated." });
  }
  if (session.role !== "STUDENT") return res.status(400).json({ error: "Only students appear on the leaderboard." });
  if (typeof req.body?.hidden !== "boolean") return res.status(400).json({ error: "hidden must be true or false." });
  const hidden = req.body.hidden as boolean;
  await prisma.learningProfile.upsert({ where: { userId: session.id }, update: { leaderboardOptOut: hidden }, create: { userId: session.id, leaderboardOptOut: hidden } });
  return res.json({ hiddenFromLeaderboard: hidden });
});

// Auth required: the current user's own enrollment/progress/quiz state, plus
// submissions — their own if STUDENT, everyone's if INSTRUCTOR/ADMIN (the
// grading queue needs to see all of them).
router.get("/me", async (req, res) => {
  const session = await getSessionUser(req);
  if (!session) {
    return res.status(401).json({ error: "Not authenticated." });
  }

  const isStaff = isTeachingStaff(session);

  const [enrollments, progress, quizAttempts, submissions] = await Promise.all([
    prisma.enrollment.findMany({
      where: { userId: session.id },
      select: { id: true, courseId: true, status: true, paymentStatus: true, paymentPlan: true, amountPaid: true, totalDue: true, deliveryMode: true }
    }),
    prisma.userProgress.findMany({ where: { userId: session.id, isCompleted: true }, select: { lessonId: true } }),
    prisma.quizAttempt.findMany({ where: { userId: session.id }, orderBy: { createdAt: "desc" } }),
    prisma.submission.findMany({
      where: isStaff ? {} : { userId: session.id },
      include: { user: { select: { name: true, email: true } }, assignment: { select: { courseId: true } } },
      orderBy: { createdAt: "desc" }
    })
  ]);

  const quizResults: Record<string, QuizResult> = {};
  for (const attempt of quizAttempts) {
    if (quizResults[attempt.quizId]) continue;
    quizResults[attempt.quizId] = {
      quizId: attempt.quizId,
      userId: attempt.userId,
      score: attempt.score,
      passed: attempt.passed,
      selectedAnswers: attempt.answers as Record<string, number>,
      attemptedAt: attempt.createdAt.toISOString()
    };
  }

  // The WhatsApp community link, only for staff and students with a
  // confirmed registration (see lib/community.ts).
  const isStaffUser = isTeachingStaff(session);
  const communityUrl = isStaffUser || enrollments.some(hasCourseAccess) ? await getCommunityUrl() : null;

  return res.json({
    // Only courses the student can actually open (paid AND admin-confirmed).
    enrolledCourseIds: enrollments.filter(hasCourseAccess).map((e) => e.courseId),
    communityUrl,
    // Every registration with its state, so the UI can show "awaiting
    // payment" / "paid — awaiting admissions confirmation" / "active".
    enrollments: enrollments.map((e) => ({
      id: e.id,
      courseId: e.courseId,
      status: e.status,
      paymentStatus: e.paymentStatus,
      paymentPlan: e.paymentPlan,
      amountPaid: e.amountPaid,
      totalDue: e.totalDue,
      deliveryMode: e.deliveryMode,
      hasAccess: hasCourseAccess(e),
      awaitingApproval: e.status === "PENDING" && e.paymentStatus !== "PENDING" && e.paymentStatus !== "REFUNDED"
    })),
    completedLessonIds: progress.map((p) => p.lessonId),
    quizResults,
    submissions: submissions.map(mapSubmission)
  });
});

// "My Space": the student's personal dashboard data in one call (lib/my-space.ts).
router.get("/my-space", async (req, res) => {
  const session = await getSessionUser(req);
  if (!session) return res.status(401).json({ error: "Not authenticated." });
  return res.json(await getMySpace(session));
});

// The welcome-setup answers (goal, experience, weekly hours, why they joined).
// Partial updates allowed, so the same call edits them later.
router.patch("/my-space/profile", async (req, res) => {
  const session = await getSessionUser(req);
  if (!session) return res.status(401).json({ error: "Not authenticated." });
  try {
    const profile = await saveSpaceProfile(session.id, req.body ?? {});
    return res.json({ profile });
  } catch (err) {
    if (err instanceof ProfileError) return res.status(400).json({ error: err.message });
    throw err;
  }
});

// The dashboard has shown (celebrated) the student's new badges.
router.post("/my-space/badges/seen", async (req, res) => {
  const session = await getSessionUser(req);
  if (!session) return res.status(401).json({ error: "Not authenticated." });
  return res.json({ seen: await markBadgesSeen(session.id) });
});

router.post("/enroll", async (req, res) => {
  const session = await getSessionUser(req);
  if (!session) {
    return res.status(401).json({ error: "Not authenticated." });
  }

  const body = req.body ?? {};
  const courseId = typeof body.courseId === "string" ? body.courseId : "";
  const source = typeof body.source === "string" && body.source.trim() ? body.source.trim() : "website";
  const deliveryMode: "PHYSICAL_LAB" | "VIRTUAL_ZOOM" = body.deliveryMode === "VIRTUAL_ZOOM" ? "VIRTUAL_ZOOM" : "PHYSICAL_LAB";
  const paymentPlan = body.paymentPlan === "installment" ? "installment" : "full";
  // Paystack charges now go through POST /payments/init + /payments/verify,
  // which confirm against Paystack's own API before crediting anything —
  // this route only still exists for the "bank transfer" path, where a
  // human (admin) is always the one who turns PENDING into PAID_FULL/PARTIAL
  // via POST /admin/enrollments/:id/payment.
  const paymentMethod = body.paymentMethod === "bank" ? body.paymentMethod : null;
  const bankReference = typeof body.bankReference === "string" ? body.bankReference.trim() : "";

  if (!courseId) {
    return res.status(400).json({ error: "courseId is required." });
  }
  // Without a reference, a claimed bank transfer gives staff nothing to
  // match against the actual bank statement before confirming it.
  if (paymentMethod === "bank" && !bankReference) {
    return res.status(400).json({ error: "Please enter the transfer reference or narration you used." });
  }
  // No account set in Admin Settings means nowhere real to have paid into.
  if (paymentMethod === "bank" && !(await getBankTransferDetails())) {
    return res.status(400).json({ error: "Bank transfer isn't available right now. Please pay by card or contact admissions." });
  }

  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: {
      modules: {
        orderBy: { order: "asc" },
        take: 1,
        include: { lessons: { orderBy: { order: "asc" }, take: 1, select: { id: true } } }
      }
    }
  });
  if (!course) {
    return res.status(404).json({ error: "Course not found." });
  }

  // Without a payment method this is the staff-only "demo enroll" on the
  // course page. Students pay through /payments/init (card) or the bank
  // path here; letting them in without either only produced a registration
  // with nothing paid and a notification wrongly saying it was unlocked.
  const isStaffSession = isTeachingStaff(session);
  if (!paymentMethod && !isStaffSession) {
    return res.status(400).json({ error: "Choose a payment method to register for this course." });
  }

  const existing = await prisma.enrollment.findUnique({
    where: { userId_courseId: { userId: session.id, courseId } },
    select: { id: true, amountPaid: true, paymentStatus: true }
  });
  if (existing?.paymentStatus === "REFUNDED") {
    return res.status(400).json({ error: "This registration was refunded. Please contact admissions to re-register." });
  }

  const firstLessonId = course.modules[0]?.lessons[0]?.id ?? "les-1";

  // Already paid something (a card deposit, or a transfer staff recorded):
  // this is a transfer for the balance. Record the new reference for staff
  // to match, and leave the amounts and plan alone. Before, this
  // reset amountPaid to 0, wiping the deposit from the record.
  if (existing && existing.amountPaid > 0 && paymentMethod === "bank") {
    await prisma.enrollment.update({ where: { id: existing.id }, data: { paymentReference: bankReference } });
    await createNotification({
      userId: session.id,
      title: `Transfer details received: ${course.title}`,
      message: "Thanks. Admissions will match your transfer and update your balance.",
      category: "PAYMENT",
      linkUrl: "/dashboard"
    });
    await notifyStaff({
      title: `Balance transfer to match: ${course.title}`,
      message: `${session.name} reported a bank transfer (reference "${bankReference}"). Match it and record the new total.`,
      category: "PAYMENT",
      linkUrl: "/admin?tab=earnings"
    });
    const enrollments = await prisma.enrollment.findMany({ where: { userId: session.id }, select: { courseId: true } });
    return res.json({ enrolledCourseIds: enrollments.map((e) => e.courseId) });
  }
  if (existing && existing.amountPaid > 0) {
    // Staff demo enroll on a paid registration: nothing to change.
    const enrollments = await prisma.enrollment.findMany({ where: { userId: session.id }, select: { courseId: true } });
    return res.json({ enrolledCourseIds: enrollments.map((e) => e.courseId) });
  }

  const totalDue = paymentPlan === "installment" ? course.priceParts : course.priceFull;

  // Nothing paid yet. A bank-transfer registration lands PENDING: only an
  // admin can turn it into PAID_FULL/PARTIAL, via the admin-only
  // POST /admin/enrollments/:id/payment route.
  const baseData = {
    source,
    deliveryMode,
    paymentPlan,
    totalDue,
    amountPaid: 0,
    paymentStatus: "PENDING" as const,
    ...(paymentMethod === "bank" ? { paymentReference: bankReference } : {})
  };

  await prisma.enrollment.upsert({
    where: { userId_courseId: { userId: session.id, courseId } },
    update: baseData,
    create: { userId: session.id, courseId, status: "ACTIVE", ...baseData }
  });

  await createNotification({
    userId: session.id,
    title: paymentMethod === "bank" ? `Transfer details received: ${course.title}` : `Enrolled in ${course.title}`,
    message:
      paymentMethod === "bank"
        ? "Bank transfer logged. Admissions will verify it and confirm your registration."
        : "Staff demo enrollment. Click to open Lesson 1.",
    category: paymentMethod ? "PAYMENT" : "CLASS",
    linkUrl: paymentMethod === "bank" ? "/dashboard" : `/learn/${course.slug}/${firstLessonId}`
  });

  const enrollments = await prisma.enrollment.findMany({ where: { userId: session.id }, select: { courseId: true } });
  return res.json({ enrolledCourseIds: enrollments.map((e) => e.courseId) });
});

router.post("/progress", async (req, res) => {
  const session = await getSessionUser(req);
  if (!session) {
    return res.status(401).json({ error: "Not authenticated." });
  }

  const lessonId = typeof req.body?.lessonId === "string" ? req.body.lessonId : "";
  if (!lessonId) {
    return res.status(400).json({ error: "lessonId is required." });
  }

  const lesson = await prisma.lesson.findUnique({ where: { id: lessonId }, include: { module: { select: { courseId: true } } } });
  if (!lesson) {
    return res.status(404).json({ error: "Lesson not found." });
  }

  if (!isTeachingStaff(session) && (!isLearner(session) || !(await isEnrolled(session.id, lesson.module.courseId)))) {
    return res.status(403).json({ error: "You must be enrolled in this course to track lesson progress." });
  }

  const existing = await prisma.userProgress.findUnique({ where: { userId_lessonId: { userId: session.id, lessonId } } });

  if (existing) {
    await prisma.userProgress.delete({ where: { id: existing.id } });
  } else {
    await prisma.userProgress.create({ data: { userId: session.id, lessonId, isCompleted: true } });
    await recordLessonCompleted({ userId: session.id, courseId: lesson.module.courseId, lessonId });
    await touchLearningStreak(session.id);
  }

  await syncBadges(session.id);
  const progress = await prisma.userProgress.findMany({ where: { userId: session.id, isCompleted: true }, select: { lessonId: true } });
  return res.json({ completedLessonIds: progress.map((p) => p.lessonId) });
});

// Score is computed here from the DB's answer key, never trusted from the
// client — a student can't just POST { score: 100 }.
router.post("/quiz-attempts", async (req, res) => {
  const session = await getSessionUser(req);
  if (!session) {
    return res.status(401).json({ error: "Not authenticated." });
  }

  const body = req.body ?? {};
  const quizId = typeof body.quizId === "string" ? body.quizId : "";
  const answers = body.answers && typeof body.answers === "object" ? body.answers : {};
  if (!quizId) {
    return res.status(400).json({ error: "quizId is required." });
  }

  const quiz = await prisma.quiz.findUnique({ where: { id: quizId }, include: { questions: true, course: { select: { slug: true } } } });
  if (!quiz) {
    return res.status(404).json({ error: "Quiz not found." });
  }

  if (!isTeachingStaff(session) && (!isLearner(session) || !(await isEnrolled(session.id, quiz.courseId)))) {
    return res.status(403).json({ error: "You must be enrolled in this course to take its quiz." });
  }

  // Older one-step submit. Timed quizzes must use POST /api/quizzes/:id/start
  // and /sessions/:id/submit, so the clock is the server's, not the browser's.
  if (quiz.timeLimitMinutes) {
    return res.status(400).json({ error: "This quiz is timed: start it from the quiz page." });
  }
  const previous = await prisma.quizAttempt.findMany({ where: { userId: session.id, quizId }, select: { createdAt: true } });
  const rules = attemptRules(quiz, previous, new Date(), isTeachingStaff(session));
  if (rules.blocked) {
    return res.status(409).json({ error: rules.blocked, attemptsLeft: rules.attemptsLeft, nextAllowedAt: rules.nextAllowedAt?.toISOString() ?? null });
  }

  const cleaned = cleanAnswers(quiz.questions, answers);
  const { attempt, graded } = await finishAttempt({ userId: session.id, quiz, answers: cleaned, timeTakenSeconds: null });
  await afterAttempt(session.id, quiz, graded);

  const result: QuizResult & { review: typeof graded.review; pointsEarned: number; pointsPossible: number } = {
    quizId,
    userId: session.id,
    score: graded.score,
    passed: graded.passed,
    selectedAnswers: cleaned,
    attemptedAt: attempt.createdAt.toISOString(),
    review: graded.review,
    pointsEarned: graded.pointsEarned,
    pointsPossible: graded.pointsPossible
  };
  return res.json({ result });
});

router.post("/submissions", async (req, res) => {
  const session = await getSessionUser(req);
  if (!session) {
    return res.status(401).json({ error: "Not authenticated." });
  }

  const body = req.body ?? {};
  const assignmentId = typeof body.assignmentId === "string" ? body.assignmentId : "";
  const githubUrl = typeof body.githubUrl === "string" ? body.githubUrl.trim() : "";
  const liveDemoUrl = typeof body.liveDemoUrl === "string" ? body.liveDemoUrl.trim() : "";
  const notes = typeof body.notes === "string" ? body.notes.trim() : "";

  if (!assignmentId || !githubUrl) {
    return res.status(400).json({ error: "assignmentId and githubUrl are required." });
  }
  // Links are shown to staff and on the public portfolio: web addresses only.
  if (!safeLink(githubUrl) || (liveDemoUrl && !safeLink(liveDemoUrl))) {
    return res.status(400).json({ error: "Project links must be full web addresses starting with https://." });
  }

  const assignment = await prisma.assignment.findUnique({ where: { id: assignmentId }, include: { course: { select: { slug: true, title: true } } } });
  if (!assignment) {
    return res.status(404).json({ error: "Assignment not found." });
  }

  if (!isTeachingStaff(session) && (!isLearner(session) || !(await isEnrolled(session.id, assignment.courseId)))) {
    return res.status(403).json({ error: "You must be enrolled in this course to submit its capstone." });
  }

  const submission = await prisma.submission.upsert({
    where: { assignmentId_userId: { assignmentId, userId: session.id } },
    update: {
      githubUrl,
      liveDemoUrl: liveDemoUrl || null,
      notes: notes || null,
      status: "SUBMITTED",
      score: null,
      feedback: null,
      gradedBy: null,
      gradedAt: null
    },
    create: { assignmentId, userId: session.id, githubUrl, liveDemoUrl: liveDemoUrl || null, notes: notes || null, status: "SUBMITTED" },
    include: { user: { select: { name: true, email: true } }, assignment: { select: { courseId: true } } }
  });

  await recordAssignmentSubmitted({ userId: session.id, courseId: assignment.courseId, assignmentId });
  await touchLearningStreak(session.id);

  await createNotification({
    userId: session.id,
    title: `Capstone Submitted: ${assignment.title}`,
    message: "Your repository has been placed in the instructor grading queue.",
    category: "GRADING",
    linkUrl: `/learn/${assignment.course.slug}/assignment/${assignmentId}`
  });

  await notifyStaff({
    title: `New Capstone Submission — ${session.name}`,
    message: `${session.name} submitted "${assignment.title}" (${assignment.course.title}) for review.`,
    category: "GRADING",
    linkUrl: "/instructor/grading"
  });

  await syncBadges(session.id);
  return res.json({ submission: mapSubmission(submission) });
});

const CERT_PREFIX_BY_COURSE: Record<string, string> = {
  "web-dev": "WD",
  "ai-automation": "AI",
  "product-design": "UX",
  cybersecurity: "SEC"
};

function gradeTitleFor(score: number): string {
  if (score >= 90) return "Distinction (90%+)";
  if (score >= 75) return "Credit (75%+)";
  return "Pass";
}

router.post("/submissions/:id/grade", async (req, res) => {
  const session = await getSessionUser(req);
  if (!session || !isTeachingStaff(session)) {
    return res.status(403).json({ error: "Instructor access required." });
  }

  const { id } = req.params;
  const score = Number(req.body?.score);
  const feedback = typeof req.body?.feedback === "string" ? req.body.feedback.trim() : "";

  if (!Number.isFinite(score) || score < 0 || score > 100) {
    return res.status(400).json({ error: "score must be a number between 0 and 100." });
  }

  const existing = await prisma.submission.findUnique({
    where: { id },
    include: {
      assignment: { select: { id: true, title: true, courseId: true, type: true, course: { select: { slug: true, title: true } } } }
    }
  });
  if (!existing) {
    return res.status(404).json({ error: "Submission not found." });
  }

  const updated = await prisma.submission.update({
    where: { id },
    data: { score, feedback: feedback || null, status: "GRADED", gradedBy: session.name, gradedAt: new Date() },
    include: { user: { select: { name: true, email: true } }, assignment: { select: { courseId: true } } }
  });

  const assignmentKind = existing.assignment.type === "CAPSTONE" ? "Capstone" : "Milestone";
  await createNotification({
    userId: existing.userId,
    title: `${assignmentKind} Graded: ${score}/100`,
    message: feedback ? `${session.name}: "${feedback}"` : `${session.name} graded "${existing.assignment.title}" (${score}/100).`,
    category: "GRADING",
    linkUrl: `/learn/${existing.assignment.course.slug}/assignment/${existing.assignment.id}`
  });

  // Only the capstone issues a certificate — a milestone project is real,
  // graded practice along the way (PRD §4.2: "small projects... not one
  // big exam"), not the final credential.
  let certificate = null;
  if (score >= 70 && existing.assignment.type === "CAPSTONE") {
    const courseId = existing.assignment.courseId;
    const prefix = CERT_PREFIX_BY_COURSE[courseId] || "TECH";
    const randomCode = Math.floor(1000 + Math.random() * 9000);
    const certNumber = `BEMS-CERT-2026-${prefix}-${randomCode}`;

    const cert = await prisma.certificate.upsert({
      where: { userId_courseId: { userId: existing.userId, courseId } },
      update: {},
      create: {
        certNumber,
        userId: existing.userId,
        courseId,
        gradeTitle: gradeTitleFor(score),
        finalScore: score,
        qrVerifyUrl: `/verify/${certNumber}`
      },
      include: { user: { select: { name: true } }, course: { select: { title: true } } }
    });
    certificate = mapCertificate(cert);
    await ensurePlacementSeeking(existing.userId, courseId);

    await createNotification({
      userId: existing.userId,
      title: `Certificate Issued: ${cert.course.title}`,
      message: `Congratulations! Credential ${cert.certNumber} (${cert.gradeTitle}) is ready to view and download.`,
      category: "GRADING",
      linkUrl: `/certificate/${cert.id}`
    });
  }

  await syncBadges(existing.userId);
  return res.json({ submission: mapSubmission(updated), certificate });
});

// Public, fire-and-forget: logs a banner/QR landing-page visit so the admin
// analytics dashboard can compute real scan-to-registration conversion.
// Rate-limited per-IP — unauthenticated, anyone can hit it, and it writes
// a DB row per call.
router.post("/track-scan", async (req, res) => {
  const quotaKey = `track-scan:${req.ip || "unknown"}`;
  const quota = await checkUsageQuota(quotaKey, 60, 10 * 60 * 1000);
  if (quota.blocked) {
    return res.status(429).json({ error: rateLimitMessage(quota.retryAfterSeconds!) });
  }
  await recordAttempt(quotaKey, true);

  const body = req.body ?? {};
  const source = typeof body.source === "string" ? body.source.trim() : "";
  const courseId = typeof body.courseId === "string" ? body.courseId : null;

  if (!source) {
    return res.status(400).json({ error: "source is required." });
  }

  await prisma.qrScan.create({ data: { source, courseId } });
  return res.json({ ok: true });
});

// Public: PRD §4.1 step 3's lightweight lead form — "ask just 3 things."
// No account/Enrollment is created here; this is the lower-commitment step
// before the full checkout flow (/subscriptions). Rate-limited per-IP,
// same as signup — this is another unauthenticated write endpoint anyone
// can hit, and each call also triggers a real WhatsApp send.
router.post("/register-interest", async (req, res) => {
  const quotaKey = `register-interest:${req.ip || "unknown"}`;
  const quota = await checkUsageQuota(quotaKey, 8, 60 * 60 * 1000);
  if (quota.blocked) {
    return res.status(429).json({ error: rateLimitMessage(quota.retryAfterSeconds!) });
  }
  await recordAttempt(quotaKey, true);

  const body = req.body ?? {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const courseId = typeof body.courseId === "string" && body.courseId ? body.courseId : null;
  const source = typeof body.source === "string" && body.source.trim() ? body.source.trim() : "website";

  if (!name || !phone) {
    return res.status(400).json({ error: "name and phone are required." });
  }

  const lead = await prisma.lead.create({ data: { name, phone, courseId, source } });

  const course = courseId ? await prisma.course.findUnique({ where: { id: courseId }, select: { title: true } }) : null;

  // PRD §4.1 step 3's "instant WhatsApp reply" — a real, automatic send via
  // Twilio (best-effort: the sandbox can only reach numbers that opted in,
  // so whatsappSent tells the frontend whether to fall back to a manual
  // click-to-WhatsApp link instead of silently doing nothing).
  const whatsappResult = await sendWhatsAppMessage(
    phone,
    `Hi ${name.split(" ")[0]}! Thanks for registering interest in ${course?.title ?? "a BEMS FutureSkills track"} ` +
      `— BEMS Admissions will reach out shortly. Reply here any time with questions!`
  );

  await notifyStaff({
    title: "New Interest Registered",
    message: `${name} (${phone}) registered interest${course ? ` in ${course.title}` : ""}.`,
    category: "CLASS",
    linkUrl: "/admin?tab=admissions"
  });

  return res.json({ ok: true, leadId: lead.id, whatsappSent: whatsappResult.ok });
});

// PRD §4.2: "A public goal: each student states their goal in the class
// group... saying it out loud, in front of others." goalStatement lives on
// the caller's own Enrollment for this course.
router.patch("/my-goal", async (req, res) => {
  const session = await getSessionUser(req);
  if (!session) {
    return res.status(401).json({ error: "Not authenticated." });
  }

  const body = req.body ?? {};
  const courseId = typeof body.courseId === "string" ? body.courseId : "";
  const goalStatement = typeof body.goalStatement === "string" ? body.goalStatement.trim().slice(0, 240) : "";

  if (!courseId) {
    return res.status(400).json({ error: "courseId is required." });
  }

  const enrollment = await prisma.enrollment.findUnique({ where: { userId_courseId: { userId: session.id, courseId } } });
  if (!enrollment) {
    return res.status(404).json({ error: "You're not enrolled in this course." });
  }

  const updated = await prisma.enrollment.update({
    where: { id: enrollment.id },
    data: { goalStatement: goalStatement || null }
  });

  return res.json({ goalStatement: updated.goalStatement });
});

// "The class group" this app actually has: the stated goals of students
// learning the same course (self-paced, so everyone on the course, not a
// cohort). Only confirmed students are shown, newest first, at most 50.
router.get("/class-goals", async (req, res) => {
  const session = await getSessionUser(req);
  if (!session) {
    return res.status(401).json({ error: "Not authenticated." });
  }

  const courseId = typeof req.query.courseId === "string" ? req.query.courseId : "";
  if (!courseId) {
    return res.status(400).json({ error: "courseId is required." });
  }

  const myEnrollment = await prisma.enrollment.findUnique({
    where: { userId_courseId: { userId: session.id, courseId } },
    select: { id: true }
  });
  if (!myEnrollment) {
    return res.status(404).json({ error: "You're not enrolled in this course." });
  }

  const classmates = await prisma.enrollment.findMany({
    where: {
      courseId,
      goalStatement: { not: null },
      OR: [{ userId: session.id }, { status: { in: ["ACTIVE", "COMPLETED"] } }]
    },
    select: { userId: true, goalStatement: true, user: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 50
  });

  return res.json({
    goals: classmates.map((c) => ({
      userId: c.userId,
      name: c.user.name,
      goalStatement: c.goalStatement,
      isMe: c.userId === session.id
    }))
  });
});

// Public — real student reviews, same as the catalog/certificate registry.
// Returns both the review list and the average, so the frontend doesn't
// need a second request just to show a star rating on a course card.
router.get("/reviews", async (req, res) => {
  const courseId = typeof req.query.courseId === "string" ? req.query.courseId : "";
  if (!courseId) {
    return res.status(400).json({ error: "courseId is required." });
  }

  const reviews = await prisma.review.findMany({
    where: { courseId },
    include: { user: { select: { name: true, avatarUrl: true } } },
    orderBy: { createdAt: "desc" }
  });

  const average = reviews.length > 0 ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : 0;
  // How many reviews gave each star rating, for the course page's breakdown.
  const distribution: Record<"1" | "2" | "3" | "4" | "5", number> = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
  for (const r of reviews) {
    const key = String(r.rating) as keyof typeof distribution;
    if (key in distribution) distribution[key] += 1;
  }

  return res.json({
    average: Math.round(average * 10) / 10,
    count: reviews.length,
    distribution,
    reviews: reviews.map((r) => ({
      id: r.id,
      userId: r.userId,
      name: r.user.name,
      avatarUrl: r.user.avatarUrl,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt.toISOString()
    }))
  });
});

// Only a student who actually earned this course's Certificate can leave
// a review — "real student, real outcome," no moderation queue needed
// since the eligibility check already is the moderation.
router.post("/reviews", async (req, res) => {
  const session = await getSessionUser(req);
  if (!session) {
    return res.status(401).json({ error: "Not authenticated." });
  }

  const body = req.body ?? {};
  const courseId = typeof body.courseId === "string" ? body.courseId : "";
  const rating = Number(body.rating);
  const comment = typeof body.comment === "string" ? body.comment.trim().slice(0, 1000) : null;

  if (!courseId) {
    return res.status(400).json({ error: "courseId is required." });
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: "rating must be an integer from 1 to 5." });
  }

  const certificate = await prisma.certificate.findUnique({
    where: { userId_courseId: { userId: session.id, courseId } }
  });
  if (!certificate) {
    return res.status(403).json({ error: "You can only review a course after earning its certificate." });
  }

  const review = await prisma.review.upsert({
    where: { userId_courseId: { userId: session.id, courseId } },
    update: { rating, comment },
    create: { userId: session.id, courseId, rating, comment }
  });

  return res.json({ review });
});

const TRACKABLE_PAGES = new Set(["home", "subscriptions"]);

// Public, fire-and-forget: real page-view count for the two actual
// funnel-entry pages (PRD §4.1 step 2, "Visit the sign-up page"),
// deduped per anonymous visitorId per UTC day so a refresh-happy visitor
// doesn't inflate the number past what "N people visited" should mean.
router.post("/track-pageview", async (req, res) => {
  const quotaKey = `track-pageview:${req.ip || "unknown"}`;
  const quota = await checkUsageQuota(quotaKey, 120, 10 * 60 * 1000);
  if (quota.blocked) {
    return res.status(429).json({ error: rateLimitMessage(quota.retryAfterSeconds!) });
  }
  await recordAttempt(quotaKey, true);

  const body = req.body ?? {};
  const page = typeof body.page === "string" ? body.page : "";
  const visitorId = typeof body.visitorId === "string" ? body.visitorId.trim() : "";
  const source = typeof body.source === "string" && body.source.trim() ? body.source.trim() : null;

  if (!TRACKABLE_PAGES.has(page)) {
    return res.status(400).json({ error: "page must be one of: home, subscriptions." });
  }
  if (!visitorId) {
    return res.status(400).json({ error: "visitorId is required." });
  }

  const startOfToday = new Date();
  startOfToday.setUTCHours(0, 0, 0, 0);

  const alreadyCountedToday = await prisma.pageView.findFirst({
    where: { page, visitorId, createdAt: { gte: startOfToday } },
    select: { id: true }
  });
  if (!alreadyCountedToday) {
    await prisma.pageView.create({ data: { page, visitorId, source } });
  }

  return res.json({ ok: true });
});

async function listFormattedNotifications(userId: string) {
  const records = await prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 30 });
  return records.map((n) => ({
    id: n.id,
    title: n.title,
    message: n.message,
    category: n.category,
    timestamp: formatRelativeTime(n.createdAt),
    read: n.read,
    linkUrl: n.linkUrl ?? undefined
  }));
}

router.get("/notifications", async (req, res) => {
  try {
    const session = await getSessionUser(req);
    if (!session) {
      return res.json({ notifications: [] });
    }

    const existingCount = await prisma.notification.count({ where: { userId: session.id } });

    if (existingCount === 0) {
      const user = await prisma.user.findUnique({
        where: { id: session.id },
        include: {
          enrollments: {
            include: { course: { select: { title: true, slug: true } } },
            orderBy: { createdAt: "desc" },
            take: 3
          },
          certificates: { include: { course: { select: { title: true } } }, orderBy: { issuedAt: "desc" }, take: 2 },
          submissions: {
            include: { assignment: { select: { id: true, title: true, course: { select: { slug: true } } } } },
            orderBy: { createdAt: "desc" },
            take: 2
          }
        }
      });

      if (user) {
        const seedItems: Array<{
          userId: string;
          title: string;
          message: string;
          category: NotificationCategory;
          read: boolean;
          linkUrl?: string;
        }> = [];

        for (const cert of user.certificates) {
          seedItems.push({
            userId: user.id,
            title: `Certificate Issued: ${cert.course.title}`,
            message: `Your verified credential (${cert.certNumber}) is ready to view and share.`,
            category: "GRADING",
            read: false,
            linkUrl: `/certificate/${cert.id}`
          });
        }

        for (const sub of user.submissions) {
          if (sub.status === "GRADED" || sub.status === "RESUBMISSION_REQUESTED") {
            seedItems.push({
              userId: user.id,
              title: sub.status === "GRADED" ? `Capstone Graded${sub.score !== null ? `: ${sub.score}/100` : ""}` : "Capstone Revision Requested",
              message: `${sub.assignment.title} has been reviewed by an instructor.`,
              category: "GRADING",
              read: false,
              linkUrl: `/learn/${sub.assignment.course.slug}/assignment/${sub.assignment.id}`
            });
          }
        }

        for (const enr of user.enrollments) {
          if (enr.paymentStatus === "PENDING") {
            seedItems.push({
              userId: user.id,
              title: "Pending Tuition Verification",
              message: `Your enrollment in ${enr.course.title} is awaiting payment confirmation.`,
              category: "PAYMENT",
              read: false,
              linkUrl: "/dashboard"
            });
          } else {
            seedItems.push({
              userId: user.id,
              title: `Enrolled: ${enr.course.title}`,
              message: `Welcome to ${enr.course.title}! Learn at your own pace: lessons, quizzes and projects are open any time.`,
              category: "CLASS",
              read: true,
              linkUrl: `/learn/${enr.course.slug}`
            });
          }
        }

        if (user.role === "INSTRUCTOR" || user.role === "ADMIN") {
          const pendingCount = await prisma.submission.count({ where: { status: "SUBMITTED" } });
          if (pendingCount > 0) {
            seedItems.push({
              userId: user.id,
              title: "Pending Capstone Reviews",
              message: `There ${pendingCount === 1 ? "is 1 student submission" : `are ${pendingCount} student submissions`} awaiting instructor grading.`,
              category: "GRADING",
              read: false,
              linkUrl: "/instructor/grading"
            });
          }
        }

        if (seedItems.length === 0) {
          seedItems.push({
            userId: user.id,
            title: "Welcome to BICTDA Academy",
            message: `Hello ${user.name}! Explore industry-aligned tracks, interactive labs, and AI tutoring.`,
            category: "GAMIFICATION",
            read: false,
            linkUrl: "/courses"
          });
        }

        await prisma.notification.createMany({ data: seedItems });
      }
    }

    const notifications = await listFormattedNotifications(session.id);
    return res.json({ notifications });
  } catch (error) {
    console.error("GET /lms/notifications error:", error);
    return res.status(500).json({ error: "Failed to load notifications" });
  }
});

router.patch("/notifications", async (req, res) => {
  try {
    const session = await getSessionUser(req);
    if (!session) {
      return res.status(401).json({ error: "Authentication required" });
    }

    const body = req.body ?? {};
    const { id, markAll, markAllRead } = body as { id?: string; markAll?: boolean; markAllRead?: boolean };

    if (markAll || markAllRead) {
      await prisma.notification.updateMany({ where: { userId: session.id, read: false }, data: { read: true } });
    } else if (id) {
      await prisma.notification.updateMany({ where: { id, userId: session.id }, data: { read: true } });
    } else {
      return res.status(400).json({ error: "Provide notification id or markAllRead: true" });
    }

    const notifications = await listFormattedNotifications(session.id);
    return res.json({ notifications });
  } catch (error) {
    console.error("PATCH /lms/notifications error:", error);
    return res.status(500).json({ error: "Failed to update notification status" });
  }
});

export default router;
