"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { QuizReviewItem, QuizSubmitResult } from "@/types/lms";
import { Award, CheckCircle2, Clock, Lock, RotateCcw, XCircle } from "lucide-react";

function formatAnswerDisplay(
  item: QuizReviewItem,
  ans: QuizReviewItem["yourAnswer"] | QuizReviewItem["correctAnswer"]
): string {
  if (ans === null || ans === undefined) return "No answer";
  if (item.type === "SHORT_TEXT") {
    if (Array.isArray(ans)) return ans.join(" / ");
    return String(ans).trim() || "No answer";
  }
  const indices = Array.isArray(ans) ? (ans as number[]) : [ans as number];
  if (indices.length === 0) return "No answer";
  return indices.map((i) => item.options[i] ?? `Option ${i + 1}`).join(", ");
}

export function QuizResultsView({
  result,
  courseSlug,
  canRetake,
  blockedReason,
  nextAllowedAt,
  onRetake,
  onBackToIntro
}: {
  result: QuizSubmitResult;
  courseSlug: string;
  canRetake: boolean;
  blockedReason: string | null;
  nextAllowedAt: string | null;
  onRetake: () => void;
  onBackToIntro: () => void;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!nextAllowedAt) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [nextAllowedAt]);

  const cooldownSecs = nextAllowedAt
    ? Math.max(0, Math.ceil((new Date(nextAllowedAt).getTime() - nowMs) / 1000))
    : 0;

  return (
    <div className="space-y-6">
      {/* Score Summary */}
      <section className="bg-white rounded-3xl border border-[#F1E2F5] p-6 sm:p-8 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                result.passed
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-rose-50 text-rose-700"
              }`}
            >
              {result.passed ? (
                <CheckCircle2 className="w-7 h-7" />
              ) : (
                <XCircle className="w-7 h-7" />
              )}
            </div>
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#645F80]">
                {result.passed ? "Assessment Passed" : "Not Passed Yet"}
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-[#303654]">
                Score: {result.score}%
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-xs font-bold">
            <span className="px-3 py-1.5 rounded-xl bg-[#F7EDF9] border border-[#E5C8ED] text-[#AE54C6]">
              +{result.score} XP (best attempt)
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-[#FAF8FF] border border-[#F1E2F5] text-[#303654]">
              <Award className="w-3.5 h-3.5 inline mr-1 text-[#AE54C6]" />
              {result.pointsEarned} / {result.pointsPossible} pts (pass {result.passingScore}%)
            </span>
            {result.timeTakenSeconds !== null && (
              <span className="px-3 py-1.5 rounded-xl bg-[#FAF8FF] border border-[#F1E2F5] text-[#303654]">
                <Clock className="w-3.5 h-3.5 inline mr-1 text-[#AE54C6]" />
                {Math.floor(result.timeTakenSeconds / 60)}m {result.timeTakenSeconds % 60}s
              </span>
            )}
          </div>
        </div>

        {result.late && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900">
            Submitted after the time limit expired — scored 0%.
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2">
          {canRetake ? (
            <Button type="button" onClick={onRetake} variant="purple" className="gap-1.5 text-xs font-bold">
              <RotateCcw className="w-3.5 h-3.5" /> Retake Quiz
            </Button>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900">
              <Lock className="w-3.5 h-3.5" />
              {blockedReason ||
                (cooldownSecs > 0
                  ? `Retake available in ${Math.floor(cooldownSecs / 60)}m ${cooldownSecs % 60}s`
                  : "Retake unavailable")}
            </span>
          )}

          <Button type="button" variant="outline" onClick={onBackToIntro} className="text-xs font-bold">
            Quiz Overview
          </Button>

          <Link href={`/courses/${courseSlug}`}>
            <Button variant="outline" className="text-xs font-bold">
              Back to Course
            </Button>
          </Link>
        </div>
      </section>

      {/* Question-by-Question Review */}
      <section className="space-y-4">
        <h2 className="text-lg font-black text-[#303654]">Answer Review</h2>
        {result.review.map((item, idx) => (
          <div
            key={item.questionId}
            className={`bg-white rounded-2xl border p-5 sm:p-6 space-y-3 shadow-2xs ${
              item.correct ? "border-emerald-200" : "border-rose-200"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#645F80]">
                Question {idx + 1}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                  item.correct
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-rose-50 text-rose-700"
                }`}
              >
                {item.correct ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <XCircle className="w-3.5 h-3.5" />
                )}
                {item.correct ? "Correct" : "Incorrect"} · {item.pointsEarned}/{item.points} pts
              </span>
            </div>

            <h3 className="text-sm sm:text-base font-extrabold text-[#303654]">
              {item.prompt}
            </h3>

            {item.imageUrl && (
              <div className="rounded-xl overflow-hidden border border-slate-200 max-w-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.imageUrl} alt={item.prompt} className="w-full h-auto max-h-56 object-contain" />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[#FAF8FF] border border-[#F1E2F5] p-3">
                <div className="font-bold text-[#645F80] mb-0.5">Your answer</div>
                <div className="font-extrabold text-[#303654]">
                  {formatAnswerDisplay(item, item.yourAnswer)}
                </div>
              </div>
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3">
                <div className="font-bold text-emerald-800 mb-0.5">Right answer</div>
                <div className="font-extrabold text-emerald-900">
                  {formatAnswerDisplay(item, item.correctAnswer)}
                </div>
              </div>
            </div>

            {item.explanation && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-[#4A4568] leading-relaxed">
                <strong className="text-[#303654]">Explanation:</strong> {item.explanation}
              </div>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
