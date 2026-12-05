"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { formatLagosDateTime } from "@/lib/lagos-time";
import type { ClassroomListItem } from "@/types/lms";
import { ArrowRight, GraduationCap } from "lucide-react";

export function DashboardClassesCard() {
  const [classes, setClasses] = useState<ClassroomListItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiFetch("/api/classroom");
        if (!res.ok) return;
        const data = (await res.json()) as { classes?: ClassroomListItem[] };
        if (active && Array.isArray(data.classes)) {
          setClasses(data.classes);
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

  if (!loaded || classes.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="My classes"
      className="bg-white rounded-2xl border border-[#F1E2F5] p-5 sm:p-6 shadow-xs"
    >
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <GraduationCap className="w-5 h-5 text-[#AE54C6]" aria-hidden="true" />
          <h3 className="font-display text-lg font-extrabold text-[#303654]">
            My classes
          </h3>
        </div>
        <Link
          href="/classroom"
          className="inline-flex items-center gap-1 text-xs font-bold text-[#AE54C6] hover:underline"
        >
          <span>All classes</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {classes.slice(0, 3).map((cls) => (
          <Link
            key={cls.course.id}
            href={`/classroom/${cls.course.slug}`}
            className="rounded-xl border border-[#E8E4F0] bg-[#FAF8FF] p-4 hover:border-[#AE54C6] transition-colors flex flex-col justify-between gap-2"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="font-bold text-sm text-[#303654] line-clamp-2">
                {cls.course.title}
              </p>
              {cls.newPosts > 0 && (
                <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#AE54C6] text-white text-[10px] font-bold">
                  {cls.newPosts} new
                </span>
              )}
            </div>
            <p className="text-xs text-[#645F80]">
              {cls.nextSession
                ? `Next class: ${formatLagosDateTime(cls.nextSession.scheduledAt)}`
                : "Stream, materials & classmates"}
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}
