"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Star } from "lucide-react";
import { useLMS } from "@/context/LMSContext";
import { getCourseCover } from "@/lib/course-covers";
import type { LMSCourse } from "@/types/lms";

export function MoreCoursesSection({ course }: { course: LMSCourse }) {
  const { courses } = useLMS();

  const otherCourses = courses.filter(
    (c) => c.id !== course.id && c.slug !== course.slug
  );

  if (otherCourses.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="more-courses-heading"
      className="bg-white py-12 md:py-16 border-t border-slate-100"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2
          id="more-courses-heading"
          className="font-display text-2xl sm:text-3xl font-extrabold text-[#303654] tracking-tight mb-8"
        >
          More courses like this
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {otherCourses.map((item) => {
            const cover = getCourseCover(item.slug);
            const lessonCount =
              item.stats?.lessons ??
              item.modules.reduce((sum, m) => sum + m.lessons.length, 0);
            const totalMinutes = item.stats?.totalMinutes ?? 0;
            const hoursLabel =
              totalMinutes >= 60
                ? `${Math.round(totalMinutes / 60)}h`
                : totalMinutes > 0
                  ? `${totalMinutes}m`
                  : item.duration;
            const levelLabel = item.level ?? "Beginner";
            const ratingCount = item.stats?.rating?.count ?? 0;
            const ratingAverage = item.stats?.rating?.average ?? null;

            return (
              <Link
                key={item.id}
                href={`/courses/${item.slug}`}
                className="group flex flex-col rounded-xl border border-slate-200 bg-white overflow-hidden hover:border-[#AE54C6]/60 hover:shadow-md transition-all motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#AE54C6]"
              >
                <div className="relative aspect-[16/10] w-full bg-slate-100 overflow-hidden">
                  <Image
                    src={cover.src}
                    alt={cover.alt}
                    fill
                    loading="lazy"
                    sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                    className="object-cover object-center group-hover:scale-105 transition-transform duration-300 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                  />
                </div>

                <div className="p-4 flex flex-col flex-1 justify-between gap-2.5">
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-bold text-[#303654] group-hover:text-[#AE54C6] transition-colors motion-reduce:transition-none line-clamp-2">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-600">By {item.tutor}</p>

                    {ratingCount > 0 && ratingAverage !== null && (
                      <div className="flex items-center gap-1 pt-0.5 text-xs font-bold text-[#303654]">
                        <Star
                          className="w-3.5 h-3.5 fill-[#F7C32E] text-[#F7C32E]"
                          aria-hidden="true"
                        />
                        <span>{ratingAverage.toFixed(1)}</span>
                        <span className="font-normal text-slate-500">
                          ({ratingCount})
                        </span>
                      </div>
                    )}

                    <p className="text-xs text-slate-500 pt-0.5">
                      {hoursLabel} · {lessonCount}{" "}
                      {lessonCount === 1 ? "lesson" : "lessons"} · {levelLabel}
                    </p>
                  </div>

                  <p className="text-base font-extrabold text-[#303654] pt-1">
                    ₦{item.priceFull.toLocaleString("en-NG")}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
