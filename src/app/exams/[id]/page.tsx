"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { useLMS } from "@/context/LMSContext";
import { apiFetch } from "@/lib/api-client";
import { formatLagosDateTime } from "@/lib/lagos-time";
import {
  getExamDeviceToken,
  saveExamPaperCache,
  setExamDeviceToken
} from "@/lib/exam-storage";
import type { ExamStartResponse, StudentExamDetail } from "@/types/lms";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Monitor,
  ShieldCheck,
  Wifi,
  WifiOff
} from "lucide-react";

export default function ExamIntroPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { user, isHydrated } = useLMS();

  const [exam, setExam] = useState<StudentExamDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const [fullscreenSupported, setFullscreenSupported] = useState(true);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const syncEnv = () => {
      setFullscreenSupported(
        typeof document !== "undefined" &&
          typeof document.documentElement.requestFullscreen === "function"
      );
      setOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    };
    const t = window.setTimeout(syncEnv, 0);
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    if (!isHydrated || !user) return;
    let active = true;
    (async () => {
      try {
        const res = await apiFetch(`/api/exams/${id}`);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (active) setError(data.error || "Could not load this exam.");
          return;
        }
        if (active) setExam(data as StudentExamDetail);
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

  const startAttempt = async (retryOnCollision = true) => {
    if (!exam || !agreed || starting) return;
    setStarting(true);
    setStartError(null);

    if (exam.rules.requireFullscreen && fullscreenSupported) {
      try {
        await document.documentElement.requestFullscreen();
      } catch {
        // Browser or headless environment may block programmatic fullscreen; server still starts
      }
    }

    try {
      const savedToken = getExamDeviceToken(exam.id);
      const headers: Record<string, string> = {};
      if (savedToken) headers["X-Exam-Device"] = savedToken;

      const res = await apiFetch(`/api/exams/${exam.id}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({ agreedToRules: true })
      });
      const data = await res.json().catch(() => ({}));

      if (res.status === 409 && data.code === "RETRY" && retryOnCollision) {
        setStarting(false);
        return startAttempt(false);
      }

      if (!res.ok) {
        setStartError(data.error || "Could not start the exam.");
        setStarting(false);
        return;
      }

      const paper = data as ExamStartResponse;
      setExamDeviceToken(exam.id, paper.deviceToken);
      saveExamPaperCache(exam.id, paper);
      router.push(`/exams/${exam.id}/write`);
    } catch {
      setStartError("Network error while starting the exam. Please try again.");
      setStarting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FF] text-[#24292D]">
      <Navbar />
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 md:py-12">
        <Link
          href="/exams"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#645F80] hover:text-[#AE54C6] mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Back to exams
        </Link>

        {!isHydrated || (user && loading) ? (
          <div className="h-80 rounded-2xl border border-[#E8E4F0] bg-white animate-pulse" />
        ) : !user ? (
          <div className="rounded-2xl border border-[#E8E4F0] bg-white p-8 text-center">
            <p className="text-sm text-[#645F80] mb-4">
              Sign in as a student to open this exam.
            </p>
            <Link
              href="/login"
              className="inline-flex px-5 py-2.5 rounded-xl bg-[#AE54C6] text-white text-sm font-bold"
            >
              Sign in
            </Link>
          </div>
        ) : error || !exam ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-5 flex items-center gap-3 text-sm text-red-800">
            <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{error || "Exam not found."}</span>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="rounded-2xl border border-[#E8E4F0] bg-white p-6 sm:p-8 shadow-xs">
              {exam.course && (
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#AE54C6]">
                  {exam.course.title}
                </span>
              )}
              <h1 className="font-display text-2xl sm:text-3xl font-black text-[#303654] mt-1">
                {exam.title}
              </h1>

              {exam.instructions && (
                <p className="mt-3 text-sm text-[#4A4568] leading-relaxed whitespace-pre-line">
                  {exam.instructions}
                </p>
              )}

              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-6 pt-6 border-t border-slate-100 text-xs">
                <div>
                  <dt className="text-[#645F80] font-semibold">Opens (Lagos)</dt>
                  <dd className="font-bold text-[#303654] mt-0.5">
                    {formatLagosDateTime(exam.opensAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#645F80] font-semibold">Closes (Lagos)</dt>
                  <dd className="font-bold text-[#303654] mt-0.5">
                    {formatLagosDateTime(exam.closesAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#645F80] font-semibold">Duration</dt>
                  <dd className="font-bold text-[#303654] mt-0.5">
                    {exam.durationMinutes} minutes
                  </dd>
                </div>
                <div>
                  <dt className="text-[#645F80] font-semibold">Questions</dt>
                  <dd className="font-bold text-[#303654] mt-0.5">
                    {exam.questionCount}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#645F80] font-semibold">Attempts</dt>
                  <dd className="font-bold text-[#303654] mt-0.5">
                    {exam.attemptsUsed} / {exam.maxAttempts} used
                  </dd>
                </div>
                <div>
                  <dt className="text-[#645F80] font-semibold">Pass mark</dt>
                  <dd className="font-bold text-[#303654] mt-0.5">
                    {exam.passingScore}%
                  </dd>
                </div>
              </dl>
            </div>

            {/* Quick browser/device check */}
            <div className="rounded-2xl border border-[#E8E4F0] bg-white p-5 space-y-3">
              <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#303654]">
                Device check
              </h2>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6 text-xs">
                <div className="flex items-center gap-2">
                  {online ? (
                    <Wifi className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                  ) : (
                    <WifiOff className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
                  )}
                  <span className={online ? "text-emerald-800 font-semibold" : "text-red-700 font-semibold"}>
                    {online ? "Connection online" : "You appear to be offline"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Monitor
                    className={`w-4 h-4 shrink-0 ${fullscreenSupported ? "text-emerald-600" : "text-amber-600"}`}
                    aria-hidden="true"
                  />
                  <span className="text-[#4A4568]">
                    {fullscreenSupported
                      ? "Full-screen mode supported"
                      : "Full screen isn't available on this device; tab switching is still recorded."}
                  </span>
                </div>
              </div>
            </div>

            {exam.state === "released" ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-bold text-sm text-emerald-950">
                      Results have been released
                    </p>
                    <p className="text-xs text-emerald-800">
                      View your score and breakdown on the result page.
                    </p>
                  </div>
                </div>
                <Link
                  href={`/exams/${exam.id}/result`}
                  className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#303654] text-white text-sm font-bold shrink-0"
                >
                  View result
                </Link>
              </div>
            ) : !exam.canStart && !exam.inProgress ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 flex items-center gap-3 text-sm text-amber-900">
                <Clock className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>
                  {exam.blockedReason ||
                    (exam.state === "upcoming"
                      ? `This exam opens at ${formatLagosDateTime(exam.opensAt)}.`
                      : exam.state === "submitted"
                        ? "You have submitted this exam. Your tutor will release results."
                        : "This exam cannot be started right now.")}
                </span>
              </div>
            ) : (
              <div className="rounded-2xl border border-[#E8E4F0] bg-white p-6 space-y-5 shadow-xs">
                <div className="flex items-start gap-3">
                  <ShieldCheck
                    className="w-5 h-5 text-[#AE54C6] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="space-y-2 text-sm text-[#303654] leading-relaxed">
                    <p>
                      This is a supervised exam. While you write it, BEMS records when you leave full
                      screen, switch to another tab or window, copy or paste, lose your connection,
                      or continue on another device, and the IP address and browser you start from.
                      Your tutor sees this record with your answers. Your screen, camera and
                      microphone are <strong>not</strong> recorded.{" "}
                      {exam.rules.maxWarnings
                        ? `After ${exam.rules.maxWarnings} warnings your exam is submitted automatically.`
                        : "Warnings are recorded for your tutor to review."}
                    </p>
                  </div>
                </div>

                <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FAF8FF] border border-[#E8E4F0] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#AE54C6] focus:ring-[#AE54C6]"
                  />
                  <span className="text-sm font-semibold text-[#303654]">
                    I understand and agree to these exam rules.
                  </span>
                </label>

                {startError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-red-800">
                    {startError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={!agreed || starting || !online}
                  onClick={() => startAttempt(true)}
                  className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3 rounded-xl bg-[#AE54C6] hover:bg-[#933EB0] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold transition-colors motion-reduce:transition-none cursor-pointer"
                >
                  {starting
                    ? "Opening exam..."
                    : exam.inProgress
                      ? "Resume exam"
                      : "Start exam"}
                </button>
              </div>
            )}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
