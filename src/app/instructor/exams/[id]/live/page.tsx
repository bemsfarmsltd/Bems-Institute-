"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { RequireRole } from "@/components/RequireRole";
import { apiFetch } from "@/lib/api-client";
import { formatLagosDateTime } from "@/lib/lagos-time";
import type { ManageExamLiveResponse } from "@/types/lms";
import { ArrowLeft, Clock, PlusCircle, Wifi, WifiOff } from "lucide-react";

function LiveMonitorContent({ examId }: { examId: string }) {
  const [live, setLive] = useState<ManageExamLiveResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadLive = useCallback(async () => {
    try {
      const res = await apiFetch(`/api/exams/manage/${examId}/live`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not load live monitor.");
        return;
      }
      setLive(data as ManageExamLiveResponse);
      setError(null);
    } catch {
      setError("Network error polling live monitor.");
    } finally {
      setLoading(false);
    }
  }, [examId]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadLive();
    }, 0);
    const id = window.setInterval(() => {
      void loadLive();
    }, 15_000);
    return () => {
      window.clearTimeout(t);
      window.clearInterval(id);
    };
  }, [loadLive]);

  const grantExtraTime = async (sessionId: string, minutes: number) => {
    setBusyId(sessionId);
    setNotice(null);
    try {
      const res = await apiFetch(`/api/exams/manage/sessions/${sessionId}/extra-time`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ minutes })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(data.error || "Could not add extra time.");
        return;
      }
      setNotice(`Added ${minutes} extra minutes (new deadline ${formatLagosDateTime(data.deadline)}).`);
      await loadLive();
    } catch {
      setNotice("Network error adding extra time.");
    } finally {
      setBusyId(null);
    }
  };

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
              Live monitor
            </h1>
            <p className="text-xs text-[#645F80] mt-1">
              Updates every 15 seconds. Warnings are recorded signals for your judgement, not proof on their own.
            </p>
          </div>

          <Link
            href={`/instructor/exams/${examId}/results`}
            className="px-4 py-2 rounded-xl bg-[#303654] text-white text-xs font-bold"
          >
            View results
          </Link>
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
        ) : loading || !live ? (
          <div className="h-48 rounded-2xl border border-[#E8E4F0] bg-white animate-pulse" />
        ) : (
          <>
            <div className="grid grid-cols-3 gap-4">
              <div className="rounded-2xl border border-[#E8E4F0] bg-white p-4">
                <p className="text-xs font-semibold text-[#645F80]">Writing now</p>
                <p className="font-display text-2xl font-black text-[#303654] mt-1">
                  {live.writing.length}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E8E4F0] bg-white p-4">
                <p className="text-xs font-semibold text-[#645F80]">Submitted</p>
                <p className="font-display text-2xl font-black text-emerald-700 mt-1">
                  {live.submitted}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E8E4F0] bg-white p-4">
                <p className="text-xs font-semibold text-[#645F80]">Not started</p>
                <p className="font-display text-2xl font-black text-slate-600 mt-1">
                  {live.notStarted}
                </p>
              </div>
            </div>

            {live.writing.length === 0 ? (
              <div className="rounded-2xl border border-[#E8E4F0] bg-white p-8 text-center text-sm text-[#645F80]">
                No students are currently writing this exam.
              </div>
            ) : (
              <div className="rounded-2xl border border-[#E8E4F0] bg-white overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF8FF] border-b border-[#E8E4F0] text-[#645F80]">
                    <tr>
                      <th className="px-4 py-3 font-bold">Student</th>
                      <th className="px-4 py-3 font-bold">Status</th>
                      <th className="px-4 py-3 font-bold">Progress</th>
                      <th className="px-4 py-3 font-bold">Warnings</th>
                      <th className="px-4 py-3 font-bold">Deadline (Lagos)</th>
                      <th className="px-4 py-3 font-bold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {live.writing.map((w) => (
                      <tr key={w.sessionId}>
                        <td className="px-4 py-3.5 font-bold text-[#303654]">
                          {w.student.name}
                        </td>
                        <td className="px-4 py-3.5">
                          {w.online ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                              <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
                              Online
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-amber-700 font-bold">
                              <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
                              Offline ({formatLagosDateTime(w.lastSeenAt)})
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 font-semibold">
                          {w.answered} / {w.total} answered
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold ${
                              w.warnings > 0
                                ? "bg-amber-100 text-amber-900"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {w.warnings}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-[#645F80]">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            {formatLagosDateTime(w.deadline)}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <button
                            type="button"
                            disabled={busyId === w.sessionId}
                            onClick={() => grantExtraTime(w.sessionId, 10)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#D9D3E6] font-bold text-[#303654] hover:border-[#AE54C6] cursor-pointer disabled:opacity-50"
                          >
                            <PlusCircle className="w-3.5 h-3.5 text-[#AE54C6]" aria-hidden="true" />
                            +10 min
                          </button>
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
      <Footer />
    </div>
  );
}

export default function ExamLiveMonitorPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <RequireRole allow={["INSTRUCTOR", "ADMIN"]}>
      <LiveMonitorContent examId={id} />
    </RequireRole>
  );
}
