"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { useLMS } from "@/context/LMSContext";
import { apiFetch } from "@/lib/api-client";
import {
  LiveSessionCard,
  formatLagosDateTimeFull
} from "@/components/live/LiveSessionCard";
import type { LiveSessionItem } from "@/types/lms";
import { ArrowLeft, Video } from "lucide-react";

export default function LiveSessionDetailPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user } = useLMS();
  const [session, setSession] = useState<LiveSessionItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setNotFound(false);
      try {
        const res = await apiFetch(`/api/live-sessions/${encodeURIComponent(id)}`);
        if (cancelled) return;
        if (!res.ok) {
          setNotFound(true);
          setSession(null);
          return;
        }
        const data = await res.json().catch(() => ({}));
        if (!data?.session) {
          setNotFound(true);
        } else {
          setSession(data.session as LiveSessionItem);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FF]">
      <Navbar />

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <Link
          href="/live"
          className="m-press inline-flex items-center gap-1.5 text-xs font-bold text-[#645F80] hover:text-[#303654]"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Live sessions
        </Link>

        {loading ? (
          <div className="bg-white rounded-2xl border border-[#F1E2F5] p-8 text-center text-sm text-[#645F80]">
            Loading session…
          </div>
        ) : notFound || !session ? (
          <div className="bg-white rounded-2xl border border-[#F1E2F5] p-10 text-center space-y-4">
            <Video className="w-10 h-10 text-[#E5C8ED] mx-auto" />
            <h1 className="text-xl font-black text-[#303654]">Live session not found</h1>
            <p className="text-sm text-[#645F80]">
              This session may have been removed, or it is only visible to enrolled students of
              that course.
            </p>
            <Link
              href="/live"
              className="m-press inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-[#AE54C6] text-white text-xs font-bold"
            >
              View Live sessions
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-xs font-bold text-[#645F80] px-1">
              {formatLagosDateTimeFull(session.scheduledAt)}
            </div>
            <LiveSessionCard
              session={session}
              signedIn={Boolean(user)}
              showDescription
            />
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
