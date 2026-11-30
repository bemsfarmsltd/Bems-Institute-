"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useLMS } from "@/context/LMSContext";
import { apiFetch } from "@/lib/api-client";
import { getAccentHex, getBannerConfig } from "@/lib/my-space-appearance";
import type { HeroSlideItem } from "@/types/lms";
import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Flame,
  MapPin,
  Pause,
  Play,
  Search,
  Video
} from "lucide-react";

const FALLBACK_SLIDES: HeroSlideItem[] = [
  {
    id: "hero-slide-1",
    title: "Learn in Umuahia, earn anywhere",
    subtitle: "Self-paced tech courses with real projects, tutor feedback and optional live sessions.",
    imageUrl: "/images/hero/hero-1.webp",
    imageAlt: "A laptop open on a bright desk with a course video playing",
    ctaLabel: "Browse courses",
    ctaHref: "/courses",
    order: 1,
    active: true
  },
  {
    id: "hero-slide-2",
    title: "Start with a free preview",
    subtitle: "Watch real lessons before you pay. Enrol any time and learn at your own pace.",
    imageUrl: "/images/hero/hero-2.webp",
    imageAlt: "A learner taking notes beside a laptop showing a lesson",
    ctaLabel: "Watch a free lesson",
    ctaHref: "/courses",
    order: 2,
    active: true
  },
  {
    id: "hero-slide-3",
    title: "Build projects employers can check",
    subtitle: "Every course ends in a capstone project and a QR-verified certificate.",
    imageUrl: "/images/hero/hero-3.webp",
    imageAlt: "Code and design work on two screens in a modern workspace",
    ctaLabel: "See how it works",
    ctaHref: "/#how-it-works",
    order: 3,
    active: true
  },
  {
    id: "hero-slide-4",
    title: "Pay in full or in 3 parts",
    subtitle: "Start with a deposit today and pay the rest 30 and 60 days later.",
    imageUrl: "/images/hero/hero-4.webp",
    imageAlt: "A notebook, phone and laptop arranged on a study table",
    ctaLabel: "Compare prices",
    ctaHref: "/#pricing",
    order: 4,
    active: true
  }
];

export function Hero() {
  const router = useRouter();
  const { courses, user, mySpace } = useLMS();
  const [heroSearch, setHeroSearch] = useState("");

  const [slides, setSlides] = useState<HeroSlideItem[]>(FALLBACK_SLIDES);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch("/api/settings/hero-slides")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data || !Array.isArray(data.slides) || data.slides.length === 0) return;
        const loaded = (data.slides as HeroSlideItem[]).slice(0, 6);
        setSlides(loaded);
        // Keep the visitor's place if they already moved (slow networks):
        // only pull back if that slide no longer exists.
        setCurrentIdx((i) => Math.min(i, loaded.length - 1));
      })
      .catch(() => {
        // fallback slides stay active
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener("change", update);
    const onVis = () => setTabHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      mq.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  useEffect(() => {
    if (reducedMotion || paused || hovered || focused || tabHidden || slides.length <= 1) {
      return;
    }
    const id = setInterval(() => {
      setCurrentIdx((prev) => (prev + 1) % slides.length);
    }, 7000);
    return () => clearInterval(id);
  }, [reducedMotion, paused, hovered, focused, tabHidden, slides.length]);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = heroSearch.trim();
    router.push(q ? `/courses?q=${encodeURIComponent(q)}` : "/courses");
  };

  if (user?.role === "STUDENT" && mySpace) {
    const primaryCourse = mySpace.courses[0] ?? null;
    const accentHex =
      mySpace.appearance?.accentHex || getAccentHex(mySpace.appearance?.accentColor);
    const bannerConfig = getBannerConfig(mySpace.appearance?.banner);
    return (
      <section
        className="relative overflow-hidden bg-gradient-to-b from-[#FAF8FF] to-white pt-8 pb-12 md:pt-12 md:pb-16"
        style={{ "--space-accent": accentHex } as React.CSSProperties}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="m-lift bg-white rounded-3xl border border-[#F1E2F5] overflow-hidden shadow-sm">
            <div className="h-3 sm:h-4 w-full" style={bannerConfig.style} />
            <div className="p-6 sm:p-8">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-2.5 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="px-3 py-1 rounded-full text-white text-xs font-extrabold"
                      style={{ backgroundColor: accentHex }}
                    >
                      {mySpace.greeting}
                    </span>
                    {mySpace.streak > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-extrabold">
                        <Flame className="w-3.5 h-3.5" /> {mySpace.streak} day streak
                      </span>
                    )}
                  </div>
                  <h1 className="font-display text-2xl sm:text-4xl font-black text-[#1D2026] leading-tight">
                    Welcome back, {mySpace.firstName}
                  </h1>
                  {mySpace.profile?.goal && (
                    <p className="text-sm sm:text-base text-[#475569] font-medium">
                      You&apos;re here to:{" "}
                      <strong style={{ color: accentHex }}>{mySpace.profile.goal}</strong>
                    </p>
                  )}
                  {primaryCourse && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-[#645F80] font-semibold pt-1">
                      <span className="text-[#1D2026] font-bold">{primaryCourse.title}</span>
                      <span>Your tutor: {primaryCourse.tutor}</span>
                      <span className="inline-flex items-center gap-1 font-bold" style={{ color: accentHex }}>
                        {primaryCourse.deliveryMode === "VIRTUAL_ZOOM" ? (
                          <>
                            <Video className="w-3.5 h-3.5" /> Virtual, live online
                          </>
                        ) : (
                          <>
                            <MapPin className="w-3.5 h-3.5" /> Physical, BEMS lab, Umuahia
                          </>
                        )}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-3 shrink-0">
                  <Link
                    href="/dashboard"
                    className="m-press inline-flex items-center gap-2 px-5 py-3 rounded-xl text-white text-sm font-bold shadow-sm hover:opacity-95 transition-opacity"
                    style={{ backgroundColor: accentHex }}
                  >
                    Open My Dashboard <ArrowRight className="w-4 h-4" />
                  </Link>
                  {!mySpace.onboarded && (
                    <Link
                      href="/welcome"
                      className="m-press inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-[#E5C8ED] bg-white hover:bg-[#FAF8FF] text-[#303654] text-sm font-bold transition-colors"
                    >
                      Personalize my space
                    </Link>
                  )}
                </div>
              </div>

              {primaryCourse && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6 pt-6 border-t border-[#F7EDF9]">
                  <div className="m-lift rounded-2xl bg-[#FAF8FF] border border-[#F1E2F5] p-4 sm:p-5 flex flex-col justify-between gap-3">
                    <div>
                      <span
                        className="text-[11px] font-extrabold uppercase tracking-wider"
                        style={{ color: accentHex }}
                      >
                        Continue Lesson
                      </span>
                      {!primaryCourse.hasAccess ? (
                        <p className="text-sm text-[#645F80] mt-1 font-medium">
                          Your space opens when admissions confirms your registration.
                        </p>
                      ) : primaryCourse.nextLesson ? (
                        <>
                          <h2 className="text-base font-extrabold text-[#1D2026] mt-1">
                            {primaryCourse.nextLesson.moduleTitle} · {primaryCourse.nextLesson.title}
                          </h2>
                          <p className="text-xs text-[#645F80] mt-1">
                            {primaryCourse.progress.percent}% complete ({primaryCourse.progress.completed}/
                            {primaryCourse.progress.total} lessons)
                          </p>
                        </>
                      ) : (
                        <p className="text-sm text-[#303654] font-semibold mt-1">
                          You&apos;ve completed all lessons in {primaryCourse.title}!
                        </p>
                      )}
                    </div>
                    {primaryCourse.hasAccess && primaryCourse.nextLesson && (
                      <Link
                        href={primaryCourse.nextLesson.href}
                        className="m-press self-start inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-white text-xs font-bold hover:opacity-95"
                        style={{ backgroundColor: accentHex }}
                      >
                        <Play className="w-3.5 h-3.5 fill-current" /> Resume Lesson
                      </Link>
                    )}
                  </div>

                  <div className="m-lift rounded-2xl bg-[#FAF8FF] border border-[#F1E2F5] p-4 sm:p-5 flex flex-col justify-between gap-3">
                    <div>
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                        <Calendar className="w-3.5 h-3.5" /> Next Live Session
                      </span>
                      {primaryCourse.nextLiveSession ? (
                        <>
                          <h2 className="text-base font-extrabold text-[#1D2026] mt-1">
                            {primaryCourse.nextLiveSession.title}
                          </h2>
                          <p className="text-xs text-[#645F80] mt-1">
                            {new Date(primaryCourse.nextLiveSession.scheduledAt).toLocaleString()}
                          </p>
                        </>
                      ) : (
                        <p className="text-sm text-[#645F80] mt-1">
                          No upcoming live session scheduled yet.
                        </p>
                      )}
                    </div>
                    {primaryCourse.nextLiveSession?.meetingUrl && (
                      <a
                        href={primaryCourse.nextLiveSession.meetingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="m-press self-start inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                      >
                        Join Session <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  const goPrev = () => setCurrentIdx((prev) => (prev - 1 + slides.length) % slides.length);
  const goNext = () => setCurrentIdx((prev) => (prev + 1) % slides.length);

  return (
    <section className="bg-white">
      {/* Full-width Photo Carousel */}
      <div
        role="region"
        aria-roledescription="carousel"
        aria-label="Featured highlights"
        tabIndex={0}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setFocused(false);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            goPrev();
          } else if (e.key === "ArrowRight") {
            e.preventDefault();
            goNext();
          }
        }}
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null) return;
          const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
          const delta = endX - touchStartX.current;
          touchStartX.current = null;
          if (Math.abs(delta) > 40) {
            if (delta < 0) goNext();
            else goPrev();
          }
        }}
        className="relative w-full h-[calc(100svh-80px)] min-h-[520px] max-h-[720px] sm:min-h-[620px] sm:max-h-[900px] overflow-hidden bg-[#303654] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#AE54C6]"
      >
        {slides.map((slide, idx) => {
          const active = idx === currentIdx;
          const HeadingTag = idx === 0 ? "h1" : "h2";
          return (
            <div
              key={slide.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${idx + 1} of ${slides.length}`}
              aria-hidden={!active}
              className={`absolute inset-0 transition-opacity duration-500 ${
                active ? "opacity-100 z-10" : "opacity-0 z-0 pointer-events-none"
              }`}
            >
              <Image
                src={slide.imageUrl}
                alt={slide.imageAlt}
                fill
                priority={idx === 0}
                loading={idx === 0 ? "eager" : "lazy"}
                sizes="100vw"
                className="object-cover object-center"
              />
              {/* Dark gradient overlay for >=4.5:1 text contrast */}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-[#1D2026]/85 via-[#303654]/65 to-[#303654]/25"
              />

              <div className="relative z-10 h-full max-w-7xl mx-auto px-6 sm:px-12 lg:px-16 flex items-center">
                <div className="max-w-xl bg-[#1D2026]/55 backdrop-blur-xs rounded-2xl p-5 sm:p-8 border border-white/15 text-white space-y-3 sm:space-y-4">
                  <HeadingTag className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight">
                    {slide.title}
                  </HeadingTag>
                  {slide.subtitle && (
                    <p className="text-xs sm:text-base text-white/90 leading-relaxed">
                      {slide.subtitle}
                    </p>
                  )}
                  {slide.ctaLabel && slide.ctaHref && (
                    <div className="pt-1">
                      <Link
                        href={slide.ctaHref}
                        tabIndex={active ? 0 : -1}
                        className="m-press inline-flex items-center gap-2 px-5 py-2.5 sm:py-3 rounded-xl bg-[#AE54C6] hover:bg-[#933EB0] text-white text-xs sm:text-sm font-bold shadow-md transition-colors"
                      >
                        <span>{slide.ctaLabel}</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {/* Left / Right Arrows */}
        {slides.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous slide"
              onClick={goPrev}
              className="m-press absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-white/90 hover:bg-white text-[#303654] flex items-center justify-center shadow-md cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              aria-label="Next slide"
              onClick={goNext}
              className="m-press absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-white/90 hover:bg-white text-[#303654] flex items-center justify-center shadow-md cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            {/* Bottom Controls: Dots + Pause/Play */}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 bg-[#1D2026]/70 backdrop-blur-xs px-3.5 py-2 rounded-full border border-white/15">
              <div className="flex items-center gap-1.5">
                {slides.map((s, idx) => {
                  const isCurr = idx === currentIdx;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      aria-label={`Go to slide ${idx + 1} of ${slides.length}`}
                      aria-current={isCurr ? "true" : undefined}
                      onClick={() => setCurrentIdx(idx)}
                      className={`h-2.5 rounded-full transition-all cursor-pointer ${
                        isCurr ? "w-6 bg-[#F7C32E]" : "w-2.5 bg-white/60 hover:bg-white"
                      }`}
                    />
                  );
                })}
              </div>

              <button
                type="button"
                aria-label={paused ? "Play slides" : "Pause slides"}
                onClick={() => setPaused((p) => !p)}
                className="inline-flex items-center gap-1 pl-2 border-l border-white/20 text-[11px] font-bold text-white hover:text-[#F7C32E] cursor-pointer"
              >
                {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                <span>{paused ? "Play" : "Pause"}</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* Course Search + Track Pills directly under the carousel */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <form
            onSubmit={handleHeroSearch}
            role="search"
            aria-label="Search BEMS courses"
            className="flex-1 max-w-xl bg-[#FAF8FF] border border-[#E5C8ED] rounded-xl p-1.5 flex items-center gap-2 shadow-2xs"
          >
            <Search className="w-4 h-4 text-[#AE54C6] ml-2.5 shrink-0" aria-hidden="true" />
            <label htmlFor="hero-course-search" className="sr-only">
              Search courses
            </label>
            <input
              id="hero-course-search"
              type="search"
              value={heroSearch}
              onChange={(e) => setHeroSearch(e.target.value)}
              placeholder="Search courses (e.g. Web, Design, AI, Cyber)…"
              className="flex-1 min-w-0 bg-transparent px-2 py-2 text-xs sm:text-sm text-[#24292D] placeholder:text-[#747579] focus:outline-none"
            />
            <button
              type="submit"
              className="m-press px-4 py-2 rounded-lg bg-[#303654] hover:bg-[#24292D] text-white text-xs font-bold cursor-pointer shrink-0"
            >
              Search
            </button>
          </form>

          {courses.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {courses.map((c) => (
                <Link
                  key={c.id}
                  href={`/courses/${c.slug}`}
                  className="m-press px-3 py-1.5 rounded-full bg-[#F7EDF9] hover:bg-[#E5C8ED] text-[#303654] text-xs font-bold transition-colors"
                >
                  {c.title}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
