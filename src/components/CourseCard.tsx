"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, BookOpen, Clock, Star, PlayCircle } from "lucide-react";
import { useLMS } from "@/context/LMSContext";
import { getTrackPhoto } from "@/lib/track-photos";
import type { LMSCourse } from "@/types/lms";

export function formatCourseHours(totalMinutes: number | undefined, fallbackDuration: string): string {
  if (!totalMinutes || totalMinutes <= 0) return fallbackDuration;
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const hours = Math.round((totalMinutes / 60) * 10) / 10;
  return `${hours} ${hours === 1 ? "hr" : "hrs"}`;
}

export function CourseCard({
  course,
  eagerImage = false
}: {
  course: LMSCourse;
  eagerImage?: boolean;
}) {
  const { isEnrolled, getCourseProgress } = useLMS();
  const enrolled = isEnrolled(course.id);
  const progress = enrolled ? getCourseProgress(course.id) : null;

  const photo = getTrackPhoto(course.slug);
  const level = course.level || "Beginner";
  const lessonCount =
    course.stats?.lessons ?? course.modules.reduce((sum, m) => sum + m.lessons.length, 0);
  const previewCount =
    course.stats?.previewLessons ??
    course.modules.reduce((sum, m) => sum + m.lessons.filter((l) => l.isFreePreview).length, 0);
  const lengthLabel = formatCourseHours(course.stats?.totalMinutes, course.duration);
  const rating = course.stats?.rating;
  const hasRealRating = Boolean(rating && rating.count > 0 && rating.average != null);

  return (
    <article className="m-lift group bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_24px_rgba(24,20,61,0.05)] overflow-hidden flex flex-col justify-between">
      <div>
        {/* 16:9 Track Photo (same link as the title, so kept out of the Tab order) */}
        <Link
          href={`/courses/${course.slug}`}
          tabIndex={-1}
          aria-hidden="true"
          className="relative aspect-video w-full bg-[#303654] overflow-hidden block focus-visible:outline-2 focus-visible:outline-[#AE54C6]"
        >
          <Image
            src={photo.src}
            alt={photo.alt}
            fill
            loading={eagerImage ? "eager" : "lazy"}
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover object-center transition-transform duration-500 group-hover:scale-105"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#1D2026]/65 via-[#1D2026]/15 to-transparent"
          />
          <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-1.5">
            <span className="px-2.5 py-0.5 rounded-md bg-white/95 text-[#303654] text-[11px] font-extrabold shadow-2xs">
              {level}
            </span>
            <span className="px-2.5 py-0.5 rounded-md bg-[#303654]/90 text-white text-[11px] font-bold">
              Self-paced
            </span>
          </div>
          {previewCount > 0 && (
            <span className="absolute bottom-2.5 left-3 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#AE54C6] text-white text-[10.5px] font-bold">
              <PlayCircle className="w-3 h-3" />
              {previewCount} free {previewCount === 1 ? "preview" : "previews"}
            </span>
          )}
        </Link>

        {/* Body */}
        <div className="p-5 pb-4">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <span className="text-[11px] font-bold text-[#AE54C6] uppercase tracking-wider truncate">
              {course.badge}
            </span>
            {hasRealRating ? (
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#24292D] shrink-0">
                <Star className="w-3.5 h-3.5 fill-[#F7C32E] text-[#F7C32E]" />
                {rating!.average!.toFixed(1)}
                <span className="text-[11px] font-medium text-[#747579]">({rating!.count})</span>
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10.5px] font-extrabold shrink-0">
                New
              </span>
            )}
          </div>

          <Link
            href={`/courses/${course.slug}`}
            className="focus-visible:outline-2 focus-visible:outline-[#AE54C6] rounded"
          >
            <h3 className="text-[17px] font-extrabold text-[#24292D] group-hover:text-[#AE54C6] transition-colors leading-snug mb-1.5 line-clamp-2">
              {course.title}
            </h3>
          </Link>

          <p className="text-xs text-[#747579] leading-relaxed line-clamp-2 mb-3">
            {course.tagline}
          </p>

          <div className="text-xs font-semibold text-[#303654] mb-3">{course.tutor}</div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#747579]">
            <span className="inline-flex items-center gap-1">
              <BookOpen className="w-3.5 h-3.5 text-[#AE54C6]" />
              {lessonCount > 0 ? `${lessonCount} lessons` : "Syllabus ready"}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[#FD7E14]" />
              {lengthLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Footer: Progress bar for enrolled students OR clear Naira price */}
      <div className="px-5 py-4 border-t border-slate-100 bg-[#FAF8FF]/60">
        {enrolled && progress ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#303654]">Your progress</span>
              <span className="font-extrabold text-[#AE54C6]">{progress.percent}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#E5C8ED]/60 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#AE54C6] transition-all"
                style={{ width: `${Math.min(100, Math.max(0, progress.percent))}%` }}
              />
            </div>
            <Link
              href={`/courses/${course.slug}`}
              aria-label={`Continue learning: ${course.title}`}
              className="m-press w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#303654] hover:bg-[#24292D] text-white text-xs font-bold py-2.5 transition-colors"
            >
              <span>Continue learning</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="text-lg font-black text-[#24292D] leading-none">
                ₦{course.priceFull.toLocaleString()}
              </div>
              <div className="text-[11px] text-[#747579] mt-1">
                or 3 parts from ₦{course.deposit.toLocaleString()}
              </div>
            </div>
            <Link
              href={`/courses/${course.slug}`}
              aria-label={`View course: ${course.title}`}
              className="m-press inline-flex items-center gap-1 rounded-xl bg-[#AE54C6] hover:bg-[#933EB0] text-white text-xs font-bold px-3.5 py-2.5 transition-colors shrink-0"
            >
              <span>View course</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}
      </div>
    </article>
  );
}
