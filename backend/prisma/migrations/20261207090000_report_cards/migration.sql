-- AlterTable
ALTER TABLE "SiteSettings" ADD COLUMN     "reportScale" JSONB,
ADD COLUMN     "reportShowPosition" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "CourseGradingPolicy" (
    "courseId" TEXT NOT NULL,
    "examWeight" INTEGER NOT NULL DEFAULT 60,
    "attendanceWeight" INTEGER NOT NULL DEFAULT 15,
    "projectWeight" INTEGER NOT NULL DEFAULT 15,
    "quizWeight" INTEGER NOT NULL DEFAULT 10,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CourseGradingPolicy_pkey" PRIMARY KEY ("courseId")
);

-- CreateTable
CREATE TABLE "ReportRound" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'FINAL',
    "asOf" TIMESTAMP(3) NOT NULL,
    "weights" JSONB NOT NULL,
    "scale" JSONB NOT NULL,
    "showPosition" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "releasedAt" TIMESTAMP(3),
    "releasedById" TEXT,
    "releasedByName" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReportRound_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReportCard" (
    "id" TEXT NOT NULL,
    "roundId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "number" TEXT,
    "components" JSONB NOT NULL,
    "overrides" JSONB,
    "total" INTEGER,
    "grade" TEXT,
    "remark" TEXT,
    "position" INTEGER,
    "classSize" INTEGER,
    "comment" TEXT,
    "revokedAt" TIMESTAMP(3),
    "revokeReason" TEXT,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReportCard_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ReportRound_courseId_idx" ON "ReportRound"("courseId");

-- CreateIndex
CREATE UNIQUE INDEX "ReportCard_number_key" ON "ReportCard"("number");

-- CreateIndex
CREATE INDEX "ReportCard_userId_idx" ON "ReportCard"("userId");

-- CreateIndex
CREATE INDEX "ReportCard_courseId_idx" ON "ReportCard"("courseId");

-- CreateIndex
CREATE UNIQUE INDEX "ReportCard_roundId_userId_key" ON "ReportCard"("roundId", "userId");

-- AddForeignKey
ALTER TABLE "CourseGradingPolicy" ADD CONSTRAINT "CourseGradingPolicy_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportRound" ADD CONSTRAINT "ReportRound_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportCard" ADD CONSTRAINT "ReportCard_roundId_fkey" FOREIGN KEY ("roundId") REFERENCES "ReportRound"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportCard" ADD CONSTRAINT "ReportCard_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportCard" ADD CONSTRAINT "ReportCard_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Report card numbers (lib/report-cards.ts)
CREATE SEQUENCE IF NOT EXISTS "report_card_number_seq";
