"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useLMS } from "@/context/LMSContext";
import type { LMSCourse } from "@/types/lms";

// The course cart: which courses a visitor wants to pay for, and on which
// plan. Kept in this browser (localStorage), so it survives signing in and
// works before an account exists; checkout sends it to
// POST /api/payments/order/init, which charges every course in one go.

export type CartPlan = "full" | "installment";
export interface CartItem {
  courseId: string;
  plan: CartPlan;
}

const KEY = "bems_cart_v1";
export const CART_LIMIT = 10;

const listeners = new Set<() => void>();
let cache: { raw: string | null; items: CartItem[] } = { raw: null, items: [] };
const EMPTY: CartItem[] = [];

function read(): CartItem[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return cache.items;
  }
  if (raw === cache.raw) return cache.items;
  let items: CartItem[] = [];
  try {
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) {
      const seen = new Set<string>();
      items = parsed
        .filter((i) => i && typeof i.courseId === "string" && !seen.has(i.courseId) && seen.add(i.courseId))
        .map((i): CartItem => ({ courseId: i.courseId, plan: i.plan === "installment" ? "installment" : "full" }))
        .slice(0, CART_LIMIT);
    }
  } catch {
    items = [];
  }
  cache = { raw, items };
  return items;
}

function write(items: CartItem[]) {
  const raw = JSON.stringify(items);
  try {
    window.localStorage.setItem(KEY, raw);
  } catch {
    // storage unavailable: the cart lasts until the page closes
  }
  cache = { raw, items };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export const cart = {
  items: () => read(),
  /** Adds a course (or changes its plan if it's already there). False when the cart is full. */
  add(courseId: string, plan: CartPlan = "full"): boolean {
    const items = read();
    const at = items.findIndex((i) => i.courseId === courseId);
    if (at >= 0) {
      write(items.map((i) => (i.courseId === courseId ? { ...i, plan } : i)));
      return true;
    }
    if (items.length >= CART_LIMIT) return false;
    write([...items, { courseId, plan }]);
    return true;
  },
  remove(courseId: string) {
    write(read().filter((i) => i.courseId !== courseId));
  },
  setPlan(courseId: string, plan: CartPlan) {
    write(read().map((i) => (i.courseId === courseId ? { ...i, plan } : i)));
  },
  clear() {
    write([]);
  }
};

/** The cart's items; re-renders on any change, in any tab. Empty on the server. */
export function useCart() {
  const items = useSyncExternalStore(subscribe, read, () => EMPTY);
  return {
    items,
    count: items.length,
    has: (courseId: string) => items.some((i) => i.courseId === courseId),
    add: cart.add,
    remove: cart.remove,
    setPlan: cart.setPlan,
    clear: cart.clear
  };
}

export interface CartLine {
  item: CartItem;
  course: LMSCourse;
  /** Charged at checkout: the full price, or the deposit on the 3-part plan. */
  dueToday: number;
  /** What the course costs in all on this plan. */
  total: number;
  /** Why this course can't be bought now (already yours / part-paid), or null. */
  blocked: string | null;
}

/**
 * The cart joined with the catalogue and the student's registrations: each
 * line's price on its plan, and whether it can be checked out. Courses no
 * longer in the catalogue are left out.
 */
export function useCartLines() {
  const { items, ...rest } = useCart();
  const { courses, userEnrollments, isEnrolled } = useLMS();
  const lines = useMemo<CartLine[]>(
    () =>
      items.flatMap((item) => {
        const course = courses.find((c) => c.id === item.courseId || c.slug === item.courseId);
        if (!course) return [];
        const enrollment = (userEnrollments || []).find((e) => e.courseId === course.id || e.courseId === course.slug);
        const paid = enrollment?.amountPaid ?? 0;
        const blocked = isEnrolled(course.id) || (paid > 0 && paid >= (enrollment?.totalDue ?? Infinity))
          ? "You already have this course."
          : paid > 0
            ? "You've started paying for this course. Pay the balance from your dashboard."
            : null;
        return [{
          item,
          course,
          dueToday: item.plan === "installment" ? course.deposit : course.priceFull,
          total: item.plan === "installment" ? course.priceParts : course.priceFull,
          blocked
        }];
      }),
    [items, courses, userEnrollments, isEnrolled]
  );
  const payable = lines.filter((l) => !l.blocked);
  return {
    ...rest,
    items,
    lines,
    payable,
    dueToday: payable.reduce((s, l) => s + l.dueToday, 0),
    total: payable.reduce((s, l) => s + l.total, 0)
  };
}

const ORDER_KEY = "bems_last_order";

/** What the order-complete page shows, saved by checkout just before it goes there. */
export interface CompletedOrder {
  reference: string;
  method: "paystack" | "bank";
  awaitingApproval: boolean;
  courses: { courseId: string; slug: string; title: string; plan: CartPlan; paidToday: number; total: number }[];
  paidToday: number;
  placedAt: string;
}

export function saveCompletedOrder(order: CompletedOrder) {
  try {
    window.sessionStorage.setItem(ORDER_KEY, JSON.stringify(order));
  } catch {
    // the order-complete page falls back to a general confirmation
  }
}

export function readCompletedOrder(): CompletedOrder | null {
  try {
    const raw = window.sessionStorage.getItem(ORDER_KEY);
    return raw ? (JSON.parse(raw) as CompletedOrder) : null;
  } catch {
    return null;
  }
}
