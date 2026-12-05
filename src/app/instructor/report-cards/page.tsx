"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { RequireRole } from "@/components/RequireRole";
import { apiFetch } from "@/lib/api-client";
import { formatLagosDate } from "@/lib/lagos-time";
import type { ManageReportCourse } from "@/types/lms";
import { ArrowLeft, ArrowRight, FileSpreadsheet } from "lucide-react";

function InstructorReportCoursesContent() {
  const [courses, setCourses] = useState<ManageReportCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiFetch("/api/report-cards/manage/courses");
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (active) setError(data.error || "Could not load courses.");
          return;
        }
        if (active) setCourses(Array.isArray(data.courses) ? data.courses : []);
      } catch {
        if (active) setError("Network error loading courses.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FF] text-[#24292D]">
      <Navbar />
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10 space-y-6">
        <div>
          <Link
            href="/instructor"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#645F80] hover:text-[#AE54C6] mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Instructor Studio
          </Link>
          <h1 className="font-display text-3xl font-black text-[#303654]">
            Report Cards
          </h1>
          <p className="text-sm text-[#645F80] mt-1">
            Generate, review, and release mid-course or end-of-course report cards.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-800">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="h-36 rounded-2xl border border-[#E8E4F0] bg-white animate-pulse"
              />
            ))}
          </div>
        ) : courses.length === 0 ? (
          <div className="rounded-2xl border border-[#E8E4F0] bg-white p-10 text-center text-sm text-[#645F80]">
            No courses assigned to you yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {courses.map((c) => (
              <Link
                key={c.id}
                href={`/instructor/report-cards/${c.id}`}
                className="group rounded-2xl border border-[#E8E4F0] bg-white p-5 sm:p-6 flex flex-col justify-between gap-4 hover:border-[#AE54C6] hover:shadow-md transition-all motion-reduce:transition-none"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#AE54C6]">
                      <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                      {c.roundCount} {c.roundCount === 1 ? "round" : "rounds"}
                    </span>
                    {c.access === "view" && (
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                        Read-only
                      </span>
                    )}
                  </div>
                  <h2 className="font-display text-lg font-extrabold text-[#303654] group-hover:text-[#AE54C6]">
                    {c.title}
                  </h2>
                  {c.latestRound ? (
                    <p className="text-xs text-[#645F80]">
                      Latest: <strong>{c.latestRound.title}</strong> ({c.latestRound.status})
                      {c.latestRound.releasedAt
                        ? ` · Released ${formatLagosDate(c.latestRound.releasedAt)}`
                        : ""}
                    </p>
                  ) : (
                    <p className="text-xs text-[#645F80]">No report rounds yet</p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-[#303654]">
                  <span>
                    Weights: {c.weights.exams}/{c.weights.attendance}/{c.weights.projects}/
                    {c.weights.quizzes}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#AE54C6]">
                    Open <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}

export default function InstructorReportCardsPage() {
  return (
    <RequireRole allow={["INSTRUCTOR", "ADMIN", "MANAGEMENT"]}>
      <InstructorReportCoursesContent />
    </RequireRole>
  );
}
