import { hash } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  E2E_LEADERBOARD_PEER,
  E2E_PASSWORD,
  E2E_POINTS_STUDENTS,
  E2E_USERS
} from "../../e2e/test-data";

function assertThrowawayDatabase(connectionString: string | undefined) {
  if (process.env.E2E_TEST_DATABASE !== "1" || !connectionString) {
    throw new Error("E2E seed requires E2E_TEST_DATABASE=1 and DATABASE_URL.");
  }

  const database = new URL(connectionString);
  if (
    !["localhost", "127.0.0.1"].includes(database.hostname) ||
    database.pathname !== "/bems_e2e_test"
  ) {
    throw new Error("E2E seed is restricted to the local bems_e2e_test database.");
  }
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  assertThrowawayDatabase(connectionString);

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: connectionString! })
  });

  try {
    const passwordHash = await hash(E2E_PASSWORD, 10);
    await prisma.siteSettings.upsert({
      where: { id: "singleton" },
      update: {
        bankName: "E2E Test Bank",
        bankAccountName: "BEMS E2E Test Account",
        bankAccountNumber: "0123456789"
      },
      create: {
        id: "singleton",
        bankName: "E2E Test Bank",
        bankAccountName: "BEMS E2E Test Account",
        bankAccountNumber: "0123456789"
      }
    });

    for (const account of E2E_USERS) {
      await prisma.user.upsert({
        where: { email: account.email },
        update: {
          name: account.name,
          passwordHash,
          role: account.role,
          extraRoles: account.extraRoles,
          deactivatedAt: null,
          tokenVersion: 0
        },
        create: {
          name: account.name,
          email: account.email,
          passwordHash,
          role: account.role,
          extraRoles: account.extraRoles
        }
      });
    }

    const student = await prisma.user.findUniqueOrThrow({
      where: { email: "e2e-student@example.test" },
      select: { id: true }
    });
    const course = await prisma.course.upsert({
      where: { slug: "e2e-test-course" },
      update: {
        title: "E2E Test Course",
        level: "Beginner",
        duration: "Self-paced",
        status: "ACTIVE",
        isPublished: true
      },
      create: {
        slug: "e2e-test-course",
        title: "E2E Test Course",
        tutor: "E2E Tutor",
        tutorRole: "Tutor",
        tagline: "Seeded only for isolated browser tests.",
        duration: "Self-paced",
        level: "Beginner",
        priceFull: 1000,
        priceParts: 1000,
        deposit: 1000,
        finalProject: "E2E test project",
        status: "ACTIVE",
        isPublished: true
      }
    });

    const tutor = await prisma.user.findUniqueOrThrow({
      where: { email: "e2e-tutor@example.test" },
      select: { id: true }
    });
    await prisma.courseInstructor.upsert({
      where: {
        userId_courseId: { userId: tutor.id, courseId: course.id }
      },
      update: {},
      create: { userId: tutor.id, courseId: course.id }
    });

    await prisma.examSession.deleteMany({
      where: { examId: { in: ["e2e-open-exam", "e2e-upcoming-exam"] } }
    });

    const openExam = await prisma.exam.upsert({
      where: { id: "e2e-open-exam" },
      update: {
        courseId: course.id,
        title: "E2E Open Exam",
        instructions: "Answer the three seeded questions.",
        durationMinutes: 1,
        opensAt: new Date(Date.now() - 60 * 60 * 1000),
        closesAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        passingScore: 50,
        maxAttempts: 1,
        questionsPerPaper: null,
        shuffleQuestions: false,
        shuffleOptions: false,
        showReview: true,
        requireFullscreen: true,
        blockCopyPaste: true,
        maxWarnings: 2,
        status: "PUBLISHED",
        publishedAt: new Date(),
        resultsReleasedAt: null
      },
      create: {
        id: "e2e-open-exam",
        courseId: course.id,
        title: "E2E Open Exam",
        instructions: "Answer the three seeded questions.",
        durationMinutes: 1,
        opensAt: new Date(Date.now() - 60 * 60 * 1000),
        closesAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        passingScore: 50,
        maxAttempts: 1,
        shuffleQuestions: false,
        shuffleOptions: false,
        showReview: true,
        requireFullscreen: true,
        blockCopyPaste: true,
        maxWarnings: 2,
        status: "PUBLISHED",
        publishedAt: new Date(),
        createdById: tutor.id
      }
    });

    const examQuestions = [
      {
        id: "e2e-exam-single",
        examId: openExam.id,
        type: "SINGLE",
        prompt: "E2E exam: which number is four?",
        options: ["4", "5", "6"],
        correctOption: 0,
        correctOptions: [],
        acceptedAnswers: [],
        points: 1,
        order: 1,
        explanation: "4 is the correct seeded answer."
      },
      {
        id: "e2e-exam-true-false",
        examId: openExam.id,
        type: "TRUE_FALSE",
        prompt: "E2E exam: HTML is markup.",
        options: ["True", "False"],
        correctOption: 0,
        correctOptions: [],
        acceptedAnswers: [],
        points: 1,
        order: 2,
        explanation: "HTML is markup."
      },
      {
        id: "e2e-exam-short-text",
        examId: openExam.id,
        type: "SHORT_TEXT",
        prompt: "E2E exam: enter the institute name.",
        options: [],
        correctOption: 0,
        correctOptions: [],
        acceptedAnswers: ["BEMS"],
        points: 1,
        order: 3,
        explanation: "The accepted answer is BEMS."
      }
    ];
    for (const question of examQuestions) {
      await prisma.examQuestion.upsert({
        where: { id: question.id },
        update: question,
        create: question
      });
    }

    await prisma.exam.upsert({
      where: { id: "e2e-upcoming-exam" },
      update: {
        courseId: course.id,
        title: "E2E Upcoming Exam",
        instructions: "This exam opens later.",
        durationMinutes: 30,
        opensAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        closesAt: new Date(Date.now() + 26 * 60 * 60 * 1000),
        passingScore: 50,
        maxAttempts: 1,
        shuffleQuestions: true,
        shuffleOptions: true,
        showReview: true,
        requireFullscreen: true,
        blockCopyPaste: true,
        maxWarnings: 2,
        status: "PUBLISHED",
        publishedAt: new Date(),
        resultsReleasedAt: null
      },
      create: {
        id: "e2e-upcoming-exam",
        courseId: course.id,
        title: "E2E Upcoming Exam",
        instructions: "This exam opens later.",
        durationMinutes: 30,
        opensAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        closesAt: new Date(Date.now() + 26 * 60 * 60 * 1000),
        passingScore: 50,
        maxAttempts: 1,
        shuffleQuestions: true,
        shuffleOptions: true,
        showReview: true,
        requireFullscreen: true,
        blockCopyPaste: true,
        maxWarnings: 2,
        status: "PUBLISHED",
        publishedAt: new Date(),
        createdById: tutor.id
      }
    });

    const previewModule = await prisma.module.upsert({
      where: { id: "e2e-test-preview-module" },
      update: {
        title: "E2E Preview Module",
        order: 1,
        courseId: course.id
      },
      create: {
        id: "e2e-test-preview-module",
        title: "E2E Preview Module",
        order: 1,
        courseId: course.id
      }
    });

    const lockedModule = await prisma.module.upsert({
      where: { id: "e2e-test-locked-module" },
      update: {
        title: "E2E Locked Module",
        order: 2,
        courseId: course.id
      },
      create: {
        id: "e2e-test-locked-module",
        title: "E2E Locked Module",
        order: 2,
        courseId: course.id
      }
    });

    await prisma.lesson.upsert({
      where: { id: "e2e-test-free-preview" },
      update: {
        title: "E2E Free Preview Lesson",
        slug: "e2e-free-preview",
        description: "A short preview lesson seeded for browser tests.",
        videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
        duration: "15:00",
        order: 1,
        isFreePreview: true,
        moduleId: previewModule.id
      },
      create: {
        id: "e2e-test-free-preview",
        title: "E2E Free Preview Lesson",
        slug: "e2e-free-preview",
        description: "A short preview lesson seeded for browser tests.",
        videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
        duration: "15:00",
        order: 1,
        isFreePreview: true,
        moduleId: previewModule.id
      }
    });

    await prisma.lesson.upsert({
      where: { id: "e2e-test-locked-lesson" },
      update: {
        title: "E2E Enrolled Lesson",
        slug: "e2e-enrolled-lesson",
        description: "A locked lesson used to verify catalogue and lesson access.",
        videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
        duration: "45:00",
        order: 1,
        isFreePreview: false,
        moduleId: lockedModule.id
      },
      create: {
        id: "e2e-test-locked-lesson",
        title: "E2E Enrolled Lesson",
        slug: "e2e-enrolled-lesson",
        description: "A locked lesson used to verify catalogue and lesson access.",
        videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
        duration: "45:00",
        order: 1,
        isFreePreview: false,
        moduleId: lockedModule.id
      }
    });

    for (const pointsAccount of Object.values(E2E_POINTS_STUDENTS)) {
      const pointsStudent = await prisma.user.upsert({
        where: { email: pointsAccount.email },
        update: {
          name: pointsAccount.name,
          passwordHash,
          role: "STUDENT",
          extraRoles: [],
          deactivatedAt: null,
          tokenVersion: 0
        },
        create: {
          name: pointsAccount.name,
          email: pointsAccount.email,
          passwordHash,
          role: "STUDENT"
        }
      });

      await prisma.learningProfile.upsert({
        where: { userId: pointsStudent.id },
        update: { learningStreak: 0, leaderboardOptOut: false },
        create: { userId: pointsStudent.id }
      });
      await prisma.enrollment.upsert({
        where: {
          userId_courseId: { userId: pointsStudent.id, courseId: course.id }
        },
        update: {
          status: "ACTIVE",
          paymentPlan: "full",
          amountPaid: 1000,
          totalDue: 1000,
          paymentStatus: "PAID_FULL",
          paymentReference: `e2e-points-${pointsStudent.id}`,
          source: "e2e"
        },
        create: {
          userId: pointsStudent.id,
          courseId: course.id,
          status: "ACTIVE",
          paymentPlan: "full",
          amountPaid: 1000,
          totalDue: 1000,
          paymentStatus: "PAID_FULL",
          paymentReference: `e2e-points-${pointsStudent.id}`,
          source: "e2e"
        }
      });
    }

    const classroomTutor = await prisma.user.findUniqueOrThrow({
      where: { email: "e2e-tutor@example.test" },
      select: { id: true }
    });
    await prisma.courseInstructor.upsert({
      where: {
        userId_courseId: { userId: classroomTutor.id, courseId: course.id }
      },
      update: {},
      create: { userId: classroomTutor.id, courseId: course.id }
    });
    const classroomStudent = await prisma.user.findUniqueOrThrow({
      where: { email: E2E_POINTS_STUDENTS.desktop.email },
      select: { id: true }
    });

    const classroomSessions = [
      {
        id: "e2e-classroom-soon",
        title: "E2E Classroom Starting Soon",
        scheduledAt: new Date(Date.now() + 30 * 60 * 1000),
        durationMinutes: 60,
        meetingUrl: "https://meet.example.test/e2e-classroom-soon",
        recordingUrl: null,
        meetProvider: "MANUAL",
        meetSpace: null,
        attendanceSyncedAt: null
      },
      {
        id: "e2e-classroom-past",
        title: "E2E Classroom Past Session",
        scheduledAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
        durationMinutes: 60,
        meetingUrl: "https://meet.example.test/e2e-classroom-past",
        recordingUrl: "https://drive.example.test/e2e-classroom-recording",
        meetProvider: "MANUAL",
        meetSpace: null,
        attendanceSyncedAt: null
      },
      {
        id: "e2e-classroom-suggestions",
        title: "E2E Classroom Attendance Suggestions",
        scheduledAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
        durationMinutes: 60,
        meetingUrl: "https://meet.example.test/e2e-classroom-suggestions",
        recordingUrl: null,
        meetProvider: "GOOGLE_MEET",
        meetSpace: "spaces/e2e-classroom-suggestions",
        attendanceSyncedAt: new Date()
      }
    ];

    for (const session of classroomSessions) {
      await prisma.liveSession.upsert({
        where: { id: session.id },
        update: {
          ...session,
          courseId: course.id,
          description: "Seeded for EMS classroom browser tests.",
          location: "ONLINE",
          visibility: "STUDENTS",
          cancelledAt: null,
          cancelReason: null,
          meetAccess: "OPEN",
          meetError: null,
          recordingFoundUrl: null,
          type: "CLASS"
        },
        create: {
          ...session,
          courseId: course.id,
          description: "Seeded for EMS classroom browser tests.",
          location: "ONLINE",
          visibility: "STUDENTS",
          cancelledAt: null,
          cancelReason: null,
          meetAccess: "OPEN",
          meetError: null,
          recordingFoundUrl: null,
          type: "CLASS"
        }
      });
    }

    await prisma.classJoin.deleteMany({
      where: {
        sessionId: {
          in: ["e2e-classroom-soon", "e2e-classroom-past", "e2e-classroom-suggestions"]
        }
      }
    });
    await prisma.meetParticipant.deleteMany({
      where: { sessionId: "e2e-classroom-suggestions" }
    });
    await prisma.attendanceRecord.deleteMany({
      where: {
        sessionId: {
          in: ["e2e-classroom-soon", "e2e-classroom-past", "e2e-classroom-suggestions"]
        }
      }
    });
    await prisma.attendanceRecord.create({
      data: {
        sessionId: "e2e-classroom-past",
        userId: classroomStudent.id,
        present: true
      }
    });
    await prisma.classJoin.create({
      data: {
        sessionId: "e2e-classroom-suggestions",
        userId: classroomStudent.id
      }
    });
    await prisma.meetParticipant.create({
      data: {
        sessionId: "e2e-classroom-suggestions",
        participant: "conferenceRecords/e2e/participants/classroom-student",
        displayName: E2E_POINTS_STUDENTS.desktop.name,
        minutes: 45,
        matchedUserId: classroomStudent.id
      }
    });

    const leaderboardPeer = await prisma.user.upsert({
      where: { email: E2E_LEADERBOARD_PEER.email },
      update: {
        name: E2E_LEADERBOARD_PEER.name,
        passwordHash,
        role: "STUDENT",
        extraRoles: [],
        deactivatedAt: null,
        tokenVersion: 0
      },
      create: {
        name: E2E_LEADERBOARD_PEER.name,
        email: E2E_LEADERBOARD_PEER.email,
        passwordHash,
        role: "STUDENT"
      }
    });
    await prisma.learningProfile.upsert({
      where: { userId: leaderboardPeer.id },
      update: { learningStreak: 0, leaderboardOptOut: false },
      create: { userId: leaderboardPeer.id }
    });
    const peerActivityAt = new Date();
    await prisma.userProgress.upsert({
      where: {
        userId_lessonId: {
          userId: leaderboardPeer.id,
          lessonId: "e2e-test-locked-lesson"
        }
      },
      update: { isCompleted: true, completedAt: peerActivityAt },
      create: {
        userId: leaderboardPeer.id,
        lessonId: "e2e-test-locked-lesson",
        isCompleted: true,
        completedAt: peerActivityAt
      }
    });

    const longCourse = await prisma.course.upsert({
      where: { slug: "e2e-intermediate-analytics" },
      update: {
        title: "E2E Intermediate Analytics",
        level: "Intermediate",
        duration: "Self-paced",
        status: "ACTIVE",
        isPublished: true
      },
      create: {
        slug: "e2e-intermediate-analytics",
        title: "E2E Intermediate Analytics",
        tutor: "E2E Tutor",
        tutorRole: "Tutor",
        tagline: "A long-form course used to test catalogue filters.",
        duration: "Self-paced",
        level: "Intermediate",
        priceFull: 2000,
        priceParts: 2000,
        deposit: 2000,
        finalProject: "E2E analytics test project",
        status: "ACTIVE",
        isPublished: true
      }
    });

    const longModule = await prisma.module.upsert({
      where: { id: "e2e-intermediate-module" },
      update: {
        title: "E2E Analytics Module",
        order: 1,
        courseId: longCourse.id
      },
      create: {
        id: "e2e-intermediate-module",
        title: "E2E Analytics Module",
        order: 1,
        courseId: longCourse.id
      }
    });

    await prisma.lesson.upsert({
      where: { id: "e2e-intermediate-long-lesson" },
      update: {
        title: "E2E Long Analytics Lesson",
        slug: "e2e-long-analytics-lesson",
        description: "A longer lesson used to exercise the catalogue length filter.",
        duration: "3:00:00",
        order: 1,
        isFreePreview: false,
        moduleId: longModule.id
      },
      create: {
        id: "e2e-intermediate-long-lesson",
        title: "E2E Long Analytics Lesson",
        slug: "e2e-long-analytics-lesson",
        description: "A longer lesson used to exercise the catalogue length filter.",
        duration: "3:00:00",
        order: 1,
        isFreePreview: false,
        moduleId: longModule.id
      }
    });

    const quizCourse = await prisma.course.upsert({
      where: { slug: "e2e-quiz-course" },
      update: {
        title: "E2E Quiz Course",
        duration: "Self-paced",
        level: "Beginner",
        status: "ACTIVE",
        isPublished: true
      },
      create: {
        slug: "e2e-quiz-course",
        title: "E2E Quiz Course",
        tutor: "E2E Tutor",
        tutorRole: "Tutor",
        tagline: "A course seeded for quiz browser tests.",
        duration: "Self-paced",
        level: "Beginner",
        priceFull: 1000,
        priceParts: 1000,
        deposit: 1000,
        finalProject: "E2E quiz test project",
        status: "ACTIVE",
        isPublished: true
      }
    });

    await prisma.enrollment.upsert({
      where: {
        userId_courseId: { userId: student.id, courseId: quizCourse.id }
      },
      update: {
        status: "ACTIVE",
        paymentPlan: "full",
        amountPaid: 1000,
        totalDue: 1000,
        paymentStatus: "PAID_FULL",
        paymentReference: "e2e-quiz-enrollment",
        source: "e2e"
      },
      create: {
        userId: student.id,
        courseId: quizCourse.id,
        status: "ACTIVE",
        paymentPlan: "full",
        amountPaid: 1000,
        totalDue: 1000,
        paymentStatus: "PAID_FULL",
        paymentReference: "e2e-quiz-enrollment",
        source: "e2e"
      }
    });

    const quiz = await prisma.quiz.upsert({
      where: { id: "e2e-all-question-types" },
      update: {
        title: "E2E All Question Types Quiz",
        description: "A timed quiz covering each supported question type.",
        passingScore: 75,
        timeLimitMinutes: 1,
        shuffleQuestions: false,
        shuffleOptions: false,
        maxAttempts: 1,
        retakeCooldownMinutes: 0,
        courseId: quizCourse.id
      },
      create: {
        id: "e2e-all-question-types",
        title: "E2E All Question Types Quiz",
        description: "A timed quiz covering each supported question type.",
        passingScore: 75,
        timeLimitMinutes: 1,
        shuffleQuestions: false,
        shuffleOptions: false,
        maxAttempts: 1,
        retakeCooldownMinutes: 0,
        courseId: quizCourse.id
      }
    });

    const quizQuestions = [
      {
        id: "e2e-quiz-single",
        type: "SINGLE",
        prompt: "E2E single-choice question",
        options: ["Incorrect single answer", "Correct single answer"],
        correctOption: 1,
        correctOptions: [1],
        acceptedAnswers: [],
        order: 1,
        explanation: "The single-choice answer is correct."
      },
      {
        id: "e2e-quiz-multiple",
        type: "MULTIPLE",
        prompt: "E2E multiple-select question",
        options: ["Correct multiple A", "Distractor multiple", "Correct multiple B"],
        correctOption: 0,
        correctOptions: [0, 2],
        acceptedAnswers: [],
        order: 2,
        explanation: "Select both correct options and no distractors."
      },
      {
        id: "e2e-quiz-true-false",
        type: "TRUE_FALSE",
        prompt: "E2E true-or-false question",
        options: ["True", "False"],
        correctOption: 0,
        correctOptions: [0],
        acceptedAnswers: [],
        order: 3,
        explanation: "The seeded statement is true."
      },
      {
        id: "e2e-quiz-short-text",
        type: "SHORT_TEXT",
        prompt: "E2E short-text question",
        options: [],
        correctOption: 0,
        correctOptions: [],
        acceptedAnswers: ["BEMS"],
        order: 4,
        explanation: "The accepted short answer is BEMS."
      }
    ];

    for (const question of quizQuestions) {
      await prisma.question.upsert({
        where: { id: question.id },
        update: {
          ...question,
          points: 1,
          imageUrl: null,
          quizId: quiz.id
        },
        create: {
          ...question,
          points: 1,
          imageUrl: null,
          quizId: quiz.id
        }
      });
    }

    const liveSessions = [
      {
        id: "e2e-live-public-session",
        title: "E2E Public Live Session",
        description: "A public session for browser-test coverage.",
        scheduledAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
        durationMinutes: 60,
        location: "ONLINE",
        visibility: "PUBLIC",
        meetingUrl: "https://meet.example.test/e2e-public",
        type: "CLASS" as const,
        cancelledAt: null,
        cancelReason: null,
        recordingUrl: null,
        courseId: quizCourse.id
      },
      {
        id: "e2e-live-students-session",
        title: "E2E Students-Only Live Session",
        description: "A confirmed-students-only session for browser-test coverage.",
        scheduledAt: new Date(Date.now() - 5 * 60 * 1000),
        durationMinutes: 480,
        location: "ONLINE",
        visibility: "STUDENTS",
        meetingUrl: "https://meet.example.test/e2e-students",
        type: "CLASS" as const,
        cancelledAt: null,
        cancelReason: null,
        recordingUrl: null,
        courseId: quizCourse.id
      }
    ];

    for (const session of liveSessions) {
      await prisma.liveSession.upsert({
        where: { id: session.id },
        update: session,
        create: session
      });
    }

    await prisma.enrollment.upsert({
      where: {
        userId_courseId: { userId: student.id, courseId: course.id }
      },
      update: {
        status: "PENDING",
        paymentPlan: "full",
        amountPaid: 1000,
        totalDue: 1000,
        paymentStatus: "PAID_FULL",
        paymentReference: "e2e-paid-registration",
        source: "e2e"
      },
      create: {
        userId: student.id,
        courseId: course.id,
        status: "PENDING",
        paymentPlan: "full",
        amountPaid: 1000,
        totalDue: 1000,
        paymentStatus: "PAID_FULL",
        paymentReference: "e2e-paid-registration",
        source: "e2e"
      }
    });

    // The four real BEMS courses (same ids and slugs as the live site), so
    // pages built around them, like the home page course gallery, have
    // something to show. No lessons: other tests use the E2E courses above.
    const realCourses = [
      {
        slug: "web-dev",
        title: "Web Development",
        badge: "Most Popular",
        priceFull: 79000,
        priceParts: 90000,
        deposit: 35000
      },
      {
        slug: "ai-automation",
        title: "AI & Automation",
        badge: "High Demand 2026",
        priceFull: 84000,
        priceParts: 95000,
        deposit: 35000
      },
      {
        slug: "product-design",
        title: "Product Design (UI/UX)",
        badge: "Creative Tech",
        priceFull: 70000,
        priceParts: 80000,
        deposit: 30000
      },
      {
        slug: "cybersecurity",
        title: "Cybersecurity",
        badge: "Critical Skill",
        priceFull: 79000,
        priceParts: 90000,
        deposit: 35000
      }
    ];
    for (const c of realCourses) {
      await prisma.course.upsert({
        where: { slug: c.slug },
        update: {
          title: c.title,
          badge: c.badge,
          priceFull: c.priceFull,
          priceParts: c.priceParts,
          deposit: c.deposit,
          status: "ACTIVE",
          isPublished: true
        },
        create: {
          id: c.slug,
          slug: c.slug,
          title: c.title,
          badge: c.badge,
          tutor: "E2E Tutor",
          tutorRole: "Tutor",
          tagline: `${c.title} (seeded for browser tests).`,
          duration: "Self-paced",
          level: "Beginner",
          priceFull: c.priceFull,
          priceParts: c.priceParts,
          deposit: c.deposit,
          finalProject: "E2E test project",
          status: "ACTIVE",
          isPublished: true
        }
      });
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Could not seed E2E database:", error);
  process.exitCode = 1;
});
