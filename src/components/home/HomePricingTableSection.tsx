"use client";

import React from "react";
import Link from "next/link";
import { useLMS } from "@/context/LMSContext";
import { ArrowRight, CheckCircle2, PlayCircle } from "lucide-react";

export function HomePricingTableSection() {
  const { courses } = useLMS();

  if (courses.length === 0) return null;

  return (
    <section id="pricing" className="scroll-mt-24 py-14 md:py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#AE54C6] block mb-1.5">
            Transparent tuition
          </span>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-[#24292D] tracking-tight mb-2">
            Course pricing
          </h2>
          <p className="text-sm sm:text-base text-[#645F80]">
            Pay once in full or start with a deposit and pay the remaining two parts at 30 and 60
            days.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {courses.map((course) => {
            const lessonsCount =
              course.stats?.lessons ??
              course.modules.reduce((sum, m) => sum + m.lessons.length, 0);

            return (
              <div
                key={course.id}
                className="m-lift bg-[#FAF8FF] rounded-2xl border border-[#F1E2F5] p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  <div>
                    <span className="inline-block px-2.5 py-0.5 rounded-md bg-white border border-[#E5C8ED] text-[#AE54C6] text-[11px] font-extrabold mb-2">
                      {course.level || "Beginner"}
                    </span>
                    <h3 className="text-lg font-black text-[#303654] leading-snug">
                      {course.title}
                    </h3>
                  </div>

                  <div className="pb-4 border-b border-[#E5C8ED]/70">
                    <div className="text-2xl font-black text-[#24292D]">
                      ₦{course.priceFull.toLocaleString()}
                    </div>
                    <div className="text-xs font-bold text-[#AE54C6] mt-1">
                      3 parts from ₦{course.deposit.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-[#645F80]">
                      (₦{course.priceParts.toLocaleString()} total in parts)
                    </div>
                  </div>

                  <ul className="space-y-2 text-xs text-[#303654]">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                      <span>
                        {lessonsCount > 0 ? `${lessonsCount} self-paced lessons` : "Full curriculum access"}
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                      <span>Tutor-marked projects &amp; final capstone</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                      <span>QR-verified certificate on completion</span>
                    </li>
                  </ul>
                </div>

                <div className="space-y-2">
                  <Link
                    href={`/subscriptions?course=${course.id}`}
                    className="m-press w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#AE54C6] hover:bg-[#933EB0] text-white text-xs font-bold py-2.5 transition-colors"
                  >
                    <span>Enrol now</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    href={`/courses/${course.slug}`}
                    className="m-press w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E5C8ED] bg-white hover:bg-[#F7EDF9] text-[#303654] text-xs font-bold py-2.5 transition-colors"
                  >
                    <PlayCircle className="w-3.5 h-3.5 text-[#AE54C6]" />
                    <span>Free preview</span>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
