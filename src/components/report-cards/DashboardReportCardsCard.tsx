"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { formatLagosDate } from "@/lib/lagos-time";
import type { StudentReportCardSummary } from "@/types/lms";
import { ArrowRight, FileSpreadsheet } from "lucide-react";

export function DashboardReportCardsCard() {
  const [cards, setCards] = useState<StudentReportCardSummary[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiFetch("/api/report-cards/mine");
        if (!res.ok) return;
        const data = (await res.json()) as { cards?: StudentReportCardSummary[] };
        if (active && Array.isArray(data.cards)) {
          setCards(data.cards);
        }
      } catch {
        // hide silently
      } finally {
        if (active) setLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (!loaded || cards.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Report cards"
      className="bg-white rounded-2xl border border-[#F1E2F5] p-5 sm:p-6 shadow-xs"
    >
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-5 h-5 text-[#AE54C6]" aria-hidden="true" />
          <h3 className="font-display text-lg font-extrabold text-[#303654]">
            Report cards
          </h3>
        </div>
        <Link
          href="/report-cards"
          className="inline-flex items-center gap-1 text-xs font-bold text-[#AE54C6] hover:underline"
        >
          <span>View all</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {cards.slice(0, 3).map((card) => (
          <Link
            key={card.id}
            href={`/report-cards/${card.id}`}
            className="rounded-xl border border-[#E8E4F0] bg-[#FAF8FF] p-4 hover:border-[#AE54C6] transition-colors flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[#AE54C6] truncate">
                {card.course.title}
              </p>
              <p className="font-bold text-sm text-[#303654] truncate">
                {card.title}
              </p>
              <p className="text-[11px] text-[#645F80] mt-0.5">
                {card.releasedAt ? formatLagosDate(card.releasedAt) : ""}
              </p>
            </div>
            <span className="shrink-0 px-2.5 py-1 rounded-lg bg-[#303654] text-white text-xs font-black">
              {card.status === "REVOKED" ? "Revoked" : card.grade || "—"}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
