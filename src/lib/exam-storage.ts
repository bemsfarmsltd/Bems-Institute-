"use client";

import type { ExamStartResponse } from "@/types/lms";

const TOKEN_PREFIX = "bems_exam_device_";
const PAPER_PREFIX = "bems_exam_paper_";

export function getExamDeviceToken(examId: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(`${TOKEN_PREFIX}${examId}`);
  } catch {
    return null;
  }
}

export function setExamDeviceToken(examId: string, token: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(`${TOKEN_PREFIX}${examId}`, token);
  } catch {
    // ignore storage failures
  }
}

export function clearExamStorage(examId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(`${TOKEN_PREFIX}${examId}`);
    window.sessionStorage.removeItem(`${PAPER_PREFIX}${examId}`);
  } catch {
    // ignore
  }
}

export function saveExamPaperCache(examId: string, paper: ExamStartResponse): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(`${PAPER_PREFIX}${examId}`, JSON.stringify(paper));
  } catch {
    // ignore
  }
}

export function readExamPaperCache(examId: string): ExamStartResponse | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(`${PAPER_PREFIX}${examId}`);
    return raw ? (JSON.parse(raw) as ExamStartResponse) : null;
  } catch {
    return null;
  }
}

export function describeExamEvent(
  type: string,
  detail: Record<string, unknown> | null
): string {
  const key = typeof detail?.key === "string" ? ` (${detail.key})` : "";
  switch (type) {
    case "FULLSCREEN_EXIT":
      return "Left full screen";
    case "TAB_HIDDEN":
      return "Switched to another tab or minimised the browser";
    case "WINDOW_BLUR":
      return "Moved focus outside the exam window";
    case "COPY":
      return "Attempted to copy text";
    case "CUT":
      return "Attempted to cut text";
    case "PASTE":
      return "Attempted to paste text";
    case "CONTEXT_MENU":
      return "Opened right-click menu";
    case "SHORTCUT":
      return `Pressed restricted shortcut${key}`;
    case "PRINT":
      return "Triggered print dialog";
    case "FULLSCREEN_UNSUPPORTED":
      return "Device does not support full-screen mode";
    case "RESIZE":
      return "Resized browser window";
    case "MULTI_SCREEN":
      return "Multiple displays detected";
    case "DEVICE_CHANGE":
      return "Resumed exam from another device or tab";
    case "IP_CHANGE":
      return "IP address changed during exam";
    case "OFFLINE_GAP":
      return "Connection gap (no heartbeat for over 60 s)";
    case "AUTO_SUBMIT":
      return "Exam submitted automatically after reaching warning limit";
    default:
      return type;
  }
}
