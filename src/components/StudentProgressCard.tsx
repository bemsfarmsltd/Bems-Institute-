"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import type { MySpaceBadge, PointsMeSummary } from "@/types/lms";
import { Flame, HelpCircle, Trophy, Zap } from "lucide-react";

export function StudentProgressCard({
  accentHex,
  onPointsLoaded
}: {
  accentHex?: string;
  onPointsLoaded?: (points: PointsMeSummary | null, badges: MySpaceBadge[]) => void;
}) {
  const [points, setPoints] = useState<PointsMeSummary | null>(null);
  const [badges, setBadges] = useState<MySpaceBadge[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [updatingVisibility, setUpdatingVisibility] = useState(false);

  const loadPoints = useCallback(async () => {
    try {
      const res = await apiFetch("/api/lms/points/me");
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (!data) return;
      const pts = (data.points ?? null) as PointsMeSummary | null;
      const bdg = Array.isArray(data.badges) ? (data.badges as MySpaceBadge[]) : [];
      setPoints(pts);
      setBadges(bdg);
      onPointsLoaded?.(pts, bdg);
    } finally {
      setLoaded(true);
    }
  }, [onPointsLoaded]);

  useEffect(() => {
    void loadPoints();
  }, [loadPoints]);

  const nextUpBadges = useMemo(() => {
    return badges
      .filter((b) => !b.earned && b.progress && b.progress.target > 0)
      .sort((a, b) => (b.progress?.percent ?? 0) - (a.progress?.percent ?? 0))
      .slice(0, 3);
  }, [badges]);

  if (!loaded || !points) return null;

  const accent = accentHex || "#AE54C6";
  const levelPct =
    points.xpForNextLevel > 0
      ? Math.min(100, Math.round((points.xpIntoLevel / points.xpForNextLevel) * 100))
      : 100;

  const handleShowOnLeaderboard = async () => {
    setUpdatingVisibility(true);
    try {
      const res = await apiFetch("/api/lms/leaderboard/visibility", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hidden: false })
      });
      if (res.ok) await loadPoints();
    } finally {
      setUpdatingVisibility(false);
    }
  };

  return (
    <section
      id="your-progress"
      data-reveal
      className="bg-white rounded-2xl border border-[#F1E2F5] p-5 sm:p-6 shadow-xs space-y-5 scroll-mt-24"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0"
            style={{ backgroundColor: accent }}
          >
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-black text-[#303654]">Your progress</h2>
            <p className="text-xs text-[#645F80] font-semibold">
              Level {points.level} · {points.levelTitle} · {points.totalXp.toLocaleString()} XP total
            </p>
          </div>
        </div>

        <div className="relative">
          <button
            type="button"
            aria-expanded={showRules}
            onClick={() => setShowRules((v) => !v)}
            className="m-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E5C8ED] bg-[#FAF8FF] text-xs font-bold text-[#303654] hover:bg-[#F7EDF9] cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 text-[#AE54C6]" />
            <span>How points work</span>
          </button>

          {showRules && (
            <div
              role="dialog"
              aria-label="How points work"
              className="absolute right-0 mt-2 w-72 z-30 rounded-2xl bg-white border border-[#E5C8ED] shadow-xl p-4 space-y-2 text-xs"
            >
              <div className="font-black text-[#303654]">How points work</div>
              <ul className="space-y-1.5 text-[#645F80]">
                {points.rules.map((r) => (
                  <li key={r.key} className="flex items-center justify-between gap-2">
                    <span>{r.label}</span>
                    {r.points !== null && (
                      <strong className="text-[#AE54C6] shrink-0">+{r.points} XP</strong>
                    )}
                  </li>
                ))}
              </ul>
              <div className="pt-1 border-t border-slate-100 text-[11px] text-[#645F80]">
                New level every {points.pointsPerLevel} XP.
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Level progress bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-bold text-[#303654]">
          <span>
            {points.xpIntoLevel} / {points.xpForNextLevel} XP to Level {points.level + 1}
          </span>
          <span>{levelPct}%</span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-[#F7EDF9] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${levelPct}%`, backgroundColor: accent }}
          />
        </div>
      </div>

      {/* Month XP, Rank, Streak */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="rounded-xl bg-[#FAF8FF] border border-[#F1E2F5] p-3.5">
          <div className="text-[#645F80] font-semibold">This month</div>
          <div className="text-base font-black text-[#303654] mt-0.5">
            {points.monthXp.toLocaleString()} XP
          </div>
        </div>

        <div className="rounded-xl bg-[#FAF8FF] border border-[#F1E2F5] p-3.5 flex items-center justify-between gap-2">
          <div>
            <div className="text-[#645F80] font-semibold flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5 text-amber-500" /> Leaderboard rank
            </div>
            {points.hiddenFromLeaderboard ? (
              <div className="text-xs font-bold text-[#303654] mt-0.5">
                You&apos;re hidden from the leaderboard ·{" "}
                <button
                  type="button"
                  disabled={updatingVisibility}
                  onClick={() => void handleShowOnLeaderboard()}
                  className="text-[#AE54C6] underline cursor-pointer"
                >
                  Show me
                </button>
              </div>
            ) : points.rank.thisMonth ? (
              <div className="text-base font-black text-[#303654] mt-0.5">
                #{points.rank.thisMonth.rank} of {points.rank.thisMonth.of} this month
              </div>
            ) : (
              <div className="text-xs font-bold text-[#645F80] mt-0.5">
                Finish a lesson to get ranked
              </div>
            )}
          </div>
        </div>

        <div className="rounded-xl bg-[#FAF8FF] border border-[#F1E2F5] p-3.5">
          <div className="text-[#645F80] font-semibold flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 text-orange-500" /> Study streak
          </div>
          <div className="text-base font-black text-[#303654] mt-0.5">
            {points.streakDays} {points.streakDays === 1 ? "day" : "days"}
          </div>
        </div>
      </div>

      {/* Next up badges */}
      {nextUpBadges.length > 0 && (
        <div className="pt-2 border-t border-[#F7EDF9] space-y-2.5">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#645F80]">
            Next up
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {nextUpBadges.map((b) => (
              <div
                key={b.id}
                className="rounded-xl border border-slate-200 bg-[#FAF8FF] p-3 space-y-1.5"
              >
                <div className="text-xs font-extrabold text-[#303654] truncate">{b.title}</div>
                <div className="text-[11px] text-[#645F80] line-clamp-2">{b.description}</div>
                {b.progress && (
                  <div className="space-y-1 pt-0.5">
                    <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, Math.max(0, b.progress.percent))}%`,
                          backgroundColor: accent
                        }}
                      />
                    </div>
                    <div className="text-[10px] font-bold text-[#645F80]">
                      {b.progress.current} / {b.progress.target}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
