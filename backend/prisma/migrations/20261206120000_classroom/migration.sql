-- AlterTable
ALTER TABLE "AttendanceRecord" ADD COLUMN     "minutes" INTEGER,
ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'MANUAL';

-- AlterTable
ALTER TABLE "LiveSession" ADD COLUMN     "attendanceSyncedAt" TIMESTAMP(3),
ADD COLUMN     "meetAccess" TEXT NOT NULL DEFAULT 'OPEN',
ADD COLUMN     "meetError" TEXT,
ADD COLUMN     "meetProvider" TEXT NOT NULL DEFAULT 'MANUAL',
ADD COLUMN     "meetSpace" TEXT,
ADD COLUMN     "meetingCode" TEXT,
ADD COLUMN     "recordingFoundUrl" TEXT;

-- AlterTable
ALTER TABLE "SiteSettings" ADD COLUMN     "googleLastError" TEXT,
ADD COLUMN     "googleLastSyncAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "ClassPost" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "linkUrl" TEXT,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "editedAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClassPost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClassComment" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClassComment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClassMaterial" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "url" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClassMaterial_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClassJoin" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClassJoin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MeetParticipant" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "participant" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "googleUser" TEXT,
    "firstJoinAt" TIMESTAMP(3),
    "lastLeaveAt" TIMESTAMP(3),
    "minutes" INTEGER NOT NULL DEFAULT 0,
    "matchedUserId" TEXT,

    CONSTRAINT "MeetParticipant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClassSeen" (
    "userId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "seenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClassSeen_pkey" PRIMARY KEY ("userId","courseId")
);

-- CreateIndex
CREATE INDEX "ClassPost_courseId_createdAt_idx" ON "ClassPost"("courseId", "createdAt");

-- CreateIndex
CREATE INDEX "ClassComment_postId_createdAt_idx" ON "ClassComment"("postId", "createdAt");

-- CreateIndex
CREATE INDEX "ClassComment_authorId_createdAt_idx" ON "ClassComment"("authorId", "createdAt");

-- CreateIndex
CREATE INDEX "ClassMaterial_courseId_position_idx" ON "ClassMaterial"("courseId", "position");

-- CreateIndex
CREATE INDEX "ClassJoin_sessionId_userId_idx" ON "ClassJoin"("sessionId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "MeetParticipant_sessionId_participant_key" ON "MeetParticipant"("sessionId", "participant");

-- AddForeignKey
ALTER TABLE "ClassPost" ADD CONSTRAINT "ClassPost_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassPost" ADD CONSTRAINT "ClassPost_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassComment" ADD CONSTRAINT "ClassComment_postId_fkey" FOREIGN KEY ("postId") REFERENCES "ClassPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassComment" ADD CONSTRAINT "ClassComment_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassMaterial" ADD CONSTRAINT "ClassMaterial_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassJoin" ADD CONSTRAINT "ClassJoin_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "LiveSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassJoin" ADD CONSTRAINT "ClassJoin_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetParticipant" ADD CONSTRAINT "MeetParticipant_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "LiveSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassSeen" ADD CONSTRAINT "ClassSeen_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassSeen" ADD CONSTRAINT "ClassSeen_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

