"use client";

import React, { use, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import QRCode from "qrcode";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { apiFetch } from "@/lib/api-client";
import { formatLagosDate } from "@/lib/lagos-time";
import { reportItemResult } from "@/lib/report-card-labels";
import type { ReportCardFull } from "@/types/lms";
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Download,
  ShieldAlert
} from "lucide-react";

function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

export default function PrintableReportCardPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [card, setCard] = useState<ReportCardFull | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusCode, setStatusCode] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiFetch(`/api/report-cards/${encodeURIComponent(id)}`);
        if (!active) return;
        setStatusCode(res.status);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setErrorMsg(data.error || "Report card not found.");
          return;
        }
        const loaded = data.card as ReportCardFull;
        setCard(loaded);

        if (loaded.status !== "REVOKED" && loaded.verifyUrl) {
          const target = loaded.verifyUrl.startsWith("http")
            ? loaded.verifyUrl
            : `${window.location.origin}${loaded.verifyUrl}`;
          QRCode.toDataURL(target, { width: 120, margin: 1 })
            .then((url) => {
              if (active) setQrDataUrl(url);
            })
            .catch(() => {});
        }
      } catch {
        if (active) setErrorMsg("Could not reach the server.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FF] text-[#24292D] print:bg-white">
      <div className="print:hidden">
        <Navbar />
      </div>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 print:p-0 print:max-w-none">
        <div className="print:hidden flex flex-wrap items-center justify-between gap-3 mb-6">
          <Link
            href="/report-cards"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#645F80] hover:text-[#303654]"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to report cards
          </Link>

          {card && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#AE54C6] hover:bg-[#933EB0] text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              Download PDF
            </button>
          )}
        </div>

        {loading ? (
          <div className="h-96 rounded-2xl bg-white border border-[#E8E4F0] animate-pulse" />
        ) : !card ? (
          <div className="rounded-2xl border border-[#E8E4F0] bg-white p-8 text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" aria-hidden="true" />
            <h1 className="font-display text-xl font-black text-[#303654]">
              {statusCode === 401
                ? "Sign in required"
                : statusCode === 403
                  ? "Access denied"
                  : "Report card unavailable"}
            </h1>
            <p className="text-sm text-[#645F80]">
              {errorMsg || "This report card could not be found."}
            </p>
            {statusCode === 401 && (
              <Link
                href="/login"
                className="inline-flex px-5 py-2.5 rounded-xl bg-[#AE54C6] text-white text-xs font-bold"
              >
                Sign in
              </Link>
            )}
          </div>
        ) : (
          <article className="bg-white rounded-2xl border border-[#E8E4F0] p-6 sm:p-10 shadow-xs print:border-0 print:rounded-none print:shadow-none print:p-4 space-y-6">
            {card.status === "REVOKED" && (
              <div className="rounded-xl border border-red-300 bg-red-50 p-4 flex items-start gap-3 text-xs sm:text-sm text-red-900">
                <ShieldAlert className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-bold">This report card has been revoked.</p>
                  {card.revokeReason && <p className="mt-0.5">Reason: {card.revokeReason}</p>}
                </div>
              </div>
            )}

            {/* Header */}
            <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200">
              <div className="flex items-center gap-3.5">
                <div className="relative w-12 h-12 rounded-xl overflow-hidden border border-slate-200 shrink-0">
                  <Image
                    src="/images/bems-logo.jpg"
                    alt="BEMS Institute of Technology"
                    fill
                    sizes="48px"
                    className="object-cover"
                  />
                </div>
                <div>
                  <div className="font-display text-base sm:text-lg font-black text-[#303654]">
                    BEMS Institute of Technology
                  </div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#AE54C6]">
                    Report card
                  </div>
                </div>
              </div>

              <div className="sm:text-right text-xs text-[#645F80] space-y-0.5">
                <p className="font-bold text-[#303654]">
                  {card.round.title} ({card.round.kind === "FINAL" ? "End of course" : "Mid-course"})
                </p>
                {card.number && <p className="font-mono">No: {card.number}</p>}
                {card.releasedAt && <p>Released {formatLagosDate(card.releasedAt)}</p>}
              </div>
            </header>

            {/* Student & Summary */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FAF8FF] rounded-xl border border-[#E8E4F0] p-4 sm:p-5 print:bg-slate-50">
              <div className="space-y-1">
                <p className="text-xs text-[#645F80]">Student</p>
                <h1 className="font-display text-xl sm:text-2xl font-black text-[#303654]">
                  {card.student.name}
                </h1>
                <p className="text-xs font-semibold text-[#AE54C6]">
                  {card.course.title}
                </p>
                {card.position !== null && card.classSize !== null && (
                  <p className="text-xs font-bold text-[#303654] pt-0.5">
                    Class position: {ordinal(card.position)} of {card.classSize}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-4 sm:text-right">
                <div>
                  <p className="text-xs text-[#645F80]">Total</p>
                  <p className="font-display text-3xl sm:text-4xl font-black text-[#303654]">
                    {card.total !== null ? `${card.total}%` : "—"}
                  </p>
                </div>
                <div className="px-4 py-2 rounded-xl bg-[#303654] text-white text-center">
                  <div className="font-display text-2xl sm:text-3xl font-black leading-none">
                    {card.grade || "—"}
                  </div>
                  {card.remark && (
                    <div className="text-[11px] font-semibold text-white/90 mt-1">
                      {card.remark}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 4-part Breakdown Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-[#645F80] text-xs">
                  <tr>
                    <th className="px-4 py-3 font-bold">Component</th>
                    <th className="px-4 py-3 font-bold">Weight</th>
                    <th className="px-4 py-3 font-bold">Score</th>
                    <th className="hidden sm:table-cell print:table-cell px-4 py-3 font-bold">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {card.components.map((comp) => {
                    const notCounted = comp.score === null;
                    const expanded = !!expandedKeys[comp.key];
                    return (
                      <React.Fragment key={comp.key}>
                        <tr>
                          <td className="px-4 py-3 font-bold text-[#303654]">
                            <div className="flex items-center gap-1.5">
                              {comp.items.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedKeys((p) => ({
                                      ...p,
                                      [comp.key]: !p[comp.key]
                                    }))
                                  }
                                  aria-label={`Toggle ${comp.label} breakdown`}
                                  className="print:hidden text-[#AE54C6] cursor-pointer"
                                >
                                  {expanded ? (
                                    <ChevronDown className="w-4 h-4" />
                                  ) : (
                                    <ChevronRight className="w-4 h-4" />
                                  )}
                                </button>
                              )}
                              <span>{comp.label}</span>
                            </div>
                            <p className="sm:hidden print:hidden mt-0.5 text-[11px] font-normal text-[#645F80]">
                              {comp.detail}
                            </p>
                            {comp.overridden && (
                              <div className="mt-1">
                                <span className="inline-block px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                                  Adjusted by tutor
                                </span>
                                {comp.note && (
                                  <p className="text-[11px] font-normal text-[#645F80] mt-0.5">
                                    {comp.note}
                                  </p>
                                )}
                              </div>
                            )}
                          </td>
                          <td
                            className={`px-4 py-3 font-semibold ${
                              notCounted ? "text-slate-400" : "text-[#303654]"
                            }`}
                          >
                            {comp.weight}%
                          </td>
                          <td className="px-4 py-3 font-bold text-[#303654]">
                            {notCounted ? (
                              <span className="text-slate-400 font-normal">
                                Not counted
                              </span>
                            ) : (
                              `${comp.score}%`
                            )}
                          </td>
                          <td className="hidden sm:table-cell print:table-cell px-4 py-3 text-xs text-[#645F80]">
                            {comp.detail}
                          </td>
                        </tr>
                        {expanded && comp.items.length > 0 && (
                          <tr className="print:hidden bg-[#FAF8FF]">
                            <td colSpan={4} className="px-4 sm:px-6 py-3">
                              <ul className="space-y-1 text-xs text-[#4A4568]">
                                {comp.items.map((it, i) => (
                                  <li
                                    key={i}
                                    className="flex items-center justify-between gap-3"
                                  >
                                    <span>{it.label}</span>
                                    <span className="font-semibold text-[#303654]">
                                      {reportItemResult(it)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Tutor Comment & Sign-off */}
            {(card.comment || card.releasedByName) && (
              <div className="rounded-xl border border-slate-200 p-4 space-y-2 text-xs sm:text-sm">
                {card.comment && (
                  <div>
                    <p className="font-bold text-[#303654] mb-1">Tutor comment</p>
                    <p className="text-[#4A4568] leading-relaxed whitespace-pre-line">
                      {card.comment}
                    </p>
                  </div>
                )}
                {card.releasedByName && (
                  <p className="text-xs font-semibold text-[#645F80] pt-1">
                    Released by {card.releasedByName}, Tutor
                  </p>
                )}
              </div>
            )}

            {/* Grade Scale Key */}
            {card.scale.length > 0 && (
              <div className="text-[11px] text-[#645F80] flex flex-wrap gap-x-4 gap-y-1 pt-2 border-t border-slate-100">
                <span className="font-bold text-[#303654]">Grade key:</span>
                {card.scale.map((b) => (
                  <span key={b.grade}>
                    <strong>{b.grade}</strong> ({b.min}%+ {b.remark})
                  </span>
                ))}
              </div>
            )}

            {/* Footer with Verify Link & QR */}
            {card.status !== "REVOKED" && card.verifyUrl && (
              <footer className="pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
                <div className="text-xs text-[#645F80] space-y-1">
                  <p className="font-bold text-[#303654]">Verify authenticity</p>
                  <Link
                    href={card.verifyUrl}
                    className="text-[#AE54C6] hover:underline break-all"
                  >
                    {card.verifyUrl}
                  </Link>
                </div>
                {qrDataUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={qrDataUrl}
                    alt={`QR code to verify report card ${card.number ?? ""}`}
                    className="w-20 h-20 border border-slate-200 rounded-lg p-1 bg-white shrink-0"
                  />
                )}
              </footer>
            )}
          </article>
        )}
      </main>

      <div className="print:hidden">
        <Footer />
      </div>
    </div>
  );
}
