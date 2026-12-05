"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useLMS } from "@/context/LMSContext";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RequireRole } from "@/components/RequireRole";
import { apiFetch } from "@/lib/api-client";
import {
  formatLagosDateTimeFull,
  formatLiveLocation
} from "@/components/live/LiveSessionCard";
import type {
  AttendanceSuggestionsResponse,
  LiveSessionLocation,
  LiveSessionVisibility
} from "@/types/lms";
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  CalendarPlus,
  CheckCircle2,
  Pencil,
  UserCheck,
  UserX,
  X
} from "lucide-react";

interface LiveSessionRow {
  id: string;
  title: string;
  description?: string | null;
  scheduledAt: string;
  durationMinutes?: number;
  location?: LiveSessionLocation;
  visibility?: LiveSessionVisibility;
  meetingUrl?: string | null;
  recordingUrl: string | null;
  recordingFoundUrl?: string | null;
  meetProvider?: "GOOGLE_MEET" | "MANUAL";
  meetAccess?: "OPEN" | "ASK";
  meetError?: string | null;
  attendanceSyncedAt?: string | null;
  cancelledAt?: string | null;
  cancelReason?: string | null;
  courseId: string;
  type: "CLASS" | "WELCOME";
}

interface RosterEntry {
  userId: string;
  name: string;
  email: string;
  present: boolean | null;
}

function toDatetimeLocalValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function InstructorAttendanceContent() {
  const { adminCourses } = useLMS();

  const [courseId, setCourseId] = useState<string>("");
  const [sessions, setSessions] = useState<LiveSessionRow[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>("");
  const [roster, setRoster] = useState<RosterEntry[]>([]);
  const [marks, setMarks] = useState<Record<string, boolean>>({});

  // Create form state
  const [newTitle, setNewTitle] = useState("");
  const [newScheduledAt, setNewScheduledAt] = useState("");
  const [newDurationMinutes, setNewDurationMinutes] = useState("60");
  const [newLocation, setNewLocation] = useState<LiveSessionLocation>("ONLINE");
  const [newVisibility, setNewVisibility] = useState<LiveSessionVisibility>("PUBLIC");
  const [newDescription, setNewDescription] = useState("");
  const [newMeetingUrl, setNewMeetingUrl] = useState("");
  const [newType, setNewType] = useState<"CLASS" | "WELCOME">("CLASS");
  const [meetAvailable, setMeetAvailable] = useState(false);
  const [createMeet, setCreateMeet] = useState(true);
  const [newMeetAccess, setNewMeetAccess] = useState<"OPEN" | "ASK">("OPEN");

  // Meet sync & suggestions state
  const [suggestions, setSuggestions] = useState<AttendanceSuggestionsResponse | null>(null);
  const [suggestionMarks, setSuggestionMarks] = useState<Record<string, boolean>>({});
  const [syncingMeet, setSyncingMeet] = useState(false);
  const [acceptingSuggestions, setAcceptingSuggestions] = useState(false);
  const [retryingMeetId, setRetryingMeetId] = useState<string | null>(null);
  const [publishingRec, setPublishingRec] = useState(false);

  // Edit modal state
  const [editingSession, setEditingSession] = useState<LiveSessionRow | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editScheduledAt, setEditScheduledAt] = useState("");
  const [editDurationMinutes, setEditDurationMinutes] = useState("60");
  const [editLocation, setEditLocation] = useState<LiveSessionLocation>("ONLINE");
  const [editVisibility, setEditVisibility] = useState<LiveSessionVisibility>("PUBLIC");
  const [editDescription, setEditDescription] = useState("");
  const [editMeetingUrl, setEditMeetingUrl] = useState("");
  const [editRecordingUrl, setEditRecordingUrl] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Cancel modal state
  const [cancellingSession, setCancellingSession] = useState<LiveSessionRow | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [savingCancel, setSavingCancel] = useState(false);

  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!courseId && adminCourses.length > 0) {
      setCourseId(adminCourses[0].id);
    }
  }, [adminCourses, courseId]);

  const loadSessions = useCallback(async (cid: string) => {
    if (!cid) return;
    const res = await apiFetch(`/api/attendance/sessions?courseId=${encodeURIComponent(cid)}`);
    if (res.ok) {
      const data = await res.json();
      setSessions(Array.isArray(data.sessions) ? data.sessions : []);
      if (typeof data.meetAvailable === "boolean") {
        setMeetAvailable(data.meetAvailable);
      }
    }
  }, []);

  useEffect(() => {
    setSelectedSessionId("");
    setRoster([]);
    void loadSessions(courseId);
  }, [courseId, loadSessions]);

  const loadRoster = async (sessionId: string) => {
    if (!sessionId) return;
    const res = await apiFetch(`/api/attendance/sessions/${sessionId}/roster`);
    if (res.ok) {
      const data = await res.json();
      setRoster(data.roster || []);
      const initialMarks: Record<string, boolean> = {};
      (data.roster || []).forEach((r: RosterEntry) => {
        initialMarks[r.userId] = r.present ?? false;
      });
      setMarks(initialMarks);
    }
  };

  const loadSuggestions = useCallback(async (sessionId: string) => {
    const res = await apiFetch(
      `/api/classroom/sessions/${encodeURIComponent(sessionId)}/attendance-suggestions`
    );
    if (res.ok) {
      const data = (await res.json()) as AttendanceSuggestionsResponse;
      setSuggestions(data);
      const nextMarks: Record<string, boolean> = {};
      for (const row of data.rows) {
        if (row.suggestion === "present") nextMarks[row.student.id] = true;
        else if (row.suggestion === "absent") nextMarks[row.student.id] = false;
        else if (row.current !== null) nextMarks[row.student.id] = row.current;
      }
      setSuggestionMarks(nextMarks);
    } else {
      setSuggestions(null);
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (selectedSessionId) {
        void loadRoster(selectedSessionId);
        void loadSuggestions(selectedSessionId);
      } else {
        setSuggestions(null);
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, [selectedSessionId, loadSuggestions]);

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!courseId || !newTitle.trim() || !newScheduledAt) {
      setError("Fill in a title and date/time for the session.");
      return;
    }
    setCreating(true);
    try {
      const res = await apiFetch("/api/attendance/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId,
          title: newTitle.trim(),
          scheduledAt: new Date(newScheduledAt).toISOString(),
          durationMinutes: Number(newDurationMinutes) || 60,
          location: newLocation,
          visibility: newVisibility,
          description: newDescription.trim() || undefined,
          meetingUrl: newMeetingUrl.trim() || undefined,
          type: newType,
          ...(meetAvailable ? { createMeet, meetAccess: newMeetAccess } : {})
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "Could not create session.");
        return;
      }
      setNewTitle("");
      setNewScheduledAt("");
      setNewDurationMinutes("60");
      setNewLocation("ONLINE");
      setNewVisibility("PUBLIC");
      setNewDescription("");
      setNewMeetingUrl("");
      setNewType("CLASS");
      setNotice("Live session created.");
      await loadSessions(courseId);
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (s: LiveSessionRow) => {
    setError(null);
    setEditingSession(s);
    setEditTitle(s.title);
    setEditScheduledAt(toDatetimeLocalValue(s.scheduledAt));
    setEditDurationMinutes(String(s.durationMinutes ?? 60));
    setEditLocation(s.location ?? "ONLINE");
    setEditVisibility(s.visibility ?? "PUBLIC");
    setEditDescription(s.description ?? "");
    setEditMeetingUrl(s.meetingUrl ?? "");
    setEditRecordingUrl(s.recordingUrl ?? "");
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSession) return;
    setSavingEdit(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch(
        `/api/attendance/sessions/${encodeURIComponent(editingSession.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: editTitle.trim(),
            scheduledAt: editScheduledAt ? new Date(editScheduledAt).toISOString() : undefined,
            durationMinutes: Number(editDurationMinutes) || 60,
            location: editLocation,
            visibility: editVisibility,
            description: editDescription.trim(),
            meetingUrl: editMeetingUrl.trim(),
            recordingUrl: editRecordingUrl.trim()
          })
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "Could not update session.");
        return;
      }
      setEditingSession(null);
      setNotice("Live session updated.");
      await loadSessions(courseId);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancellingSession) return;
    setSavingCancel(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch(
        `/api/attendance/sessions/${encodeURIComponent(cancellingSession.id)}/cancel`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: cancelReason.trim() || undefined })
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "Could not cancel session.");
        return;
      }
      setCancellingSession(null);
      setCancelReason("");
      setNotice("Session cancelled and students notified.");
      await loadSessions(courseId);
    } finally {
      setSavingCancel(false);
    }
  };

  const handleSaveRoster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSessionId) return;
    setSaving(true);
    setError(null);
    const records = roster.map((r) => ({ userId: r.userId, present: !!marks[r.userId] }));
    const res = await apiFetch(`/api/attendance/sessions/${selectedSessionId}/mark`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ records })
    });
    setSaving(false);
    if (!res.ok) {
      setError((await res.json().catch(() => ({}))).error || "Could not save attendance.");
      return;
    }
    setNotice("Attendance saved. Students who missed two sessions in a row are automatically notified.");
    setTimeout(() => setNotice(null), 4000);
    await loadRoster(selectedSessionId);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FF]">
      <Navbar />

      <div className="bg-[#303654] text-white py-10 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="purple">LIVE SESSIONS</Badge>
              <Badge variant="gold">FACULTY PORTAL</Badge>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black">Live Sessions &amp; Attendance</h1>
            <p className="text-xs sm:text-sm text-[#C6BDD3]">
              Schedule optional live sessions, update links or recordings, and mark attendance.
            </p>
          </div>

          <Link href="/instructor">
            <Button
              variant="outline"
              size="sm"
              className="bg-white text-[#303654] hover:text-[#AE54C6] hover:bg-[#FAF8FF] hover:border-[#AE54C6] font-bold text-xs shadow-xs"
            >
              <ArrowLeft className="w-4 h-4 mr-1.5 text-[#AE54C6]" /> Back to Instructor Studio
            </Button>
          </Link>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex-1 w-full space-y-6">
        {notice && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-xs font-bold text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            {notice}
          </div>
        )}

        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3.5 text-xs font-bold text-rose-700 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            {error}
          </div>
        )}

        <div>
          <label htmlFor="att-course" className="block text-xs font-bold text-[#303654] uppercase tracking-wider mb-1.5">
            Course
          </label>
          <select
            id="att-course"
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="w-full sm:w-96 px-4 py-2.5 rounded-xl border border-[#F1E2F5] bg-white text-sm font-semibold text-[#303654] focus:outline-none focus:border-[#AE54C6]"
          >
            {adminCourses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: create form + sessions list */}
          <div className="lg:col-span-5 space-y-4">
            <form onSubmit={handleCreateSession} className="bg-white border border-[#F1E2F5] rounded-2xl p-5 space-y-3">
              <h2 className="font-extrabold text-[#303654] text-sm flex items-center gap-1.5">
                <CalendarPlus className="w-4 h-4 text-[#AE54C6]" /> New Live Session
              </h2>

              <div>
                <label htmlFor="new-title" className="block text-[11px] font-bold text-[#645F80] mb-1">
                  Title
                </label>
                <input
                  id="new-title"
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Week 4 — Live Q&A"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#F1E2F5] text-xs focus:outline-none focus:border-[#AE54C6]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-when" className="block text-[11px] font-bold text-[#645F80] mb-1">
                    Date &amp; time
                  </label>
                  <input
                    id="new-when"
                    type="datetime-local"
                    value={newScheduledAt}
                    onChange={(e) => setNewScheduledAt(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#F1E2F5] text-xs focus:outline-none focus:border-[#AE54C6]"
                  />
                </div>
                <div>
                  <label htmlFor="new-duration" className="block text-[11px] font-bold text-[#645F80] mb-1">
                    Length (minutes)
                  </label>
                  <input
                    id="new-duration"
                    type="number"
                    min="15"
                    max="480"
                    value={newDurationMinutes}
                    onChange={(e) => setNewDurationMinutes(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#F1E2F5] text-xs focus:outline-none focus:border-[#AE54C6]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-location" className="block text-[11px] font-bold text-[#645F80] mb-1">
                    Place
                  </label>
                  <select
                    id="new-location"
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value as LiveSessionLocation)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#F1E2F5] text-xs bg-white focus:outline-none focus:border-[#AE54C6]"
                  >
                    <option value="ONLINE">Online</option>
                    <option value="UMUAHIA_LAB">BEMS lab, Umuahia</option>
                    <option value="HYBRID">Both (Online &amp; Lab)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="new-visibility" className="block text-[11px] font-bold text-[#645F80] mb-1">
                    Who can see it
                  </label>
                  <select
                    id="new-visibility"
                    value={newVisibility}
                    onChange={(e) => setNewVisibility(e.target.value as LiveSessionVisibility)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#F1E2F5] text-xs bg-white focus:outline-none focus:border-[#AE54C6]"
                  >
                    <option value="PUBLIC">Public schedule</option>
                    <option value="STUDENTS">Course students only</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="new-meeting" className="block text-[11px] font-bold text-[#645F80] mb-1">
                  Meeting link (https://) — optional
                </label>
                <input
                  id="new-meeting"
                  type="url"
                  value={newMeetingUrl}
                  onChange={(e) => setNewMeetingUrl(e.target.value)}
                  placeholder="https://meet.google.com/..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#F1E2F5] text-xs focus:outline-none focus:border-[#AE54C6]"
                />
              </div>

              <div>
                <label htmlFor="new-desc" className="block text-[11px] font-bold text-[#645F80] mb-1">
                  Description — optional
                </label>
                <textarea
                  id="new-desc"
                  rows={2}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="What you'll cover in this session…"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#F1E2F5] text-xs focus:outline-none focus:border-[#AE54C6] resize-none"
                />
              </div>

              <div>
                <label htmlFor="new-type" className="block text-[11px] font-bold text-[#645F80] mb-1">
                  Session Type
                </label>
                <select
                  id="new-type"
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as "CLASS" | "WELCOME")}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#F1E2F5] text-xs bg-white focus:outline-none focus:border-[#AE54C6] cursor-pointer"
                >
                  <option value="CLASS">Regular Class</option>
                  <option value="WELCOME">Orientation session</option>
                </select>
                {newType === "WELCOME" && (
                  <p className="text-[10.5px] text-[#8580A3] mt-1">
                    Anyone marked absent gets an immediate WhatsApp check-in, unlike a regular class.
                  </p>
                )}
              </div>

              {meetAvailable && (
                <div className="rounded-xl border border-[#E8E4F0] bg-[#FAF8FF] p-3 space-y-2.5">
                  <label className="flex items-center gap-2 text-xs font-bold text-[#303654] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={createMeet}
                      onChange={(e) => setCreateMeet(e.target.checked)}
                    />
                    Create a Google Meet automatically
                  </label>
                  {createMeet && (
                    <div>
                      <label htmlFor="new-meet-access" className="block text-[11px] font-bold text-[#645F80] mb-1">
                        Google Meet access
                      </label>
                      <select
                        id="new-meet-access"
                        value={newMeetAccess}
                        onChange={(e) => setNewMeetAccess(e.target.value as "OPEN" | "ASK")}
                        className="w-full px-3 py-2 rounded-lg border border-[#F1E2F5] text-xs bg-white"
                      >
                        <option value="OPEN">Open to students with the link</option>
                        <option value="ASK">Ask to join (tutor admits)</option>
                      </select>
                    </div>
                  )}
                </div>
              )}

              <Button type="submit" size="sm" disabled={creating} className="w-full">
                {creating ? "Creating…" : "Create Session"}
              </Button>
            </form>

            <div className="space-y-2.5">
              <h3 className="font-extrabold text-[#303654] text-sm px-1">
                Sessions ({sessions.length})
              </h3>
              {sessions.length === 0 && (
                <p className="text-xs text-[#645F80] px-1">No sessions yet for this course.</p>
              )}
              {sessions.map((s) => {
                const isCancelled = Boolean(s.cancelledAt);
                return (
                  <div
                    key={s.id}
                    onClick={() => setSelectedSessionId(s.id)}
                    className={`p-4 rounded-xl border cursor-pointer transition-all space-y-2 ${
                      selectedSessionId === s.id
                        ? "bg-white border-[#AE54C6] shadow-md ring-2 ring-[#AE54C6]/20"
                        : "bg-white border-[#F1E2F5] hover:border-[#AE54C6]/40"
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-xs font-bold text-[#303654]">{s.title}</p>
                      {s.type === "WELCOME" && (
                        <span className="px-1.5 py-0.5 rounded-md bg-[#F6ECF9] text-[#A16EBD] text-[9.5px] font-bold uppercase">
                          Orientation
                        </span>
                      )}
                      {isCancelled && (
                        <span className="px-1.5 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-[9.5px] font-bold uppercase">
                          Cancelled
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-[#645F80]">
                      {formatLagosDateTimeFull(s.scheduledAt)} · {s.durationMinutes ?? 60} mins ·{" "}
                      {formatLiveLocation(s.location ?? "ONLINE")}
                    </p>

                    {isCancelled && s.cancelReason && (
                      <p className="text-[11px] text-rose-700 font-medium">
                        Reason: {s.cancelReason}
                      </p>
                    )}

                    {s.meetError && (
                      <div className="rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-2 flex items-center justify-between gap-2 text-[11px] text-rose-700">
                        <span className="truncate">Meet error: {s.meetError}</span>
                        <button
                          type="button"
                          disabled={retryingMeetId === s.id}
                          onClick={async (e) => {
                            e.stopPropagation();
                            setRetryingMeetId(s.id);
                            try {
                              await apiFetch(
                                `/api/classroom/sessions/${encodeURIComponent(s.id)}/meet`,
                                {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({})
                                }
                              );
                              await loadSessions(courseId);
                            } finally {
                              setRetryingMeetId(null);
                            }
                          }}
                          className="shrink-0 px-2 py-1 rounded bg-white border border-rose-300 font-bold hover:bg-rose-100 cursor-pointer"
                        >
                          {retryingMeetId === s.id ? "Retrying…" : "Retry"}
                        </button>
                      </div>
                    )}

                    <div
                      className="flex flex-wrap items-center gap-2 pt-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => openEditModal(s)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF8FF] border border-[#E5C8ED] text-[#303654] text-[11px] font-bold hover:bg-[#F7EDF9] cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" /> Edit
                      </button>

                      {!isCancelled && (
                        <button
                          type="button"
                          onClick={() => {
                            setError(null);
                            setCancelReason("");
                            setCancellingSession(s);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold hover:bg-rose-100 cursor-pointer"
                        >
                          <Ban className="w-3 h-3" /> Cancel
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: roster marking */}
          <div className="lg:col-span-7 space-y-6">
            {selectedSessionId && (
              <div className="bg-white border border-[#F1E2F5] rounded-3xl p-6 shadow-md space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-black text-[#303654]">
                      Google Meet Sync &amp; Suggestions
                    </h2>
                    <p className="text-[11px] text-[#645F80]">
                      {suggestions?.syncedAt
                        ? `Last synced ${formatLagosDateTimeFull(suggestions.syncedAt)}`
                        : "Pull Meet participants and recordings, then confirm attendance."}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={syncingMeet}
                      onClick={async () => {
                        setSyncingMeet(true);
                        setError(null);
                        try {
                          const res = await apiFetch(
                            `/api/classroom/sessions/${encodeURIComponent(selectedSessionId)}/sync`,
                            {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({})
                            }
                          );
                          if (!res.ok) {
                            const d = await res.json().catch(() => ({}));
                            setError(d?.error || "Could not sync Google Meet.");
                          } else {
                            await loadSessions(courseId);
                            await loadSuggestions(selectedSessionId);
                            setNotice("Google Meet synced.");
                          }
                        } finally {
                          setSyncingMeet(false);
                        }
                      }}
                      className="px-3.5 py-2 rounded-xl border border-[#D9D3E6] text-xs font-bold text-[#303654] hover:border-[#AE54C6] cursor-pointer disabled:opacity-50"
                    >
                      {syncingMeet ? "Syncing…" : "Sync now"}
                    </button>

                    {(() => {
                      const activeSess = sessions.find((x) => x.id === selectedSessionId);
                      if (!activeSess?.recordingFoundUrl || activeSess.recordingUrl) return null;
                      return (
                        <button
                          type="button"
                          disabled={publishingRec}
                          onClick={async () => {
                            setPublishingRec(true);
                            try {
                              const res = await apiFetch(
                                `/api/classroom/sessions/${encodeURIComponent(selectedSessionId)}/recording`,
                                {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ url: activeSess.recordingFoundUrl })
                                }
                              );
                              if (res.ok) {
                                setNotice("Recording published to classroom.");
                                await loadSessions(courseId);
                              }
                            } finally {
                              setPublishingRec(false);
                            }
                          }}
                          className="px-3.5 py-2 rounded-xl bg-[#AE54C6] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          {publishingRec ? "Publishing…" : "Publish recording"}
                        </button>
                      );
                    })()}
                  </div>
                </div>

                {suggestions && suggestions.rows.length > 0 && (
                  <div className="space-y-3">
                    <div className="overflow-x-auto border border-[#F1E2F5] rounded-2xl">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#FAF8FF] text-[#645F80] border-b border-[#F1E2F5]">
                          <tr>
                            <th className="px-3 py-2 font-bold">Student</th>
                            <th className="px-3 py-2 font-bold">Joined via site</th>
                            <th className="px-3 py-2 font-bold">Meet mins</th>
                            <th className="px-3 py-2 font-bold">Matched name</th>
                            <th className="px-3 py-2 font-bold">Suggestion</th>
                            <th className="px-3 py-2 font-bold text-right">Confirm</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F7EDF9]">
                          {suggestions.rows.map((row) => {
                            const val: boolean | undefined = suggestionMarks[row.student.id];
                            return (
                              <tr key={row.student.id}>
                                <td className="px-3 py-2 font-bold text-[#303654]">
                                  {row.student.name}
                                </td>
                                <td className="px-3 py-2">
                                  {row.joinedViaSite ? "Yes" : "No"}
                                </td>
                                <td className="px-3 py-2">
                                  {row.meetMinutes !== null ? `${row.meetMinutes}m` : "—"}
                                </td>
                                <td className="px-3 py-2 text-[#645F80]">
                                  {row.matchedName || "—"}
                                </td>
                                <td className="px-3 py-2 capitalize font-semibold">
                                  {row.suggestion}
                                </td>
                                <td className="px-3 py-2 text-right">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSuggestionMarks((prev) => ({
                                        ...prev,
                                        [row.student.id]: !val
                                      }))
                                    }
                                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                                      val === undefined
                                        ? "border-[#D9D3E6] bg-white text-[#645F80]"
                                        : val
                                          ? "border-emerald-400 bg-emerald-50 text-emerald-700"
                                          : "border-rose-300 bg-rose-50 text-rose-700"
                                    }`}
                                  >
                                    {val === undefined ? "Not set" : val ? "Present" : "Absent"}
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={acceptingSuggestions}
                        onClick={async () => {
                          setAcceptingSuggestions(true);
                          try {
                            const res = await apiFetch(
                              `/api/classroom/sessions/${encodeURIComponent(selectedSessionId)}/attendance/accept`,
                              {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ marks: suggestionMarks })
                              }
                            );
                            if (res.ok) {
                              setNotice("Attendance suggestions accepted and saved.");
                              await loadRoster(selectedSessionId);
                              await loadSuggestions(selectedSessionId);
                            }
                          } finally {
                            setAcceptingSuggestions(false);
                          }
                        }}
                        className="px-4 py-2 rounded-xl bg-[#303654] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        {acceptingSuggestions ? "Saving…" : "Accept all"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
            {selectedSessionId ? (
              <form
                onSubmit={handleSaveRoster}
                className="bg-white border border-[#F1E2F5] rounded-3xl p-6 sm:p-8 shadow-md space-y-4"
              >
                <h2 className="text-lg font-black text-[#303654]">
                  Mark Attendance ({roster.length} enrolled)
                </h2>

                {roster.length === 0 && (
                  <p className="text-xs text-[#645F80]">No enrolled students for this course yet.</p>
                )}

                <div className="divide-y divide-[#F7EDF9]">
                  {roster.map((r) => (
                    <div key={r.userId} className="flex items-center justify-between py-3">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#303654] truncate">{r.name}</p>
                        {r.email && <p className="text-[11px] text-[#645F80] truncate">{r.email}</p>}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setMarks((m) => ({ ...m, [r.userId]: true }))}
                          className={`p-2 rounded-lg border flex items-center gap-1 text-[11px] font-bold ${
                            marks[r.userId]
                              ? "border-emerald-400 bg-emerald-50 text-emerald-700"
                              : "border-[#F1E2F5] text-[#8580A3]"
                          }`}
                        >
                          <UserCheck className="w-3.5 h-3.5" /> Present
                        </button>
                        <button
                          type="button"
                          onClick={() => setMarks((m) => ({ ...m, [r.userId]: false }))}
                          className={`p-2 rounded-lg border flex items-center gap-1 text-[11px] font-bold ${
                            !marks[r.userId]
                              ? "border-red-300 bg-red-50 text-red-600"
                              : "border-[#F1E2F5] text-[#8580A3]"
                          }`}
                        >
                          <UserX className="w-3.5 h-3.5" /> Absent
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <Button
                  type="submit"
                  size="lg"
                  disabled={saving || roster.length === 0}
                  className="w-full"
                >
                  {saving ? "Saving…" : "Save Attendance"}
                </Button>
              </form>
            ) : (
              <div className="bg-white border border-[#F1E2F5] rounded-3xl p-12 text-center text-[#645F80] text-xs">
                Select or create a session on the left to mark attendance.
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Edit Session Modal */}
      {editingSession && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-[#1D2026]">Edit Live Session</h3>
              <button
                type="button"
                aria-label="Close edit modal"
                onClick={() => setEditingSession(null)}
                className="p-1 rounded-lg text-[#645F80] hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label htmlFor="ed-title" className="block text-xs font-bold text-[#645F80] mb-1">
                Title
              </label>
              <input
                id="ed-title"
                type="text"
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="ed-when" className="block text-xs font-bold text-[#645F80] mb-1">
                  Date &amp; time
                </label>
                <input
                  id="ed-when"
                  type="datetime-local"
                  required
                  value={editScheduledAt}
                  onChange={(e) => setEditScheduledAt(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ed-duration" className="block text-xs font-bold text-[#645F80] mb-1">
                  Length (minutes)
                </label>
                <input
                  id="ed-duration"
                  type="number"
                  min="15"
                  max="480"
                  value={editDurationMinutes}
                  onChange={(e) => setEditDurationMinutes(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="ed-location" className="block text-xs font-bold text-[#645F80] mb-1">
                  Place
                </label>
                <select
                  id="ed-location"
                  value={editLocation}
                  onChange={(e) => setEditLocation(e.target.value as LiveSessionLocation)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white"
                >
                  <option value="ONLINE">Online</option>
                  <option value="UMUAHIA_LAB">BEMS lab, Umuahia</option>
                  <option value="HYBRID">Both (Online &amp; Lab)</option>
                </select>
              </div>
              <div>
                <label htmlFor="ed-visibility" className="block text-xs font-bold text-[#645F80] mb-1">
                  Visibility
                </label>
                <select
                  id="ed-visibility"
                  value={editVisibility}
                  onChange={(e) => setEditVisibility(e.target.value as LiveSessionVisibility)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white"
                >
                  <option value="PUBLIC">Public schedule</option>
                  <option value="STUDENTS">Course students only</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="ed-meeting" className="block text-xs font-bold text-[#645F80] mb-1">
                Meeting link (https://)
              </label>
              <input
                id="ed-meeting"
                type="url"
                value={editMeetingUrl}
                onChange={(e) => setEditMeetingUrl(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label htmlFor="ed-recording" className="block text-xs font-bold text-[#645F80] mb-1">
                Recording link (https://)
              </label>
              <input
                id="ed-recording"
                type="url"
                value={editRecordingUrl}
                onChange={(e) => setEditRecordingUrl(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label htmlFor="ed-desc" className="block text-xs font-bold text-[#645F80] mb-1">
                Description
              </label>
              <textarea
                id="ed-desc"
                rows={3}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm resize-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditingSession(null)}
              >
                Close
              </Button>
              <Button type="submit" variant="purple" size="sm" disabled={savingEdit}>
                {savingEdit ? "Saving…" : "Save Changes"}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Cancel Session Modal */}
      {cancellingSession && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmCancel}
            className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-[#1D2026]">Cancel Live Session?</h3>
              <button
                type="button"
                aria-label="Close cancel modal"
                onClick={() => setCancellingSession(null)}
                className="p-1 rounded-lg text-[#645F80] hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-[#645F80]">
              This will mark <strong className="text-[#303654]">{cancellingSession.title}</strong>{" "}
              as cancelled and notify enrolled students.
            </p>

            <div>
              <label htmlFor="cancel-reason" className="block text-xs font-bold text-[#645F80] mb-1">
                Reason (optional)
              </label>
              <input
                id="cancel-reason"
                type="text"
                maxLength={300}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g. Rescheduled to Friday"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCancellingSession(null)}
              >
                Keep session
              </Button>
              <button
                type="submit"
                disabled={savingCancel}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
              >
                {savingCancel ? "Cancelling…" : "Confirm Cancel"}
              </button>
            </div>
          </form>
        </div>
      )}

      <Footer />
    </div>
  );
}

export default function InstructorAttendancePage() {
  return (
    <RequireRole allow={["INSTRUCTOR", "ADMIN"]}>
      <InstructorAttendanceContent />
    </RequireRole>
  );
}
