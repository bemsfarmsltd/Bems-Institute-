"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { useLMS } from "@/context/LMSContext";
import { apiFetch } from "@/lib/api-client";
import { formatLagosDate } from "@/lib/lagos-time";
import type { StudentReportCardSummary } from "@/types/lms";
import { AlertCircle, ArrowRight, Award, FileSpreadsheet, ShieldAlert } from "lucide-react";

export default function StudentReportCardsPage() {
  const { user, isHydrated } = useLMS();
  const [cards, setCards] = useState<StudentReportCardSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isHydrated || !user) return;
    let active = true;
    (async () => {
      try {
        const res = await apiFetch("/api/report-cards/mine");
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (active) setError(data.error || "Could not load report cards.");
          return;
        }
        if (active) setCards(Array.isArray(data.cards) ? data.cards : []);
      } catch {
        if (active) setError("Could not reach the server.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [isHydrated, user]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FF] text-[#24292D]">
      <Navbar />
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        <div className="mb-8">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#AE54C6]">
            Academic records
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-black text-[#303654] mt-1">
            Report Cards
          </h1>
          <p className="text-sm text-[#645F80] mt-1">
            Official mid-course and end-of-course performance summaries.
          </p>
        </div>

        {!isHydrated || (user && loading) ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="h-40 rounded-2xl border border-[#E8E4F0] bg-white animate-pulse"
              />
            ))}
          </div>
        ) : !user ? (
          <div className="rounded-2xl border border-[#E8E4F0] bg-white p-8 text-center">
            <p className="text-sm text-[#645F80] mb-4">
              Sign in to view your released report cards.
            </p>
            <Link
              href="/login"
              className="inline-flex px-5 py-2.5 rounded-xl bg-[#AE54C6] text-white text-sm font-bold"
            >
              Sign in
            </Link>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-5 flex items-center gap-3 text-sm text-red-800">
            <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : cards.length === 0 ? (
          <div className="rounded-2xl border border-[#E8E4F0] bg-white p-10 text-center space-y-3">
            <FileSpreadsheet
              className="w-10 h-10 text-[#AE54C6] mx-auto"
              aria-hidden="true"
            />
            <p className="text-sm text-[#4A4568] max-w-md mx-auto">
              No report cards yet. Your tutor releases them during and at the end of your course.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {cards.map((card) => (
              <Link
                key={card.id}
                href={`/report-cards/${card.id}`}
                className="group rounded-2xl border border-[#E8E4F0] bg-white p-5 sm:p-6 flex flex-col justify-between gap-4 hover:border-[#AE54C6] hover:shadow-md transition-all motion-reduce:transition-none"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-[#AE54C6]">
                      {card.course.title}
                    </span>
                    <h2 className="font-display text-lg font-extrabold text-[#303654] mt-0.5 group-hover:text-[#AE54C6] transition-colors">
                      {card.title}
                    </h2>
                    <p className="text-xs text-[#645F80] mt-1">
                      {card.kind === "FINAL" ? "End of course" : "Mid-course"} ·{" "}
                      {card.releasedAt ? formatLagosDate(card.releasedAt) : "—"}
                    </p>
                  </div>

                  {card.status === "REVOKED" ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-50 border border-red-200 text-red-700 text-xs font-bold shrink-0">
                      <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                      Revoked
                    </span>
                  ) : (
                    <div className="text-right shrink-0">
                      <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#F6ECF9] text-[#AE54C6] font-display text-lg font-black">
                        {card.grade || "—"}
                      </span>
                      {card.total !== null && (
                        <p className="text-xs font-bold text-[#303654] mt-1">
                          {card.total}%
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-[#303654]">
                  <span className="inline-flex items-center gap-1 text-[#645F80] font-mono">
                    <Award className="w-3.5 h-3.5 text-[#AE54C6]" aria-hidden="true" />
                    {card.number || "—"}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#AE54C6]">
                    Open card <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
