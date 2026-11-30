"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { useLMS } from "@/context/LMSContext";
import { apiFetch } from "@/lib/api-client";
import {
  LiveSessionCard,
  formatLagosDayLabel,
  lagosDayKey
} from "@/components/live/LiveSessionCard";
import type { LiveSessionItem } from "@/types/lms";
import { Calendar, Video } from "lucide-react";

type ScheduleRange = "upcoming" | "past";

export default function LiveSchedulePage() {
  const { courses, user } = useLMS();
  const [range, setRange] = useState<ScheduleRange>("upcoming");
  const [courseFilter, setCourseFilter] = useState<string>("");
  const [sessions, setSessions] = useState<LiveSessionItem[]>([]);
  const [signedIn, setSignedIn] = useState<boolean>(Boolean(user));
  const [loading, setLoading] = useState(true);

  const loadSchedule = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ range });
      if (courseFilter) qs.set("courseId", courseFilter);
      const res = await apiFetch(`/api/live-sessions?${qs.toString()}`);
      if (!res.ok) {
        setSessions([]);
        return;
      }
      const data = await res.json().catch(() => ({}));
      setSessions(Array.isArray(data.sessions) ? data.sessions : []);
      if (typeof data.signedIn === "boolean") setSignedIn(data.signedIn);
    } finally {
      setLoading(false);
    }
  }, [range, courseFilter]);

  useEffect(() => {
    void loadSchedule();
  }, [loadSchedule]);

  const groupedByDay = useMemo(() => {
    const groups: { dayKey: string; label: string; items: LiveSessionItem[] }[] = [];
    const byKey = new Map<string, { dayKey: string; label: string; items: LiveSessionItem[] }>();
    for (const s of sessions) {
      const key = lagosDayKey(s.scheduledAt) || "other";
      let group = byKey.get(key);
      if (!group) {
        group = { dayKey: key, label: formatLagosDayLabel(s.scheduledAt), items: [] };
        byKey.set(key, group);
        groups.push(group);
      }
      group.items.push(s);
    }
    return groups;
  }, [sessions]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FF]">
      <Navbar />

      <section className="bg-[#303654] text-white py-10 sm:py-12 border-b border-white/10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#F4E0FA]">
            <Video className="w-3.5 h-3.5" /> Optional live support
          </span>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight">Live sessions</h1>
          <p className="text-xs sm:text-sm text-[#C6BDD3] max-w-2xl">
            Live Q&amp;A, orientation, and lab sessions alongside your self-paced lessons. All
            times shown in Lagos time (WAT).
          </p>
        </div>
      </section>

      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-8 space-y-6">
        {/* Tabs & Course Filter */}
        <div className="bg-white rounded-2xl border border-[#F1E2F5] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2" role="tablist" aria-label="Session schedule range">
            {(
              [
                { id: "upcoming", label: "Upcoming" },
                { id: "past", label: "Past" }
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={range === t.id}
                onClick={() => setRange(t.id)}
                className={`m-press px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                  range === t.id
                    ? "bg-[#303654] text-white"
                    : "bg-[#FAF8FF] text-[#303654] border border-[#F1E2F5] hover:border-[#AE54C6]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="live-course-filter" className="text-xs font-bold text-[#645F80]">
              Course:
            </label>
            <select
              id="live-course-filter"
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#E5C8ED] bg-[#FAF8FF] text-xs font-bold text-[#303654] focus:outline-none focus:ring-2 focus:ring-[#AE54C6]"
            >
              <option value="">All courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Schedule List */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-[#F1E2F5] p-8 text-center text-sm text-[#645F80]">
            Loading live sessions…
          </div>
        ) : groupedByDay.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#F1E2F5] p-10 text-center space-y-4">
            <Calendar className="w-10 h-10 text-[#E5C8ED] mx-auto" />
            <p className="text-sm font-bold text-[#303654]">
              No live sessions scheduled yet. Lessons are self-paced, so you can start any time.
            </p>
            <Link
              href="/courses"
              className="m-press inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-[#AE54C6] text-white text-xs font-bold"
            >
              Browse courses
            </Link>
          </div>
        ) : (
          <div className="space-y-8">
            {groupedByDay.map((group) => (
              <section key={group.dayKey} className="space-y-3">
                <h2 className="text-sm font-black uppercase tracking-wider text-[#645F80] px-1">
                  {group.label}
                </h2>
                <div className="space-y-3">
                  {group.items.map((session) => (
                    <LiveSessionCard
                      key={session.id}
                      session={session}
                      signedIn={signedIn}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
