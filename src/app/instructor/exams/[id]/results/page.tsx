"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { RequireRole } from "@/components/RequireRole";
import { apiFetch, API_BASE_URL } from "@/lib/api-client";
import { formatLagosDateTime } from "@/lib/lagos-time";
import type { ExamReviewStatus, ManageExamResultsResponse } from "@/types/lms";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  RotateCcw,
  Send
} from "lucide-react";

function reviewBadge(status: ExamReviewStatus) {
  switch (status) {
    case "CLEAR":
      return "bg-emerald-100 text-emerald-800";
    case "FLAGGED":
      return "bg-amber-100 text-amber-900";
    case "VOIDED":
      return "bg-red-100 text-red-800";
    default:
      return "bg-slate-100 text-slate-700";
  }
}

function ExamResultsContent({ examId }: { examId: string }) {
  const [data, setData] = useState<ManageExamResultsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [releaseOpen, setReleaseOpen] = useState(false);
  const [releasing, setReleasing] = useState(false);
  const [grantBusyUser, setGrantBusyUser] = useState<string | null>(null);

  const loadResults = useCallback(async () => {
    try {
      const res = await apiFetch(`/api/exams/manage/${examId}/results`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Could not load results.");
        return;
      }
      setData(json as ManageExamResultsResponse);
      setError(null);
    } catch {
      setError("Network error loading results.");
    } finally {
      setLoading(false);
    }
  }, [examId]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadResults();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadResults]);

  const handleRelease = async () => {
    setReleasing(true);
    setNotice(null);
    try {
      const res = await apiFetch(`/api/exams/manage/${examId}/release`, {
        method: "POST"
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(json.error || "Could not release results.");
        setReleasing(false);
        return;
      }
      setReleaseOpen(false);
      setNotice("Results released to students.");
      await loadResults();
    } catch {
      setNotice("Network error releasing results.");
    } finally {
      setReleasing(false);
    }
  };

  const grantExtraAttempt = async (userId: string, name: string) => {
    setGrantBusyUser(userId);
    setNotice(null);
    try {
      const res = await apiFetch(`/api/exams/manage/${examId}/extra-attempt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(json.error || "Could not grant extra attempt.");
        return;
      }
      setNotice(`Granted an extra attempt to ${name}.`);
    } catch {
      setNotice("Network error granting extra attempt.");
    } finally {
      setGrantBusyUser(null);
    }
  };

  const csvUrl = `${API_BASE_URL}/api/exams/manage/${examId}/results?format=csv`;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FF] text-[#24292D]">
      <Navbar />
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href={`/instructor/exams/${examId}`}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#645F80] hover:text-[#AE54C6] mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Back to exam editor
            </Link>
            <h1 className="font-display text-3xl font-black text-[#303654]">
              Exam results
            </h1>
            <p className="text-xs text-[#645F80] mt-1">
              Warnings are evidence to review alongside answers, not proof on their own.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={csvUrl}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#D9D3E6] bg-white text-xs font-bold text-[#303654] hover:border-[#AE54C6]"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download CSV
            </a>

            {data && !data.summary.resultsReleasedAt && (
              <button
                type="button"
                onClick={() => setReleaseOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#AE54C6] hover:bg-[#933EB0] text-white text-xs font-bold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                Release results
              </button>
            )}
          </div>
        </div>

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
          <div className="h-52 rounded-2xl border border-[#E8E4F0] bg-white animate-pulse" />
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="rounded-2xl border border-[#E8E4F0] bg-white p-4">
                <p className="text-xs text-[#645F80] font-semibold">Submitted</p>
                <p className="font-display text-2xl font-black text-[#303654] mt-1">
                  {data.summary.submitted}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E8E4F0] bg-white p-4">
                <p className="text-xs text-[#645F80] font-semibold">Average</p>
                <p className="font-display text-2xl font-black text-[#303654] mt-1">
                  {data.summary.average !== null ? `${data.summary.average}%` : "—"}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E8E4F0] bg-white p-4">
                <p className="text-xs text-[#645F80] font-semibold">Pass rate</p>
                <p className="font-display text-2xl font-black text-emerald-700 mt-1">
                  {data.summary.passRate !== null ? `${data.summary.passRate}%` : "—"}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E8E4F0] bg-white p-4">
                <p className="text-xs text-[#645F80] font-semibold">Flagged</p>
                <p className="font-display text-2xl font-black text-amber-700 mt-1">
                  {data.summary.flagged}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E8E4F0] bg-white p-4">
                <p className="text-xs text-[#645F80] font-semibold">Status</p>
                <p className="text-xs font-bold text-[#303654] mt-2">
                  {data.summary.resultsReleasedAt ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      Released
                    </span>
                  ) : (
                    "Hidden from students"
                  )}
                </p>
              </div>
            </div>

            {data.rows.length === 0 ? (
              <div className="rounded-2xl border border-[#E8E4F0] bg-white p-8 text-center text-sm text-[#645F80]">
                No submitted exam papers yet.
              </div>
            ) : (
              <div className="rounded-2xl border border-[#E8E4F0] bg-white overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF8FF] border-b border-[#E8E4F0] text-[#645F80]">
                    <tr>
                      <th className="px-4 py-3 font-bold">Student</th>
                      <th className="px-4 py-3 font-bold">Attempt</th>
                      <th className="px-4 py-3 font-bold">Score</th>
                      <th className="px-4 py-3 font-bold">Warnings</th>
                      <th className="px-4 py-3 font-bold">Review</th>
                      <th className="px-4 py-3 font-bold">Submitted (Lagos)</th>
                      <th className="px-4 py-3 font-bold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.rows.map((row) => (
                      <tr key={row.sessionId}>
                        <td className="px-4 py-3.5 font-bold text-[#303654]">
                          {row.student.name}
                        </td>
                        <td className="px-4 py-3.5">#{row.attemptNo}</td>
                        <td className="px-4 py-3.5 font-bold">
                          {row.score !== null ? `${row.score}%` : "—"}{" "}
                          {row.passed !== null && (
                            <span className="text-[11px] font-normal text-[#645F80]">
                              ({row.passed ? "Pass" : "Fail"})
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold ${
                              row.warnings > 0
                                ? "bg-amber-100 text-amber-900"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {row.warnings}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold ${reviewBadge(
                              row.review
                            )}`}
                          >
                            {row.review}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-[#645F80]">
                          {row.submittedAt ? formatLagosDateTime(row.submittedAt) : "—"}
                        </td>
                        <td className="px-4 py-3.5 text-right space-x-2 whitespace-nowrap">
                          {!data.summary.resultsReleasedAt && (
                            <button
                              type="button"
                              disabled={grantBusyUser === row.student.id}
                              onClick={() =>
                                grantExtraAttempt(row.student.id, row.student.name)
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D9D3E6] font-bold text-[#303654] hover:border-[#AE54C6] cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" aria-hidden="true" />
                              Extra attempt
                            </button>
                          )}
                          <Link
                            href={`/instructor/exams/sessions/${row.sessionId}`}
                            className="inline-flex items-center px-3 py-1.5 rounded-lg bg-[#303654] text-white font-bold"
                          >
                            Review
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </main>

      {releaseOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="release-results-title"
            className="max-w-md w-full rounded-2xl bg-white p-6 space-y-4 shadow-2xl border border-[#E8E4F0]"
          >
            <h2 id="release-results-title" className="font-display text-xl font-black text-[#303654]">
              Release exam results?
            </h2>
            <p className="text-sm text-[#4A4568]">
              Students will be notified and able to view their scores (and question
              review if enabled). New attempts will be closed.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReleaseOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#D9D3E6] text-xs font-bold text-[#303654] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={releasing}
                onClick={handleRelease}
                className="px-5 py-2 rounded-xl bg-[#AE54C6] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {releasing ? "Releasing…" : "Confirm release"}
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}

export default function ExamResultsPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <RequireRole allow={["INSTRUCTOR", "ADMIN"]}>
      <ExamResultsContent examId={id} />
    </RequireRole>
  );
}
