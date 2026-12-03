"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PageViewTracker } from "@/components/PageViewTracker";
import { useLMS } from "@/context/LMSContext";
import { apiFetch } from "@/lib/api-client";
import { getStoredAttribution } from "@/lib/attribution";
import { getCourseCover } from "@/lib/course-covers";
import { cart, saveCompletedOrder, useCartLines, type CartLine } from "@/lib/cart";
import { AlertTriangle, ChevronRight, CreditCard, Landmark, Lock, ShieldCheck } from "lucide-react";

// Checkout, in the style of the owner's reference (a two-column checkout:
// details and payment method on the left, the order summary on the right).
// One Paystack charge pays for every course in the cart
// (POST /api/payments/order/init, then /verify); a bank transfer records
// each course with the same transfer reference for staff to match. Card
// details are only ever typed into Paystack's own secure window, never here.

declare global {
  interface Window {
    PaystackPop?: {
      setup: (options: {
        key: string;
        email: string;
        amount: number;
        ref: string;
        currency: string;
        onClose: () => void;
        callback: (response: { reference: string }) => void;
      }) => { openIframe: () => void };
    };
  }
}

type DeliveryMode = "PHYSICAL_LAB" | "VIRTUAL_ZOOM";
type Method = "PAYSTACK" | "BANK";

const naira = (n: number) => `₦${n.toLocaleString()}`;

// Paystack's window script is loaded only when someone pays: loaded on
// every visit it throws "put your Paystack Inline javascript file inside of
// a form element" on page load, and most visitors never reach payment.
let paystackScript: Promise<void> | null = null;
function loadPaystack(): Promise<void> {
  if (window.PaystackPop) return Promise.resolve();
  paystackScript ??= new Promise<void>((resolve, reject) => {
    const el = document.createElement("script");
    el.src = "https://js.paystack.co/v1/inline.js";
    el.async = true;
    el.onload = () => resolve();
    el.onerror = () => {
      paystackScript = null;
      reject(new Error("Paystack script failed to load"));
    };
    document.body.appendChild(el);
  });
  return paystackScript;
}

function planText(line: CartLine) {
  return line.item.plan === "installment"
    ? `3 parts: ${naira(line.dueToday)} today, ${naira(line.total)} in all`
    : "Paid in full";
}

export default function CheckoutPage() {
  const router = useRouter();
  const { user, isHydrated, refreshEnrollments } = useLMS();
  const { lines, payable, dueToday, total } = useCartLines();

  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode | null>(null);
  const [method, setMethod] = useState<Method>("PAYSTACK");
  const [bankAccount, setBankAccount] = useState<{ bankName: string; accountName: string; accountNumber: string } | null>(null);
  const [bankReference, setBankReference] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The account to pay into, from Admin Settings. Not set = no bank option
  // (never show a placeholder account).
  useEffect(() => {
    let cancelled = false;
    apiFetch("/api/settings/bank-transfer")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled) setBankAccount(data?.bankTransfer ?? null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const source = () => getStoredAttribution() || undefined;

  const finish = (reference: string, how: "paystack" | "bank", awaitingApproval: boolean) => {
    saveCompletedOrder({
      reference,
      method: how,
      awaitingApproval,
      courses: payable.map((l) => ({
        courseId: l.course.id,
        slug: l.course.slug,
        title: l.course.title,
        plan: l.item.plan,
        paidToday: l.dueToday,
        total: l.total
      })),
      paidToday: dueToday,
      placedAt: new Date().toISOString()
    });
    payable.forEach((l) => cart.remove(l.item.courseId));
    router.push("/order-complete");
  };

  const verify = async (reference: string) => {
    try {
      const res = await apiFetch("/api/payments/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(`We couldn't confirm this payment with Paystack. If money left your account, contact admissions with reference ${reference}.`);
        setBusy(false);
        return;
      }
      await refreshEnrollments();
      finish(reference, "paystack", data.awaitingApproval ?? true);
    } catch {
      setError(`We couldn't reach our server to confirm this payment. If money left your account, contact admissions with reference ${reference}.`);
      setBusy(false);
    }
  };

  const payByBank = async () => {
    const ref = bankReference.trim();
    for (const line of payable) {
      const res = await apiFetch("/api/lms/enroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: line.course.id,
          paymentMethod: "bank",
          paymentPlan: line.item.plan,
          deliveryMode,
          bankReference: ref,
          source: source()
        })
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(`${line.course.title}: ${data.error || "We couldn't record your transfer. Please try again."}`);
        setBusy(false);
        await refreshEnrollments();
        return;
      }
    }
    await refreshEnrollments();
    finish(ref, "bank", true);
  };

  const payByPaystack = async () => {
    const script = loadPaystack().catch(() => undefined);
    const res = await apiFetch("/api/payments/order/init", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: payable.map((l) => ({ courseId: l.course.id, paymentPlan: l.item.plan })),
        deliveryMode,
        source: source()
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "We couldn't start your payment. Please try again.");
      setBusy(false);
      return;
    }
    await script;
    if (!window.PaystackPop) {
      setError("We couldn't open Paystack's payment window. Check your connection and try again.");
      setBusy(false);
      return;
    }
    const handler = window.PaystackPop.setup({
      key: data.publicKey,
      email: data.email,
      amount: data.amountKobo,
      ref: data.reference,
      currency: "NGN",
      onClose: () => setBusy(false),
      callback: (response) => {
        void verify(response.reference);
      }
    });
    handler.openIframe();
  };

  const placeOrder = async () => {
    setError(null);
    if (!deliveryMode) {
      setError("Please choose a physical class or a virtual class.");
      return;
    }
    if (method === "BANK" && !bankReference.trim()) {
      setError("Please enter the transfer reference or narration you used.");
      return;
    }
    if (!agreed) {
      setError("Please agree to the Terms of Admission and Privacy Policy.");
      return;
    }
    setBusy(true);
    try {
      if (method === "BANK") await payByBank();
      else await payByPaystack();
    } catch {
      setError("Something went wrong. Please try again.");
      setBusy(false);
    }
  };

  const signInHref = `/login?mode=signup&redirect=${encodeURIComponent("/checkout")}`;
  const empty = isHydrated && lines.length === 0;

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#24292D]">
      {/* Counted as the funnel's sign-up page, as /subscriptions was. */}
      <Suspense fallback={null}>
        <PageViewTracker page="subscriptions" />
      </Suspense>
      <Navbar />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 pb-16">
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2 mb-8">
          <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tight">Checkout</h1>
          <nav aria-label="Breadcrumb">
            <ol className="flex items-center gap-2 text-sm text-[#645F80]">
              <li><Link href="/courses" className="hover:text-[#AE54C6] hover:underline">Courses</Link></li>
              <li aria-hidden="true"><ChevronRight className="w-3.5 h-3.5" /></li>
              <li><Link href="/cart" className="hover:text-[#AE54C6] hover:underline">Cart</Link></li>
              <li aria-hidden="true"><ChevronRight className="w-3.5 h-3.5" /></li>
              <li aria-current="page" className="text-[#AE54C6] font-semibold">Checkout</li>
            </ol>
          </nav>
        </div>

        {!isHydrated ? (
          <p role="status" className="text-sm text-[#645F80]">Loading your cart…</p>
        ) : empty ? (
          <div className="max-w-lg rounded-2xl border border-[#E8E4F0] p-8 text-center mx-auto">
            <h2 className="font-display text-xl font-black text-[#303654]">Your cart is empty</h2>
            <p className="mt-2 text-sm text-[#645F80]">Add a course to your cart, then come back here to pay.</p>
            <Link href="/courses" className="inline-block mt-5 px-5 py-2.5 rounded-lg bg-[#303654] text-white text-sm font-bold">
              Browse courses
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px] gap-8 lg:gap-10 items-start">
            {/* Details and payment */}
            <section aria-labelledby="details-heading" className="rounded-2xl border border-[#E8E4F0] p-5 sm:p-7 space-y-7">
              <h2 id="details-heading" className="sr-only">Your details and payment</h2>

              {!user ? (
                <div className="rounded-xl bg-[#FAF8FF] border border-[#F1E2F5] p-5">
                  <p className="font-display font-bold text-[#303654]">Sign in to pay</p>
                  <p className="mt-1 text-sm text-[#645F80]">
                    Your courses, receipts and certificate are kept in your BEMS account. Your cart is saved
                    while you sign in or create one.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <Link href={signInHref} className="px-5 py-2.5 rounded-lg bg-[#303654] text-white text-sm font-bold">
                      Create an account
                    </Link>
                    <Link href={`/login?redirect=${encodeURIComponent("/checkout")}`} className="px-5 py-2.5 rounded-lg border border-[#303654] text-[#303654] text-sm font-bold">
                      Sign in
                    </Link>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[#645F80]">
                  Paying as <span className="font-semibold text-[#303654]">{user.name}</span> ({user.email})
                </p>
              )}

              <fieldset>
                <legend className="font-display text-lg font-bold text-[#24292D] mb-1">Optional live sessions</legend>
                <p className="text-sm text-[#645F80] mb-3">
                  Courses are self-paced. How would you join your tutor&apos;s optional live sessions?
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {([
                    { id: "PHYSICAL_LAB", title: "Physical class", note: "BEMS lab, Umuahia" },
                    { id: "VIRTUAL_ZOOM", title: "Virtual class", note: "Live online" }
                  ] as const).map((o) => (
                    <label
                      key={o.id}
                      className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer ${
                        deliveryMode === o.id ? "border-[#AE54C6] bg-[#FAF8FF]" : "border-[#E8E4F0] hover:border-[#AE54C6]/60"
                      }`}
                    >
                      <input
                        type="radio"
                        name="delivery"
                        checked={deliveryMode === o.id}
                        onChange={() => setDeliveryMode(o.id)}
                        className="mt-1 w-4 h-4 accent-[#AE54C6]"
                      />
                      <span>
                        <span className="block text-sm font-bold text-[#303654]">{o.title}</span>
                        <span className="block text-xs text-[#645F80]">{o.note}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend className="font-display text-lg font-bold text-[#24292D] mb-3">Payment method</legend>
                <div className="space-y-3">
                  <label className={`block rounded-xl border p-4 cursor-pointer ${method === "PAYSTACK" ? "border-[#AE54C6] bg-[#FAF8FF]" : "border-[#E8E4F0]"}`}>
                    <span className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-3">
                        <input type="radio" name="method" checked={method === "PAYSTACK"} onChange={() => setMethod("PAYSTACK")} className="w-4 h-4 accent-[#AE54C6]" />
                        <span className="text-sm font-bold text-[#303654]">Card, bank app or USSD</span>
                      </span>
                      <CreditCard aria-hidden="true" className="w-5 h-5 text-[#303654]" />
                    </span>
                    <span className="block mt-2 pl-7 text-xs text-[#645F80]">
                      You&apos;ll pay in Paystack&apos;s secure window. BEMS never sees your card details.
                    </span>
                  </label>

                  {bankAccount && (
                    <div className={`rounded-xl border p-4 ${method === "BANK" ? "border-[#AE54C6] bg-[#FAF8FF]" : "border-[#E8E4F0]"}`}>
                      <label className="flex items-center justify-between gap-3 cursor-pointer">
                        <span className="flex items-center gap-3">
                          <input type="radio" name="method" checked={method === "BANK"} onChange={() => setMethod("BANK")} className="w-4 h-4 accent-[#AE54C6]" />
                          <span className="text-sm font-bold text-[#303654]">Bank transfer</span>
                        </span>
                        <Landmark aria-hidden="true" className="w-5 h-5 text-[#303654]" />
                      </label>
                      {method === "BANK" && (
                        <div className="mt-4 pl-7 space-y-3">
                          <p className="text-sm text-[#303654]">
                            Transfer <strong>{naira(dueToday)}</strong> to:
                          </p>
                          <div className="rounded-lg bg-white border border-[#E8E4F0] p-3 text-sm text-[#303654]">
                            <strong className="block">{bankAccount.bankName}</strong>
                            <span className="block">Account name: {bankAccount.accountName}</span>
                            <span className="block">
                              Account number: <code className="font-mono font-bold">{bankAccount.accountNumber}</code>
                            </span>
                          </div>
                          <div>
                            <label htmlFor="bank-reference" className="block text-xs font-bold text-[#645F80] mb-1.5">
                              Transfer reference or narration you used
                            </label>
                            <input
                              id="bank-reference"
                              type="text"
                              value={bankReference}
                              onChange={(e) => setBankReference(e.target.value)}
                              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8E4F0] text-sm focus:outline-none focus:border-[#AE54C6]"
                            />
                          </div>
                          <p className="text-xs text-[#645F80]">Admissions matches your transfer with the bank, then confirms your courses.</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </fieldset>

              <label className="flex items-start gap-2.5 text-sm text-[#645F80] cursor-pointer">
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 w-4 h-4 accent-[#AE54C6]" />
                <span>
                  I agree to BEMS&apos;s{" "}
                  <Link href="/terms" target="_blank" className="text-[#AE54C6] font-semibold underline">Terms of Admission</Link>{" "}
                  and{" "}
                  <Link href="/privacy" target="_blank" className="text-[#AE54C6] font-semibold underline">Privacy Policy</Link>.
                </span>
              </label>
            </section>

            {/* Order details */}
            <aside aria-labelledby="order-heading" className="lg:sticky lg:top-24 space-y-4">
              <h2 id="order-heading" className="font-display text-xl font-bold text-[#24292D]">Order details</h2>

              <ul className="space-y-3">
                {lines.map((line) => {
                  const cover = getCourseCover(line.course.slug);
                  return (
                    <li key={line.course.id} className={`flex gap-3 rounded-xl border p-3 ${line.blocked ? "border-amber-200 bg-amber-50/50" : "border-[#E8E4F0] bg-[#FAF9FC]"}`}>
                      <span className="relative w-24 h-16 shrink-0 rounded-lg overflow-hidden bg-[#303654]">
                        <Image src={cover.src} alt="" fill sizes="96px" className="object-cover" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-bold text-[#24292D] leading-snug">{line.course.title}</span>
                        {line.blocked ? (
                          <span className="block text-xs text-amber-800 mt-0.5">{line.blocked} It won&apos;t be charged.</span>
                        ) : (
                          <>
                            <span className="block text-xs text-[#645F80] mt-0.5">{planText(line)}</span>
                            <span className="block text-sm font-black text-[#303654] mt-1">{naira(line.dueToday)}</span>
                          </>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <div className="rounded-xl border border-[#E8E4F0] bg-[#FAF9FC] p-4 sm:p-5">
                <dl className="space-y-2.5 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#645F80]">Courses</dt>
                    <dd className="font-semibold text-[#303654]">{payable.length}</dd>
                  </div>
                  {total !== dueToday && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-[#645F80]">Total for these courses</dt>
                      <dd className="font-semibold text-[#303654]">{naira(total)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-3 pt-3 border-t border-[#E8E4F0]">
                    <dt className="font-display text-base font-black text-[#24292D]">Pay today</dt>
                    <dd className="font-display text-xl font-black text-[#24292D]">{naira(dueToday)}</dd>
                  </div>
                </dl>
                {total !== dueToday && (
                  <p className="mt-2 text-xs text-[#645F80]">
                    The rest of any 3-part course is paid 30 and 60 days from now, from your dashboard.
                  </p>
                )}
              </div>

              {error && (
                <p role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 flex items-start gap-2">
                  <AlertTriangle aria-hidden="true" className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </p>
              )}

              {user ? (
                <button
                  type="button"
                  onClick={placeOrder}
                  disabled={busy || payable.length === 0}
                  className="w-full flex items-center justify-center gap-2 py-3.5 rounded-lg bg-[#303654] hover:bg-[#24292D] text-white text-sm font-bold disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Lock aria-hidden="true" className="w-4 h-4" />
                  {busy
                    ? "Processing…"
                    : method === "BANK"
                      ? `I've sent ${naira(dueToday)}: place order`
                      : `Pay ${naira(dueToday)}`}
                </button>
              ) : (
                <Link href={signInHref} className="w-full flex items-center justify-center py-3.5 rounded-lg bg-[#303654] text-white text-sm font-bold">
                  Sign in to pay {naira(dueToday)}
                </Link>
              )}
              <p className="flex items-center justify-center gap-1.5 text-xs text-[#645F80]">
                <ShieldCheck aria-hidden="true" className="w-4 h-4 text-emerald-600" /> Secure payment by Paystack
              </p>
            </aside>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
