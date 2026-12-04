"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";
import {
  clearExamStorage,
  getExamDeviceToken,
  readExamPaperCache,
  saveExamPaperCache,
  setExamDeviceToken
} from "@/lib/exam-storage";
import {
  ExamQuestionCard,
  isExamQuestionAnswered
} from "@/components/exam/ExamQuestionCard";
import type {
  ExamAnswerValue,
  ExamEventType,
  ExamStartResponse
} from "@/types/lms";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flag,
  Maximize2,
  ShieldAlert
} from "lucide-react";

type SaveStatus = "saved" | "saving" | "offline" | "idle";

interface QueuedEvent {
  type: ExamEventType;
  at: string;
  detail?: Record<string, unknown>;
}

function formatTimer(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatLagosShortTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-NG", {
    timeZone: "Africa/Lagos",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
}

function warningReasonText(type: ExamEventType): string {
  switch (type) {
    case "FULLSCREEN_EXIT":
      return "you left full screen";
    case "TAB_HIDDEN":
      return "you switched away from the exam tab";
    case "WINDOW_BLUR":
      return "you moved focus outside the exam window";
    case "COPY":
      return "copying is not allowed during the exam";
    case "PASTE":
      return "pasting is not allowed during the exam";
    default:
      return "an exam rule check was triggered";
  }
}

export function ExamPlayer({ examId }: { examId: string }) {
  const router = useRouter();
  // A reload drops full screen; ask the student to go back in (not a warning).
  const [needsFullscreen, setNeedsFullscreen] = useState(false);
  const [paper, setPaper] = useState<ExamStartResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, ExamAnswerValue>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [savedTimeText, setSavedTimeText] = useState<string>("");

  const [warnings, setWarnings] = useState(0);
  const [maxWarnings, setMaxWarnings] = useState<number | null>(null);
  const [warningModal, setWarningModal] = useState<{
    warnings: number;
    reason: string;
  } | null>(null);

  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);
  const [deviceReplaced, setDeviceReplaced] = useState(false);

  const [deadlineIso, setDeadlineIso] = useState<string | null>(null);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");

  const answersRef = useRef(answers);
  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);
  const dirtyAnswersRef = useRef<Record<string, ExamAnswerValue>>({});
  const saveTimerRef = useRef<number | null>(null);
  const eventQueueRef = useRef<QueuedEvent[]>([]);
  const tokenRef = useRef<string | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const endedRef = useRef(false);
  const unloadingRef = useRef(false);
  const announced5mRef = useRef(false);
  const announced1mRef = useRef(false);
  const autoSubmittedTimeRef = useRef(false);

  const syncClock = useCallback((serverTime: string, deadline: string) => {
    const serverMs = new Date(serverTime).getTime();
    if (!Number.isNaN(serverMs)) {
      setServerOffsetMs(serverMs - Date.now());
    }
    setDeadlineIso(deadline);
  }, []);

  // Load or resume the exam paper on mount
  useEffect(() => {
    let active = true;
    (async () => {
      const cached = readExamPaperCache(examId);
      const savedToken = getExamDeviceToken(examId);

      // Always call start/resume with stored X-Exam-Device so reload resumes cleanly
      // and updates serverTime/deadline, or falls back to cached paper if offline.
      try {
        if (!savedToken) {
          const info = await apiFetch(`/api/exams/${examId}`);
          const infoData = await info.json().catch(() => ({}));
          if (!info.ok || !infoData.inProgress) {
            router.replace(`/exams/${examId}`);
            return;
          }
        }
        const headers: Record<string, string> = {};
        if (savedToken) headers["X-Exam-Device"] = savedToken;

        const res = await apiFetch(`/api/exams/${examId}/start`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...headers },
          body: JSON.stringify({ agreedToRules: true })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (res.status === 409 && data.code === "SUBMITTED") {
            clearExamStorage(examId);
            endedRef.current = true;
            if (active) {
              setSubmittedMessage("Submitted. Your tutor will release results.");
              setLoading(false);
            }
            return;
          }
          if (res.status >= 500 && cached && active) {
            setPaper(cached);
            setAnswers(cached.answers ?? {});
            setWarnings(cached.warnings ?? 0);
            setMaxWarnings(cached.maxWarnings ?? null);
            tokenRef.current = cached.deviceToken;
            sessionIdRef.current = cached.sessionId;
            syncClock(cached.serverTime, cached.deadline);
            setSaveStatus("offline");
            setLoading(false);
            return;
          }
          if (res.status === 409 || res.status === 403 || res.status === 404) clearExamStorage(examId);
          if (active) {
            setLoadError(data.error || "Could not load your exam paper.");
            setLoading(false);
          }
          return;
        }

        const loaded = data as ExamStartResponse;
        setExamDeviceToken(examId, loaded.deviceToken);
        saveExamPaperCache(examId, loaded);
        if (!active) return;

        tokenRef.current = loaded.deviceToken;
        sessionIdRef.current = loaded.sessionId;
        setPaper(loaded);
        setAnswers(loaded.answers ?? {});
        setWarnings(loaded.warnings ?? 0);
        setMaxWarnings(loaded.maxWarnings ?? null);
        syncClock(loaded.serverTime, loaded.deadline);
        setLoading(false);
      } catch {
        if (cached && active) {
          setPaper(cached);
          setAnswers(cached.answers ?? {});
          setWarnings(cached.warnings ?? 0);
          setMaxWarnings(cached.maxWarnings ?? null);
          tokenRef.current = cached.deviceToken;
          sessionIdRef.current = cached.sessionId;
          syncClock(cached.serverTime, cached.deadline);
          setSaveStatus("offline");
          setLoading(false);
          return;
        }
        if (active) {
          setLoadError("Network error loading exam. Please check your connection.");
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [examId, router, syncClock]);

  const handleTerminalConflict = useCallback(
    (code?: string) => {
      if (code === "DEVICE_REPLACED") {
        endedRef.current = true;
        setDeviceReplaced(true);
      } else if (code === "SUBMITTED") {
        endedRef.current = true;
        clearExamStorage(examId);
        setSubmittedMessage("Submitted. Your tutor will release results.");
      }
    },
    [examId]
  );

  // Flush queued answers to server
  const flushAnswers = useCallback(async () => {
    const sid = sessionIdRef.current;
    const token = tokenRef.current;
    if (!sid || !token || endedRef.current) return;
    const pending = { ...dirtyAnswersRef.current };
    if (Object.keys(pending).length === 0) return;

    setSaveStatus("saving");
    try {
      const res = await apiFetch(`/api/exams/sessions/${sid}/answers`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "X-Exam-Device": token },
        body: JSON.stringify({ answers: pending })
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409) {
        handleTerminalConflict(data.code);
        return;
      }
      if (!res.ok) {
        setSaveStatus("offline");
        return;
      }
      for (const k of Object.keys(pending)) {
        if (dirtyAnswersRef.current[k] === pending[k]) {
          delete dirtyAnswersRef.current[k];
        }
      }
      if (data.serverTime && data.deadline) {
        syncClock(data.serverTime, data.deadline);
      }
      setSaveStatus("saved");
      setSavedTimeText(formatLagosShortTime(data.savedAt || new Date().toISOString()));
    } catch {
      setSaveStatus("offline");
    }
  }, [handleTerminalConflict, syncClock]);

  const handleAnswerChange = (questionId: string, nextVal: ExamAnswerValue) => {
    setAnswers((prev) => ({ ...prev, [questionId]: nextVal }));
    dirtyAnswersRef.current[questionId] = nextVal;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void flushAnswers();
    }, 1000);
  };

  // Flush queued integrity events (also acts as 20s heartbeat)
  const flushEvents = useCallback(
    async (triggerWarningType?: ExamEventType) => {
      const sid = sessionIdRef.current;
      const token = tokenRef.current;
      if (!sid || !token || endedRef.current) return;

      const batch = eventQueueRef.current.splice(0, 50);
      try {
        const res = await apiFetch(`/api/exams/sessions/${sid}/events`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Exam-Device": token },
          body: JSON.stringify({ events: batch })
        });
        const data = await res.json().catch(() => ({}));
        if (res.status === 409) {
          handleTerminalConflict(data.code);
          return;
        }
        if (!res.ok) {
          if (batch.length > 0) {
            eventQueueRef.current = [...batch, ...eventQueueRef.current].slice(0, 100);
          }
          return;
        }

        if (data.serverTime && data.deadline) {
          syncClock(data.serverTime, data.deadline);
        }
        if (typeof data.warnings === "number") {
          const prevWarnings = warnings;
          setWarnings(data.warnings);
          if (data.maxWarnings !== undefined) setMaxWarnings(data.maxWarnings);

          if (data.autoSubmitted) {
            endedRef.current = true;
            clearExamStorage(examId);
            setWarningModal(null);
            setSubmittedMessage(
              `Your exam was submitted automatically after ${data.maxWarnings ?? data.warnings} warnings.`
            );
            return;
          }

          if (triggerWarningType && data.warnings > prevWarnings) {
            setWarningModal({
              warnings: data.warnings,
              reason: warningReasonText(triggerWarningType)
            });
          }
        }
      } catch {
        if (batch.length > 0) {
          eventQueueRef.current = [...batch, ...eventQueueRef.current].slice(0, 100);
        }
      }
    },
    [examId, handleTerminalConflict, syncClock, warnings]
  );

  const recordEvent = useCallback(
    (type: ExamEventType, detail?: Record<string, unknown>, immediate = false) => {
      if (endedRef.current) return;
      eventQueueRef.current.push({
        type,
        at: new Date().toISOString(),
        ...(detail ? { detail } : {})
      });
      if (immediate) {
        void flushEvents(type);
      }
    },
    [flushEvents]
  );

  const submitExam = useCallback(
    async (auto = false) => {
      const sid = sessionIdRef.current;
      const token = tokenRef.current;
      if (!sid || !token || endedRef.current) return;
      setSubmitting(true);
      setConfirmSubmitOpen(false);
      try {
        const res = await apiFetch(`/api/exams/sessions/${sid}/submit`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Exam-Device": token },
          body: JSON.stringify({ answers: answersRef.current })
        });
        const data = await res.json().catch(() => ({}));
        if (res.status === 409) {
          handleTerminalConflict(data.code);
          return;
        }
        if (!res.ok) {
          setSubmitting(false);
          return;
        }
        endedRef.current = true;
        clearExamStorage(examId);
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }
        setSubmittedMessage(
          auto
            ? "Time is up. Your saved answers were submitted."
            : "Submitted. Your tutor will release results."
        );
      } catch {
        setSubmitting(false);
      }
    },
    [examId, handleTerminalConflict]
  );

  // Server-synced countdown timer
  useEffect(() => {
    if (!deadlineIso || endedRef.current) return;
    const deadlineMs = new Date(deadlineIso).getTime();
    if (Number.isNaN(deadlineMs)) return;

    const tick = () => {
      const left = Math.max(
        0,
        Math.floor((deadlineMs - (Date.now() + serverOffsetMs)) / 1000)
      );
      setSecondsLeft(left);

      if (left <= 300 && left > 60 && !announced5mRef.current) {
        announced5mRef.current = true;
        setLiveAnnouncement("5 minutes remaining in your exam.");
      }
      if (left <= 60 && left > 0 && !announced1mRef.current) {
        announced1mRef.current = true;
        setLiveAnnouncement("1 minute remaining in your exam.");
      }
      if (left === 0 && !autoSubmittedTimeRef.current && !endedRef.current) {
        autoSubmittedTimeRef.current = true;
        void submitExam(true);
      }
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [deadlineIso, serverOffsetMs, submitExam]);

  // 20-second heartbeat + retry unsaved answers when online
  useEffect(() => {
    if (!paper || endedRef.current) return;
    const id = window.setInterval(() => {
      void flushEvents();
      if (Object.keys(dirtyAnswersRef.current).length > 0) {
        void flushAnswers();
      }
    }, 20_000);
    const onOnline = () => {
      void flushAnswers();
      void flushEvents();
    };
    window.addEventListener("online", onOnline);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("online", onOnline);
    };
  }, [paper, flushAnswers, flushEvents]);

  // Initial environment checks (multi-screen, fullscreen support)
  useEffect(() => {
    if (!paper || endedRef.current) return;
    const screenExt = (window.screen as { isExtended?: boolean }).isExtended;
    if (screenExt === true) {
      recordEvent("MULTI_SCREEN");
    }
    if (
      paper.rules.requireFullscreen &&
      typeof document.documentElement.requestFullscreen !== "function"
    ) {
      recordEvent("FULLSCREEN_UNSUPPORTED");
    }
  }, [paper, recordEvent]);

  const fullscreenRequired =
    !!paper?.rules.requireFullscreen &&
    typeof document !== "undefined" &&
    typeof document.documentElement.requestFullscreen === "function";

  // Only on load (a reload drops full screen): later exits are warnings. The
  // prompt never traps the student: its button closes it even if the browser
  // refuses full screen.
  const sessionIdForPrompt = paper?.sessionId;
  useEffect(() => {
    if (!sessionIdForPrompt || endedRef.current || !fullscreenRequired) return;
    const t = window.setTimeout(() => setNeedsFullscreen(!document.fullscreenElement), 0);
    const onChange = () => {
      if (document.fullscreenElement) setNeedsFullscreen(false);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("fullscreenchange", onChange);
    };
  }, [sessionIdForPrompt, fullscreenRequired]);

  // Browser integrity listeners
  useEffect(() => {
    if (!paper || endedRef.current) return;

    const onFullscreenChange = () => {
      if (paper.rules.requireFullscreen && !document.fullscreenElement) {
        recordEvent("FULLSCREEN_EXIT", undefined, true);
      }
    };
    const onPageHide = () => {
      unloadingRef.current = true;
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden" && !unloadingRef.current) {
        recordEvent("TAB_HIDDEN", undefined, true);
      }
    };
    const onBlur = () => {
      recordEvent("WINDOW_BLUR", undefined, true);
    };
    const onCopy = (e: ClipboardEvent) => {
      if (paper.rules.blockCopyPaste) e.preventDefault();
      recordEvent("COPY", undefined, true);
    };
    const onCut = (e: ClipboardEvent) => {
      if (paper.rules.blockCopyPaste) e.preventDefault();
      recordEvent("CUT");
    };
    const onPaste = (e: ClipboardEvent) => {
      if (paper.rules.blockCopyPaste) e.preventDefault();
      recordEvent("PASTE", undefined, true);
    };
    const onContextMenu = (e: MouseEvent) => {
      if (paper.rules.blockCopyPaste) e.preventDefault();
      recordEvent("CONTEXT_MENU");
    };
    const onBeforePrint = () => {
      recordEvent("PRINT");
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (e.key === "F12" || (mod && ["c", "v", "x", "p", "s", "u"].includes(k))) {
        if (paper.rules.blockCopyPaste || ["p", "s", "u"].includes(k) || e.key === "F12") {
          e.preventDefault();
        }
        recordEvent("SHORTCUT", { key: e.key });
      }
    };

    document.addEventListener("fullscreenchange", onFullscreenChange);
    window.addEventListener("beforeunload", onPageHide);
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("blur", onBlur);
    document.addEventListener("copy", onCopy);
    document.addEventListener("cut", onCut);
    document.addEventListener("paste", onPaste);
    document.addEventListener("contextmenu", onContextMenu);
    window.addEventListener("beforeprint", onBeforePrint);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      window.removeEventListener("beforeunload", onPageHide);
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("cut", onCut);
      document.removeEventListener("paste", onPaste);
      document.removeEventListener("contextmenu", onContextMenu);
      window.removeEventListener("beforeprint", onBeforePrint);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [paper, recordEvent]);

  const requestFullscreenAgain = async () => {
    setWarningModal(null);
    setNeedsFullscreen(false);
    if (fullscreenRequired) {
      try {
        await document.documentElement.requestFullscreen();
      } catch {
        // ignore if blocked
      }
    }
  };

  const questions = useMemo(() => paper?.questions ?? [], [paper]);
  const currentQuestion = questions[currentIdx];

  const unansweredIndices = useMemo(
    () =>
      questions
        .map((q, i) => (!isExamQuestionAnswered(q, answers[q.id]) ? i + 1 : null))
        .filter((n): n is number => n !== null),
    [questions, answers]
  );

  const flaggedIndices = useMemo(
    () =>
      questions
        .map((q, i) => (flagged[q.id] ? i + 1 : null))
        .filter((n): n is number => n !== null),
    [questions, flagged]
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF8FF] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 rounded-full border-2 border-[#AE54C6] border-t-transparent animate-spin mx-auto" />
          <p className="text-sm font-semibold text-[#303654]">
            Preparing your exam paper...
          </p>
        </div>
      </div>
    );
  }

  if (deviceReplaced) {
    return (
      <div className="min-h-screen bg-[#FAF8FF] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-amber-200 bg-white p-8 text-center space-y-4 shadow-sm">
          <ShieldAlert className="w-12 h-12 text-amber-600 mx-auto" aria-hidden="true" />
          <h1 className="font-display text-2xl font-black text-[#303654]">
            Session moved
          </h1>
          <p className="text-sm text-[#4A4568]">
            This exam was opened on another device. Continue there.
          </p>
          <Link
            href="/exams"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#303654] text-white text-sm font-bold"
          >
            Back to exams
          </Link>
        </div>
      </div>
    );
  }

  if (submittedMessage) {
    return (
      <div className="min-h-screen bg-[#FAF8FF] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-[#E8E4F0] bg-white p-8 text-center space-y-4 shadow-sm">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" aria-hidden="true" />
          <h1 className="font-display text-2xl font-black text-[#303654]">
            Exam submitted
          </h1>
          <p className="text-sm text-[#4A4568]">{submittedMessage}</p>
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-[#303654] text-white text-sm font-bold"
          >
            Go to dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (loadError || !paper || !currentQuestion) {
    return (
      <div className="min-h-screen bg-[#FAF8FF] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-red-200 bg-white p-8 text-center space-y-4">
          <AlertTriangle className="w-10 h-10 text-red-600 mx-auto" aria-hidden="true" />
          <p className="text-sm font-semibold text-red-800">
            {loadError || "Unable to load exam."}
          </p>
          <Link
            href={`/exams/${examId}`}
            className="inline-flex px-5 py-2.5 rounded-xl bg-[#303654] text-white text-xs font-bold"
          >
            Back to exam intro
          </Link>
        </div>
      </div>
    );
  }

  const isLowTime = secondsLeft !== null && secondsLeft < 300;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FF] text-[#24292D] select-none">
      {/* Screen reader timer announcements */}
      <div className="sr-only" aria-live="polite">
        {liveAnnouncement}
      </div>

      {/* Exam Header */}
      <header className="sticky top-0 z-30 bg-[#303654] text-white border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-sm sm:text-base font-bold truncate">
              {paper.exam.title}
            </h1>
            <p className="text-[11px] text-white/75">
              {saveStatus === "saving"
                ? "Saving…"
                : saveStatus === "offline"
                  ? "Offline, will retry"
                  : savedTimeText
                    ? `Saved · ${savedTimeText}`
                    : "Ready"}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 text-xs font-bold">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
              Warnings: {warnings}
              {maxWarnings !== null ? ` / ${maxWarnings}` : ""}
            </span>

            {secondsLeft !== null && (
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-sm font-mono font-black ${
                  isLowTime ? "bg-red-600 text-white" : "bg-white/15 text-white"
                }`}
              >
                <Clock className="w-4 h-4" aria-hidden="true" />
                {formatTimer(secondsLeft)}
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 md:py-8 grid grid-cols-1 lg:grid-cols-[1fr_260px] gap-6 items-start">
        <div className="space-y-5">
          <ExamQuestionCard
            question={currentQuestion}
            index={currentIdx}
            total={questions.length}
            value={answers[currentQuestion.id]}
            onChange={(val) => handleAnswerChange(currentQuestion.id, val)}
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#D9D3E6] bg-white text-xs font-bold text-[#303654] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                Previous
              </button>
              <button
                type="button"
                disabled={currentIdx >= questions.length - 1}
                onClick={() =>
                  setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))
                }
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#303654] text-white text-xs font-bold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                Next
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                setFlagged((prev) => ({
                  ...prev,
                  [currentQuestion.id]: !prev[currentQuestion.id]
                }))
              }
              aria-pressed={!!flagged[currentQuestion.id]}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                flagged[currentQuestion.id]
                  ? "bg-amber-50 border-amber-400 text-amber-900"
                  : "bg-white border-[#D9D3E6] text-[#645F80] hover:text-[#303654]"
              }`}
            >
              <Flag className="w-3.5 h-3.5" aria-hidden="true" />
              {flagged[currentQuestion.id] ? "Flagged for review" : "Flag for review"}
            </button>
          </div>
        </div>

        {/* Question navigator */}
        <aside className="rounded-2xl border border-[#E8E4F0] bg-white p-5 space-y-4">
          <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#303654]">
            Questions
          </h2>

          <div className="grid grid-cols-5 gap-2">
            {questions.map((q, idx) => {
              const isCurrent = idx === currentIdx;
              const isAnswered = isExamQuestionAnswered(q, answers[q.id]);
              const isFlagged = !!flagged[q.id];
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  aria-label={`Question ${idx + 1}${isAnswered ? ", answered" : ""}${isFlagged ? ", flagged" : ""}`}
                  className={`relative h-9 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                    isCurrent
                      ? "bg-[#303654] border-[#303654] text-white"
                      : isAnswered
                        ? "bg-[#F6ECF9] border-[#AE54C6]/50 text-[#303654]"
                        : "bg-white border-[#E8E4F0] text-[#645F80] hover:border-[#AE54C6]"
                  }`}
                >
                  {idx + 1}
                  {isFlagged && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-500 border border-white"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setConfirmSubmitOpen(true)}
            className="w-full py-3 rounded-xl bg-[#AE54C6] hover:bg-[#933EB0] text-white text-sm font-bold cursor-pointer"
          >
            Submit exam
          </button>
        </aside>
      </main>

      {/* Warning modal */}
      {warningModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="exam-warning-title"
            className="max-w-md w-full rounded-2xl bg-white p-6 space-y-4 shadow-2xl border border-amber-200"
          >
            <div className="flex items-center gap-3 text-amber-700">
              <AlertTriangle className="w-6 h-6 shrink-0" aria-hidden="true" />
              <h2 id="exam-warning-title" className="font-display text-lg font-black text-[#303654]">
                Exam warning
              </h2>
            </div>
            <p className="text-sm text-[#4A4568]">
              Warning {warningModal.warnings}
              {maxWarnings !== null ? ` of ${maxWarnings}` : ""}: {warningModal.reason}.
              {fullscreenRequired ? " Return to full screen to continue." : " Stay on this page until you submit."}
            </p>
            <button
              type="button"
              onClick={requestFullscreenAgain}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#303654] text-white text-sm font-bold cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" aria-hidden="true" />
              {fullscreenRequired ? "Return to full screen" : "Continue writing"}
            </button>
          </div>
        </div>
      )}

      {/* Back to full screen after a reload (no warning) */}
      {needsFullscreen && !warningModal && !confirmSubmitOpen && (
        <div className="fixed inset-0 z-40 bg-[#303654]/90 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="exam-fullscreen-title"
            className="max-w-md w-full rounded-2xl bg-white p-6 space-y-4 shadow-2xl text-center"
          >
            <Maximize2 className="w-10 h-10 text-[#AE54C6] mx-auto" aria-hidden="true" />
            <h2 id="exam-fullscreen-title" className="font-display text-lg font-black text-[#303654]">
              This exam is written in full screen
            </h2>
            <p className="text-sm text-[#4A4568]">Your answers are saved. Go back to full screen to carry on.</p>
            <button
              type="button"
              onClick={requestFullscreenAgain}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#303654] text-white text-sm font-bold cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" aria-hidden="true" />
              Enter full screen
            </button>
          </div>
        </div>
      )}

      {/* Submit confirmation modal */}
      {confirmSubmitOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="exam-submit-title"
            className="max-w-md w-full rounded-2xl bg-white p-6 space-y-4 shadow-2xl border border-[#E8E4F0]"
          >
            <h2 id="exam-submit-title" className="font-display text-xl font-black text-[#303654]">
              Submit your exam?
            </h2>
            {unansweredIndices.length > 0 ? (
              <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3">
                Unanswered questions: {unansweredIndices.join(", ")}
              </p>
            ) : (
              <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                All {questions.length} questions answered.
              </p>
            )}
            {flaggedIndices.length > 0 && (
              <p className="text-xs text-[#645F80]">
                Flagged for review: {flaggedIndices.join(", ")}
              </p>
            )}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmSubmitOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#D9D3E6] text-xs font-bold text-[#303654] cursor-pointer"
              >
                Keep writing
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitExam(false)}
                className="px-5 py-2 rounded-xl bg-[#AE54C6] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {submitting ? "Submitting…" : "Confirm submit"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
