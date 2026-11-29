"use client";

import React, { use, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLMS } from "@/context/LMSContext";
import { LMS_COURSES } from "@/data/lms-data";
import { LMS_QUIZZES } from "@/data/assessment-data";
import { apiFetch } from "@/lib/api-client";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { QuizIntroView } from "@/components/quiz/QuizIntroView";
import { QuizRunnerView } from "@/components/quiz/QuizRunnerView";
import { QuizResultsView } from "@/components/quiz/QuizResultsView";
import type {
  QuizAnswerValue,
  QuizStartResponse,
  QuizStatusResponse,
  QuizSubmitResult
} from "@/types/lms";
import { ArrowLeft, Award, Lock } from "lucide-react";

type ScreenMode = "intro" | "taking" | "results";

export default function QuizAssessmentPage({
  params
}: {
  params: Promise<{ slug: string; quizId: string }>;
}) {
  const { slug, quizId } = use(params);
  const { courses, quizzes, isHydrated, refreshEnrollments } = useLMS();

  const course = useMemo(() => {
    return (
      courses.find((c) => c.slug === slug || c.id === slug) ||
      LMS_COURSES.find((c) => c.slug === slug || c.id === slug)
    );
  }, [courses, slug]);

  const resolvedQuiz = useMemo(() => {
    const courseId = course?.id || slug;
    // The exact quiz first: a course can have several quizzes, and a looser
    // match (same course) would open the wrong one. Older links that pass a
    // course id instead of a quiz id still fall back to the course's quiz.
    const exact = quizzes.find((q) => q.id === quizId) || LMS_QUIZZES.find((q) => q.id === quizId);
    if (exact) return exact;
    const loose = (q: { id: string; courseId: string }) =>
      q.courseId === quizId || q.courseId === courseId || q.id === `quiz-${courseId}`;
    return quizzes.find(loose) || LMS_QUIZZES.find(loose);
  }, [quizzes, quizId, course, slug]);

  const targetQuizId = resolvedQuiz?.id || quizId;

  const [mode, setMode] = useState<ScreenMode>("intro");
  const [status, setStatus] = useState<QuizStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [authErrorCode, setAuthErrorCode] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [paper, setPaper] = useState<QuizStartResponse | null>(null);
  const [starting, setStarting] = useState(false);

  const [result, setResult] = useState<QuizSubmitResult | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadStatus = useCallback(async () => {
    if (!targetQuizId) return;
    setStatusLoading(true);
    setAuthErrorCode(null);
    setErrorMsg(null);
    try {
      const res = await apiFetch(`/api/quizzes/${encodeURIComponent(targetQuizId)}/status`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAuthErrorCode(res.status);
        setErrorMsg(data?.error || "Could not load quiz.");
        setStatus(null);
        return;
      }
      setStatus(data as QuizStatusResponse);
    } catch {
      setErrorMsg("Could not reach the server. Please try again.");
    } finally {
      setStatusLoading(false);
    }
  }, [targetQuizId]);

  useEffect(() => {
    if (!isHydrated) return;
    void loadStatus();
  }, [isHydrated, loadStatus]);

  const handleStartQuiz = async () => {
    if (!targetQuizId) return;
    setStarting(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch(`/api/quizzes/${encodeURIComponent(targetQuizId)}/start`, {
        method: "POST"
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data?.error || "Could not start this quiz.");
        await loadStatus();
        return;
      }
      setPaper(data as QuizStartResponse);
      setResult(null);
      setMode("taking");
      window.scrollTo({ top: 0 });
    } finally {
      setStarting(false);
    }
  };

  const handleSubmitPaper = useCallback(
    async (answers: Record<string, QuizAnswerValue>) => {
      if (!paper) return;
      setSubmitting(true);
      setErrorMsg(null);
      try {
        const res = await apiFetch(
          `/api/quizzes/sessions/${encodeURIComponent(paper.sessionId)}/submit`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ answers })
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setErrorMsg(data?.error || "Could not submit your quiz.");
          return;
        }
        try {
          sessionStorage.removeItem(`bems_quiz_${paper.sessionId}`);
        } catch {
          // ignore
        }
        setResult(data.result as QuizSubmitResult);
        setPaper(null);
        setMode("results");
        await Promise.all([loadStatus(), refreshEnrollments()]);
        window.scrollTo({ top: 0 });
      } finally {
        setSubmitting(false);
      }
    },
    [paper, loadStatus, refreshEnrollments]
  );

  const handleReviewAttempt = async (attemptId: string) => {
    setErrorMsg(null);
    setStatusLoading(true);
    try {
      const res = await apiFetch(`/api/quizzes/attempts/${encodeURIComponent(attemptId)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.result) {
        setErrorMsg(data?.error || "Could not load attempt review.");
        return;
      }
      setResult(data.result as QuizSubmitResult);
      setMode("results");
      window.scrollTo({ top: 0 });
    } finally {
      setStatusLoading(false);
    }
  };

  if (!isHydrated || (statusLoading && !status && !authErrorCode)) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FAF8FF]">
        <Navbar />
        <div className="flex-1 flex items-center justify-center p-8 text-sm text-[#645F80]">
          Loading assessment…
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FF]">
      <Navbar />

      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <Link
            href={`/courses/${course?.slug || slug}`}
            className="m-press inline-flex items-center gap-1.5 text-xs font-bold text-[#645F80] hover:text-[#303654]"
          >
            <ArrowLeft className="w-4 h-4" /> Back to {course?.title || "Course"}
          </Link>
        </div>

        {authErrorCode === 401 ? (
          <div className="bg-white rounded-3xl border border-[#F1E2F5] p-8 text-center space-y-4 shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-[#F7EDF9] text-[#AE54C6] flex items-center justify-center mx-auto">
              <Lock className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-black text-[#303654]">Sign in to take this quiz</h1>
            <p className="text-sm text-[#645F80] max-w-md mx-auto">
              {errorMsg || "Please sign in with your BEMS account to view your attempts and start."}
            </p>
            <Link
              href={`/login?redirect=${encodeURIComponent(`/learn/${slug}/quiz/${quizId}`)}`}
            >
              <Button variant="purple">Sign in</Button>
            </Link>
          </div>
        ) : authErrorCode === 403 || authErrorCode === 404 || !status ? (
          <div className="bg-white rounded-3xl border border-[#F1E2F5] p-8 text-center space-y-4 shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-[#F7EDF9] text-[#AE54C6] flex items-center justify-center mx-auto">
              <Award className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-black text-[#303654]">
              {authErrorCode === 403 ? "Enrolment required" : "Quiz unavailable"}
            </h1>
            <p className="text-sm text-[#645F80] max-w-md mx-auto">
              {errorMsg || "We could not load this assessment."}
            </p>
            <Link href={`/courses/${course?.slug || slug}`}>
              <Button variant="purple">Back to Course</Button>
            </Link>
          </div>
        ) : mode === "taking" && paper ? (
          <QuizRunnerView
            paper={paper}
            submitting={submitting}
            submitError={errorMsg}
            onSubmit={handleSubmitPaper}
          />
        ) : mode === "results" && result ? (
          <QuizResultsView
            result={result}
            courseSlug={course?.slug || slug}
            canRetake={Boolean(status.canStart || status.inProgress)}
            blockedReason={status.blockedReason}
            nextAllowedAt={status.nextAllowedAt}
            onRetake={() => void handleStartQuiz()}
            onBackToIntro={() => {
              setMode("intro");
              void loadStatus();
            }}
          />
        ) : (
          <QuizIntroView
            status={status}
            courseSlug={course?.slug || slug}
            starting={starting}
            error={errorMsg}
            onStart={() => void handleStartQuiz()}
            onReviewAttempt={(attemptId) => void handleReviewAttempt(attemptId)}
          />
        )}
      </main>

      <Footer />
    </div>
  );
}
