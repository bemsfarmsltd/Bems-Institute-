"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { useLMS } from "@/context/LMSContext";
import { apiFetch } from "@/lib/api-client";
import { formatLagosDateTime } from "@/lib/lagos-time";
import type { ExamAnswerValue, ExamResultResponse } from "@/types/lms";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  ShieldAlert,
  XCircle
} from "lucide-react";

function formatReviewAnswer(
  options: string[],
  val: ExamAnswerValue | null | undefined
): string {
  if (val === null || val === undefined) return "No answer";
  if (typeof val === "string") return val.trim() || "No answer";
  if (Array.isArray(val)) {
    if (val.length === 0) return "No answer";
    // Short-text keys are the accepted answers themselves.
    if (val.every((v) => typeof v === "string")) return (val as unknown as string[]).join(" / ");
    return val.map((idx) => options[idx] ?? `Option ${idx + 1}`).join(", ");
  }
  return options[val] ?? `Option ${val + 1}`;
}

export default function ExamResultPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user, isHydrated } = useLMS();

  const [result, setResult] = useState<ExamResultResponse | null>(null);
  const [notReleased, setNotReleased] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isHydrated || !user) return;
    let active = true;
    (async () => {
      try {
        const res = await apiFetch(`/api/exams/${id}/result`);
        const data = await res.json().catch(() => ({}));
        if (res.status === 409 && data.code === "NOT_RELEASED") {
          if (active) setNotReleased(true);
          return;
        }
        if (!res.ok) {
          if (active) setError(data.error || "Could not load your result.");
          return;
        }
        if (active) setResult(data as ExamResultResponse);
      } catch {
        if (active) setError("Could not reach the server.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id, isHydrated, user]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FF] text-[#24292D]">
      <Navbar />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 md:py-12">
        <Link
          href="/exams"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#645F80] hover:text-[#AE54C6] mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Back to exams
        </Link>

        {!isHydrated || (user && loading) ? (
          <div className="h-64 rounded-2xl border border-[#E8E4F0] bg-white animate-pulse" />
        ) : !user ? (
          <div className="rounded-2xl border border-[#E8E4F0] bg-white p-8 text-center">
            <p className="text-sm text-[#645F80] mb-4">
              Sign in to view your exam result.
            </p>
            <Link
              href="/login"
              className="inline-flex px-5 py-2.5 rounded-xl bg-[#AE54C6] text-white text-sm font-bold"
            >
              Sign in
            </Link>
          </div>
        ) : notReleased ? (
          <div className="rounded-2xl border border-[#E8E4F0] bg-white p-8 text-center space-y-3">
            <Clock className="w-10 h-10 text-[#AE54C6] mx-auto" aria-hidden="true" />
            <h1 className="font-display text-2xl font-black text-[#303654]">
              Results pending
            </h1>
            <p className="text-sm text-[#645F80]">
              Your tutor hasn&apos;t released results for this exam yet. You&apos;ll be
              notified when they are available.
            </p>
            <Link
              href="/dashboard"
              className="inline-flex px-5 py-2.5 rounded-xl bg-[#303654] text-white text-xs font-bold"
            >
              Go to dashboard
            </Link>
          </div>
        ) : error || !result ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-5 flex items-center gap-3 text-sm text-red-800">
            <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{error || "Result unavailable."}</span>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="rounded-2xl border border-[#E8E4F0] bg-white p-6 sm:p-8 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#AE54C6]">
                    Exam Result
                  </span>
                  <h1 className="font-display text-2xl sm:text-3xl font-black text-[#303654] mt-1">
                    {result.title}
                  </h1>
                  {result.submittedAt && (
                    <p className="text-xs text-[#645F80] mt-1">
                      Submitted {formatLagosDateTime(result.submittedAt)}
                    </p>
                  )}
                </div>

                {result.voided ? (
                  <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-bold">
                    <ShieldAlert className="w-5 h-5" aria-hidden="true" />
                    Voided
                  </span>
                ) : (
                  <div className="text-left sm:text-right">
                    <div className="font-display text-4xl font-black text-[#303654]">
                      {result.score ?? 0}%
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 mt-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        result.passed
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {result.passed ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Passed (Pass mark {result.passingScore}%)
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Not passed (Pass mark {result.passingScore}%)
                        </>
                      )}
                    </span>
                  </div>
                )}
              </div>

              {result.voided ? (
                <div className="mt-6 rounded-xl border border-red-200 bg-red-50/70 p-4 text-sm text-red-900 leading-relaxed">
                  This exam paper was marked as voided during your tutor&apos;s review
                  and does not count toward your grade. Please contact your tutor or
                  admissions if you have questions or need a fresh attempt.
                </div>
              ) : (
                <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap gap-6 text-xs text-[#645F80]">
                  <span>
                    Marks earned:{" "}
                    <strong className="text-[#303654]">
                      {result.pointsEarned ?? 0} / {result.pointsPossible}
                    </strong>
                  </span>
                </div>
              )}
            </div>

            {result.review && result.review.length > 0 && (
              <section className="space-y-4">
                <h2 className="font-display text-xl font-extrabold text-[#303654]">
                  Question review
                </h2>
                <div className="space-y-4">
                  {result.review.map((q, idx) => (
                    <div
                      key={q.questionId}
                      className="rounded-2xl border border-[#E8E4F0] bg-white p-5 sm:p-6 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold uppercase tracking-wider text-[#AE54C6]">
                          Question {idx + 1}
                        </span>
                        <span
                          className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                            q.isCorrect
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-red-50 text-red-700"
                          }`}
                        >
                          {q.pointsEarned} / {q.points} marks
                        </span>
                      </div>
                      <p className="font-bold text-sm sm:text-base text-[#303654]">
                        {q.prompt}
                      </p>
                      <div className="text-xs space-y-1.5 bg-[#FAF8FF] rounded-xl p-3.5 border border-[#E8E4F0]">
                        <p>
                          <span className="font-semibold text-[#645F80]">
                            Your answer:{" "}
                          </span>
                          <span className="font-bold text-[#303654]">
                            {formatReviewAnswer(q.options, q.yourAnswer)}
                          </span>
                        </p>
                        <p>
                          <span className="font-semibold text-[#645F80]">
                            Correct answer:{" "}
                          </span>
                          <span className="font-bold text-emerald-800">
                            {formatReviewAnswer(q.options, q.correctAnswer)}
                          </span>
                        </p>
                        {q.explanation && (
                          <p className="text-[#4A4568] pt-1 border-t border-[#E8E4F0]">
                            {q.explanation}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
