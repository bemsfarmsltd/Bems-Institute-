"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { cart } from "@/lib/cart";
import { persistAttribution, readAttributionParam } from "@/lib/attribution";

// The old checkout address. Printed QR flyers, the pricing table and course
// pages still link to /subscriptions?course=<id>[&plan=installment]
// [&utm_source=...]: keep the flyer's source for attribution, put the
// course in the cart on that plan, and go to checkout. Without a course,
// go to the catalogue.
function Redirect() {
  const router = useRouter();
  const params = useSearchParams();

  useEffect(() => {
    const source = readAttributionParam(params);
    if (source) persistAttribution(source);
    const course = params.get("course");
    if (course) {
      cart.add(course, params.get("plan") === "installment" ? "installment" : "full");
      router.replace("/checkout");
    } else {
      router.replace("/courses");
    }
  }, [params, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-white text-sm text-[#645F80]" role="status">
      Taking you to checkout…
    </div>
  );
}

export default function SubscriptionsRedirectPage() {
  return (
    <Suspense fallback={null}>
      <Redirect />
    </Suspense>
  );
}
