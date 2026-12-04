"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { RequireRole } from "@/components/RequireRole";
import { apiFetch } from "@/lib/api-client";
import { describeExamEvent } from "@/lib/exam-storage";
import { formatLagosDateTime } from "@/lib/lagos-time";
import type {
  ExamAnswerValue,
  ExamReviewStatus,
  ManageExamSessionDetail
} from "@/types/lms";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck
} from "lucide-react";

function formatAns(
  options: string[],
  val: ExamAnswerValue | null | undefined
): string {
  if (val === null || val === undefined) return "No answer";
  if (typeof val === "string") return val.trim() || "No answer";
  if (Array.isArray(val)) {
    if (!val.length) return "No answer";
    // Short-text keys are the accepted answers themselves.
    if (val.every((v) => typeof v === "string")) return (val as unknown as string[]).join(" / ");
    return val.map((i) => options[i] ?? `Option ${i + 1}`).join(", ");
  }
  return options[val] ?? `Option ${val + 1}`;
}

function SessionReviewContent({ sessionId }: { sessionId: string }) {
  const [data, setData] = useState<ManageExamSessionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [note, setNote] = useState("");
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const loadSession = useCallback(async () => {
    try {
      const res = await apiFetch(`/api/exams/manage/sessions/${sessionId}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Could not load session.");
        return;
      }
      const detail = json as ManageExamSessionDetail;
      setData(detail);
      setNote(detail.session.reviewNote || "");
      const initOv: Record<string, string> = {};
      for (const [qid, pts] of Object.entries(detail.session.overrides || {})) {
        initOv[qid] = String(pts);
      }
      setOverrides(initOv);
      setError(null);
    } catch {
      setError("Network error loading session.");
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadSession();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadSession]);

  const submitReview = async (review?: ExamReviewStatus) => {
    if (!data) return;
    setSaving(true);
    setNotice(null);

    const parsedOverrides: Record<string, number | null> = {};
    for (const q of data.questions) {
      const raw = overrides[q.questionId];
      if (raw !== undefined && raw.trim() !== "") {
        parsedOverrides[q.questionId] = Number(raw);
      } else if (data.session.overrides?.[q.questionId] !== undefined) {
        parsedOverrides[q.questionId] = null;
      }
    }

    try {
      const res = await apiFetch(`/api/exams/manage/sessions/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(review ? { review } : {}),
          note,
          overrides: parsedOverrides
        })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(json.error || "Could not save review.");
        return;
      }
      setNotice("Review saved.");
      await loadSession();
    } catch {
      setNotice("Network error saving review.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FF] text-[#24292D]">
      <Navbar />
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10 space-y-6">
        {data && (
          <Link
            href={`/instructor/exams/${data.session.examId}/results`}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#645F80] hover:text-[#AE54C6]"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to results
          </Link>
        )}

        {notice && (
          <div className="rounded-xl border border-[#E8E4F0] bg-white p-3.5 text-xs font-semibold text-[#303654]">
            {notice}
          </div>
        )}

        {error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-800">
            {error}
          </div>
        ) : loading || !data ? (
          <div className="h-64 rounded-2xl border border-[#E8E4F0] bg-white animate-pulse" />
        ) : (
          <div className="space-y-6">
            {/* Header Summary */}
            <div className="rounded-2xl border border-[#E8E4F0] bg-white p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#AE54C6]">
                  {data.session.examTitle}
                </span>
                <h1 className="font-display text-2xl font-black text-[#303654] mt-1">
                  {data.session.student?.name || "Student"} · Attempt #
                  {data.session.attemptNo}
                </h1>
                <p className="text-xs text-[#645F80] mt-1">
                  Started {formatLagosDateTime(data.session.startedAt)} ·{" "}
                  {data.session.submittedAt
                    ? `Submitted ${formatLagosDateTime(data.session.submittedAt)}`
                    : "In progress"}{" "}
                  · Warnings: <strong>{data.session.warnings}</strong>
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Start IP: {data.session.startIp || "—"} · Last IP:{" "}
                  {data.session.lastIp || "—"}
                </p>
              </div>

              <div className="text-left md:text-right">
                <p className="font-display text-3xl font-black text-[#303654]">
                  {data.session.score !== null ? `${data.session.score}%` : "—"}
                </p>
                <p className="text-xs font-bold text-[#645F80]">
                  {data.session.pointsEarned ?? 0} / {data.session.pointsPossible ?? 0}{" "}
                  marks · Review: {data.session.review}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
              {/* Answers & Overrides */}
              <section className="space-y-4">
                <h2 className="font-display text-lg font-extrabold text-[#303654]">
                  Answers & marks
                </h2>
                {data.questions.map((q, idx) => (
                  <div
                    key={q.questionId}
                    className="rounded-2xl border border-[#E8E4F0] bg-white p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#AE54C6]">
                        Question {idx + 1} ({q.points} {q.points === 1 ? "mark" : "marks"})
                      </span>
                      <div className="flex items-center gap-2 text-xs">
                        <label className="font-semibold text-[#645F80]">
                          Override marks:
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={q.points}
                          placeholder={String(q.pointsEarned)}
                          value={overrides[q.questionId] ?? ""}
                          onChange={(e) =>
                            setOverrides((prev) => ({
                              ...prev,
                              [q.questionId]: e.target.value
                            }))
                          }
                          className="w-16 rounded-lg border border-[#D9D3E6] px-2 py-1 text-xs font-bold text-[#303654]"
                        />
                      </div>
                    </div>

                    <p className="font-bold text-sm text-[#303654]">{q.prompt}</p>

                    <div className="text-xs space-y-1 bg-[#FAF8FF] rounded-xl p-3 border border-[#E8E4F0]">
                      <p>
                        <span className="font-semibold text-[#645F80]">Student answer: </span>
                        <span className="font-bold text-[#303654]">
                          {formatAns(q.options, q.yourAnswer)}
                        </span>
                      </p>
                      <p>
                        <span className="font-semibold text-[#645F80]">Answer key: </span>
                        <span className="font-bold text-emerald-800">
                          {formatAns(q.options, q.correctAnswer)}
                        </span>
                      </p>
                    </div>
                  </div>
                ))}
              </section>

              {/* Event Timeline & Decision */}
              <aside className="space-y-5">
                <div className="rounded-2xl border border-[#E8E4F0] bg-white p-5 space-y-4">
                  <h2 className="font-display text-lg font-extrabold text-[#303654]">
                    Tutor decision
                  </h2>
                  <p className="text-xs text-[#645F80]">
                    Recorded events are evidence to weigh alongside the student&apos;s
                    answers, not proof of misconduct on their own.
                  </p>

                  <div>
                    <label className="block text-xs font-bold text-[#303654] mb-1">
                      Review note
                    </label>
                    <textarea
                      rows={3}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Optional note for audit and admissions..."
                      className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => submitReview("CLEAR")}
                      className="inline-flex items-center justify-center gap-1 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      Clear
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => submitReview("FLAGGED")}
                      className="inline-flex items-center justify-center gap-1 py-2 rounded-xl bg-amber-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                      Flag
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => submitReview("VOIDED")}
                      className="inline-flex items-center justify-center gap-1 py-2 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                      Void
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => submitReview()}
                    className="w-full py-2 rounded-xl border border-[#D9D3E6] text-xs font-bold text-[#303654] cursor-pointer disabled:opacity-50"
                  >
                    Save marks & note only
                  </button>
                </div>

                <div className="rounded-2xl border border-[#E8E4F0] bg-white p-5 space-y-3">
                  <h2 className="font-display text-base font-extrabold text-[#303654]">
                    Event timeline ({data.events.length})
                  </h2>
                  {data.events.length === 0 ? (
                    <p className="text-xs text-emerald-700 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      No integrity events recorded.
                    </p>
                  ) : (
                    <ul className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                      {data.events.map((ev) => (
                        <li
                          key={ev.id}
                          className="text-xs border-l-2 border-[#AE54C6]/40 pl-3 py-0.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#303654]">
                              {describeExamEvent(ev.type, ev.detail)}
                            </span>
                            {ev.counted && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                                Warning
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-[#645F80]">
                            {formatLagosDateTime(ev.at)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </aside>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}

export default function ExamSessionReviewPage({
  params
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = use(params);
  return (
    <RequireRole allow={["INSTRUCTOR", "ADMIN"]}>
      <SessionReviewContent sessionId={sessionId} />
    </RequireRole>
  );
}
