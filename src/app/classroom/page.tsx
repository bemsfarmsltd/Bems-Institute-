"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { useLMS } from "@/context/LMSContext";
import { apiFetch } from "@/lib/api-client";
import { getCourseCover } from "@/lib/course-covers";
import { formatLagosDateTime } from "@/lib/lagos-time";
import type { ClassroomListItem } from "@/types/lms";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  GraduationCap,
  MessageSquare,
  Users
} from "lucide-react";

function countdownLabel(iso: string): string {
  const diffMs = new Date(iso).getTime() - Date.now();
  if (Number.isNaN(diffMs) || diffMs <= 0) return "Starting soon";
  const mins = Math.round(diffMs / 60_000);
  if (mins < 60) return `Starts in ${mins} min`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `Starts in ${hrs} hr${hrs === 1 ? "" : "s"}`;
  const days = Math.round(hrs / 24);
  return `Starts in ${days} day${days === 1 ? "" : "s"}`;
}

export default function ClassroomListPage() {
  const { user, isHydrated } = useLMS();
  const [classes, setClasses] = useState<ClassroomListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isHydrated || !user) return;
    let active = true;
    (async () => {
      try {
        const res = await apiFetch("/api/classroom");
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (active) setError(data.error || "Could not load your classes.");
          return;
        }
        if (active) setClasses(Array.isArray(data.classes) ? data.classes : []);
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
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        <div className="mb-8">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#AE54C6]">
            Learning spaces
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-black text-[#303654] mt-1">
            My Classes
          </h1>
          <p className="text-sm text-[#645F80] mt-1">
            Announcements, live Google Meet sessions, materials, and classmates.
          </p>
        </div>

        {!isHydrated || (user && loading) ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="h-72 rounded-2xl border border-[#E8E4F0] bg-white animate-pulse"
              />
            ))}
          </div>
        ) : !user ? (
          <div className="rounded-2xl border border-[#E8E4F0] bg-white p-8 text-center">
            <p className="text-sm text-[#645F80] mb-4">
              Sign in to open your course classrooms.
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
        ) : classes.length === 0 ? (
          <div className="rounded-2xl border border-[#E8E4F0] bg-white p-10 text-center space-y-3">
            <GraduationCap
              className="w-10 h-10 text-[#AE54C6] mx-auto"
              aria-hidden="true"
            />
            <h2 className="font-display text-lg font-bold text-[#303654]">
              No active classrooms yet
            </h2>
            <p className="text-sm text-[#645F80]">
              Once your course registration is confirmed, its classroom appears here.
            </p>
            <Link
              href="/courses"
              className="inline-flex px-5 py-2.5 rounded-xl bg-[#303654] text-white text-xs font-bold"
            >
              Browse courses
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {classes.map((cls) => {
              const cover = getCourseCover(cls.course.slug);
              const tutorNames =
                cls.tutors.length > 0
                  ? cls.tutors.map((t) => t.name).join(", ")
                  : "BEMS Faculty";

              return (
                <Link
                  key={cls.course.id}
                  href={`/classroom/${cls.course.slug}`}
                  className="group rounded-2xl border border-[#E8E4F0] bg-white overflow-hidden flex flex-col hover:border-[#AE54C6]/60 hover:shadow-md transition-all motion-reduce:transition-none"
                >
                  <div className="relative aspect-[16/10] w-full bg-slate-100">
                    <Image
                      src={cover.src}
                      alt={cover.alt}
                      fill
                      sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                      className="object-cover object-center"
                    />
                    {cls.newPosts > 0 && (
                      <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#AE54C6] text-white text-[11px] font-bold shadow-sm">
                        <MessageSquare className="w-3 h-3" aria-hidden="true" />
                        {cls.newPosts} new {cls.newPosts === 1 ? "post" : "posts"}
                      </span>
                    )}
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <h2 className="font-display text-lg font-extrabold text-[#303654] group-hover:text-[#AE54C6] transition-colors">
                        {cls.course.title}
                      </h2>
                      <p className="text-xs text-[#645F80] inline-flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-[#AE54C6]" aria-hidden="true" />
                        {tutorNames}
                      </p>

                      {cls.nextSession ? (
                        <div className="pt-2 text-xs text-[#303654]">
                          <p className="font-bold flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-[#AE54C6]" aria-hidden="true" />
                            <span>{countdownLabel(cls.nextSession.scheduledAt)}</span>
                          </p>
                          <p className="text-[#645F80] mt-0.5 truncate">
                            {cls.nextSession.title} ·{" "}
                            {formatLagosDateTime(cls.nextSession.scheduledAt)}
                          </p>
                        </div>
                      ) : (
                        <p className="pt-2 text-xs text-[#645F80]">
                          No upcoming live class scheduled
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold">
                      <span className="text-[#645F80]">
                        {cls.attendanceRate !== null
                          ? `Attendance: ${cls.attendanceRate}%`
                          : "Open classroom"}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#AE54C6]">
                        Enter <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
