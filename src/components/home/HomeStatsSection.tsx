"use client";

import React from "react";
import { useLMS } from "@/context/LMSContext";
import { CountUp } from "@/components/CountUp";
import { BookOpen, Monitor, Users } from "lucide-react";

export function HomeStatsSection() {
  const { courses } = useLMS();

  if (courses.length === 0) return null;

  const totalLessons = courses.reduce(
    (sum, c) =>
      sum +
      (c.stats?.lessons ?? c.modules.reduce((mSum, m) => mSum + m.lessons.length, 0)),
    0
  );
  const totalStudents = courses.reduce((sum, c) => sum + (c.stats?.students ?? 0), 0);

  const items = [
    {
      count: courses.length,
      label: "Self-paced courses",
      bg: "bg-[#FEF6E0]",
      color: "text-[#B45309]",
      Icon: Monitor
    },
    ...(totalLessons > 0
      ? [
          {
            count: totalLessons,
            label: "Video lessons in catalogue",
            bg: "bg-[#F6ECF9]",
            color: "text-[#AE54C6]",
            Icon: BookOpen
          }
        ]
      : []),
    ...(totalStudents >= 10
      ? [
          {
            count: totalStudents,
            label: "Confirmed learners",
            bg: "bg-[#E5F5F7]",
            color: "text-[#0E7490]",
            Icon: Users
          }
        ]
      : [])
  ];

  return (
    <section className="py-10 md:py-14 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div
          className={`grid grid-cols-1 sm:grid-cols-${Math.min(3, items.length)} gap-5 sm:gap-6`}
        >
          {items.map(({ count, label, bg, color, Icon }) => (
            <div
              key={label}
              className={`m-lift ${bg} rounded-2xl p-6 flex items-center gap-4`}
            >
              <Icon className={`w-10 h-10 ${color} shrink-0`} />
              <div>
                <div className="text-2xl sm:text-3xl font-black text-[#24292D] leading-tight">
                  <CountUp value={count} />
                </div>
                <div className="text-xs sm:text-sm font-semibold text-[#24292D]/80">{label}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
