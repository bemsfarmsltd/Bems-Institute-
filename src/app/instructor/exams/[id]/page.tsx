"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { RequireRole } from "@/components/RequireRole";
import { useLMS } from "@/context/LMSContext";
import { apiFetch } from "@/lib/api-client";
import type { ManageExamDetail, ManageExamQuestion } from "@/types/lms";
import {
  Activity,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BarChart3,
  Download,
  Lock,
  Plus,
  Trash2,
  UploadCloud
} from "lucide-react";

function toDateTimeLocal(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function ExamEditorContent({ examId }: { examId: string }) {
  const router = useRouter();
  const { quizzes } = useLMS();

  const [exam, setExam] = useState<ManageExamDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [opensAt, setOpensAt] = useState("");
  const [closesAt, setClosesAt] = useState("");
  const [passingScore, setPassingScore] = useState(60);
  const [maxAttempts, setMaxAttempts] = useState(1);
  const [questionsPerPaper, setQuestionsPerPaper] = useState("");
  const [shuffleQuestions, setShuffleQuestions] = useState(true);
  const [shuffleOptions, setShuffleOptions] = useState(true);
  const [showReview, setShowReview] = useState(false);
  const [requireFullscreen, setRequireFullscreen] = useState(true);
  const [blockCopyPaste, setBlockCopyPaste] = useState(true);
  const [maxWarnings, setMaxWarnings] = useState("3");

  // New question form
  const [qType, setQType] = useState<ManageExamQuestion["type"]>("SINGLE");
  const [qPrompt, setQPrompt] = useState("");
  const [qOptionsText, setQOptionsText] = useState("Option A\nOption B\nOption C\nOption D");
  const [qCorrectIndex, setQCorrectIndex] = useState(0);
  const [qCorrectIndices, setQCorrectIndices] = useState<number[]>([0]);
  const [qAcceptedText, setQAcceptedText] = useState("");
  const [qPoints, setQPoints] = useState(1);
  const [qExplanation, setQExplanation] = useState("");
  const [addingQ, setAddingQ] = useState(false);

  const [importQuizId, setImportQuizId] = useState("");
  const [importing, setImporting] = useState(false);

  const hydrateForm = (ex: ManageExamDetail) => {
    setTitle(ex.title);
    setInstructions(ex.instructions || "");
    setDurationMinutes(ex.durationMinutes);
    setOpensAt(toDateTimeLocal(ex.opensAt));
    setClosesAt(toDateTimeLocal(ex.closesAt));
    setPassingScore(ex.passingScore);
    setMaxAttempts(ex.maxAttempts);
    setQuestionsPerPaper(ex.questionsPerPaper ? String(ex.questionsPerPaper) : "");
    setShuffleQuestions(ex.shuffleQuestions);
    setShuffleOptions(ex.shuffleOptions);
    setShowReview(ex.showReview);
    setRequireFullscreen(ex.requireFullscreen);
    setBlockCopyPaste(ex.blockCopyPaste);
    setMaxWarnings(ex.maxWarnings !== null ? String(ex.maxWarnings) : "");
  };

  const loadExam = useCallback(async () => {
    try {
      const res = await apiFetch(`/api/exams/manage/${examId}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not load exam.");
        return;
      }
      const ex = data.exam as ManageExamDetail;
      setExam(ex);
      hydrateForm(ex);
      setError(null);
    } catch {
      setError("Network error loading exam.");
    } finally {
      setLoading(false);
    }
  }, [examId]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadExam();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadExam]);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exam) return;
    setSaving(true);
    setNotice(null);
    try {
      const body = exam.started
        ? {
            instructions,
            closesAt: new Date(closesAt).toISOString()
          }
        : {
            title: title.trim(),
            instructions,
            durationMinutes: Number(durationMinutes),
            opensAt: new Date(opensAt).toISOString(),
            closesAt: new Date(closesAt).toISOString(),
            passingScore: Number(passingScore),
            maxAttempts: Number(maxAttempts),
            questionsPerPaper: questionsPerPaper.trim()
              ? Number(questionsPerPaper)
              : null,
            shuffleQuestions,
            shuffleOptions,
            showReview,
            requireFullscreen,
            blockCopyPaste,
            maxWarnings: maxWarnings.trim() ? Number(maxWarnings) : null
          };

      const res = await apiFetch(`/api/exams/manage/${exam.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(data.error || "Could not save exam settings.");
        return;
      }
      const updated = data.exam as ManageExamDetail;
      setExam(updated);
      hydrateForm(updated);
      setNotice("Exam settings saved.");
    } catch {
      setNotice("Network error saving settings.");
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async () => {
    if (!exam) return;
    setNotice(null);
    const endpoint =
      exam.status === "PUBLISHED"
        ? `/api/exams/manage/${exam.id}/unpublish`
        : `/api/exams/manage/${exam.id}/publish`;
    const res = await apiFetch(endpoint, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setNotice(data.error || "Could not update exam status.");
      return;
    }
    setExam(data.exam as ManageExamDetail);
    setNotice(
      data.exam.status === "PUBLISHED"
        ? "Exam published. Enrolled students have been notified."
        : "Exam moved back to draft."
    );
  };

  const deleteExam = async () => {
    if (!exam) return;
    const res = await apiFetch(`/api/exams/manage/${exam.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setNotice(data.error || "Could not delete exam.");
      return;
    }
    router.push("/instructor/exams");
  };

  const addQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exam || !qPrompt.trim()) return;
    setAddingQ(true);
    setNotice(null);

    const parsedOptions =
      qType === "TRUE_FALSE"
        ? ["True", "False"]
        : qType === "SHORT_TEXT"
          ? []
          : qOptionsText
              .split("\n")
              .map((s) => s.trim())
              .filter(Boolean);

    const accepted = qAcceptedText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      const res = await apiFetch(`/api/exams/manage/${exam.id}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: qType,
          prompt: qPrompt.trim(),
          options: parsedOptions,
          correctOption: qType === "SINGLE" || qType === "TRUE_FALSE" ? qCorrectIndex : 0,
          correctOptions: qType === "MULTIPLE" ? qCorrectIndices : [],
          acceptedAnswers: qType === "SHORT_TEXT" ? accepted : [],
          points: Number(qPoints),
          explanation: qExplanation.trim()
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(data.error || "Could not add question.");
        return;
      }
      setQPrompt("");
      setQExplanation("");
      setQAcceptedText("");
      await loadExam();
      setNotice("Question added.");
    } catch {
      setNotice("Network error adding question.");
    } finally {
      setAddingQ(false);
    }
  };

  const deleteQuestion = async (qid: string) => {
    if (!exam) return;
    const res = await apiFetch(`/api/exams/manage/${exam.id}/questions/${qid}`, {
      method: "DELETE"
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setNotice(data.error || "Could not remove question.");
      return;
    }
    await loadExam();
  };

  const moveQuestion = async (index: number, dir: -1 | 1) => {
    if (!exam) return;
    const target = index + dir;
    if (target < 0 || target >= exam.questions.length) return;
    const ids = exam.questions.map((q) => q.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(target, 0, moved);
    const res = await apiFetch(`/api/exams/manage/${exam.id}/order`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids })
    });
    if (res.ok) await loadExam();
  };

  const importFromQuiz = async () => {
    if (!exam || !importQuizId) return;
    setImporting(true);
    setNotice(null);
    try {
      const res = await apiFetch(`/api/exams/manage/${exam.id}/import-quiz`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quizId: importQuizId })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(data.error || "Could not import quiz questions.");
        return;
      }
      setImportQuizId("");
      await loadExam();
      setNotice("Quiz questions imported into this exam.");
    } finally {
      setImporting(false);
    }
  };

  const courseQuizzes = exam
    ? quizzes.filter((q) => q.courseId === exam.courseId)
    : [];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FF] text-[#24292D]">
      <Navbar />
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/instructor/exams"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#645F80] hover:text-[#AE54C6] mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              All exams
            </Link>
            <h1 className="font-display text-2xl sm:text-3xl font-black text-[#303654]">
              {exam ? exam.title : "Exam editor"}
            </h1>
          </div>

          {exam && (
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/instructor/exams/${exam.id}/live`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D9D3E6] bg-white text-xs font-bold text-[#303654]"
              >
                <Activity className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                Live monitor
              </Link>
              <Link
                href={`/instructor/exams/${exam.id}/results`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D9D3E6] bg-white text-xs font-bold text-[#303654]"
              >
                <BarChart3 className="w-3.5 h-3.5 text-[#AE54C6]" aria-hidden="true" />
                Results
              </Link>
              <button
                type="button"
                onClick={togglePublish}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                  exam.status === "PUBLISHED"
                    ? "border border-[#D9D3E6] bg-white text-[#303654]"
                    : "bg-[#AE54C6] text-white"
                }`}
              >
                <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
                {exam.status === "PUBLISHED" ? "Unpublish" : "Publish exam"}
              </button>
              {!exam.started && (
                <button
                  type="button"
                  onClick={deleteExam}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-red-200 bg-red-50 text-xs font-bold text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Delete
                </button>
              )}
            </div>
          )}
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
        ) : loading || !exam ? (
          <div className="h-64 rounded-2xl border border-[#E8E4F0] bg-white animate-pulse" />
        ) : (
          <div className="space-y-6">
            {exam.started && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-center gap-2.5 text-xs font-semibold text-amber-900">
                <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  Students have started this exam, so questions and core settings are locked. You can still update instructions or extend the closing time.
                </span>
              </div>
            )}

            {/* Settings Form */}
            <form
              onSubmit={saveSettings}
              className="rounded-2xl border border-[#E8E4F0] bg-white p-6 space-y-5 text-xs"
            >
              <h2 className="font-display text-lg font-extrabold text-[#303654]">
                Exam settings & anti-cheat rules
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-[#303654] mb-1">Title</label>
                  <input
                    disabled={exam.started}
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-sm disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#303654] mb-1">
                    Duration (minutes)
                  </label>
                  <input
                    disabled={exam.started}
                    type="number"
                    min={1}
                    max={360}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-sm disabled:bg-slate-50"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#303654] mb-1">
                  Instructions
                </label>
                <textarea
                  rows={3}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block font-bold text-[#303654] mb-1">Opens at</label>
                  <input
                    disabled={exam.started}
                    type="datetime-local"
                    value={opensAt}
                    onChange={(e) => setOpensAt(e.target.value)}
                    className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-sm disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#303654] mb-1">Closes at</label>
                  <input
                    type="datetime-local"
                    value={closesAt}
                    onChange={(e) => setClosesAt(e.target.value)}
                    className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#303654] mb-1">
                    Pass mark (%)
                  </label>
                  <input
                    disabled={exam.started}
                    type="number"
                    min={0}
                    max={100}
                    value={passingScore}
                    onChange={(e) => setPassingScore(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-sm disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#303654] mb-1">
                    Max attempts
                  </label>
                  <input
                    disabled={exam.started}
                    type="number"
                    min={1}
                    max={10}
                    value={maxAttempts}
                    onChange={(e) => setMaxAttempts(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-sm disabled:bg-slate-50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-[#303654] mb-1">
                    Random draw per paper (optional)
                  </label>
                  <input
                    disabled={exam.started}
                    type="number"
                    min={1}
                    placeholder="All questions"
                    value={questionsPerPaper}
                    onChange={(e) => setQuestionsPerPaper(e.target.value)}
                    className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-sm disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#303654] mb-1">
                    Auto-submit after N warnings (blank = never)
                  </label>
                  <input
                    disabled={exam.started}
                    type="number"
                    min={1}
                    max={20}
                    placeholder="3"
                    value={maxWarnings}
                    onChange={(e) => setMaxWarnings(e.target.value)}
                    className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-sm disabled:bg-slate-50"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-5 pt-1">
                <label className="inline-flex items-center gap-2 font-semibold text-[#303654]">
                  <input
                    disabled={exam.started}
                    type="checkbox"
                    checked={requireFullscreen}
                    onChange={(e) => setRequireFullscreen(e.target.checked)}
                  />
                  Require full screen
                </label>
                <label className="inline-flex items-center gap-2 font-semibold text-[#303654]">
                  <input
                    disabled={exam.started}
                    type="checkbox"
                    checked={blockCopyPaste}
                    onChange={(e) => setBlockCopyPaste(e.target.checked)}
                  />
                  Block copy & paste
                </label>
                <label className="inline-flex items-center gap-2 font-semibold text-[#303654]">
                  <input
                    disabled={exam.started}
                    type="checkbox"
                    checked={shuffleQuestions}
                    onChange={(e) => setShuffleQuestions(e.target.checked)}
                  />
                  Shuffle questions
                </label>
                <label className="inline-flex items-center gap-2 font-semibold text-[#303654]">
                  <input
                    disabled={exam.started}
                    type="checkbox"
                    checked={shuffleOptions}
                    onChange={(e) => setShuffleOptions(e.target.checked)}
                  />
                  Shuffle options
                </label>
                <label className="inline-flex items-center gap-2 font-semibold text-[#303654]">
                  <input
                    disabled={exam.started}
                    type="checkbox"
                    checked={showReview}
                    onChange={(e) => setShowReview(e.target.checked)}
                  />
                  Show answer review after release
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-[#303654] text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {saving ? "Saving…" : "Save settings"}
                </button>
              </div>
            </form>

            {/* Questions */}
            <div className="rounded-2xl border border-[#E8E4F0] bg-white p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-lg font-extrabold text-[#303654]">
                  Questions ({exam.questions.length})
                </h2>

                {!exam.started && courseQuizzes.length > 0 && (
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Select quiz to import"
                      value={importQuizId}
                      onChange={(e) => setImportQuizId(e.target.value)}
                      className="rounded-xl border border-[#D9D3E6] px-3 py-1.5 text-xs font-semibold"
                    >
                      <option value="">Import from a quiz…</option>
                      {courseQuizzes.map((q) => (
                        <option key={q.id} value={q.id}>
                          {q.title}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!importQuizId || importing}
                      onClick={importFromQuiz}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#D9D3E6] text-xs font-bold text-[#303654] disabled:opacity-40 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      Import
                    </button>
                  </div>
                )}
              </div>

              {exam.questions.length === 0 ? (
                <p className="text-xs text-[#645F80]">
                  No questions yet. Add questions below or import from a course quiz.
                </p>
              ) : (
                <ul className="space-y-3">
                  {exam.questions.map((q, idx) => (
                    <li
                      key={q.id}
                      className="rounded-xl border border-[#E8E4F0] bg-[#FAF8FF] p-4 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 text-[11px] font-bold text-[#AE54C6]">
                          <span>Q{idx + 1}</span>
                          <span>· {q.type}</span>
                          <span>· {q.points} pts</span>
                        </div>
                        <p className="text-sm font-bold text-[#303654]">{q.prompt}</p>
                      </div>

                      {!exam.started && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => moveQuestion(idx, -1)}
                            aria-label="Move up"
                            className="p-1.5 rounded-lg border border-[#E8E4F0] bg-white text-[#303654] cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveQuestion(idx, 1)}
                            aria-label="Move down"
                            className="p-1.5 rounded-lg border border-[#E8E4F0] bg-white text-[#303654] cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteQuestion(q.id)}
                            aria-label="Delete question"
                            className="p-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              {!exam.started && (
                <form
                  onSubmit={addQuestion}
                  className="pt-5 border-t border-slate-100 space-y-4 text-xs"
                >
                  <h3 className="font-display text-sm font-extrabold text-[#303654] flex items-center gap-1.5">
                    <Plus className="w-4 h-4 text-[#AE54C6]" aria-hidden="true" />
                    Add question
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-[#303654] mb-1">Type</label>
                      <select
                        value={qType}
                        onChange={(e) =>
                          setQType(e.target.value as ManageExamQuestion["type"])
                        }
                        className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-sm"
                      >
                        <option value="SINGLE">Single choice</option>
                        <option value="MULTIPLE">Multiple choice</option>
                        <option value="TRUE_FALSE">True / False</option>
                        <option value="SHORT_TEXT">Short text</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-[#303654] mb-1">
                        Points
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={qPoints}
                        onChange={(e) => setQPoints(Number(e.target.value))}
                        className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-[#303654] mb-1">Prompt</label>
                    <input
                      required
                      type="text"
                      value={qPrompt}
                      onChange={(e) => setQPrompt(e.target.value)}
                      placeholder="Enter the exam question..."
                      className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-sm"
                    />
                  </div>

                  {qType === "SHORT_TEXT" ? (
                    <div>
                      <label className="block font-bold text-[#303654] mb-1">
                        Accepted answers (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={qAcceptedText}
                        onChange={(e) => setQAcceptedText(e.target.value)}
                        placeholder="e.g. HTTPS, TLS"
                        className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-sm"
                      />
                    </div>
                  ) : qType === "TRUE_FALSE" ? (
                    <div>
                      <label className="block font-bold text-[#303654] mb-1">
                        Correct answer
                      </label>
                      <select
                        value={qCorrectIndex}
                        onChange={(e) => setQCorrectIndex(Number(e.target.value))}
                        className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-sm"
                      >
                        <option value={0}>True</option>
                        <option value={1}>False</option>
                      </select>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-[#303654] mb-1">
                          Options (one per line)
                        </label>
                        <textarea
                          rows={4}
                          value={qOptionsText}
                          onChange={(e) => setQOptionsText(e.target.value)}
                          className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[#303654] mb-1">
                          {qType === "MULTIPLE"
                            ? "Correct option indices (comma-separated, 0-based)"
                            : "Correct option index (0-based)"}
                        </label>
                        {qType === "MULTIPLE" ? (
                          <input
                            type="text"
                            value={qCorrectIndices.join(",")}
                            onChange={(e) =>
                              setQCorrectIndices(
                                e.target.value
                                  .split(",")
                                  .map((s) => Number(s.trim()))
                                  .filter((n) => Number.isInteger(n) && n >= 0)
                              )
                            }
                            className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-sm"
                          />
                        ) : (
                          <input
                            type="number"
                            min={0}
                            value={qCorrectIndex}
                            onChange={(e) => setQCorrectIndex(Number(e.target.value))}
                            className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-sm"
                          />
                        )}
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block font-bold text-[#303654] mb-1">
                      Explanation (optional)
                    </label>
                    <input
                      type="text"
                      value={qExplanation}
                      onChange={(e) => setQExplanation(e.target.value)}
                      className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={addingQ}
                    className="px-5 py-2.5 rounded-xl bg-[#AE54C6] text-white font-bold cursor-pointer disabled:opacity-50"
                  >
                    {addingQ ? "Adding…" : "Add question"}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}

export default function ExamEditorPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <RequireRole allow={["INSTRUCTOR", "ADMIN"]}>
      <ExamEditorContent examId={id} />
    </RequireRole>
  );
}
