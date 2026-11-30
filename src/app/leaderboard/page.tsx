"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Badge } from "@/components/ui/badge";
import { apiFetch } from "@/lib/api-client";
import type { LeaderboardPeriodEntry, PointsMeSummary } from "@/types/lms";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Crown,
  EyeOff,
  Flame,
  Footprints,
  GraduationCap,
  Medal,
  Rocket,
  Sparkles,
  Star,
  Target,
  Trophy,
  Zap
} from "lucide-react";

type Period = "month" | "all";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((n) => n[0])
    .filter(Boolean)
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function getBadgeIcon(iconName: string): React.ComponentType<{ className?: string }> {
  const normalized = iconName.toLowerCase();
  if (normalized.includes("footprint") || normalized.includes("step")) return Footprints;
  if (normalized.includes("book")) return BookOpen;
  if (normalized.includes("flame") || normalized.includes("streak")) return Flame;
  if (normalized.includes("trophy")) return Trophy;
  if (normalized.includes("target") || normalized.includes("goal")) return Target;
  if (normalized.includes("rocket") || normalized.includes("ship")) return Rocket;
  if (normalized.includes("star")) return Star;
  if (normalized.includes("zap") || normalized.includes("warrior")) return Zap;
  if (normalized.includes("grad") || normalized.includes("cert")) return GraduationCap;
  if (normalized.includes("check")) return CheckCircle2;
  if (normalized.includes("sparkle")) return Sparkles;
  return Award;
}

export default function LeaderboardPage() {
  const [period, setPeriod] = useState<Period>("month");
  const [entries, setEntries] = useState<LeaderboardPeriodEntry[] | null>(null);
  const [myPoints, setMyPoints] = useState<PointsMeSummary | null>(null);
  const [togglingHide, setTogglingHide] = useState(false);

  const loadData = useCallback(async (p: Period) => {
    const [lbRes, ptsRes] = await Promise.all([
      apiFetch(`/api/lms/leaderboard?period=${p}`),
      apiFetch("/api/lms/points/me")
    ]);
    if (lbRes.ok) {
      const lbData = await lbRes.json().catch(() => ({}));
      setEntries(Array.isArray(lbData.leaderboard) ? lbData.leaderboard : []);
    } else {
      setEntries([]);
    }
    if (ptsRes.ok) {
      const ptsData = await ptsRes.json().catch(() => ({}));
      setMyPoints((ptsData.points ?? null) as PointsMeSummary | null);
    }
  }, []);

  useEffect(() => {
    void loadData(period);
  }, [period, loadData]);

  const handleToggleHidden = async () => {
    if (!myPoints) return;
    setTogglingHide(true);
    try {
      const nextHidden = !myPoints.hiddenFromLeaderboard;
      const res = await apiFetch("/api/lms/leaderboard/visibility", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hidden: nextHidden })
      });
      if (res.ok) {
        await loadData(period);
      }
    } finally {
      setTogglingHide(false);
    }
  };

  const list = entries ?? [];
  const top3 = list.slice(0, 3);
  const myOutsideTop50 = list.find((e) => e.isMe && e.rank > 50);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FF]">
      <Navbar />

      {/* Header */}
      <div className="bg-[#303654] text-white py-10 sm:py-12 border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="gold">REAL PROGRESS</Badge>
              <Badge variant="purple">SELF-PACED LEARNERS</Badge>
            </div>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
              Leaderboard &amp; Badges
            </h1>
            <p className="text-xs sm:text-sm text-[#C6BDD3] mt-1 max-w-xl">
              Points come from finished lessons, best quiz scores, earned certificates, and
              milestone badges.
            </p>
          </div>

          {myPoints && (
            <div className="flex items-center gap-4 bg-white/10 p-4 rounded-2xl border border-white/20">
              <div className="text-center px-3 border-r border-white/20">
                <span className="text-[10px] text-[#C6BDD3] font-bold block uppercase">
                  Total XP
                </span>
                <span className="text-2xl font-black text-amber-300">
                  {myPoints.totalXp.toLocaleString()}
                </span>
              </div>
              <div className="text-center px-3">
                <span className="text-[10px] text-[#C6BDD3] font-bold block uppercase">
                  Level {myPoints.level}
                </span>
                <span className="text-sm font-extrabold text-white">{myPoints.levelTitle}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        {/* Controls: Period tabs + Opt-out switch */}
        <div className="bg-white rounded-2xl border border-[#F1E2F5] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2" role="tablist" aria-label="Leaderboard period">
            {(
              [
                { id: "month", label: "This month" },
                { id: "all", label: "All time" }
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={period === t.id}
                onClick={() => setPeriod(t.id)}
                className={`m-press px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                  period === t.id
                    ? "bg-[#303654] text-white"
                    : "bg-[#FAF8FF] text-[#303654] border border-[#F1E2F5] hover:border-[#AE54C6]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {myPoints && (
            <button
              type="button"
              role="switch"
              aria-checked={myPoints.hiddenFromLeaderboard}
              disabled={togglingHide}
              onClick={() => void handleToggleHidden()}
              className="m-press inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl border border-[#E5C8ED] bg-[#FAF8FF] text-xs font-bold text-[#303654] hover:bg-[#F7EDF9] cursor-pointer self-start sm:self-auto"
            >
              <EyeOff className="w-3.5 h-3.5 text-[#AE54C6]" />
              <span>Hide me from the leaderboard</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                  myPoints.hiddenFromLeaderboard
                    ? "bg-[#AE54C6] text-white"
                    : "bg-slate-200 text-[#303654]"
                }`}
              >
                {myPoints.hiddenFromLeaderboard ? "On" : "Off"}
              </span>
            </button>
          )}
        </div>

        {entries === null ? (
          <div className="bg-white rounded-2xl border border-[#F1E2F5] p-8 text-center text-sm text-[#645F80]">
            Loading leaderboard…
          </div>
        ) : list.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#F1E2F5] p-10 text-center space-y-3">
            <Trophy className="w-10 h-10 text-[#E5C8ED] mx-auto" />
            <p className="text-sm font-bold text-[#303654]">
              {period === "month"
                ? "No points yet this month. Finish a lesson to get on the board."
                : "No points recorded yet. Finish a lesson to get on the board."}
            </p>
            <Link
              href="/dashboard"
              className="m-press inline-flex items-center justify-center px-4 py-2 rounded-xl bg-[#AE54C6] text-white text-xs font-bold"
            >
              Go to Dashboard
            </Link>
          </div>
        ) : (
          <>
            {/* Top 3 Podium */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {top3.map((s) => {
                const isFirst = s.rank === 1;
                return (
                  <div
                    key={s.userId}
                    className={`m-lift rounded-2xl border p-5 flex flex-col justify-between gap-3 ${
                      s.isMe
                        ? "bg-[#F7EDF9] border-[#AE54C6]"
                        : isFirst
                          ? "bg-[#FEF6E0] border-amber-200"
                          : "bg-white border-[#F1E2F5]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-black text-[#303654]">
                        {s.rank === 1 ? (
                          <Crown className="w-4 h-4 text-amber-500" />
                        ) : s.rank === 2 ? (
                          <Medal className="w-4 h-4 text-slate-400" />
                        ) : (
                          <Medal className="w-4 h-4 text-amber-700" />
                        )}
                        #{s.rank}
                      </span>
                      <span className="text-xs font-extrabold text-[#AE54C6]">
                        Lv {s.level}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#303654] text-white font-black text-xs flex items-center justify-center shrink-0">
                        {initials(s.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-black text-[#303654] truncate">
                          {s.name} {s.isMe && "(You)"}
                        </div>
                        <div className="text-[11px] text-[#645F80] truncate">{s.track}</div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-black/5 text-xs font-extrabold text-[#303654]">
                      <span>{s.xpPoints.toLocaleString()} XP</span>
                      <span className="text-[#645F80]">{s.badgesCount} badges</span>
                    </div>
                  </div>
                );
              })}
            </section>

            {/* Full List + Rules */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
              <div className="lg:col-span-2 bg-white rounded-3xl border border-[#F1E2F5] shadow-xs overflow-hidden">
                <div className="p-5 sm:p-6 border-b border-[#F7EDF9] flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-black text-[#303654]">
                      {period === "month" ? "This Month's Rankings" : "All-Time Rankings"}
                    </h2>
                    <p className="text-xs text-[#645F80]">
                      Other learners appear by first name and initial.
                    </p>
                  </div>
                  <Trophy className="w-5 h-5 text-amber-500" />
                </div>

                <div className="divide-y divide-[#F7EDF9]">
                  {list.map((student) => {
                    const badgesList = student.badgeDetails ?? [];
                    return (
                      <div
                        key={student.userId}
                        className={`p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          student.isMe ? "bg-[#F7EDF9]/70" : "hover:bg-[#FAF8FF]"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 text-center font-black text-sm text-[#303654] shrink-0">
                            #{student.rank}
                          </div>
                          <div className="w-9 h-9 rounded-xl bg-[#303654] text-white flex items-center justify-center font-bold text-xs shrink-0">
                            {initials(student.name)}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-sm text-[#303654] flex items-center gap-1.5 flex-wrap">
                              <span className="truncate">{student.name}</span>
                              {student.isMe && (
                                <span className="text-[10px] bg-[#AE54C6] text-white px-2 py-0.5 rounded-full font-bold">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#645F80] truncate">
                              {student.track} · Lv {student.level} ({student.levelTitle})
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-4 pl-11 sm:pl-0">
                          {badgesList.length > 0 && (
                            <div className="flex items-center gap-1">
                              {badgesList.slice(0, 5).map((b) => {
                                const Icon = getBadgeIcon(b.icon);
                                return (
                                  <span
                                    key={b.id}
                                    title={b.title}
                                    className="w-6 h-6 rounded-lg bg-[#FAF8FF] border border-[#E5C8ED] text-[#AE54C6] flex items-center justify-center"
                                  >
                                    <Icon className="w-3.5 h-3.5" />
                                  </span>
                                );
                              })}
                            </div>
                          )}

                          <div className="text-right shrink-0">
                            <span className="text-sm font-black text-[#303654] block">
                              {student.xpPoints.toLocaleString()} XP
                            </span>
                            <span className="text-[10px] text-[#645F80]">
                              {student.badgesCount} {student.badgesCount === 1 ? "badge" : "badges"}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {myOutsideTop50 && (
                  <div className="p-4 sm:px-6 bg-[#F7EDF9] border-t border-[#E5C8ED] text-xs font-bold text-[#303654]">
                    Your rank: #{myOutsideTop50.rank} · {myOutsideTop50.xpPoints.toLocaleString()} XP
                  </div>
                )}
              </div>

              {/* How points work */}
              <div className="bg-white rounded-3xl border border-[#F1E2F5] p-6 shadow-xs space-y-4">
                <h2 className="font-black text-base text-[#303654] flex items-center gap-2">
                  <Zap className="w-5 h-5 text-amber-500" /> How points work
                </h2>
                <div className="space-y-2.5 text-xs text-[#4A4568]">
                  {(
                    myPoints?.rules ?? [
                      { key: "lesson", label: "Lesson finished", points: 15 },
                      { key: "quiz", label: "Best quiz score", points: 100 },
                      { key: "certificate", label: "Certificate earned", points: 100 },
                      { key: "badge", label: "Badge earned", points: 25 }
                    ]
                  ).map((r) => (
                    <div
                      key={r.key}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF8FF] border border-[#F1E2F5]"
                    >
                      <span>{r.label}</span>
                      {r.points !== null && (
                        <strong className="text-[#AE54C6] font-black">+{r.points} XP</strong>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}
