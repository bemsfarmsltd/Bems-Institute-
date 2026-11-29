"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import type { QuizQuestionType } from "@/types/lms";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Pencil,
  Plus,
  Trash2,
  X
} from "lucide-react";

interface EditorQuestion {
  id: string;
  type: QuizQuestionType;
  prompt: string;
  options: string[];
  correctOption: number;
  correctOptions: number[];
  acceptedAnswers: string[];
  points: number;
  explanation: string;
  imageUrl: string | null;
  order: number;
}

interface EditorQuiz {
  id: string;
  courseId: string;
  courseTitle: string;
  title: string;
  description: string;
  passingScore: number;
  timeLimitMinutes: number | null;
  maxAttempts: number | null;
  retakeCooldownMinutes: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  questions: EditorQuestion[];
}

export function AdminQuizEditorModal({
  quizId,
  onClose,
  onSaved
}: {
  quizId: string;
  onClose: () => void;
  onSaved?: () => Promise<void> | void;
}) {
  const [quiz, setQuiz] = useState<EditorQuiz | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Rules form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [passingScore, setPassingScore] = useState("70");
  const [noTimeLimit, setNoTimeLimit] = useState(true);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState("20");
  const [unlimitedAttempts, setUnlimitedAttempts] = useState(true);
  const [maxAttempts, setMaxAttempts] = useState("3");
  const [retakeCooldownMinutes, setRetakeCooldownMinutes] = useState("0");
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [shuffleOptions, setShuffleOptions] = useState(false);
  const [savingRules, setSavingRules] = useState(false);

  // Question form state (add or edit)
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [showQuestionForm, setShowQuestionForm] = useState(false);
  const [qType, setQType] = useState<QuizQuestionType>("SINGLE");
  const [qPrompt, setQPrompt] = useState("");
  const [qPoints, setQPoints] = useState("1");
  const [qImageUrl, setQImageUrl] = useState("");
  const [qExplanation, setQExplanation] = useState("");
  const [qOptions, setQOptions] = useState<string[]>(["", ""]);
  const [qCorrectOption, setQCorrectOption] = useState<number>(0);
  const [qCorrectOptions, setQCorrectOptions] = useState<number[]>([0]);
  const [qAcceptedAnswers, setQAcceptedAnswers] = useState<string[]>([""]);
  const [savingQuestion, setSavingQuestion] = useState(false);
  const [questionError, setQuestionError] = useState<string | null>(null);

  const loadQuiz = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/admin/quizzes/${encodeURIComponent(quizId)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.quiz) {
        setError(data?.error || "Could not load quiz.");
        return;
      }
      const q = data.quiz as EditorQuiz;
      setQuiz(q);
      setTitle(q.title);
      setDescription(q.description);
      setPassingScore(String(q.passingScore));
      setNoTimeLimit(q.timeLimitMinutes === null);
      setTimeLimitMinutes(String(q.timeLimitMinutes ?? 20));
      setUnlimitedAttempts(q.maxAttempts === null);
      setMaxAttempts(String(q.maxAttempts ?? 3));
      setRetakeCooldownMinutes(String(q.retakeCooldownMinutes ?? 0));
      setShuffleQuestions(Boolean(q.shuffleQuestions));
      setShuffleOptions(Boolean(q.shuffleOptions));
    } finally {
      setLoading(false);
    }
  }, [quizId]);

  useEffect(() => {
    void loadQuiz();
  }, [loadQuiz]);

  const handleSaveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRules(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch(`/api/admin/quizzes/${encodeURIComponent(quizId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          passingScore: Number(passingScore),
          timeLimitMinutes: noTimeLimit ? null : Number(timeLimitMinutes),
          maxAttempts: unlimitedAttempts ? null : Number(maxAttempts),
          retakeCooldownMinutes: Number(retakeCooldownMinutes),
          shuffleQuestions,
          shuffleOptions
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "Could not save quiz rules.");
        return;
      }
      setNotice("Quiz rules saved.");
      await loadQuiz();
      if (onSaved) await onSaved();
    } finally {
      setSavingRules(false);
    }
  };

  const openNewQuestion = () => {
    setEditingQuestionId(null);
    setQType("SINGLE");
    setQPrompt("");
    setQPoints("1");
    setQImageUrl("");
    setQExplanation("");
    setQOptions(["", ""]);
    setQCorrectOption(0);
    setQCorrectOptions([0]);
    setQAcceptedAnswers([""]);
    setQuestionError(null);
    setShowQuestionForm(true);
  };

  const openEditQuestion = (q: EditorQuestion) => {
    setEditingQuestionId(q.id);
    setQType(q.type);
    setQPrompt(q.prompt);
    setQPoints(String(q.points));
    setQImageUrl(q.imageUrl || "");
    setQExplanation(q.explanation || "");
    setQOptions(q.options.length >= 2 ? [...q.options] : ["", ""]);
    setQCorrectOption(q.correctOption ?? 0);
    setQCorrectOptions(q.correctOptions?.length ? [...q.correctOptions] : [0]);
    setQAcceptedAnswers(q.acceptedAnswers?.length ? [...q.acceptedAnswers] : [""]);
    setQuestionError(null);
    setShowQuestionForm(true);
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingQuestion(true);
    setQuestionError(null);
    try {
      const payload = {
        type: qType,
        prompt: qPrompt.trim(),
        points: Number(qPoints),
        explanation: qExplanation.trim(),
        imageUrl: qImageUrl.trim() || null,
        options:
          qType === "TRUE_FALSE"
            ? ["True", "False"]
            : qType === "SHORT_TEXT"
              ? []
              : qOptions.map((o) => o.trim()),
        correctOption: qType === "SINGLE" || qType === "TRUE_FALSE" ? qCorrectOption : 0,
        correctOptions: qType === "MULTIPLE" ? qCorrectOptions : [],
        acceptedAnswers:
          qType === "SHORT_TEXT"
            ? qAcceptedAnswers.map((a) => a.trim()).filter(Boolean)
            : []
      };

      const url = editingQuestionId
        ? `/api/admin/questions/${encodeURIComponent(editingQuestionId)}`
        : `/api/admin/quizzes/${encodeURIComponent(quizId)}/questions`;

      const res = await apiFetch(url, {
        method: editingQuestionId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setQuestionError(data?.error || "Could not save question.");
        return;
      }
      setShowQuestionForm(false);
      setNotice(editingQuestionId ? "Question updated." : "Question added.");
      await loadQuiz();
      if (onSaved) await onSaved();
    } finally {
      setSavingQuestion(false);
    }
  };

  const handleDeleteQuestion = async (questionId: string) => {
    setError(null);
    setNotice(null);
    const res = await apiFetch(`/api/admin/questions/${encodeURIComponent(questionId)}`, {
      method: "DELETE"
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data?.error || "Could not delete question.");
      return;
    }
    setNotice("Question deleted.");
    await loadQuiz();
    if (onSaved) await onSaved();
  };

  const handleMoveQuestion = async (idx: number, direction: -1 | 1) => {
    if (!quiz) return;
    const nextIdx = idx + direction;
    if (nextIdx < 0 || nextIdx >= quiz.questions.length) return;
    const reordered = [...quiz.questions];
    const [item] = reordered.splice(idx, 1);
    reordered.splice(nextIdx, 0, item);
    const res = await apiFetch(`/api/admin/quizzes/${encodeURIComponent(quizId)}/order`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionIds: reordered.map((q) => q.id) })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data?.error || "Could not reorder questions.");
      return;
    }
    await loadQuiz();
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-3xl w-full p-5 sm:p-7 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-6">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-lg font-extrabold text-[#1D2026]">
              Quiz Editor {quiz ? `· ${quiz.courseTitle}` : ""}
            </h3>
            <p className="text-xs text-[#645F80]">Rules, timer, attempt limits, and questions</p>
          </div>
          <button
            type="button"
            aria-label="Close quiz editor"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#645F80] hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {notice && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        {loading || !quiz ? (
          <div className="py-8 text-center text-sm text-[#645F80]">Loading quiz…</div>
        ) : (
          <>
            {/* Rules Form */}
            <form onSubmit={handleSaveRules} className="space-y-4 rounded-2xl bg-[#FAF8FF] border border-[#F1E2F5] p-4 sm:p-5">
              <h4 className="text-sm font-extrabold text-[#303654]">Quiz Rules</h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="quiz-ed-title" className="block text-xs font-bold text-[#645F80] mb-1">
                    Title
                  </label>
                  <input
                    id="quiz-ed-title"
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="quiz-ed-desc" className="block text-xs font-bold text-[#645F80] mb-1">
                    Description
                  </label>
                  <textarea
                    id="quiz-ed-desc"
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm resize-none"
                  />
                </div>

                <div>
                  <label htmlFor="quiz-ed-pass" className="block text-xs font-bold text-[#645F80] mb-1">
                    Pass mark (%)
                  </label>
                  <input
                    id="quiz-ed-pass"
                    type="number"
                    min="1"
                    max="100"
                    value={passingScore}
                    onChange={(e) => setPassingScore(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="quiz-ed-cooldown" className="block text-xs font-bold text-[#645F80] mb-1">
                    Wait between retakes (minutes, 0 = none)
                  </label>
                  <input
                    id="quiz-ed-cooldown"
                    type="number"
                    min="0"
                    max="10080"
                    value={retakeCooldownMinutes}
                    onChange={(e) => setRetakeCooldownMinutes(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="flex items-center gap-2 text-xs font-bold text-[#303654] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={noTimeLimit}
                      onChange={(e) => setNoTimeLimit(e.target.checked)}
                    />
                    No time limit
                  </label>
                  {!noTimeLimit && (
                    <input
                      type="number"
                      min="1"
                      max="300"
                      aria-label="Time limit in minutes"
                      value={timeLimitMinutes}
                      onChange={(e) => setTimeLimitMinutes(e.target.value)}
                      placeholder="Minutes"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                    />
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="flex items-center gap-2 text-xs font-bold text-[#303654] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={unlimitedAttempts}
                      onChange={(e) => setUnlimitedAttempts(e.target.checked)}
                    />
                    Unlimited attempts
                  </label>
                  {!unlimitedAttempts && (
                    <input
                      type="number"
                      min="1"
                      max="20"
                      aria-label="Maximum attempts"
                      value={maxAttempts}
                      onChange={(e) => setMaxAttempts(e.target.value)}
                      placeholder="Max attempts"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                    />
                  )}
                </div>

                <label className="flex items-center gap-2 text-xs font-bold text-[#303654] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shuffleQuestions}
                    onChange={(e) => setShuffleQuestions(e.target.checked)}
                  />
                  Shuffle questions
                </label>

                <label className="flex items-center gap-2 text-xs font-bold text-[#303654] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shuffleOptions}
                    onChange={(e) => setShuffleOptions(e.target.checked)}
                  />
                  Shuffle options
                </label>
              </div>

              <button
                type="submit"
                disabled={savingRules}
                className="px-4 py-2 rounded-xl bg-[#303654] text-white text-xs font-bold hover:bg-[#1D2026] disabled:opacity-60 cursor-pointer"
              >
                {savingRules ? "Saving rules…" : "Save Rules"}
              </button>
            </form>

            {/* Questions List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-extrabold text-[#1D2026]">
                  Questions ({quiz.questions.length})
                </h4>
                <button
                  type="button"
                  onClick={openNewQuestion}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#AE54C6] text-white text-xs font-bold hover:bg-[#933EB0] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Question
                </button>
              </div>

              <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 overflow-hidden">
                {quiz.questions.map((q, idx) => (
                  <div key={q.id} className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                        <span className="text-[#AE54C6]">Q{idx + 1}</span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-[#303654]">
                          {q.type}
                        </span>
                        <span className="text-[#645F80]">{q.points} pts</span>
                      </div>
                      <div className="text-xs sm:text-sm font-bold text-[#1D2026] line-clamp-2">
                        {q.prompt}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`Move question ${idx + 1} up`}
                        disabled={idx === 0}
                        onClick={() => void handleMoveQuestion(idx, -1)}
                        className="p-1.5 rounded-lg border border-slate-200 text-[#645F80] disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move question ${idx + 1} down`}
                        disabled={idx === quiz.questions.length - 1}
                        onClick={() => void handleMoveQuestion(idx, 1)}
                        className="p-1.5 rounded-lg border border-slate-200 text-[#645F80] disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Edit question ${idx + 1}`}
                        onClick={() => openEditQuestion(q)}
                        className="p-1.5 rounded-lg border border-slate-200 text-[#303654] hover:bg-slate-50 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete question ${idx + 1}`}
                        onClick={() => void handleDeleteQuestion(q.id)}
                        className="p-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Question Form */}
            {showQuestionForm && (
              <form
                onSubmit={handleSaveQuestion}
                className="rounded-2xl border-2 border-[#AE54C6]/40 bg-[#FAF8FF] p-4 sm:p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-extrabold text-[#303654]">
                    {editingQuestionId ? "Edit Question" : "New Question"}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowQuestionForm(false)}
                    className="text-xs font-bold text-[#645F80] hover:text-[#303654] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                {questionError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                    {questionError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="q-type" className="block text-xs font-bold text-[#645F80] mb-1">
                      Question Type
                    </label>
                    <select
                      id="q-type"
                      value={qType}
                      onChange={(e) => setQType(e.target.value as QuizQuestionType)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                    >
                      <option value="SINGLE">Single choice</option>
                      <option value="MULTIPLE">Multiple choice</option>
                      <option value="TRUE_FALSE">True / False</option>
                      <option value="SHORT_TEXT">Short text</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="q-points" className="block text-xs font-bold text-[#645F80] mb-1">
                      Points (1–10)
                    </label>
                    <input
                      id="q-points"
                      type="number"
                      min="1"
                      max="10"
                      value={qPoints}
                      onChange={(e) => setQPoints(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="q-prompt" className="block text-xs font-bold text-[#645F80] mb-1">
                      Prompt
                    </label>
                    <textarea
                      id="q-prompt"
                      rows={2}
                      required
                      value={qPrompt}
                      onChange={(e) => setQPrompt(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm resize-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="q-image" className="block text-xs font-bold text-[#645F80] mb-1">
                      Optional image URL (https://)
                    </label>
                    <input
                      id="q-image"
                      type="url"
                      value={qImageUrl}
                      onChange={(e) => setQImageUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                    />
                  </div>
                </div>

                {/* Type-specific answer fields */}
                {qType === "SINGLE" && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#645F80]">
                        Options (select the one right answer)
                      </span>
                      {qOptions.length < 6 && (
                        <button
                          type="button"
                          onClick={() => setQOptions((prev) => [...prev, ""])}
                          className="text-xs font-bold text-[#AE54C6] cursor-pointer"
                        >
                          + Add option
                        </button>
                      )}
                    </div>
                    {qOptions.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="single-correct"
                          checked={qCorrectOption === idx}
                          onChange={() => setQCorrectOption(idx)}
                          aria-label={`Mark option ${idx + 1} correct`}
                        />
                        <input
                          type="text"
                          required
                          value={opt}
                          onChange={(e) =>
                            setQOptions((prev) =>
                              prev.map((v, i) => (i === idx ? e.target.value : v))
                            )
                          }
                          placeholder={`Option ${idx + 1}`}
                          className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-sm"
                        />
                        {qOptions.length > 2 && (
                          <button
                            type="button"
                            onClick={() => {
                              setQOptions((prev) => prev.filter((_, i) => i !== idx));
                              if (qCorrectOption >= idx && qCorrectOption > 0) {
                                setQCorrectOption((c) => c - 1);
                              }
                            }}
                            className="text-xs text-rose-600 font-bold px-2 cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {qType === "MULTIPLE" && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#645F80]">
                        Options (tick all right answers)
                      </span>
                      {qOptions.length < 8 && (
                        <button
                          type="button"
                          onClick={() => setQOptions((prev) => [...prev, ""])}
                          className="text-xs font-bold text-[#AE54C6] cursor-pointer"
                        >
                          + Add option
                        </button>
                      )}
                    </div>
                    {qOptions.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={qCorrectOptions.includes(idx)}
                          onChange={(e) =>
                            setQCorrectOptions((prev) =>
                              e.target.checked
                                ? [...prev, idx]
                                : prev.filter((x) => x !== idx)
                            )
                          }
                          aria-label={`Mark option ${idx + 1} correct`}
                        />
                        <input
                          type="text"
                          required
                          value={opt}
                          onChange={(e) =>
                            setQOptions((prev) =>
                              prev.map((v, i) => (i === idx ? e.target.value : v))
                            )
                          }
                          placeholder={`Option ${idx + 1}`}
                          className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-sm"
                        />
                        {qOptions.length > 2 && (
                          <button
                            type="button"
                            onClick={() => {
                              setQOptions((prev) => prev.filter((_, i) => i !== idx));
                              setQCorrectOptions((prev) =>
                                prev
                                  .filter((x) => x !== idx)
                                  .map((x) => (x > idx ? x - 1 : x))
                              );
                            }}
                            className="text-xs text-rose-600 font-bold px-2 cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {qType === "TRUE_FALSE" && (
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 text-xs font-bold text-[#303654] cursor-pointer">
                      <input
                        type="radio"
                        name="tf-correct"
                        checked={qCorrectOption === 0}
                        onChange={() => setQCorrectOption(0)}
                      />
                      True
                    </label>
                    <label className="flex items-center gap-2 text-xs font-bold text-[#303654] cursor-pointer">
                      <input
                        type="radio"
                        name="tf-correct"
                        checked={qCorrectOption === 1}
                        onChange={() => setQCorrectOption(1)}
                      />
                      False
                    </label>
                  </div>
                )}

                {qType === "SHORT_TEXT" && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#645F80]">
                        Accepted answers (1–10)
                      </span>
                      {qAcceptedAnswers.length < 10 && (
                        <button
                          type="button"
                          onClick={() => setQAcceptedAnswers((prev) => [...prev, ""])}
                          className="text-xs font-bold text-[#AE54C6] cursor-pointer"
                        >
                          + Add answer
                        </button>
                      )}
                    </div>
                    {qAcceptedAnswers.map((ans, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          required
                          value={ans}
                          onChange={(e) =>
                            setQAcceptedAnswers((prev) =>
                              prev.map((v, i) => (i === idx ? e.target.value : v))
                            )
                          }
                          placeholder={`Accepted answer ${idx + 1}`}
                          className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-sm"
                        />
                        {qAcceptedAnswers.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setQAcceptedAnswers((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-xs text-rose-600 font-bold px-2 cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <div>
                  <label htmlFor="q-explanation" className="block text-xs font-bold text-[#645F80] mb-1">
                    Explanation (shown in review)
                  </label>
                  <textarea
                    id="q-explanation"
                    rows={2}
                    value={qExplanation}
                    onChange={(e) => setQExplanation(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingQuestion}
                  className="px-4 py-2 rounded-xl bg-[#AE54C6] text-white text-xs font-bold hover:bg-[#933EB0] disabled:opacity-60 cursor-pointer"
                >
                  {savingQuestion ? "Saving question…" : "Save Question"}
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
