"use client";

import React, { use, useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { getCourseCover } from "@/lib/course-covers";
import { formatCourseHours } from "@/components/CourseCard";
import { useLMS } from "@/context/LMSContext";
import { useCart } from "@/lib/cart";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";
import { buildWhatsAppLink, BEMS_WHATSAPP_NUMBER } from "@/lib/whatsapp";
import { CourseDetailTour } from "@/components/tours/CourseDetailTour";
import { CourseRoadmap } from "@/components/CourseRoadmap";
import { CourseTestimonials } from "@/components/course/CourseTestimonials";
import { MoreCoursesSection } from "@/components/course/MoreCoursesSection";
import { formatLagosDateTimeFull, formatLiveLocation } from "@/components/live/LiveSessionCard";
import type { LiveSessionItem, LMSCourse } from "@/types/lms";
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,

  Globe,
  GraduationCap,
  Link2,
  Lock,
  MessageCircle,
  PlayCircle,
  Sparkles,
  Star
} from "lucide-react";
import { LMS_COURSES } from "@/data/lms-data";

// The course page in the style of the owner's reference (a Udemy-like
// course page): a light header band with breadcrumb, title, facts and the
// tutor; a sticky price card on the right with the cover, price, enrol
// buttons and share links; tabs that jump to Description, Instructor,
// Syllabus and Reviews; then "What our learners say" and "More courses like
// this" (built by Antigravity). Our palette and fonts. Only real figures:
// ratings, reviews and student counts show when they exist.

interface CourseReview {
  id: string;
  userId: string;
  name: string;
  avatarUrl: string | null;
  rating: number;
  comment: string | null;
  createdAt: string;
}

type Distribution = Record<"1" | "2" | "3" | "4" | "5", number>;

const TABS = [
  { id: "description", label: "Description" },
  { id: "instructor", label: "Instructor" },
  { id: "syllabus", label: "Syllabus" },
  { id: "reviews", label: "Reviews" }
] as const;

const REVIEWS_SHOWN = 3;

// Lesson length is "mm:ss" or "h:mm:ss".
function lessonMinutes(duration: string): number {
  const parts = duration.split(":").map(Number);
  if (parts.length < 2 || parts.length > 3 || parts.some((n) => !Number.isFinite(n))) return 0;
  const [h, m, s] = parts.length === 3 ? parts : [0, parts[0], parts[1]];
  return h * 60 + m + s / 60;
}

function formatMinutes(mins: number): string {
  if (mins <= 0) return "";
  if (mins < 60) return `${Math.round(mins)} min`;
  const hours = Math.round((mins / 60) * 10) / 10;
  return `${hours} ${hours === 1 ? "hr" : "hrs"}`;
}

function initialsOf(name: string) {
  return name
    .replace(/^(mr|mrs|ms|miss|dr|prof)\.?\s+/i, "")
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function StarRow({ value, size = "w-4 h-4" }: { value: number; size?: string }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${size} ${n <= Math.round(value) ? "fill-amber-400 text-amber-400" : "text-slate-300"}`}
        />
      ))}
    </span>
  );
}

function TutorAvatar({ course, size }: { course: LMSCourse; size: "sm" | "lg" }) {
  const box = size === "sm" ? "w-9 h-9 text-xs" : "w-24 h-24 sm:w-28 sm:h-28 text-2xl";
  return (
    <span
      className={`${box} shrink-0 rounded-full overflow-hidden bg-gradient-to-br from-[#F6EEF9] to-[#E6E8F2] text-[#303654] font-black flex items-center justify-center`}
    >
      {course.tutorPhotoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={course.tutorPhotoUrl} alt={`Photo of ${course.tutor}`} className="w-full h-full object-cover" />
      ) : (
        <span aria-hidden="true">{initialsOf(course.tutor)}</span>
      )}
    </span>
  );
}

function ShareLinks({ title, slug }: { title: string; slug: string }) {
  const [copied, setCopied] = useState(false);
  const url = `https://www.bemsinstitute.com/courses/${slug}`;
  const text = `${title} at BEMS Institute`;
  const enc = encodeURIComponent;
  const links = [
    { label: "WhatsApp", href: `https://wa.me/?text=${enc(`${text}: ${url}`)}`, short: "WA", cls: "text-[#128C7E]" },
    { label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`, short: "f", cls: "text-[#1877F2]" },
    { label: "X", href: `https://x.com/intent/post?text=${enc(text)}&url=${enc(url)}`, short: "𝕏", cls: "text-[#24292D]" },
    { label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`, short: "in", cls: "text-[#0A66C2]" }
  ];
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked; nothing to do
    }
  };
  return (
    <div>
      <p className="text-sm font-semibold text-[#24292D] mb-3">Share</p>
      <ul className="flex flex-wrap items-center gap-2.5">
        {links.map((l) => (
          <li key={l.label}>
            <a
              href={l.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Share on ${l.label}`}
              className={`w-10 h-10 rounded-full border border-[#E8E4F0] bg-white flex items-center justify-center text-sm font-black hover:border-[#AE54C6] ${l.cls}`}
            >
              <span aria-hidden="true">{l.short}</span>
            </a>
          </li>
        ))}
        <li>
          <button
            type="button"
            onClick={copy}
            aria-label={copied ? "Link copied" : "Copy link"}
            className="w-10 h-10 rounded-full border border-[#E8E4F0] bg-white flex items-center justify-center text-[#303654] hover:border-[#AE54C6] cursor-pointer"
          >
            {copied ? <CheckCircle2 aria-hidden="true" className="w-4 h-4 text-emerald-600" /> : <Link2 aria-hidden="true" className="w-4 h-4" />}
          </button>
        </li>
      </ul>
      <span className="sr-only" aria-live="polite">{copied ? "Course link copied" : ""}</span>
    </div>
  );
}

export default function CourseDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const router = useRouter();
  const {
    courses,
    isHydrated,
    isEnrolled,
    userEnrollments,
    enrollInCourse,
    isLessonCompleted,
    getCourseProgress,
    getQuizForCourse,
    getAssignmentForCourse,
    getCertificate,
    user,
    communityUrl,
    mySpace
  } = useLMS();
  const { has: isInCart, add: addToCart } = useCart();

  const [showInterestModal, setShowInterestModal] = useState(false);
  const [interestName, setInterestName] = useState("");
  const [interestPhone, setInterestPhone] = useState("");
  const [submittingInterest, setSubmittingInterest] = useState(false);
  const [interestError, setInterestError] = useState<string | null>(null);
  const [interestSubmitted, setInterestSubmitted] = useState(false);
  const [interestWhatsappSent, setInterestWhatsappSent] = useState(false);

  const [reviews, setReviews] = useState<CourseReview[]>([]);
  const [reviewAverage, setReviewAverage] = useState(0);
  const [distribution, setDistribution] = useState<Distribution | null>(null);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [myRatingDraft, setMyRatingDraft] = useState(0);
  const [myCommentDraft, setMyCommentDraft] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewMsg, setReviewMsg] = useState<string | null>(null);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [upcomingSessions, setUpcomingSessions] = useState<LiveSessionItem[]>([]);
  const [activeTab, setActiveTab] = useState<string>("description");

  const course =
    courses.find((c) => c.slug === slug || c.id === slug) ||
    LMS_COURSES.find((c) => c.slug === slug || c.id === slug);

  useEffect(() => {
    if (!course?.id) return;
    let cancelled = false;
    apiFetch(`/api/live-sessions?range=upcoming&courseId=${encodeURIComponent(course.id)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data || !Array.isArray(data.sessions)) return;
        setUpcomingSessions(
          (data.sessions as LiveSessionItem[]).filter((s) => s.status !== "CANCELLED").slice(0, 3)
        );
      })
      .catch(() => {
        // leave empty
      });
    return () => {
      cancelled = true;
    };
  }, [course?.id]);

  const applyReviews = (data: { reviews?: CourseReview[]; average?: number; distribution?: Distribution }) => {
    setReviews(data.reviews || []);
    setReviewAverage(data.average || 0);
    setDistribution(data.distribution ?? null);
  };

  useEffect(() => {
    if (!course) return;
    apiFetch(`/api/lms/reviews?courseId=${course.id}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        applyReviews(data);
        const mine = (data.reviews || []).find((r: CourseReview) => r.userId === user?.id);
        if (mine) {
          setMyRatingDraft(mine.rating);
          setMyCommentDraft(mine.comment || "");
        }
      })
      .catch(() => {
        // reviews unavailable — the rest of the course page still works
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course?.id]);

  // Highlight the tab for the section in view.
  useEffect(() => {
    if (!course) return;
    const els = TABS.map((t) => document.getElementById(t.id)).filter((el): el is HTMLElement => Boolean(el));
    if (els.length === 0 || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveTab(visible[0].target.id);
      },
      { rootMargin: "-120px 0px -55% 0px" }
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [course]);

  // The first module starts open; after that each module remembers its toggle.
  const isModuleOpen = (modId: string, index: number) => expandedModules[modId] ?? index === 0;
  const toggleModule = (modId: string, index: number) => {
    setExpandedModules((prev) => ({ ...prev, [modId]: !(prev[modId] ?? index === 0) }));
  };

  const handleSubmitReview = async () => {
    if (!course || myRatingDraft < 1) return;
    setSubmittingReview(true);
    setReviewMsg(null);
    try {
      const res = await apiFetch("/api/lms/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId: course.id, rating: myRatingDraft, comment: myCommentDraft.trim() })
      });
      if (res.ok) {
        const refreshed = await apiFetch(`/api/lms/reviews?courseId=${course.id}`);
        if (refreshed.ok) applyReviews(await refreshed.json());
        const firstName = mySpace?.firstName || user?.name?.trim().split(/\s+/)[0] || "";
        setReviewMsg(`Thanks for reviewing ${course.title}${firstName ? `, ${firstName}` : ""}!`);
      } else {
        const data = await res.json().catch(() => ({}));
        setReviewMsg(data.error || "Could not submit review.");
      }
    } finally {
      setSubmittingReview(false);
    }
  };

  if (!isHydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white text-sm text-[#645F80]">
        Loading course…
      </div>
    );
  }

  if (!course) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <h1 className="text-2xl font-bold text-[#303654] mb-4">Course Not Found</h1>
          <Link href="/courses">
            <Button>Back to Courses</Button>
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  const enrolled = isEnrolled(course.id);
  const courseEnrollment = (userEnrollments || []).find(
    (e) => e.courseId === course.id || e.courseId === course.slug
  );
  const isAwaitingApproval = courseEnrollment?.awaitingApproval === true;
  const progress = getCourseProgress(course.id);
  const firstLessonId = course.modules[0]?.lessons[0]?.id || "les-1";
  const firstFreeLesson = course.modules.flatMap((m) => m.lessons).find((l) => l.isFreePreview);
  const totalLessons = course.modules.reduce((acc, m) => acc + m.lessons.length, 0);
  const courseQuiz = getQuizForCourse(course.id);
  const courseAssignment = getAssignmentForCourse(course.id);
  const cover = getCourseCover(course.slug);
  const lengthLabel = formatCourseHours(course.stats?.totalMinutes, course.duration);
  const level = course.level || "Beginner";
  const reviewCount = reviews.length;
  const shownReviews = showAllReviews ? reviews : reviews.slice(0, REVIEWS_SHOWN);

  // The tutor's real figures across the courses they lead.
  const tutorCourses = courses.filter((c) => c.tutor.trim() === course.tutor.trim());
  const tutorStudents = tutorCourses.reduce((sum, c) => sum + (c.stats?.students ?? 0), 0);
  const tutorReviews = tutorCourses.reduce((sum, c) => sum + (c.stats?.rating?.count ?? 0), 0);

  const handleEnroll = async () => {
    await enrollInCourse(course.id);
    router.push(`/learn/${course.slug}/${firstLessonId}`);
  };

  const openInterestModal = () => {
    setInterestError(null);
    setInterestSubmitted(false);
    setShowInterestModal(true);
  };

  const handleSubmitInterest = async () => {
    if (!interestName.trim() || !interestPhone.trim()) {
      setInterestError("Please fill in your name and phone number.");
      return;
    }
    setSubmittingInterest(true);
    setInterestError(null);
    try {
      const res = await apiFetch("/api/lms/register-interest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: interestName.trim(), phone: interestPhone.trim(), courseId: course.id })
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        setInterestWhatsappSent(Boolean(data.whatsappSent));
        setInterestSubmitted(true);
      } else {
        const data = await res.json().catch(() => ({}));
        setInterestError(data.error || "Something went wrong. Please try again.");
      }
    } catch {
      setInterestError("Could not reach the server. Please try again.");
    } finally {
      setSubmittingInterest(false);
    }
  };

  const interestWhatsAppUrl = buildWhatsAppLink(
    BEMS_WHATSAPP_NUMBER,
    `Hi BEMS! I'm ${interestName || "interested"} and I'd like to know more about the ${course.title} track.`
  );

  const firstName = mySpace?.firstName || user?.name?.trim().split(/\s+/)[0];

  return (
    <div className="min-h-screen flex flex-col bg-white overflow-x-clip">
      <CourseDetailTour />
      <Navbar />

      <main className="flex-1 w-full pb-24 lg:pb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-x-12">
          {/* Header band (the light band runs the full width behind it) */}
          <header className="relative z-0 py-8 sm:py-12 lg:col-start-1 lg:row-start-1 before:content-[''] before:absolute before:inset-y-0 before:left-1/2 before:-translate-x-1/2 before:w-[200vw] before:bg-[#F4F2F8] before:-z-10">
            <nav aria-label="Breadcrumb" className="mb-6">
              <ol className="flex flex-wrap items-center gap-2 text-sm text-[#645F80]">
                <li>
                  <Link href="/" className="hover:text-[#AE54C6] hover:underline">Home</Link>
                </li>
                <li aria-hidden="true"><ChevronRight className="w-3.5 h-3.5" /></li>
                <li>
                  <Link href="/courses" className="hover:text-[#AE54C6] hover:underline">Courses</Link>
                </li>
                <li aria-hidden="true"><ChevronRight className="w-3.5 h-3.5" /></li>
                <li aria-current="page" className="text-[#AE54C6] font-semibold">{course.title}</li>
              </ol>
            </nav>

            {course.badge && (
              <span className="inline-block mb-3 px-2.5 py-0.5 rounded-md bg-[#303654] text-white text-xs font-bold">
                {course.badge}
              </span>
            )}
            <h1 className="font-display text-3xl sm:text-[42px] font-black text-[#24292D] tracking-tight leading-tight">
              {course.title}
            </h1>
            <p className="mt-4 text-base text-[#4A4568] max-w-2xl leading-relaxed">{course.tagline}</p>

            <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#4A4568]">
              {reviewCount > 0 && (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="font-bold text-[#B45309]">{reviewAverage.toFixed(1)}</span>
                    <StarRow value={reviewAverage} />
                    <span>
                      ({reviewCount} {reviewCount === 1 ? "review" : "reviews"})
                    </span>
                  </span>
                  <span aria-hidden="true" className="text-[#C6BDD3]">|</span>
                </>
              )}
              <span>
                {lengthLabel} total · {totalLessons} {totalLessons === 1 ? "lesson" : "lessons"} · {level}
              </span>
            </p>

            <div className="mt-5 flex items-center gap-3 text-sm text-[#4A4568]">
              <TutorAvatar course={course} size="sm" />
              <span>
                Created by{" "}
                <a href="#instructor" className="font-semibold text-[#AE54C6] hover:underline">
                  {course.tutor}
                </a>
              </span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#4A4568]">
              <span className="inline-flex items-center gap-2">
                <Globe aria-hidden="true" className="w-4 h-4 text-[#303654]" /> Taught in English
              </span>
              <span className="inline-flex items-center gap-2">
                <Clock aria-hidden="true" className="w-4 h-4 text-[#303654]" /> Self-paced, start any time
              </span>
            </div>
          </header>

          {/* Price card: beside the header and content from lg up, sticky. */}
          <aside
            aria-label="Enrolment"
            className="lg:col-start-2 lg:row-start-1 lg:row-span-2 mt-6 lg:mt-10 relative z-10"
          >
            <div className="lg:sticky lg:top-24 bg-white border border-[#E8E4F0] rounded-2xl shadow-[0_10px_40px_rgba(48,54,84,0.10)] overflow-hidden">
              <div className="p-4 pb-0">
                <div className="relative aspect-video rounded-xl overflow-hidden bg-[#303654]">
                  <Image
                    src={cover.src}
                    alt={cover.alt}
                    fill
                    priority
                    sizes="(min-width: 1024px) 350px, 100vw"
                    className="object-cover"
                  />
                  {firstFreeLesson && !enrolled && (
                    <Link
                      href={`/learn/${course.slug}/${firstFreeLesson.id}`}
                      aria-label={`Play free preview: ${firstFreeLesson.title}`}
                      className="absolute inset-0 flex items-center justify-center bg-[#303654]/25 hover:bg-[#303654]/40 transition-colors group"
                    >
                      <span className="w-14 h-14 rounded-full bg-white/95 shadow-lg flex items-center justify-center group-hover:scale-105 transition-transform motion-reduce:transition-none">
                        <PlayCircle aria-hidden="true" className="w-8 h-8 text-[#AE54C6]" />
                      </span>
                    </Link>
                  )}
                </div>
              </div>

              <div className="p-5 sm:p-6">
                {enrolled ? (
                  <div>
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-extrabold uppercase tracking-wider mb-3">
                      Enrolled
                    </span>
                    <h2 className="font-display text-lg font-black text-[#303654]">Your progress</h2>
                    <p className="text-xs text-[#645F80] mt-1 mb-3">
                      {progress.completed} of {progress.total} lessons completed ({progress.percent}%)
                    </p>
                    <div className="w-full h-2.5 bg-[#F1E2F5] rounded-full overflow-hidden mb-5">
                      <div className="h-full bg-[#AE54C6] transition-all" style={{ width: `${progress.percent}%` }} />
                    </div>
                    <Link
                      href={`/learn/${course.slug}/${firstLessonId}`}
                      className="flex items-center justify-center gap-2 w-full py-3 rounded-lg bg-[#303654] hover:bg-[#24292D] text-white text-sm font-bold mb-2.5"
                    >
                      <PlayCircle aria-hidden="true" className="w-4 h-4" /> Continue learning
                    </Link>
                    <Link
                      href={`/classroom/${course.slug}`}
                      className="flex items-center justify-center gap-2 w-full py-2.5 rounded-lg border border-[#AE54C6] text-[#AE54C6] hover:bg-[#FAF8FF] text-xs font-bold mb-3"
                    >
                      <GraduationCap aria-hidden="true" className="w-4 h-4" /> Classroom
                    </Link>
                    <div className="grid grid-cols-2 gap-2 mb-3">
                      {courseQuiz ? (
                        <Link href={`/learn/${course.slug}/quiz/${courseQuiz.id}`} className="text-center py-2.5 rounded-lg border border-[#303654] text-[#303654] text-xs font-bold hover:bg-[#FAF8FF]">
                          Take quiz
                        </Link>
                      ) : (
                        <span className="text-center py-2.5 rounded-lg border border-slate-200 text-slate-400 text-xs font-bold">Quiz coming soon</span>
                      )}
                      {courseAssignment ? (
                        <Link href={`/learn/${course.slug}/assignment/${courseAssignment.id}`} className="text-center py-2.5 rounded-lg border border-[#303654] text-[#303654] text-xs font-bold hover:bg-[#FAF8FF]">
                          Capstone
                        </Link>
                      ) : (
                        <span className="text-center py-2.5 rounded-lg border border-slate-200 text-slate-400 text-xs font-bold">Capstone coming soon</span>
                      )}
                    </div>
                    {communityUrl && (
                      <a
                        href={communityUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-center gap-2 w-full py-2.5 rounded-lg bg-[#25D366] hover:bg-[#1EBE5A] text-white text-xs font-bold"
                      >
                        <MessageCircle aria-hidden="true" className="w-4 h-4" /> Course WhatsApp group
                      </a>
                    )}
                  </div>
                ) : isAwaitingApproval ? (
                  <div className="space-y-4">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-black uppercase tracking-wider">
                      <Clock aria-hidden="true" className="w-3.5 h-3.5" /> Awaiting confirmation
                    </span>
                    <div>
                      <h2 className="font-display text-lg font-black text-[#303654]">
                        {firstName ? `${firstName}, your payment is verified` : "Your payment is verified"}
                      </h2>
                      <p className="text-xs text-[#645F80] mt-1.5 leading-relaxed">
                        We have received your payment of{" "}
                        <strong className="text-[#303654]">₦{courseEnrollment?.amountPaid?.toLocaleString()}</strong>.
                        Admissions is reviewing your registration and confirms within 24 hours; you&apos;ll
                        get an email as soon as your course unlocks.
                      </p>
                    </div>
                    <Link
                      href="/dashboard"
                      className="flex items-center justify-center w-full py-3 rounded-lg bg-[#303654] text-white text-sm font-bold"
                    >
                      Go to your dashboard
                    </Link>
                    {BEMS_WHATSAPP_NUMBER && (
                      <a
                        href={buildWhatsAppLink(
                          BEMS_WHATSAPP_NUMBER,
                          `Hello BEMS Admissions, I'm checking on my registration approval for ${course.title}.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-center gap-1.5 w-full py-2.5 rounded-lg border border-[#303654] text-[#303654] text-xs font-bold"
                      >
                        <MessageCircle aria-hidden="true" className="w-3.5 h-3.5 text-emerald-600" /> Chat with Admissions
                      </a>
                    )}
                  </div>
                ) : (
                  <div>
                    <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="font-display text-3xl font-black text-[#24292D]">
                        ₦{course.priceFull.toLocaleString()}
                      </span>
                      <span className="text-sm text-[#645F80]">one-time</span>
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#AE54C6]">
                      or 3 parts: ₦{course.deposit.toLocaleString()} today, ₦{course.priceParts.toLocaleString()} total
                    </p>

                    {(user?.role === "ADMIN" || user?.role === "INSTRUCTOR") && (
                      // Free instant enrolment skips payment, so it's for staff demos/QA only.
                      <Button onClick={handleEnroll} variant="outline" size="md" className="w-full gap-2 mt-4">
                        <Sparkles aria-hidden="true" className="w-4 h-4" />
                        <span>Instant demo enroll (staff only)</span>
                      </Button>
                    )}

                    <div className="mt-5 space-y-3">
                      <Link
                        href={`/subscriptions?course=${course.id}`}
                        data-tour="checkout-link"
                        onClick={(e) => {
                          e.preventDefault();
                          addToCart(course.id, "full");
                          router.push("/checkout");
                        }}
                        className="flex items-center justify-center w-full py-3 rounded-lg bg-[#303654] hover:bg-[#24292D] text-white text-sm font-bold"
                      >
                        Enroll now
                      </Link>
                      <Link
                        href={`/subscriptions?course=${course.id}&plan=installment`}
                        onClick={(e) => {
                          e.preventDefault();
                          addToCart(course.id, "installment");
                          router.push("/checkout");
                        }}
                        className="flex items-center justify-center w-full py-3 rounded-lg border border-[#303654] text-[#303654] hover:bg-[#FAF8FF] text-sm font-bold"
                      >
                        Pay in 3 parts
                      </Link>
                      {isInCart(course.id) ? (
                        <Link
                          href="/cart"
                          className="flex items-center justify-center w-full py-2.5 rounded-lg border border-[#AE54C6] text-[#AE54C6] hover:bg-[#FAF8FF] text-sm font-bold"
                        >
                          In cart · View cart
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => addToCart(course.id, "full")}
                          className="flex items-center justify-center w-full py-2.5 rounded-lg border border-[#D9D3E6] text-[#303654] hover:border-[#AE54C6] hover:text-[#AE54C6] text-sm font-bold cursor-pointer"
                        >
                          Add to cart
                        </button>
                      )}
                    </div>

                    {firstFreeLesson && (
                      <Link
                        href={`/learn/${course.slug}/${firstFreeLesson.id}`}
                        className="mt-3 flex items-center justify-center gap-1.5 text-sm font-bold text-[#AE54C6] hover:underline"
                      >
                        <PlayCircle aria-hidden="true" className="w-4 h-4" /> Watch a free preview lesson
                      </Link>
                    )}

                    <button
                      type="button"
                      onClick={openInterestModal}
                      data-tour="register-interest"
                      className="w-full mt-2 py-2 text-xs font-bold text-[#645F80] hover:text-[#AE54C6] cursor-pointer"
                    >
                      Not ready to pay yet? Register your interest
                    </button>

                    <ul className="mt-4 pt-4 border-t border-[#EEEAF4] space-y-2 text-xs text-[#645F80]">
                      <li className="flex items-center gap-2">
                        <CheckCircle2 aria-hidden="true" className="w-4 h-4 text-emerald-600" />
                        {totalLessons > 0 ? `All ${totalLessons} video lessons and notes` : "Video lessons and notes (publishing soon)"}
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 aria-hidden="true" className="w-4 h-4 text-emerald-600" />
                        Quizzes and a tutor-marked capstone
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 aria-hidden="true" className="w-4 h-4 text-emerald-600" />
                        QR-verified BEMS certificate
                      </li>
                    </ul>
                  </div>
                )}
              </div>

              <div className="px-5 sm:px-6 py-5 border-t border-[#EEEAF4]">
                <ShareLinks title={course.title} slug={course.slug} />
              </div>
            </div>
          </aside>

          {/* Content */}
          <div className="lg:col-start-1 lg:row-start-2 min-w-0 pt-8 lg:pt-10 pb-16">
            {/* Tabs jump to the sections below. */}
            <nav aria-label="Course sections" className="pb-6 mb-8 border-b border-[#EEEAF4]">
              <ul className="flex gap-2 sm:gap-3 overflow-x-auto">
                {TABS.map((t) => (
                  <li key={t.id} className="shrink-0">
                    <a
                      href={`#${t.id}`}
                      onClick={() => setActiveTab(t.id)}
                      aria-current={activeTab === t.id ? "location" : undefined}
                      className={`block px-5 sm:px-7 py-3 rounded-lg text-sm font-semibold border transition-colors ${
                        activeTab === t.id
                          ? "bg-[#F1E2F5] border-[#F1E2F5] text-[#303654]"
                          : "bg-white border-[#E8E4F0] text-[#4A4568] hover:border-[#AE54C6]"
                      }`}
                    >
                      {t.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            {/* Description */}
            <section id="description" aria-labelledby="description-heading" className="scroll-mt-24 space-y-8">
              <div>
                <h2 id="description-heading" className="font-display text-xl font-bold text-[#24292D] mb-2">
                  Course description
                </h2>
                <p className="text-[15px] text-[#4A4568] leading-relaxed">
                  {course.tagline} Learn at your own pace with short video lessons, notes and
                  quizzes, watch any lesson marked free preview before you enrol, and get feedback
                  from {course.tutor} on your projects.
                </p>
              </div>

              {course.modules.length > 0 && (
                <div>
                  <h3 className="font-display text-lg font-bold text-[#24292D] mb-3">What you&apos;ll learn</h3>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-[#303654]">
                    {course.modules.map((mod) => (
                      <li key={mod.id} className="flex items-start gap-2">
                        <CheckCircle2 aria-hidden="true" className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{mod.title}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <h3 className="font-display text-lg font-bold text-[#24292D] mb-2">Certification</h3>
                <p className="text-[15px] text-[#4A4568] leading-relaxed">
                  Finish every lesson and pass the final capstone to earn a BEMS certificate with a QR
                  code employers can scan to check it&apos;s real. Add it, and your projects, to your
                  public BEMS portfolio.
                </p>
              </div>

              {course.finalProject && (
                <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-5 flex items-start gap-3">
                  <Award aria-hidden="true" className="w-6 h-6 text-[#D97706] shrink-0" />
                  <div>
                    <h3 className="font-bold text-[#92400E] text-sm mb-1">Final capstone project</h3>
                    <p className="text-sm text-[#78350F]">{course.finalProject}</p>
                  </div>
                </div>
              )}
            </section>

            <hr className="my-10 border-[#EEEAF4]" />

            {/* Instructor */}
            <section id="instructor" aria-labelledby="instructor-heading" className="scroll-mt-24">
              <h2 id="instructor-heading" className="font-display text-xl font-bold text-[#24292D] mb-3">
                Instructor
              </h2>
              <p className="font-display text-lg font-bold text-[#AE54C6]">{course.tutor}</p>
              <p className="text-sm text-[#645F80]">{course.tutorRole}</p>
              <div className="mt-4 flex items-center gap-5">
                <TutorAvatar course={course} size="lg" />
                <ul className="space-y-2 text-sm text-[#303654]">
                  {tutorReviews > 0 && (
                    <li className="flex items-center gap-2">
                      <Star aria-hidden="true" className="w-4 h-4" /> {tutorReviews.toLocaleString()}{" "}
                      {tutorReviews === 1 ? "review" : "reviews"}
                    </li>
                  )}
                  {tutorStudents > 0 && (
                    <li className="flex items-center gap-2">
                      <GraduationCap aria-hidden="true" className="w-4 h-4" /> {tutorStudents.toLocaleString()}{" "}
                      {tutorStudents === 1 ? "student" : "students"}
                    </li>
                  )}
                  <li className="flex items-center gap-2">
                    <PlayCircle aria-hidden="true" className="w-4 h-4" /> {Math.max(1, tutorCourses.length)}{" "}
                    {Math.max(1, tutorCourses.length) === 1 ? "course" : "courses"}
                  </li>
                </ul>
              </div>
              <p className="mt-4 text-[15px] text-[#4A4568] leading-relaxed">
                {course.tutor} leads {course.title} at BEMS, reviews your projects and capstone, and
                hosts optional live support sessions{course.schedule ? ` (${course.schedule})` : ""}.
              </p>

              {upcomingSessions.length > 0 && (
                <div className="mt-6 rounded-xl border border-[#EEEAF4] p-5">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <h3 className="font-bold text-[#303654]">Upcoming live sessions</h3>
                    <Link href="/live" className="text-xs font-bold text-[#AE54C6] hover:underline">
                      Full schedule
                    </Link>
                  </div>
                  <ul className="divide-y divide-[#F1E2F5]">
                    {upcomingSessions.map((s) => (
                      <li key={s.id}>
                        <Link
                          href={`/live/${encodeURIComponent(s.id)}`}
                          className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 hover:text-[#AE54C6]"
                        >
                          <span className="text-sm font-semibold text-[#303654]">{s.title}</span>
                          <span className="text-xs text-[#645F80]">
                            {formatLagosDateTimeFull(s.scheduledAt)} · {s.durationMinutes} mins · {formatLiveLocation(s.location)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            <hr className="my-10 border-[#EEEAF4]" />

            {/* Syllabus */}
            <section id="syllabus" aria-labelledby="syllabus-heading" className="scroll-mt-24">
              <h2 id="syllabus-heading" className="font-display text-xl font-bold text-[#24292D] mb-1">
                Syllabus
              </h2>
              <p className="text-sm text-[#645F80] mb-4">
                {course.modules.length} {course.modules.length === 1 ? "module" : "modules"} · {totalLessons}{" "}
                {totalLessons === 1 ? "lesson" : "lessons"} · {lengthLabel}
              </p>

              {course.modules.length === 0 ? (
                <div className="rounded-xl border border-[#EEEAF4] p-8 text-center">
                  <BookOpen aria-hidden="true" className="w-8 h-8 text-[#C6BDD3] mx-auto mb-3" />
                  <h3 className="font-bold text-[#303654] mb-1">Curriculum coming soon</h3>
                  <p className="text-sm text-[#645F80]">
                    Modules and video lessons for this course haven&apos;t been published yet. Check back soon.
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-[#E8E4F0] divide-y divide-[#E8E4F0] overflow-hidden">
                  {course.modules.map((mod, modIndex) => {
                    const isOpen = isModuleOpen(mod.id, modIndex);
                    const modMinutes = mod.lessons.reduce((sum, l) => sum + lessonMinutes(l.duration || ""), 0);
                    const modPreviews = mod.lessons.filter((l) => l.isFreePreview).length;
                    return (
                      <div key={mod.id}>
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => toggleModule(mod.id, modIndex)}
                          className="w-full px-4 sm:px-6 py-4 flex items-center gap-3 text-left hover:bg-[#FAF8FF] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#AE54C6]"
                        >
                          <ChevronDown
                            aria-hidden="true"
                            className={`w-5 h-5 text-[#303654] shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
                          />
                          <span className="flex-1 min-w-0 font-semibold text-[15px] text-[#24292D]">{mod.title}</span>
                          <span className="shrink-0 flex flex-wrap justify-end gap-x-4 gap-y-0.5 text-xs text-[#645F80]">
                            {modPreviews > 0 && !enrolled && (
                              <span className="font-bold text-emerald-700">
                                {modPreviews} free {modPreviews === 1 ? "preview" : "previews"}
                              </span>
                            )}
                            <span>
                              {mod.lessons.length} {mod.lessons.length === 1 ? "lesson" : "lessons"}
                            </span>
                            {modMinutes > 0 && <span>{formatMinutes(modMinutes)}</span>}
                          </span>
                        </button>

                        {isOpen && (
                          <ul className="bg-[#FCFBFE] divide-y divide-[#F1E2F5]">
                            {mod.lessons.map((lesson) => {
                              const completed = isLessonCompleted(lesson.id);
                              const canWatch = enrolled || lesson.isFreePreview;
                              const action = completed
                                ? "Review"
                                : lesson.isFreePreview && !enrolled
                                  ? "Watch preview"
                                  : "Watch";
                              return (
                                <li
                                  key={lesson.id}
                                  className="px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:pl-14"
                                >
                                  <div className="flex items-start gap-3 min-w-0">
                                    {completed ? (
                                      <CheckCircle2 aria-hidden="true" className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                    ) : canWatch ? (
                                      <PlayCircle aria-hidden="true" className="w-4 h-4 text-[#AE54C6] shrink-0 mt-0.5" />
                                    ) : (
                                      <Lock aria-hidden="true" className="w-4 h-4 text-[#C6BDD3] shrink-0 mt-0.5" />
                                    )}
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-sm text-[#303654]">{lesson.title}</span>
                                        {lesson.isFreePreview && !enrolled && (
                                          <Link
                                            href={`/learn/${course.slug}/${lesson.id}`}
                                            aria-label={`Free preview: ${lesson.title}`}
                                            className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold hover:bg-emerald-100"
                                          >
                                            Free preview
                                          </Link>
                                        )}
                                      </div>
                                      {lesson.description && (
                                        <p className="text-xs text-[#645F80] mt-0.5 line-clamp-1">{lesson.description}</p>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pl-7 sm:pl-4">
                                    <span className="text-xs text-[#645F80] tabular-nums">{lesson.duration}</span>
                                    {canWatch ? (
                                      <Link
                                        href={`/learn/${course.slug}/${lesson.id}`}
                                        aria-label={`${action}: ${lesson.title}`}
                                        className={`px-3 py-1.5 rounded-md text-xs font-bold ${
                                          completed
                                            ? "border border-[#303654] text-[#303654]"
                                            : "bg-[#303654] text-white hover:bg-[#24292D]"
                                        }`}
                                      >
                                        {action}
                                      </Link>
                                    ) : (
                                      <Link
                                        href={`/learn/${course.slug}/${lesson.id}`}
                                        aria-label={`Unlock: ${lesson.title}`}
                                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-amber-200 text-amber-800 hover:bg-amber-50 text-xs font-bold"
                                      >
                                        <Lock aria-hidden="true" className="w-3 h-3 text-amber-600" /> Unlock
                                      </Link>
                                    )}
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Personal course roadmap (enrolled students) */}
            {(() => {
              const spaceCourse = mySpace?.courses?.find(
                (c) => c.courseId === course.id || c.slug === course.slug
              );
              if (!spaceCourse?.roadmap) return null;
              return (
                <div className="mt-10">
                  <CourseRoadmap roadmap={spaceCourse.roadmap} courseTitle={spaceCourse.title} color={spaceCourse.color} />
                </div>
              );
            })()}

            <hr className="my-10 border-[#EEEAF4]" />

            {/* Reviews */}
            <section id="reviews" aria-labelledby="reviews-heading" className="scroll-mt-24" data-tour="reviews">
              <h2 id="reviews-heading" className="font-display text-xl font-bold text-[#24292D] mb-5">
                Learner reviews
              </h2>

              {getCertificate(course.id) && (
                <div className="mb-8 p-5 sm:p-6 rounded-xl bg-[#FAF8FF] border border-[#E5C8ED]">
                  <p className="text-sm font-black text-[#303654]">
                    You earned this certificate. Leave a review for future students!
                  </p>
                  <p className="text-xs text-[#645F80] mt-1 mb-4">
                    Rate your learning experience and share what you built or enjoyed most.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 mb-4" role="radiogroup" aria-label="Your rating">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          role="radio"
                          aria-checked={myRatingDraft === n}
                          aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
                          onClick={() => setMyRatingDraft(n)}
                          className="p-1 cursor-pointer"
                        >
                          <Star
                            aria-hidden="true"
                            className={`w-6 h-6 ${n <= myRatingDraft ? "fill-amber-400 text-amber-400" : "text-slate-300 hover:text-amber-300"}`}
                          />
                        </button>
                      ))}
                    </div>
                    <span className="text-xs font-bold text-[#AE54C6]">
                      {myRatingDraft === 0 ? "Select your star rating" : `${myRatingDraft} of 5`}
                    </span>
                  </div>
                  <label htmlFor="review-comment" className="sr-only">Your review</label>
                  <textarea
                    id="review-comment"
                    value={myCommentDraft}
                    onChange={(e) => setMyCommentDraft(e.target.value)}
                    rows={3}
                    placeholder="What did you build? What was your favourite lesson? Any tips for future students?"
                    className="w-full px-4 py-3 rounded-lg border border-[#E5C8ED] bg-white text-sm text-[#303654] placeholder:text-[#8580A3] mb-3 focus:outline-none focus:border-[#AE54C6] focus:ring-2 focus:ring-[#AE54C6]/20 resize-none"
                  />
                  {reviewMsg && (
                    <p role="status" className="p-3 mb-3 rounded-lg bg-purple-50 border border-purple-200 text-xs text-[#AE54C6] font-bold">
                      {reviewMsg}
                    </p>
                  )}
                  <Button onClick={handleSubmitReview} disabled={submittingReview || myRatingDraft < 1} variant="purple" size="sm" className="font-bold px-5 text-xs">
                    {submittingReview ? "Submitting review…" : "Submit review"}
                  </Button>
                </div>
              )}

              {reviewCount === 0 ? (
                <div className="py-8 px-4 text-center rounded-xl bg-[#FAF8FF] border border-[#F1E2F5]">
                  <Star aria-hidden="true" className="w-8 h-8 mx-auto mb-3 fill-amber-400/30 text-amber-500" />
                  <h3 className="text-base font-black text-[#303654] mb-1.5">No reviews yet</h3>
                  <p className="text-sm text-[#645F80] max-w-md mx-auto leading-relaxed">
                    Reviews on BEMS come only from students who finished every lesson and earned this
                    course&apos;s certificate.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-[200px_minmax(0,1fr)] gap-8">
                  <div>
                    <p className="flex items-center gap-2">
                      <Star aria-hidden="true" className="w-5 h-5 fill-amber-400 text-amber-400" />
                      <span className="font-display text-2xl font-black text-[#24292D]">{reviewAverage.toFixed(1)}</span>
                      <span className="text-sm text-[#645F80]">
                        {reviewCount} {reviewCount === 1 ? "review" : "reviews"}
                      </span>
                    </p>
                    {distribution && (
                      <ul className="mt-3 space-y-1.5" aria-label="Ratings breakdown">
                        {(["5", "4", "3", "2", "1"] as const).map((k) => {
                          const pct = Math.round((distribution[k] / reviewCount) * 100);
                          return (
                            <li key={k} className="flex items-center gap-2 text-xs text-[#645F80]">
                              <StarRow value={Number(k)} size="w-3.5 h-3.5" />
                              <span className="sr-only">{k} stars:</span>
                              <span className="tabular-nums">{pct}%</span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                  <div>
                    <ul className="space-y-4">
                      {shownReviews.map((r) => (
                        <li key={r.id} className="rounded-xl border border-[#E8E4F0] p-5 sm:flex sm:gap-6">
                          <div className="flex items-center gap-3 sm:w-44 shrink-0 mb-3 sm:mb-0 sm:items-start">
                            <span className="w-10 h-10 rounded-full overflow-hidden bg-gradient-to-br from-[#AE54C6] to-[#303654] text-white font-black text-xs flex items-center justify-center shrink-0">
                              {r.avatarUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={r.avatarUrl} alt="" className="w-full h-full object-cover" />
                              ) : (
                                <span aria-hidden="true">{initialsOf(r.name)}</span>
                              )}
                            </span>
                            <span className="font-semibold text-[#24292D] text-sm pt-2">{r.name}</span>
                          </div>
                          <div className="min-w-0">
                            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#645F80]">
                              <span className="inline-flex items-center gap-1 font-bold text-[#24292D] text-sm">
                                <Star aria-hidden="true" className="w-4 h-4 fill-amber-400 text-amber-400" />
                                <span className="sr-only">Rated</span>
                                {r.rating}
                                <span className="sr-only">out of 5</span>
                              </span>
                              {r.createdAt && (
                                <span>
                                  Reviewed on{" "}
                                  {new Date(r.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
                                </span>
                              )}
                            </p>
                            {r.comment && <p className="mt-2 text-sm text-[#4A4568] leading-relaxed">{r.comment}</p>}
                          </div>
                        </li>
                      ))}
                    </ul>
                    {reviewCount > REVIEWS_SHOWN && (
                      <button
                        type="button"
                        onClick={() => setShowAllReviews((v) => !v)}
                        aria-expanded={showAllReviews}
                        className="mt-5 px-5 py-2.5 rounded-lg border border-[#303654] text-[#303654] text-sm font-semibold hover:bg-[#FAF8FF] cursor-pointer"
                      >
                        {showAllReviews ? "Show fewer reviews" : `View more reviews (${reviewCount - REVIEWS_SHOWN})`}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>

        {/* Antigravity's sections */}
        <CourseTestimonials courseId={course.id} />
        <MoreCoursesSection course={course} />
      </main>

      {/* Sticky enrolment bar on phones and tablets */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E8E4F0] p-3 px-4 shadow-[0_-4px_25px_rgba(0,0,0,0.10)] flex items-center justify-between gap-3">
        {enrolled ? (
          <>
            <div className="min-w-0">
              <span className="text-[11px] font-bold text-emerald-700 block truncate">Enrolled · {progress.percent}% completed</span>
              <span className="text-xs font-black text-[#303654] truncate block">{course.title}</span>
            </div>
            <Link href={`/learn/${course.slug}/${firstLessonId}`} className="shrink-0 px-4 py-2 rounded-lg bg-[#303654] text-white text-xs font-bold">
              Continue learning
            </Link>
          </>
        ) : isAwaitingApproval ? (
          <>
            <div className="min-w-0">
              <span className="text-[11px] font-bold text-amber-800 truncate flex items-center gap-1">
                <Clock aria-hidden="true" className="w-3 h-3" /> Payment confirmed
              </span>
              <span className="text-xs font-black text-[#303654] truncate block">Awaiting Admissions</span>
            </div>
            <Link href="/dashboard" className="shrink-0 px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-xs font-bold">
              View status
            </Link>
          </>
        ) : (
          <>
            <div>
              <span className="text-lg font-black text-[#303654]">₦{course.priceFull.toLocaleString()}</span>
              <span className="text-[11px] text-[#AE54C6] font-semibold block">or ₦{course.deposit.toLocaleString()} deposit</span>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={openInterestModal} className="text-xs font-bold text-[#AE54C6] hover:underline px-2 py-1 cursor-pointer">
                Inquire
              </button>
              <Link href={`/subscriptions?course=${course.id}`} className="px-4 py-2 rounded-lg bg-[#303654] text-white text-xs font-bold">
                Enroll now
              </Link>
            </div>
          </>
        )}
      </div>

      {showInterestModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="interest-heading"
            className="bg-white rounded-2xl max-w-sm w-full p-6 sm:p-7 shadow-2xl border border-[#F1E2F5] max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#F7EDF9]">
              <h2 id="interest-heading" className="text-base font-black text-[#303654]">Register your interest</h2>
              <button
                type="button"
                onClick={() => setShowInterestModal(false)}
                aria-label="Close"
                className="text-[#8580A3] hover:text-[#303654] text-lg font-bold cursor-pointer"
              >
                &times;
              </button>
            </div>

            {interestSubmitted ? (
              <div className="space-y-4 text-center py-2">
                <CheckCircle2 aria-hidden="true" className="w-10 h-10 text-emerald-600 mx-auto" />
                <p className="text-sm text-[#303654] font-bold">
                  Thanks, {interestName.split(" ")[0]}! We&apos;ve got your interest in {course.title}.
                </p>
                <p className="text-xs text-[#645F80]">
                  {interestWhatsappSent
                    ? `We've just sent you a WhatsApp message at ${interestPhone}. Check your chats!`
                    : `We'll reach out to ${interestPhone} soon. You can also message us directly right now:`}
                </p>
                {BEMS_WHATSAPP_NUMBER && (
                  <a
                    href={interestWhatsAppUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-center gap-2 w-full py-2.5 rounded-lg bg-[#25D366] text-white text-sm font-bold"
                  >
                    <MessageCircle aria-hidden="true" className="w-4 h-4" /> Message us on WhatsApp
                  </a>
                )}
              </div>
            ) : (
              <div className="space-y-3.5">
                <p className="text-xs text-[#645F80]">
                  Just leave your name and phone, no payment and no commitment. BEMS Admissions will
                  reach out about <strong>{course.title}</strong>.
                </p>
                <div>
                  <label htmlFor="interest-name" className="block text-xs font-bold text-[#645F80] mb-1.5">Full name</label>
                  <input
                    id="interest-name"
                    type="text"
                    autoComplete="name"
                    value={interestName}
                    onChange={(e) => setInterestName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#F1E2F5] text-sm focus:outline-none focus:border-[#AE54C6]"
                  />
                </div>
                <div>
                  <label htmlFor="interest-phone" className="block text-xs font-bold text-[#645F80] mb-1.5">Phone number</label>
                  <input
                    id="interest-phone"
                    type="tel"
                    autoComplete="tel"
                    value={interestPhone}
                    onChange={(e) => setInterestPhone(e.target.value)}
                    placeholder="e.g. 0801 234 5678"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#F1E2F5] text-sm focus:outline-none focus:border-[#AE54C6]"
                  />
                </div>
                {interestError && (
                  <p role="alert" className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                    <AlertTriangle aria-hidden="true" className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{interestError}</span>
                  </p>
                )}
                <Button onClick={handleSubmitInterest} disabled={submittingInterest} variant="purple" className="w-full mt-1">
                  {submittingInterest ? "Submitting…" : "Register interest"}
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
