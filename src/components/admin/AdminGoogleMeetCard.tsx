"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { formatLagosDateTime } from "@/lib/lagos-time";
import type { GoogleMeetIntegrationStatus } from "@/types/lms";
import { CheckCircle2, RefreshCw, Video, XCircle } from "lucide-react";

export function AdminGoogleMeetCard() {
  const [status, setStatus] = useState<GoogleMeetIntegrationStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const res = await apiFetch("/api/admin/integrations/google");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not load Google Meet status.");
        return;
      }
      setStatus(data as GoogleMeetIntegrationStatus);
      setError(null);
    } catch {
      setError("Network error loading integration status.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadStatus();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadStatus]);

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await apiFetch("/api/admin/integrations/google/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({})
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setTestResult(data.error || "Test failed.");
        return;
      }
      setTestResult(
        data.meetingUrl
          ? `Test room created successfully (${data.meetingUrl}).`
          : "Google Meet connection verified."
      );
      await loadStatus();
    } catch {
      setTestResult("Network error testing Google Meet.");
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F6ECF9] text-[#AE54C6] flex items-center justify-center shrink-0">
            <Video className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display text-lg font-extrabold text-[#303654]">
              Google Meet Integration
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Automatic Meet rooms, attendance suggestions, and recording sync for live classes.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={testing || !status?.configured}
          onClick={handleTestConnection}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#303654] text-white text-xs font-bold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${testing ? "animate-spin" : ""}`} aria-hidden="true" />
          {testing ? "Testing…" : "Test connection"}
        </button>
      </div>

      {error && (
        <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">
          {error}
        </p>
      )}

      {testResult && (
        <p className="text-xs font-semibold text-[#303654] bg-[#FAF8FF] border border-[#E8E4F0] rounded-lg p-3">
          {testResult}
        </p>
      )}

      {loading ? (
        <div className="h-24 rounded-lg bg-slate-50 animate-pulse" />
      ) : status ? (
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="rounded-lg bg-slate-50 p-3.5">
            <dt className="text-slate-500 font-semibold">Status</dt>
            <dd className="mt-1 font-bold flex items-center gap-1.5">
              {status.configured ? (
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  Configured
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-slate-600">
                  <XCircle className="w-4 h-4" aria-hidden="true" />
                  Not configured (using manual links)
                </span>
              )}
            </dd>
          </div>

          <div className="rounded-lg bg-slate-50 p-3.5">
            <dt className="text-slate-500 font-semibold">Organizer account</dt>
            <dd className="mt-1 font-bold text-[#303654]">
              {status.organizer || "—"}
            </dd>
          </div>

          <div className="rounded-lg bg-slate-50 p-3.5">
            <dt className="text-slate-500 font-semibold">Last sync</dt>
            <dd className="mt-1 font-bold text-[#303654]">
              {status.lastSyncAt ? formatLagosDateTime(status.lastSyncAt) : "Never"}
            </dd>
          </div>

          <div className="rounded-lg bg-slate-50 p-3.5">
            <dt className="text-slate-500 font-semibold">Last error</dt>
            <dd className="mt-1 font-bold text-rose-700">
              {status.lastError || "None"}
            </dd>
          </div>
        </dl>
      ) : null}

      <div className="rounded-xl border border-slate-200 bg-[#FAF8FF] p-4 space-y-2 text-xs text-slate-700">
        <p className="font-bold text-[#303654]">Setup checklist (Google Workspace):</p>
        <ol className="list-decimal list-inside space-y-1">
          <li>Use Google Workspace Business Standard or higher and create an organizer account (e.g. classes@).</li>
          <li>Enable the Google Meet REST API in Google Cloud and create a service account JSON key.</li>
          <li>Grant domain-wide delegation for scope <code>https://www.googleapis.com/auth/meetings.space.created</code>.</li>
          <li>Allow external guests to join meetings in Workspace Meet settings.</li>
          <li>Set <code>GOOGLE_SERVICE_ACCOUNT_JSON</code> and <code>GOOGLE_MEET_ORGANIZER</code> in Render environment variables.</li>
        </ol>
      </div>
    </div>
  );
}
