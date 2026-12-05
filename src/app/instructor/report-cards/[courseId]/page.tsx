"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { RequireRole } from "@/components/RequireRole";
import { apiFetch } from "@/lib/api-client";
import { formatLagosDateTime } from "@/lib/lagos-time";
import type { ReportWeights, RoundSummary } from "@/types/lms";
import { ArrowLeft, ArrowRight, Plus, Save } from "lucide-react";

interface CourseDetailResp {
  course: { id: string; title: string; slug: string };
  access: "manage" | "view";
  weights: ReportWeights;
  weightsAreDefault: boolean;
  canEditWeights: boolean;
  rounds: RoundSummary[];
}

function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function CourseReportCardsContent({ courseId }: { courseId: string }) {
  const router = useRouter();
  const [data, setData] = useState<CourseDetailResp | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [weights, setWeights] = useState<ReportWeights>({
    exams: 60,
    attendance: 15,
    projects: 15,
    quizzes: 10
  });
  const [savingWeights, setSavingWeights] = useState(false);

  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<"MID" | "FINAL">("MID");
  const [asOf, setAsOf] = useState(() => toLocalInput(new Date()));
  const [creating, setCreating] = useState(false);

  const loadCourse = useCallback(async () => {
    try {
      const res = await apiFetch(`/api/report-cards/manage/courses/${courseId}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Could not load course report cards.");
        return;
      }
      const d = json as CourseDetailResp;
      setData(d);
      setWeights(d.weights);
      setError(null);
    } catch {
      setError("Network error loading course.");
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadCourse();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadCourse]);

  const weightSum =
    Number(weights.exams) +
    Number(weights.attendance) +
    Number(weights.projects) +
    Number(weights.quizzes);

  const saveWeights = async (e: React.FormEvent) => {
    e.preventDefault();
    if (weightSum !== 100) return;
    setSavingWeights(true);
    setNotice(null);
    try {
      const res = await apiFetch(
        `/api/report-cards/manage/courses/${courseId}/weights`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(weights)
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(json.error || "Could not update weights.");
        return;
      }
      setNotice("Course weights updated.");
      await loadCourse();
    } finally {
      setSavingWeights(false);
    }
  };

  const createRound = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    setNotice(null);
    try {
      const res = await apiFetch(
        `/api/report-cards/manage/courses/${courseId}/rounds`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title.trim(),
            kind,
            asOf: asOf ? new Date(asOf).toISOString() : undefined
          })
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(json.error || "Could not create report card round.");
        setCreating(false);
        return;
      }
      router.push(`/instructor/report-cards/rounds/${json.round.id}`);
    } catch {
      setNotice("Network error creating round.");
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FF] text-[#24292D]">
      <Navbar />
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10 space-y-6">
        <div>
          <Link
            href="/instructor/report-cards"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#645F80] hover:text-[#AE54C6] mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            All report card courses
          </Link>
          <h1 className="font-display text-3xl font-black text-[#303654]">
            {data ? data.course.title : "Course report cards"}
          </h1>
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
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
            {/* Rounds List & Weights */}
            <div className="space-y-6">
              <div className="rounded-2xl border border-[#E8E4F0] bg-white p-6 space-y-4">
                <h2 className="font-display text-lg font-extrabold text-[#303654]">
                  Report rounds ({data.rounds.length})
                </h2>

                {data.rounds.length === 0 ? (
                  <p className="text-xs text-[#645F80]">
                    No report card rounds yet for this course.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {data.rounds.map((r) => (
                      <Link
                        key={r.id}
                        href={`/instructor/report-cards/rounds/${r.id}`}
                        className="rounded-xl border border-[#E8E4F0] bg-[#FAF8FF] p-4 flex items-center justify-between gap-4 hover:border-[#AE54C6] transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-sm text-[#303654]">
                              {r.title}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                r.status === "RELEASED"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-amber-100 text-amber-900"
                              }`}
                            >
                              {r.status}
                            </span>
                          </div>
                          <p className="text-xs text-[#645F80] mt-1">
                            {r.kind === "FINAL" ? "End of course" : "Mid-course"} ·{" "}
                            {r.cardCount} students · As of{" "}
                            {formatLagosDateTime(r.asOf)}
                          </p>
                        </div>
                        <ArrowRight
                          className="w-4 h-4 text-[#AE54C6] shrink-0"
                          aria-hidden="true"
                        />
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {/* Course Weights */}
              <form
                onSubmit={saveWeights}
                className="rounded-2xl border border-[#E8E4F0] bg-white p-6 space-y-4 text-xs"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-extrabold text-[#303654]">
                    Course weights
                  </h2>
                  <span
                    className={`font-bold ${
                      weightSum === 100 ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    Sum: {weightSum}%
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {(["exams", "attendance", "projects", "quizzes"] as const).map(
                    (k) => (
                      <div key={k}>
                        <label className="block font-bold text-[#303654] capitalize mb-1">
                          {k} (%)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          disabled={!data.canEditWeights}
                          value={weights[k]}
                          onChange={(e) =>
                            setWeights((prev) => ({
                              ...prev,
                              [k]: Number(e.target.value)
                            }))
                          }
                          className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-sm disabled:bg-slate-50"
                        />
                      </div>
                    )
                  )}
                </div>

                {data.canEditWeights && (
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingWeights || weightSum !== 100}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#303654] text-white font-bold disabled:opacity-40 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" aria-hidden="true" />
                      {savingWeights ? "Saving…" : "Save weights"}
                    </button>
                  </div>
                )}
              </form>
            </div>

            {/* New Report Cards Form */}
            {data.access === "manage" && (
              <form
                onSubmit={createRound}
                className="rounded-2xl border border-[#E8E4F0] bg-white p-6 space-y-4 text-xs"
              >
                <h2 className="font-display text-lg font-extrabold text-[#303654] flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-[#AE54C6]" aria-hidden="true" />
                  New report cards
                </h2>

                <div>
                  <label className="block font-bold text-[#303654] mb-1">
                    Round title
                  </label>
                  <input
                    required
                    type="text"
                    maxLength={120}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Mid-course report"
                    className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <span className="block font-bold text-[#303654]">Report kind</span>
                  <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[#E8E4F0] cursor-pointer">
                    <input
                      type="radio"
                      name="round-kind"
                      checked={kind === "MID"}
                      onChange={() => setKind("MID")}
                      className="mt-0.5"
                    />
                    <span>
                      <strong className="text-[#303654] block">Mid-course</strong>
                      <span className="text-[#645F80]">
                        Counts graded work and attendance so far; unsubmitted projects are skipped.
                      </span>
                    </span>
                  </label>
                  <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[#E8E4F0] cursor-pointer">
                    <input
                      type="radio"
                      name="round-kind"
                      checked={kind === "FINAL"}
                      onChange={() => setKind("FINAL")}
                      className="mt-0.5"
                    />
                    <span>
                      <strong className="text-[#303654] block">End of course</strong>
                      <span className="text-[#645F80]">
                        Counts all coursework; unsubmitted projects score 0.
                      </span>
                    </span>
                  </label>
                </div>

                <div>
                  <label className="block font-bold text-[#303654] mb-1">
                    As of date
                  </label>
                  <input
                    type="datetime-local"
                    value={asOf}
                    onChange={(e) => setAsOf(e.target.value)}
                    className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={creating}
                  className="w-full py-2.5 rounded-xl bg-[#AE54C6] text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {creating ? "Generating…" : "Generate draft cards"}
                </button>
              </form>
            )}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}

export default function CourseReportCardsPage({
  params
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = use(params);
  return (
    <RequireRole allow={["INSTRUCTOR", "ADMIN", "MANAGEMENT"]}>
      <CourseReportCardsContent courseId={courseId} />
    </RequireRole>
  );
}
