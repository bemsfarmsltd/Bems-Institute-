"use client";

import React, { useSyncExternalStore } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { readCompletedOrder, type CompletedOrder } from "@/lib/cart";

let cached: { order: CompletedOrder | null } | null = null;
const getOrder = () => (cached ??= { order: readCompletedOrder() });
const noop = () => () => {};

export default function OrderCompletePage() {
  const { order } = useSyncExternalStore(noop, getOrder, () => ({ order: null }));

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#24292D]">
      <Navbar />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-12 md:py-16">
        <div className="text-center">
          <div className="w-16 h-16 rounded-full bg-emerald-600 text-white flex items-center justify-center mx-auto mb-5 shadow-md">
            <Check className="w-8 h-8 stroke-[3]" aria-hidden="true" />
          </div>

          <h1 className="font-display text-3xl sm:text-4xl font-black text-[#303654] tracking-tight">
            Order complete
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-[#4A4568]">
            You&apos;ll receive a confirmation email soon.
          </p>
        </div>

        {order ? (
          <div className="mt-8 space-y-6">
            {/* Courses & Totals */}
            <div className="rounded-2xl border border-[#E8E4F0] bg-[#FAF8FF] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E8E4F0]">
                <h2 className="font-display text-base font-bold text-[#303654]">
                  Order summary
                </h2>
                <span className="text-xs font-mono text-[#645F80]">
                  Ref: {order.reference}
                </span>
              </div>

              <ul className="divide-y divide-[#E8E4F0]">
                {order.courses.map((item) => (
                  <li
                    key={item.courseId}
                    className="py-3.5 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-[#303654]">
                        {item.title}
                      </p>
                      <p className="text-xs text-[#645F80] mt-0.5">
                        {item.plan === "installment"
                          ? `3-part plan (₦${item.total.toLocaleString("en-NG")} total)`
                          : "Pay in full"}
                      </p>
                    </div>
                    <span className="font-display font-bold text-sm text-[#303654] shrink-0">
                      ₦{item.paidToday.toLocaleString("en-NG")}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="pt-4 border-t border-[#E8E4F0] flex items-center justify-between">
                <span className="text-sm font-bold text-[#303654]">
                  Total paid today
                </span>
                <span className="font-display text-xl font-black text-[#303654]">
                  ₦{order.paidToday.toLocaleString("en-NG")}
                </span>
              </div>
            </div>

            {/* What happens next */}
            <div className="rounded-2xl border border-[#E8E4F0] bg-white p-5 sm:p-6">
              <h2 className="font-display text-base font-bold text-[#303654] mb-2">
                What happens next
              </h2>
              {order.awaitingApproval ? (
                <p className="text-sm text-[#4A4568] leading-relaxed">
                  {order.method === "bank"
                    ? "Admissions will match your bank transfer first, then confirm your registration (usually within 24 hours). You'll get an email when your courses unlock."
                    : "Admissions will confirm your registration (usually within 24 hours); you'll get an email when your courses unlock."}
                </p>
              ) : (
                <p className="text-sm text-[#4A4568] leading-relaxed">
                  Your courses are unlocked and ready in your dashboard.
                </p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Link
                href="/dashboard"
                className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3 rounded-xl bg-[#303654] hover:bg-[#24292D] text-white text-sm font-bold transition-colors motion-reduce:transition-none"
              >
                Go to your dashboard
              </Link>
              <Link
                href="/courses"
                className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3 rounded-xl border border-[#303654] text-[#303654] hover:bg-[#FAF8FF] text-sm font-bold transition-colors motion-reduce:transition-none"
              >
                Browse more courses
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-8 text-center">
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-[#303654] hover:bg-[#24292D] text-white text-sm font-bold transition-colors motion-reduce:transition-none"
            >
              Go to your dashboard
            </Link>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
