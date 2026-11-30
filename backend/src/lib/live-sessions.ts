// Live sessions: the public schedule, who gets the join link, and the
// fields tutors can set. Sessions are optional extras alongside the
// self-paced lessons.
//
// Visibility: PUBLIC sessions are listed for everyone (title, time, course,
// place), STUDENTS sessions only for the course's confirmed students and
// teaching staff. The join link and recording are only ever given to those
// two groups.

import type { LiveSession } from "@prisma/client";

export const LOCATIONS = ["ONLINE", "UMUAHIA_LAB", "HYBRID"] as const;
export const VISIBILITIES = ["PUBLIC", "STUDENTS"] as const;
/** Before the start, how early the "Join" button is offered. */
export const JOIN_OPENS_MINUTES = 15;

export type SessionStatus = "UPCOMING" | "STARTING_SOON" | "LIVE_NOW" | "PAST" | "CANCELLED";

export function endsAt(s: Pick<LiveSession, "scheduledAt" | "durationMinutes">): Date {
  return new Date(s.scheduledAt.getTime() + s.durationMinutes * 60_000);
}

export function sessionStatus(s: Pick<LiveSession, "scheduledAt" | "durationMinutes" | "cancelledAt">, now: Date): SessionStatus {
  if (s.cancelledAt) return "CANCELLED";
  const start = s.scheduledAt.getTime();
  const t = now.getTime();
  if (t >= endsAt(s).getTime()) return "PAST";
  if (t >= start) return "LIVE_NOW";
  if (t >= start - JOIN_OPENS_MINUTES * 60_000) return "STARTING_SOON";
  return "UPCOMING";
}

export class SessionInputError extends Error {}

export interface SessionFields {
  title?: string;
  scheduledAt?: Date;
  meetingUrl?: string | null;
  recordingUrl?: string | null;
  description?: string | null;
  durationMinutes?: number;
  location?: string;
  visibility?: string;
  type?: "CLASS" | "WELCOME";
}

function httpsUrl(v: unknown, field: string): string | null {
  if (v === null || v === "") return null;
  if (typeof v !== "string") throw new SessionInputError(`${field} must be a link.`);
  const s = v.trim();
  if (!s) return null;
  if (s.length > 500) throw new SessionInputError(`${field} is too long.`);
  try {
    if (new URL(s).protocol !== "https:") throw new Error();
  } catch {
    throw new SessionInputError(`${field} must be a full https:// link.`);
  }
  return s;
}

/** Validates the fields present in `body` (all optional; `required` lists ones that must be there). */
export function parseSessionFields(body: Record<string, unknown>, required: (keyof SessionFields)[] = []): SessionFields {
  const out: SessionFields = {};
  for (const key of required) {
    if (body[key] === undefined || body[key] === null || body[key] === "") throw new SessionInputError(`${key} is required.`);
  }
  if (body.title !== undefined) {
    const t = typeof body.title === "string" ? body.title.trim() : "";
    if (!t || t.length > 120) throw new SessionInputError("title must be 1 to 120 characters.");
    out.title = t;
  }
  if (body.scheduledAt !== undefined) {
    const d = typeof body.scheduledAt === "string" ? new Date(body.scheduledAt) : null;
    if (!d || Number.isNaN(d.getTime())) throw new SessionInputError("scheduledAt must be a date and time.");
    out.scheduledAt = d;
  }
  if (body.meetingUrl !== undefined) out.meetingUrl = httpsUrl(body.meetingUrl, "meetingUrl");
  if (body.recordingUrl !== undefined) out.recordingUrl = httpsUrl(body.recordingUrl, "recordingUrl");
  if (body.description !== undefined) {
    const d = typeof body.description === "string" ? body.description.trim() : "";
    if (d.length > 2000) throw new SessionInputError("description must be 2000 characters or fewer.");
    out.description = d || null;
  }
  if (body.durationMinutes !== undefined) {
    const n = Number(body.durationMinutes);
    if (!Number.isInteger(n) || n < 15 || n > 480) throw new SessionInputError("durationMinutes must be 15 to 480.");
    out.durationMinutes = n;
  }
  if (body.location !== undefined) {
    if (!(LOCATIONS as readonly string[]).includes(body.location as string)) throw new SessionInputError(`location must be one of ${LOCATIONS.join(", ")}.`);
    out.location = body.location as string;
  }
  if (body.visibility !== undefined) {
    if (!(VISIBILITIES as readonly string[]).includes(body.visibility as string)) throw new SessionInputError(`visibility must be one of ${VISIBILITIES.join(", ")}.`);
    out.visibility = body.visibility as string;
  }
  if (body.type !== undefined) out.type = body.type === "WELCOME" ? "WELCOME" : "CLASS";
  return out;
}

/** "20261201T150000Z" */
function icsDate(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function icsText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** A calendar file for one session. Never carries the join link: it points to the session page. */
export function sessionIcs(s: Pick<LiveSession, "id" | "title" | "scheduledAt" | "durationMinutes" | "description" | "location" | "cancelledAt">, courseTitle: string, pageUrl: string, now: Date = new Date()): string {
  const place = s.location === "UMUAHIA_LAB" ? "BEMS lab, Umuahia" : s.location === "HYBRID" ? "BEMS lab, Umuahia, and online" : "Online";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//BEMS Institute//Live sessions//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${s.id}@bemsinstitute.com`,
    `DTSTAMP:${icsDate(now)}`,
    `DTSTART:${icsDate(s.scheduledAt)}`,
    `DTEND:${icsDate(endsAt(s))}`,
    `SUMMARY:${icsText(`${s.title} (${courseTitle})`)}`,
    `DESCRIPTION:${icsText([s.description ?? "", `Join or watch from ${pageUrl}`].filter(Boolean).join("\n\n"))}`,
    `LOCATION:${icsText(place)}`,
    `URL:${pageUrl}`,
    `STATUS:${s.cancelledAt ? "CANCELLED" : "CONFIRMED"}`,
    "END:VEVENT",
    "END:VCALENDAR"
  ];
  return lines.join("\r\n") + "\r\n";
}
