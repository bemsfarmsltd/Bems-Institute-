-- AlterTable
ALTER TABLE "LiveSession" ADD COLUMN     "cancelReason" TEXT,
ADD COLUMN     "cancelledAt" TIMESTAMP(3),
ADD COLUMN     "description" TEXT,
ADD COLUMN     "durationMinutes" INTEGER NOT NULL DEFAULT 60,
ADD COLUMN     "location" TEXT NOT NULL DEFAULT 'ONLINE',
ADD COLUMN     "visibility" TEXT NOT NULL DEFAULT 'PUBLIC';


-- Sessions scheduled before the public schedule existed stay students-only.
UPDATE "LiveSession" SET "visibility" = 'STUDENTS';
