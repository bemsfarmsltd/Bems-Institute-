"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import type { HeroSlideItem } from "@/types/lms";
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

export function AdminHeroSlidesPanel() {
  const [slides, setSlides] = useState<HeroSlideItem[]>([]);
  const [maxActive, setMaxActive] = useState(6);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [imageUrl, setImageUrl] = useState("/images/hero/hero-1.webp");
  const [imageAlt, setImageAlt] = useState("");
  const [ctaLabel, setCtaLabel] = useState("");
  const [ctaHref, setCtaHref] = useState("");
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadSlides = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/api/admin/hero-slides");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "Could not load slides.");
        return;
      }
      setSlides(Array.isArray(data.slides) ? data.slides : []);
      if (typeof data.maxActive === "number") setMaxActive(data.maxActive);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSlides();
  }, [loadSlides]);

  const openAdd = () => {
    setEditingId(null);
    setTitle("");
    setSubtitle("");
    setImageUrl("/images/hero/hero-1.webp");
    setImageAlt("");
    setCtaLabel("Browse courses");
    setCtaHref("/courses");
    setActive(true);
    setError(null);
    setShowForm(true);
  };

  const openEdit = (s: HeroSlideItem) => {
    setEditingId(s.id);
    setTitle(s.title);
    setSubtitle(s.subtitle ?? "");
    setImageUrl(s.imageUrl);
    setImageAlt(s.imageAlt);
    setCtaLabel(s.ctaLabel ?? "");
    setCtaHref(s.ctaHref ?? "");
    setActive(s.active);
    setError(null);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const payload = {
        title: title.trim(),
        subtitle: subtitle.trim() || undefined,
        imageUrl: imageUrl.trim(),
        imageAlt: imageAlt.trim(),
        ctaLabel: ctaLabel.trim() || undefined,
        ctaHref: ctaHref.trim() || undefined,
        active
      };
      const url = editingId
        ? `/api/admin/hero-slides/${encodeURIComponent(editingId)}`
        : "/api/admin/hero-slides";
      const res = await apiFetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "Could not save slide.");
        return;
      }
      setShowForm(false);
      setNotice(editingId ? "Slide updated." : "Slide added.");
      await loadSlides();
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (s: HeroSlideItem) => {
    setError(null);
    setNotice(null);
    const res = await apiFetch(`/api/admin/hero-slides/${encodeURIComponent(s.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !s.active })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data?.error || "Could not update slide status.");
      return;
    }
    await loadSlides();
  };

  const handleMove = async (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= slides.length) return;
    const copy = [...slides];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    setError(null);
    const res = await apiFetch("/api/admin/hero-slides/order", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slideIds: copy.map((s) => s.id) })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data?.error || "Could not reorder slides.");
      return;
    }
    await loadSlides();
  };

  const handleDelete = async (s: HeroSlideItem) => {
    if (!window.confirm(`Delete slide "${s.title}"?`)) return;
    setError(null);
    setNotice(null);
    const res = await apiFetch(`/api/admin/hero-slides/${encodeURIComponent(s.id)}`, {
      method: "DELETE"
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data?.error || "Could not delete slide.");
      return;
    }
    setNotice("Slide deleted.");
    await loadSlides();
  };

  return (
    <div className="space-y-4 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-[#1D2026]">Home page slides</h3>
          <p className="text-xs text-[#645F80]">
            Up to {maxActive} active slides are shown in the home page carousel.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#AE54C6] hover:bg-[#933EB0] text-white text-xs font-bold cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" /> Add Slide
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

      {loading ? (
        <div className="p-6 text-center text-xs text-[#645F80] bg-white rounded-xl border border-slate-200">
          Loading slides…
        </div>
      ) : slides.length === 0 ? (
        <div className="p-6 text-center text-xs text-[#645F80] bg-white rounded-xl border border-slate-200">
          No slides configured yet.
        </div>
      ) : (
        <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white overflow-hidden">
          {slides.map((s, idx) => (
            <div
              key={s.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={s.imageUrl}
                  alt={s.imageAlt}
                  className="w-20 h-12 rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-100"
                />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#1D2026] truncate">{s.title}</div>
                  <div className="text-[11px] text-[#645F80] truncate">{s.imageUrl}</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  role="switch"
                  aria-checked={s.active}
                  onClick={() => void handleToggleActive(s)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer border ${
                    s.active
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-slate-100 text-[#645F80] border-slate-200"
                  }`}
                >
                  {s.active ? "On" : "Off"}
                </button>
                <button
                  type="button"
                  aria-label={`Move ${s.title} up`}
                  disabled={idx === 0}
                  onClick={() => void handleMove(idx, -1)}
                  className="p-1.5 rounded-lg border border-slate-200 text-[#645F80] disabled:opacity-40 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Move ${s.title} down`}
                  disabled={idx === slides.length - 1}
                  onClick={() => void handleMove(idx, 1)}
                  className="p-1.5 rounded-lg border border-slate-200 text-[#645F80] disabled:opacity-40 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Edit ${s.title}`}
                  onClick={() => openEdit(s)}
                  className="p-1.5 rounded-lg border border-slate-200 text-[#303654] hover:bg-slate-50 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${s.title}`}
                  onClick={() => void handleDelete(s)}
                  className="p-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h4 className="text-base font-extrabold text-[#1D2026]">
                {editingId ? "Edit Slide" : "Add Slide"}
              </h4>
              <button
                type="button"
                aria-label="Close slide form"
                onClick={() => setShowForm(false)}
                className="p-1 rounded-lg text-[#645F80] hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label htmlFor="slide-title" className="block text-xs font-bold text-[#645F80] mb-1">
                Title (max 80 chars)
              </label>
              <input
                id="slide-title"
                type="text"
                required
                maxLength={80}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label htmlFor="slide-subtitle" className="block text-xs font-bold text-[#645F80] mb-1">
                Subtitle (optional, max 200 chars)
              </label>
              <textarea
                id="slide-subtitle"
                rows={2}
                maxLength={200}
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm resize-none"
              />
            </div>

            <div>
              <label htmlFor="slide-img" className="block text-xs font-bold text-[#645F80] mb-1">
                Image URL
              </label>
              <input
                id="slide-img"
                type="text"
                required
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
              <p className="text-[11px] text-[#645F80] mt-1">
                Images go in <code className="font-mono">public/images/hero/</code> (ask the
                developer), or paste an <code className="font-mono">https://</code> image link.
              </p>
              {imageUrl && (
                <div className="mt-2 rounded-xl overflow-hidden border border-slate-200 bg-slate-50 h-28">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageUrl}
                    alt={imageAlt || "Slide preview"}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
            </div>

            <div>
              <label htmlFor="slide-alt" className="block text-xs font-bold text-[#645F80] mb-1">
                Image description (alt text, required)
              </label>
              <input
                id="slide-alt"
                type="text"
                required
                maxLength={150}
                value={imageAlt}
                onChange={(e) => setImageAlt(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="slide-cta-label" className="block text-xs font-bold text-[#645F80] mb-1">
                  Button text (optional)
                </label>
                <input
                  id="slide-cta-label"
                  type="text"
                  maxLength={40}
                  value={ctaLabel}
                  onChange={(e) => setCtaLabel(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label htmlFor="slide-cta-href" className="block text-xs font-bold text-[#645F80] mb-1">
                  Button link (optional)
                </label>
                <input
                  id="slide-cta-href"
                  type="text"
                  value={ctaHref}
                  onChange={(e) => setCtaHref(e.target.value)}
                  placeholder="/courses"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-bold text-[#303654] cursor-pointer">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
              />
              Active (show on home page)
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-bold text-[#303654] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-[#AE54C6] text-white text-xs font-bold hover:bg-[#933EB0] disabled:opacity-60 cursor-pointer"
              >
                {saving ? "Saving…" : "Save Slide"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
