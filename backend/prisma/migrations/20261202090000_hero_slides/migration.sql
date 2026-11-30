-- CreateTable
CREATE TABLE "HeroSlide" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "subtitle" TEXT,
    "imageUrl" TEXT NOT NULL,
    "imageAlt" TEXT NOT NULL,
    "ctaLabel" TEXT,
    "ctaHref" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HeroSlide_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "HeroSlide_active_order_idx" ON "HeroSlide"("active", "order");


-- Starting slides (BEMS wording; images added in public/images/hero/).
INSERT INTO "HeroSlide" ("id", "title", "subtitle", "imageUrl", "imageAlt", "ctaLabel", "ctaHref", "order", "active", "updatedAt") VALUES
  ('hero-slide-1', 'Learn in Umuahia, earn anywhere', 'Self-paced tech courses with real projects, tutor feedback and optional live sessions.', '/images/hero/hero-1.webp', 'A laptop open on a bright desk with a course video playing', 'Browse courses', '/courses', 1, true, NOW()),
  ('hero-slide-2', 'Start with a free preview', 'Watch real lessons before you pay. Enrol any time and learn at your own pace.', '/images/hero/hero-2.webp', 'A learner taking notes beside a laptop showing a lesson', 'Watch a free lesson', '/courses', 2, true, NOW()),
  ('hero-slide-3', 'Build projects employers can check', 'Every course ends in a capstone project and a QR-verified certificate.', '/images/hero/hero-3.webp', 'Code and design work on two screens in a modern workspace', 'See how it works', '/#how-it-works', 3, true, NOW()),
  ('hero-slide-4', 'Pay in full or in 3 parts', 'Start with a deposit today and pay the rest 30 and 60 days later.', '/images/hero/hero-4.webp', 'A notebook, phone and laptop arranged on a study table', 'Compare prices', '/#pricing', 4, true, NOW());
