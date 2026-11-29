-- AlterTable
ALTER TABLE "SiteSettings" ADD COLUMN     "estimatedAdViews" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "targetRevenue" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "targetStudents" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Course" ADD COLUMN     "level" TEXT NOT NULL DEFAULT 'Beginner';


-- Carry the newest cohort's dashboard targets over to the settings row.
INSERT INTO "SiteSettings" ("id", "updatedAt") VALUES ('singleton', NOW()) ON CONFLICT ("id") DO NOTHING;
UPDATE "SiteSettings" AS s
SET "targetStudents" = c."targetStudents", "targetRevenue" = c."targetRevenue", "estimatedAdViews" = c."estimatedAdViews"
FROM (SELECT "targetStudents", "targetRevenue", "estimatedAdViews" FROM "Cohort" ORDER BY "createdAt" DESC LIMIT 1) AS c
WHERE s."id" = 'singleton';
