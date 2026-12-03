"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { BarChart3, BookOpen, Clock, GraduationCap, Star } from "lucide-react";
import { useLMS } from "@/context/LMSContext";
import { useCart } from "@/lib/cart";
import { getCourseCover } from "@/lib/course-covers";
import { formatCourseHours } from "@/components/CourseCard";
import type { LMSCourse } from "@/types/lms";

// A course card for /courses in the style of the owner's reference (the LMS
// theme's "All Courses" page): a big cover photo with a badge, "by" the
// tutor, the title, a row of facts, then the price and "View more". "list"
// lays the photo beside the text from sm up; "grid" puts it on top.
// Students who are enrolled see their progress instead of the price.
export function CatalogueCourseCard({
  course,
  view,
  eagerImage = false
}: {
  course: LMSCourse;
  view: "grid" | "list";
  eagerImage?: boolean;
}) {
  const { isEnrolled, getCourseProgress } = useLMS();
  const { has: isInCart, add: addToCart } = useCart();
  const enrolled = isEnrolled(course.id);
  const progress = enrolled ? getCourseProgress(course.id) : null;

  const cover = getCourseCover(course.slug);
  const level = course.level || "Beginner";
  const lessons =
    course.stats?.lessons ?? course.modules.reduce((sum, m) => sum + m.lessons.length, 0);
  const students = course.stats?.students ?? 0;
  const length = formatCourseHours(course.stats?.totalMinutes, course.duration);
  const rating = course.stats?.rating;
  const hasRating = Boolean(rating && rating.count > 0 && rating.average != null);
  const list = view === "list";
  const href = `/courses/${course.slug}`;

  return (
    <article
      className={`group bg-white rounded-2xl border border-[#E8E4F0] overflow-hidden flex transition-shadow hover:shadow-[0_10px_30px_rgba(48,54,84,0.10)] motion-reduce:transition-none ${
        list ? "flex-col sm:flex-row" : "flex-col"
      }`}
    >
      {/* Cover (same link as the title, so kept out of the Tab order) */}
      <Link
        href={href}
        tabIndex={-1}
        aria-hidden="true"
        className={`relative block overflow-hidden bg-[#303654] shrink-0 ${
          list ? "aspect-[16/10] sm:aspect-auto sm:w-[42%] sm:min-h-[190px]" : "aspect-[16/10]"
        }`}
      >
        <Image
          src={cover.src}
          alt={cover.alt}
          fill
          loading={eagerImage ? "eager" : "lazy"}
          sizes={list ? "(min-width: 1024px) 320px, (min-width: 640px) 42vw, 100vw" : "(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"}
          className="object-cover object-center transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
        {course.badge && (
          <span className="absolute top-3 left-3 px-3 py-1 rounded-md bg-[#303654] text-white text-xs font-bold shadow-sm">
            {course.badge}
          </span>
        )}
      </Link>

      <div className="flex-1 flex flex-col p-5 min-w-0">
        <p className="text-xs text-[#645F80]">
          by <span className="font-semibold text-[#303654]">{course.tutor}</span>
        </p>
        <h3 className="mt-1.5 font-display text-lg font-bold text-[#24292D] leading-snug line-clamp-2">
          <Link
            href={href}
            className="hover:text-[#AE54C6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#AE54C6] rounded"
          >
            {course.title}
          </Link>
        </h3>

        <ul className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#645F80]">
          <li className="inline-flex items-center gap-1.5">
            <Clock aria-hidden="true" className="w-3.5 h-3.5 text-[#AE54C6]" />
            {length}
          </li>
          {students > 0 && (
            <li className="inline-flex items-center gap-1.5">
              <GraduationCap aria-hidden="true" className="w-3.5 h-3.5 text-[#AE54C6]" />
              {students.toLocaleString()} {students === 1 ? "student" : "students"}
            </li>
          )}
          {list && (
            <li className="inline-flex items-center gap-1.5">
              <BarChart3 aria-hidden="true" className="w-3.5 h-3.5 text-[#AE54C6]" />
              {level}
            </li>
          )}
          <li className="inline-flex items-center gap-1.5">
            <BookOpen aria-hidden="true" className="w-3.5 h-3.5 text-[#AE54C6]" />
            {lessons > 0 ? `${lessons} ${lessons === 1 ? "lesson" : "lessons"}` : "Syllabus ready"}
          </li>
          {hasRating && (
            <li className="inline-flex items-center gap-1">
              <Star aria-hidden="true" className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
              <span className="sr-only">Rated</span>
              {rating!.average!.toFixed(1)}
              <span className="sr-only">out of 5 from</span> ({rating!.count})
            </li>
          )}
        </ul>

        {list && course.tagline && (
          <p className="mt-3 text-sm text-[#645F80] leading-relaxed line-clamp-2 hidden sm:block">{course.tagline}</p>
        )}

        <div className="mt-auto pt-4">
          <div className="border-t border-[#EEEAF4] pt-4 flex items-center justify-between gap-3">
            {enrolled && progress ? (
              <>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-[#303654]">Your progress</span>
                    <span className="font-bold text-[#AE54C6]">{progress.percent}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#F1E2F5] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#AE54C6]"
                      style={{ width: `${Math.min(100, Math.max(0, progress.percent))}%` }}
                    />
                  </div>
                </div>
                <Link
                  href={href}
                  aria-label={`Continue learning: ${course.title}`}
                  className="shrink-0 text-sm font-bold text-[#303654] hover:text-[#AE54C6] hover:underline"
                >
                  Continue
                </Link>
              </>
            ) : (
              <>
                <p className="min-w-0">
                  <span className="font-display text-base font-black text-[#AE54C6]">
                    ₦{course.priceFull.toLocaleString()}
                  </span>
                  <span className="ml-2 text-xs text-[#645F80]">
                    or 3 parts from ₦{course.deposit.toLocaleString()}
                  </span>
                </p>
                <div className="shrink-0 flex items-center gap-3">
                  {isInCart(course.id) ? (
                    <Link
                      href="/cart"
                      aria-label={`${course.title} in cart, view cart`}
                      className="text-xs font-bold text-[#AE54C6] hover:underline"
                    >
                      In cart
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => addToCart(course.id, "full")}
                      aria-label={`Add ${course.title} to cart`}
                      className="text-xs font-bold text-[#AE54C6] hover:underline cursor-pointer"
                    >
                      Add to cart
                    </button>
                  )}
                  <Link
                    href={href}
                    aria-label={`View more: ${course.title}`}
                    className="text-sm font-bold text-[#303654] hover:text-[#AE54C6] hover:underline"
                  >
                    View more
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
