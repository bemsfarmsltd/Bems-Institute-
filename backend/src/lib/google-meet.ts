// Google Meet for live classes (EMS Phase 2). The server acts for one BEMS
// Workspace account (GOOGLE_MEET_ORGANIZER) through a service account with
// domain-wide delegation (GOOGLE_SERVICE_ACCOUNT_JSON, set only in Render).
// Plain fetch and node:crypto, no Google SDK.
//
// One scope only: meetings.space.created lets the app create Meet rooms and
// read the attendance lists and recordings of the rooms it created. No
// Calendar or Drive access.
//
// Without both env vars, isMeetConfigured() is false and classes use pasted
// links as before (CI and local development). Nothing here ever returns,
// logs or stores the key: errors carry Google's status and short message only.

import { createSign } from "crypto";

const SCOPE = "https://www.googleapis.com/auth/meetings.space.created";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const MEET_API = "https://meet.googleapis.com/v2";

export type MeetAccess = "OPEN" | "ASK";

export class MeetError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
  }
}

interface ServiceAccount {
  client_email: string;
  private_key: string;
}

function serviceAccount(): ServiceAccount | null {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ServiceAccount>;
    if (typeof parsed.client_email !== "string" || typeof parsed.private_key !== "string") return null;
    return { client_email: parsed.client_email, private_key: parsed.private_key.replace(/\\n/g, "\n") };
  } catch {
    return null;
  }
}

export function meetOrganizer(): string | null {
  const v = process.env.GOOGLE_MEET_ORGANIZER?.trim();
  return v ? v : null;
}

/** True when both Google settings are present and the key file parses. */
export function isMeetConfigured(): boolean {
  return Boolean(serviceAccount() && meetOrganizer());
}

const b64url = (v: string | Buffer) => Buffer.from(v).toString("base64url");

let cachedToken: { value: string; expiresAt: number; key: string } | null = null;

/** Clears the cached access token (tests, or after a settings change). */
export function resetMeetToken(): void {
  cachedToken = null;
}

/** A short message from a Google error reply. Never includes request data. */
async function googleError(res: Response, what: string): Promise<MeetError> {
  let detail = "";
  try {
    const body = (await res.json()) as { error?: { message?: string } | string; error_description?: string };
    detail = typeof body.error === "string" ? body.error_description || body.error : body.error?.message || "";
  } catch {
    // not JSON
  }
  detail = detail.replace(/\s+/g, " ").slice(0, 200);
  return new MeetError(`Google refused to ${what} (${res.status}${detail ? `: ${detail}` : ""}).`, res.status);
}

async function accessToken(): Promise<string> {
  const sa = serviceAccount();
  const organizer = meetOrganizer();
  if (!sa || !organizer) throw new MeetError("Google Meet is not set up.");
  const key = `${sa.client_email}|${organizer}`;
  if (cachedToken && cachedToken.key === key && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;

  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(JSON.stringify({ iss: sa.client_email, sub: organizer, scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 3600 }));
  let signature: string;
  try {
    signature = createSign("RSA-SHA256").update(`${header}.${claims}`).sign(sa.private_key, "base64url");
  } catch {
    throw new MeetError("The Google service account key could not be read.");
  }
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${header}.${claims}.${signature}` }).toString(),
    signal: AbortSignal.timeout(15_000)
  });
  if (!res.ok) throw await googleError(res, "sign in the organizer account");
  const body = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!body.access_token) throw new MeetError("Google did not return an access token.");
  cachedToken = { value: body.access_token, expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000, key };
  return body.access_token;
}

async function meetCall<T>(path: string, what: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = await accessToken();
  const res = await fetch(`${MEET_API}/${path}`, {
    method: init.method ?? "GET",
    headers: { Authorization: `Bearer ${token}`, ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}) },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(15_000)
  });
  if (!res.ok) throw await googleError(res, what);
  const text = await res.text();
  return (text ? JSON.parse(text) : {}) as T;
}

export interface MeetSpace {
  space: string; // "spaces/abc"
  meetingUrl: string;
  meetingCode: string | null;
}

/**
 * A fresh Meet room. OPEN: anyone with the link joins. ASK: Google's
 * TRUSTED access, so people from outside BEMS (students' own Gmail) knock
 * and the tutor admits them.
 */
export async function createMeetSpace(access: MeetAccess): Promise<MeetSpace> {
  const body = await meetCall<{ name?: string; meetingUri?: string; meetingCode?: string }>("spaces", "create the Meet room", {
    method: "POST",
    body: { config: { accessType: access === "ASK" ? "TRUSTED" : "OPEN" } }
  });
  if (!body.name || !body.meetingUri) throw new MeetError("Google did not return a Meet link.");
  return { space: body.name, meetingUrl: body.meetingUri, meetingCode: body.meetingCode ?? null };
}

/** Ends the call in progress, if any (used when a class is cancelled). */
export async function endMeetConference(space: string): Promise<void> {
  try {
    await meetCall(`${space}:endActiveConference`, "end the Meet call", { method: "POST", body: {} });
  } catch (err) {
    // No call in progress is the usual case.
    if (err instanceof MeetError && (err.status === 400 || err.status === 404 || err.status === 412)) return;
    throw err;
  }
}

async function listAll<T>(path: string, key: string, what: string, extra = ""): Promise<T[]> {
  const out: T[] = [];
  let pageToken = "";
  for (let i = 0; i < 20; i++) {
    const q = new URLSearchParams({ pageSize: "100" });
    if (pageToken) q.set("pageToken", pageToken);
    const body = await meetCall<Record<string, unknown>>(`${path}?${q.toString()}${extra}`, what);
    out.push(...((body[key] as T[] | undefined) ?? []));
    pageToken = typeof body.nextPageToken === "string" ? body.nextPageToken : "";
    if (!pageToken) break;
  }
  return out;
}

export interface MeetAttendee {
  participant: string;
  displayName: string;
  googleUser: string | null;
  firstJoinAt: Date | null;
  lastLeaveAt: Date | null;
  minutes: number;
}

export interface MeetSyncResult {
  attendees: MeetAttendee[];
  recordingUrl: string | null;
  conferences: number;
}

interface ParticipantRow {
  name: string;
  earliestStartTime?: string;
  latestEndTime?: string;
  signedinUser?: { user?: string; displayName?: string };
  anonymousUser?: { displayName?: string };
  phoneUser?: { displayName?: string };
}

const toDate = (v?: string) => (v ? new Date(v) : null);

/** Who was in the room's calls (with minutes) and the latest finished recording. */
export async function fetchMeetAttendance(space: string): Promise<MeetSyncResult> {
  const filter = `&filter=${encodeURIComponent(`space.name="${space}"`)}`;
  const records = await listAll<{ name: string }>("conferenceRecords", "conferenceRecords", "read the Meet attendance list", filter);
  const attendees: MeetAttendee[] = [];
  let recordingUrl: string | null = null;
  for (const record of records) {
    const participants = await listAll<ParticipantRow>(`${record.name}/participants`, "participants", "read the Meet attendance list");
    for (const p of participants) {
      const sessions = await listAll<{ startTime?: string; endTime?: string }>(`${p.name}/participantSessions`, "participantSessions", "read the Meet attendance list");
      let ms = 0;
      for (const s of sessions) {
        const start = toDate(s.startTime);
        const end = toDate(s.endTime) ?? new Date();
        if (start) ms += Math.max(0, end.getTime() - start.getTime());
      }
      const who = p.signedinUser ?? p.anonymousUser ?? p.phoneUser ?? {};
      attendees.push({
        participant: p.name,
        displayName: (who.displayName ?? "").slice(0, 200),
        googleUser: p.signedinUser?.user ?? null,
        firstJoinAt: toDate(p.earliestStartTime),
        lastLeaveAt: toDate(p.latestEndTime),
        minutes: Math.round(ms / 60_000)
      });
    }
    const recordings = await listAll<{ state?: string; driveDestination?: { exportUri?: string } }>(`${record.name}/recordings`, "recordings", "read the Meet recordings");
    const done = recordings.filter((r) => r.state === "FILE_GENERATED" && r.driveDestination?.exportUri);
    if (done.length) recordingUrl = done[done.length - 1].driveDestination!.exportUri!;
  }
  return { attendees, recordingUrl, conferences: records.length };
}
