export type UserRole = 'STUDENT' | 'INSTRUCTOR' | 'ADMIN' | 'FINANCE' | 'ADMISSIONS' | 'MANAGEMENT';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
}

export interface Lesson {
  id: string;
  title: string;
  slug: string;
  duration: string;
  videoUrl: string;
  description: string;
  isFreePreview?: boolean;
}

export interface Module {
  id: string;
  title: string;
  order: number;
  lessons: Lesson[];
}

export interface LMSCourse {
  id: string;
  slug: string;
  title: string;
  badge: string;
  tutor: string;
  tutorRole: string;
  tutorPhotoUrl?: string | null;
  tutorAvatar?: string;
  schedule: string;
  duration: string;
  delivery: string;
  tagline: string;
  priceFull: number;
  priceParts: number;
  deposit: number;
  finalProject: string;
  /** "Beginner" | "Intermediate" | "Advanced" (database default "Beginner"). */
  level?: string;
  modules: Module[];
  /** Catalogue card figures; only on GET /api/lms/catalog. */
  stats?: CourseStats;
}

export interface CourseStats {
  lessons: number;
  previewLessons: number;
  /** Sum of lesson lengths, in minutes. */
  totalMinutes: number;
  /** Confirmed students (active or finished). */
  students: number;
  /** average is null until the course has a review. */
  rating: { average: number | null; count: number };
}

export interface Enrollment {
  id: string;
  userId: string;
  courseId: string;
  status: 'ACTIVE' | 'PENDING' | 'COMPLETED';
  enrolledAt: string;
}

export interface LessonProgress {
  userId: string;
  lessonId: string;
  isCompleted: boolean;
  completedAt?: string;
}

// -------------------------------------------------------------
// PHASE 2 — ASSESSMENT TYPES
// -------------------------------------------------------------

export interface QuizQuestion {
  id: string;
  /** "SINGLE" | "MULTIPLE" | "TRUE_FALSE" | "SHORT_TEXT" */
  type?: string;
  prompt: string;
  options: string[];
  /** -1 unless the caller is teaching staff (answers come in the review after submitting). */
  correctOption: number; // 0-indexed
  /** Staff only (MULTIPLE). */
  correctOptions?: number[];
  /** Staff only (SHORT_TEXT). */
  acceptedAnswers?: string[];
  points?: number;
  imageUrl?: string | null;
  order?: number;
  explanation: string;
}

export interface Quiz {
  id: string;
  courseId: string;
  title: string;
  description: string;
  passingScore: number; // e.g. 70
  timeLimitMinutes?: number | null;
  maxAttempts?: number | null;
  retakeCooldownMinutes?: number;
  shuffleQuestions?: boolean;
  shuffleOptions?: boolean;
  questions: QuizQuestion[];
}

export interface QuizResult {
  quizId: string;
  userId: string;
  score: number; // percentage
  passed: boolean;
  /** questionId → option index, option indexes (MULTIPLE) or typed text (SHORT_TEXT). */
  selectedAnswers: Record<string, number | number[] | string>;
  attemptedAt: string;
}

export interface Assignment {
  id: string;
  courseId: string;
  title: string;
  brief: string;
  requirements: string[];
  rubric: {
    criteria: string;
    points: number;
  }[];
  type: "MILESTONE" | "CAPSTONE";
  order: number;
}

export interface Submission {
  id: string;
  assignmentId: string;
  courseId: string;
  userId: string;
  studentName: string;
  studentEmail: string;
  githubUrl: string;
  liveDemoUrl: string;
  notes: string;
  status: 'SUBMITTED' | 'GRADED' | 'RESUBMISSION_REQUESTED';
  score?: number; // 0 - 100
  feedback?: string;
  gradedBy?: string;
  gradedAt?: string;
  submittedAt: string;
}

export interface Certificate {
  id: string;
  certNumber: string; // e.g. BEMS-CERT-2026-WD-8819
  userId: string;
  studentName: string;
  courseId: string;
  courseTitle: string;
  gradeTitle: string; // "Distinction" | "Credit" | "Pass"
  finalScore: number;
  issuedAt: string;
  qrVerifyUrl: string;
}

// -------------------------------------------------------------
// PHASE 3 — INSTRUCTOR & ADMIN MANAGEMENT TYPES
// -------------------------------------------------------------

export interface AdminStudent {
  id: string;
  name: string;
  email: string;
  phone: string;
  courseId: string;
  courseTitle: string;
  cohort: string;
  deliveryMode: "Physical Lab (Umuahia)" | "Virtual Live Zoom";
  paymentPlan: "FULL" | "INSTALLMENT";
  amountPaid: number;
  totalDue: number;
  paymentStatus: "PAID_FULL" | "PARTIAL" | "PENDING" | "REFUNDED";
  paymentReference?: string | null;
  enrollmentStatus: "PENDING" | "ACTIVE" | "COMPLETED" | "DROPPED" | "WITHDRAWN";
  secondChanceUsed: boolean;
  progressPercent: number;
  quizScore?: number;
  capstoneStatus: "NOT_STARTED" | "SUBMITTED" | "GRADED";
  certificateIssued: boolean;
  certificateId?: string;
  certificateNumber?: string;
  qrSource: string;
  enrolledAt: string;
}

export interface AdminCourse {
  id: string;
  slug: string;
  title: string;
  badge: string;
  tutor: string;
  tutorRole: string;
  tutorPhotoUrl?: string | null;
  priceFull: number;
  priceParts: number;
  deposit: number;
  delivery: string;
  schedule: string;
  tagline: string;
  level: string;
  duration: string;
  finalProject: string;
  enrolledCount: number;
  status: "ACTIVE" | "UPCOMING" | "ARCHIVED";
  modulesCount: number;
}

export interface AnalyticsSummary {
  totalStudents: number;
  targetStudents: number;
  totalRevenue: number;
  targetRevenue: number;
  completionRate: number;
  certificatesIssued: number;
  trackDistribution: {
    track: string;
    count: number;
    revenue: number;
    color: string;
  }[];
  deliveryDistribution: {
    mode: string;
    count: number;
    percentage: number;
  }[];
  bannerChannelYield: {
    source: string;
    location: string;
    scans: number;
    registrations: number;
    revenue: number;
    conversionRate: number;
  }[];
  estimatedAdViews: number;
  homePageViews: number;
  signupPageViews: number;
  // Corrected money/student figures (docs/admin-audit.md). Revenue comes
  // from the payment ledger: totalRevenue is payments minus refunds, with
  // second-chance waivers excluded and reported in waivedTotal.
  outstandingBalance: number;
  refundedTotal: number;
  waivedTotal: number;
  abandonedCheckouts: number;
  pendingBankTransfers: number;
  awaitingApproval: number;
  completedEnrollments: number;
  inProgressEnrollments: number;
  lessonsCompleted: number;
  revenueByMonth: { month: string; amount: number }[];
}

