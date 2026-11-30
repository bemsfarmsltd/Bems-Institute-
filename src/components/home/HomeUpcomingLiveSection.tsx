"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import {
  formatLagosDateTimeFull,
  formatLiveLocation
} from "@/components/live/LiveSessionCard";
import type { LiveSessionItem } from "@/types/lms";
import { ArrowRight, Calendar, MapPin, Video } from "lucide-react";

export function HomeUpcomingLiveSection() {
  const [sessions, setSessions] = useState<LiveSessionItem[]>([]);

  useEffect(() => {
    let cancelled = false;
    apiFetch("/api/live-sessions?range=upcoming")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data || !Array.isArray(data.sessions)) return;
        setSessions(
          (data.sessions as LiveSessionItem[])
            .filter((s) => s.status !== "CANCELLED")
            .slice(0, 3)
        );
      })
      .catch(() => {
        // leave empty
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (sessions.length === 0) return null;

  return (
    <section className="py-10 md:py-12 bg-[#FAF8FF] border-b border-[#F1E2F5]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#AE54C6]">
              <Video className="w-3.5 h-3.5" /> Optional live support
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-[#303654]">
              Upcoming live sessions
            </h2>
          </div>
          <Link
            href="/live"
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-[#AE54C6] hover:underline"
          >
            <span>View full schedule</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {sessions.map((s) => (
            <Link
              key={s.id}
              href={`/live/${encodeURIComponent(s.id)}`}
              className="m-lift bg-white rounded-2xl border border-[#F1E2F5] p-5 shadow-2xs flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#AE54C6] truncate">
                    {s.course.title}
                  </span>
                  {s.type === "ORIENTATION" && (
                    <span className="px-2 py-0.5 rounded-full bg-[#F7EDF9] text-[#AE54C6] text-[10px] font-extrabold shrink-0">
                      Orientation
                    </span>
                  )}
                </div>
                <h3 className="text-sm sm:text-base font-black text-[#303654] line-clamp-2">
                  {s.title}
                </h3>
              </div>

              <div className="space-y-1 text-xs text-[#645F80] pt-2 border-t border-[#F7EDF9]">
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#AE54C6] shrink-0" />
                  <span className="truncate">{formatLagosDateTimeFull(s.scheduledAt)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#AE54C6] shrink-0" />
                  <span>{formatLiveLocation(s.location)}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
