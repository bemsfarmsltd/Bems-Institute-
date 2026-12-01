"use client";

import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { useCartLines } from "@/lib/cart";

// PLACEHOLDER — ANTIGRAVITY builds the real cart page (see the brief in
// TASKS.md). This bare version only keeps the flow working meanwhile.
export default function CartPage() {
  const { lines, remove, dueToday } = useCartLines();
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <h1 className="font-display text-3xl font-black text-[#24292D]">Shopping cart</h1>
        <p className="mt-2 text-sm text-[#645F80]">{lines.length} {lines.length === 1 ? "course" : "courses"} in cart</p>
        <ul className="mt-6 space-y-3">
          {lines.map((l) => (
            <li key={l.course.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#E8E4F0] p-4">
              <span className="font-semibold">{l.course.title}</span>
              <button type="button" onClick={() => remove(l.item.courseId)} aria-label={`Remove ${l.course.title}`} className="text-sm text-red-700">
                Remove
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-6 font-bold">Pay today: ₦{dueToday.toLocaleString()}</p>
        <Link href="/checkout" className="inline-block mt-4 px-5 py-2.5 rounded-lg bg-[#303654] text-white text-sm font-bold">
          Proceed to checkout
        </Link>
      </main>
      <Footer />
    </div>
  );
}
