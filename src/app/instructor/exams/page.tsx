"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { RequireRole } from "@/components/RequireRole";
import { useLMS } from "@/context/LMSContext";
import { apiFetch } from "@/lib/api-client";
import { formatLagosDateTime } from "@/lib/lagos-time";
import type { ManageExamSummary } from "@/types/lms";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Edit3,
  Plus,
  X
} from "lucide-react";

function toLocalDateTimeInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function InstructorExamsContent() {
  const router = useRouter();
  const { courses } = useLMS();
  const [exams, setExams] = useState<ManageExamSummary[]>([]);
  const [courseFilter, setCourseFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [courseId, setCourseId] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [passingScore, setPassingScore] = useState(60);
  const [opensAt, setOpensAt] = useState(() =>
    toLocalDateTimeInput(new Date(Date.now() + 3600_000))
  );
  const [closesAt, setClosesAt] = useState(() =>
    toLocalDateTimeInput(new Date(Date.now() + 86_400_000))
  );

  const selectedCourseId = courseId || courses[0]?.id || "";

  const loadExams = useCallback(async () => {
    try {
      const qs = courseFilter ? `?courseId=${encodeURIComponent(courseFilter)}` : "";
      const res = await apiFetch(`/api/exams/manage${qs}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not load exams.");
        return;
      }
      setError(null);
      setExams(Array.isArray(data.exams) ? data.exams : []);
    } catch {
      setError("Network error loading exams.");
    } finally {
      setLoading(false);
    }
  }, [courseFilter]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadExams();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadExams]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !selectedCourseId) return;
    setCreating(true);
    setCreateError(null);
    try {
      const res = await apiFetch("/api/exams/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: selectedCourseId,
          title: title.trim(),
          durationMinutes: Number(durationMinutes),
          passingScore: Number(passingScore),
          opensAt: new Date(opensAt).toISOString(),
          closesAt: new Date(closesAt).toISOString()
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCreateError(data.error || "Could not create exam.");
        setCreating(false);
        return;
      }
      setCreateOpen(false);
      router.push(`/instructor/exams/${data.exam.id}`);
    } catch {
      setCreateError("Network error creating exam.");
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FF] text-[#24292D]">
      <Navbar />
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/instructor"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#645F80] hover:text-[#AE54C6] mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Instructor Studio
            </Link>
            <h1 className="font-display text-3xl font-black text-[#303654]">
              Manage Exams
            </h1>
            <p className="text-sm text-[#645F80] mt-1">
              Create formal exams, monitor live sittings, and review results.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter by course"
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="rounded-xl border border-[#D9D3E6] bg-white px-3 py-2 text-xs font-bold text-[#303654]"
            >
              <option value="">All courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#AE54C6] hover:bg-[#933EB0] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              New exam
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-800">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="h-28 rounded-2xl border border-[#E8E4F0] bg-white animate-pulse"
              />
            ))}
          </div>
        ) : exams.length === 0 ? (
          <div className="rounded-2xl border border-[#E8E4F0] bg-white p-10 text-center">
            <p className="font-bold text-base text-[#303654]">No exams yet</p>
            <p className="text-xs text-[#645F80] mt-1">
              Click &ldquo;New exam&rdquo; to set up a supervised exam for a course.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {exams.map((exam) => (
              <div
                key={exam.id}
                className="rounded-2xl border border-[#E8E4F0] bg-white p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[#AE54C6]">
                      {exam.course.title}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        exam.status === "PUBLISHED"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {exam.status}
                    </span>
                    {exam.resultsReleasedAt && (
                      <span className="px-2 py-0.5 rounded-full bg-[#F6ECF9] text-[#AE54C6] text-[11px] font-bold">
                        Results released
                      </span>
                    )}
                    {exam.flagged > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold">
                        <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                        {exam.flagged} flagged
                      </span>
                    )}
                  </div>

                  <h2 className="font-display text-lg font-bold text-[#303654] truncate">
                    {exam.title}
                  </h2>

                  <p className="text-xs text-[#645F80]">
                    {formatLagosDateTime(exam.opensAt)} –{" "}
                    {formatLagosDateTime(exam.closesAt)} · {exam.durationMinutes}{" "}
                    min · {exam.questionCount} questions ·{" "}
                    <strong className="text-[#303654]">{exam.writing}</strong>{" "}
                    writing ·{" "}
                    <strong className="text-[#303654]">{exam.submitted}</strong>{" "}
                    submitted
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    href={`/instructor/exams/${exam.id}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D9D3E6] text-xs font-bold text-[#303654] hover:border-[#AE54C6]"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    Edit
                  </Link>
                  <Link
                    href={`/instructor/exams/${exam.id}/live`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D9D3E6] text-xs font-bold text-[#303654] hover:border-[#AE54C6]"
                  >
                    <Activity className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    Live monitor
                  </Link>
                  <Link
                    href={`/instructor/exams/${exam.id}/results`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#303654] text-white text-xs font-bold hover:bg-[#24292D]"
                  >
                    <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                    Results
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-exam-title"
            className="max-w-lg w-full rounded-2xl bg-white p-6 space-y-4 shadow-2xl border border-[#E8E4F0] max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 id="new-exam-title" className="font-display text-xl font-black text-[#303654]">
                New exam
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close"
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-[#303654] mb-1">Course</label>
                <select
                  required
                  value={selectedCourseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2.5 text-sm"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#303654] mb-1">Exam title</label>
                <input
                  required
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Mid-Module Practical Assessment"
                  className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#303654] mb-1">
                    Duration (minutes)
                  </label>
                  <input
                    required
                    type="number"
                    min={1}
                    max={360}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#303654] mb-1">
                    Pass mark (%)
                  </label>
                  <input
                    required
                    type="number"
                    min={0}
                    max={100}
                    value={passingScore}
                    onChange={(e) => setPassingScore(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#303654] mb-1">Opens at</label>
                  <input
                    required
                    type="datetime-local"
                    value={opensAt}
                    onChange={(e) => setOpensAt(e.target.value)}
                    className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#303654] mb-1">Closes at</label>
                  <input
                    required
                    type="datetime-local"
                    value={closesAt}
                    onChange={(e) => setClosesAt(e.target.value)}
                    className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2.5 text-sm"
                  />
                </div>
              </div>

              {createError && (
                <p className="text-xs font-semibold text-red-700">{createError}</p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#D9D3E6] font-bold text-[#303654] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 rounded-xl bg-[#AE54C6] text-white font-bold disabled:opacity-50 cursor-pointer"
                >
                  {creating ? "Creating…" : "Create draft"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}

export default function InstructorExamsPage() {
  return (
    <RequireRole allow={["INSTRUCTOR", "ADMIN"]}>
      <InstructorExamsContent />
    </RequireRole>
  );
}
