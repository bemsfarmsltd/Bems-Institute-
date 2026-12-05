"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import type { GradeBand, ReportCardSettings } from "@/types/lms";
import { FileSpreadsheet, Plus, RotateCcw, Save, Trash2 } from "lucide-react";

export function AdminReportCardsCard() {
  const [settings, setSettings] = useState<ReportCardSettings | null>(null);
  const [scale, setScale] = useState<GradeBand[]>([]);
  const [showPosition, setShowPosition] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    try {
      const res = await apiFetch("/api/report-cards/settings");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not load report card settings.");
        return;
      }
      const s = data as ReportCardSettings;
      setSettings(s);
      setScale(s.scale);
      setShowPosition(s.showPosition);
      setError(null);
    } catch {
      setError("Network error loading report card settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadSettings();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadSettings]);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch("/api/report-cards/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scale, showPosition })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not save report card settings.");
        return;
      }
      const s = data as ReportCardSettings;
      setSettings(s);
      setScale(s.scale);
      setShowPosition(s.showPosition);
      setNotice("Report card settings saved.");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch("/api/report-cards/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scale: null, showPosition })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not reset grade bands.");
        return;
      }
      const s = data as ReportCardSettings;
      setSettings(s);
      setScale(s.scale);
      setShowPosition(s.showPosition);
      setNotice("Grade bands reset to defaults.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F6ECF9] text-[#AE54C6] flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display text-lg font-extrabold text-[#303654]">
              Report cards
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Configure grade bands and whether class position appears on released cards.
            </p>
          </div>
        </div>

        {settings?.canEdit && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-bold text-[#303654] hover:border-[#AE54C6] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset to defaults
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#303654] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        )}
      </div>

      {error && (
        <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">
          {error}
        </p>
      )}
      {notice && (
        <p className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
          {notice}
        </p>
      )}

      {loading ? (
        <div className="h-32 rounded-lg bg-slate-50 animate-pulse" />
      ) : (
        <div className="space-y-5 text-xs">
          <label className="flex items-center gap-2.5 font-bold text-[#303654] cursor-pointer">
            <input
              type="checkbox"
              disabled={!settings?.canEdit}
              checked={showPosition}
              onChange={(e) => setShowPosition(e.target.checked)}
            />
            Show class position on released report cards
          </label>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#303654]">Grade bands</span>
              {settings?.canEdit && scale.length < 10 && (
                <button
                  type="button"
                  onClick={() =>
                    setScale((prev) => [...prev, { grade: "", min: 0, remark: "" }])
                  }
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#AE54C6] hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add band
                </button>
              )}
            </div>

            <div className="space-y-2">
              {scale.map((band, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-[72px_88px_1fr_auto] gap-2 items-center"
                >
                  <input
                    type="text"
                    maxLength={3}
                    disabled={!settings?.canEdit}
                    value={band.grade}
                    onChange={(e) =>
                      setScale((prev) =>
                        prev.map((b, i) =>
                          i === idx ? { ...b, grade: e.target.value } : b
                        )
                      )
                    }
                    placeholder="Grade"
                    aria-label={`Band ${idx + 1} grade`}
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-bold text-[#303654]"
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    disabled={!settings?.canEdit}
                    value={band.min}
                    onChange={(e) =>
                      setScale((prev) =>
                        prev.map((b, i) =>
                          i === idx ? { ...b, min: Number(e.target.value) } : b
                        )
                      )
                    }
                    aria-label={`Band ${idx + 1} minimum`}
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5"
                  />
                  <input
                    type="text"
                    maxLength={40}
                    disabled={!settings?.canEdit}
                    value={band.remark}
                    onChange={(e) =>
                      setScale((prev) =>
                        prev.map((b, i) =>
                          i === idx ? { ...b, remark: e.target.value } : b
                        )
                      )
                    }
                    placeholder="Remark (e.g. Excellent)"
                    aria-label={`Band ${idx + 1} remark`}
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5"
                  />
                  {settings?.canEdit && scale.length > 2 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setScale((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Remove band ${idx + 1}`}
                      className="p-1.5 text-rose-600 hover:text-rose-800 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <span className="w-6" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
