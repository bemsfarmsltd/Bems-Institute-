export type UserRole =
  | "STUDENT"
  | "INSTRUCTOR"
  | "ADMIN"
  | "FINANCE"
  | "ADMISSIONS"
  | "MANAGEMENT";

export interface UserPortal {
  role: UserRole;
  label: string;
  path: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  roles?: UserRole[];
  permissions?: string[];
  portals?: UserPortal[];
  homePath?: string;
  avatarUrl?: string | null;
}

export interface AuditEvent {
  id: string;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string | null;
  summary: string;
  createdAt: string;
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

export type CourseLevel = "Beginner" | "Intermediate" | "Advanced";

export interface CourseStats {
  lessons: number;
  previewLessons: number;
  totalMinutes: number;
  students: number;
  rating: {
    average: number | null;
    count: number;
  };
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
  level?: CourseLevel;
  priceFull: number;
  priceParts: number;
  deposit: number;
  finalProject: string;
  modules: Module[];
  stats?: CourseStats;
}

export interface Enrollment {
  id: string;
  userId: string;
  courseId: string;
  status: 'ACTIVE' | 'PENDING' | 'COMPLETED';
  enrolledAt: string;
}

export interface UserEnrollmentRecord {
  id: string;
  courseId: string;
  status: 'PENDING' | 'ACTIVE' | 'COMPLETED' | 'DROPPED' | 'WITHDRAWN';
  paymentStatus: 'PENDING' | 'PARTIAL' | 'PAID_FULL' | 'REFUNDED';
  paymentPlan: 'full' | 'installment';
  amountPaid: number;
  totalDue: number;
  hasAccess: boolean;
  awaitingApproval: boolean;
  deliveryMode?: "PHYSICAL_LAB" | "VIRTUAL_ZOOM";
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

export type QuizQuestionType = "SINGLE" | "MULTIPLE" | "TRUE_FALSE" | "SHORT_TEXT";

export interface QuizQuestion {
  id: string;
  type?: QuizQuestionType;
  prompt: string;
  options: string[];
  correctOption: number; // 0-indexed (-1 for students)
  correctOptions?: number[];
  acceptedAnswers?: string[];
  points?: number;
  explanation: string;
  imageUrl?: string | null;
  order?: number;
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

export type QuizAnswerValue = number | number[] | string;

export interface QuizAttemptSummary {
  id: string;
  score: number;
  passed: boolean;
  late: boolean;
  timeTakenSeconds: number | null;
  attemptedAt: string;
}

export interface QuizStatusResponse {
  quiz: {
    id: string;
    title: string;
    description: string;
    questionCount: number;
    pointsPossible: number;
    passingScore: number;
    timeLimitMinutes: number | null;
    maxAttempts: number | null;
    retakeCooldownMinutes: number;
    shuffleQuestions: boolean;
    shuffleOptions: boolean;
  };
  attempts: QuizAttemptSummary[];
  bestScore: number | null;
  passed: boolean;
  attemptsUsed: number;
  attemptsLeft: number | null;
  nextAllowedAt: string | null;
  canStart: boolean;
  blockedReason: string | null;
  inProgress: {
    sessionId: string;
    startedAt: string;
    deadline: string | null;
  } | null;
}

export interface QuizStartOption {
  index: number;
  text: string;
}

export interface QuizStartQuestion {
  id: string;
  type: QuizQuestionType;
  prompt: string;
  imageUrl: string | null;
  points: number;
  options: QuizStartOption[];
}

export interface QuizStartResponse {
  sessionId: string;
  startedAt: string;
  deadline: string | null;
  serverTime: string;
  quiz: QuizStatusResponse["quiz"];
  questions: QuizStartQuestion[];
}

export interface QuizReviewItem {
  questionId: string;
  type: QuizQuestionType;
  prompt: string;
  imageUrl: string | null;
  options: string[];
  yourAnswer: QuizAnswerValue | null;
  correctAnswer: number[] | string[];
  correct: boolean;
  points: number;
  pointsEarned: number;
  explanation: string;
}

export interface QuizSubmitResult {
  attemptId: string;
  quizId?: string;
  score: number;
  passed: boolean;
  passingScore: number;
  pointsEarned: number;
  pointsPossible: number;
  timeTakenSeconds: number | null;
  late: boolean;
  attemptedAt: string;
  review: QuizReviewItem[];
}

export type LiveSessionLocation = "ONLINE" | "UMUAHIA_LAB" | "HYBRID";
export type LiveSessionVisibility = "PUBLIC" | "STUDENTS";
export type LiveSessionStatus =
  | "UPCOMING"
  | "STARTING_SOON"
  | "LIVE_NOW"
  | "PAST"
  | "CANCELLED";

export interface LiveSessionItem {
  id: string;
  course: {
    id: string;
    title: string;
    slug: string;
    tutor: string;
  };
  title: string;
  description: string | null;
  type: "CLASS" | "ORIENTATION";
  scheduledAt: string;
  endsAt: string;
  durationMinutes: number;
  location: LiveSessionLocation;
  visibility: LiveSessionVisibility;
  status: LiveSessionStatus;
  cancelReason: string | null;
  hasAccess: boolean;
  /** Teaching staff only; students join from the classroom. */
  joinUrl: string | null;
  classroomUrl?: string | null;
  recordingUrl: string | null;
  hasRecording: boolean;
}

export interface HeroSlideItem {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string;
  imageAlt: string;
  ctaLabel: string | null;
  ctaHref: string | null;
  order: number;
  active: boolean;
}

export interface QuizResult {
  quizId: string;
  userId: string;
  score: number; // percentage
  passed: boolean;
  selectedAnswers: Record<string, number>;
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
  // PRD §4.2 "small projects every 2-3 weeks" — a MILESTONE is graded
  // practice along the way; only a CAPSTONE issues a certificate. order
  // sorts a course's assignments in actual curriculum sequence.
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
  // For a bank transfer awaiting confirmation, the reference/narration the
  // student entered at checkout — what staff match against the bank
  // statement before confirming. Null for Paystack (which verifies itself)
  // or before any reference has been recorded.
  paymentReference?: string | null;
  // PRD §4.2's one-time "second chance" rejoin needs a dropped-out
  // enrollment to actually exist as a state, and a way to check a
  // student hasn't already used their lifetime second chance.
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
  // PRD §4.1 steps 1-2 ("See our advert" / "Visit the sign-up page").
  // estimatedAdViews is a manual staff estimate (ad impressions aren't
  // observable online); home/signupPageViews are real, deduped page-view
  // counts (see PageView model, POST /lms/track-pageview).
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

export type MySpaceGoalType = "JOB" | "FREELANCE" | "OWN_PRODUCT" | "UPSKILL" | "OTHER";
export type MySpaceExperienceLevel = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";

// Fields are null until the student answers them (partial saves are allowed).
export interface MySpaceProfile {
  goalType: MySpaceGoalType | null;
  goal: string | null;
  experienceLevel: MySpaceExperienceLevel | null;
  weeklyHours: number | null;
  motivation: string | null;
  weeklyRecapEmail?: boolean;
  shareWithTutor?: boolean;
  onboardedAt: string | null;
}

export interface MySpaceRoadmapModule {
  title: string;
  completed: number;
  total: number;
  status: "DONE" | "CURRENT" | "UPCOMING";
}

export interface MySpaceRoadmapProject {
  id: string;
  title: string;
  type: "MILESTONE" | "CAPSTONE";
  status: "NOT_SUBMITTED" | "SUBMITTED" | "GRADED" | "RESUBMISSION_REQUESTED";
  score: number | null;
  href: string | null;
}

export interface MySpaceRoadmap {
  modules: MySpaceRoadmapModule[];
  projects: MySpaceRoadmapProject[];
  certificate: {
    certNumber: string;
    gradeTitle: string;
    issuedAt: string;
    href: string;
  } | null;
}

export interface MySpaceCourse {
  enrollmentId: string;
  courseId: string;
  slug: string;
  title: string;
  color: string | null;
  tutor: string;
  tutorRole: string | null;
  deliveryMode: "PHYSICAL_LAB" | "VIRTUAL_ZOOM";
  hasAccess: boolean;
  cohort: {
    name: string;
    startDate: string;
    endDate: string;
    phase: "BEFORE_START" | "IN_PROGRESS" | "FINISHED";
    daysToStart: number;
    daysToEnd: number;
  } | null;
  pace?: {
    enrolledAt: string;
    minutesLeft: number;
    weeklyHours: number | null;
    weeksLeft: number | null;
    finishBy: string | null;
  } | null;
  progress: {
    completed: number;
    total: number;
    percent: number;
  };
  nextLesson: {
    id: string;
    title: string;
    moduleTitle: string;
    href: string;
  } | null;
  nextLiveSession: {
    id: string;
    title: string;
    type: string;
    scheduledAt: string;
    classroomUrl: string;
  } | null;
  latestFeedback: {
    assignmentTitle: string;
    score: number | null;
    feedback: string | null;
    gradedBy: string | null;
    gradedAt: string | null;
  } | null;
  roadmap?: MySpaceRoadmap;
}

export interface MySpaceWeekDay {
  date: string;
  active: boolean;
  minutes: number;
  isToday: boolean;
  isFuture: boolean;
}

export type MySpaceAccentColor =
  | "purple"
  | "indigo"
  | "blue"
  | "teal"
  | "green"
  | "amber"
  | "rose";

export type MySpaceBanner =
  | "aurora"
  | "circuit"
  | "sunrise"
  | "midnight"
  | "lagoon"
  | "plain";

export interface MySpaceAppearance {
  accentColor: MySpaceAccentColor;
  accentHex: string;
  banner: MySpaceBanner;
}

export interface MySpaceBadge {
  id: string;
  title: string;
  description: string;
  icon: string;
  earned: boolean;
  earnedAt: string | null;
  isNew: boolean;
  progress?: {
    current: number;
    target: number;
    percent: number;
  };
}

export interface PointsRule {
  key: string;
  label: string;
  points: number | null;
}

export interface PointsMeSummary {
  totalXp: number;
  monthXp: number;
  level: number;
  levelTitle: string;
  xpIntoLevel: number;
  xpForNextLevel: number;
  streakDays: number;
  hiddenFromLeaderboard: boolean;
  rank: {
    allTime: { rank: number; of: number } | null;
    thisMonth: { rank: number; of: number } | null;
  };
  rules: PointsRule[];
  pointsPerLevel: number;
}

export interface PointsMeResponse {
  points: PointsMeSummary | null;
  badges: MySpaceBadge[];
}

export interface LeaderboardPeriodEntry {
  rank: number;
  userId: string;
  name: string;
  track: string;
  xpPoints: number;
  totalXp: number;
  level: number;
  levelTitle: string;
  streakDays: number;
  badges: string[];
  badgeDetails?: { id: string; title: string; icon: string }[];
  badgesCount: number;
  isMe: boolean;
}

export interface MySpaceData {
  firstName: string;
  greeting: string;
  onboarded: boolean;
  profile: MySpaceProfile | null;
  appearance?: MySpaceAppearance;
  badges?: MySpaceBadge[];
  courses: MySpaceCourse[];
  week: {
    startsAt: string;
    lessonsCompleted: number;
    minutesStudied: number;
    goalMinutes: number | null;
    percentOfGoal: number | null;
    days?: MySpaceWeekDay[];
  };
  streak: number;
  streaks?: {
    days: number;
    studiedToday: boolean;
    weeksOnTarget: number;
  };
  communityUrl: string | null;
}

export interface PublicPortfolio {
  handle: string;
  headline: string | null;
  name: string;
  avatarUrl: string | null;
  tracks: Array<{
    title: string;
    slug: string;
    color: string | null;
    status: "IN_PROGRESS" | "COMPLETED";
  }>;
  badges: Array<{
    id: string;
    title: string;
    description: string;
    icon: string;
    earnedAt: string | null;
  }>;
  projects: Array<{
    title: string;
    type: "MILESTONE" | "CAPSTONE";
    courseTitle: string;
    githubUrl: string | null;
    liveDemoUrl: string | null;
    score: number | null;
    gradedAt: string | null;
  }>;
  certificates: Array<{
    certNumber: string;
    courseTitle: string;
    gradeTitle: string;
    issuedAt: string;
    href: string;
  }>;
}

export interface PortfolioSettings {
  enabled: boolean;
  handle: string | null;
  headline: string | null;
  showScores: boolean;
  suggestedHandle: string;
  url: string | null;
  canEnable: boolean;
  preview: PublicPortfolio;
}

export interface StudyNoteItem {
  lessonId: string;
  lessonTitle: string;
  moduleTitle: string;
  courseTitle: string;
  courseSlug: string;
  href: string | null;
  body: string;
  updatedAt: string;
}

export interface BookmarkItem {
  id: string;
  kind: "LESSON" | "LINK";
  title: string;
  url: string | null;
  lessonId: string | null;
  lessonTitle: string | null;
  courseTitle: string | null;
  href: string | null;
  createdAt: string;
}

export interface RemindersSettings {
  classes: boolean;
  goal: boolean;
  streak: boolean;
  whatsapp: boolean;
  push: {
    publicKey: string | null;
    devices: number;
  };
  whatsappAvailable: boolean;
  phoneOnFile: boolean;
}

export interface TutorCourseSummary {
  id: string;
  title: string;
  slug: string;
  color: string | null;
}

export interface TutorStudentFlag {
  kind: "NOT_STARTED" | "INACTIVE" | "BEHIND_GOAL" | "LOW_QUIZ" | "RESUBMIT" | "WEAK_TOPICS";
  label: string;
}

export interface TutorStudentRow {
  userId: string;
  name: string;
  avatarUrl: string | null;
  courseId: string;
  courseTitle: string;
  cohortName: string | null;
  deliveryMode: "PHYSICAL_LAB" | "VIRTUAL_ZOOM";
  status: string;
  goal: {
    goalType: MySpaceGoalType | null;
    goalLabel: string | null;
    goal: string | null;
    experienceLevel: MySpaceExperienceLevel | null;
    weeklyHours: number | null;
  } | null;
  progress: {
    completed: number;
    total: number;
    percent: number;
  };
  currentLesson: {
    title: string;
    moduleTitle: string;
  } | null;
  lastActiveAt: string | null;
  streakDays: number;
  week: {
    minutesStudied: number;
    goalMinutes: number | null;
  };
  projects: {
    submitted: number;
    awaitingGrade: number;
    latestScore: number | null;
  };
  quiz: {
    attempts: number;
    latestScore: number | null;
  };
  flags: TutorStudentFlag[];
  needsAttention: boolean;
}

export interface TutorStudentDetail extends TutorStudentRow {
  contact: {
    email: string;
    phone: string | null;
  };
  modules: Array<{
    title: string;
    completed: number;
    total: number;
    status: "DONE" | "CURRENT" | "UPCOMING";
  }>;
  recentActivity: Array<{
    type: string;
    label: string;
    lessonTitle: string | null;
    at: string;
  }>;
  quizAttempts: Array<{
    quizTitle: string;
    score: number;
    passed: boolean;
    at: string;
  }>;
  submissions: Array<{
    id: string;
    title: string;
    type: "MILESTONE" | "CAPSTONE";
    status: string;
    score: number | null;
    githubUrl: string | null;
    liveDemoUrl: string | null;
    submittedAt: string;
    gradedAt: string | null;
  }>;
}

// -------------------------------------------------------------
// PHASE 5.2 — FINANCE (RECEIPTS, INSTALMENTS, DAILY CHECK)
// -------------------------------------------------------------

export type InstallmentPartStatus =
  | "PAID"
  | "UPCOMING"
  | "DUE_SOON"
  | "OVERDUE"
  | "CANCELLED";

export interface FinanceReceipt {
  transactionId: string;
  receiptNumber: string;
  kind: "PAYMENT" | "REFUND";
  issuedAt: string;
  student: { name: string; email: string };
  course: { title: string };
  plan: string;
  amount: number;
  method: string;
  reference: string;
  totalDue: number;
  paidToDate: number;
  balance: number;
}

export interface MyPaymentInstallment {
  id: string;
  seq: number;
  amount: number;
  dueDate: string;
  paid: boolean;
  outstanding: number;
  status: InstallmentPartStatus;
}

export interface MyPaymentTransaction {
  id: string;
  kind: "PAYMENT" | "REFUND";
  amount: number;
  paidAt: string;
  method: string;
  receiptNumber: string | null;
}

export interface MyPaymentEnrollment {
  enrollmentId: string;
  course: { id: string; title: string; slug: string };
  plan: "full" | "installment" | string;
  totalDue: number;
  amountPaid: number;
  balance: number;
  paymentStatus: string;
  installments: MyPaymentInstallment[];
  payments: MyPaymentTransaction[];
}

export interface FinanceInstallmentRow {
  id: string;
  enrollmentId: string;
  student: { id: string; name: string; email: string; phone: string | null };
  course: { id: string; title: string };
  seq: number;
  amount: number;
  outstanding: number;
  dueDate: string;
  status: InstallmentPartStatus;
  daysOverdue: number;
  lastReminderAt: string | null;
}

export interface FinanceInstallmentsResponse {
  installments: FinanceInstallmentRow[];
  totals: {
    overdueCount: number;
    overdueAmount: number;
    dueSoonCount: number;
    dueSoonAmount: number;
  };
}

export interface ReconciliationRow {
  reference: string;
  transactionId: string | null;
  amount: number;
  paystackAmount: number | null;
  status: string;
  paystackStatus: string | null;
  paidAt: string | null;
  studentName: string | null;
  email: string | null;
  courseTitle: string | null;
}

export interface ReconciliationResponse {
  date: string;
  paystackConfigured: boolean;
  totals: {
    paystack: number;
    ledgerPaystack: number;
    bank: number;
    refunds: number;
  };
  matched: ReconciliationRow[];
  paystackOnly: ReconciliationRow[];
  ledgerOnly: ReconciliationRow[];
  amountMismatch: ReconciliationRow[];
  bankTransfers: ReconciliationRow[];
}

// ---- EMS Phase 1: Formal Online Exams ------------------------------------------

export type ExamState =
  | "upcoming"
  | "open"
  | "in_progress"
  | "submitted"
  | "missed"
  | "released";

export type ExamReviewStatus = "PENDING" | "CLEAR" | "FLAGGED" | "VOIDED";

export type ExamEventType =
  | "FULLSCREEN_EXIT"
  | "TAB_HIDDEN"
  | "WINDOW_BLUR"
  | "COPY"
  | "CUT"
  | "PASTE"
  | "CONTEXT_MENU"
  | "SHORTCUT"
  | "PRINT"
  | "FULLSCREEN_UNSUPPORTED"
  | "RESIZE"
  | "MULTI_SCREEN"
  | "DEVICE_CHANGE"
  | "IP_CHANGE"
  | "OFFLINE_GAP"
  | "AUTO_SUBMIT";

export interface ExamRules {
  requireFullscreen: boolean;
  blockCopyPaste: boolean;
  maxWarnings: number | null;
}

export interface StudentExamListItem {
  id: string;
  title: string;
  course: { id: string; title: string; slug: string };
  opensAt: string;
  closesAt: string;
  durationMinutes: number;
  questionCount: number;
  state: ExamState;
  attemptsLeft: number;
  result: { score: number | null; passed: boolean; voided: boolean } | null;
}

export interface StudentExamDetail {
  id: string;
  title: string;
  instructions: string;
  course: { id: string; title: string; slug: string } | null;
  opensAt: string;
  closesAt: string;
  durationMinutes: number;
  questionCount: number;
  passingScore: number;
  maxAttempts: number;
  attemptsUsed: number;
  attemptsLeft: number;
  rules: ExamRules;
  state: ExamState;
  canStart: boolean;
  blockedReason: string | null;
  inProgress: { sessionId: string; deadline: string } | null;
  result: { score: number | null; passed: boolean; voided: boolean } | null;
  serverTime: string;
}

export interface ExamPaperQuestion {
  id: string;
  type: "SINGLE" | "MULTIPLE" | "TRUE_FALSE" | "SHORT_TEXT";
  prompt: string;
  options: { index: number; text: string }[];
  imageUrl: string | null;
  points: number;
}

export type ExamAnswerValue = number | number[] | string;

export interface ExamStartResponse {
  sessionId: string;
  deviceToken: string;
  startedAt: string;
  deadline: string;
  serverTime: string;
  warnings: number;
  maxWarnings: number | null;
  rules: ExamRules;
  exam: { id: string; title: string };
  questions: ExamPaperQuestion[];
  answers: Record<string, ExamAnswerValue>;
}

export interface ExamReviewItem {
  questionId: string;
  type: "SINGLE" | "MULTIPLE" | "TRUE_FALSE" | "SHORT_TEXT";
  prompt: string;
  options: string[];
  imageUrl: string | null;
  points: number;
  pointsEarned: number;
  isCorrect: boolean;
  yourAnswer: ExamAnswerValue | null;
  correctAnswer: ExamAnswerValue;
  explanation: string;
}

export interface ExamResultResponse {
  examId: string;
  title: string;
  passingScore: number;
  voided: boolean;
  score: number | null;
  passed: boolean;
  pointsEarned: number | null;
  pointsPossible: number;
  submittedAt: string | null;
  submitReason: string | null;
  review: ExamReviewItem[] | null;
}

export interface ManageExamSummary {
  id: string;
  title: string;
  course: { id: string; title: string; slug: string };
  status: "DRAFT" | "PUBLISHED";
  opensAt: string;
  closesAt: string;
  durationMinutes: number;
  questionCount: number;
  resultsReleasedAt: string | null;
  started: number;
  writing: number;
  submitted: number;
  flagged: number;
}

export interface ManageExamQuestion {
  id: string;
  type: "SINGLE" | "MULTIPLE" | "TRUE_FALSE" | "SHORT_TEXT";
  prompt: string;
  options: string[];
  correctOption: number;
  correctOptions: number[];
  acceptedAnswers: string[];
  points: number;
  explanation: string;
  imageUrl: string | null;
  order: number;
}

export interface ManageExamDetail {
  id: string;
  courseId: string;
  title: string;
  instructions: string;
  durationMinutes: number;
  opensAt: string;
  closesAt: string;
  passingScore: number;
  maxAttempts: number;
  questionsPerPaper: number | null;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  showReview: boolean;
  requireFullscreen: boolean;
  blockCopyPaste: boolean;
  maxWarnings: number | null;
  status: "DRAFT" | "PUBLISHED";
  publishedAt: string | null;
  resultsReleasedAt: string | null;
  started: boolean;
  questionCount: number;
  questions: ManageExamQuestion[];
}

export interface ManageExamLiveWriter {
  sessionId: string;
  student: { id: string; name: string };
  attemptNo: number;
  startedAt: string;
  deadline: string;
  answered: number;
  total: number;
  warnings: number;
  lastSeenAt: string;
  online: boolean;
}

export interface ManageExamLiveResponse {
  serverTime: string;
  writing: ManageExamLiveWriter[];
  submitted: number;
  notStarted: number;
}

export interface ManageExamResultRow {
  sessionId: string;
  student: { id: string; name: string };
  attemptNo: number;
  startedAt: string;
  submittedAt: string | null;
  submitReason: string | null;
  score: number | null;
  passed: boolean | null;
  warnings: number;
  review: ExamReviewStatus;
}

export interface ManageExamResultsResponse {
  summary: {
    submitted: number;
    average: number | null;
    passRate: number | null;
    flagged: number;
    voided: number;
    resultsReleasedAt: string | null;
  };
  rows: ManageExamResultRow[];
}

export interface ManageExamSessionDetail {
  session: {
    id: string;
    examId: string;
    examTitle: string;
    student: { id: string; name: string } | null;
    attemptNo: number;
    startedAt: string;
    deadline: string;
    submittedAt: string | null;
    submitReason: string | null;
    score: number | null;
    passed: boolean | null;
    pointsEarned: number | null;
    pointsPossible: number | null;
    warnings: number;
    review: ExamReviewStatus;
    reviewNote: string | null;
    reviewedAt: string | null;
    startIp: string | null;
    lastIp: string | null;
    startUserAgent: string | null;
    lastUserAgent: string | null;
    lastSeenAt: string;
    overrides: Record<string, number>;
  };
  questions: ExamReviewItem[];
  events: {
    id: string;
    type: ExamEventType | string;
    at: string;
    counted: boolean;
    detail: Record<string, unknown> | null;
  }[];
}

// ---- EMS Phase 2: Online Classroom + Google Meet -------------------------------

export interface ClassroomTutor {
  id: string | null;
  name: string;
  photoUrl?: string | null;
}

export interface ClassroomSessionItem {
  id: string;
  title: string;
  scheduledAt: string;
  durationMinutes: number;
  location: LiveSessionLocation;
  meetProvider?: "GOOGLE_MEET" | "MANUAL";
  meetAccess?: "OPEN" | "ASK";
  canJoin: boolean;
  joinOpensAt: string;
  recordingUrl: string | null;
  cancelled: boolean;
  myAttendance: boolean | null;
}

export interface ClassroomListItem {
  course: { id: string; slug: string; title: string };
  tutors: ClassroomTutor[];
  nextSession: ClassroomSessionItem | null;
  newPosts: number;
  attendanceRate: number | null;
}

export interface ClassroomComment {
  id: string;
  author: { id: string; name: string; role: string };
  body: string;
  createdAt: string;
}

export interface ClassroomPost {
  id: string;
  author: { id: string; name: string; role: string };
  body: string;
  linkUrl: string | null;
  pinned: boolean;
  createdAt: string;
  editedAt: string | null;
  commentCount: number;
  latestComments: ClassroomComment[];
}

export interface ClassroomDetail {
  course: { id: string; slug: string; title: string };
  tutors: ClassroomTutor[];
  role: "student" | "tutor" | "admin";
  pinned: ClassroomPost[];
  nextSession: ClassroomSessionItem | null;
  counts: { posts: number; materials: number; students: number };
}

export interface ClassroomMaterial {
  id: string;
  title: string;
  description: string | null;
  url: string;
  position: number;
}

export interface ClassroomPeopleResponse {
  tutors: ClassroomTutor[];
  classmates: { id: string; name: string; avatarUrl?: string | null; isYou?: boolean }[];
  count: number;
}

export interface ClassroomMyAttendanceResponse {
  sessions: {
    id: string;
    title: string;
    scheduledAt: string;
    present: boolean | null;
  }[];
  rate: number | null;
}

export interface AttendanceSuggestionRow {
  student: { id: string; name: string };
  joinedViaSite: boolean;
  meetMinutes: number | null;
  matchedName: string | null;
  suggestion: "present" | "absent" | "unknown";
  current: boolean | null;
}

export interface AttendanceSuggestionsResponse {
  syncedAt: string | null;
  rows: AttendanceSuggestionRow[];
}

export interface GoogleMeetIntegrationStatus {
  configured: boolean;
  organizer: string | null;
  lastSyncAt: string | null;
  lastError: string | null;
}

// ---- EMS Phase 3: Report Cards -------------------------------------------------

export type ReportComponentKey = "exams" | "attendance" | "projects" | "quizzes";

export interface ReportComponentItem {
  label: string;
  score: number | null;
  status:
    | "scored"
    | "missed"
    | "voided"
    | "not_submitted"
    | "not_graded"
    | "present"
    | "absent";
}

export interface ReportComponent {
  key: ReportComponentKey;
  label: string;
  weight: number;
  auto: number | null;
  score: number | null;
  overridden: boolean;
  note: string | null;
  detail: string;
  items: ReportComponentItem[];
}

export interface GradeBand {
  grade: string;
  min: number;
  remark: string;
}

export interface ReportCardFull {
  id: string;
  number: string | null;
  status: "DRAFT" | "RELEASED" | "REVOKED";
  student: { id: string; name: string };
  course: { id: string; title: string; slug: string };
  round: { id: string; title: string; kind: "MID" | "FINAL"; asOf: string };
  components: ReportComponent[];
  total: number | null;
  grade: string | null;
  remark: string | null;
  position: number | null;
  classSize: number | null;
  scale: GradeBand[];
  comment: string | null;
  releasedAt: string | null;
  releasedByName: string | null;
  revokedAt: string | null;
  revokeReason: string | null;
  verifyUrl: string | null;
  computedAt: string;
}

export interface StudentReportCardSummary {
  id: string;
  number: string | null;
  status: "RELEASED" | "REVOKED";
  course: { id: string; title: string; slug: string };
  title: string;
  kind: "MID" | "FINAL";
  total: number | null;
  grade: string | null;
  remark: string | null;
  releasedAt: string | null;
}

export interface PublicReportCardVerify {
  valid: boolean;
  number?: string;
  status?: "RELEASED" | "REVOKED";
  studentName?: string;
  course?: { id: string; title: string; slug: string };
  title?: string;
  total?: number | null;
  grade?: string | null;
  remark?: string | null;
  releasedAt?: string | null;
  revokedAt?: string | null;
  error?: string;
}

export interface ReportWeights {
  exams: number;
  attendance: number;
  projects: number;
  quizzes: number;
}

export interface ReportCardSettings {
  scale: GradeBand[];
  showPosition: boolean;
  defaults: {
    scale: GradeBand[];
    weights: ReportWeights;
  };
  canEdit: boolean;
}

export interface ManageReportCourse {
  id: string;
  title: string;
  slug: string;
  access: "manage" | "view";
  weights: ReportWeights;
  weightsAreDefault: boolean;
  roundCount: number;
  latestRound: {
    id: string;
    title: string;
    status: "DRAFT" | "RELEASED";
    releasedAt: string | null;
    createdAt: string;
  } | null;
}

export interface RoundSummary {
  id: string;
  courseId: string;
  title: string;
  kind: "MID" | "FINAL";
  asOf: string;
  status: "DRAFT" | "RELEASED";
  weights: ReportWeights;
  showPosition: boolean;
  cardCount: number;
  releasedAt: string | null;
  releasedByName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RoundCardRow {
  id: string;
  number: string | null;
  student: { id: string; name: string; email?: string };
  components: ReportComponent[];
  total: number | null;
  grade: string | null;
  remark: string | null;
  position: number | null;
  classSize: number | null;
  comment: string | null;
  revokedAt: string | null;
  revokeReason: string | null;
  computedAt: string;
}

export interface RoundDetail {
  round: RoundSummary & {
    scale: GradeBand[];
    course: { id: string; title: string; slug: string };
  };
  access: "manage" | "view";
  warnings: string[] | null;
  cards: RoundCardRow[];
}


