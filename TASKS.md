# Task board

Shared between Claude Code, Antigravity and Codex — see "Working on this
repo" in `AGENTS.md` for lanes and folders. Newest entries at the top of each
section.

## In progress

| Task | Agent | Branch | Files / areas | Started |
|---|---|---|---|---|
| **EMS Phase 3: report card API** (built and pushed 2026-12-05; see "Report card API as built" below): rounds of report cards per course from exams, attendance, projects and quizzes; weights per course (default 60/15/15/10), grade bands (A 70+ … F below 45), tutor changes with reasons and comments, release with numbers, notifications and email, public check, admin revoke, CSV. | Claude Code | `claude/ems-report-cards` | `backend/` (schema + migration `20261207090000_report_cards`, new `lib/report-cards.ts`, new `routes/report-cards.ts`, `app.ts`, `__tests__/report-cards.test.ts`) | 2026-12-05 |
| **EMS Phase 3: report card screens** (done, `tsc --noEmit` & targeted `eslint` pass): built `/report-cards`, `/report-cards/[id]` (printable A4 PDF with `qrcode` QR to `verifyUrl`, 4-part breakdown, expandable item lists, revoked banner), `/verify/report` & `/verify/report/[number]`, `/instructor/report-cards/**` (courses + weights, rounds + New round, round table + drawer overrides/comments + Refresh/CSV/Delete/Release/Revoke; Management read-only), dashboard/navbar/management links, and Admin Settings → Report cards (`AdminReportCardsCard`). | Antigravity | `antigravity/ems-report-cards` (off `claude/ems-report-cards`) | new `src/app/report-cards/**`, new `src/app/verify/report/**`, new `src/app/instructor/report-cards/**`, new `src/components/report-cards/**`, dashboard link, navbar, Admin Settings card, `src/app/management/page.tsx` link, `src/types/lms.ts` | 2026-12-05 |
| **EMS Phase 3: report card tests** (to do after the screens, brief below). | Copilot | `copilot/ems-report-cards-tests` (off `claude/ems-report-cards`) | `e2e/report-cards.spec.ts` (new), `backend/src/__tests__/report-cards-review.test.ts` (new), `backend/prisma/e2e-seed.ts` | 2026-12-05 |
| **EMS Phase 2: classroom + Google Meet API** (built and pushed 2026-12-05; see "Classroom API as built" below): classroom per course (stream, comments, materials, people, my attendance), Meet rooms created per class via the Meet API (manual links when Google isn't set up), join through the site, attendance suggestions from Meet's list that tutors confirm, recordings found for tutors to publish, admin integration status. | Claude Code | `claude/ems-classroom` | `backend/` (schema + migration, new `lib/google-meet.ts`, new `lib/classroom.ts`, new `routes/classroom.ts`, `routes/attendance.ts`, `lib/live-sessions.ts`, `routes/admin.ts`, `routes/jobs.ts`, tests) | 2026-12-04 |
| **EMS Phase 2: classroom screens** (done, `tsc --noEmit` & targeted `eslint` pass): built `/classroom`, `/classroom/[slug]` (header + Join class, Stream with pin/notify/comments, Live classes, Materials with reorder, People, My attendance), dashboard My classes card, course page Classroom link, tutor Google Meet toggle/retry/Sync now/attendance suggestions/publish recording in `instructor/attendance`, and Admin Settings → Integrations Google Meet card. | Antigravity | `antigravity/ems-classroom` (off `claude/ems-classroom`) | new `src/app/classroom/**`, new `src/components/classroom/**`, `src/app/instructor/attendance/page.tsx`, `src/app/admin/page.tsx` (Integrations card), dashboard card, course page link, `src/types/lms.ts` | 2026-12-04 |
| **EMS Phase 2: classroom tests** (done 2026-12-05): `e2e/classroom.spec.ts` (8 browser tests) and `classroom-review.test.ts` (6 backend review tests, Google mocked), seed data in `e2e-seed.ts`. | Copilot | `copilot/ems-classroom-tests` (off `claude/ems-classroom`) | `e2e/classroom.spec.ts` (new), `backend/src/__tests__/classroom-review.test.ts` (new), `backend/prisma/e2e-seed.ts` | 2026-12-05 |
| **EMS Phase 1: exam API** (merged in PR #28, live 2026-12-04): formal exams beside quizzes; server-kept timer and window, saved answers, auto-submit, one device at a time, integrity events and warnings, tutor live monitor, results, review (clear/flag/void), release. No webcam until management approves consent. | Claude Code | `claude/ems-exams` | `backend/` (schema + migration `20261206090000_exams`, new `lib/exams.ts`, new `routes/exams.ts`, `app.ts` mount, `__tests__/exams.test.ts`, `__tests__/helpers.ts` (extra headers)) | 2026-12-03 |
| **EMS Phase 1: exam screens** (merged in PR #28, live 2026-12-04): built `/exams`, `/exams/[id]` (intro, device check, rules), `/exams/[id]/write` (full-screen player, server-synced timer, 1s autosave, 20s heartbeat, integrity checks, warning modals, auto-submit), `/exams/[id]/result`, dashboard Exams card & links, and `/instructor/exams/**` (list, editor + quiz import + publish, 15s live monitor + extra time, results + CSV + release + extra attempt, session review + overrides + timeline). | Antigravity | `antigravity/ems-exams` (off `claude/ems-exams`) | new `src/app/exams/**`, new `src/app/instructor/exams/**`, new `src/components/exam/**`, dashboard Exams card, `src/types/lms.ts` | 2026-12-03 |
| **EMS Phase 1: exam tests** (merged in PR #28): browser tests for writing, warnings, second device, time-up, tutor review and release; backend review tests for answer keys, deadlines, device tokens and access. | Copilot | `copilot/ems-exams-tests` (off `claude/ems-exams`) | `e2e/exams.spec.ts` (new), `backend/src/__tests__/exams-review.test.ts` (new), `backend/prisma/e2e-seed.ts` | 2026-12-04 |
| **Cart orders + checkout** (merged in PR #27, live 2026-12-03): several courses in one Paystack charge (`PaymentOrder`, `POST /api/payments/order/init`, order-aware /verify, webhook, reconciliation and recheck, tests); cart in the browser (`src/lib/cart.ts`: `useCart`, `useCartLines`, `cart.add/remove/setPlan`); `/checkout` page; `/subscriptions?course=` now adds to the cart and opens checkout (flyer links keep working). No coupons, no tax line, no card fields (Paystack's window only). | Claude Code | `claude/cart-checkout` | `backend/src/lib/payment-orders.ts`, `backend/src/routes/payments.ts`, `backend/src/lib/reconcile.ts`, `backend/src/routes/finance.ts`, `src/lib/cart.ts`, `src/app/checkout/page.tsx`, `src/app/subscriptions/page.tsx` | 2026-12-01 |
| **Cart page, order-complete page, cart buttons** (merged in PR #27, live 2026-12-03): built `/cart` (course rows with per-course full/3-part plan toggle, Remove, blocked status, Order details summary), `/order-complete` (green tick, order list, "What happens next"), navbar cart icon + count badge, and "Add to cart" / checkout hooks on `/courses/[slug]` and `CatalogueCourseCard`. | Antigravity | `antigravity/cart-ui` (branch off `claude/cart-checkout`) | `src/app/cart/page.tsx`, `src/app/order-complete/page.tsx`, `src/components/Navbar.tsx` (cart icon only), `src/app/courses/[slug]/page.tsx` (price card buttons only), `src/components/CatalogueCourseCard.tsx` | 2026-12-01 |
| **Cart and checkout browser tests** (merged in PR #27): cart persistence, checkout validation and payment, real two-course bank transfer, flyer redirect, and phone layouts. | Copilot | `copilot/cart-e2e` (branch off `claude/cart-checkout`) | `e2e/cart-checkout.spec.ts` (new), `backend/prisma/e2e-seed.ts` (synthetic bank details and distinct installment pricing) | 2026-12-03 |
| **Course page redesign** (merged in PR #26): /courses/[slug] in the reference style — light header band with breadcrumb, facts and tutor; sticky price card (cover, price, enrol, preview, share); tabs to Description, Instructor, Syllabus, Reviews (star breakdown, 3 shown + "View more"). Backend: `distribution` on GET /api/lms/reviews, `courseId`/`courseSlug` on GET /api/graduates. | Claude Code | `claude/course-page` | `src/app/courses/[slug]/page.tsx`, `backend/src/routes/lms.ts`, `backend/src/routes/graduates.ts`, `backend/src/__tests__/course-page.test.ts` | 2026-12-01 |
| **Course page: learner stories + more courses** (merged in PR #26): built `CourseTestimonials` (GET `/api/graduates`, course stories first, hidden when none published, accessible arrows, reduced-motion safe) and `MoreCoursesSection` (`useLMS().courses` minus current, `getCourseCover`, rating only when `count > 0`). | Antigravity | `antigravity/course-page-sections` (branch off `claude/course-page`) | `src/components/course/CourseTestimonials.tsx`, `src/components/course/MoreCoursesSection.tsx` | 2026-12-01 |
| **Course page browser tests** (merged in PR #26): see the brief below. | Copilot | `copilot/course-page-e2e` (branch off `claude/course-page`) | `e2e/course-page.spec.ts` (new) | 2026-12-01 |
| **Courses page redesign** (merged in PR #25): /courses in the theme catalogue style — breadcrumb band, "All Courses" with search and a grid/list switch, a filter sidebar with counts (instructor, level, length, price, rating), list and grid course cards, pagination. | Claude Code | `claude/courses-redesign` | `src/app/courses/page.tsx`, `src/components/CatalogueCourseCard.tsx`, `src/lib/course-covers.ts`, `e2e/redesign-catalogue.spec.ts` | 2026-12-01 |
| **Course cover images** (done, `npm run build` passes): generated 4 course covers (`1200×750` WebP under 120 KB) in `public/images/courses/`, registered in `src/lib/course-covers.ts`, credited in `public/images/CREDITS.md`. | Antigravity | `antigravity/course-covers` (branch off `claude/courses-redesign`) | `public/images/courses/`, `src/lib/course-covers.ts`, `public/images/CREDITS.md` | 2026-12-01 |
| **Course pricing redesign**: merged in PR #22 with the generated background photo. | Claude Code + Antigravity | `claude/pricing-release` | `src/components/home/HomePricingTableSection.tsx` | 2026-11-30 |
| **Course Faculty redesign** (merged in PR #23, photo in PR #24): theme-style tutor cards (dark band, square photo, verified tick, course link, rating only when real reviews exist); optional tutor photo per course set in Admin (`Course.tutorPhotoUrl`, real photos with consent only; initials until then). | Claude Code | `claude/faculty-redesign` | `src/components/home/HomeTutorsSection.tsx`, admin course editor, `PATCH /api/admin/courses/:id`, migration `20261204090000_course_tutor_photo` | 2026-12-01 |
| **Numbers, devices and services section** (done, `npm run build` passes): generated `public/images/stats/stats-bg-1.webp` (1920×700, credited in `CREDITS.md`), replaced the two-card numbers block in `HomeStatsSection.tsx` with the 3-part section (catalogue numbers over photo, CSS desktop/tablet/phone frames with real screenshots and purple `/courses` badge, and 6-item "What you get with BEMS" grid). | Antigravity | `antigravity/showcase`, off `claude/showcase-brief` | `public/images/stats/`, `public/images/CREDITS.md`, `src/components/home/HomeStatsSection.tsx` | 2026-11-30 |
| **Numbers, devices and services browser tests** (merged in PR #19): the four numbers match the catalogue, the badge links to /courses, the 6 services and their links, the old two-card block is gone, reduced motion shows final numbers, 375px/768px/1366px with no sideways scrolling. Keep the existing tests. | GitHub Copilot | `copilot/showcase-tests`, off `antigravity/showcase` | `e2e/` | 2026-11-30 |
| **Course gallery + generated images** (done, `npm run build` passes): generated 8 course images in `public/images/gallery/`, credited in `CREDITS.md`, rebuilt "Inside our courses" as an edge-to-edge 8-photo gallery with purple hover/focus card and mobile labels, removed the 4 course cards. | Antigravity | `antigravity/course-gallery`, off `claude/course-gallery-brief` | `public/images/gallery/`, `public/images/CREDITS.md`, `src/components/home/HomeGalleryCoursesSection.tsx` | 2026-11-30 |
| **Course gallery browser tests** (merged in PR #18): 8 tiles link to the right course pages, the overlay shows on hover and on keyboard focus, phones show the title label and a tap opens the course, 375px/768px/1366px layouts with no sideways scrolling, and the course cards are gone from the home page. Keep the existing tests. | GitHub Copilot | `copilot/gallery-tests`, off `antigravity/course-gallery` | `e2e/` | 2026-11-30 |
| **Points & badges API** (merged in PR #15, live 2026-11-30): one points formula (lessons, best quiz scores, certificates, badges), levels, "my points" with ranks and badge progress, leaderboard by month or all time with real badges, short names for others and an opt-out. API below. | Claude Code | `claude/points-badges` | `backend/` (schema + migration, `lib/leaderboard.ts`, `lib/badges.ts`, `lib/my-space.ts`, `routes/lms.ts`) | 2026-11-30 |
| **Points & badges UI + "Why learn with BEMS" redesign** (merged in PR #15, live 2026-11-30): navbar XP chip, dashboard progress card with badge progress, badge celebration, leaderboard tabs and opt-out, points after lessons and quizzes; then the new features section. Briefs below. | Antigravity | `antigravity/points-badges`, off `claude/points-badges` | `src/components/Navbar.tsx`, `src/app/dashboard/page.tsx`, `src/app/leaderboard/**`, `src/components/BadgeShelf.tsx`, quiz results + lesson page, `src/components/home/HomeFeaturesSection.tsx` | 2026-11-30 |
| **Points & badges browser tests** (merged in PR #15): a student finishes a lesson and sees points and a badge, the dashboard card, the leaderboard tabs and opt-out, short names for others; the redesigned features section at 375px and desktop. Keep the existing tests. | GitHub Copilot | `copilot/points-tests`, off `antigravity/points-badges` | `e2e/`, `backend/prisma/e2e-seed.ts` | 2026-11-30 |
| **Hero carousel API** (merged in PR #14, live 2026-11-30): home page slides managed by admins (words, image, button, order, on/off; at most 6 shown), 4 starting slides. API below. | Claude Code | `claude/live-sessions` | `backend/` (schema + migration, `routes/hero-slides.ts`) | 2026-11-30 |
| **Hero carousel + generated images** (merged in PR #14, live 2026-11-30): generate 4 hero images, rebuild the home hero as a full-width carousel, add Admin "Home page slides". Brief below. | Antigravity | `antigravity/live-sessions`, off `claude/live-sessions` | `public/images/hero/`, `public/images/CREDITS.md`, `src/components/Hero.tsx`, `src/app/admin/page.tsx` (slides) | 2026-11-30 |
| **Live sessions API** (merged in PR #14, live 2026-11-30): one public schedule of upcoming sessions across courses (join link and recordings only for the course's students); session details (description, length, place, public or students-only); "Add to calendar" file; tutors edit and cancel sessions and students are told; reminders skip cancelled sessions and re-send after a move. API below. | Claude Code | `claude/live-sessions` | `backend/` (schema + migration, `lib/live-sessions.ts`, `routes/live-sessions.ts`, `routes/attendance.ts`, `lib/reminders.ts`, `lib/my-space.ts`) | 2026-12-01 |
| **Live sessions UI** (merged in PR #14, live 2026-11-30): rebuild `/live` as the schedule, add `/live/[id]`, update the tutor scheduling screen, and show upcoming sessions on the course page and home page. Brief below. | Antigravity | `antigravity/live-sessions`, off `claude/live-sessions` | `src/app/live/**`, `src/app/instructor/attendance/page.tsx`, `src/app/courses/[slug]/page.tsx`, a home section, `src/types/lms.ts` | 2026-12-01 |
| **Live sessions + hero browser tests** (merged in PR #14): the schedule as a visitor and as a student (join link only for the student), a session page, "Add to calendar", a tutor scheduling and cancelling a session; the hero carousel (arrows, dots, pause, keyboard, no auto-advance with reduced motion) and Admin "Home page slides"; 375px layout. Keep the existing 33. | GitHub Copilot | `copilot/live-tests`, off `antigravity/live-sessions` | `e2e/`, `backend/prisma/e2e-seed.ts` | 2026-12-01 |
| **Quiz upgrades API** (merged in PR #13, live 2026-11-29): question types (single, multiple, true/false, short text) with points and images; time limits kept by the server; shuffled questions and answers; attempt limits and a wait between retakes; a review with right answers and explanations after submitting; answer keys no longer sent to students; admin quiz editor API. API below. | Claude Code | `claude/quiz-upgrades` | `backend/` (schema + migration, `lib/quiz.ts`, `routes/quizzes.ts`, `routes/lms.ts`, `routes/admin.ts`, `lib/lms-mappers.ts`) | 2026-11-30 |
| **Quiz upgrades UI + new home page style** (merged in PR #13, live 2026-11-29): the quiz page (intro, timer, one question at a time, review), the admin quiz editor, then rebuild the home page in the style of the chosen landing page. Briefs below. | Antigravity | `antigravity/quiz-and-home`, off `claude/quiz-upgrades` | `src/app/learn/[slug]/quiz/[quizId]/`, new quiz components, `src/components/admin/` (quiz editor), `src/app/page.tsx`, home components, `src/types/lms.ts` | 2026-11-30 |
| **Quiz + home browser tests** (merged in PR #13): take a quiz with every question type, the review, attempt limits, the timer; the new home page at 375px and desktop. Keep the existing 25. | GitHub Copilot | `copilot/quiz-tests`, off `antigravity/quiz-and-home` | `e2e/`, `backend/prisma/e2e-seed.ts` | 2026-11-30 |
| **Phase 6 Self-paced + catalogue API** (merged in PR #12, live 2026-11-29): no new cohorts; catalogue card figures (level, lessons, total length, students, rating); admins edit course details and pick free preview lessons; pace estimate instead of the cohort countdown; classmates' goals across the whole course; dashboard targets on the settings row; second chance reopens the course. API below. | Claude Code | `claude/self-paced` | `backend/` (schema + migration, `routes/lms.ts`, `routes/admin.ts`, `routes/payments.ts`, `lib/my-space.ts`, `lib/lms-mappers.ts`) | 2026-11-29 |
| **Phase 6 Redesign + self-paced UI** (done, `npm run build` passes; ready for Copilot browser tests): rebuilt `/courses` catalogue + shared `CourseCard`, `/courses/[slug]` (what you'll learn, collapsible curriculum + free previews, tutor, sticky/mobile enrol box), Home hero search + track pills + real stats + How it works, Dashboard pace line + "Others learning this course", Admin Targets + Course editor + free preview toggles + cohort-free second chance, and removed cohort wording site-wide (untouched `/terms`). | Antigravity | `antigravity/redesign`, off `claude/self-paced` | `src/app/courses/**`, `src/components/CourseCard.tsx`, `src/components/CourseCards.tsx`, `src/components/HowItWorksSection.tsx`, `src/components/Hero.tsx`, `src/app/page.tsx`, `src/app/dashboard/page.tsx`, `src/app/admin/page.tsx`, `src/components/admin/AdminCourseEditorModal.tsx`, `src/app/login/page.tsx`, copy files | 2026-11-29 |
| **Phase 6 browser tests** (merged in PR #12): home → catalogue (search, filters) → course page → enrol box, a free preview lesson for a signed-out visitor, keyboard use, 375px layout. Keep the existing 18. | GitHub Copilot | `copilot/redesign-tests`, off `antigravity/redesign` | `e2e/`, `backend/prisma/e2e-seed.ts` | 2026-11-29 |
| **Phase 5.2 Finance API** (merged in PR #10, live 2026-11-27): receipts (numbered, printable), 3-part instalment schedules with due dates, automatic reminders (3 days before, on the day, 3 days late), overdue list, Paystack daily check. API below. | Claude Code | `claude/finance-tools` | `backend/` (schema + migration, new `lib/receipts.ts`, `lib/installments.ts`, `lib/reconcile.ts`, `routes/finance.ts`; `routes/payments.ts`, `routes/admin.ts`, `lib/payment-ledger.ts` (receipt links in emails), `lib/reminders.ts`) | 2026-11-26 |
| **Phase 5.2 Finance UI** (merged in PR #10, live 2026-11-27): printable `/receipts/[id]` (`window.print()` PDF + print CSS), Finance portal "Instalments" and "Daily check" tabs, receipt links in Payment Ledger, student "My payments" card. | Antigravity | `antigravity/finance-ui`, off `claude/finance-tools` | `src/app/receipts/[id]/page.tsx`, `src/app/finance/page.tsx`, `src/components/finance/FinanceInstallmentsTab.tsx`, `src/components/finance/FinanceDailyCheckTab.tsx`, `src/components/StudentMyPaymentsCard.tsx`, `src/app/dashboard/page.tsx`, `src/lib/lagos-time.ts`, `src/types/lms.ts` | 2026-11-26 |
| **Automated browser tests (Playwright)** (merged in PR #9; first CI run found 4 app bugs, fixed by Claude): automate portal role, approval, role-change, session invalidation, and responsive portal-switcher checks; add a CI job using throwaway Postgres only. | GitHub Copilot | `copilot/e2e-tests`, off `main` | new `e2e/`, `playwright.config.ts`, root `package.json` + lockfile + `.gitignore`, `.github/workflows/` (new job), `backend/prisma/` seed helper | 2026-11-26 |
| **Phase 5.1 Roles & permissions API** (merged in PR #7, live 2026-11-26): three new staff roles (Finance, Admissions, Management), extra roles on one account, a permission per admin endpoint, roles read from the database on every request, portal list in `/api/auth/me`, audit log of money/registration/staff/settings changes. API below. Plan: [Upgrade plan doc](https://claude.ai/artifact/QYyPxeXD463wgUARDs7XJv). | Claude Code | `claude/roles-permissions` | `backend/` (schema + migration, `lib/permissions.ts`, `lib/audit.ts`, `lib/api-auth.ts`, `lib/session.ts`, `lib/staff-invites.ts`, `lib/tutor-view.ts`, `routes/admin.ts`, `routes/auth.ts`, `routes/staff-invites.ts`, `routes/graduates.ts`, `routes/tutor-applications.ts`, `routes/instructor.ts`) | 2026-11-26 |
| **Phase 5.1 UI: portal shells, Staff & Access roles, audit screen** per the API below | Antigravity | `antigravity/portals-shell`, off `claude/roles-permissions` | new `src/app/finance/`, `src/app/admissions/`, `src/app/management/`, `src/app/admin/page.tsx` (Staff & Access, audit), `src/context/LMSContext.tsx`, `src/app/login`, `src/components/Navbar.tsx` | 2026-11-26 |
| **Vibrant photos** (can start now, independent of the roles work): replace template graphics with licensed photos; brief below | Antigravity | `antigravity/vibrant-photos`, off `main` | `public/images/`, `src/components/Hero.tsx`, home page sections, `src/app/courses/**`, `src/app/become-instructor`, new `public/images/CREDITS.md` | 2026-11-26 |
| **Review `claude/roles-permissions`**: (1) every admin endpoint has the right permission and no office role reaches teaching features (grading, lesson videos, attendance); (2) roles come from the database, not the cookie; a removed role stops access at once; (3) role changes: last-admin protection, Admin never an extra role, invites add roles to existing staff correctly; (4) audit entries are written for money, registration, staff and settings changes and hold no secrets; add tests | GitHub Copilot | `copilot/roles-permissions-review` | Read all; write `backend/src/__tests__/` + notes here | 2026-11-26 |
| **Become a Tutor page rewrite**: replace every line of template placeholder text on `/become-instructor` with the content below, connect the form to the API, and add an admin "Tutor applications" screen. | Antigravity | `antigravity/become-tutor-page`, off `claude/tutor-applications` | `src/components/EduportBecomeInstructorView.tsx`, `src/app/become-instructor/*`, `src/app/admin/page.tsx` | 2026-11-25 |
| **My Space Phase 4 API** (done, 125/125 backend tests; awaiting Codex review): public portfolio, tutor view + admin tutor assignment, reminders (in-app + push + opt-in WhatsApp, `POST /api/jobs/reminders` every 15 min), lesson notes + bookmarks, "share with my tutor" setting. API below. | Claude Code | `claude/my-space-phase4` | `backend/` (schema + migration, `lib/portfolio.ts`, `lib/study-notes.ts`, `lib/tutor-view.ts`, `lib/reminders.ts`, `lib/push.ts`, `lib/twilio.ts`, `routes/space.ts`, `routes/portfolio.ts`, `routes/instructor.ts`, `routes/jobs.ts`), `.github/workflows/reminders.yml` | 2026-11-23 |
| **My Space Phase 4 UI**: public page `/u/[handle]`, portfolio card, notes + bookmarks, reminders card + service worker, tutor view, admin "Course tutors", welcome/dashboard privacy copy. Per the API below. | Antigravity | `antigravity/my-space-phase4-ui`, off `claude/my-space-phase4` | new `src/app/u/[handle]/page.tsx`, new `src/app/tutor/page.tsx`, `public/sw.js` (add push handlers), `src/app/dashboard/page.tsx`, `src/app/learn/**` (lesson page), `src/app/admin/page.tsx`, `src/app/welcome/page.tsx`, `src/types/lms.ts`, `src/context/LMSContext.tsx` | 2026-11-23 |
| **Review `claude/my-space-phase4`** (done; see Copilot Phase 4 review below): (1) public portfolio privacy and safe links; (2) tutor course/goal/motivation privacy; (3) note and bookmark ownership/access; (4) reminder deduplication, student eligibility, Lagos windows, and WhatsApp opt-in; (5) push subscription input. Add tests. | GitHub Copilot | `copilot/my-space-phase4-review` | `backend/src/__tests__/` + review notes | 2026-11-23 |
| **My Space Phase 2 API** (done; Codex review found no defects; browser-tested with the UI; awaiting merge): roadmap per course (modules → projects → capstone → certificate), Lagos-day study streak + this week's 7-day strip + weeks-in-a-row on target, AI tutor told the student's name / goal / level / current lesson, weekly recap (Sunday 18:00 Lagos: in-app + email, opt-out) via GitHub Actions + `POST /api/jobs/weekly-recap` and an admin fallback. API below. | Claude Code | `claude/my-space-phase2` | `backend/` (schema + migration, `lib/my-space.ts`, `lib/weekly-recap.ts`, `routes/jobs.ts`, `routes/ai.ts`, `routes/admin.ts`), `.github/workflows/weekly-recap.yml` | 2026-11-16 |
| **My Space Phase 2 UI** (done, browser-tested at 375px + desktop, awaiting merge): roadmap, streak strip, weekly-email toggle, admin "Send weekly recaps now" button, per the API below | Antigravity | `antigravity/my-space-phase2-ui`, off `claude/my-space-phase2` (after Phase 1b is pushed) | `src/app/dashboard/page.tsx`, `src/app/courses/[slug]/page.tsx`, `src/app/admin/page.tsx`, `src/types/lms.ts`, `src/app/welcome/page.tsx` (one line) | 2026-11-16 |
| **Review `antigravity/my-space-copy`** (done; remaining issues listed below) | Codex | `codex/my-space-copy-review` | `TASKS.md` + review of `src/` | 2026-11-16 |
| **Review `claude/my-space-phase2`** (done, 1a23b5f): recap job auth (secret compare, no secret = 503), once-per-week claim under concurrent runs, week choice around Sunday/Monday midnight Lagos, what goes to the AI provider (no motivation, email, phone, payment), streak edge cases; add tests | Codex | `codex/my-space-phase2-review` | Read all; write `backend/src/__tests__/` + notes here | 2026-11-16 |
| **My Space Phase 1b, Codex audit copy fixes**: the items in Codex's journey audit below (signup heading, track choice on direct checkout visits, personal pending/confirmation copy with name + class type, no "Student" fallback while loading, personal AI-tutor intro from `mySpace.profile`, neutral empty states instead of "Be the First Graduate!", stale October 2026 labels: read the cohort from data, Hero static counts). Use `mySpace` from LMSContext. | Antigravity | `antigravity/my-space-copy`, off main after the Phase 1 merge | `src/app/login`, `src/app/subscriptions`, `src/app/dashboard`, `src/app/courses/[slug]`, `src/app/learn`, `src/components/Hero.tsx`, `src/components/EduportStudentFeedback.tsx` | 2026-11-16 |
| **My Space API, Phase 1** (done; Codex findings fixed in fee8b17; browser-tested with the UI, awaiting merge): welcome-setup answers saved privately; one `GET /api/lms/my-space` with first name + Lagos-time greeting, per course tutor / class type / cohort countdown / progress / next lesson / next live class / latest feedback, this week's study time vs the student's own weekly hours, streak. Also: the student live-classes list no longer gives meeting links to unpaid registrations. API below. | Claude Code | `claude/my-space` | `backend/` (schema + migration, `lib/my-space.ts`, `routes/lms.ts`, `routes/attendance.ts`) | 2026-11-16 |
| **My Space UI, Phase 1** (done, browser-tested end to end at 375px + desktop, awaiting merge): welcome setup, personal dashboard header, Continue-where-you-left-off, personal home for signed-in students, fix the 375px dashboard header overlap. Per the API below. | Antigravity | `antigravity/my-space-ui`, off `claude/my-space` | `src/app/dashboard/page.tsx`, new `src/app/welcome/page.tsx`, `src/app/page.tsx` / `src/components/Hero.tsx`, `src/context/LMSContext.tsx` | 2026-11-16 |
| **Personalisation audit + My Space review** (done; 2 findings fixed): (1) walk the whole student journey (sign up → register → pay → confirmed → learn → feedback) at 375px and desktop, and list every spot that feels generic or impersonal (same for everyone, placeholder people/numbers, "Student" instead of their name, fake activity), with file:line and a one-line fix; (2) review `claude/my-space` for privacy (no other student's data, no meeting/lesson links before confirmation, staff behaviour) and the Lagos week/greeting edge cases; add tests in `backend/src/__tests__/` | Codex | `codex/my-space-review` | Read all; write `backend/src/__tests__/` + notes here | 2026-11-16 |

### EMS Phase 3: report cards (plan and API, Claude Code)

Roadmap: [BEMS EMS Roadmap](https://claude.ai/artifact/FRC28u4X6SZrSigUMyNnSL). Phase 3 turns what the site already records into **report cards**: one per student per course, made by the course's tutor in a **round** (e.g. "Mid-course report", "End of course report"), released together, printable as a PDF and checkable on a public page.

**Defaults agreed 2026-12-05** (admins can change them; management hasn't set its own yet):
- **Weights per course:** exams 60, attendance 15, projects 15, quizzes 10 (whole numbers adding up to 100). A part with nothing to count (e.g. a course with no exams yet) is left out and the others are scaled up, so the total is still out of 100.
- **Grade bands:** A 70+ Excellent, B 60–69 Very good, C 50–59 Good, D 45–49 Pass, F below 45 Fail.
- **No class position** unless an admin turns it on. **Tutor sign-off only:** the card says "Released by <tutor name>". No signature images.

**What counts** (worked out in `backend/src/lib/report-cards.ts`, up to the round's "as of" date):
- **Exams:** published exams that have closed **and whose results are released**. Best non-voided paper; missed or all-voided = 0. Exams closed but not released are listed as a warning to the tutor and not counted (a card must never show a result the student can't see).
- **Attendance:** regular classes (not orientation, not cancelled) since the student registered, where the tutor took attendance. Present ÷ classes × 100.
- **Projects:** graded scores. **FINAL** round: a project not handed in counts as 0. **MID** round: only graded work counts. Handed in but not graded never counts (warning to the tutor).
- **Quizzes** (practice): best on-time score per quiz tried.

**Flow:** tutor makes a round → the site works out every confirmed student's card (draft) → tutor reads the warnings, changes a score if needed (must give a reason; logged in the audit log), adds a comment → **Release** (final refresh, numbers like `BEMS-RC-2026-000123-K7QX`, in-app notification + email) → released cards are frozen. A wrong released card: an admin **revokes** it (reason required; the public check then says "revoked") and the tutor makes a new round. Students never see drafts.

**Who can do what:** the course's tutors and admins make and release rounds; Management (`reports.view`) can look at every course's rounds read-only; admins (`courses.manage`) set course weights and revoke; admins (`settings.manage`) set the grade bands and the position switch.

### Report card API as built (Claude Code, `claude/ems-report-cards`)

Base `/api/report-cards`. Every body is JSON (**send `Content-Type: application/json`**, `apiFetch` doesn't). Errors are `{ error }` with 400 (bad input), 401, 403, 404, 409 (released, can't change), 429.

Types (add to `src/types/lms.ts`):
```ts
type ComponentKey = "exams" | "attendance" | "projects" | "quizzes";
interface ReportComponent {
  key: ComponentKey; label: string; weight: number;
  auto: number | null;   // what the site worked out (one decimal); null = nothing to count
  score: number | null;  // what counts (tutor's change, else auto)
  overridden: boolean; note: string | null;  // tutor's reason
  detail: string;        // e.g. "Present at 7 of 8 classes"
  items: { label: string; score: number | null; status: "scored" | "missed" | "voided" | "not_submitted" | "not_graded" | "present" | "absent" }[];
}
interface GradeBand { grade: string; min: number; remark: string }
interface ReportCardFull {
  id: string; number: string | null; status: "DRAFT" | "RELEASED" | "REVOKED";
  student: { id: string; name: string }; course: { id: string; title: string; slug: string };
  round: { id: string; title: string; kind: "MID" | "FINAL"; asOf: string };
  components: ReportComponent[]; total: number | null; grade: string | null; remark: string | null;
  position: number | null; classSize: number | null; scale: GradeBand[]; comment: string | null;
  releasedAt: string | null; releasedByName: string | null; revokedAt: string | null; revokeReason: string | null;
  verifyUrl: string | null; computedAt: string;
}
```

Students:
- `GET /mine` → `{ cards: [{ id, number, status: "RELEASED"|"REVOKED", course, title, kind, total, grade, remark, releasedAt }] }` (released only, newest first).
- `GET /:id` → `{ card: ReportCardFull, access: "student"|"manage"|"view" }`. Students: own released cards only (drafts and others' cards are 404).

Public:
- `GET /verify/:number` → `{ valid, number, status, studentName, course, title, total, grade, remark, releasedAt, revokedAt }` or 404 `{ valid: false, error }`. No breakdown. 30 checks per 10 min per IP.

Settings:
- `GET /settings` (staff with report access) → `{ scale: GradeBand[], showPosition, defaults: { scale, weights }, canEdit }`.
- `PUT /settings` (`settings.manage`) `{ scale?: GradeBand[] | null (null = defaults), showPosition?: boolean }` → same shape. Bands: 2–10, grade 1–3 chars, unique grades and minimums, one at 0, remark ≤ 40.

Tutors / admins / management (`/manage`):
- `GET /manage/courses` → `{ courses: [{ id, title, slug, access: "manage"|"view", weights, weightsAreDefault, roundCount, latestRound: { id, title, status, releasedAt, createdAt } | null }] }`. Tutors see their courses; admins and Management see all.
- `GET /manage/courses/:courseId` → `{ course, access, weights, weightsAreDefault, canEditWeights, rounds: RoundSummary[] }` where `RoundSummary = { id, courseId, title, kind, asOf, status: "DRAFT"|"RELEASED", weights, showPosition, cardCount, releasedAt, releasedByName, createdAt, updatedAt }`.
- `PUT /manage/courses/:courseId/weights` (`courses.manage`) `{ exams, attendance, projects, quizzes }` → `{ weights, weightsAreDefault: false }`. New and refreshed draft rounds use them.
- `POST /manage/courses/:courseId/rounds` `{ title (≤120), kind: "MID"|"FINAL", asOf?: ISO (default now, not in the future) }` → 201 `RoundDetail`.
- `GET /manage/rounds/:id` → `RoundDetail = { round: RoundSummary & { scale, course }, access, warnings: string[] | null, cards: [{ id, number, student: { id, name, email }, components, total, grade, remark, position, classSize, comment, revokedAt, revokeReason, computedAt }] }`. Opening a **draft** as a manager refreshes it, so `warnings` are current (null for released rounds and view-only).
- `PATCH /manage/rounds/:id` `{ title?, kind?, asOf? }` (draft) → `RoundDetail`.
- `DELETE /manage/rounds/:id` (draft) → 204.
- `POST /manage/rounds/:id/refresh` (draft) → `RoundDetail`. Adds new students, re-reads weights and bands, keeps changes and comments.
- `POST /manage/rounds/:id/release` (draft) → `RoundDetail` with numbers. Notifies and emails each student (link `/report-cards/<id>`).
- `GET /manage/rounds/:id/export.csv` → CSV download.
- `PATCH /manage/cards/:id` (draft) `{ comment?: string|null (≤1000), overrides?: { [key]: { score: 0-100 integer, note: required ≤300 } | null } }` (`null` = back to the site's score) → `{ card: ReportCardFull }`. Totals and positions of the whole round are redone.
- `POST /manage/cards/:id/revoke` (`courses.manage`, released) `{ reason (≤300) }` → `{ card }`.

### EMS Phase 3 report card screens brief (Antigravity)

Branch **`antigravity/ems-report-cards`** off **`claude/ems-report-cards`** (the API is pushed). Build against the API above; don't change the backend. **Every `apiFetch` with a body needs `headers: { "Content-Type": "application/json" }`.** Our palette and fonts, Lagos time (`src/lib/lagos-time.ts`), check 375 px and 1366 px.

1. **Student `/report-cards`:** list of released cards (course, title, grade badge, total, date; "Revoked" tag). Empty state: "No report cards yet. Your tutor releases them during and at the end of your course." Add a **Report cards** card/link on the dashboard and in the navbar's student menu.
2. **`/report-cards/[id]` (the card, printable):** like `/receipts/[id]` (print CSS, "Download PDF" = `window.print()`, A4 portrait, fits one page). BEMS logo and name, "Report card", round title and kind, student, course, number, released date. A table of the four parts (part, weight %, score, detail), parts with nothing to count shown as "Not counted" with weight greyed; where `overridden`, a small "Adjusted by tutor" mark with the tutor's `note` in small text under the row. Total, grade and remark large; position "3rd of 24" only when `position` is set. Tutor's comment. "Released by {releasedByName}, Tutor". The grade band key (from `scale`). Footer: verify link plus a QR code (the `qrcode` package is already installed) to `verifyUrl`. `status === "REVOKED"`: a red banner with the reason, and no QR. Expandable per-part item lists on screen only (hidden in print).
3. **Public `/verify/report/[number]`:** a check box like `/verify/[certNumber]`: valid (green: name, course, title, grade, total, date), revoked (red), not found. A field to type a number.
4. **Tutor `/instructor/report-cards`:** courses (from `/manage/courses`) with the latest round and status → **course page** (`/instructor/report-cards/[courseId]`): weights (admins with `canEditWeights` edit them: four number fields that must add up to 100, with a live sum), the rounds list, and **New report cards** (title, Mid-course / End of course with one line each explaining the difference, "as of" date defaulting to now).
5. **Round page** (`/instructor/report-cards/rounds/[id]`): warnings at the top (amber). A table: student, the four scores (adjusted ones marked), total, grade, position (when on), comment yes/no. Clicking a row opens a side panel: each part's items, "Change score" (score + required reason; "Use the site's score" to undo), comment box (1000 chars with counter), Save. Buttons: **Refresh**, **Download CSV**, **Delete draft**, **Release** (confirm dialog: "Release N report cards? Students are told by email and can't be changed after this."). Released: read-only, numbers shown, link to each card; admins see **Revoke** on each card (reason required). `access === "view"` (Management): read-only, no buttons except CSV.
6. **Admin settings:** a "Report cards" card in Admin Settings: grade bands editor (add/remove rows, grade, minimum, remark; "Reset to defaults" sends `scale: null`) and a "Show class position" switch. Also link Management's portal (`/management`) to `/instructor/report-cards` for read-only viewing (check the instructor layout lets Management in; if it doesn't, add the pages under a route they can reach and say so in your notes).

### Report card screens QA (Claude Code, 2026-12-05)

Merged `antigravity/ems-report-cards` into `claude/ems-report-cards` and browser-tested it locally as a tutor, a student, an admin, Management and a visitor, at 375 and 1366 px. The full flow works: make a round, see the warnings, change a score with a reason, add a comment, release (numbers, notifications), the student's list, card, dashboard card and PDF print, the public check (valid, not found, revoked), admin revoke, grade band settings, course weights (admins only; tutors see them read-only), and Management read-only with CSV. No page errors, no sideways scroll. Fixed:
- The public check page showed no course name (the API sends `course` as the title string).
- Item lines showed raw codes like `not_graded`; they now read "Not graded yet", "Missed (0%)", "Present" and so on (`src/lib/report-card-labels.ts`).
- On phones the card's parts table cut off the Details column; details now sit under each part's name below 640 px (print keeps the column).

### EMS Phase 3 report card tests brief (Copilot)

Branch **`copilot/ems-report-cards-tests`** off `claude/ems-report-cards`, after Claude says the screens are merged into it. Seed in `backend/prisma/e2e-seed.ts`: for the e2e course, one closed exam with released results and a paper for the seeded student, two past classes with attendance (present at one), one graded project. Write **`e2e/report-cards.spec.ts`**:
- Tutor makes a Mid-course round, sees the student's scores and grade, changes the attendance score with a reason, adds a comment, releases (confirm dialog).
- Student sees the dashboard link, the list, and the card (scores, grade, comment, "Adjusted by tutor"), and the print button; the card at 375 px has no sideways scroll.
- The public check page with the card's number says valid; with a wrong number says not found.
- Admin revokes the card; the check then says revoked and the student's card shows the banner.
- A student can't open another student's card (404 page) and doesn't see a draft.
Also **`backend/src/__tests__/report-cards-review.test.ts`**: try to break it (another course's tutor, a student editing, overrides out of range, releasing twice at the same time only notifies once, a refresh after release, a voided best paper, a student who joined after a class not marked absent for it).

### EMS Phase 2: online classroom + Google Meet (plan and API, Claude Code)

Roadmap: [BEMS EMS Roadmap](https://claude.ai/artifact/FRC28u4X6SZrSigUMyNnSL).
- **Phase 2 goal:** each course gets a **classroom** (a stream of tutor announcements, materials, live classes, people), and **live classes create their own Google Meet** (owner's choice, 2026-12-04).
- **Attendance:** after class, the site pulls back who attended, as **suggestions the tutor confirms**.
- **Builds on what exists:** live sessions already have scheduling, reminders, cancellation, recordings and attendance marking (`routes/attendance.ts`, `lib/live-sessions.ts`). The community chat stays as it is.

**How Meet works here:**
- **No Google credentials set** (as in CI and local development): everything works with manual links, exactly as today.
- **Organizer account:** one BEMS Workspace account (env `GOOGLE_MEET_ORGANIZER`, e.g. `classes@…`) owns the meetings. The server acts for it through a Google service account with domain-wide delegation (env `GOOGLE_SERVICE_ACCOUNT_JSON`, a secret set only in Render).
- **Creating a room:** the server makes a fresh Meet room per class with the Meet API `spaces.create`, with access **open to anyone with the link**. The link is shown only to the course's confirmed students and tutors, from 15 minutes before the class until it ends. Tutors can switch a class to **"ask to join"** (then the tutor admits people).
- **Joining:** students join through **Join class** on the site. It records that they joined (time) and then opens Meet in the browser, so no app is needed.
- **After the class:** a job (every 15 minutes, plus a tutor **Sync now** button) reads the Meet attendance list (`conferenceRecords.participants`) and any recording (`conferenceRecords.recordings`). It suggests **present** for students who joined through the site and were in the meeting for at least half the class. Matching is by the Google account's display name against the student's name, so it is a suggestion only. The tutor accepts all suggestions or changes any of them. Accepted marks go through the existing attendance rules (no-show messages, "missed 2 in a row").
- **Recordings:** Meet saves recordings in the organizer's Drive. Sync finds the link, and the tutor checks sharing in Drive and **publishes** it to the class. The site never changes Drive sharing itself.
- **Google permissions requested:** `meetings.space.created` (create rooms, and read their attendance lists and recordings). No Calendar or Drive permission. Students still get the existing "Add to calendar" file.

**Data:**
- **New tables:**
  - `ClassPost` (course, author, text, optional link, pinned, edited, deleted).
  - `ClassComment` (post, author, text, deleted).
  - `ClassMaterial` (course, title, description, https link, order).
  - `ClassJoin` (session, user, joined time).
  - `MeetParticipant` (session, display name, Google user id if any, first join, last leave, total minutes, matched student).
- **`LiveSession` gains:** `meetProvider` (`GOOGLE_MEET` | `MANUAL`), `meetSpace`, `meetingCode`, `meetAccess` (`OPEN` | `ASK`), `meetError`, `attendanceSyncedAt`, `recordingFoundUrl`.
- **`AttendanceRecord` gains:** `source` (`MANUAL` | `MEET_SUGGESTION`) and `minutes`.

#### Classroom API (base `/api/classroom`; members only: the course's confirmed students, its tutors, admins)

**Classes:**
- `GET /` → my classes: `[{ course: { id, slug, title }, tutors, nextSession, newPosts, attendanceRate }]`.
- `GET /:slug` → `{ course, tutors: [{ id, name, photoUrl }], role: "student" | "tutor" | "admin", pinned: Post[], nextSession, counts: { posts, materials, students } }`.

**Stream:**
- `GET /:slug/posts?before=<iso>` → `{ posts: [{ id, author: { id, name, role }, body, linkUrl, pinned, createdAt, editedAt, commentCount, latestComments }], nextBefore }`. Each page has 20 posts, and `latestComments` holds the newest 2.
- Tutors and admins post with `POST /:slug/posts` and `{ body, linkUrl?, pinned?, notify? }`.
  - `notify` defaults to true: students get an in-app notice, email and push.
  - Edit or delete with `PATCH` and `DELETE` on `/posts/:id` (the author, other tutors of the course, or admins).
- Comments:
  - `GET /posts/:id/comments`.
  - `POST /posts/:id/comments` with `{ body }`, open to any member. Text is at most 1000 characters, with at most 10 comments a minute.
  - `DELETE /comments/:id`, for your own comment, or any comment for tutors.

**Materials:**
- `GET /:slug/materials`.
- Tutors add with `POST` (`{ title, description?, url }`, https links only), change with `PATCH`/`DELETE /materials/:id`, and reorder with `PUT /:slug/materials/order`.

**People:** `GET /:slug/people` → tutors (name, photo), then classmates as short names ("Ada O.") with avatars, and a count. No emails or phone numbers.

**Live classes:**
- `GET /:slug/sessions` → upcoming and past classes: `{ id, title, scheduledAt, durationMinutes, location, meetProvider, canJoin, joinOpensAt, recordingUrl, cancelled, myAttendance }`.
- `POST /sessions/:id/join` → `{ url }`, and records the join. It works from 15 minutes before the class until it ends, with 409 outside that window and 403 for non-members.
- `GET /:slug/attendance/mine` → `{ sessions: [{ id, title, scheduledAt, present }], rate }`.

**Tutors** (existing endpoints gain Meet):
- `POST /api/attendance/sessions` accepts `createMeet: true` (the default when Google is set up) and `meetAccess`. The reply includes `meetingUrl`, or `meetError` if Google refused; the session is still saved and can be retried.
- Moving a class keeps its room. Cancelling a class ends its room.
- `POST /api/classroom/sessions/:id/meet` creates or retries the room.
- `POST /sessions/:id/sync` pulls the attendance list and recording now.
- `GET /sessions/:id/attendance-suggestions` → `{ syncedAt, rows: [{ student: { id, name }, joinedViaSite, meetMinutes, matchedName, suggestion: "present" | "absent" | "unknown", current }] }`.
- `POST /sessions/:id/attendance/accept` with `{ marks?: { [userId]: boolean } }` (default: accept every suggestion) writes attendance through the existing mark logic.
- `POST /sessions/:id/recording` with `{ url? }` publishes the found or given recording link to the class.

**Admin** (`settings.manage`):
- `GET /api/admin/integrations/google` → `{ configured, organizer, lastSyncAt, lastError }`.
- `POST /api/admin/integrations/google/test` creates a test room and reports success. It never shows keys.

#### Classroom API as built (2026-12-05): what the screens should use

Where this differs from the plan above, this wins. All errors are `{ error }`.
- **Shapes:**
  - `GET /api/classroom` → `{ classes: [{ course: { id, slug, title, color, badge }, role, tutors: [{ id, name, photoUrl }], nextSession, newPosts, attendanceRate }], meetAvailable }`.
    - `attendanceRate` is a 0–100 number for students, or null.
    - `newPosts` counts posts by others since the stream was last opened.
  - `GET /api/classroom/:slug` → `{ course: { id, slug, title, tagline, color, badge }, tutors, role, pinned: Post[], nextSession, counts: { posts, materials, students }, meetAvailable }`.
  - **Pinned posts appear only in `pinned`**: `GET /:slug/posts` returns unpinned posts (`{ posts, nextBefore }`). Opening its first page clears "new posts".
  - **Post:** `{ id, author: { id, name, role, avatarUrl }, body, linkUrl, pinned, createdAt, editedAt, commentCount, latestComments: Comment[], canEdit }`.
  - **Comment:** `{ id, author, body, createdAt, canDelete }`. Students see classmates as "Ada O."; tutors see full names.
  - `GET /:slug/materials` → `{ materials: [{ id, title, description, url, position }], canEdit }`. `PUT /:slug/materials/order` takes `{ ids }` listing every material once.
  - `GET /:slug/people` → `{ tutors, classmates: [{ id, name, avatarUrl, isYou }], count }`.
  - `GET /:slug/sessions` → `{ upcoming: Session[], past: Session[] }`. Upcoming runs oldest first; past newest first (last 50).
- **Session:** `{ id, title, description, type, scheduledAt, endsAt, durationMinutes, location, meetProvider, canJoin, joinOpensAt, hasLink, recordingUrl, cancelled, cancelReason }`.
  - Students also get `myAttendance` (true, false or null).
  - Tutors and admins also get `meetingUrl`, `meetAccess`, `meetError`, `attendanceSyncedAt` and `recordingFoundUrl`.
  - Students never get the link in a list. **Join class** must call `POST /sessions/:id/join` → `{ url }`.
- **Join** answers 409 with a message when it's too early (plus `joinOpensAt`), ended, cancelled, or has no link yet. Tutors can join any time before the end.
- **Live-class actions:**
  - `POST /sessions/:id/meet` with `{ meetAccess? }` → `{ session }`, or 502 with `{ session, error }` if Google refused. Without Google set up: 409.
  - `POST /sessions/:id/sync` → `{ syncedAt, participants, recordingFoundUrl }`. Classes without a Meet room: 409. Google refusal: 502.
  - `GET /sessions/:id/attendance-suggestions` → `{ syncedAt, meetProvider, rows }`.
  - `POST /sessions/:id/attendance/accept` → `{ marked, leftUnmarked }`. "unknown" rows are skipped unless given in `marks`.
  - `POST /sessions/:id/recording` → `{ session }`, and tells students the first time.
- **Suggestion rules:**
  - **present:** joined through the site and in Meet for at least half the class.
  - **unknown:** in Meet that long but not joined through the site, or joined through the site but not found on the Meet list. Everyone is also unknown before a sync, and in classes with a pasted link.
  - **absent:** on the Meet list for less than half the class, or neither on the list nor joined through the site.
- **Scheduling (`/api/attendance/sessions`):**
  - `GET` now returns `meetAvailable`, and each session includes `meetProvider`, `meetAccess`, `meetError`, `attendanceSyncedAt` and `recordingFoundUrl`.
  - `POST` takes `createMeet` (defaults to on when Google is set up and no link was pasted) and `meetAccess` (`OPEN` | `ASK`). It returns `{ session, meetAvailable }`.
  - Pasting a link in `PATCH` makes the class MANUAL. Cancelling ends the Meet call.
- **Sync job:** runs with the 15-minute reminders job, for Meet classes up to 36 hours after they end, at most hourly each. Syncing stops 6 hours after the end.
- **Admin:**
  - `GET /api/admin/integrations/google` → `{ configured, organizer, lastSyncAt, lastError }`.
  - `POST /api/admin/integrations/google/test` → `{ ok: true, meetingUrl }`, or 502 with `{ ok: false, error }`.
- **Students never get the raw class link outside the classroom** (2026-12-05).
  - `/api/live-sessions` gives `joinUrl` to teaching staff only. Members get `classroomUrl`, and the `/live` cards show **Join in your classroom**.
  - My Space `nextLiveSession` is now `{ id, title, type, scheduledAt, classroomUrl }`, and the dashboard and home hero show **Go to class**.
  - `/api/attendance/live` returns `meetingUrl` only to staff.

#### Classroom screens QA (Claude, 2026-12-05)

Checked in Chrome at 375 px and 1366 px as a student, a tutor and an admin, with no page errors and no sideways scroll. Fixed while reviewing:
- The Live classes tab read `sessions`, but the API sends `{ upcoming, past }`, so the tab was always empty.
- The People tab read `students`, but the API sends `classmates`, so the tab crashed.
- Pinned posts didn't show: they come with the class (`pinned`), not the stream.
- In the suggestions table, rows with no suggestion showed "Absent" but weren't saved by Accept all. They now show **Not set** until the tutor picks.
- Types: `ClassroomMaterial.position` (was `order`), and `ClassroomTutor.id` can be null (the course's listed tutor when none is assigned).

Worked as briefed: Join class opens the link in a new tab, comments, the tutor composer, Accept all, Publish recording, the dashboard My classes card, and the admin Google Meet card (Test connection is disabled until Google is set up).

#### Owner to-dos for Google Meet (before turning it on)

1. **Workspace:** BEMS needs Google Workspace on **Business Standard or higher** (recordings and attendance need it). Create the organizer account (e.g. `classes@` on the BEMS domain).
2. **Google Cloud:** in Google Cloud, create a project, enable the **Google Meet REST API**, and create a **service account** with a JSON key.
3. **Delegation:** in the Workspace Admin console, open Security → API controls → Domain-wide delegation. Give the service account's client ID the scope `https://www.googleapis.com/auth/meetings.space.created`.
4. **External guests:** in the Admin console Meet settings, allow people outside the organisation to join meetings (students use their own Gmail).
5. **Render:** set `GOOGLE_SERVICE_ACCOUNT_JSON` (the key file contents) and `GOOGLE_MEET_ORGANIZER` in Render's environment yourself, or ask Claude to do it. **Never paste the key in chat.**
6. **Privacy text (management approval):** "Live classes run on Google Meet and may be recorded; BEMS records when you join through the site and uses Meet's attendance list to mark attendance." Use it in the Privacy Policy and on the class page.

### EMS Phase 2 classroom screens brief (Antigravity)

Branch **`antigravity/ems-classroom`** off **`claude/ems-classroom`**. Build against the API above. You can start now, and Claude will say when the API is pushed. **Every `apiFetch` call with a body must send `headers: { "Content-Type": "application/json" }`**: `apiFetch` adds none (the Phase 1 screens missed this). Don't change the backend. Use our palette and fonts and Lagos times. Check 375 px and 1366 px.

1. **`/classroom`** lists my classes as cards: course cover, tutor, next live class with a countdown, a "N new posts" badge, and attendance %. Add a **My classes** card on the dashboard and a **Classroom** link for enrolled students on their course page.
2. **`/classroom/[slug]`:** a header band (course, tutors with photos, next live class with **Join class** when `canJoin`). Then tabs:
   - **Stream:** pinned posts first. Tutors get a composer (text, optional link, Pin, "Notify students" on by default). Show posts with author, time and link preview text, and comments (the newest 2, then "View all"), with a comment box. Tutors can edit, delete and pin.
   - **Live classes:** upcoming and past. Upcoming classes show **Join class**, which calls `POST /sessions/:id/join` then opens the returned `url` in a new tab. It is disabled with "Opens 15 min before" until `canJoin`. Past classes show the recording when published, and "Present"/"Absent" for students.
   - **Materials:** an ordered list of links with titles and descriptions. Tutors can add, edit, delete and reorder.
   - **People:** tutors first, then classmates by short name and avatar, with a count.
   - **My attendance** (students) shows the rate and a list.
   - Show the privacy line under Live classes once management approves it; until then, use "Live classes run on Google Meet."
3. **Tutor scheduling** (`src/app/instructor/attendance/page.tsx`): add a **"Create a Google Meet automatically"** toggle (on when Google is set up; hidden otherwise, which you can tell from the session reply or a `meetAvailable` flag Claude will add) and an access choice (Open to students with the link / Ask to join). Show `meetError` with **Retry**.
   - After a class: **Sync now**, then an **attendance suggestions** table (student, joined via site, minutes in Meet, matched name, suggestion, current mark) with **Accept all** and per-row toggles.
   - Show **Publish recording** when one was found.
4. **Admin → Integrations:** a Google Meet card showing configured or not, the organizer, the last sync and the last error, with a **Test connection** button and the owner setup steps as help text.

Make sure `npm run build` and lint pass, then commit and push.

### EMS Phase 2 classroom tests brief (Copilot)

Branch **`copilot/ems-classroom-tests`** off `claude/ems-classroom`. Start after Claude says the API and screens are merged. CI has no Google: test with manual links, and seed `MeetParticipant` rows to test suggestions.

- **Browser tests (`e2e/classroom.spec.ts`):**
  - A tutor posts an announcement and a student sees it with a notification.
  - A student comments; a tutor deletes a comment.
  - Materials can be added and reordered.
  - Join class is disabled before the window and opens the link inside it (seed a class starting in 10 minutes).
  - A past class shows the recording and attendance.
  - The tutor accepts attendance suggestions.
  - Non-members get no classroom.
  - All classroom pages at 375 px have no sideways scroll.
- **Backend review tests (`backend/src/__tests__/classroom-review.test.ts`):**
  - Only members read a classroom (unpaid and pending registrations don't).
  - The join link never appears outside the join window or to non-members.
  - The People list has no emails or phones.
  - Comment rate limits work.
  - Suggestion rules: joined through the site and at least half the class gives present; unmatched gives unknown.
  - Accepting suggestions uses the existing no-show rules.
  - Google calls are mocked: a refusal saves the class with `meetError`, and no key appears in any response or log.

Note anything that should change for Claude here rather than editing backend code.

### EMS Phase 1: online exams + anti-cheating (plan and API, Claude Code)

Management wants BEMS to grow into an Educational Management System (roadmap: [BEMS EMS Roadmap](https://claude.ai/artifact/FRC28u4X6SZrSigUMyNnSL)). Phase 1 is **formal online exams with anti-cheating checks**. Quizzes stay as they are, for practice. Exams are a separate, stricter system that reuses the quiz grading code (`lib/quiz.ts`: question types, `grade`, `makePaper`, `parseQuestion`).

**Not in Phase 1:** webcam snapshots. They need management to approve the consent wording and a Privacy Policy update first. Don't build any camera UI or storage until TASKS.md says it's approved. Also out of scope: screen recording, lockdown browsers, AI proctoring.

**How cheating is handled.** The server enforces what it can; the browser only reports.
- **Enforced by the server:**
  - It keeps the timer and the exam window.
  - Answer keys are never sent to students.
  - Answers are saved on the server as students go.
  - A paper is submitted automatically when time runs out.
  - One device at a time.
  - Results stay hidden until the tutor releases them, so students who write early can't pass on answers.
  - Every rule is checked on every request.
- **Reported by the browser:** leaving full screen, switching tab or window, copy and paste, right-click, shortcuts and printing. Students get warnings, and after N warnings (set per exam) the paper is submitted automatically.
- **Recorded by the server:** IP address or browser changes, a second device, and connection gaps.
- **Tutor review:** the tutor sees each student's timeline beside their answers and decides CLEAR, FLAGGED or VOIDED. The system never accuses anyone by itself.

**Data** (new tables; an exam belongs to a course, and schools will hang off courses later):
- `Exam`: course; title; instructions; `durationMinutes`; `opensAt`/`closesAt` (window); `passingScore`; `maxAttempts` (default 1); `questionsPerPaper` (optional random draw from the question bank); shuffle questions and options; `showReview` (default off); `requireFullscreen`; `blockCopyPaste`; `maxWarnings` (default 3; none = never auto-submit); status DRAFT/PUBLISHED; `resultsReleasedAt`.
- `ExamQuestion`: same fields as quiz questions.
- `ExamSession`: one attempt. Holds paper, saved answers, deadline, device token hash, start IP and browser, last seen, warnings, submit reason (STUDENT / TIME_UP / WARNINGS / STAFF), score, review status and tutor note.
- `ExamEvent`: the integrity timeline (type, time, detail).

#### Exam API (base `/api/exams`; all times ISO; signed-in users only)

**Students** (a confirmed student of the course; published exams only):
- `GET /mine` → `{ exams: [{ id, title, course: { id, title, slug }, opensAt, closesAt, durationMinutes, questionCount, state, attemptsLeft, result }] }`.
  - `state` is one of `upcoming` | `open` | `in_progress` | `submitted` | `missed` | `released`.
  - `result` is `{ score, passed, voided }` after release, otherwise null.
- `GET /:id` → `{ id, title, instructions, course, opensAt, closesAt, durationMinutes, questionCount, passingScore, maxAttempts, attemptsUsed, rules: { requireFullscreen, blockCopyPaste, maxWarnings }, state, canStart, blockedReason, inProgress: { sessionId, deadline } | null }`.
- `POST /:id/start` with `{ agreedToRules: true }` → `{ sessionId, deviceToken, deadline, serverTime, warnings, maxWarnings, questions: [{ id, type, prompt, options, imageUrl, points }], answers: {} }`.
  - The deadline is the earlier of start + duration and `closesAt`.
  - Calling start again while a paper is in progress **resumes it**: same paper, saved answers and a **new** `deviceToken`. The old tab stops working, and a `DEVICE_CHANGE` event is recorded.
  - Errors: 400 without the agreement; 403 if not enrolled; 409 if not open yet, closed, or no attempts left.
- Every session call sends the header **`X-Exam-Device: <deviceToken>`**. A stale token → 409 `{ code: "DEVICE_REPLACED" }`. A paper already submitted, including by time-up → 409 `{ code: "SUBMITTED" }`.
- `PUT /sessions/:sessionId/answers` with `{ answers: { [questionId]: answer } }` (merged into what's saved) → `{ savedAt, deadline, serverTime }`.
  - Answers use the quiz formats: option index, index array, or text.
- `POST /sessions/:sessionId/events` with `{ events: [{ type, at, detail? }] }` (at most 50) → `{ warnings, maxWarnings, autoSubmitted }`.
  - **Send it every 20 s even when empty**: it is also the heartbeat.
  - Types that **count as warnings**: `FULLSCREEN_EXIT`, `TAB_HIDDEN`, `WINDOW_BLUR`, `COPY`, `PASTE`. Events within 3 s of each other count once.
  - Types that are **logged only**: `CUT`, `CONTEXT_MENU`, `SHORTCUT`, `PRINT`, `FULLSCREEN_UNSUPPORTED`, `RESIZE`, `MULTI_SCREEN`.
  - The **server adds** `DEVICE_CHANGE`, `IP_CHANGE`, `OFFLINE_GAP` (no heartbeat for over 60 s) and `AUTO_SUBMIT`.
- `POST /sessions/:sessionId/submit` with `{ answers? }` (final save) → `{ submittedAt, reason }`.
- `GET /:id/result` → once results are released: `{ score, passed, pointsEarned, pointsPossible, submittedAt, voided, review }`.
  - `review` is the per-question review, only when `showReview` is on.
  - Before release → 409 `{ code: "NOT_RELEASED" }`.

**Tutors** (tutors assigned to the course, and admins):
- `GET /manage?courseId=` lists exams with started, submitted and flagged counts.
- `POST /manage` creates an exam (fields as in Data; starts as DRAFT).
- `GET`, `PATCH` and `DELETE` on `/manage/:id`.
  - Once anyone has started, only the instructions and a later `closesAt` can change.
  - Delete only works before anyone has started.
- Questions:
  - `POST /manage/:id/questions` takes the same body as quiz questions.
  - `PATCH` and `DELETE` on `/manage/:id/questions/:qid`.
  - `PUT /manage/:id/order` with `{ ids }`.
  - `POST /manage/:id/import-quiz` with `{ quizId }` copies a quiz's questions.
- `POST /manage/:id/publish` needs at least one question and a window at least as long as the duration. It tells the course's students in the app and by email.
- `POST /manage/:id/unpublish` only works before anyone has started.
- `GET /manage/:id/live` → `{ writing: [{ sessionId, student: { id, name }, startedAt, deadline, answered, total, warnings, lastSeenAt, online }], submitted, notStarted }`. Poll it every 15 s.
- `GET /manage/:id/results` → `{ summary: { submitted, average, passRate, flagged }, rows: [{ sessionId, student, startedAt, submittedAt, submitReason, score, passed, warnings, review }] }`.
  - `?format=csv` downloads the same data as CSV.
- `GET /manage/sessions/:sessionId` → each question with the student's answer, the right answer and points; the score; the event timeline; IP and browser changes.
- `PATCH /manage/sessions/:sessionId` with `{ review: "CLEAR" | "FLAGGED" | "VOIDED", note?, overrides?: { [questionId]: points } }` → the re-scored session. This is written to the audit log.
- `POST /manage/sessions/:sessionId/extra-time` with `{ minutes }` (only while writing).
- `POST /manage/:id/extra-attempt` with `{ userId }` (for a power cut, say).
- `POST /manage/:id/release` makes results visible and tells the students.

**Details settled while building (2026-12-04)** — read these before wiring the screens:
- **Question options:** each paper question has `options: [{ index, text }]` in display order, as on the quiz page. Send back `index`, not the position.
- **Keeping the device token:** keep `deviceToken` in sessionStorage. When resuming in the same tab (a reload), send it as `X-Exam-Device` on `POST /:id/start` too, so a reload isn't recorded as a device change. Without it, the resume counts as a new device.
- **Other start replies:** start returns 201 for a new paper and 200 for a resume. 409 `{ code: "RETRY" }` means two starts collided; try once more. 409 `{ code: "CANNOT_START", state }` comes with a reason to show.
- **Extra fields** in student responses: `GET /:id` also returns `result` and `serverTime`; the paper also includes `rules`, `startedAt` and `exam: { id, title }`; `/events` also returns `serverTime` and `deadline`, so extra time shows up on the next heartbeat.
- **Tutor exam responses:** `GET/PATCH /manage/:id` and publish/unpublish return `{ exam }` with every setting, `started` (locked when true), `questionCount` and `questions` (with answer keys, sorted). Question POST/PATCH return `{ question }`.
- **Session review:** `GET /manage/sessions/:id` returns `{ session, questions, events }`. `questions` uses the quiz review shape (`yourAnswer`, `correctAnswer`, `points`, `pointsEarned`, `explanation`), and `session` includes the start and last IP and browser. In PATCH, an override of `null` removes it, and `review: "PENDING"` resets the review.
- **Live monitor:** `GET /manage/:id/live` also returns `serverTime`. Results `summary` also has `voided` and `resultsReleasedAt`, and `average`/`passRate` leave out voided papers (null when there are none).
- **Which paper counts:** with several attempts, a student's result is their best paper that isn't voided.
- **Release:** refused while anyone is writing, and refused while the window is still open on exams with `showReview` on. After release, the exam is closed to new attempts.
- **Who can do what:** only student accounts write exams; tutors and admins get 403. `/manage` is for tutors assigned to the course and for admins.

**Student-facing rules text.** The UI shows this before Start, with a required checkbox; management may adjust it:

> This is a supervised exam. While you write it, BEMS records when you leave full screen, switch to another tab or window, copy or paste, lose your connection, or continue on another device, and the IP address and browser you start from. Your tutor sees this record with your answers. Your screen, camera and microphone are **not** recorded. After {maxWarnings} warnings your exam is submitted automatically.
>
> ☐ I understand and agree to these exam rules.

#### Exam screens QA (Claude Code, 2026-12-04)

Driven end to end in real Chrome against the local API and test database. Screens: tutor create → publish; student list → intro → start (full screen) → answer → warning → reload → submit; tutor live → results → paper review → clear → release; student result. Both 1366 px and 375 px, with no sideways scroll and no page errors. Fixed in `7cbd41d`:
- **No JSON content type:** no exam request sent `Content-Type: application/json` (`apiFetch` adds none), so start, saving, warnings, submit and every tutor action failed. All 13 calls now send it.
- **Rules bypass:** `/exams/[id]/write` called start itself, so a paper could begin without agreeing to the rules. It now only resumes a paper in progress, and otherwise goes back to the intro. The cached paper is used only on network or server errors.
- **Reloads:** a reload dropped full screen without saying so. It now asks the student to go back in (not a warning). A reload or closing the tab no longer logs "switched tab".
- **Short-text answer keys:** they showed as "Option Cascading Style Sheets1" on the tutor review and student result pages.
- **Navbar at 375 px:** for signed-in students the menu button overflowed by 22 px on every page, because the cart and XP chip filled the row. The XP chip now shows just the number on phones.

### EMS Phase 1 exam screens brief (Antigravity)

Branch **`antigravity/ems-exams`** off **`claude/ems-exams`**. Build against the API above. You can start the screens now, and Claude will say when the API is pushed. Don't change the backend or the quiz pages. You may lift question renderers out of `src/components/quiz/QuizRunnerView.tsx` into shared components as long as the quiz page behaves the same. Show all times in Lagos time (`src/lib/lagos-time.ts`). Use our palette and fonts.

1. **Student exam list.**
   - `/exams` lists exams from `GET /mine`, grouped Open now / Upcoming / Done, each with its state (e.g. "Opens Mon 9:00", "Submitted, results pending", score after release).
   - Add an **Exams card** on the dashboard (next 3, hidden when there are none) and an Exams link where students find quizzes.
2. **`/exams/[id]` intro.**
   - Show the title, course, window, duration, questions, attempts and pass mark.
   - Show the **rules text** above with the required checkbox.
   - Run a quick check: the full-screen API is available (iPhone Safari has none: say "Full screen isn't available on this device; tab switching is still recorded"), and the connection is online.
   - **Start exam** asks for full screen, then calls start.
   - When a paper is already in progress, show **Resume**.
3. **Exam player `/exams/[id]/write`** (full screen; no navbar or footer):
   - **Header:** exam title and a countdown driven by the server (adjust with `serverTime`; turns red under 5 min, announced politely for screen readers at 5 and 1 min).
   - **Questions:** a navigator grid (answered / flagged for review / current), one question per screen with Previous/Next, and "Flag for review".
   - **Saving:** autosave 1 s after each change via `PUT …/answers`, with a "Saved · 10:42" / "Saving…" / "Offline, will retry" indicator. Queue and retry while offline, and never lose an answer.
   - **Checks:**
     - Watch `fullscreenchange`, `visibilitychange`, window `blur`, `copy`/`cut`/`paste`, `contextmenu` and `beforeprint`, plus Ctrl/Cmd+C/V/X/P/S/U and F12. Block what can be blocked inside the player and **report each one** in batches to `…/events`.
     - Send `…/events` every 20 s even when empty, as the heartbeat.
     - Report `MULTI_SCREEN` once when `screen.isExtended` is true.
   - **Warnings:**
     - After a counted warning, show a modal: "Warning 2 of 3: you left full screen. Return to full screen to continue." with a button that asks for full screen again. Show the warnings count in the header.
     - When the response says `autoSubmitted`, go to the submitted screen with "Your exam was submitted automatically after 3 warnings."
   - **Submit:** a confirmation that lists unanswered and flagged questions, then `…/submit`.
     - When time runs out, submit automatically.
     - On 409 `DEVICE_REPLACED`, show "This exam was opened on another device. Continue there."
     - On 409 `SUBMITTED`, go to the submitted screen.
   - **Submitted screen:** "Submitted. Your tutor will release results." with a dashboard link.
   - Text in the player must not be selectable (`user-select: none`), except in short-text inputs.
4. **Result page** `/exams/[id]/result`: score, pass or fail, "Voided" with a calm explanation when voided, and the review only when the API returns it.
5. **Tutor screens.** Add an **Exams** section in the instructor area (`/instructor/exams`); admins reach it too.
   - **List** per course with status and counts, and **New exam**.
   - **Editor:** details and schedule, anti-cheat settings (full screen, block copy/paste, max warnings), and a question editor reusing the quiz editor patterns (`AdminQuizEditorModal`), with **Import from quiz**. Publish and Unpublish.
   - **Live monitor** (poll every 15 s): who is writing, progress, warnings, and online/offline from `lastSeenAt`. Extra time on a row.
   - **Results:** the summary, a table with warning and review badges, CSV download, and **Release results** (with a confirmation).
   - **Session review:** answers against the key, a points override per question, the **event timeline** (time, type, detail, in plain words like "Left full screen for 14 s"), and buttons Clear / Flag / Void with a note. Also Extra attempt.
   - Warnings are evidence for the tutor to judge, not proof. Word the screens that way.

Check the player and the tutor screens at 375 px and 1366 px. Make sure `npm run build` and lint pass, then commit and push.

### EMS Phase 1 exam tests brief (Copilot)

Branch **`copilot/ems-exams-tests`** off `claude/ems-exams`. Start after Claude says the API and Antigravity's screens are merged into it. Seed in `backend/prisma/e2e-seed.ts`: one exam for the e2e course that is open now (3 questions, `maxWarnings` 2), one upcoming exam, and the seeded tutor assigned to the course.

- **Browser tests (`e2e/exams.spec.ts`):**
  - **Happy path:** a student sees the exam on `/exams`, can't start without ticking the rules, starts, answers, reloads mid-exam and resumes with answers kept, then submits and sees "results pending".
  - **Warnings:** after leaving full screen or the tab twice, the paper is auto-submitted, with the message. (Fire `visibilitychange`/`blur` from the page; headless full screen may need stubbing.)
  - **Second device:** a second browser context resuming the same exam makes the first one show "opened on another device".
  - **Time-up:** with a 1-minute exam, or an API-shortened deadline, it is submitted automatically.
  - **Tutor:** the live monitor shows the writer; the results show warnings; voiding a session and releasing results → the student sees their score, or "Voided".
  - **Phone:** the intro, player and result pages at 375 px with no sideways scroll.
- **Backend review tests (`backend/src/__tests__/exams-review.test.ts`):**
  - Exam questions and start responses never contain `correctOption`, `correctOptions`, `acceptedAnswers` or `explanation`.
  - Answers after the deadline plus the 60 s grace are refused, and the paper holds only what was saved in time.
  - A stale device token is refused.
  - Students can't see other students' sessions or results, or results before release.
  - A tutor of another course gets 403 on `/manage`.
  - Events are capped per request and per session.
  - Re-scoring and voiding write audit entries.

Note anything that should change for Claude here rather than editing backend code.

### Cart UI brief (Antigravity)

Claude has built the cart and checkout core on `claude/cart-checkout`: a browser cart (`src/lib/cart.ts`), one Paystack charge for several courses, and the `/checkout` page. The owner's reference is a Udemy-like "Shopping Cart" page and an "Order Complete" page. **Your part is the look of the cart, the order-complete page, and the ways into the cart.** Branch `antigravity/cart-ui` off `claude/cart-checkout`. Use only the helpers in `src/lib/cart.ts`; don't change it, the checkout page or the backend.

1. **`src/app/cart/page.tsx` — "Shopping cart"** (replace the placeholder). Heading with breadcrumb (Courses › Cart), "N courses in cart", then rows like the reference: cover (`getCourseCover`), title, "By {tutor}", stars and count **only when `stats.rating.count > 0`**, "{hours} · {lessons} lessons · {level}" (`formatCourseHours`), a **plan choice per course** (Pay in full ₦X / 3 parts: ₦deposit today, ₦priceParts in all) via `setPlan`, and **Remove** (`remove`, `aria-label` with the course title). Price on the right (the line's `dueToday`). Lines with `blocked` set show that message instead of a price. Right column "Order details": courses count, "Total for these courses" (only when it differs), **"Pay today"** (`dueToday`), and **Proceed to checkout** → `/checkout`. Empty cart: a friendly empty state with "Browse courses". **No coupon box, no discount or tax lines, no "Save for later"** (we don't have those).
2. **`src/app/order-complete/page.tsx` — "Order complete"** (replace the placeholder). Big green circle with a white tick, "Order complete", "You'll receive a confirmation email soon." Read the order with `readCompletedOrder()` (sessionStorage; see the placeholder for a hydration-safe way): list its courses with plan and amount paid, the total paid today and the reference. Then **what happens next**: if `awaitingApproval`, "Admissions will confirm your registration (usually within 24 hours); you'll get an email when your courses unlock." For `method: "bank"`, say admissions will first match the transfer. Buttons: **Go to your dashboard** and **Browse more courses**. With no saved order (opened directly), show the general confirmation and the dashboard link only.
3. **Navbar cart icon**: a cart icon button linking to `/cart` with a count badge from `useCart().count` (hidden at 0), `aria-label` "Cart, N courses". Desktop and mobile menus. Don't change anything else in the navbar.
4. **"Add to cart" buttons**: on the course page price card (`src/app/courses/[slug]/page.tsx`, visitor state only), make **Enroll now** call `cart.add(course.id, "full")` then go to `/checkout`, make **Pay in 3 parts** do the same with `"installment"`, and add an outlined **Add to cart** button (becomes "In cart · View cart" linking to `/cart` once added). Also a small "Add to cart" action on `CatalogueCourseCard`. Keep the existing `data-tour="checkout-link"` on the main button and the `/subscriptions?...` hrefs as the links' fallback.

Our palette and fonts (purple `#AE54C6`, navy `#303654`, `font-display` headings). Check `/cart`, `/checkout` and `/order-complete` at 375px and 1366px (no sideways scroll), make sure `npm run build` and lint pass, commit, and push.

### Cart and checkout tests brief (Copilot)

Write **`e2e/cart-checkout.spec.ts`** on `claude/cart-checkout` (branch `copilot/cart-e2e` off it); start after Antigravity's cart UI is merged into `claude/cart-checkout` (Claude will say), or test the flows below against whatever is there. Skip first-visit tours as other specs do. Cover:
- `/subscriptions?course=e2e-test-course&plan=installment&utm_source=qr_flyer` lands on `/checkout` with that course on the 3-part plan and `bems_attribution_source` = `qr_flyer`; `/subscriptions` with no course goes to `/courses`.
- The cart: add two seeded courses, change one to 3 parts and see "Pay today" change, remove one, the navbar badge count, and that it survives a reload.
- A visitor at checkout sees "Sign in to pay" and the cart is still there after signing in.
- **A signed-in student pays two courses by bank transfer** (seed bank details in `backend/prisma/e2e-seed.ts`: the site setting that `GET /api/settings/bank-transfer` reads): choose a class type, Bank transfer, a reference, agree to terms, place order → `/order-complete` lists both courses; the cart is empty; both registrations exist as pending in the database (or show "awaiting confirmation" on the course pages).
- Placing an order without choosing a class type or agreeing to terms shows the error and stays on checkout.
- Card checkout opens Paystack: stub `window.PaystackPop` and check the request to `/api/payments/order/init` carries both courses and plans (don't try to complete a real Paystack payment).
- At 375px `/cart`, `/checkout` and `/order-complete` have no horizontal overflow.

Don't change app code; if something looks wrong, note it in TASKS.md for Claude. Run the specs as CI does, commit, and push.

### Course page sections brief (Antigravity)

Claude has rebuilt the course page (`src/app/courses/[slug]/page.tsx`) in the style of the owner's reference (a Udemy-like course page). It's on `claude/course-page`. **Your part is the two sections at the foot of the page**, below the reviews, each a full-width band. Branch `antigravity/course-page-sections` off `claude/course-page`. Only edit the two files; the page already renders them.

1. **`src/components/course/CourseTestimonials.tsx` — "What our learners say"** (props `{ courseId }`). Light band (`#F4F2F8`), heading left, prev/next arrow buttons right, a row of white quote cards that scrolls sideways (big purple quote mark, the quote, then photo/initials, name and headline · company). Data: `GET /api/graduates` → `{ outcomes: [{ id, name, courseId, courseSlug, courseTitle, headline, company, quote, photoUrl, featured }] }` via `apiFetch`. **Only these published stories, nothing invented, no placeholder quotes.** This course's stories first, then the rest; skip ones without a `quote`. **Render nothing at all when there are none** (there are none live yet, so check the empty case). Arrows are real `<button>`s with `aria-label`s, disabled at the ends; the row also scrolls by swipe/trackpad; `motion-reduce` respected.
2. **`src/components/course/MoreCoursesSection.tsx` — "More courses like this"** (props `{ course }`). White band, heading, a row of small cards (4 across on desktop, 2 on tablet, 1 on phones or a sideways scroller): cover from `getCourseCover(slug)` (`next/image`), title, "By {tutor}", stars and count **only when `stats.rating.count > 0`**, "{hours} · {lessons} lessons · {level}", price `₦{priceFull}`. Data: `useLMS().courses` minus this one. The card's link name must include the course title. Render nothing if there are no other courses.

Our palette and fonts (purple `#AE54C6`, navy `#303654`, `font-display` headings), same container as the page (`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8`). Check `/courses/web-dev` at 375px and 1366px (no sideways page scroll), make sure `npm run build` and lint pass, commit, and push.

### Course page tests brief (Copilot)

Write **`e2e/course-page.spec.ts`** for the new course page on `claude/course-page` (branch `copilot/course-page-e2e` off it). Use the seeded `e2e-test-course` (see `backend/prisma/e2e-seed.ts`) and skip the first-visit tour (`bems_tour_seen_course-detail` in localStorage, as other specs do). Cover:
- The header: breadcrumb (Home and Courses links), the course title as the only `h1`, "Created by" linking to `#instructor`.
- The tabs (`navigation` "Course sections"): each of Description, Instructor, Syllabus, Reviews jumps to its section (URL hash and the section heading in view) and gets `aria-current`.
- The price card (`complementary` "Enrolment") for a visitor: "Enroll now" → `/subscriptions?course=<id>`, "Pay in 3 parts" → `...&plan=installment`, the free-preview play link opens the preview lesson; four "Share on …" links with the right hosts and the copy-link button.
- Syllabus: the first module starts expanded; toggling another with the keyboard works; "Watch preview: …" opens the lesson and locked lessons show "Unlock: …".
- Reviews: with no reviews the "No reviews yet" state shows and no star rating appears in the header. If you seed reviews for a second course, check the breakdown percentages and that only 3 show until "View more reviews".
- A signed-in enrolled student (E2E student) sees "Continue learning" instead of the price.
- At 375px: no horizontal overflow and the bottom "Enroll now" bar is visible.

Don't change app code; if something looks wrong, note it in TASKS.md for Claude. Run the specs the same way CI does, commit, and push.

### Course cover images brief (Antigravity)

Claude is rebuilding **/courses** in the style of the owner's reference (the LMS theme's "All Courses" page: big photo cards in a list or grid with a filter sidebar). It's on `claude/courses-redesign`. **Your part is one new cover image per course** for those cards. Branch `antigravity/course-covers` off `claude/courses-redesign`.

- Four files in **`public/images/courses/`**: `web-dev.webp`, `ai-automation.webp`, `product-design.webp`, `cybersecurity.webp`. **1200×750 (16:10)**, WebP, **under 120 KB each**.
- Each should say its course at a glance: web development (a learner building a web page, code on screen but no readable text), AI & automation (a learner setting up an automation or chatting with an AI tool), product design (wireframes or a design tool, sticky notes), cybersecurity (a learner at a terminal with a padlock or network diagram feel).
- **Different from every image we already have** (the hero slides, the home gallery in `public/images/gallery/`, the track photos `public/images/track-*.webp`, the numbers band and the pricing lounge). Not another person-at-a-laptop-on-a-desk from the same angle; vary the setting and framing across the four so the grid doesn't look repetitive.
- The site's look: warm natural light, modern Nigerian settings, touches of our purple `#AE54C6` and navy `#303654`. A badge sits at the top-left corner, so keep that corner calm.
- **Same rules as before**: no readable text, logos, brand names or made-up numbers; nothing copied from the theme's photos; people only illustrative, never captioned as BEMS students.
- Register them in **`src/lib/course-covers.ts`**: add an entry per slug to `COURSE_COVERS` with `src` (`/images/courses/<slug>.webp`) and a short, accurate `alt`. Credit each in `public/images/CREDITS.md` ("AI-generated with <tool>, <date>, illustrative").

Don't change the page code otherwise. Check /courses at 375px and 1366px in both grid and list views, make sure `npm run build` passes, commit, and push.

### Pricing background photo brief (Antigravity)

Claude has rebuilt the home page's **"Course pricing"** section in the style of the owner's reference (the LMS theme's pricing table: joined columns over a darkened photo, a big round price per course, one highlighted raised column). It's on `claude/pricing-redesign`. **Your part is only the background photo** behind it.

- Save it as **`public/images/pricing/pricing-bg.webp`**, about **1920×1100**, WebP, **under 160 KB**. The section already points at that path; until the file exists it shows plain navy.
- **Different from every image we already have** (the hero, the course gallery, the numbers band and the device screenshots): not another laptop-on-a-desk shot. Ideas: a close, shallow-focus view of hands writing in a notebook beside a phone showing a payment confirmation (no readable text); a warm co-working space seen from a low angle with soft bokeh lights; or a bright window-side reading nook with a tablet and coffee.
- The same look as the rest of the site: warm natural light, a modern Nigerian setting, touches of our purple `#AE54C6` and navy `#303654`. It sits under a dark navy overlay at about 80%, so keep it calm and uncluttered, with no strong detail behind the centre where the columns are.
- **Same rules as before**: no readable text, logos or brand names; no made-up numbers; nothing copied from the theme's photos; people only illustrative, never captioned as BEMS students. Credit it in `public/images/CREDITS.md` ("AI-generated with <tool>, <date>, illustrative").

Don't change the section's code. Check the home page at 375px and 1366px to see that the photo crops well behind the columns, make sure `npm run build` passes, commit, and push.

### Numbers, devices and services brief (Antigravity)

The owner wants the home page's numbers block (the two cards "4 Self-paced courses" and "24 Video lessons in catalogue", `src/components/home/HomeStatsSection.tsx`) replaced by one bigger section in the style of the LMS theme. The owner's reference came as three screenshots of one section, so build it as **three parts, in this order, in one component**, with **our colour palette, fonts and words**:

**Part 1: numbers band over a photo**
- A full-width band (about 300–360px tall) with a **background photo you generate** under a dark navy overlay (`#303654` at about 75–80%, so white text has at least 4.5:1 contrast), **fixed parallax off** (it's heavy on phones).
- **Four big white numbers** (our display font), each with a short purple underline bar (`#AE54C6`) and a label under it. All of them come from the catalogue (`useLMS().courses` and each course's `stats`), never typed in:
  1. Courses: the number of published courses ("Self-paced courses").
  2. Video lessons: the sum of `stats.lessons` ("Video lessons").
  3. Hours of lessons: the sum of `stats.totalMinutes` ÷ 60, rounded ("Hours of lessons").
  4. Free preview lessons: the sum of `stats.previewLessons` ("Free preview lessons").
- If confirmed learners (the sum of `stats.students`) reach **50 or more**, show "Learners enrolled" in place of "Free preview lessons". Below 50, leave it out (no inflated numbers).
- Optional count-up animation when the band scrolls into view, **only without reduced motion**. The final numbers must be in the page from the start, for screen readers.
- 4 across on desktop, 2×2 on tablets and phones.

**Part 2: the site on every device**
- A light section (`#FAF8FF`) showing **our real site** in three device frames drawn in CSS (a desktop monitor, a tablet and a phone, overlapping like the reference). Use the real screenshots Claude took of the live site: `public/images/devices/desktop.webp` (home), `tablet.webp` (catalogue), `phone.webp` (a course page). **Don't generate fake screens.** Don't draw any brand's logo on the devices (no Apple logo).
- A **round purple badge** (`#AE54C6`, about 220px desktop, 150px phone) overlapping the top right of the desktop frame, like the theme's green circle: an icon, "LEARN TECH", a thin divider with "from", and "BEMS Institute". The whole badge is a link to `/courses` with the accessible name "Browse courses".
- One short line under the devices: "Learn on your laptop, tablet or phone: your progress follows you."
- On phones, show the desktop and phone frames only (keep it simple and fast). The screenshots are below the fold, so lazy-load them.

**Part 3: "What you get with BEMS" (services grid)**
- A centred heading with our purple underline bar, then **6 items in 3 columns** (2 on tablets, 1 on phones). Each has a small icon in our palette to the left of a title, then 2–3 lines of text. No cards, the same airy style as the reference. These are **different from the four in "Why learn with BEMS"**, so nothing repeats:
  1. **Free preview lessons**: Watch real lessons from any course before you pay, no sign-in needed.
  2. **Quizzes with instant review**: See the right answers and explanations as soon as you submit.
  3. **Pay in full or in 3 parts**: Start with a deposit and pay the rest 30 and 60 days later, with a receipt for every payment.
  4. **24/7 AI study buddy**: Ask questions about your lessons any time, day or night. (Link the title to `/ai`.)
  5. **Points, badges and a leaderboard**: Earn XP and badges as you learn and see how you rank each month. (Link to `/leaderboard`.)
  6. **A community of learners**: Join live sessions and the BEMS student community to learn alongside others. (Link to `/live`.)

**Background photos to generate** (new ones, not reusing the hero or gallery images):
- 1–2 images for the numbers band, saved as `public/images/stats/stats-bg-1.webp` (and `-2.webp` if you make a second for variety). About 1920×700 (wide), WebP, **under 150 KB**.
- The same look as the rest of the site: a warm, bright, modern Nigerian learning setting, touches of our purple and navy. It sits under a dark overlay, so a calm, uncluttered scene works best (a study table with a laptop and notebook, a quiet lab corner at golden hour).
- **Same rules as before**: no readable text, logos or brand names; no made-up data; nothing copied from the theme; people only illustrative, never captioned as BEMS students. Credit each image in `public/images/CREDITS.md`.

Remove the old two-card block. Check at 375px, 768px and 1366px, with reduced motion on, and make sure `npm run build` passes.

### Course gallery brief (Antigravity)

The owner wants the home page's **"Inside our courses"** section to become a photo gallery like the LMS theme's "Our gallery": 8 photos edge to edge in a grid, and on hover each photo turns into a coloured card that links to its course. **Gallery only: remove the 4 course cards** that sit under the photos now (prices stay in "Course pricing" further down, and on `/courses`). No backend change is needed.

**1. Generate 8 images** (two per course), saved as `public/images/gallery/<course-slug>-1.webp` and `-2.webp` for `web-dev`, `ai-automation`, `product-design` and `cybersecurity`:
- 1200×900 (4:3), WebP, **under 120 KB each**. The same mood as the hero images (bright, warm, natural light, a modern Nigerian setting, touches of our purple `#AE54C6` and navy `#303654`) so the page looks like one set.
- Make each course obvious at a glance:
  - **Web Development**: a laptop with a website layout in a code editor; a responsive site on a laptop, tablet and phone.
  - **AI & Automation**: an automation flow diagram on screen; someone working beside a chatbot-style interface.
  - **Product Design (UI/UX)**: wireframes and sticky notes on a desk; app screens with colour swatches in a design tool.
  - **Cybersecurity**: a lock or shield motif on a security dashboard; a person checking network logs on two monitors.
- **Same rules as the hero images**: no readable text, logos or brand names; no made-up numbers that look like real data; nothing copied or imitated from the theme's photos. People are illustrative only: never caption or describe them as BEMS students, tutors or graduates. Add each one to `public/images/CREDITS.md` ("AI-generated with <tool>, <date>, illustrative").

**2. The gallery** (replaces what `src/components/home/HomeGalleryCoursesSection.tsx` shows):
- A centred heading (keep "Inside our courses") with our short purple underline bar, the same style as "Why learn with BEMS", plus a "Browse all courses →" link.
- **8 tiles, edge to edge with no gaps**, 4 columns × 2 rows on desktop, 2 columns on tablets and phones. Order: one photo of each course in row 1, the second photo of each course in row 2. Use the catalogue (`useLMS().courses`) to link each pair to its course by slug, and leave out tiles whose course isn't published.
- **Hover / keyboard focus**: an overlay in **our purple** (`#AE54C6` at about 90% opacity; the theme's green is not ours), with a thin white inner border inset from the edges, the **course title** in white uppercase, a short line under it (the course's level and "Self-paced", or its badge such as "Most popular"), and one round white-outlined arrow icon. A smooth fade (about 200ms), off when reduced motion is on.
- **Each tile is one link** (`<a href="/courses/<slug>">`, the whole tile clickable) with an accessible name like "Web Development course". No separate zoom or "link" buttons inside it (links inside links don't work). The overlay must also appear on keyboard focus (`:focus-visible`), not only on hover.
- **Phones and tablets** (no hover): tap goes straight to the course page. Show a slim purple label with the course title along the bottom of each tile all the time, so people know what they're tapping.
- Images lazy-load (they're below the fold), with `alt` text describing each scene. No layout jump: tiles keep a 4:3 shape.

Check at 375px, 768px and 1366px, keyboard only (Tab shows each overlay, Enter opens the course), and with reduced motion on. `npm run build` must pass.

### Points & badges API (Claude Code → Antigravity)

Points (XP) and badges come only from real activity. The one formula (`lib/leaderboard.ts`): **15 per lesson finished, the best score on each quiz (0–100, retakes don't add up), 100 per certificate, 25 per badge**. A new level every 250 points (all-time), with titles from "Lab Apprentice" to "Lab Master". The leaderboard now uses the real earned badges (the old separate set is gone).

- `GET /api/lms/points/me` (signed in) → `{ points, badges }`. For staff accounts `points` is null and `badges` empty (show nothing).
  - `points`: `{ totalXp, monthXp, level, levelTitle, xpIntoLevel, xpForNextLevel, streakDays, hiddenFromLeaderboard, rank: { allTime: { rank, of } | null, thisMonth: { rank, of } | null }, rules: [{ key, label, points | null }], pointsPerLevel }`. `rank` is null when hidden or before any points.
  - `badges`: every badge `{ id, title, description, icon, earned, earnedAt, isNew, progress: { current, target, percent } }`. `isNew` = earned but not yet celebrated; call the existing `POST /api/lms/my-space/badges/seen` after showing them (as the dashboard already does).
- `GET /api/lms/leaderboard?period=all|month` (signed in) → `{ leaderboard: [...], period, totalRanked }`. Top 50, plus your own row if you're further down. Each row: `{ rank, userId, name, track, xpPoints (for the period), totalXp, level, levelTitle, streakDays, badges (ids), badgeDetails: [{ id, title, icon }], badgesCount, isMe }`. Other students' names are shortened to "First L.", yours is shown in full. Ties share a rank. Students who opted out, and anyone with no points in the period, aren't listed.
- `PATCH /api/lms/leaderboard/visibility` `{ hidden: boolean }` (students) → `{ hiddenFromLeaderboard }`.

### Points & badges UI brief (Antigravity)

1. **Navbar** (signed-in students): a small chip "⚡ 340 XP · Lv 2" linking to the dashboard points card. Hidden for staff.
2. **Dashboard "Your progress" card**: level and title, a progress bar to the next level ("75 / 250 XP to Level 3"), this month's points, rank ("#4 of 23 this month", or "You're hidden from the leaderboard · Show me"), and the streak. Then **badges**: earned ones in colour with the date, locked ones greyed with their description and a progress bar ("2 / 7 days"), with the 2–3 closest to done first under "Next up". A "How points work" popover lists `rules`.
3. **Badge celebration**: when `isNew` badges exist, a small dismissible toast or modal ("Badge earned: Week Warrior") with the badge icon, then mark them seen. No confetti that ignores reduced motion.
4. **Leaderboard page** (`/leaderboard`): "This month" / "All time" tabs, a top-3 podium, then the list (rank, name, track, level, points, badge icons with titles as tooltips), and your own row highlighted (pinned at the bottom if you're outside the top 50). A visible "Hide me from the leaderboard" switch (PATCH visibility). Empty state: "No points yet this month. Finish a lesson to get on the board." **Remove the line about the top 10 going into an employer matchmaking portfolio** (the owner hasn't confirmed that program; see Codex's content sweep).
5. Points shown after a lesson or quiz: on the quiz results and the lesson-complete screen, "+15 XP" (lesson) or the quiz score as points, using the rules above. Keep it small.

### "Why learn with BEMS" redesign brief (Antigravity)

Replace the current "Why learn with BEMS" cards on the home page with the layout of the owner's reference (the LMS theme's "Some great features" row), **keeping our colour palette and fonts**:
- Centered section heading in our display font (keep "Why learn with BEMS", optionally uppercase), a short **accent underline bar** under it (our purple `#AE54C6`), and one centered intro line underneath (e.g. "Everything you need to go from beginner to job-ready, at your own pace.").
- **Four columns, no cards or borders**: a large **solid circle** (about 120px desktop, 96px phone) with a **white** icon in the middle, then the title, then 2 lines of centered text. One palette colour per circle: purple `#AE54C6`, navy `#303654`, our yellow `#F7C32E` (use a navy icon on yellow for contrast), and a fourth from our palette (a darker purple such as `#933EB0`, or the emerald we use for success).
- Keep our four features and their text: Self-paced video lessons · Tutor feedback on real projects · Optional live sessions · QR-verified certificate.
- A soft, light section background from our palette (e.g. `#FAF8FF` or `#FEF6E0`), generous spacing. 2×2 grid on tablets, one column on phones. Icons are decorative (`aria-hidden`); the titles are `h3`s.

### Hero carousel API (Claude Code → Antigravity)

The home page hero becomes a full-width photo carousel. Admins manage the slides.

- **Public**: `GET /api/settings/hero-slides` → `{ slides: [{ id, title, subtitle, imageUrl, imageAlt, ctaLabel, ctaHref, order, active }] }`. Only active slides, in order, at most 6. Four starting slides come with the database update, pointing at `/images/hero/hero-1.webp` … `hero-4.webp`: you create those files (brief below). If the request fails or returns none, show the same four built into the page.
- **Admin** (`settings.manage`, Admin; every change audited):
  - `GET /api/admin/hero-slides` → `{ slides (all, including switched off), maxActive: 6 }`.
  - `POST /api/admin/hero-slides` `{ title (≤80), subtitle? (≤200), imageUrl, imageAlt (≤150, required), ctaLabel? (≤40), ctaHref?, active? }` → `{ slide }`.
  - `PATCH /api/admin/hero-slides/:id` with any of those → `{ slide }`.
  - `DELETE /api/admin/hero-slides/:id`.
  - `PUT /api/admin/hero-slides/order` `{ slideIds }` (every id once).
  - `imageUrl` and `ctaHref` must be a path on this site (`/images/hero/x.webp`, `/courses`, `/#pricing`) or a full `https://` link. 400 `{ error }` otherwise, and when a 7th slide would be switched on ("At most 6 slides can be shown…"). Show the message.

### Hero carousel + images brief (Antigravity)

The owner wants the home hero to look like the theme's full-width photo slider (big photo across the whole width, a text panel on top, arrows left and right). Rebuild it in **our** colours, fonts and words, and replace the current hero.

**1. Generate the 4 images** (with your image tool), saved as `public/images/hero/hero-1.webp` … `hero-4.webp`:
- 1920×1080, WebP, **under 250 KB each** (many visitors are on slow mobile data). Also check how each crops on a 375px phone (keep the subject where `object-position` can hold it).
- The mood: excitement about learning, and clearly an online learning platform. Bright, warm, natural light, a modern Nigerian setting, with touches of our purple (#AE54C6) and navy (#303654). Ideas, one per slide to match the starting slide text:
  1. A laptop on a bright desk playing a course video with a progress bar; notebook, coffee.
  2. A learner taking notes beside a laptop showing a lesson (seen from behind or the side).
  3. A workspace with code on one screen and a design tool on another.
  4. A study table with a notebook, a phone showing a payment-plan screen, and a laptop.
- **Rules**: no readable text, logos or brand names in the images (AI-made text looks broken, and no other companies' logos). No made-up numbers or dashboards that look like real BEMS data. Don't copy or imitate the theme's photos. If people appear, they're illustrative only: never caption or describe them as BEMS students, tutors or graduates. Add each file to `public/images/CREDITS.md` as "AI-generated with <tool>, <date>, illustrative".
- Leave room on one side of each image for the text panel, or plan for a dark gradient behind the text.

**2. The carousel** (replaces the hero in `src/components/Hero.tsx`):
- Full-width slides from `GET /api/settings/hero-slides` (fallback: the 4 built in). Each slide has a text panel: the title as the slide heading (the first slide's title is the page's `h1`, the others `h2`), the subtitle, and the button (`ctaLabel` → `ctaHref`). Text contrast at least 4.5:1 over the photo: use a semi-transparent panel or a gradient.
- Round arrow buttons left and right (with `aria-label` "Previous slide" / "Next slide"), dots ("Go to slide 2 of 4", current one marked), swipe on phones, and left/right arrow keys when focused.
- **Moving on its own**: every 7 seconds only if the visitor hasn't asked for reduced motion; it pauses on hover, on keyboard focus and when the tab is hidden; and it has a visible **Pause / Play** button (an accessibility rule for anything that moves by itself). Use `aria-roledescription="carousel"` on the region, and give each slide `role="group"`, `aria-roledescription="slide"` and the label "1 of 4". Don't announce every slide change.
- Only the first image loads straight away (Next `Image` with `priority`); the rest lazy-load. No layout jump while images load (fixed height: about 560px desktop, about 460px phone).
- Keep the course search and the track buttons directly under the carousel, so search stays one step away.

**3. Admin "Home page slides"** (Admin Settings): a list with image thumbnail, title and an on/off switch, plus Edit (all fields, a live preview of the image from `imageUrl`), move up/down, Delete (confirm) and Add. Next to the image field, say: images go in `public/images/hero/` (ask the developer), or paste an `https://` image link.

Check at 375px and 1366px, keyboard only, and with reduced motion on (no auto-advance). `npm run build` must pass.

### Live sessions API (Claude Code → Antigravity)

Live sessions are optional extras alongside the self-paced lessons. Every session has a course, title, start time, `durationMinutes` (15–480), `location` (`ONLINE` | `UMUAHIA_LAB` | `HYBRID`), `visibility` (`PUBLIC` | `STUDENTS`), an optional `description`, the join link (`meetingUrl`) and, afterwards, a recording link. Sessions scheduled before this change are `STUDENTS`-only; new ones default to `PUBLIC`.

**Who sees what**: `PUBLIC` sessions are listed for everyone (title, time, course, tutor, place, description). `STUDENTS` sessions are listed only for the course's confirmed students and teaching staff. The join link and recordings only ever go to those two groups. Office staff (finance, admissions, management) see what a visitor sees.

**Schedule**: `GET /api/live-sessions?range=upcoming|past&courseId=` (signed in or not) → `{ sessions: [...], signedIn }`. `upcoming` (default) = not yet ended, next 90 days, soonest first; `past` = ended in the last 90 days, newest first. Each session:
`{ id, course: { id, title, slug, tutor }, title, description, type: "CLASS" | "ORIENTATION", scheduledAt, endsAt, durationMinutes, location, visibility, status, cancelReason, hasAccess, joinUrl, recordingUrl, hasRecording }`.
- `status`: `UPCOMING`, `STARTING_SOON` (within 15 minutes), `LIVE_NOW`, `PAST`, `CANCELLED`. Cancelled sessions stay listed, labelled "Cancelled" with the reason, and have no join link.
- `hasAccess`: you're a confirmed student of this course (or teaching staff). Then `joinUrl` is the link (null once past or cancelled) and `recordingUrl` the recording. Show **Join** when `status` is `STARTING_SOON` or `LIVE_NOW`, and before that "Join link opens 15 minutes before". When `hasAccess` is false: "Enrol to join" linking to the course page (signed out: also "Sign in" if they're already a student).
- Past sessions with `hasRecording` but no `recordingUrl`: "Recording available to enrolled students".

**One session**: `GET /api/live-sessions/:id` → `{ session }` (same shape; 404 if you can't see it). **Add to calendar**: `GET /api/live-sessions/:id/calendar.ics` downloads a calendar file (it links to `/live/:id`, never the join link).

**Tutors** (teaching staff, as before):
- `POST /api/attendance/sessions` `{ courseId, title, scheduledAt, meetingUrl?, description?, durationMinutes?, location?, visibility?, type? ("CLASS" | "WELCOME" = orientation) }` → `{ session }`. Links must be full `https://` links. 400 `{ error }` on bad input (show it), 404 for an unknown course.
- `PATCH /api/attendance/sessions/:id` with any of `{ title, scheduledAt, meetingUrl, recordingUrl, description, durationMinutes, location, visibility }`. Changing the time notifies the course's students (in-app + push).
- `POST /api/attendance/sessions/:id/cancel` `{ reason? }` (up to 300 characters) → `{ session }`. It notifies the students; 409 if it's already cancelled.
- `GET /api/attendance/sessions?courseId=` rows now include `description, durationMinutes, location, visibility, cancelledAt, cancelReason`.

Reminders an hour before skip cancelled sessions, are sent again if a session moves, and now link to `/live/:id`. The dashboard's "next live class" skips cancelled sessions.

### Live sessions UI brief (Antigravity)

1. **`/live` (the schedule)**: "Upcoming" and "Past" tabs, a course filter, and sessions grouped by day ("Today", "Tomorrow", then "Mon 8 Dec"), times in Lagos time. Each card shows date and time, length, course, title, tutor, place (Online / BEMS lab, Umuahia / Both), an "Orientation" tag for that type, the status (Live now · Starting soon · Cancelled + reason), and the action from the API section (Join · opens 15 min before · Enrol to join · Watch recording). Plus "Add to calendar" and a link to the session page. Empty state: "No live sessions scheduled yet. Lessons are self-paced, so you can start any time." **Remove the demo "raise hand" and Q&A chat stream** from the current page: it isn't connected to anything and looks like fake activity.
2. **`/live/[id]`**: the full session (description included), with the same actions, "Add to calendar", and a link to the course. It should make sense when shared (signed out).
3. **Tutor scheduling** (`/instructor/attendance`): add length, place, public or students-only, and description to the create form. Each session row gets Edit (the same fields plus the recording link) and Cancel (confirm, optional reason), and cancelled sessions show as such. Show the API's error messages.
4. **Course page**: an "Upcoming live sessions" block (next 3 for that course, from `?courseId=`), hidden when there are none.
5. **Home page**: a small "Upcoming live sessions" strip (next 3 public sessions) linking to `/live`, hidden when there are none.
6. Rename "Live Classes" to "Live sessions" in the navigation and footer. Check at 375px and 1366px, then `npm run build`.

### Quiz upgrades API (Claude Code → Antigravity)

**Question types** (`question.type`): `SINGLE` (one answer, radio buttons), `MULTIPLE` ("select all that apply", checkboxes; all correct options and nothing else to score), `TRUE_FALSE` (two buttons, True then False), `SHORT_TEXT` (a text box; matched ignoring case, extra spaces and a final full stop). Each question has `points` (1–10, all or nothing) and may have an `imageUrl` (show it above the options, with the prompt as alt text). Score = points earned ÷ points possible, as a whole percentage; pass at or above `passingScore`.

**Quiz rules** (on every quiz): `passingScore`, `timeLimitMinutes` (null = untimed), `maxAttempts` (null = unlimited), `retakeCooldownMinutes` (0 = none), `shuffleQuestions`, `shuffleOptions`. Teaching staff are never limited.

**Answer keys**: `GET /api/lms/catalog` no longer sends `correctOption` (it's -1), `explanation` ("") or the accepted answers to students, only to teaching staff. Students get the right answers and explanations in the review after submitting. Don't grade in the browser.

**Taking a quiz** (signed-in confirmed student or teaching staff; others get 403):
1. `GET /api/quizzes/:id/status` → `{ quiz: { id, title, description, questionCount, pointsPossible, passingScore, timeLimitMinutes, maxAttempts, retakeCooldownMinutes, … }, attempts: [{ id, score, passed, late, timeTakenSeconds, attemptedAt }] (newest first), bestScore, passed, attemptsUsed, attemptsLeft (null = unlimited), nextAllowedAt, canStart, blockedReason, inProgress: { sessionId, startedAt, deadline } | null }`. The intro screen: questions, points, pass mark, time limit, attempts left, best score, past attempts (each with "Review"), and a Start button (or "Resume" when `inProgress`). When `canStart` is false, show `blockedReason`, plus a countdown to `nextAllowedAt` if set.
2. `POST /api/quizzes/:id/start` → `{ sessionId, startedAt, deadline (null if untimed), serverTime, quiz: { … rules }, questions: [{ id, type, prompt, imageUrl, points, options: [{ index, text }] }] }`. Options come in display order (maybe shuffled); **send back `index`, not the position**. Calling it again while a paper is open returns the same paper (a reload resumes it), so keep the student's answers in `sessionStorage` under the `sessionId`. 409 `{ error, attemptsLeft, nextAllowedAt }` when they can't start (no attempts left, or still in the wait).
3. **Timer**: count down to `deadline`, correcting for clock differences with `serverTime` (offset = serverTime − the browser's time when the response arrived). Warn at 1 minute. Submit automatically at 0. Answers that arrive more than 60 seconds after the deadline score 0 (`late: true`), and a timed paper abandoned past its deadline counts as a 0 attempt.
4. `POST /api/quizzes/sessions/:sessionId/submit` `{ answers: { [questionId]: index | index[] | "text" } }` → `{ result: { attemptId, score, passed, passingScore, pointsEarned, pointsPossible, timeTakenSeconds, late, attemptedAt, review: [{ questionId, type, prompt, imageUrl, options, yourAnswer, correctAnswer, correct, points, pointsEarned, explanation }] }, attemptsLeft, nextAllowedAt, message? }`. `correctAnswer` is option indexes for choice questions and the accepted answers for SHORT_TEXT. 409 if it was already submitted (a double click).
5. `GET /api/quizzes/attempts/:attemptId` → `{ result }` for a past attempt's review (own attempts; staff can see any).

`POST /api/lms/quiz-attempts` (the old one-step submit) still works for untimed quizzes, follows the attempt limits, and now returns `review` too; timed quizzes get 400. Move the quiz page to the flow above.

**Admin quiz editor** (`courses.manage`, Admin; every change audited):
- `GET /api/admin/quizzes/:id` → `{ quiz: { id, courseId, courseTitle, title, description, rules…, questions: [{ id, type, prompt, options, correctOption, correctOptions, acceptedAnswers, points, explanation, imageUrl, order }] } }`.
- `PATCH /api/admin/quizzes/:id` with any of `{ title, description, passingScore (1–100), timeLimitMinutes (1–300 or null), maxAttempts (1–20 or null), retakeCooldownMinutes (0–10080), shuffleQuestions, shuffleOptions }` → `{ quiz }`.
- `POST /api/admin/quizzes/:id/questions` and `PATCH /api/admin/questions/:id` (send the whole question): `{ type, prompt, options, correctOption | correctOptions, acceptedAnswers, points, explanation, imageUrl }` → `{ question }`. Rules: SINGLE 2–6 options and exactly one correct; MULTIPLE 2–8 options and at least one correct; TRUE_FALSE needs only `correctOption` (0 = True, 1 = False); SHORT_TEXT 1–10 accepted answers; options must all be different; `imageUrl` must be https. 400 `{ error }` otherwise: show it next to the form.
- `DELETE /api/admin/questions/:id` (400 if it's the quiz's last question). `PUT /api/admin/quizzes/:id/order` `{ questionIds }` (every id once) sets the order used when questions aren't shuffled.

### Quiz upgrades UI brief (Antigravity)

1. **Quiz page** (`/learn/[slug]/quiz/[quizId]`), three screens:
   - **Intro** from `status`, as in step 1 above.
   - **Taking**: one question at a time with "Question 3 of 10", a progress bar, Previous/Next, and a question navigator (numbered dots: answered / not answered / current) that also works by keyboard. Inputs per type, a points label, the image when there is one, and the timer at the top (sticky on phones; announce it with `aria-live` only at the 5-minute and 1-minute warnings, not every second). "Submit" opens a confirm that says how many questions are unanswered.
   - **Results**: score, passed or not (icon + words, not colour alone), points, time taken, then the review: each question with your answer, the right answer, the explanation and points earned. Buttons: "Retake" (when allowed, else the reason or countdown) and "Back to course".
2. **Admin quiz editor**: from the course editor, a "Quizzes" section per course that opens the quiz. A rules form (pass mark, time limit with a "no limit" option, attempts with "unlimited", wait between retakes, shuffle switches) and the question list, each with edit, delete, and move up/down. The question form changes with the type: options with radio buttons (SINGLE), options with checkboxes (MULTIPLE), True/False choice, or accepted answers (SHORT_TEXT); plus points, explanation and an optional image link.
3. Check at 375px and 1366px, keyboard only, and with a timed quiz. `npm run build` must pass.

### New home page style brief (Antigravity)

The owner picked **https://dtlmselementor.wpenginepowered.com/home-landing-page/** as the style for the home page. Open it in your browser (it blocks automated screenshots, so Claude couldn't capture it). Rebuild **our** home page in that style: its section order, spacing, card shapes and visual rhythm, but with **our colour palette, fonts, logo, photos and words**. Don't copy its code, images, icons or text (it's a paid theme), and don't recreate it pixel for pixel.

Its sections and what each becomes for BEMS:
- **Big hero slider** → one hero (no auto-rotating slides; a static image, or slides only if the visitor moves them), with our heading, the course search and the "Browse courses" button.
- **"Some great features" (4 icon tiles)** → 4 tiles: Self-paced video lessons · Tutor feedback on real projects · Optional live sessions (Umuahia or online) · QR-verified certificate.
- **"Our expert teachers" grid** → our tutors, only real ones (from the course data or Admin "Course tutors"), photo or initials, the course they teach. No invented people.
- **Gallery + services grid** → our licensed photos (from `public/images/CREDITS.md`, never captioned as BEMS students), next to the courses as tiles.
- **Stats counters** → real numbers only: courses, lessons and confirmed students from the catalogue `stats`. If a number is small, leave it out rather than inflate it.
- **"Our process" 4 steps** → keep our "How BEMS works".
- **Pricing table (4 monthly plans)** → a course price table: each course with its full price and "3 parts from ₦{deposit}". No monthly plans (BEMS doesn't sell them).
- **Contact form + details** → the existing "Register your interest" (lead) form and our contact details from Admin settings.

Keep what already works: real data only, no cohort wording, lazy-loaded images, reduced motion respected, no sideways scrolling at 375px.

### Phase 6 Self-paced + catalogue API (Claude Code → Antigravity)

Courses are self-paced like Udemy/Coursera: enrol any time, learn at your own pace. Admissions still approves each paid registration, and live sessions stay as optional extras. Old cohort records are kept for history but nothing new uses them.

**Catalogue**: `GET /api/lms/catalog` (public). Each course now also has:
- `level`: `"Beginner" | "Intermediate" | "Advanced"`.
- `stats`: `{ lessons, previewLessons, totalMinutes, students, rating: { average: number | null, count } }`. `students` counts confirmed students only. Show the rating only when `count > 0` (no made-up stars) and "New" otherwise. Show length in hours from `totalMinutes`.
- Lessons with `isFreePreview: true` have a real `videoUrl` for everyone, signed in or not: these are the "Free preview" lessons on the course page. Other lessons have `videoUrl: ""` unless the student is confirmed.
- Search and filters run in the browser over this list (5–10 courses): text search over title, tagline and tutor; filter by level and length; sort by most popular (`students`), highest rated, newest, price.

**Admin: edit a course**: `PATCH /api/admin/courses/:id` (`courses.manage`, Admin) with any of `{ title, tagline, badge, tutor, tutorRole, duration, schedule, delivery, finalProject, level, priceFull, priceParts, deposit }` → `{ course }`. 400 `{ error }` on bad input (show it): empty title or tutor, text too long, unknown level, a price that isn't a whole number of naira or is negative, a deposit above the pay-in-parts price. A price change applies to new registrations only. Audited (`course.updated`). `GET /api/admin/courses` rows now include `tagline`, `level`, `duration`, `finalProject`.

**Admin: free preview lessons**: `PATCH /api/admin/lessons/:id` `{ isFreePreview: boolean }` (`courses.manage`) → `{ lesson: { id, title, isFreePreview } }`. Audited (`lesson.preview_changed`). Show a toggle per lesson in the admin course editor.

**Dashboard targets**: `PATCH /api/admin/targets` `{ targetStudents?, targetRevenue?, estimatedAdViews? }` (`courses.manage`) → `{ targets }`. Replaces `PATCH /api/admin/cohort`, which still works for now. `GET /api/admin/analytics` reads them from settings; the current values were copied from the newest cohort. Label them "Targets" in the UI, not "Cohort".

**My Space**: in `GET /api/lms/my-space`, each course's `cohort` is always `null` now; use the new `pace: { enrolledAt, minutesLeft, weeklyHours, weeksLeft, finishBy }`. Show e.g. "40% done · about 6 weeks left at 3 hours a week (finish by 12 Jan)". When `weeksLeft` is null: if `weeklyHours` is null, "Set your weekly hours to see when you'll finish" (link to the welcome setup); if `minutesLeft` is 0, "All lessons done".

**Class goals**: `GET /api/lms/class-goals?courseId=` now returns confirmed students on the whole course (plus the caller), newest first, at most 50. Call it "Others learning this course", not "your cohort".

**Second chance**: `POST /api/admin/enrollments/:id/second-chance` needs no body now (no target cohort). It reopens the course with the balance waived. Remove the cohort picker.

**Cohort screens**: `GET/POST /api/admin/cohorts` still exist for history; hide "create cohort" in the admin UI. The roster's `cohort` and the tutor view's `cohortName` are legacy and mostly empty: drop those columns.

### Phase 6 Redesign + self-paced brief (Antigravity)

Follow "Design direction: Antigravity" above and Copilot's risks list. Keep our colour palette, fonts and components; don't copy any theme's code, images or text. In this order:

1. **Catalogue `/courses`**: prominent search, level and length chips, sort bar, result count, a "no results" state. Cards (one shared component, also used on the home page): 16:9 photo, level badge, "Self-paced", lessons and hours from `stats`, tutor, rating or "New", one clear Naira price (the full price, with "or 3 parts from ₦{deposit}" underneath). Enrolled students see a progress bar instead of the price.
2. **Course page `/courses/[slug]`**: what you'll learn, a collapsible lesson list with "Free preview" badges that open the preview lesson, the tutor, real reviews (or none), and an enrol box that stays visible (sticky on desktop, a bottom bar on phones) with the full vs 3-part price ("deposit today, then 2 parts 30 and 60 days later").
3. **Home page**: search bar plus track pills in the hero, featured courses, and a 4-step "How it works" (find a course · watch a free preview · enrol and pay in full or in 3 parts · learn at your own pace, with tutor feedback and live sessions). Hero numbers only from real data (the catalogue's course count, the sum of `stats.students`); remove "80 seats", "20+ tutors" and similar.
4. **Student dashboard**: replace the cohort countdown with the `pace` line; rename class goals to "Others learning this course".
5. **Admin**: a "Targets" card (PATCH /targets); a course editor (details, level, preview toggles); second chance with no cohort picker; hide cohort creation and cohort columns.
6. **Remove cohort wording everywhere**: the "OCTOBER 2026 COHORT" / "CURRENT COHORT" badges (`community`, `instructor`, `leaderboard`, `subscriptions`), "80 seats per cohort" (`EduportAuthSplitLayout`, `Hero`), "across the 3-month cohort" and "spread the rest across the cohort" (`subscriptions`), "assigning your cohort seat" / "cohort placement" (`dashboard`, `courses/[slug]`), "enrolled in the … cohort" (`learn/[slug]/[lessonId]`), "Cohort Leaderboard" (`leaderboard`, `Footer`, the tours), "BEMS cohorts" / "next cohort" / "full 3-month cohort" (`CourseCards`, `EduportBecomeInstructorView`), "cohort capstone" (`verify`), "first cohort graduates" (`graduates`), "Welcome Session (new cohort kickoff)" → "Orientation session" (`instructor/attendance`), and the QR Studio example text. **Don't change `/terms`**: Claude drafts that for the owner to approve.
7. **Accessibility** from Copilot's notes: real labels on the sign-in and invite forms, an `aria-label` on the mobile admin menu button, keyboard-usable filters and lesson list, no auto-rotating carousels, and lazy-loaded images below the fold.

Check every page at 375px and 1366px, make sure `npm run build` passes, then commit and push.

### Copilot E2E notes

- **EMS Phase 1 exam tests (Copilot, 2026-12-04):** added `e2e/exams.spec.ts` for the open/upcoming exam list, rules-gated start, saved answers after reload, warning-limit auto-submit, second-device replacement, time-up submission, tutor live monitor/review/void/release, and 375px intro/player/result overflow. Seeded one open 1-minute exam with 3 questions and `maxWarnings: 2`, one upcoming exam, and assigned the E2E Tutor to the seeded course. Added `backend/src/__tests__/exams-review.test.ts` for answer-key secrecy, deadline/grace saving, stale device tokens, student/tutor access isolation, event caps, and review audit entries. Root/backend TypeScript, focused lint, Playwright discovery, Prisma generation, and `git diff --check` pass; Playwright discovers 12 exam cases across the desktop and phone projects. Runtime was not measured: the local `bems_e2e_test` database denied access during backend shared setup, and no production database or `.env*` file was used.
- **Cart and checkout browser tests (Copilot, 2026-12-03):** added `e2e/cart-checkout.spec.ts` with seven cases for flyer redirect/attribution, cart plan and persistence, guest sign-in persistence, a real two-course bank-transfer order with direct assertions against the isolated database, checkout validation, mocked Paystack request payload, and 375px layouts. Seeded synthetic bank details and distinct prices for the four real courses so installment selection changes the amount due. Playwright discovers 106 cases across the suite (14 from this spec across desktop and phone projects). Root/backend TypeScript, focused lint, and `git diff --check` pass. Backend lint has 0 errors and 5 existing warnings. Full root lint reports 52 errors and 59 warnings in existing files, with no issues in the changed files. Backend tests were attempted using only `127.0.0.1:5433/bems_e2e_test` but database access was denied during shared setup; browser runtime was not run for the same local test-database blocker. No production database was accessed.
- **Course page browser tests (Copilot, 2026-12-01):** added `e2e/course-page.spec.ts` for breadcrumbs/header, all hash tabs, visitor checkout and preview links, share hosts/copy link, the empty reviews state, syllabus preview/locked lessons and keyboard accordion, enrolled-student view, and the 375px sticky enrol bar/overflow. Added a second module to `backend/prisma/e2e-seed.ts`; the enrolled view uses the already-active E2E Points Student so the role-approval E2E Student fixture stays pending. Twelve new cases are discovered across desktop and phone projects; all 92 Playwright cases list successfully. Root and backend TypeScript, focused ESLint, backend source lint (0 errors, 5 existing warnings), and `git diff --check` pass. Full root lint reports 54 errors and 59 warnings in untouched files. Browser runtime/backend tests were not run locally because the CI throwaway Postgres service is unavailable; no production database was accessed. The branch is pushed; PR creation is blocked because the GitHub browser is signed out and the CLI/API create action is unavailable.
- **Numbers, devices and services browser tests (Copilot):** added Playwright coverage for catalogue-derived numbers, the course badge, all six services and their three links, removal of the old numbers cards, reduced motion, and overflow at 375px/768px/1366px. Tests start as returning visitors; no application code changed. Playwright discovers 74 cases across eight specs (66 before this change). Frontend/backend TypeScript, focused ESLint, test discovery, and `git diff --check` pass. Full root lint still reports 56 errors and 59 warnings in untouched files; the new spec has none. Browser runtime was not run because local `bems_e2e_test` access was denied during prior tasks; no production database was accessed.
- **Course gallery browser tests (Copilot, 2026-11-30):** added Playwright coverage for the eight course links, hover and keyboard-focus overlays, 375px labels/tap navigation, overflow at 375px/768px/1366px, and removal of the old home course-card section. Tests start as returning visitors; no app code changed. Playwright discovers 66 cases across seven specs (58 before this change). Frontend/backend TypeScript, focused ESLint, discovery, and `git diff --check` pass. Full root lint reports 56 errors and 59 warnings outside the changed test; backend has no lint script. Backend tests were blocked during setup because the explicit local `bems_e2e_test` database denied access; browser runtime was not run for the same reason. No production database was accessed.
- **Points & badges browser tests (Copilot):** seeded separate desktop/phone points students (kept outside `E2E_USERS`) and a leaderboard peer on the existing E2E course; added checks for lesson XP + badge celebration, the dashboard progress card, leaderboard period tabs/opt-out/short names, and the "Why learn with BEMS" section at 375px and 1366px. Every test starts as a returning visitor; no app code changed. Playwright discovers 58 cases across six specs (50 before this change). Frontend/backend TypeScript, focused ESLint, Playwright discovery, and `git diff --check` pass. Full root lint reports 56 errors and 59 warnings in untouched files; focused lint on changed files passes. Backend has no `lint` script. Backend tests were attempted with an explicit local `bems_e2e_test` URL and were blocked because the database denied access; browser runtime was not run for the same local DB limitation. No production database was accessed.
- **Live sessions + hero browser tests (Copilot, 2026-12-01):** added Playwright coverage for hero arrows, dots, Pause/Play behavior, keyboard navigation, and reduced-motion autoplay; Admin "Home page slides" add/switch-off/reorder; and 375px home/Admin layouts. Existing live-session tests and fixtures are unchanged; no application code changed. Playwright discovers 50 cases across five specs (42 before this extension, despite the task row saying 33). Frontend/backend typechecks and focused E2E lint pass; backend lint has 0 errors and 5 warnings. Full root lint reports 54 errors and 59 warnings in app files, including `src/components/admin/AdminHeroSlidesPanel.tsx:52`; none are in the new E2E spec. Backend tests and browser execution could not run because the local `bems_e2e_test` database denied access at `127.0.0.1:5433`; test runtime remains unmeasured pending CI. The branch is pushed; PR creation is pending because this session has no GitHub PR creation action and `gh` is unavailable.
- **Live sessions browser tests (Copilot, 2026-11-30):** seeded public and students-only sessions on the existing confirmed-student course; added visitor privacy/Enrol CTA, session detail and calendar download, student join-link, tutor schedule/edit/cancel, and 375px layout coverage. No application code changed. Playwright discovers 42 cases (34 before this change; the task row says 33). Frontend/backend typechecks, focused E2E lint, and backend lint pass (0 errors, 5 existing warnings). Full browser/backend test execution was blocked because local `bems_e2e_test` access was denied. Full frontend lint reports 53 existing errors, none in changed files; runtime remains unmeasured pending CI.
- **Quiz + home browser tests (Copilot, 2026-11-30):** added isolated fixtures for a confirmed student and a one-minute quiz with all four question types, plus tests for answers/review, attempt limits, automatic timer submission, and home at 375px/1366px; no application code changed. Playwright discovers 34 cases across three specs (26 pre-existing, despite the task row saying 25). Frontend/backend typechecks and changed-file lint pass; backend lint has 0 errors and 5 warnings. Backend tests and browser execution remain blocked locally because access to `bems_e2e_test` was denied. Full frontend lint reports 52 existing errors, none in changed files; awaiting CI execution.
- **Phase 6 browser tests (2026-11-29):** added catalogue search/filter → course → enrol CTA flow, signed-out free-preview access, keyboard operation of filter chips and the lesson accordion, and a 375px overflow check for home/catalogue/course/preview. Seeded a Beginner 1-hour preview course and a longer Intermediate course in the guarded E2E seed. These are forward-looking tests; no application code changed.
- **Known blocker for validation:** `origin/antigravity/redesign` was not present when fetched, so this branch is based on `origin/claude/self-paced` as confirmed by the owner. That base does not contain the redesign: `/courses` currently has no level/length filters, and the course page has not adopted the planned enrol/lesson-list UI. The new tests are expected to fail against this base; rerun them after Antigravity's redesign is integrated.
- **Accessibility contract used by the new tests:** expose the search as `Search courses`, filter chips as named buttons with `aria-pressed`, and lesson modules as named buttons with `aria-expanded`; keep course/preview links keyboard-operable. Adjust the tests or ask Antigravity for stable accessible names if the final UI uses different wording.
- **Validation:** Playwright discovers all 18 existing cases plus the 8 new viewport cases; focused lint, root TypeScript, backend TypeScript, and `git diff --check` pass. Did not run the browser suite locally because the redesign and isolated CI database/server setup are not present on this branch.
- Added 18 Playwright cases across Chromium desktop (1366×900) and phone (375×812): six role accounts, portal authorization, paid-registration approval/audit, role changes/session revocation, and the Management + Admissions portal switcher. Test data resets between cases.
- The new CI job uses a Postgres 17 service named `bems_e2e_test`, applies migrations and seeds only that database. The seed and test reset both reject non-local databases or any database name other than `bems_e2e_test`. No real payment, email, SMS, or cron credentials are supplied.
- **Known UI gap (fixed by Claude):** after a role change, the API rejects the prior session (`/api/auth/me` returns `user: null`), but `LMSContext` kept cached office accounts. It now drops any cached staff account; the test is a normal test again.
- **Found by the first CI run (fixed by Claude):** (1) tutor pages sent signed-in staff without the Tutor role to the sign-in page instead of the "no access" screen (`RequireRole`); (2) the Admissions portal showed blank names on pending approvals and the roster, and an always-empty welcome-call count (wrong response fields); (3) sign-in didn't return roles/portals, so the portal switcher only appeared after a reload (`lib/signed-in-user.ts`); (4) `e2e/` is excluded from the root type-check, which resolved `@prisma/client` to the root schema.
- **Accessibility follow-ups for Antigravity:**
  - `src/app/login/page.tsx:297-325`: the sign-in email and password labels are not associated with their inputs. E2E currently uses placeholders.
  - `src/app/admin/page.tsx:2150-2156`: the mobile admin-menu icon button has no accessible name; E2E currently selects the first button in the header at phone width. Add an `aria-label`.
  - `src/app/admin/page.tsx:5438-5455`: Staff & Access invite email and role labels are not associated with their controls.
- **Validation:** root production build, root/backend TypeScript checks, focused E2E lint, and backend lint pass. `npm run test:e2e -- --list` discovers all 18 cases. Root `npm run lint` still reports 44 errors and 60 warnings in existing app files; the new E2E files pass focused lint.
- **Runtime/flakiness:** all 18 pass in CI (about 1 minute). The first runs found 4 app bugs and 3 test timing issues, all fixed before merge (PR #9).

### Design direction: Copilot

- **Copilot, 2026-11-26 — docs-only:** recording risks for the planned home, catalogue and course-page redesign; no code changed.
- **Accessibility:** keep form/control labels programmatic, ensure all menus and carousels work by keyboard with visible focus, and verify text/control contrast against the BEMS palette.
- **Slow Nigerian mobile data:** compress and size images responsively, lazy-load below-fold media, and avoid heavy or auto-rotating carousels; test on throttled mobile connections and respect reduced-motion preferences.
- **Existing browser checks:** once `copilot/e2e-tests` merges, revisit the six-role portal-access assertions and responsive portal-switcher selectors if shared navigation changes.
- Add browser coverage for home → catalogue → course detail navigation, mobile layouts, key course CTAs, and keyboard-accessible controls; preserve the no-console-error/HTTP-5xx checks.
- Keep registration approval/audit and role-change/session-invalidation scenarios unless the redesign changes those flows.

### Design direction: Antigravity
Rebuild in our own code, colours, and fonts for **self-paced courses (no cohorts)**:
- **Home page (~1–1.5d):** Adopt `home-course-search`'s prominent search bar + compact track-category pills and `home-2`'s clean featured-tracks + outcomes flow; skip Revolution Sliders, mega-menus, and generic counter bars (hurts mobile LCP and feels template-like).
- **Course catalogue (~1d):** Adopt `dtlmselementor` / `LMS - Education` filter drawer/chips (track, level, duration) + live search + sort bar; skip marketplace WooCommerce sidebars and "upcoming events/cohorts" calendars (self-paced tracks have no cohort dates).
- **Course cards (~0.5d):** Adopt Coursector-style 16:9 photo header, self-paced/level badge, lesson/hour count, and single clear Naira price (or progress bar if enrolled); skip wishlists, compare toggles, and unverified star-rating clutter.
- **Course page (~1–1.5d):** Adopt `LMS - Education` / Coursector's sticky Enrol box (full vs 3-part price, "Free preview" CTA, mobile sticky bar) + collapsible module curriculum with inline "Free preview" badges; skip "Related courses" cross-sell carousels and instructor contact forms (distracts from enrolment).
- **Student dashboard (~1d):** Adopt `points-system` / `LMS - Education` progress bars, XP/streak summary, and badge/certificate shelf alongside our My Space roadmap and My Payments; skip BuddyPress/bbPress forum feeds and heavy chart widgets (WhatsApp community + clean cards fit 375px better).

### Copilot Phase 4 review

- **Finding — 🟡 MEDIUM, high confidence:** `backend/src/lib/push.ts:42` accepts any HTTPS endpoint. An authenticated student can subscribe an attacker-controlled or internal HTTPS URL, which `sendPush` later sends to directly (`backend/src/lib/push.ts:80-83`), creating an SSRF vector. Restrict subscriptions to supported push-service origins and validate the resolved destination at delivery time; redirects must not bypass validation.
- **Coverage:** The public portfolio projection excludes the requested private fields and filters unsafe schemes; tutor course assignment and `shareWithTutor` checks are enforced, with motivation omitted; notes and bookmarks are owner-scoped and require lesson access; reminder claims, eligible-student filters, Lagos windows, and WhatsApp opt-in checks are present.
- **Regression test:** `backend/src/__tests__/my-space-phase4.test.ts` now records the private-HTTPS endpoint case as an expected failure until the owning backend agent addresses the finding.
- **Verification:** Backend `npm install`, `npx prisma generate`, and `npx tsc --noEmit` passed. `npm test -- --reporter=dot` passed with 125 tests and 1 expected failure (the new regression test), using only the local database and a test-only session secret; no `.env*` file was read or copied. Root `npx tsc --noEmit` and focused test lint passed. Root `npm run lint` remains blocked by 36 errors and 58 warnings in existing frontend files; backend lint exited 0 with the existing missing-pages-directory warning.
- No runtime behavior was changed; the SSRF finding is handed off to the backend owner per the review-lane instructions.

### Codex Phase 2 review (2026-11-16)

- **Recap job security:** `backend/src/routes/jobs.ts:10-23` returns 503 when `CRON_SECRET` is missing, rejects secrets shorter than 32 characters, and compares SHA-256 digests with `timingSafeEqual`; authorization is required before invoking the sender. Added a test for a configured short secret. No auth bypass found.
- **Concurrent delivery:** `backend/src/lib/weekly-recap.ts:85-91` uses a conditional `updateMany` claim for the student's week before building/sending. Added an integration test that runs two authorized job requests concurrently and asserts one in-app recap; it passes. This claim provides at-most-once behavior. A downstream email failure is not retried that week because the claim happens before sending.
- **Sunday/Monday Lagos boundary:** `recapWeekStart` (`backend/src/lib/weekly-recap.ts:20-25`) chooses the same Monday-start week for Sunday 23:59:59 and Monday 00:00 Lagos. Added exact-boundary tests, including Monday 02:00 late-run and Wednesday behavior; all pass.
- **AI provider context:** `backend/src/lib/my-space.ts:366-405` selects only account name/role, teaching profile fields, and confirmed-course progress to build personal context. `backend/src/routes/ai.ts:56-101` adds that context and quiz-derived weak/strong concepts to the provider prompt; motivation, email, phone, and payment reference are absent. The student-authored prompt/history and tutor/course identifiers are also passed through as request inputs. Expanded the context test with unique sensitive-data sentinels; it confirms those account/profile/payment fields are excluded.
- **Streak edges:** `backend/src/lib/my-space.ts:163-198,315-350` uses Lagos date keys, keeps yesterday's streak alive until today's activity, breaks after a missed calendar day, and computes weekly targets from Lagos Monday boundaries. Added Sunday/Monday midnight and missed-day assertions; all pass.
- **Tests:** `backend/src/__tests__/my-space-phase2.test.ts` — 13/13 passed; backend `npx tsc --noEmit` passed. The full backend suite did not produce reporter output after about 90 seconds and was interrupted. The clone initially had a stale generated Prisma client; regenerated it from `backend/prisma/schema.prisma` (no database command/access) before verification.
- **Findings for Claude:** No confirmed security, duplicate-send, week-boundary, AI-context privacy, or dashboard-streak defects in the reviewed scope. No runtime behavior changed.

### Codex My Space copy review (2026-11-16)

Compared `origin/antigravity/my-space-copy` at `fda5263` (including `f7d85b8`) with latest `main` `1b3f492`.

#### Audit checklist

| Audit item | Result |
|---|---|
| Signup heading and instructions | Fixed on `/login`; the heading identifies BEMS and tells students the next steps. However, the adjacent `EduportAuthSplitLayout` still shows synthetic named avatars, an `80+` count and an expired October 2026 cohort (below). |
| Direct checkout without a course | Fixed: selection starts empty and the page asks the visitor to choose a track. The header badge only says “CURRENT COHORT”; confirm a current cohort is actually available or display its data. |
| Payment pending / confirmation | Mostly personalized with the student's name, class mode and next lesson. The new “typically within 24 hours” confirmation promise is unverified; owner should confirm the admissions SLA. `Tuition Verified!` remains a generic fallback if My Space has not loaded. |
| Dashboard identity | Fixed: skeleton while the session hydrates, then the account name; no hard-coded “Student” fallback found in the dashboard heading/avatar. |
| AI tutor intro | Personalized with name, track, current lesson/progress, level and (when set) goal. **Privacy finding:** the private goal is also embedded in the `/ai` URL's `prompt` query parameter (`src/app/learn/[slug]/[lessonId]/page.tsx:687-711`), where it may enter browser history and request/referrer logs. Pass the context through app state or the request body instead. |
| Review prompt / empty state | Fixed to a course/name-specific thank-you and neutral “No reviews yet.” `EduportStudentFeedback` fetches outcomes from `/api/graduates`; no hard-coded testimonial quote was found in that component. Accuracy and student consent for database records still need owner confirmation. |
| Stale dates and Hero counts | Not fully fixed: old cohort/date copy remains in the auth split panel and CourseCards, and Hero still shows unverified counts (details below). |

#### Remaining visitor-facing issues for Antigravity / owner

| File:line | What remains | Suggested follow-up |
|---|---|---|
| `src/app/page.tsx:23-25` | The signed-in Hero can greet the student, but the home page still renders generic `CourseCards`, trending courses and graduate feedback directly after it. | Hide or personalize marketing sections for signed-in students. |
| `src/components/EduportAuthSplitLayout.tsx:7,282-292` | Dicebear avatars seeded with `Chinedu`, `Amarachi`, `Tunde`, `Ngozi` are labeled “BEMS student”; the copy claims “80+ students joining the October 2026 cohort.” These are synthetic identities and a stale date/count. | Remove the seeded people/count and use a neutral illustration with current, verified cohort information. |
| `src/components/Hero.tsx:171,179-189` | `courses.length || 5` can claim five tracks before data loads; static “4 Expert Tutors & Mentors” and “80 Seats Per Cohort” remain without a live source or verification. | Render a loading state then real catalog count; remove or connect tutor/capacity claims to verified data. |
| `src/components/Hero.tsx:374` | The image's alt text identifies the pictured person as a “BEMS Institute Tech Student”; source/identity and consent are not established by code. | Confirm it is a real, consented BEMS learner or relabel/replace it as illustrative. |
| `src/components/CourseCards.tsx:215` | “October 2026 batch” remains in the instructor promo shown on the home page. | Remove the date or read the next cohort from current data. |
| `src/components/EduportStudentFeedback.tsx:100-103` | When there are no outcome records, “Be our first success story” is generic promotional copy. | Use a neutral “No graduate outcomes published yet” empty state. |
| `src/data/courses.ts:24,47,70,93` | Tutor identities/titles (`Timi`, `Mr. Victor`, `Temi`, `Specialist Faculty`) remain hard-coded and were not substantiated in this source review. | Owner to confirm the named people/titles are real; replace unverified entries with accurate faculty labels. |
| `src/app/subscriptions/page.tsx:367-368`; `src/app/courses/[slug]/page.tsx:708`; `src/app/dashboard/page.tsx:676` | “Reviews typically complete within 24 hours” is repeated as an operational promise. | Owner to confirm this is the actual admissions SLA or remove the timeframe. |
| `src/app/courses/[slug]/page.tsx:696,714` | Pending approval can still say “Tuition Verified!” without a name, and the button label is “Go to Student Dashboard.” | Use the loaded user's name in the fallback too, and label the destination “Dashboard.” |

No hard-coded student testimonial remains in the reviewed feedback component; it displays API outcomes or an explicit empty state. This was a source review, not a visual browser pass.

#### Full backend suite on latest main

- Checked out `origin/main` at `1b3f492` before running tests.
- Command: `npx.cmd vitest run --maxWorkers=1 --reporter=verbose` in `backend/` against the local test database.
- **Passed: 16 test files, 100 tests; 95.63 seconds.**

### Codex My Space review (2026-11-16)

#### Student-journey personalisation findings for Antigravity

The computer-use/browser host was unavailable, so I could not verify visual layout at 375px or desktop. These source references are from the current `claude/my-space` checkout; the diff from `main` is backend-only, while the UI work is on Antigravity's separate branch.

| Journey | File:line | Generic / impersonal spot | One-line fix |
|---|---|---|---|
| Home after sign-in | `src/app/page.tsx:15-25` | Every signed-in student still gets the same marketing Hero, course cards and generic feedback section; My Space isn't connected in this branch. | For signed-in students, replace the marketing hero with the My Space greeting, their track and Continue card; leave the public home intact. |
| Signup | `src/app/login/page.tsx:407-410` | “Sign up for your account!” / “Nice to see you! Please Sign up with your account.” repeats itself and doesn't say what the student is joining. | Use “Create your BEMS student account” and explain the next step (choose a track and class type). |
| Register / checkout entry | `src/app/subscriptions/page.tsx:70,310,308-318` | A direct visit silently defaults to Web Development and uses a generic “Invest in High-Income Tech Skills” pitch; the page still advertises the October 2026 cohort even though the audit date is Nov 16, 2026. | Ask students to choose a track when no course was passed in, reflect that track in the heading, and show only a current cohort. |
| Payment waiting for approval | `src/app/subscriptions/page.tsx:341-347`; `src/app/dashboard/page.tsx:600-610`; `src/app/courses/[slug]/page.tsx:678-684` | Repeated generic admissions copy gives no student name, cohort/class type or expected confirmation window. | Address the student by first name and show their cohort, delivery mode, payment state, and a realistic next update time. |
| Payment confirmed | `src/app/subscriptions/page.tsx:387-397` | “You're enrolled in {course}!” and “Your classroom modules…” never acknowledge the student's name or chosen class type. | Confirm “{firstName}, your {course} {deliveryMode} place is confirmed” and point to their next lesson. |
| Dashboard identity | `src/app/dashboard/page.tsx:376,389` | Authenticated view falls back to generic “Student” instead of an identity/skeleton state. | Show the loaded student's actual name; use a loading skeleton until auth resolves. |
| Learning | `src/app/learn/[slug]/[lessonId]/page.tsx:688-698` | AI Tutor intro and CTA are identical for every learner, with no goal, level, current progress or latest feedback context. | Pass the student's My Space goal and current lesson/progress into the tutor intro and prompt. |
| Feedback prompt / success | `src/app/courses/[slug]/page.tsx:122,434-437,542-545` | Toast is only “Thanks for your review!”; title and empty state (“Be the First Graduate!”) are generic and call a learner a graduate prematurely. | Thank the learner by first name and course, and use a neutral “No reviews yet” empty state. |
| Home feedback section | `src/components/EduportStudentFeedback.tsx:152-155` | “Some valuable feedback…” section is generic marketing copy; its employer-audited capstone/hiring introductions claim has no per-student outcome behind it. | Lead with a real, consented student outcome; keep the explicit empty-state copy if none are published. |
| Home cohort visuals | `src/components/Hero.tsx:22-43,363-403` | Static `20+` tutors, `80 Seats`, `100% QR-Verified Certificates`, initials/`80+` avatar, and floating “Your admission completed” card read as fabricated activity; October 2026 cohort is already past on the audit date. | Replace with verified live counts and real consented student content/current cohort details, or remove the count/avatar/admission card. |

#### API review and regression tests

- **Confirmed onboarding-state bug:** `backend/src/lib/my-space.ts:102-107` merges persisted values to decide setup completion; `LearningProfile.experienceLevel` defaults to `BEGINNER` (`backend/prisma/schema.prisma:839`). After a student saves goal + hours without choosing an experience level, a later partial edit sees the schema default and marks `onboarded` true. Test `doesn't treat the schema's default BEGINNER as an answer the student gave` fails at `backend/src/__tests__/my-space.test.ts:146`. Claude should track an explicit answer/step-completion state instead of inferring an answer from the DB default.
- **Confirmed input-validation bug:** `Number(true) === 1` in `saveSpaceProfile` means JSON boolean `weeklyHours: true` is accepted as one hour. The added validation assertion fails (`200` received instead of `400`). Reject non-number input before integer/range checks.
- **Privacy/access checks:** `/api/lms/my-space` and profile writes are bound to the authenticated `session.id`; private motivation is not returned through the class-goals endpoint. `nextLesson`, My Space meeting URLs, and `/api/attendance/live` are restricted to paid-and-confirmed enrollments. Staff get `onboarded: true`; no other student's profile or submissions were found in the response query. Added/extended ownership-spoofing and instructor behavior assertions.
- **Lagos boundaries:** the Monday 00:00 Lagos transition and exact morning/afternoon/evening cutoffs are covered in tests. `lagosWeekStart` uses UTC+1 fixed offset (appropriate for Lagos) and the checked boundary calculations are correct.
- Tests: `npx vitest run src/__tests__/my-space.test.ts` — 11 passed, 2 intentionally failing (the default-experience and boolean-hours findings). Added exact week/greeting boundary tests and instructor/ownership checks. The browser-based 375px/desktop checks remain unverified because the computer-use host could not expose a browser window.

## Codex staff security review + public content sweep (2026-11-15)

### Security finding for Claude Code

- **High — concurrent 2FA guesses bypass the five-failure limit.** `backend/src/lib/rate-limit.ts` checks failure count and writes attempts in separate operations; `backend/src/routes/auth.ts` calls them separately for `2fa:<userId>`. A regression test fired 50 concurrent invalid codes with one valid challenge and observed all 50 reach verification (401), with no 429. Add an atomic per-account limiter (or equivalent serialized attempt claim) before relying on this limit to stop guessing. Codex did not change runtime behavior.
- Added `backend/src/__tests__/staff-security.test.ts` coverage for parallel guesses and for an existing session after staff 2FA reset. The parallel-guess test is intentionally failing on this branch; 2FA reset session revocation passed.
- **Other requested controls reviewed:** no confirmed way found to create staff publicly or accept one invite twice; existing-account invitations require that account’s password; reset links with 2FA enabled do not create a session; 2FA challenge binds to `tokenVersion`; authenticator steps and recovery codes are consumed atomically; role changes and staff 2FA reset bump `tokenVersion`; setup returns the authenticator secret only to the signed-in user after password verification, recovery codes are returned only at creation/rotation, and security/staff listing responses omit secret material. Existing staff-security tests cover the positive/negative paths. Invite acceptance's invite claim is atomic.

### Visitor-facing copy for owner confirmation

The live Vercel host could not be fetched in the available browser lookup, so these are source-confirmed items on public routes/components; owner should confirm what is currently deployed and which statements are accurate. `Real?` means unverified and needs owner confirmation.

| File:line | Visitor-facing content | Real? |
|---|---|---|
| `src/components/Footer.tsx:163` and `src/lib/whatsapp.ts:1-3` | `+234 800 000 0000`; WhatsApp helper comment explicitly calls it a placeholder and says replace it before launch. | **No — placeholder; replace with admissions number.** |
| `src/components/Footer.tsx:169`; `src/app/privacy/page.tsx:117-118`; `src/app/terms/page.tsx:124-125` | `admissions@bemsinstitute.ng`. | Confirm mailbox exists and receives mail. |
| `src/components/Footer.tsx:173` | `BEMS Innovation Hub, Umuahia, Abia State`. | Confirm exact public address/name. |
| `src/components/Footer.tsx:33,42,51,60` | Facebook `bitvstudies`, Instagram `bemsinstitute`, X/Twitter `bemsInstitute`, LinkedIn `bemsumuahia`. | Confirm each account is controlled by BEMS and active. |
| `src/components/Hero.tsx:22-43` | Marketing stats: `20+ Expert Tutors & Mentors`, `80 Seats` for October 2026, `100% QR-Verified Certificates`. | Confirm each metric and cohort availability. |
| `src/components/Hero.tsx:363-379` | October 2026 cohort card with initials `CO`, `AN`, `EK`, `UI` and `80+` avatar. | Confirm these represent real students and current cohort. |
| `src/components/EduportAuthSplitLayout.tsx:7,282-292` | Dicebear avatar seeds `Chinedu`, `Amarachi`, `Tunde`, `Ngozi`, labeled BEMS students; text says `80+ students joining the October 2026 cohort`. | Confirm names/count; avatars appear synthetic. |
| `src/components/EduportBecomeInstructorView.tsx:806-827` | `25K Total Instructors`, `180K Total Courses`, `20+ Languages` (generic template-style counters). | **Likely template filler — confirm or remove.** |
| `src/data/courses.ts:24-25,47-48,70-71,93-94` (also `src/data/lms-data.ts`) | Course instructor identities/titles: `Timi — AI Solutions Engineer & Automation Specialist`, `Mr. Victor — Senior Full-Stack Software Engineer`, `Temi — Lead Product Designer & UX Researcher`, `Specialist Faculty — Information Security & Infrastructure Auditor`. | Confirm these are real instructors and titles. |
| `src/app/leaderboard/page.tsx:263-266` | Claims top 10 students in every cohort are featured in an employer matchmaking portfolio distributed to hiring firms in Lagos, Abuja and abroad. | Confirm the program, portfolio, and employer distribution are real. |
| `src/app/graduates/page.tsx:52,63` | Heading copy says “Real … graduates, hired and building careers in tech”; empty state says the first cohort graduates in early 2027. | Confirm timeline; heading should not imply graduate outcomes before records exist. |
| `src/components/EduportStudentFeedback.tsx:31-36,64-105` | Testimonials/outcomes load from the graduates API; empty state says “Be our first success story.” No hard-coded student testimonial found. | Dynamic records still need consent/accuracy review; empty state is explicit. |

### Verification

- `backend`: `npx prisma generate` completed from the checked-out schema (no DB/migration action).
- Focused `staff-security.test.ts` passed before the concurrency case was expanded: 14/14.
- Re-ran the parallel-guess case with 50 concurrent requests: **failed as intended**, 50 invalid requests returned 401 instead of being stopped at five failures; this is the reported finding.
- No live-site content was edited. No production services or database were accessed.

### Campaign QR API (Claude Code → Antigravity)
All admin-only (`403` otherwise). A campaign object:
`{ id, code, label, target, active, source, shortUrl, scans, registrations, paidRegistrations, createdAt }`.
The printed QR must encode **`shortUrl`** (`https://<site>/q/<code>`), never the target: that's what makes it re-pointable and counted.
- `GET /api/admin/qr-campaigns` → `{ campaigns }`, newest first.
- `POST /api/admin/qr-campaigns` `{ label, target }` → `201 { campaign }`. `target`: a path on the site (`/subscriptions?course=web-dev`) or an `https://` URL. `400 { error }` with a message to show as is.
- `PATCH /api/admin/qr-campaigns/:id` `{ label?, target?, active? }` → `{ campaign }`. No delete: switch off instead (scans of a switched-off code go to the homepage).

### Staff & Access + Security API (Claude Code → Antigravity)
Errors are always `{ error }` with a message to show as is. `429` = too many tries.

**Sign-in now has an optional second step** (login page AND `AdminGate`):
- `POST /api/auth/login` may return `200 { twoFactorRequired: true, challenge }` instead of `{ user }`: no session yet. Ask for the 6-digit code from their authenticator app (or a recovery code like `k7m2-9xq4`), then
- `POST /api/auth/login/2fa` `{ challenge, code }` → `{ user }` (+ `recoveryCodesLeft` if a recovery code was used: warn when low). Challenge lasts 5 minutes; on `401` "timed out" go back to the password step.
- `POST /api/auth/reset-password` may return `{ ok: true, signInRequired: true }` (2-step is on): send them to sign in instead of assuming they're signed in.

**Security tab** (any signed-in user, `/api/account`):
- `GET /security` → `{ twoFactor: { enabled, enabledAt, recoveryCodesLeft }, recentSignIns: [{ method, ip, userAgent, createdAt }], failedSignInsLast7Days }`. `method`: `password`, `password+2fa`, `password+recovery-code`, `invite`.
- Turn on: `POST /2fa/setup` `{ password }` → `{ secret, otpauthUrl }`. Show `otpauthUrl` as a QR code (the `qrcode` package is already used by qr-studio) and `secret` for typing in. Then `POST /2fa/enable` `{ code }` → `{ recoveryCodes: string[8] }`: show once, with copy/download, and say they won't be shown again.
- Turn off: `POST /2fa/disable` `{ password, code }`.
- New recovery codes: `POST /2fa/recovery-codes` `{ code }` → `{ recoveryCodes }`.
- `POST /sign-out-everywhere` → ends every other session; this browser stays signed in.

**Staff & Access tab** (admin-only, `/api/admin`):
- `GET /staff` → `{ staff: [{ id, name, email, role, active, createdAt, twoFactorEnabled, lastSignInAt, isYou }] }`.
- Invite: `POST /staff/invites` `{ email, role: "INSTRUCTOR" | "ADMIN" }` → `201 { invite, inviteUrl, emailed }`. Always show `inviteUrl` with a copy button (and a WhatsApp share link): `emailed` is false while email isn't set up. `409` if they already have that access.
- `GET /staff/invites` → `{ invites: [{ id, email, role, status: pending|accepted|revoked|expired, invitedBy, expiresAt, acceptedAt, createdAt }] }`. `POST /staff/invites/:id/revoke`.
- `POST /staff/:id/role` `{ role: "STUDENT" | "INSTRUCTOR" | "ADMIN" }` (STUDENT = remove staff access, keep the account). Not on yourself (`isYou`).
- `POST /staff/:id/reset-2fa` for someone who lost their phone. Not on yourself.
- Existing: `POST /staff/:id/deactivate`, `POST /staff/:id/reactivate`.

**New public page `/staff-invite/[token]`** (what the invite link opens):
- `GET /api/staff-invites/:token` → `{ invite: { email, role, expiresAt, accountExists } }`, or `410` (expired/used: show the message).
- `POST /api/staff-invites/:token/accept`: new person `{ name, password }` (8+ chars); `accountExists` → just `{ password }` of that account. → `{ user }` (signed in: go to `/admin` or `/instructor` by role) or `{ ok, signInRequired: true }` (send to `/login`).
- `AdminGate`'s "register with staff code" now returns `403` once any admin exists: replace that tab with "Staff accounts are invite-only. Ask an admin for an invite link."

### Phase 5.2 Finance API (Claude Code → Antigravity)
Branch `claude/finance-tools`. All amounts are whole naira. Dates are ISO strings; show them in Lagos time.

**Receipts.** Every confirmed Paystack or bank payment has a receipt; every refund has a refund note. Waivers (second chance) have neither.
- `GET /api/finance/receipts/:transactionId` (the student who paid, or anyone with `payments.view`) → `{ receipt: { receiptNumber: "BEMS-2026-000123", kind: "PAYMENT" | "REFUND", issuedAt, student: { name, email }, course: { title }, plan: "full" | "installment", amount, method: "Card (Paystack)" | "Bank transfer" | …, reference, totalDue, paidToDate, balance } }`. 404 for a waiver or an unconfirmed charge.
- Payment emails (Paystack and staff-confirmed bank transfers) now include a link to `/receipts/<transactionId>`.
- **Page `/receipts/[id]`** (Antigravity): an A4-friendly receipt with BEMS logo, institute name, receipt number, date, student, course, plan, amount, method, reference, paid to date and balance. Include a "Download PDF" button that calls `window.print()`, and print CSS that hides the navbar, footer and button. Show "Refund note" instead of "Receipt" when `kind` is `REFUND`. Sign-in required; on 403/404 show a short message.

**Instalment plans.** Pay-in-parts registrations get 3 parts: the deposit, then the rest split in two, due 30 and 60 days after the deposit was paid (courses are self-paced, so there is no class start date). Finance can move a due date.
- `GET /api/finance/my-payments` (student) → `{ enrollments: [{ enrollmentId, course: { id, title, slug }, plan, totalDue, amountPaid, balance, installments: [{ id, seq, amount, dueDate, paid, outstanding, status }], payments: [{ id, kind, amount, paidAt, method, receiptNumber }] }] }`. `status` is `PAID`, `UPCOMING`, `DUE_SOON` (within 3 days), `OVERDUE` or `CANCELLED` (refunded/withdrawn). `installments` is empty for full-payment plans.
- Paying: `POST /api/payments/init` takes an optional `payWhat: "next" | "balance"`. For an instalment plan after the deposit, `"next"` charges what's left of the next part; `"balance"` (the default, as today) charges everything left. The "Pay next instalment" button sends `payWhat: "next"`.
- `GET /api/finance/installments?status=overdue|due_soon|upcoming|all&courseId=` (`payments.view`) → `{ installments: [{ id, enrollmentId, student: { id, name, email, phone }, course: { id, title }, seq, amount, outstanding, dueDate, status, daysOverdue, lastReminderAt }], totals: { overdueCount, overdueAmount, dueSoonCount, dueSoonAmount } }`, overdue first.
- `PATCH /api/finance/installments/:id` `{ dueDate }` (`payments.view` + `payments.record`) → `{ installment }`. 409 `{ error }` if it would put parts out of order (part 2 after part 3); show the error. Audited (`installment.due_date_changed`).
- Reminders run in the existing 15-minute job between 08:00 and 19:00 Lagos: in-app + email, 3 days before, on the day and 3 days late, each once per part.

**Daily check (Paystack vs our ledger).**
- `GET /api/finance/reconciliation?date=YYYY-MM-DD` (`payments.view`; one Lagos day, default today) → `{ date, paystackConfigured, totals: { paystack, ledgerPaystack, bank, refunds }, matched: [...], paystackOnly: [...], ledgerOnly: [...], amountMismatch: [...], bankTransfers: [...] }`. Each row: `{ reference, amount, paystackAmount?, status, paidAt, studentName?, email?, courseTitle? }`.
  - `paystackOnly`: paid on Paystack but not credited here. Show a "Recheck" button.
  - `ledgerOnly`: credited here but not a success on Paystack. Show it as a warning for Finance to investigate.
  - `bankTransfers`: staff-confirmed transfers that day, to tick off against the bank statement.
- `POST /api/finance/reconciliation/:reference/recheck` (`payments.record`) → `{ result }`. Asks Paystack again and credits the payment if it really succeeded (same logic as the webhook).
- If Paystack isn't configured, `paystackConfigured` is `false` and only `bankTransfers` is filled. Say so on the screen.

**Finance portal (Antigravity), new tabs:**
- **Instalments:** filter chips Overdue / Due soon / Upcoming / All, plus totals at the top. Each row has the student, course, part `n of 3`, outstanding amount, due date (editable with a date picker, saved via PATCH), days late, last reminder, and Email / WhatsApp buttons (`mailto:` / `wa.me` using `toWhatsAppDigits`).
- **Daily check:** a date picker, four totals, then the sections above. Use green for matched, amber for bank transfers, red for paystackOnly/ledgerOnly/amountMismatch. Add a "Recheck" button on paystackOnly rows.
- **Payment Ledger tab:** add a "Receipt" link for rows with a `receiptNumber` (the ledger API will include `transactionId` and `receiptNumber`).

**Student dashboard (Antigravity):** a "My payments" card for students with an instalment plan or a balance. Show the parts with status chips, a "Pay next instalment (₦…)" button (Paystack, `payWhat: "next"`) and a receipts list linking to `/receipts/[id]`.

### Automated browser tests brief (Copilot)
Goal: what Claude checked by hand for PR #7 runs automatically on every pull request.
- Add `@playwright/test` (exact version) as a root devDependency, `playwright.config.ts`, and tests in `e2e/`. Chromium only, viewports 1366×900 and 375×812.
- CI job in `.github/workflows/` (new job or file): Postgres 17 service, `backend` `npm ci` + `npx prisma migrate deploy` + seed, start the backend on 4020 with `FRONTEND_URL=http://localhost:3020`, build the frontend with `NEXT_PUBLIC_API_URL=http://localhost:4020`, `next start -p 3020`, then run Playwright. Upload the HTML report and screenshots on failure. Use a test-only `CRON_SECRET`-free setup; no real Paystack, Resend or Twilio keys. Email just logs when unconfigured.
- Test data: a setup step creates one account per role (Admin, Finance, Admissions, Management (+Admissions extra), Tutor, Student) with a known test password, plus one paid registration awaiting approval. Use Prisma directly in a setup script or seed helper; never the production database.
- Tests:
  1. Each role signs in and lands on its home (`/admin`, `/finance`, `/admissions`, `/management`, `/tutor`, `/dashboard` or `/welcome`), and gets the "no access" screen on the other portals and on `/admin`.
  2. Admissions approves the paid registration; Management sees it in the audit log.
  3. Admin changes the Management user's extra roles in Staff & Access; the audit log shows it; that user's old session is signed out.
  4. Management + Admissions sees the portal switcher (desktop) and "My portals" (phone menu).
  5. No page errors and no 5xx responses during the run.
- Make selectors robust: prefer roles/labels/text. If an element has no good selector, list it in TASKS.md for Antigravity to add an `aria-label` or `data-testid`; don't edit app code.
- Report run time and flakiness in TASKS.md under "Copilot E2E notes".

### Phase 5.1 Roles & permissions API (Claude Code → Antigravity)
Branch `claude/roles-permissions`. Part of the [School Management System & LMS upgrade plan](https://claude.ai/artifact/QYyPxeXD463wgUARDs7XJv) (Phase 1 of 4).

**Roles**: `STUDENT`, `INSTRUCTOR` (shown as "Tutor"), `ADMIN`, and new `FINANCE`, `ADMISSIONS`, `MANAGEMENT`. An account has one main role plus optional extra roles (e.g. Management + Admissions). Admin is only ever a main role.

**What each office role may open** (everything else returns 403 "You don't have access to this."):
| Role | Endpoints |
|---|---|
| Finance | `GET /api/admin/analytics`, `/cohorts`, `/roster` (full), `/roster/export`, `/payment-ledger` (+ export), `POST /enrollments/:id/payment`, `/refund`, `/refund-excess` |
| Admissions | `/cohorts`, `/roster` (full), `/roster/export`, `POST /enrollments/:id/payment`, `/leads`, `/welcome-calls`, `/enrollments/pending-approval`, `/approve`, `/status`, `/second-chance`, `/qr-campaigns`, `/api/tutor-applications` |
| Management | `/analytics`, `/cohorts`, `/placements` (read), `/reviews` (read), `GET /api/admin/audit` |
| Tutor | unchanged: tutor view, grading, attendance, the limited roster |

**Where to send people**: `GET /api/auth/me` now returns `user.roles` (main first), `user.permissions` (list of strings, e.g. `"payments.refund"`), `user.portals` (`[{ role, label, path }]`, home first) and `user.homePath`. After sign-in, redirect to `homePath`. Paths: `/admin`, `/management`, `/finance`, `/admissions`, `/tutor`, `/dashboard`. If `portals.length > 1`, show a portal switcher in the navbar ("Finance · Admissions"). Hide any menu item whose permission the user lacks rather than letting it 403.

**Portal shells (this task)**: one page per office role, reusing the admin console's existing components, showing only what that role may open:
- `/finance`: payment ledger with export, record payment, refunds, revenue chart (from `/analytics`).
- `/admissions`: pending approvals, leads, welcome calls, QR campaigns, tutor applications, student list.
- `/management`: the analytics dashboard, placements and reviews (read-only), and the audit log.
- A signed-in person without that portal's role gets "You don't have access to this portal" with a link to their `homePath`. The full Phase 2 versions (fee plans, debtors, receipts, targets, weekly report) come next; this is the shell.

**Staff & Access (admin)**: `GET /api/admin/staff` now includes office staff and returns `roles` and `roleLabels`. Invite form roles: Tutor, Admin, Finance, Admissions, Management (`POST /api/admin/staff/invites { email, role }`; inviting existing staff adds the role). Role editor: main-role select + extra-role checkboxes (Tutor, Finance, Admissions, Management) → `POST /api/admin/staff/:id/role { role, extraRoles }`. Errors come back in `error`. Changing someone's roles signs them out once.

**Audit log**: `GET /api/admin/audit?targetType=&targetId=&action=&before=<ISO>&limit=50` → `{ events: [{ id, actorName, action, targetType, targetId, summary, createdAt }], hasMore }` (newest first; load more with `before` = the last `createdAt`). Show it in the management portal and in admin Settings → "Audit log", as a list: time, who, summary. Actions so far: `payment.recorded`, `payment.refunded`, `payment.refunded_excess`, `enrollment.approved`, `enrollment.status_changed`, `enrollment.second_chance`, `course.created`, `course.status_changed`, `settings.changed`, `staff.invited`, `staff.roles_changed`, `staff.deactivated`, `staff.reactivated`, `staff.2fa_reset`.

### Copilot roles review

Reviewed `origin/claude/roles-permissions` at `2c1ad31`. No runtime behavior was changed; only backend regression tests and this review note were added.

**Verified:** Admin handlers in `backend/src/routes/admin.ts` and related tutor-application, graduate and course-tutor routes were checked against `backend/src/lib/permissions.ts`. Office permissions are scoped to the listed finance/admissions/management operations; grading and attendance-management handlers use Tutor/Admin checks. `GET /api/attendance/live` is an exception: an office-role account with a paid enrollment can see its meeting and recording links (finding below). Session role/extra-role values are reloaded from the database in `backend/src/lib/api-auth.ts` on each request. The role editor rejects Admin as an extra role and protects sequential last-admin changes; invites create/promote/add roles as intended, including making an Admin invite the main role.

**Problems for the backend owner (runtime fixes are outside this review lane):**

| File:line | Finding | Suggested fix |
|---|---|---|
| `backend/src/routes/attendance.ts:85-130` | `/api/attendance/live` treats every authenticated non-Tutor/Admin as a student. An office-role account with a paid enrollment can retrieve live-session meeting and recording URLs. | Restrict this endpoint to explicit Student or Tutor/Admin roles; deny office-only role sets and test with an enrolled Finance, Admissions and Management account. |
| `backend/src/routes/lms.ts:320,359,431` | Progress, quiz-attempt and submission routes enforce paid/confirmed enrollment only when the main role is `STUDENT`. Office-role accounts therefore bypass the enrollment checks and can write learning state without enrollment. | Apply the enrollment gate to non-teaching users (rather than only `STUDENT`); explicitly define whether an office account with Tutor as an extra role is exempt. |
| `backend/src/routes/admin.ts:1184,1278,1343`; `backend/src/lib/audit.ts:33-46` | Second-chance and refund events store the entire request body in audit details, and the audit API returns those details. Arbitrary submitted fields or free-text reason can persist sensitive values and expose them to audit readers. | Store an explicit allowlist of non-secret fields and return an explicit response projection; add a canary test for both persistence and API output. |
| `backend/src/routes/staff-invites.ts:76` | Accepting a second role for existing staff updates `extraRoles` without incrementing `tokenVersion`; their existing sessions stay active, unlike changes made through the role editor. Acceptance also has no role-change audit event. | Invalidate existing sessions on role-changing invite acceptance and audit the resulting role change; test both effects. |
| `backend/src/routes/admin.ts:1488-1500` | Revoking a staff invite is not audited, although invite/staff changes are part of the audit scope. | Record a `staff.invite_revoked` audit event with the actor and invite ID, without the raw token. |
| `backend/src/routes/admin.ts:1403-1411,1526-1533` | Potential race: last-admin protection checks the active-admin count separately from the write. A coordinated pair of concurrent changes could pass both checks; this was not reproduced in ordinary integration tests. | Make the invariant atomic (transaction/lock or equivalent) and add a deterministic concurrency test. |
| `backend/src/lib/audit.ts:16-29` | Audit write failures are logged and swallowed, so a money/role action may succeed without its required audit event. | Decide whether critical mutations must fail/rollback when audit persistence fails; otherwise expose failed audit writes to operations and test the policy. |
| `backend/src/routes/lms.ts:33-56,488` | Some teaching checks use only `session.role`, while `isStaff()` uses main plus extra roles. An account with an office main role and explicit Tutor extra role may get inconsistent access to teaching features. | Align teaching gates on the central role-union helper and test the chosen office+Tutor policy. |

**Regression coverage added:** expected-failure tests expose office-role access to live meeting links, the three learning-write enrollment bypasses, invite acceptance session/audit gap, missing invite-revocation auditing, and audit-body secret leakage. Passing tests cover office-only role combinations being denied attendance management and unreleased lesson videos. Expected failures remain visible until the owner fixes the runtime code.

**Claude's fixes (all 8 findings):**
1. `/api/attendance/live`: office-only accounts get 403. New `isLearner()` in `lib/api-auth.ts`. Rule: learning features are for students and teaching staff (Tutor/Admin, main or extra role).
2. LMS progress, quiz attempts and submissions: anyone who isn't teaching staff must be a student *and* enrolled.
3. Audit details are an allow-list: second chance → `targetCohortId`; refund → `amount`, `reason` (max 300 chars); refund-excess → none. `listAudit` returns an explicit field list (no `actorId`).
4. Invite acceptance that changes roles bumps `tokenVersion` and writes `staff.roles_changed`. A brand-new account writes `staff.joined`.
5. Revoking an invite writes `staff.invite_revoked` (email + role, never the token).
6. Last-admin checks (role change, deactivate) run inside a transaction holding `pg_advisory_xact_lock`, so concurrent demotions are serialized. No integration test: it would deactivate admins that other test files use in parallel.
7. Audit write failures: policy is to *not* undo the action (a refund or payment has already happened), but log `AUDIT_WRITE_FAILED` with action/target/actor for the Render logs.
8. LMS teaching checks use `isStaff()` (main + extra roles). An office account with Tutor as an extra role can teach. Test added.

Copilot's `it.fails` tests are now normal tests. Backend: 22 files, 152 tests pass.

**Verification:** Backend `npm install`, `npx prisma generate`, `npx prisma migrate deploy` (isolated local PostgreSQL test DB only), and `npx tsc --noEmit` passed. Full `npm test -- --maxWorkers=1 --reporter=dot` passed: 22 files, 146 tests passed, 5 expected failures for the documented gaps. The initial install was blocked by an incomplete `jiti` package; a clean backend `npm ci --ignore-scripts` repaired dependencies before rerunning `npm install`. npm reported 3 high-severity dependency advisories; they were not audited as part of this roles review. Root `npm run lint` is blocked by a missing `eslint-plugin-react-hooks` runtime file; backend has no `lint` script.

### Vibrant photos brief (Antigravity)
The site has two photos. Replace template graphics with bright, real-looking photos of young Africans learning tech, without misleading anyone.
- Source only from **Unsplash** or **Pexels** (free for commercial use, no attribution required). Record each photo's page URL and photographer in `public/images/CREDITS.md`.
- What to show: students at laptops coding or designing, small groups working together, a tutor helping at a desk, a bright classroom or lab, a graduation or certificate moment. Prefer Nigerian/West African settings; avoid obviously foreign signage, uniforms or snow.
- Never caption or imply they are BEMS students or BEMS premises ("our students", "our lab"). Describe the scene ("Students working on a web project"). Real BEMS photos replace these after the photo shoot.
- Where: home hero and the sections below it, course cards and course pages (one per track that matches the subject), Become a Tutor hero, login/welcome side panels, empty states.
- Performance: `next/image` with `sizes`, WebP, hero ≤ 200 KB and others ≤ 120 KB at 1600 px wide, `alt` text that describes the scene, no layout shift. Keep text readable over photos (an overlay where text sits on an image).
- Check at 375 px and desktop; run the Vercel-style build (`npx next build`, Turbopack) before handing over.

### Become a Tutor: API and page content (Claude Code → Antigravity)
Branch `claude/tutor-applications`. Every line on `/become-instructor` today is template placeholder text ("Satisfied conveying a dependent contented he gentleman…"), and the steps describe a course marketplace ("Add your Course", "Start Earning Money"). BEMS doesn't work like that: it hires tutors to teach its own four courses. The content below uses only facts from the PRD (§7 Tracks, Tutors & Delivery; §5 graduates return as teaching assistants). Items marked **[owner to confirm]** need the owner's yes before they go live; until then use the safe wording given.

**API**
- `POST /api/tutor-applications` (no sign-in) `{ name, email, phone, track, teachingMode, experience, portfolioUrl?, website }` → 201 `{ ok, id }`.
  - `track`: a course id from the catalogue (`ai-automation`, `web-dev`, `product-design`, `cybersecurity`) or `"other"`.
  - `teachingMode`: `IN_PERSON` | `ONLINE` | `EITHER`.
  - `experience`: 30 to 3,000 characters. `portfolioUrl`: optional, https only.
  - `website` is a hidden honeypot: render it off-screen with `tabIndex={-1}` and `autoComplete="off"`, and leave it empty. Bots fill it in and are dropped silently.
  - Errors return 400 `{ error }` with a sentence to show under the form, and 429 after 5 applications an hour from one connection.
  - The applicant gets a confirmation email; admins get an in-app notification and an email.
- Admin: `GET /api/tutor-applications?status=` → `{ applications: [{ id, name, email, phone, track, trackTitle, teachingMode, teachingModeLabel, experience, portfolioUrl, status, staffNotes, createdAt }], counts: { NEW, CONTACTED, INTERVIEW, HIRED, DECLINED } }`. `PATCH /api/tutor-applications/:id { status?, staffNotes? }`.

**Page content** (mobile first; keep the existing illustrations if they fit, but remove anything that implies a marketplace or course uploads)
- Page title (metadata): "Teach at BEMS". Description: "Teach a tech course at BEMS Institute of Technology in Umuahia or online. See what tutors do and apply."
- Hero, heading: **Teach tech at BEMS**. Text: "BEMS FutureSkills Accelerator trains people in Umuahia and online until they're ready for work. We're looking for practitioners who can teach a small class, mark real projects and help students get hired." Button: "Apply to teach" (scrolls to the form).
- **Now recruiting**: "Cybersecurity tutor: lead our 3-month Cybersecurity course, ending in a security check-up report each student can show employers." Under it: "Teach AI & Automation, Web Development or Product Design? We welcome applications for future cohorts and teaching support too." **[owner to confirm** that the Cybersecurity role is still open before launch; if it's filled, drop this block and keep the second line.**]**
- **What a BEMS tutor does** (4 short cards):
  1. *Teach live classes*: 2–3 classes a week, in person at our Umuahia lab and online.
  2. *Mark small projects*: students build something every 2–3 weeks; you give feedback they can act on.
  3. *Guide a final project*: every course ends with real work a student can show an employer.
  4. *Step in early*: your tutor dashboard shows who's falling behind, so you can help before they drop out.
- **The four courses** (a simple table or cards, 3 months each): AI & Automation, 2 classes a week, final project "a working AI or automation mini-tool"; Web Development, 3 a week, "a live website anyone can visit"; Product Design (UI/UX), 3 a week, "a full design case study"; Cybersecurity, schedule set with the tutor, "a security check-up report".
- **Who we're looking for**: real working experience in the subject (a portfolio, past projects or a current role); able to explain things clearly to beginners; available for a full 3-month cohort; for in-person classes, able to be at our Umuahia lab on class days. **[owner to confirm** these requirements.**]**
- **How to apply** (3 steps): 1. Fill in the form below. 2. We'll call you to talk about your experience and the course. 3. If it's a fit, we agree pay and schedule, and you start with the next cohort. **[owner to confirm** whether there's a teaching demo; if so add "2b. Give a short teaching demo".**]**
- **Pay**: "This is a paid role. We'll talk through pay and schedule on the call." Don't show figures: the PRD still has "BEMS to confirm pay per tutor per month".
- **BEMS graduates**: "Finished a BEMS course? Our best graduates can come back as paid teaching assistants." (PRD §5). Link "See our courses" → `/courses`.
- **Form** heading "Apply to teach". Fields: Full name; Email; Phone (WhatsApp if possible); Course you'd like to teach (select: the four courses + "Something else"); How you'd like to teach (In person in Umuahia / Online / Either); Your experience (textarea, placeholder "What have you built or taught? Where do you work now?"); Portfolio or LinkedIn link (optional); the hidden `website` field. Button "Send application", disabled while sending.
  - Success state: "Thanks, {first name}. Your application has arrived, and we've emailed you a copy. We'll be in touch if your experience matches what we need."
  - Show the API's `error` text on failure; never show success unless the API returned 201.
- Remove: the "Instructor Dashboard / You can be your guiding star" block, the "Create Account / Add your Course / Start Earning Money" steps, the "Instructor Role / Start with Course" tabs and every placeholder paragraph.

**Admin**: Settings → "Tutor applications" sub-tab (next to Course tutors): status filter chips with counts, newest first. Each card shows name, course, teaching mode, date, experience (expandable), portfolio link, Email / WhatsApp buttons (`buildWhatsAppLink` from `src/lib/whatsapp.ts`), a status dropdown and a notes box that saves on blur. When someone is hired, a hint: "Invite them as an Instructor in Staff & Access, then assign their course in Course tutors."

### My Space Phase 4 API (Claude Code → Antigravity)
Branch `claude/my-space-phase4`. All new endpoints; nothing existing changed shape (the one addition is `profile.shareWithTutor`).

**1. Public portfolio** (student opt-in; my pick for the headline feature)
- Settings: `GET /api/lms/my-space/portfolio` → `{ enabled, handle, headline, showScores, suggestedHandle, url, canEnable, preview }`. `preview` has exactly what the public sees.
- Save: `PATCH /api/lms/my-space/portfolio { handle?, headline?, showScores?, enabled? }`. Handle: 3–30 lowercase letters, numbers and single hyphens (input is lowercased). Errors come back in `error` ready to show: 400 bad or reserved handle, 409 "That address is taken", 403 "Your public page opens once your registration is confirmed" (`canEnable: false` until then, so disable the switch with that line under it). `enabled: true` needs a handle, so the first save can send both.
- Public: `GET /api/portfolio/:handle` (no sign-in) → `{ portfolio: { handle, headline, name, avatarUrl, tracks: [{ title, slug, color, status: "IN_PROGRESS" | "COMPLETED" }], badges: [{ id, title, description, icon, earnedAt }] (earned only), projects: [{ title, type, courseTitle, githubUrl, liveDemoUrl, score (null unless showScores), gradedAt }] (graded only), certificates: [{ certNumber, courseTitle, gradeTitle, issuedAt, href }] } }`. Off, unknown and deactivated all return 404 "This page isn't available."
- Page `src/app/u/[handle]/page.tsx`: name, headline, track chips in course colours, badge grid, project cards (GitHub / Live demo buttons only when the link isn't null), certificates linking to `href` (the existing verify page), a "Learn with BEMS" call to action to `/courses`. Server-render it with `generateMetadata` (title "Ada Obi · BEMS Institute", description from the headline) so shared links preview well on WhatsApp/LinkedIn. Mobile first (375px). Treat everything as untrusted text (React escapes it; don't use `dangerouslySetInnerHTML`).
- Dashboard card "Your public page": address field with `www.bemsinstitute.com/u/` prefix (prefill `suggestedHandle`), headline (120 max), "Show my project scores" switch, the on/off switch, Copy link + Share to WhatsApp (`https://wa.me/?text=` + url) once on, and the preview. Plain line: "Only your name, headline, badges, graded projects and certificates are shown. Your email, phone, goals and feedback never are."

**2. Lesson notes and bookmarks** (private to the student)
- Notes: `GET /api/lms/notes/:lessonId` → `{ note: { body, updatedAt } | null }`; `PUT /api/lms/notes/:lessonId { body }` saves (empty deletes, 5,000 characters max); `GET /api/lms/notes` → `{ notes: [{ lessonId, lessonTitle, moduleTitle, courseTitle, courseSlug, href, body, updatedAt }] }` (newest first; `href` null if they can no longer open it). 404 if the lesson isn't one they can open.
- Bookmarks: `GET /api/lms/bookmarks` → `{ bookmarks: [{ id, kind: "LESSON" | "LINK", title, url, lessonId, lessonTitle, courseTitle, href, createdAt }] }`; `POST /api/lms/bookmarks { lessonId }` or `{ url, title }` (https links only) → 201 `{ bookmark }` (saving twice returns the same one); `DELETE /api/lms/bookmarks/:id`.
- Lesson page: a "My notes" panel (autosave about 1 s after typing stops, "Saved" status, works on mobile as a bottom sheet) and a bookmark toggle by the lesson title. Dashboard: a "Notes & saved" section with two tabs (notes grouped by course, bookmarks with an "Add a link" form).

**3. Reminders**
- Settings: `GET /api/lms/reminders` → `{ classes, goal, streak, whatsapp, push: { publicKey, devices }, whatsappAvailable, phoneOnFile }`; `PATCH /api/lms/reminders { classes?, goal?, streak?, whatsapp? }` (booleans; `whatsapp: true` with no phone → 400 "Add your phone number in your account settings first.").
- What gets sent: "Class starts at 4:00 pm" (about 1 hour before a live class), "You're 1 lesson from your weekly goal" (Thu–Sun evenings), "Keep your 4-day streak going" (7–10 pm if not studied today). Always as an in-app notification; also push on every allowed browser; WhatsApp only for class and goal reminders, only if opted in.
- Push: `push.publicKey` is null until the server keys are set; hide the "Allow notifications" button then. When set: use the existing `/sw.js` registration (`navigator.serviceWorker.ready`), `pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey })`, send `POST /api/lms/push/subscribe` with `subscription.toJSON()` (`{ endpoint, keys: { p256dh, auth } }`); "Turn off on this device" → unsubscribe in the browser + `POST /api/lms/push/unsubscribe { endpoint }`. Only ask after the student taps the button (never on page load). On iPhone, push works only after "Add to Home Screen", so show that hint on iOS Safari.
- `public/sw.js` already exists (offline cache, registered in `layout.tsx`): add handlers there. On `push`, show `{ title, body, tag }` from the JSON payload with the BEMS icon; on `notificationclick`, focus or open `data.url` (a site path; default `/dashboard`).
- Dashboard "Reminders" card: three switches (Class reminders, Weekly goal nudge, Streak nudge), the push button with this device's state, and a WhatsApp switch shown only when `whatsappAvailable` (disabled with the phone hint when `!phoneOnFile`).

**4. Tutor view** (staff only)
- `GET /api/instructor/students?courseId=` → `{ courses: [{ id, title, slug, color }], students: [...], summary: { total, needsAttention } }`. Admins see every course; a tutor only the courses an admin assigned them (none until assigned, which shows an empty state "An admin hasn't assigned you a course yet."). 403 for a course they don't teach.
- Each student: `{ userId, name, avatarUrl, courseId, courseTitle, cohortName, deliveryMode, status, goal: { goalType, goalLabel, goal, experienceLevel, weeklyHours } | null, progress: { completed, total, percent }, currentLesson: { title, moduleTitle } | null, lastActiveAt, streakDays, week: { minutesStudied, goalMinutes }, projects: { submitted, awaitingGrade, latestScore }, quiz: { attempts, latestScore }, flags: [{ kind, label }], needsAttention }`. Sorted with those needing attention first. Flag kinds: `NOT_STARTED`, `INACTIVE`, `BEHIND_GOAL`, `LOW_QUIZ`, `RESUBMIT`, `WEAK_TOPICS`; show `label` as-is. `goal` is null when the student doesn't share it: show "Not shared".
- `GET /api/instructor/students/:userId?courseId=` → `{ student: { ...row, contact: { email, phone }, modules: [{ title, completed, total, status }], recentActivity: [{ type, label, lessonTitle, at }], quizAttempts: [{ quizTitle, score, passed, at }], submissions: [{ id, title, type, status, score, githubUrl, liveDemoUrl, submittedAt, gradedAt }] } }`.
- Page `src/app/tutor/page.tsx` (staff only; link it from the admin console and from the dashboard for INSTRUCTOR users): course filter, "Needs attention (n)" / "All" tabs, a card or table row per student with progress bar, last active ("3 days ago"), streak, flags as chips; tapping opens the detail (journey, activity, quizzes, projects with links, and WhatsApp/email buttons from `contact`).
- Admin, Settings → "Course tutors": `GET /api/instructor/course-tutors` → `{ courses: [{ id, title, catalogueTutor, tutors: [{ id, name, email }] }], staff: [{ id, name, email, role }] }`; `PUT /api/instructor/course-tutors/:courseId { userIds }` replaces the list (staff accounts only, else 400). A multi-select per course.

**5. Privacy copy (needed for the tutor view)**
- New `profile.shareWithTutor` (`PATCH /api/lms/my-space/profile { shareWithTutor }`). New students default to sharing; everyone who signed up before today was set to not sharing, because they were told "Only you (and your AI tutor) see this".
- Welcome setup line → "Your tutor and your AI tutor see your goal, level and weekly time, to help you. Your reason for joining stays private." with a "Share with my tutor" switch (on). Same switch in the dashboard Preferences card, replacing "Only you (and your AI tutor) see your goals and weekly pace."

#### Phase 4 QA (Claude Code, 2026-11-24)

Merged `antigravity/my-space-phase4-ui` and Copilot's review into `claude/my-space-phase4` (PR #2). Backend 126/126; frontend `tsc` and `next build` OK. Browser-checked at 375px and 1366px against a local backend:
- the public page saves, shows only public data and hides unsafe links;
- notes autosave (a tab on desktop, a bottom sheet on mobile);
- bookmarks and the reminder switches save;
- the tutor list, flags, detail view and contact buttons work;
- admin Course tutors works;
- no page errors and no horizontal scroll.

Fixes in QA:
- Push sign-up only accepts the browsers' push services (Copilot's SSRF finding), and the address is checked again before each send.
- Project links must be https web addresses when submitted, and the tutor view filters out old unsafe ones (a `javascript:` "Demo" link was showing in the tutor detail).
- WhatsApp buttons turn local numbers (0803…) into 234… (`src/lib/whatsapp.ts`), because `wa.me/0803…` doesn't open a chat. This also fixes admin's existing student WhatsApp buttons.
- `/u/[handle]`: share-preview (Open Graph) tags, no duplicate site name in the title, and not-found pages aren't indexed. The root layout has `metadataBase` (www.bemsinstitute.com, or `NEXT_PUBLIC_SITE_URL`).

Left for Antigravity (not blocking):
- The new files add a few "setState in an effect" lint errors, the same pattern as the existing pages.
- The portfolio address box is narrow at 375px.

### My Space Phase 3 API (Claude Code → Antigravity)
All additive on `GET /api/lms/my-space`.

**Appearance** (`appearance: { accentColor, accentHex, banner }`, defaults filled in: purple / aurora):
- Accents: `purple #9C3FB5` (default), `indigo #4F46E5`, `blue #2563EB`, `teal #0B7F75`, `green #23803F`, `amber #A85F00`, `rose #C2185B`. All have 4.5:1+ contrast with white text, so buttons/chips with white text are fine.
- Banners: `aurora`, `circuit`, `sunrise`, `midnight`, `lagoon`, `plain`. You design them (CSS gradients/patterns, no images needed); keep the name text readable on each.
- Save: `PATCH /api/lms/my-space/profile { accentColor: "teal", banner: "lagoon" }`; `null` resets to default; anything else → 400.
- Apply `accentHex` (e.g. a CSS variable `--space-accent` on the dashboard and the signed-in home panel) to the header, progress ring, roadmap "done" steps, streak strip and primary buttons. Banner = the dashboard header background. Brand chrome (navbar, footer) stays BEMS purple.
- "Make it yours" picker on the dashboard (Preferences card or a button on the banner): colour swatches with names (not colour alone, for colour-blind users) and banner thumbnails, live preview, Save.

**Badges** (`badges: [{ id, title, description, icon, earned, earnedAt, isNew }]`, always all 12, staff get `[]`):
- First Step, Module Master, Halfway There, All Lessons Done, On a Roll (3-day streak), Week Warrior (7-day), Goal Getter (weekly goal once), Consistency Champ (3 weeks in a row), Shipped It (first project), Top Marks (85+ project), Quiz Ace (100% quiz), Certified. `icon` is a lucide icon name hint.
- Badge shelf on the dashboard: earned ones in the accent colour with the date; locked ones greyed with `description` as "how to earn it". Show "4 of 12 badges".
- Celebration: when any badge has `isNew`, show a short, dismissible celebration (badge pops in; motion system, nothing for reduced motion beyond a fade), then call `POST /api/lms/my-space/badges/seen` so it doesn't repeat. Each badge also arrives as a notification "Badge earned: …".
- Badges are private to the student for now (no leaderboard/public profile).

#### Phase 3 QA (Claude Code, 2026-11-16)

Merged `antigravity/my-space-phase3-ui` (bbc230a) and Codex's test (00e053a). Backend 108/108; build OK. Browser-checked at 375px and 1366px with reduced motion on: the picker saves and resets (named swatches, `aria-pressed`, live preview), the teal look reaches the dashboard and signed-in home, the shelf shows "3 of 12", no page errors, no horizontal scroll.

Fixes in QA:
- The celebration moved to the top of the dashboard. It sat below the roadmap on mobile, but badges are marked seen on load, so students missed it.
- With several new badges, the line under the titles no longer shows only the first badge's description.
- Picker drafts are seeded when it opens instead of in an effect (lint).

### My Space Phase 2 API (Claude Code → Antigravity)
All additive on `GET /api/lms/my-space` (Phase 1 fields unchanged).

**Roadmap**: each `courses[i].roadmap`:
```
{ modules:  [{ title, completed, total, status: "DONE" | "CURRENT" | "UPCOMING" }],
  projects: [{ id, title, type: "MILESTONE" | "CAPSTONE", status: "NOT_SUBMITTED" | "SUBMITTED" | "GRADED" | "RESUBMISSION_REQUESTED", score, href }],
  certificate: null | { certNumber, gradeTitle, issuedAt, href } }
```
Show it as one vertical journey on the dashboard (and the course page): modules, then milestone projects, then the capstone, then the certificate at the end. Done steps lit in the course colour with a check, CURRENT pulsing gently (motion system, respects reduced motion), upcoming muted. Certificate step: locked "Your certificate" until `certificate` is set, then a link to `href`. `href` on projects is null until confirmed.

**Streaks**:
- `week.days`: 7 items Monday → Sunday (Lagos) `{ date, active, minutes, isToday, isFuture }`. Show a small M T W T F S S strip under the weekly ring: filled = studied, outlined = missed, faded = future, today ringed.
- `streaks: { days, studiedToday, weeksOnTarget }`. `streak` (number) still = `streaks.days`. Copy: "🔥 4-day streak"; if `!studiedToday && days > 0`: "Study today to keep your 4-day streak". `weeksOnTarget > 1`: "3 weeks in a row on target".
- "Studied" = finished a lesson, a quiz, practice question, submitted a project, or used the AI tutor that day.

**Weekly recap email**: `profile.weeklyRecapEmail` (default true). Toggle on the dashboard (a small "Weekly progress email" switch in a Preferences card, with the welcome answers editable there too) → `PATCH /api/lms/my-space/profile { weeklyRecapEmail: false }`. Sundays 18:00 every confirmed student gets an in-app notification "Your week at BEMS"; the email only if the switch is on.

**Admin**: in Settings → General (under the community link), button "Send weekly recaps now" → `POST /api/admin/recaps/send` → `{ sent, emailed }` ("Sent to 12 students, 9 by email"). Note under it: "Sent automatically every Sunday at 6 pm. Each student gets each week's recap once."

**AI tutor**: nothing to change in the UI; the tutor now knows the student's first name, goal, level and current lesson. Add to the welcome setup's "Only you see this" line: "Only you (and your AI tutor) see this".

### My Space API, Phase 1 (Claude Code → Antigravity)
Goal (from the owner): the student should feel they are in their own space. Use their name, their goal, their tutor, their class type and their progress everywhere it fits; never placeholder people or numbers.

**`GET /api/lms/my-space`** (signed in; 401 otherwise). Load it on the dashboard and the signed-in home page.
```
{ firstName: "Ada", greeting: "Good morning",          // Lagos time
  onboarded: false,                                    // false → show the welcome setup (staff: always true)
  profile: null | { goalType, goal, experienceLevel, weeklyHours, motivation, onboardedAt },
  courses: [{ enrollmentId, courseId, slug, title, color,
    tutor: "Mr. Victor", tutorRole,                     // one tutor per track
    deliveryMode: "PHYSICAL_LAB" | "VIRTUAL_ZOOM", hasAccess,
    cohort: null | { name, startDate, endDate, phase: "BEFORE_START"|"IN_PROGRESS"|"FINISHED", daysToStart, daysToEnd },
    progress: { completed, total, percent },
    nextLesson: null | { id, title, moduleTitle, href },        // null until confirmed, or when finished
    nextLiveSession: null | { title, type, scheduledAt, meetingUrl }, // confirmed only
    latestFeedback: null | { assignmentTitle, score, feedback, gradedBy, gradedAt } }],
  week: { startsAt, lessonsCompleted, minutesStudied, goalMinutes, percentOfGoal },  // goal null until weeklyHours set
  streak: 3, communityUrl }
```

**`PATCH /api/lms/my-space/profile`**: any subset of
- `goalType`: `JOB` "Get a tech job" · `FREELANCE` "Freelance / earn on my own" · `OWN_PRODUCT` "Build my own product or business" · `UPSKILL` "Grow in my current job" · `OTHER`
- `goal`: their own words, max 160 chars, e.g. "Build websites for shops in Umuahia"
- `experienceLevel`: `BEGINNER` | `INTERMEDIATE` | `ADVANCED`
- `weeklyHours`: whole number 1–60
- `motivation`: "Why did you join BEMS?", max 280 chars

Returns `{ profile }`; `400 { error }` with a message to show. `onboarded` becomes true once goalType, experienceLevel and weeklyHours are all set. These answers are private (classmates never see them); the public class goal is still `PATCH /api/lms/my-goal`.

**UI, Phase 1:**
1. **Welcome setup** (`/welcome`, or a full-screen step): after sign-in, students with `onboarded: false` see 4 short steps (goal + their own words, experience, weekly hours, why they joined). Friendly, one question per screen on phones, "Skip for now" (ask again next sign-in, not every page). Ends on "Your space is ready, Ada" → dashboard.
2. **Dashboard header**: "{greeting}, {firstName}", their track, "Your tutor: {tutor}", class type ("Physical, BEMS lab, Umuahia" / "Virtual, live online"), cohort countdown ("Class starts in 5 days" / "Week 3 · 41 days to graduation"), and their goal quoted back ("You're here to: Build websites for shops in Umuahia").
3. **Continue where you left off**: big card linking to `nextLesson.href` ("Module 2 · Flexbox layouts"), with the course progress bar and the weekly ring "{minutesStudied} of {goalMinutes} min this week". Not confirmed yet → "Your space opens when admissions confirms your registration". Finished → certificate/capstone prompt.
4. **Next class + latest feedback** cards from `nextLiveSession` (Join button only when `meetingUrl`) and `latestFeedback` ("Mr. Victor: Clean layout. 88/100").
5. **Signed-in home page**: a signed-in student landing on `/` sees a personal "Welcome back, Ada" panel (continue lesson, next class) in place of the marketing hero; visitors and staff see the normal page.
6. **Fix**: the dashboard profile header overlaps the avatar at 375px.

### WhatsApp community + class type API (Claude Code → Antigravity)
**Class type at registration** (`src/app/subscriptions/page.tsx`): before payment, the student picks **Physical class (BEMS lab, Umuahia)** or **Virtual class (live online)**. No default: they must choose. Send it as `deliveryMode: "PHYSICAL_LAB" | "VIRTUAL_ZOOM"` in BOTH `POST /api/payments/init` and `POST /api/lms/enroll` (the server already stores it; without it everyone was recorded as physical). `GET /api/lms/me` now returns `deliveryMode` on each enrollment: show it on the dashboard ("Class: Virtual").

**Community button** (dashboard): `GET /api/lms/me` returns `communityUrl` (a `https://chat.whatsapp.com/...` link) only when the student has a confirmed registration, else `null`. When set, show a prominent green "Join the WhatsApp community" button (opens in a new tab) with a line like "Chat with your instructor and classmates". Don't render or log the link anywhere else.

**Settings > General** (admin):
- `GET/PATCH /api/admin/settings/general` now include `whatsappCommunityUrl`. Field label "WhatsApp community invite link", placeholder `https://chat.whatsapp.com/...`. Empty clears it. `400` with a message if it isn't a WhatsApp invite link.
- Button "Send link to confirmed students" → `POST /api/admin/settings/community/send-pending` → `{ sent }` ("Sent to 12 students"). For students confirmed before the link was set; each student only ever gets it once. `400` if no link is saved.
- Note under the field: "Each student gets this link automatically (email + notification) when their registration is confirmed."


## Codex motion QA (2026-11-14)

Compared `origin/main` at `c4cf776` with `origin/antigravity/motion-pages` at `d538b9c` (includes Antigravity's Hero fix). Built and served both locally with `npx next build --webpack` / `npx next start`; both builds passed. The motion build initially retried Google Fonts requests with `ECONNRESET` for about 3.7 minutes, then passed. The main build passed in about 20 seconds.

### Limited first-response check (not Lighthouse)

`curl --limit-rate 50k` requests (about 400 kbit/s down, without simulated latency, browser parsing, JS, CSS, image or API throttling) against local production servers. All requests returned HTTP 200 and the checked first-screen marker was present. These numbers are document transfer measurements only; they are not browser-level Slow 3G results.

| Page | Main bytes | Main TTFB / total (s) | Motion bytes | Motion TTFB / total (s) | Initial text |
|---|---:|---:|---:|---:|---|
| Home | 124,055 | 0.103 / 2.508 | 125,352 | 0.172 / 2.596 | “Earn Anywhere” present in both |
| Courses | 87,526 | 0.031 / 1.732 | 87,499 | 0.036 / 1.731 | BEMS cohort heading present in both |
| Subscriptions | 10,016 | 0.024 / 0.025 | 10,185 | 0.032 / 0.033 | “Loading subscription plans…” present in both |

### Requested browser checks

| Check | Main | Motion branch | Result |
|---|---|---|---|
| Lighthouse mobile Performance: home / courses / subscriptions | N/A | N/A | Could not run: browser automation host unavailable and Lighthouse CLI was neither installed nor cached; npm registry invocation stalled. No scores are claimed. |
| Lighthouse CLS: home / courses / subscriptions | N/A | N/A | Same limitation; requires browser instrumentation. |
| Reduced-motion runtime at mobile viewport | N/A | N/A | Could not emulate in browser. Static review: reveal hiding CSS is inside `prefers-reduced-motion: no-preference`; `MotionProvider` returns before adding `motion-ready` when reduction is enabled; Hero entrance keyframes are also no-preference only. No stuck-hidden path found by inspection. |
| Real slow-3G first-screen rendering | N/A | N/A | Browser-level throttling unavailable. Limited HTML response check above found first-screen text in each response; it does not test hydration/render timing. |
| Physical/touch tap feedback at 375px | N/A | N/A | Could not test in browser/device. Static CSS review confirms `:active` feedback for `.m-lift` and `.m-press` on no-preference devices. |

### Handoff findings

- No motion-specific defect was confirmed in the requested checks. Keep the browser-only items open for Antigravity to verify in a browser that can access localhost.
- **Check with Antigravity/Claude:** `/subscriptions` server-renders “Loading subscription plans…” rather than the course/payment selector on both main and motion. It is not blank, but the available HTML-only probe cannot establish how long that placeholder remains while JS and API requests load on slow connections. Verify a useful nonblank fallback in a browser under real Slow 3G throttling.
- No UI or behavior files were changed by Codex; this entry records QA evidence and limitations only.

## Codex payment review (2026-11-14)

- **High — repeated checkout initialization can create duplicate live charges.** `backend/src/routes/payments.ts:75-79` always creates a new pending transaction for the current remaining balance. There is no per-enrollment reservation or invalidation of earlier pending references. If multiple checkout references are paid, sequential confirmation can credit beyond `totalDue`; concurrent confirmation can mark both ledger entries successful while a stale enrollment write records only one. Suggested owner fix: serialize/reserve the outstanding balance and make confirmation conditional/atomic per enrollment.
- **Medium — amount verification rounds away kobo differences.** `backend/src/lib/payment-ledger.ts:38-45` rounds the Paystack amount to whole naira before comparing. A charge up to 50 kobo below the expected amount can round up and be credited. Compare integer kobo exactly against `txn.amount * 100`.
- **Low — legacy enrollment endpoint reports free enrollment as unlocked.** `backend/src/routes/lms.ts:150,201-223` treats every non-`bank` payment method as `null`, creates an ACTIVE/PENDING enrollment, and sends a notification claiming classroom access is unlocked. The access guard still blocks course content while payment is PENDING, but the confirmation is false. Reject unsupported/missing payment methods or return a neutral pending response.

**Added:** `backend/src/__tests__/payment-flow.test.ts` covers failed and abandoned results, amount mismatch, duplicate success webhooks, and installment deposit followed by balance payment. No payment or registration behavior was changed.

**Checks:** root and backend TypeScript checks pass; focused ESLint on the new test file passes (with the repo's `pages` directory advisory). Root ESLint reports 34 errors / 61 warnings across existing files. `next build` failed in the Google Fonts Turbopack import after a fonts.gstatic.com request timed out. Backend Vitest was not run: its tests load database configuration and `cleanupTestData` deletes rows, and I could not establish that the configured database is disposable without opening protected environment files or risking the prohibited database actions.
## Done: production merge (Claude Code, 2026-11-14)

`main` @ `cabc99f` merges `antigravity/lms-core-upgrade`,
`claude/security-hardening`, `claude/registration-approval`,
`claude/admin-fixes` and `antigravity/admin-frontend-fixes`. Verified before
push: tsc (frontend + backend), 31/31 backend tests, `next build`. Render
deployed it (live 10:08 UTC). No schema changes.

Owner actions still open (Render, see Claude's notes): `PAYSTACK_SECRET_KEY` /
`PAYSTACK_PUBLIC_KEY` aren't set (card checkout fails), `EMAIL_FROM` is
Resend's test sender (students get no email until a domain is verified),
`RESEND_API_KEY` needs replacing, `ADMIN_ACCESS_CODE` to rotate after staff
onboarding.

## Production health check (Claude Code, 2026-11-13, read-only)

Live: https://bems-institute.vercel.app · API: https://bems-backend.onrender.com

OK:
- All main pages return 200; unknown routes 404. HTTPS + HSTS preload on.
- Vercel cache age (~6.1 days) matches `main`'s last commit (88d96b5,
  Nov 7) — production appears to be `main`. Not verified via the Vercel
  dashboard (no access from here).
- API CORS only allows the real site origin; other origins get no CORS headers.
- Public catalog hides quiz answers (`correctOption: -1`) and only exposes
  videos for free-preview lessons. Quizzes are graded server-side.
- Paystack: payment state comes from server-side verify by reference, never
  the client; webhook checks the HMAC-SHA512 signature over the raw body;
  amount mismatches are refused; re-processing is idempotent. Solid.
- No Paystack secret keys found in the homepage JS bundles.

Issues (owner to prioritise):
1. **Render cold start ~52s.** The free plan sleeps after 15 min idle, so the
   first visitor (often an applicant from an ad) waits ~1 minute for courses,
   login or checkout. Upgrade the Render plan before admissions campaigns.
   (Owner decision — costs money.)
2. **Placeholder lesson videos are live.** All 5 public preview lessons play
   MDN's demo clips (`interactive-examples.mdn.mozilla.net/.../flower.mp4`),
   not BEMS content. Replace them with real recordings, or hide the player.
3. **Missing security headers** on both the site and the API: no
   Content-Security-Policy, X-Frame-Options/frame-ancestors,
   X-Content-Type-Options, Referrer-Policy. The API also sends
   `X-Powered-By: Express`. Claude Code can add these (`next.config.ts`
   headers + `helmet` on Express) — needs care so it doesn't break the
   Paystack popup and YouTube/Vimeo embeds.
4. **No `robots.txt` or `sitemap.xml`** (both 404) — hurts search visibility
   for a public company site. Next.js can generate both (`app/robots.ts`,
   `app/sitemap.ts`).
5. Minor: webhook signature compare uses `===`; switch to
   `crypto.timingSafeEqual` (`backend/src/lib/paystack.ts:42`).

## Review: `antigravity/lms-core-upgrade` (Claude Code, 2026-11-13) — NOT ready to merge

Checked: the commit (81f38d9) matches GitHub `main` except for exactly the
10 intended files plus TASKS.md. Nothing dropped, no secrets or build output
committed. Lesson videos stay gated server-side (`lms-mappers.ts`). Good.

Blockers (must fix before a PR):
1. [x] **Fabricated certificates.** `LMS_CERTIFICATES` in `src/data/assessment-data.ts`
   seeded `certificates` state with made-up graduates. *Fixed:* Deleted `LMS_CERTIFICATES`; `certificates` state starts strictly as `[]` and only populates from real server DB records.
2. [x] **Certificates issued without grading.** In `submitAssignment`, offline/guest
   submissions auto-issued a certificate. *Fixed:* Removed all client-side certificate issuance. Certificates are strictly issued by the server when an instructor grades the capstone.
3. [x] **Silent fake success.** Fallbacks reported "SUBMITTED" when the server never saved anything. *Fixed:* Unauthenticated or network failures now throw explicit errors, retaining the student's inputs (GitHub/demo URLs, notes) in the form so work is never lost. Quiz guest attempts are explicitly watermarked as `Practice Mode (Unrecorded)`.
4. [x] **Full pipeline verification.** Verified in `C:\dev\bems` outside OneDrive: frontend `tsc` (0 errors), backend `tsc` (0 errors), Next.js `next build` (30/30 pages compiled cleanly, 0 errors).

Worth a second look (not blockers): the offline fallback catalog in
`LMSContext` — make sure sample courses/prices never show if the API is slow,
since wrong prices on a payment page are a real problem.

Environment (owner): this repo lives in OneDrive, and files are going missing —
a git pack file (main's tree is unreadable locally) and files inside
`node_modules` (`typescript/lib/_tsc.js`, `eslint-plugin-react-hooks`).
Recommend a fresh clone outside OneDrive (e.g. `C:\dev\bems`) and pushing the
branch from there.

## Up next

- **End-to-End Mobile Audit**: Test every core flow on 375px mobile viewport (Homepage, Courses, Classroom, Quiz, Capstone, Checkout, Verification).
- **Backend / CI Verification**: Run `npx tsc --noEmit` and `npm test` across root and `backend/`.
- **AI Tutor & Lab Integration**: Connect Claude's AI persona selector and speech readout with LMS lesson classroom drawer.

## Done (handoff notes)

### 2026-11-14: Saved Campaign QR Studio Builder & Dynamic Short URL Dispatch (Antigravity)
- **Claimed by**: Antigravity (Frontend)
- **Branch**: `antigravity/qr-campaign-builder` (off `origin/claude/qr-campaigns`)
- **What was built**:
  - **1. Backend Persistence**: Integrated `POST /api/admin/qr-campaigns` (displaying 400 error message as is per spec), `GET /api/admin/qr-campaigns`, and `PATCH /api/admin/qr-campaigns/:id` for inline destination updates and active/inactive state toggles.
  - **2. Dynamic Short URL QR Encoding**: Saved campaign QR canvas strictly encodes `campaign.shortUrl` (`/q/<code>`), never the raw target destination, ensuring physical banners and flyers can be dynamically re-pointed or switched off at any time.
  - **3. Admin-Only Gating**: Public visitors see the 7 official PRD flex banner presets (MOUAU Main Gate, Umuahia Town Center, LGA Secretariat, 4 course flyers) plus partner/ambassador contact guidance; full builder form, quick-pickers, color palette, and live campaign gallery render strictly for administrators (`useLMS().user.role === 'ADMIN'`).
  - **4. Zero Fake Partnerships / Neutral Placeholders**: Removed all placeholder organizations/churches/ambassadors (Assemblies of God, St. Michael's Catholic, Winners Chapel, RCF, named ambassadors); starts with an empty list from the DB and neutral placeholder `"e.g. Youth seminar, March"`.
  - **5. Destination Quick-Pickers & Color Palette**: Preserved 8 one-click course and catalog chips and 5 high-contrast brand QR colors (Royal Purple, Deep Navy, Forest Emerald, Crimson Red, BEMS Amber).
  - **6. Actions**: Download PNG, Copy shortlink, Single QR 300 DPI Print Sheet modal, inline Target edit, and instant switch-off.
- **Verification**:
  - Frontend TypeScript (`tsc -p tsconfig.json --noEmit`): 0 errors.
  - ESLint (`npx eslint src/app/qr-studio/page.tsx`): 0 errors.
  - Next.js Build (`next build`): 32/32 routes compiled cleanly.
  - Mobile responsiveness: Verified clean responsive grid wrapping down to 375px mobile viewport.

### 2026-11-14: Admin Refund Excess Overpayment Button & Auth Test Limiter Fix (Antigravity)
- **Claimed by**: Antigravity (Frontend)
- **Branch**: `antigravity/refund-excess-button` (off `main`)
- **What was built**:
  - **1. Student Table "Refund excess" Button** (`src/app/admin/page.tsx`):
    - Added dedicated "Refund excess" button next to "Refund" for paying students.
    - Calls `POST /api/admin/enrollments/:id/refund-excess` without withdrawing the student.
    - Displays refunded excess notice upon success, or the server 400 error message if there's no overpayment.
  - **2. Earnings Tab "Refund excess" Modal** (`src/app/admin/page.tsx`):
    - Added "+ Refund excess" button in the Payment Ledger header alongside "Export CSV".
    - Opens a dedicated modal enabling admins to select an active paying student from a dropdown and trigger an excess refund in 1 click.
  - **3. Rate-Limit Test Stabilizer** (`backend/src/__tests__/auth.test.ts`):
    - Added `beforeEach` hook clearing loopback `signup:` quota attempts so back-to-back Vitest runs never trip HTTP 429.
- **Verification**:
  - Frontend TypeScript (`npx tsc --noEmit`): 0 errors.
  - Backend TypeScript (`npx tsc -p backend/tsconfig.json --noEmit`): 0 errors.
  - Backend Vitest (`npm test --prefix backend`): All tests passed.
  - Next.js Build (`npx next build`): 32/32 routes compiled cleanly.

### 2026-11-13: QR → Registration → Paystack Payment → Admin Confirmation Pipeline (Antigravity + Claude Code)
- **Claimed by**: Antigravity (Frontend) & Claude Code (Backend)
- **Branch**: `antigravity/lms-core-upgrade` & `claude/registration-approval`
- **What was built**:
  - **1. QR → Registration Redirect** (`src/app/login/page.tsx`, `src/app/subscriptions/page.tsx`):
    - Handled `?redirect=` / `?returnUrl=`.
    - When an unauthenticated visitor scans a flyer/banner QR code (`/subscriptions?course=<id>&utm_source=qr_flyer`), they are prompted to create a student account and seamlessly returned to checkout with their chosen course and UTM source intact.
  - **2. Post-Payment "Awaiting Admissions Confirmation"** (`src/app/subscriptions/page.tsx`):
    - When `POST /api/payments/verify` returns `awaitingApproval: true`, the premature "You're enrolled! Start First Lesson" banner is replaced with an official "Payment Received · Awaiting Admissions Confirmation" status card displaying the Paystack reference, amount paid, cohort details, WhatsApp Admissions link, and link to the student dashboard.
  - **3. Student States across Dashboard & Course Page** (`src/types/lms.ts`, `src/context/LMSContext.tsx`, `src/app/dashboard/page.tsx`, `src/app/courses/[slug]/page.tsx`):
    - Added `UserEnrollmentRecord` tracking `status`, `paymentStatus`, `hasAccess`, and `awaitingApproval`.
    - Handled all 3 states on Course Detail Page and Dashboard:
      - *Not paid*: Displays enrollment and installment deposit CTAs.
      - *Paid, awaiting confirmation*: Displays prominent "Payment Verified · Awaiting Admissions Confirmation" banner with status badge, explaining that admissions is confirming their cohort seat. Hides duplicate "Pay" buttons so students never double-pay.
      - *Active*: Full classroom and video lesson access.
  - **4. Admin Admissions Queue & 1-Click Confirmation** (`src/app/admin/page.tsx`):
    - Fetches `GET /api/admin/enrollments/pending-approval`.
    - Displays dynamic count badge in the sidebar navigation next to "Students".
    - Renders an "Awaiting Registration Confirmation" review table listing applicant details, track, cohort, delivery mode, QR source, amount paid, and reference.
    - Added **"Confirm Registration"** action button (in both the queue and student list/grid rows) that calls `POST /api/admin/enrollments/:id/approve` to activate the student, trigger their confirmation email with Lesson 1 link, and unlock video content.
- **Verification**:
  - `node C:\dev\bems\node_modules\typescript\bin\tsc -p C:\dev\bems\tsconfig.json --noEmit` -> 0 errors.
  - `node C:\dev\bems\node_modules\typescript\bin\tsc -p C:\dev\bems\backend\tsconfig.json --noEmit` -> 0 errors.
  - `node C:\dev\bems\node_modules\next\dist\bin\next build C:\dev\bems` -> 30/30 pages compiled cleanly in 2.3s.

### 2026-11-13: LMS Core Workflows & Catalog Upgrade (Antigravity)
- **Claimed by**: Antigravity (resolving the uncommitted work inquiry in `TASKS.md`).
- **Branch**: `antigravity/lms-core-upgrade` (pushed to GitHub).
- **Pull Request**: [Open PR on GitHub](https://github.com/bemsfarmsltd/Bems-Institute-/pull/new/antigravity/lms-core-upgrade) (Ready for Claude Code's review).
- **Files touched**:
  - `src/app/courses/[slug]/page.tsx`: Fixed missing enrollment CTA bar (`Enroll Now`, `Pay in Parts` with deposit, `Free Preview Lesson`), live installment deposit calculations, sticky mobile action bar, and active unlock links in curriculum.
  - `src/app/learn/[slug]/[lessonId]/page.tsx`: Embedded universal video player (YouTube nocookie, Vimeo, HTML5) with placeholder for processing sessions; added enrollment gate for locked lessons; added 4 classroom tabs (Overview & Objectives, In-browser Code Sandbox launch, AI Tutor with prompt chips, Resources/Syllabus).
  - `src/app/learn/[slug]/quiz/[quizId]/page.tsx`: Real-time quiz assessment with dual grading (Prisma DB when logged in + client-side scoring fallback for offline/practice); progress bar, question jump navigation pills, tutor explanations, and distinction celebration.
  - `src/app/learn/[slug]/assignment/[assignmentId]/page.tsx`: Milestone & Capstone submission studio with track-adaptive fields (Figma/Behance for UI/UX, GitHub/Demo for Web/AI, Audit Report for Cyber); instant AI Pre-Audit rubric evaluation before submitting.
  - `src/app/sandbox/page.tsx`: Full interactive developer playground with 6 pre-built templates, Tab indentation, Ctrl+Enter execution, debounced Auto-Run, responsive viewport simulator (Desktop, Tablet, Mobile), error-capturing console, and AI Code Review drawer.
  - `src/app/subscriptions/page.tsx`: Upgraded checkout portal to parse `?course=...` and `?plan=...` URL params to auto-select track and installment/full payment options.
  - `src/context/LMSContext.tsx` & `src/data/assessment-data.ts`: Populated default mock/offline catalog for courses, quizzes, assignments, and certificates (`LMS_CERTIFICATES`), preventing blank screens if API bootstrap fails; integrated local capstone certificate generation.
  - `src/app/error-404/page.tsx`: Linked cleanly to `EduportNotFoundView`.
  - `src/lib/confetti.ts`: Restored zero-dependency celebration particle confetti for quiz completions, milestones, and onboarding victories.

### Claude browser QA (2026-11-14, headless Chrome + Lighthouse 12.3)

Local production builds, 375px phone and 1366px desktop, onboarding tours marked seen.

- Reveal: nothing on the first screen hidden; nothing still hidden after scrolling each page (home 18, courses 12, subscriptions 9 reveal blocks).
- Reduced motion: `motion-ready` never set, nothing hidden, no running animations.
- Desktop hover: hero floating card and stat cards lift (scale 1.015, -6px).
- **Bug found and fixed (27c3956):** touch taps gave no squash (CSS `:active` unreliable on touch). MotionProvider now sets `data-pressed`; after the fix taps squash (m-lift 0.975, m-press 0.94) on all three pages.
- CLS: 0 on all pages (load + full scroll).

| Lighthouse mobile Performance | main @ c4cf776 | motion branch |
|---|---|---|
| Home | 57, 57 | 51, 54, 53 |
| Courses | 68, 69 | 61, 66, 65 |
| Subscriptions | 51, 48 | 47, 52, 57 |

Motion costs about 3 to 4 points on home/courses. The baseline is already slow (about 2s total blocking time, LCP 4 to 5s on main): follow-up task.
