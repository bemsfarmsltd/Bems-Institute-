"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { QuizAnswerValue, QuizStartQuestion, QuizStartResponse } from "@/types/lms";
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Clock } from "lucide-react";

function isQuestionAnswered(q: QuizStartQuestion, val: QuizAnswerValue | undefined): boolean {
  if (val === undefined || val === null) return false;
  if (q.type === "MULTIPLE") return Array.isArray(val) && val.length > 0;
  if (q.type === "SHORT_TEXT") return typeof val === "string" && val.trim().length > 0;
  return typeof val === "number";
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function QuizRunnerView({
  paper,
  submitting,
  submitError,
  onSubmit
}: {
  paper: QuizStartResponse;
  submitting: boolean;
  submitError: string | null;
  onSubmit: (answers: Record<string, QuizAnswerValue>) => Promise<void> | void;
}) {
  const storageKey = `bems_quiz_${paper.sessionId}`;
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, QuizAnswerValue>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const saved = sessionStorage.getItem(storageKey);
      return saved ? (JSON.parse(saved) as Record<string, QuizAnswerValue>) : {};
    } catch {
      return {};
    }
  });
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Server-synced countdown timer
  const arrivalRef = useRef<number>(Date.now());
  const serverOffsetMs = useMemo(() => {
    const serverMs = new Date(paper.serverTime).getTime();
    return Number.isNaN(serverMs) ? 0 : serverMs - arrivalRef.current;
  }, [paper.serverTime]);

  const deadlineMs = paper.deadline ? new Date(paper.deadline).getTime() : null;
  const [secondsLeft, setSecondsLeft] = useState<number | null>(() => {
    if (!deadlineMs) return null;
    return Math.max(0, Math.floor((deadlineMs - (Date.now() + serverOffsetMs)) / 1000));
  });

  const [liveWarning, setLiveWarning] = useState<string>("");
  const announced5mRef = useRef(false);
  const announced1mRef = useRef(false);
  const autoSubmittedRef = useRef(false);
  const answersRef = useRef(answers);
  answersRef.current = answers;

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(answers));
    } catch {
      // ignore storage quota errors
    }
  }, [answers, storageKey]);

  useEffect(() => {
    if (!deadlineMs) return;
    const tick = () => {
      const rem = Math.max(0, Math.floor((deadlineMs - (Date.now() + serverOffsetMs)) / 1000));
      setSecondsLeft(rem);
      if (rem <= 300 && rem > 60 && !announced5mRef.current) {
        announced5mRef.current = true;
        setLiveWarning("5 minutes remaining on this quiz.");
      }
      if (rem <= 60 && rem > 0 && !announced1mRef.current) {
        announced1mRef.current = true;
        setLiveWarning("1 minute remaining on this quiz.");
      }
      if (rem === 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        setLiveWarning("Time is up. Submitting your answers.");
        void onSubmit(answersRef.current);
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [deadlineMs, serverOffsetMs, onSubmit]);

  const questions = paper.questions;
  const current = questions[currentIdx];
  const answeredCount = questions.filter((q) => isQuestionAnswered(q, answers[q.id])).length;
  const unansweredCount = questions.length - answeredCount;
  const progressPercent = questions.length
    ? Math.round((answeredCount / questions.length) * 100)
    : 0;

  if (!current) return null;

  const currentAnswer = answers[current.id];

  const handleToggleMulti = (optIndex: number) => {
    setAnswers((prev) => {
      const existing = Array.isArray(prev[current.id]) ? (prev[current.id] as number[]) : [];
      const next = existing.includes(optIndex)
        ? existing.filter((x) => x !== optIndex)
        : [...existing, optIndex];
      return { ...prev, [current.id]: next };
    });
  };

  return (
    <div className="space-y-5">
      {/* Screen-reader announcements only at 5-min, 1-min, and expiry */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveWarning}
      </div>

      {/* Sticky Timer & Progress Bar */}
      <div className="sticky top-16 sm:top-20 z-30 bg-white/95 backdrop-blur-md rounded-2xl border border-[#E5C8ED] p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-extrabold text-[#AE54C6] uppercase tracking-wider">
              Question {currentIdx + 1} of {questions.length}
            </div>
            <div className="text-xs text-[#645F80]">
              {answeredCount} of {questions.length} answered ({progressPercent}%)
            </div>
          </div>

          {secondsLeft !== null && (
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono text-sm font-black border ${
                secondsLeft <= 60
                  ? "bg-rose-50 text-rose-700 border-rose-200"
                  : secondsLeft <= 300
                    ? "bg-amber-50 text-amber-800 border-amber-200"
                    : "bg-[#FAF8FF] text-[#303654] border-[#F1E2F5]"
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>{formatTimer(secondsLeft)}</span>
            </div>
          )}
        </div>

        <div className="w-full h-2 rounded-full bg-[#F7EDF9] overflow-hidden">
          <div
            className="h-full bg-[#AE54C6] transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {submitError && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm font-bold text-rose-700 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      {/* Question Card */}
      <section className="bg-white rounded-3xl border border-[#F1E2F5] p-5 sm:p-8 shadow-xs space-y-5">
        <div className="flex items-center justify-between gap-2">
          <span className="px-2.5 py-0.5 rounded-full bg-[#F7EDF9] text-[#AE54C6] text-[11px] font-extrabold">
            {current.type === "MULTIPLE"
              ? "Select all that apply"
              : current.type === "TRUE_FALSE"
                ? "True or False"
                : current.type === "SHORT_TEXT"
                  ? "Short answer"
                  : "Single choice"}
          </span>
          <span className="text-xs font-extrabold text-[#645F80]">
            {current.points} {current.points === 1 ? "point" : "points"}
          </span>
        </div>

        <h2 className="text-lg sm:text-xl font-extrabold text-[#303654] leading-snug">
          {current.prompt}
        </h2>

        {current.imageUrl && (
          <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 max-w-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={current.imageUrl}
              alt={current.prompt}
              className="w-full h-auto max-h-72 object-contain"
            />
          </div>
        )}

        {/* Inputs by Question Type */}
        {current.type === "SINGLE" && (
          <fieldset className="space-y-2.5">
            <legend className="sr-only">{current.prompt}</legend>
            {current.options.map((opt) => {
              const selected = currentAnswer === opt.index;
              return (
                <label
                  key={opt.index}
                  className={`flex items-start gap-3 p-4 rounded-xl border text-sm font-semibold cursor-pointer transition-colors ${
                    selected
                      ? "bg-[#F7EDF9] border-[#AE54C6] text-[#303654]"
                      : "bg-[#FAF8FF] border-[#F1E2F5] text-[#4A4568] hover:border-[#AE54C6]/50"
                  }`}
                >
                  <input
                    type="radio"
                    name={`q-${current.id}`}
                    checked={selected}
                    onChange={() =>
                      setAnswers((prev) => ({ ...prev, [current.id]: opt.index }))
                    }
                    className="mt-1 accent-[#AE54C6]"
                  />
                  <span>{opt.text}</span>
                </label>
              );
            })}
          </fieldset>
        )}

        {current.type === "MULTIPLE" && (
          <fieldset className="space-y-2.5">
            <legend className="sr-only">{current.prompt}</legend>
            {current.options.map((opt) => {
              const selectedArr = Array.isArray(currentAnswer) ? currentAnswer : [];
              const checked = selectedArr.includes(opt.index);
              return (
                <label
                  key={opt.index}
                  className={`flex items-start gap-3 p-4 rounded-xl border text-sm font-semibold cursor-pointer transition-colors ${
                    checked
                      ? "bg-[#F7EDF9] border-[#AE54C6] text-[#303654]"
                      : "bg-[#FAF8FF] border-[#F1E2F5] text-[#4A4568] hover:border-[#AE54C6]/50"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => handleToggleMulti(opt.index)}
                    className="mt-1 accent-[#AE54C6]"
                  />
                  <span>{opt.text}</span>
                </label>
              );
            })}
          </fieldset>
        )}

        {current.type === "TRUE_FALSE" && (
          <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label={current.prompt}>
            {current.options.map((opt) => {
              const selected = currentAnswer === opt.index;
              return (
                <button
                  key={opt.index}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() =>
                    setAnswers((prev) => ({ ...prev, [current.id]: opt.index }))
                  }
                  className={`m-press py-4 px-4 rounded-2xl border text-sm font-black cursor-pointer transition-colors ${
                    selected
                      ? "bg-[#AE54C6] border-[#AE54C6] text-white"
                      : "bg-[#FAF8FF] border-[#F1E2F5] text-[#303654] hover:border-[#AE54C6]"
                  }`}
                >
                  {opt.text}
                </button>
              );
            })}
          </div>
        )}

        {current.type === "SHORT_TEXT" && (
          <div>
            <label htmlFor={`short-${current.id}`} className="block text-xs font-bold text-[#645F80] mb-1.5">
              Your answer
            </label>
            <input
              id={`short-${current.id}`}
              type="text"
              value={typeof currentAnswer === "string" ? currentAnswer : ""}
              onChange={(e) =>
                setAnswers((prev) => ({ ...prev, [current.id]: e.target.value }))
              }
              placeholder="Type your answer here…"
              className="w-full px-4 py-3 rounded-xl border border-[#E5C8ED] bg-[#FAF8FF] text-sm text-[#303654] focus:outline-none focus:ring-2 focus:ring-[#AE54C6]"
            />
          </div>
        )}

        {/* Prev / Next / Submit */}
        <div className="pt-4 border-t border-[#F7EDF9] flex flex-wrap items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={currentIdx === 0}
            onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            className="gap-1.5 text-xs font-bold"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Previous
          </Button>

          <div className="flex items-center gap-2">
            {currentIdx < questions.length - 1 ? (
              <Button
                type="button"
                variant="purple"
                onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                className="gap-1.5 text-xs font-bold"
              >
                Next <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            ) : (
              <Button
                type="button"
                variant="purple"
                disabled={submitting}
                onClick={() => setConfirmOpen(true)}
                className="gap-1.5 text-xs font-black"
              >
                <CheckCircle2 className="w-4 h-4" /> Submit Quiz
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Keyboard-Accessible Question Navigator */}
      <nav
        aria-label="Question navigator"
        className="bg-white rounded-2xl border border-[#F1E2F5] p-4 sm:p-5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-extrabold text-[#303654]">Questions</span>
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="text-xs font-bold text-[#AE54C6] hover:underline cursor-pointer"
          >
            Finish &amp; Submit
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {questions.map((q, idx) => {
            const isCurr = idx === currentIdx;
            const isAns = isQuestionAnswered(q, answers[q.id]);
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => setCurrentIdx(idx)}
                aria-current={isCurr ? "step" : undefined}
                aria-label={`Question ${idx + 1}, ${isAns ? "answered" : "not answered"}${
                  isCurr ? ", current" : ""
                }`}
                className={`w-9 h-9 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer ${
                  isCurr
                    ? "bg-[#303654] text-white border-[#303654] ring-2 ring-[#AE54C6]/40"
                    : isAns
                      ? "bg-[#F7EDF9] text-[#AE54C6] border-[#AE54C6]/40"
                      : "bg-white text-[#645F80] border-slate-200 hover:border-[#AE54C6]"
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Submit Confirmation Modal */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-[#F1E2F5] space-y-4">
            <h3 className="text-lg font-black text-[#303654]">Submit your quiz?</h3>
            <p className="text-xs sm:text-sm text-[#645F80] leading-relaxed">
              {unansweredCount > 0
                ? `You have ${unansweredCount} unanswered ${
                    unansweredCount === 1 ? "question" : "questions"
                  }. Are you sure you want to submit now?`
                : `All ${questions.length} questions answered. Ready to submit for grading?`}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setConfirmOpen(false)}
                disabled={submitting}
              >
                Keep reviewing
              </Button>
              <Button
                type="button"
                variant="purple"
                size="sm"
                disabled={submitting}
                onClick={() => {
                  setConfirmOpen(false);
                  void onSubmit(answers);
                }}
              >
                {submitting ? "Submitting…" : "Yes, submit"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
