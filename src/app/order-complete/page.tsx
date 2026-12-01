"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { readCompletedOrder, type CompletedOrder } from "@/lib/cart";

// PLACEHOLDER — ANTIGRAVITY builds the real order-complete page (see the
// brief in TASKS.md). This bare version only keeps the flow working.
let cached: { order: CompletedOrder | null } | null = null;
const getOrder = () => (cached ??= { order: readCompletedOrder() });
const noop = () => () => {};

export default function OrderCompletePage() {
  const { order } = useSyncExternalStore(noop, getOrder, () => ({ order: null }));
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Navbar />
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-black text-[#24292D]">Order complete</h1>
        <p className="mt-3 text-[#4A4568]">You&apos;ll receive a confirmation email soon.</p>
        {order && <p className="mt-2 text-sm text-[#645F80]">Reference: {order.reference}</p>}
        <Link href="/dashboard" className="inline-block mt-6 px-5 py-2.5 rounded-lg bg-[#303654] text-white text-sm font-bold">
          Go to your dashboard
        </Link>
      </main>
      <Footer />
    </div>
  );
}
