"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Bookmark,
  Bot,
  Briefcase,
  CheckCircle2,
  GraduationCap,
  Trophy,
  Users
} from "lucide-react";
import { useLMS } from "@/context/LMSContext";
import { CountUp } from "@/components/CountUp";

const SERVICES = [
  {
    title: "Notes and bookmarks in every lesson",
    description:
      "Write your own notes beside each lesson and bookmark the parts you want to come back to.",
    Icon: Bookmark,
    iconColor: "text-[#AE54C6]",
    href: null
  },
  {
    title: "Quizzes with instant review",
    description:
      "See the right answers and explanations as soon as you submit.",
    Icon: CheckCircle2,
    iconColor: "text-[#303654]",
    href: null
  },
  {
    title: "A portfolio to show employers",
    description:
      "Turn your finished projects and certificates into a public portfolio page you can share.",
    Icon: Briefcase,
    iconColor: "text-[#B45309]",
    href: null
  },
  {
    title: "24/7 AI study buddy",
    description: "Ask questions about your lessons any time, day or night.",
    Icon: Bot,
    iconColor: "text-[#AE54C6]",
    href: "/ai"
  },
  {
    title: "Points, badges and a leaderboard",
    description:
      "Earn XP and badges as you learn and see how you rank each month.",
    Icon: Trophy,
    iconColor: "text-[#303654]",
    href: "/leaderboard"
  },
  {
    title: "A community of learners",
    description:
      "Join live sessions and the BEMS student community to learn alongside others.",
    Icon: Users,
    iconColor: "text-[#0E7490]",
    href: "/live"
  }
];

export function HomeStatsSection() {
  const { courses } = useLMS();

  const totalCourses = courses.length;
  const totalLessons = courses.reduce(
    (sum, c) =>
      sum +
      (c.stats?.lessons ??
        c.modules.reduce((mSum, m) => mSum + m.lessons.length, 0)),
    0
  );
  // Lesson length is "mm:ss" or "h:mm:ss"; used when the catalogue's stats
  // aren't there (e.g. the built-in course list before the catalogue loads).
  const lessonMinutes = (duration: string) => {
    const parts = duration.split(":").map(Number);
    if (parts.length < 2 || parts.length > 3 || parts.some((n) => !Number.isFinite(n))) return 0;
    const [h, m, s] = parts.length === 3 ? parts : [0, parts[0], parts[1]];
    return h * 60 + m + s / 60;
  };
  const totalMinutes = courses.reduce(
    (sum, c) =>
      sum +
      (c.stats?.totalMinutes ??
        c.modules.reduce(
          (mSum, m) => mSum + m.lessons.reduce((lSum, l) => lSum + lessonMinutes(l.duration || ""), 0),
          0
        )),
    0
  );
  const totalHours = Math.round(totalMinutes / 60);
  const totalPreviews = courses.reduce(
    (sum, c) =>
      sum +
      (c.stats?.previewLessons ??
        c.modules.reduce(
          (mSum, m) => mSum + m.lessons.filter((l) => l.isFreePreview).length,
          0
        )),
    0
  );
  const totalStudents = courses.reduce(
    (sum, c) => sum + (c.stats?.students ?? 0),
    0
  );

  const fourthStat =
    totalStudents >= 50
      ? { value: totalStudents, label: "Learners enrolled" }
      : { value: totalPreviews, label: "Free preview lessons" };

  const statItems = [
    { value: totalCourses, label: "Self-paced courses" },
    { value: totalLessons, label: "Video lessons" },
    { value: totalHours, label: "Hours of lessons" },
    fourthStat
  ];

  return (
    <section aria-label="BEMS platform numbers, devices, and features">
      {/* Part 1: Real numbers band over a generated background photo */}
      <div className="relative min-h-[320px] flex items-center py-12 md:py-16 overflow-hidden bg-[#303654]">
        <Image
          src="/images/stats/stats-bg-1.webp"
          alt="Calm sunlit study lounge with a laptop and notebook on a wooden desk"
          fill
          loading="lazy"
          sizes="100vw"
          className="object-cover object-center"
        />
        <div
          className="absolute inset-0 bg-[#303654]/80"
          aria-hidden="true"
        />

        <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 text-center">
            {statItems.map((item) => (
              <div key={item.label} className="flex flex-col items-center">
                <div className="font-display text-4xl sm:text-5xl font-black text-white tracking-tight">
                  {courses.length === 0 ? (
                    <span aria-hidden="true">—</span>
                  ) : (
                    <>
                      <span className="sr-only">
                        {item.value.toLocaleString("en-NG")}
                      </span>
                      <span aria-hidden="true">
                        <CountUp value={item.value} />
                      </span>
                    </>
                  )}
                </div>
                <div
                  className="w-10 h-1 rounded-full bg-[#AE54C6] my-3"
                  aria-hidden="true"
                />
                <p className="text-sm sm:text-base font-semibold text-white/95">
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Part 2: The site on every device */}
      <div className="bg-[#FAF8FF] py-14 md:py-20 border-b border-[#F1E2F5] overflow-x-clip">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="relative mx-auto max-w-3xl pt-8 sm:pt-12 pb-6">
            {/* Round purple badge overlapping top-right of desktop frame */}
            <Link
              href="/courses"
              aria-label="Browse courses"
              className="group absolute -top-2 right-1 sm:top-0 sm:-right-4 lg:-right-10 z-30 w-[148px] h-[148px] sm:w-[176px] sm:h-[176px] lg:w-[220px] lg:h-[220px] rounded-full bg-[#AE54C6] hover:bg-[#933EB0] text-white shadow-xl flex flex-col items-center justify-center text-center p-4 transition-transform duration-200 hover:scale-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#303654] motion-reduce:transition-none motion-reduce:hover:scale-100"
            >
              <GraduationCap
                className="w-6 h-6 sm:w-7 sm:h-7 lg:w-9 lg:h-9 mb-1 sm:mb-1.5 text-white/95"
                aria-hidden="true"
              />
              <span className="font-display text-xs sm:text-sm lg:text-lg font-black uppercase tracking-wider leading-tight">
                LEARN TECH
              </span>
              <span className="my-1 sm:my-1.5 flex items-center gap-2 text-[10px] sm:text-xs italic text-white/90 w-24 sm:w-28 lg:w-36">
                <span className="h-px flex-1 bg-white/45" aria-hidden="true" />
                <span>from</span>
                <span className="h-px flex-1 bg-white/45" aria-hidden="true" />
              </span>
              <span className="font-display text-xs sm:text-sm lg:text-base font-bold text-white leading-tight">
                BEMS Institute
              </span>
            </Link>

            {/* Desktop monitor frame */}
            <div className="relative z-10 mx-auto w-[90%] sm:w-[82%]">
              <div className="bg-[#1E2235] rounded-t-xl sm:rounded-t-2xl p-2 sm:p-3 border border-slate-700/60 shadow-2xl">
                <div
                  className="w-1.5 h-1.5 rounded-full bg-slate-500 mx-auto mb-1.5 sm:mb-2"
                  aria-hidden="true"
                />
                <div className="relative aspect-[16/10] w-full overflow-hidden rounded bg-white">
                  <Image
                    src="/images/devices/desktop.webp"
                    alt="BEMS Institute home page on a desktop screen"
                    fill
                    loading="lazy"
                    sizes="(min-width: 1024px) 640px, 85vw"
                    className="object-cover object-top"
                  />
                </div>
              </div>
              <div
                className="h-3 sm:h-4 bg-[#D8DCE6] rounded-b-xl border-t border-slate-400/30"
                aria-hidden="true"
              />
              <div
                className="w-16 sm:w-20 h-5 sm:h-7 bg-slate-300 mx-auto"
                aria-hidden="true"
              />
              <div
                className="w-28 sm:w-36 h-2 rounded-full bg-slate-300 mx-auto shadow-sm"
                aria-hidden="true"
              />
            </div>

            {/* Tablet frame (hidden on phones) */}
            <div className="hidden sm:block absolute left-0 lg:-left-4 bottom-2 z-20 w-36 md:w-44 lg:w-48">
              <div className="bg-[#1E2235] rounded-2xl p-2 border border-slate-700/70 shadow-2xl">
                <div className="relative aspect-[3/4] w-full overflow-hidden rounded-lg bg-white">
                  <Image
                    src="/images/devices/tablet.webp"
                    alt="BEMS Institute course catalogue on a tablet screen"
                    fill
                    loading="lazy"
                    sizes="192px"
                    className="object-cover object-top"
                  />
                </div>
              </div>
            </div>

            {/* Phone frame */}
            <div className="absolute right-0 sm:right-2 lg:right-0 bottom-0 sm:bottom-2 z-20 w-24 sm:w-28 md:w-32 lg:w-36">
              <div className="bg-[#1E2235] rounded-[1.1rem] sm:rounded-[1.35rem] p-1.5 border border-slate-700/70 shadow-2xl">
                <div
                  className="w-8 h-1 rounded-full bg-slate-600 mx-auto mb-1"
                  aria-hidden="true"
                />
                <div className="relative aspect-[390/844] w-full overflow-hidden rounded-[0.75rem] sm:rounded-[0.95rem] bg-white">
                  <Image
                    src="/images/devices/phone.webp"
                    alt="BEMS Institute course page on a smartphone screen"
                    fill
                    loading="lazy"
                    sizes="144px"
                    className="object-cover object-top"
                  />
                </div>
              </div>
            </div>
          </div>

          <p className="mt-8 text-center text-sm sm:text-base font-medium text-[#303654]">
            Learn on your laptop, tablet or phone: your progress follows you.
          </p>
        </div>
      </div>

      {/* Part 3: What you get with BEMS (services grid) */}
      <div className="bg-white py-14 md:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12 md:mb-14">
            <h2 className="font-display text-2xl sm:text-4xl font-black text-[#303654] tracking-tight">
              What you get with BEMS
            </h2>
            <div
              className="w-16 h-1 rounded-full bg-[#AE54C6] mx-auto my-4"
              aria-hidden="true"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
            {SERVICES.map(({ title, description, Icon, iconColor, href }) => (
              <div key={title} className="flex items-start gap-4">
                <div className="shrink-0 mt-0.5">
                  <Icon
                    className={`w-6 h-6 ${iconColor}`}
                    aria-hidden="true"
                  />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-[#303654] leading-snug mb-1.5">
                    {href ? (
                      <Link
                        href={href}
                        className="hover:text-[#AE54C6] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#AE54C6] rounded"
                      >
                        {title}
                      </Link>
                    ) : (
                      title
                    )}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
