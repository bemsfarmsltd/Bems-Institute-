"use client";

import React, { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { apiFetch } from "@/lib/api-client";
import { formatLagosDate } from "@/lib/lagos-time";
import type { PublicReportCardVerify } from "@/types/lms";
import { CheckCircle2, Search, ShieldAlert, XCircle } from "lucide-react";

export default function VerifyReportCardPage({
  params
}: {
  params: Promise<{ number: string }>;
}) {
  const { number } = use(params);
  const router = useRouter();
  const decoded = decodeURIComponent(number);

  const [lookup, setLookup] = useState(decoded);
  const [result, setResult] = useState<PublicReportCardVerify | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiFetch(
          `/api/report-cards/verify/${encodeURIComponent(decoded)}`
        );
        const data = (await res.json().catch(() => ({}))) as PublicReportCardVerify;
        if (active) {
          setResult(
            res.ok ? data : { valid: false, error: data.error || "Report card not found." }
          );
        }
      } catch {
        if (active) {
          setResult({ valid: false, error: "Could not verify report card." });
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [decoded]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (lookup.trim()) {
      router.push(`/verify/report/${encodeURIComponent(lookup.trim())}`);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FF] text-[#24292D]">
      <Navbar />
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-10 md:py-14 space-y-6">
        <div className="rounded-2xl border border-[#E8E4F0] bg-white p-6 space-y-4">
          <h1 className="font-display text-2xl font-black text-[#303654]">
            Report Card Verification
          </h1>
          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={lookup}
              onChange={(e) => setLookup(e.target.value)}
              placeholder="Enter report card number..."
              aria-label="Report card number"
              className="flex-1 rounded-xl border border-[#D9D3E6] px-3.5 py-2.5 text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#303654] text-white text-xs font-bold cursor-pointer"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              Check
            </button>
          </form>
        </div>

        {loading ? (
          <div className="h-44 rounded-2xl bg-white border border-[#E8E4F0] animate-pulse" />
        ) : result?.status === "REVOKED" ? (
          <div className="rounded-2xl border border-red-300 bg-red-50 p-6 space-y-3">
            <div className="flex items-center gap-2.5 text-red-800">
              <ShieldAlert className="w-6 h-6 shrink-0" aria-hidden="true" />
              <h2 className="font-display text-xl font-black">
                Report card revoked
              </h2>
            </div>
            <p className="text-sm text-red-900">
              Report card <strong className="font-mono">{result.number || decoded}</strong>{" "}
              was revoked{result.revokedAt ? ` on ${formatLagosDate(result.revokedAt)}` : ""} and
              is no longer valid.
            </p>
          </div>
        ) : result?.valid ? (
          <div className="rounded-2xl border border-emerald-300 bg-emerald-50/70 p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-emerald-800">
              <CheckCircle2 className="w-6 h-6 shrink-0" aria-hidden="true" />
              <h2 className="font-display text-xl font-black">
                Valid BEMS Report Card
              </h2>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-white rounded-xl border border-emerald-200 p-4">
              <div>
                <dt className="text-[#645F80] font-semibold">Student</dt>
                <dd className="font-bold text-sm text-[#303654] mt-0.5">
                  {result.studentName}
                </dd>
              </div>
              <div>
                <dt className="text-[#645F80] font-semibold">Course</dt>
                <dd className="font-bold text-sm text-[#303654] mt-0.5">
                  {result.course?.title}
                </dd>
              </div>
              <div>
                <dt className="text-[#645F80] font-semibold">Report</dt>
                <dd className="font-bold text-[#303654] mt-0.5">{result.title}</dd>
              </div>
              <div>
                <dt className="text-[#645F80] font-semibold">Grade &amp; Total</dt>
                <dd className="font-bold text-[#303654] mt-0.5">
                  {result.grade || "—"}
                  {result.total !== null && result.total !== undefined
                    ? ` (${result.total}%)`
                    : ""}
                  {result.remark ? ` · ${result.remark}` : ""}
                </dd>
              </div>
              <div>
                <dt className="text-[#645F80] font-semibold">Card number</dt>
                <dd className="font-mono font-bold text-[#303654] mt-0.5">
                  {result.number}
                </dd>
              </div>
              <div>
                <dt className="text-[#645F80] font-semibold">Released date</dt>
                <dd className="font-bold text-[#303654] mt-0.5">
                  {result.releasedAt ? formatLagosDate(result.releasedAt) : "—"}
                </dd>
              </div>
            </dl>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 flex items-center gap-3 text-sm text-slate-700">
            <XCircle className="w-6 h-6 text-rose-600 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-bold text-[#303654]">Not found</p>
              <p className="text-xs text-[#645F80] mt-0.5">
                {result?.error || `No report card matching "${decoded}" was found.`}
              </p>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
