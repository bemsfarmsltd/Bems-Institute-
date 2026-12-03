"use client";

// Paystack's payment window (inline.js v1). Loaded only when someone pays:
// loaded on page load it throws "put your Paystack Inline javascript file
// inside of a form element", and most visitors never reach payment.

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

let loading: Promise<void> | null = null;

/** Resolves once window.PaystackPop exists; rejects if the script can't load. */
export function loadPaystack(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("No window"));
  if (window.PaystackPop) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const el = document.createElement("script");
    el.src = "https://js.paystack.co/v1/inline.js";
    el.async = true;
    el.onload = () => resolve();
    el.onerror = () => {
      loading = null;
      reject(new Error("Paystack script failed to load"));
    };
    document.body.appendChild(el);
  });
  return loading;
}
