"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { RequireRole } from "@/components/RequireRole";
import { useLMS } from "@/context/LMSContext";
import { apiFetch, API_BASE_URL } from "@/lib/api-client";
import { reportItemResult } from "@/lib/report-card-labels";
import type {
  ReportComponentKey,
  RoundCardRow,
  RoundDetail
} from "@/types/lms";
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  ExternalLink,
  RefreshCw,
  Send,
  ShieldAlert,
  Trash2,
  X
} from "lucide-react";

function RoundDetailContent({ roundId }: { roundId: string }) {
  const router = useRouter();
  const { user } = useLMS();
  const isAdmin =
    user?.role === "ADMIN" ||
    (Array.isArray(user?.roles) && user.roles.includes("ADMIN"));

  const [detail, setDetail] = useState<RoundDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [selectedCard, setSelectedCard] = useState<RoundCardRow | null>(null);
  const [commentDraft, setCommentDraft] = useState("");
  const [overrideEdits, setOverrideEdits] = useState<
    Partial<Record<ReportComponentKey, { score: string; note: string; clear?: boolean }>>
  >({});
  const [savingCard, setSavingCard] = useState(false);

  const [releaseOpen, setReleaseOpen] = useState(false);
  const [releasing, setReleasing] = useState(false);
  const [revokeCard, setRevokeCard] = useState<RoundCardRow | null>(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [revoking, setRevoking] = useState(false);

  const loadRound = useCallback(async () => {
    try {
      const res = await apiFetch(`/api/report-cards/manage/rounds/${roundId}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Could not load round.");
        return;
      }
      const d = json as RoundDetail;
      setDetail(d);
      setError(null);
    } catch {
      setError("Network error loading round.");
    } finally {
      setLoading(false);
    }
  }, [roundId]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadRound();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadRound]);

  const openCardEditor = (card: RoundCardRow) => {
    setSelectedCard(card);
    setCommentDraft(card.comment || "");
    setOverrideEdits({});
  };

  const handleSaveCard = async () => {
    if (!selectedCard) return;
    setSavingCard(true);
    setNotice(null);

    const overrides: Record<string, { score: number; note: string } | null> = {};
    for (const [key, val] of Object.entries(overrideEdits)) {
      if (!val) continue;
      if (val.clear) {
        overrides[key] = null;
      } else if (val.score.trim() !== "") {
        overrides[key] = { score: Number(val.score), note: val.note.trim() };
      }
    }

    try {
      const res = await apiFetch(
        `/api/report-cards/manage/cards/${selectedCard.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            comment: commentDraft.trim() || null,
            ...(Object.keys(overrides).length > 0 ? { overrides } : {})
          })
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(json.error || "Could not save changes.");
        return;
      }
      setSelectedCard(null);
      setNotice("Report card updated.");
      await loadRound();
    } finally {
      setSavingCard(false);
    }
  };

  const handleRefresh = async () => {
    setNotice(null);
    const res = await apiFetch(
      `/api/report-cards/manage/rounds/${roundId}/refresh`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({})
      }
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setNotice(json.error || "Could not refresh round.");
      return;
    }
    setDetail(json as RoundDetail);
    setNotice("Draft report cards refreshed.");
  };

  const handleDeleteDraft = async () => {
    if (!detail) return;
    const res = await apiFetch(`/api/report-cards/manage/rounds/${roundId}`, {
      method: "DELETE"
    });
    if (res.ok) {
      router.push(`/instructor/report-cards/${detail.round.courseId}`);
    } else {
      const json = await res.json().catch(() => ({}));
      setNotice(json.error || "Could not delete draft.");
    }
  };

  const handleRelease = async () => {
    setReleasing(true);
    setNotice(null);
    try {
      const res = await apiFetch(
        `/api/report-cards/manage/rounds/${roundId}/release`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({})
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(json.error || "Could not release report cards.");
        return;
      }
      setReleaseOpen(false);
      setDetail(json as RoundDetail);
      setNotice("Report cards released and students notified.");
    } finally {
      setReleasing(false);
    }
  };

  const handleRevoke = async () => {
    if (!revokeCard || !revokeReason.trim()) return;
    setRevoking(true);
    try {
      const res = await apiFetch(
        `/api/report-cards/manage/cards/${revokeCard.id}/revoke`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: revokeReason.trim() })
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(json.error || "Could not revoke report card.");
        return;
      }
      setRevokeCard(null);
      setRevokeReason("");
      setNotice("Report card revoked.");
      await loadRound();
    } finally {
      setRevoking(false);
    }
  };

  const csvUrl = `${API_BASE_URL}/api/report-cards/manage/rounds/${roundId}/export.csv`;
  const canManageDraft =
    detail?.access === "manage" && detail.round.status === "DRAFT";

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FF] text-[#24292D]">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10 space-y-6">
        {detail && (
          <Link
            href={`/instructor/report-cards/${detail.round.courseId}`}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#645F80] hover:text-[#AE54C6]"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            {detail.round.course.title}
          </Link>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-black text-[#303654]">
              {detail ? detail.round.title : "Report round"}
            </h1>
            {detail && (
              <p className="text-xs text-[#645F80] mt-1">
                {detail.round.kind === "FINAL" ? "End of course" : "Mid-course"} ·{" "}
                {detail.round.status} · {detail.cards.length} students
              </p>
            )}
          </div>

          {detail && (
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={csvUrl}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D9D3E6] bg-white text-xs font-bold text-[#303654]"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Download CSV
              </a>

              {canManageDraft && (
                <>
                  <button
                    type="button"
                    onClick={handleRefresh}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D9D3E6] bg-white text-xs font-bold text-[#303654] cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    Refresh
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteDraft}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 text-xs font-bold text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Delete draft
                  </button>
                  <button
                    type="button"
                    onClick={() => setReleaseOpen(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#AE54C6] text-white text-xs font-bold cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    Release
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {notice && (
          <div className="rounded-xl border border-[#E8E4F0] bg-white p-3.5 text-xs font-semibold text-[#303654]">
            {notice}
          </div>
        )}

        {detail?.warnings && detail.warnings.length > 0 && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-1 text-xs text-amber-900">
            <p className="font-bold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              Warnings before release
            </p>
            <ul className="list-disc list-inside space-y-0.5">
              {detail.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        {error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-800">
            {error}
          </div>
        ) : loading || !detail ? (
          <div className="h-64 rounded-2xl border border-[#E8E4F0] bg-white animate-pulse" />
        ) : (
          <div className="rounded-2xl border border-[#E8E4F0] bg-white overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF8FF] border-b border-[#E8E4F0] text-[#645F80]">
                <tr>
                  <th className="px-4 py-3 font-bold">Student</th>
                  <th className="px-4 py-3 font-bold">Exams</th>
                  <th className="px-4 py-3 font-bold">Attendance</th>
                  <th className="px-4 py-3 font-bold">Projects</th>
                  <th className="px-4 py-3 font-bold">Quizzes</th>
                  <th className="px-4 py-3 font-bold">Total</th>
                  <th className="px-4 py-3 font-bold">Grade</th>
                  {detail.round.showPosition && (
                    <th className="px-4 py-3 font-bold">Pos</th>
                  )}
                  <th className="px-4 py-3 font-bold">Comment</th>
                  <th className="px-4 py-3 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {detail.cards.map((card) => {
                  const byKey = Object.fromEntries(
                    card.components.map((c) => [c.key, c])
                  );
                  return (
                    <tr
                      key={card.id}
                      onClick={() => openCardEditor(card)}
                      className="hover:bg-[#FAF8FF] cursor-pointer"
                    >
                      <td className="px-4 py-3.5 font-bold text-[#303654]">
                        {card.student.name}
                        {card.number && (
                          <span className="block text-[10px] font-mono font-normal text-[#645F80]">
                            {card.number}
                          </span>
                        )}
                      </td>
                      {(["exams", "attendance", "projects", "quizzes"] as const).map(
                        (k) => {
                          const c = byKey[k];
                          return (
                            <td key={k} className="px-4 py-3.5">
                              {c?.score !== null && c?.score !== undefined
                                ? `${c.score}%`
                                : "—"}
                              {c?.overridden && (
                                <span className="ml-1 text-[10px] font-bold text-amber-700">
                                  *
                                </span>
                              )}
                            </td>
                          );
                        }
                      )}
                      <td className="px-4 py-3.5 font-black text-[#303654]">
                        {card.total !== null ? `${card.total}%` : "—"}
                      </td>
                      <td className="px-4 py-3.5 font-bold text-[#AE54C6]">
                        {card.revokedAt ? "Revoked" : card.grade || "—"}
                      </td>
                      {detail.round.showPosition && (
                        <td className="px-4 py-3.5">
                          {card.position ?? "—"}
                        </td>
                      )}
                      <td className="px-4 py-3.5">
                        {card.comment ? "Yes" : "No"}
                      </td>
                      <td
                        className="px-4 py-3.5 text-right space-x-2 whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {detail.round.status === "RELEASED" && (
                          <Link
                            href={`/report-cards/${card.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#D9D3E6] font-bold text-[#303654]"
                          >
                            Card <ExternalLink className="w-3 h-3" />
                          </Link>
                        )}
                        {detail.round.status === "RELEASED" &&
                          isAdmin &&
                          !card.revokedAt && (
                            <button
                              type="button"
                              onClick={() => {
                                setRevokeReason("");
                                setRevokeCard(card);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 text-red-700 font-bold cursor-pointer"
                            >
                              <ShieldAlert className="w-3 h-3" />
                              Revoke
                            </button>
                          )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {/* Side Panel for Card Details / Score Adjustments */}
      {selectedCard && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-end">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="card-drawer-title"
            className="w-full max-w-lg bg-white h-full overflow-y-auto p-6 space-y-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 id="card-drawer-title" className="font-display text-xl font-black text-[#303654]">
                  {selectedCard.student.name}
                </h2>
                <p className="text-xs text-[#645F80]">
                  Total: {selectedCard.total ?? "—"}% · Grade: {selectedCard.grade || "—"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCard(null)}
                aria-label="Close"
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {selectedCard.components.map((comp) => {
                const edit = overrideEdits[comp.key];
                return (
                  <div
                    key={comp.key}
                    className="rounded-xl border border-[#E8E4F0] bg-[#FAF8FF] p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-[#303654]">
                        {comp.label} ({comp.weight}%)
                      </span>
                      <span className="font-black text-[#AE54C6]">
                        {comp.score !== null ? `${comp.score}%` : "Not counted"}
                      </span>
                    </div>
                    <p className="text-[#645F80]">{comp.detail}</p>

                    {comp.items.length > 0 && (
                      <ul className="space-y-1 border-t border-[#E8E4F0] pt-2">
                        {comp.items.map((it, idx) => (
                          <li key={idx} className="flex justify-between gap-2">
                            <span>{it.label}</span>
                            <span className="font-semibold">
                              {reportItemResult(it)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {canManageDraft && (
                      <div className="pt-2 border-t border-[#E8E4F0] space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#303654]">
                            Change score
                          </span>
                          {comp.overridden && (
                            <button
                              type="button"
                              onClick={() =>
                                setOverrideEdits((p) => ({
                                  ...p,
                                  [comp.key]: { score: "", note: "", clear: true }
                                }))
                              }
                              className="text-[11px] font-bold text-[#AE54C6] hover:underline cursor-pointer"
                            >
                              Use the site&apos;s score
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-[90px_1fr] gap-2">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            placeholder={comp.auto !== null ? String(Math.round(comp.auto)) : "0-100"}
                            value={edit?.score ?? ""}
                            onChange={(e) =>
                              setOverrideEdits((p) => ({
                                ...p,
                                [comp.key]: {
                                  score: e.target.value,
                                  note: p[comp.key]?.note ?? "",
                                  clear: false
                                }
                              }))
                            }
                            className="rounded-lg border border-[#D9D3E6] bg-white px-2.5 py-1.5"
                          />
                          <input
                            type="text"
                            maxLength={300}
                            placeholder="Reason for change (required)"
                            value={edit?.note ?? comp.note ?? ""}
                            onChange={(e) =>
                              setOverrideEdits((p) => ({
                                ...p,
                                [comp.key]: {
                                  score: p[comp.key]?.score ?? "",
                                  note: e.target.value,
                                  clear: false
                                }
                              }))
                            }
                            className="rounded-lg border border-[#D9D3E6] bg-white px-2.5 py-1.5"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <label className="font-bold text-[#303654]">Tutor comment</label>
                  <span className="text-[#645F80]">{commentDraft.length} / 1000</span>
                </div>
                <textarea
                  rows={3}
                  maxLength={1000}
                  disabled={!canManageDraft}
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-xs disabled:bg-slate-50"
                />
              </div>

              {canManageDraft && (
                <button
                  type="button"
                  disabled={savingCard}
                  onClick={handleSaveCard}
                  className="w-full py-2.5 rounded-xl bg-[#AE54C6] text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {savingCard ? "Saving…" : "Save"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Release Confirmation */}
      {releaseOpen && detail && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="release-rc-title"
            className="max-w-md w-full rounded-2xl bg-white p-6 space-y-4 shadow-2xl"
          >
            <h2 id="release-rc-title" className="font-display text-xl font-black text-[#303654]">
              Release {detail.cards.length} report cards?
            </h2>
            <p className="text-sm text-[#4A4568]">
              Students are told by email and report cards can&apos;t be changed after this.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReleaseOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#D9D3E6] text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={releasing}
                onClick={handleRelease}
                className="px-5 py-2 rounded-xl bg-[#AE54C6] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {releasing ? "Releasing…" : "Confirm release"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Revoke Modal */}
      {revokeCard && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="revoke-rc-title"
            className="max-w-md w-full rounded-2xl bg-white p-6 space-y-4 shadow-2xl"
          >
            <h2 id="revoke-rc-title" className="font-display text-xl font-black text-[#303654]">
              Revoke {revokeCard.student.name}&apos;s report card?
            </h2>
            <textarea
              rows={3}
              maxLength={300}
              required
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              placeholder="Reason for revoking (required)..."
              className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRevokeCard(null)}
                className="px-4 py-2 rounded-xl border border-[#D9D3E6] text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={revoking || !revokeReason.trim()}
                onClick={handleRevoke}
                className="px-5 py-2 rounded-xl bg-red-600 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {revoking ? "Revoking…" : "Revoke card"}
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}

export default function RoundDetailPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <RequireRole allow={["INSTRUCTOR", "ADMIN", "MANAGEMENT"]}>
      <RoundDetailContent roundId={id} />
    </RequireRole>
  );
}
