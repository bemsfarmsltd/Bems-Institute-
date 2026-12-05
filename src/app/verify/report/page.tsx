"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Search, ShieldCheck } from "lucide-react";

export default function VerifyReportLookupPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      router.push(`/verify/report/${encodeURIComponent(query.trim())}`);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FF] text-[#24292D]">
      <Navbar />
      <main className="flex-1 max-w-2xl w-full mx-auto px-4 sm:px-6 py-12 md:py-16">
        <div className="rounded-2xl border border-[#E8E4F0] bg-white p-6 sm:p-8 text-center space-y-5 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-[#F6ECF9] text-[#AE54C6] flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-black text-[#303654]">
            Verify a BEMS Report Card
          </h1>
          <p className="text-sm text-[#645F80]">
            Enter the report card number (e.g. BEMS-RC-2026-000123-K7QX) to confirm
            its authenticity.
          </p>

          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter report card number..."
              aria-label="Report card number"
              className="flex-1 rounded-xl border border-[#D9D3E6] px-4 py-3 text-sm focus:outline-none focus:border-[#AE54C6]"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-xl bg-[#303654] text-white text-sm font-bold cursor-pointer"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              Verify
            </button>
          </form>
        </div>
      </main>
      <Footer />
    </div>
  );
}
