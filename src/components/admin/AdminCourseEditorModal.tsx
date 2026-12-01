"use client";

import React, { useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { useLMS } from "@/context/LMSContext";
import { AdminQuizEditorModal } from "@/components/admin/AdminQuizEditorModal";
import type { CourseLevel, LMSCourse } from "@/types/lms";
import { AlertTriangle, Award, CheckCircle2, PlayCircle, X } from "lucide-react";

export interface EditableAdminCourse {
  id: string;
  title: string;
  slug: string;
  badge: string;
  tutor: string;
  tutorRole: string;
  tutorPhotoUrl?: string | null;
  tagline?: string;
  level?: CourseLevel;
  duration?: string;
  schedule: string;
  delivery: string;
  finalProject?: string;
  priceFull: number;
  priceParts: number;
  deposit: number;
}

export function AdminCourseEditorModal({
  course,
  catalogCourse,
  onClose,
  onSaved
}: {
  course: EditableAdminCourse;
  catalogCourse?: LMSCourse;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const { quizzes } = useLMS();
  const courseQuizzes = quizzes.filter((q) => q.courseId === course.id);
  const [editingQuizId, setEditingQuizId] = useState<string | null>(null);

  const [title, setTitle] = useState(course.title);
  const [tagline, setTagline] = useState(course.tagline ?? catalogCourse?.tagline ?? "");
  const [badge, setBadge] = useState(course.badge);
  const [level, setLevel] = useState<CourseLevel>(
    course.level ?? catalogCourse?.level ?? "Beginner"
  );
  const [tutor, setTutor] = useState(course.tutor);
  const [tutorRole, setTutorRole] = useState(course.tutorRole);
  const [tutorPhotoUrl, setTutorPhotoUrl] = useState(course.tutorPhotoUrl ?? "");
  const [duration, setDuration] = useState(course.duration ?? catalogCourse?.duration ?? "");
  const [schedule, setSchedule] = useState(course.schedule);
  const [delivery, setDelivery] = useState(course.delivery);
  const [finalProject, setFinalProject] = useState(
    course.finalProject ?? catalogCourse?.finalProject ?? ""
  );
  const [priceFull, setPriceFull] = useState(String(course.priceFull));
  const [priceParts, setPriceParts] = useState(String(course.priceParts));
  const [deposit, setDeposit] = useState(String(course.deposit));

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [previewMap, setPreviewMap] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    for (const mod of catalogCourse?.modules || []) {
      for (const les of mod.lessons) {
        map[les.id] = Boolean(les.isFreePreview);
      }
    }
    return map;
  });
  const [togglingLessonId, setTogglingLessonId] = useState<string | null>(null);

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch(`/api/admin/courses/${encodeURIComponent(course.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          tagline,
          badge,
          level,
          tutor,
          tutorRole,
          tutorPhotoUrl,
          duration,
          schedule,
          delivery,
          finalProject,
          priceFull: Number(priceFull),
          priceParts: Number(priceParts),
          deposit: Number(deposit)
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "Could not update course.");
        return;
      }
      setNotice("Course details saved. Price changes apply to new registrations.");
      await onSaved();
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePreview = async (lessonId: string) => {
    const nextVal = !previewMap[lessonId];
    setTogglingLessonId(lessonId);
    setError(null);
    try {
      const res = await apiFetch(`/api/admin/lessons/${encodeURIComponent(lessonId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isFreePreview: nextVal })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "Could not update free preview setting.");
        return;
      }
      setPreviewMap((prev) => ({ ...prev, [lessonId]: Boolean(data?.lesson?.isFreePreview ?? nextVal) }));
      await onSaved();
    } finally {
      setTogglingLessonId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full p-5 sm:p-7 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-6">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-lg font-extrabold text-[#1D2026]">Edit Course &amp; Previews</h3>
            <p className="text-xs text-[#645F80]">{course.slug}</p>
          </div>
          <button
            type="button"
            aria-label="Close course editor"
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

        <form onSubmit={handleSaveDetails} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label htmlFor="edit-course-title" className="block text-xs font-bold text-[#645F80] mb-1">
                Course Title
              </label>
              <input
                id="edit-course-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="edit-course-tagline" className="block text-xs font-bold text-[#645F80] mb-1">
                Tagline
              </label>
              <input
                id="edit-course-tagline"
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label htmlFor="edit-course-level" className="block text-xs font-bold text-[#645F80] mb-1">
                Level
              </label>
              <select
                id="edit-course-level"
                value={level}
                onChange={(e) => setLevel(e.target.value as CourseLevel)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>

            <div>
              <label htmlFor="edit-course-badge" className="block text-xs font-bold text-[#645F80] mb-1">
                Badge
              </label>
              <input
                id="edit-course-badge"
                type="text"
                value={badge}
                onChange={(e) => setBadge(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label htmlFor="edit-course-tutor" className="block text-xs font-bold text-[#645F80] mb-1">
                Tutor Name
              </label>
              <input
                id="edit-course-tutor"
                type="text"
                required
                value={tutor}
                onChange={(e) => setTutor(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label htmlFor="edit-course-tutor-role" className="block text-xs font-bold text-[#645F80] mb-1">
                Tutor Role
              </label>
              <input
                id="edit-course-tutor-role"
                type="text"
                value={tutorRole}
                onChange={(e) => setTutorRole(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="edit-course-tutor-photo" className="block text-xs font-bold text-[#645F80] mb-1">
                Tutor photo link
              </label>
              <input
                id="edit-course-tutor-photo"
                type="text"
                inputMode="url"
                placeholder="/images/tutors/name.webp or https://…"
                aria-describedby="edit-course-tutor-photo-help"
                value={tutorPhotoUrl}
                onChange={(e) => setTutorPhotoUrl(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
              <p id="edit-course-tutor-photo-help" className="mt-1 text-[11px] text-[#645F80]">
                Shown on the home page faculty cards. Use a real photo of this tutor, with their consent. Leave empty to show their initials.
              </p>
            </div>

            <div>
              <label htmlFor="edit-course-duration" className="block text-xs font-bold text-[#645F80] mb-1">
                Duration label
              </label>
              <input
                id="edit-course-duration"
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label htmlFor="edit-course-delivery" className="block text-xs font-bold text-[#645F80] mb-1">
                Delivery
              </label>
              <input
                id="edit-course-delivery"
                type="text"
                value={delivery}
                onChange={(e) => setDelivery(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="edit-course-schedule" className="block text-xs font-bold text-[#645F80] mb-1">
                Live Session Schedule
              </label>
              <input
                id="edit-course-schedule"
                type="text"
                value={schedule}
                onChange={(e) => setSchedule(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="edit-course-project" className="block text-xs font-bold text-[#645F80] mb-1">
                Final Project
              </label>
              <input
                id="edit-course-project"
                type="text"
                value={finalProject}
                onChange={(e) => setFinalProject(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label htmlFor="edit-course-price-full" className="block text-xs font-bold text-[#645F80] mb-1">
                Full Price (₦)
              </label>
              <input
                id="edit-course-price-full"
                type="number"
                min="0"
                step="1"
                value={priceFull}
                onChange={(e) => setPriceFull(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label htmlFor="edit-course-price-parts" className="block text-xs font-bold text-[#645F80] mb-1">
                3-Part Total (₦)
              </label>
              <input
                id="edit-course-price-parts"
                type="number"
                min="0"
                step="1"
                value={priceParts}
                onChange={(e) => setPriceParts(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label htmlFor="edit-course-deposit" className="block text-xs font-bold text-[#645F80] mb-1">
                Deposit (₦)
              </label>
              <input
                id="edit-course-deposit"
                type="number"
                min="0"
                step="1"
                value={deposit}
                onChange={(e) => setDeposit(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-[#AE54C6] text-white text-sm font-bold hover:bg-[#933EB0] disabled:opacity-60 cursor-pointer"
          >
            {saving ? "Saving details…" : "Save Course Details"}
          </button>
        </form>

        {/* Free Preview Lesson Toggles */}
        {catalogCourse && catalogCourse.modules.length > 0 && (
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <h4 className="text-sm font-extrabold text-[#1D2026] flex items-center gap-2">
              <PlayCircle className="w-4 h-4 text-[#AE54C6]" />
              Free Preview Lessons
            </h4>
            <div className="space-y-3">
              {catalogCourse.modules.map((mod) => (
                <div key={mod.id} className="rounded-xl border border-slate-200 overflow-hidden">
                  <div className="bg-[#FAF8FF] px-4 py-2 text-xs font-extrabold text-[#303654] border-b border-slate-200">
                    {mod.title}
                  </div>
                  <div className="divide-y divide-slate-100">
                    {mod.lessons.map((les) => {
                      const isPreview = Boolean(previewMap[les.id]);
                      return (
                        <div
                          key={les.id}
                          className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-[#1D2026] block truncate">
                              {les.title}
                            </span>
                            <span className="text-[11px] text-[#645F80]">{les.duration}</span>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={isPreview}
                            disabled={togglingLessonId === les.id}
                            onClick={() => void handleTogglePreview(les.id)}
                            className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer shrink-0 transition-colors ${
                              isPreview
                                ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                                : "bg-slate-100 text-[#645F80] border border-slate-200"
                            }`}
                          >
                            {togglingLessonId === les.id
                              ? "Saving…"
                              : isPreview
                                ? "Free preview"
                                : "Locked"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        {/* Quizzes Section */}
        <div className="pt-4 border-t border-slate-200 space-y-3">
          <h4 className="text-sm font-extrabold text-[#1D2026] flex items-center gap-2">
            <Award className="w-4 h-4 text-[#AE54C6]" />
            Quizzes ({courseQuizzes.length})
          </h4>
          {courseQuizzes.length === 0 ? (
            <p className="text-xs text-[#645F80]">No quizzes attached to this course yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
              {courseQuizzes.map((qz) => (
                <div key={qz.id} className="px-4 py-3 flex items-center justify-between gap-3 bg-white">
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-[#1D2026] truncate">
                      {qz.title}
                    </div>
                    <div className="text-[11px] text-[#645F80]">
                      Pass: {qz.passingScore}% · {qz.questions.length} questions
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingQuizId(qz.id)}
                    className="px-3 py-1.5 rounded-lg bg-[#F7EDF9] text-[#AE54C6] hover:bg-[#E5C8ED] text-xs font-bold cursor-pointer shrink-0"
                  >
                    Edit Quiz
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {editingQuizId && (
        <AdminQuizEditorModal
          quizId={editingQuizId}
          onClose={() => setEditingQuizId(null)}
          onSaved={onSaved}
        />
      )}
    </div>
  );
}
