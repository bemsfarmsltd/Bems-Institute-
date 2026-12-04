"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { formatLagosDateTime } from "@/lib/lagos-time";
import type { StudentExamListItem } from "@/types/lms";
import { ArrowRight, ClipboardList } from "lucide-react";

export function DashboardExamsCard() {
  const [exams, setExams] = useState<StudentExamListItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiFetch("/api/exams/mine");
        if (!res.ok) return;
        const data = (await res.json()) as { exams?: StudentExamListItem[] };
        if (active && Array.isArray(data.exams)) {
          setExams(data.exams.slice(0, 3));
        }
      } catch {
        // hide silently
      } finally {
        if (active) setLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (!loaded || exams.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Upcoming and open exams"
      className="bg-white rounded-2xl border border-[#F1E2F5] p-5 sm:p-6 shadow-xs"
    >
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <ClipboardList className="w-5 h-5 text-[#AE54C6]" aria-hidden="true" />
          <h3 className="font-display text-lg font-extrabold text-[#303654]">
            Exams
          </h3>
        </div>
        <Link
          href="/exams"
          className="inline-flex items-center gap-1 text-xs font-bold text-[#AE54C6] hover:underline"
        >
          <span>All exams</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {exams.map((exam) => {
          const href =
            exam.state === "released"
              ? `/exams/${exam.id}/result`
              : `/exams/${exam.id}`;
          const statusText =
            exam.state === "in_progress"
              ? "In progress"
              : exam.state === "open"
                ? "Open now"
                : exam.state === "upcoming"
                  ? `Opens ${formatLagosDateTime(exam.opensAt)}`
                  : exam.state === "submitted"
                    ? "Submitted, results pending"
                    : exam.state === "released" && exam.result?.voided
                      ? "Voided"
                      : exam.state === "released" && exam.result?.score != null
                        ? `${exam.result.score}%`
                        : "Closed";

          return (
            <Link
              key={exam.id}
              href={href}
              className="rounded-xl border border-[#E8E4F0] bg-[#FAF8FF] p-4 hover:border-[#AE54C6] transition-colors flex flex-col justify-between gap-2"
            >
              <div>
                <p className="text-[11px] font-bold text-[#AE54C6] truncate">
                  {exam.course.title}
                </p>
                <p className="font-bold text-sm text-[#303654] mt-0.5 line-clamp-2">
                  {exam.title}
                </p>
              </div>
              <span className="text-xs font-semibold text-[#645F80]">
                {statusText}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
