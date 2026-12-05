"use client";

import React from "react";
import Link from "next/link";
import { API_BASE_URL } from "@/lib/api-client";
import type { LiveSessionItem, LiveSessionLocation } from "@/types/lms";
import {
  CalendarPlus,
  Clock,
  ExternalLink,
  MapPin,
  PlayCircle,
  Radio,
  UserCheck,
  Video
} from "lucide-react";

const LAGOS_TZ = "Africa/Lagos";

export function lagosDayKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: LAGOS_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(d);
  const y = parts.find((p) => p.type === "year")?.value ?? "";
  const m = parts.find((p) => p.type === "month")?.value ?? "";
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  return `${y}-${m}-${day}`;
}

export function formatLagosDayLabel(iso: string): string {
  const key = lagosDayKey(iso);
  const now = new Date();
  const todayKey = lagosDayKey(now.toISOString());
  const tomorrowKey = lagosDayKey(new Date(now.getTime() + 86_400_000).toISOString());
  if (key === todayKey) return "Today";
  if (key === tomorrowKey) return "Tomorrow";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", {
    timeZone: LAGOS_TZ,
    weekday: "short",
    day: "numeric",
    month: "short"
  });
}

export function formatLagosTimeRange(scheduledAt: string, durationMinutes: number): string {
  const start = new Date(scheduledAt);
  if (Number.isNaN(start.getTime())) return "";
  const startStr = start.toLocaleTimeString("en-NG", {
    timeZone: LAGOS_TZ,
    hour: "numeric",
    minute: "2-digit",
    hour12: true
  });
  return `${startStr} WAT · ${durationMinutes} mins`;
}

export function formatLagosDateTimeFull(scheduledAt: string): string {
  const d = new Date(scheduledAt);
  if (Number.isNaN(d.getTime())) return "";
  return (
    d.toLocaleString("en-NG", {
      timeZone: LAGOS_TZ,
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true
    }) + " WAT"
  );
}

export function formatLiveLocation(loc: LiveSessionLocation): string {
  if (loc === "UMUAHIA_LAB") return "BEMS lab, Umuahia";
  if (loc === "HYBRID") return "Online & BEMS lab, Umuahia";
  return "Online";
}

export function LiveSessionCard({
  session,
  signedIn,
  showDescription = false
}: {
  session: LiveSessionItem;
  signedIn: boolean;
  showDescription?: boolean;
}) {
  const isCancelled = session.status === "CANCELLED";
  const isLive = session.status === "LIVE_NOW";
  const isStartingSoon = session.status === "STARTING_SOON";
  const isPast = session.status === "PAST";

  return (
    <article className="m-lift bg-white rounded-2xl border border-[#F1E2F5] p-5 sm:p-6 shadow-2xs flex flex-col justify-between gap-4">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {isLive && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-extrabold uppercase tracking-wider">
              <Radio className="w-3 h-3" /> Live now
            </span>
          )}
          {isStartingSoon && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-extrabold">
              Starting soon
            </span>
          )}
          {isCancelled && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-extrabold">
              Cancelled
            </span>
          )}
          {session.type === "ORIENTATION" && (
            <span className="px-2.5 py-0.5 rounded-full bg-[#F7EDF9] text-[#AE54C6] text-[11px] font-extrabold">
              Orientation
            </span>
          )}
          <Link
            href={`/courses/${session.course.slug}`}
            className="text-xs font-bold text-[#AE54C6] hover:underline"
          >
            {session.course.title}
          </Link>
        </div>

        <div>
          <Link href={`/live/${encodeURIComponent(session.id)}`}>
            <h3 className="text-base sm:text-lg font-black text-[#303654] hover:text-[#AE54C6] transition-colors">
              {session.title}
            </h3>
          </Link>
          {showDescription && session.description && (
            <p className="text-xs sm:text-sm text-[#4A4568] mt-2 leading-relaxed whitespace-pre-line">
              {session.description}
            </p>
          )}
        </div>

        {isCancelled && session.cancelReason && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs text-rose-800 font-medium">
            <strong>Reason:</strong> {session.cancelReason}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#645F80]">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#AE54C6]" />
            {formatLagosTimeRange(session.scheduledAt, session.durationMinutes)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-[#AE54C6]" />
            {session.course.tutor}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#AE54C6]" />
            {formatLiveLocation(session.location)}
          </span>
        </div>
      </div>

      {/* Actions */}
      <div className="pt-3 border-t border-[#F7EDF9] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {isCancelled ? null : isPast ? (
            session.recordingUrl ? (
              <a
                href={session.recordingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="m-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#303654] hover:bg-[#1D2026] text-white text-xs font-bold"
              >
                <PlayCircle className="w-3.5 h-3.5" /> Watch recording
                <ExternalLink className="w-3 h-3" />
              </a>
            ) : session.hasRecording ? (
              <span className="text-xs font-semibold text-[#645F80]">
                Recording available to enrolled students
              </span>
            ) : null
          ) : session.hasAccess && !session.joinUrl && session.classroomUrl ? (
            // Students join from their classroom, which records the join.
            <Link
              href={session.classroomUrl}
              className="m-press inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#AE54C6] hover:bg-[#933EB0] text-white text-xs font-bold"
            >
              <Video className="w-3.5 h-3.5" /> {isLive || isStartingSoon ? "Join in your classroom" : "Open your classroom"}
            </Link>
          ) : session.hasAccess ? (
            (isLive || isStartingSoon) && session.joinUrl ? (
              <a
                href={session.joinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="m-press inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#AE54C6] hover:bg-[#933EB0] text-white text-xs font-bold"
              >
                <Video className="w-3.5 h-3.5" /> Join
                <ExternalLink className="w-3 h-3" />
              </a>
            ) : (
              <span className="px-3 py-1.5 rounded-xl bg-[#FAF8FF] border border-[#E5C8ED] text-xs font-bold text-[#303654]">
                Join link opens 15 minutes before
              </span>
            )
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/courses/${session.course.slug}`}
                className="m-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#AE54C6] hover:bg-[#933EB0] text-white text-xs font-bold"
              >
                Enrol to join
              </Link>
              {!signedIn && (
                <Link
                  href={`/login?redirect=${encodeURIComponent(`/live/${session.id}`)}`}
                  className="m-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E5C8ED] bg-white hover:bg-[#FAF8FF] text-[#303654] text-xs font-bold"
                >
                  Sign in
                </Link>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isCancelled && !isPast && (
            <a
              href={`${API_BASE_URL}/api/live-sessions/${encodeURIComponent(session.id)}/calendar.ics`}
              download
              className="m-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#303654]"
            >
              <CalendarPlus className="w-3.5 h-3.5 text-[#AE54C6]" />
              Add to calendar
            </a>
          )}
          <Link
            href={`/live/${encodeURIComponent(session.id)}`}
            className="text-xs font-bold text-[#AE54C6] hover:underline px-1.5"
          >
            Details &rarr;
          </Link>
        </div>
      </div>
    </article>
  );
}
