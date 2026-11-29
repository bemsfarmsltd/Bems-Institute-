"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { formatLagosDateTime } from "@/lib/lagos-time";
import type { QuizStatusResponse } from "@/types/lms";
import {
  Award,
  CheckCircle2,
  Clock,
  Eye,
  HelpCircle,
  Lock,
  PlayCircle,
  RotateCcw,
  XCircle
} from "lucide-react";

function formatDuration(seconds: number | null): string {
  if (seconds == null) return "—";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function formatCountdownMs(ms: number): string {
  if (ms <= 0) return "Ready now";
  const totalSec = Math.ceil(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export function QuizIntroView({
  status,
  courseSlug,
  starting,
  error,
  onStart,
  onReviewAttempt
}: {
  status: QuizStatusResponse;
  courseSlug: string;
  starting: boolean;
  error: string | null;
  onStart: () => void;
  onReviewAttempt: (attemptId: string) => void;
}) {
  const { quiz, attempts, bestScore, passed, attemptsLeft, nextAllowedAt, canStart, blockedReason, inProgress } =
    status;

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!nextAllowedAt) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [nextAllowedAt]);

  const cooldownMs = nextAllowedAt ? Math.max(0, new Date(nextAllowedAt).getTime() - nowMs) : 0;

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-3xl border border-[#F1E2F5] p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#AE54C6]">
              Course Assessment
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-[#303654]">{quiz.title}</h1>
          </div>
          {passed && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-extrabold">
              <CheckCircle2 className="w-4 h-4" /> Passed ({bestScore}%)
            </span>
          )}
        </div>

        {quiz.description && (
          <p className="text-sm text-[#645F80] leading-relaxed">{quiz.description}</p>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-[#FAF8FF] border border-[#F1E2F5] p-4">
            <div className="text-[11px] font-bold text-[#645F80] uppercase">Questions</div>
            <div className="text-lg font-black text-[#303654] mt-0.5">
              {quiz.questionCount}{" "}
              <span className="text-xs font-semibold text-[#645F80]">
                ({quiz.pointsPossible} pts)
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-[#FAF8FF] border border-[#F1E2F5] p-4">
            <div className="text-[11px] font-bold text-[#645F80] uppercase">Pass mark</div>
            <div className="text-lg font-black text-[#303654] mt-0.5">{quiz.passingScore}%</div>
          </div>

          <div className="rounded-2xl bg-[#FAF8FF] border border-[#F1E2F5] p-4">
            <div className="text-[11px] font-bold text-[#645F80] uppercase">Time limit</div>
            <div className="text-lg font-black text-[#303654] mt-0.5">
              {quiz.timeLimitMinutes ? `${quiz.timeLimitMinutes} mins` : "Untimed"}
            </div>
          </div>

          <div className="rounded-2xl bg-[#FAF8FF] border border-[#F1E2F5] p-4">
            <div className="text-[11px] font-bold text-[#645F80] uppercase">Attempts left</div>
            <div className="text-lg font-black text-[#303654] mt-0.5">
              {attemptsLeft === null ? "Unlimited" : attemptsLeft}
            </div>
          </div>
        </div>

        {bestScore !== null && (
          <div className="rounded-2xl bg-[#F7EDF9]/60 border border-[#E5C8ED] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <span className="font-bold text-[#303654] flex items-center gap-2">
              <Award className="w-4 h-4 text-[#AE54C6]" />
              Best score: <strong className="text-[#AE54C6]">{bestScore}%</strong>
            </span>
            <span className="text-[#645F80]">
              {attempts.length} {attempts.length === 1 ? "attempt" : "attempts"} taken
            </span>
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm font-bold text-rose-700">
            {error}
          </div>
        )}

        {!canStart && !inProgress ? (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-extrabold text-amber-900">
              <Lock className="w-4 h-4 shrink-0" />
              <span>{blockedReason || "You cannot start a new attempt right now."}</span>
            </div>
            {nextAllowedAt && cooldownMs > 0 && (
              <div className="text-xs font-bold text-amber-800 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>Next attempt opens in {formatCountdownMs(cooldownMs)}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              onClick={onStart}
              disabled={starting}
              variant="purple"
              size="lg"
              className="gap-2 text-sm font-black"
            >
              {inProgress ? <RotateCcw className="w-4 h-4" /> : <PlayCircle className="w-4 h-4" />}
              <span>
                {starting
                  ? "Preparing quiz…"
                  : inProgress
                    ? "Resume Quiz"
                    : attempts.length > 0
                      ? "Retake Quiz"
                      : "Start Quiz"}
              </span>
            </Button>

            <Link href={`/courses/${courseSlug}`}>
              <Button variant="outline" size="lg" className="text-sm font-bold">
                Back to Course
              </Button>
            </Link>
          </div>
        )}
      </section>

      {attempts.length > 0 && (
        <section className="bg-white rounded-3xl border border-[#F1E2F5] p-6 sm:p-8 shadow-xs space-y-4">
          <h2 className="text-lg font-black text-[#303654] flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[#AE54C6]" />
            Past Attempts
          </h2>
          <div className="divide-y divide-[#F7EDF9]">
            {attempts.map((a, idx) => (
              <div
                key={a.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-[#303654]">
                      Attempt #{attempts.length - idx} · {a.score}%
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        a.passed
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {a.passed ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <XCircle className="w-3 h-3" />
                      )}
                      {a.passed ? "Passed" : "Not passed"}
                    </span>
                    {a.late && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10.5px] font-bold">
                        Late
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#645F80]">
                    {formatLagosDateTime(a.attemptedAt)} · Time taken:{" "}
                    {formatDuration(a.timeTakenSeconds)}
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onReviewAttempt(a.id)}
                  className="gap-1.5 text-xs font-bold self-start sm:self-auto"
                >
                  <Eye className="w-3.5 h-3.5" /> Review
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
