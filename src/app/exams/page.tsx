"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { useLMS } from "@/context/LMSContext";
import { apiFetch } from "@/lib/api-client";
import { formatLagosDateTime } from "@/lib/lagos-time";
import type { StudentExamListItem } from "@/types/lms";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  ShieldAlert
} from "lucide-react";

function examBadge(exam: StudentExamListItem) {
  switch (exam.state) {
    case "in_progress":
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          In progress
        </span>
      );
    case "open":
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
          Open now
        </span>
      );
    case "upcoming":
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAF8FF] border border-[#E8E4F0] text-[#303654] text-xs font-bold">
          Opens {formatLagosDateTime(exam.opensAt)}
        </span>
      );
    case "submitted":
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
          Submitted, results pending
        </span>
      );
    case "missed":
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-50 text-red-700 text-xs font-bold">
          Missed window
        </span>
      );
    case "released":
      if (exam.result?.voided) {
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-50 text-red-700 text-xs font-bold">
            <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
            Voided
          </span>
        );
      }
      return (
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
            exam.result?.passed
              ? "bg-emerald-100 text-emerald-800"
              : "bg-amber-100 text-amber-900"
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          {exam.result?.score != null
            ? `${exam.result.score}% (${exam.result.passed ? "Passed" : "Not passed"})`
            : "Results released"}
        </span>
      );
  }
}

export default function StudentExamsPage() {
  const { user, isHydrated } = useLMS();
  const [exams, setExams] = useState<StudentExamListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isHydrated || !user) return;
    let active = true;
    (async () => {
      try {
        const res = await apiFetch("/api/exams/mine");
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (active) setError(data.error || "Could not load exams.");
          return;
        }
        if (active) setExams(Array.isArray(data.exams) ? data.exams : []);
      } catch {
        if (active) setError("Could not reach the server. Please try again.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [isHydrated, user]);

  const openNow = exams.filter(
    (e) => e.state === "in_progress" || e.state === "open"
  );
  const upcoming = exams.filter((e) => e.state === "upcoming");
  const done = exams.filter(
    (e) => e.state === "submitted" || e.state === "missed" || e.state === "released"
  );

  const renderGroup = (title: string, items: StudentExamListItem[]) => {
    if (items.length === 0) return null;
    return (
      <section className="space-y-4">
        <h2 className="font-display text-xl font-extrabold text-[#303654]">
          {title}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((exam) => {
            const href =
              exam.state === "released"
                ? `/exams/${exam.id}/result`
                : `/exams/${exam.id}`;
            const actionLabel =
              exam.state === "in_progress"
                ? "Resume exam"
                : exam.state === "open"
                  ? "Open exam"
                  : exam.state === "released"
                    ? "View result"
                    : "View details";

            return (
              <div
                key={exam.id}
                className="rounded-2xl border border-[#E8E4F0] bg-white p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-xs"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#AE54C6]">
                      {exam.course.title}
                    </span>
                    {examBadge(exam)}
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#303654]">
                    {exam.title}
                  </h3>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#645F80]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#AE54C6]" aria-hidden="true" />
                      {exam.durationMinutes} min · {exam.questionCount} questions
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#AE54C6]" aria-hidden="true" />
                      Closes {formatLagosDateTime(exam.closesAt)}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-xs text-[#645F80]">
                    {exam.attemptsLeft > 0
                      ? `${exam.attemptsLeft} ${exam.attemptsLeft === 1 ? "attempt" : "attempts"} left`
                      : "No attempts left"}
                  </span>
                  <Link
                    href={href}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#303654] hover:bg-[#24292D] text-white text-xs font-bold transition-colors motion-reduce:transition-none"
                  >
                    <span>{actionLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FF] text-[#24292D]">
      <Navbar />
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        <div className="mb-8">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#AE54C6]">
            Formal assessments
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-black text-[#303654] mt-1">
            My Exams
          </h1>
          <p className="text-sm text-[#645F80] mt-1">
            All times are shown in West Africa Time (Lagos).
          </p>
        </div>

        {!isHydrated || (user && loading) ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="h-44 rounded-2xl border border-[#E8E4F0] bg-white animate-pulse"
              />
            ))}
          </div>
        ) : !user ? (
          <div className="rounded-2xl border border-[#E8E4F0] bg-white p-8 text-center">
            <p className="text-sm text-[#645F80] mb-4">
              Sign in to view your scheduled exams.
            </p>
            <Link
              href="/login"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#AE54C6] text-white text-sm font-bold"
            >
              Sign in
            </Link>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-5 flex items-center gap-3 text-sm text-red-800">
            <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : exams.length === 0 ? (
          <div className="rounded-2xl border border-[#E8E4F0] bg-white p-10 text-center">
            <ClipboardList
              className="w-10 h-10 text-[#AE54C6] mx-auto mb-3"
              aria-hidden="true"
            />
            <h2 className="font-display text-lg font-bold text-[#303654]">
              No exams scheduled yet
            </h2>
            <p className="text-sm text-[#645F80] mt-1">
              Published exams for your enrolled courses will appear here.
            </p>
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center mt-5 px-5 py-2.5 rounded-xl bg-[#303654] text-white text-xs font-bold"
            >
              Back to dashboard
            </Link>
          </div>
        ) : (
          <div className="space-y-10">
            {renderGroup("Open now", openNow)}
            {renderGroup("Upcoming", upcoming)}
            {renderGroup("Done", done)}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
