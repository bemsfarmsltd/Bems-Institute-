// Paying for courses: one course (POST /payments/init) or a cart of several
// in one Paystack charge (POST /payments/order/init). Both prepare each
// course the same way here, and every course keeps its own Enrollment and
// PaymentTransaction, so receipts, refunds, instalments and admissions work
// per course exactly as before. A cart adds a PaymentOrder whose reference
// is the one Paystack sees; confirming it confirms each course's row.

import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { nextInstallmentAmount } from "@/lib/installments";
import { confirmPaymentTransaction, type ConfirmResult } from "@/lib/payment-ledger";
import type { PaystackVerifyData } from "@/lib/paystack";

export class ChargeError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export type PaymentPlan = "full" | "installment";
export type DeliveryMode = "PHYSICAL_LAB" | "VIRTUAL_ZOOM";

export const MAX_ORDER_COURSES = 10;

/** A cart order's Paystack reference; its courses' rows are `${reference}_${n}`. */
export function isOrderReference(reference: string): boolean {
  return reference.startsWith("bemsord_");
}

/**
 * Creates (or reuses) the student's Enrollment for one course and works out
 * what this charge is for. Throws ChargeError with a message for the student.
 */
export async function prepareCourseCharge(input: {
  userId: string;
  courseId: string;
  paymentPlan: PaymentPlan;
  deliveryMode: DeliveryMode;
  source: string;
  payWhat?: "balance" | "next";
}) {
  const { userId, courseId, paymentPlan, deliveryMode, source } = input;
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) throw new ChargeError(404, "Course not found.");

  const totalDue = paymentPlan === "installment" ? course.priceParts : course.priceFull;
  const existing = await prisma.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId } },
    select: { amountPaid: true, paymentStatus: true }
  });
  if (existing?.paymentStatus === "REFUNDED") {
    throw new ChargeError(400, `Your ${course.title} registration was refunded. Please contact admissions to re-register.`);
  }
  // Once anything has been paid, the registration's plan and price are
  // settled: paying the balance must not reprice their course.
  const settled = !!existing && existing.amountPaid > 0;

  const enrollment = await prisma.enrollment.upsert({
    where: { userId_courseId: { userId, courseId } },
    update: settled ? {} : { source, deliveryMode, paymentPlan, totalDue },
    create: {
      userId,
      courseId,
      // Stays PENDING through payment until an admin confirms the
      // registration — see POST /admin/enrollments/:id/approve.
      status: "PENDING",
      source,
      deliveryMode,
      paymentPlan,
      totalDue,
      amountPaid: 0,
      paymentStatus: "PENDING"
    }
  });

  const remaining = Math.max(enrollment.totalDue - enrollment.amountPaid, 0);
  if (remaining <= 0) throw new ChargeError(400, `${course.title} is already fully paid for.`);

  // The registration's own plan, not the request's: for a settled
  // registration the request can't change it. On the instalment plan the
  // first charge is the deposit; after that "balance" (the default) pays
  // everything left and "next" pays the next instalment (lib/installments.ts).
  let amount: number;
  if (enrollment.paymentPlan === "installment" && enrollment.amountPaid === 0) {
    amount = Math.min(course.deposit, remaining);
  } else if (enrollment.paymentPlan === "installment" && input.payWhat === "next") {
    const next = await nextInstallmentAmount(enrollment.id);
    amount = next && next > 0 ? Math.min(next, remaining) : remaining;
  } else {
    amount = remaining;
  }

  return { course, enrollment, amount };
}

export function newReference(prefix: "bems" | "bemsord"): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "")}`;
}

export type OrderConfirmResult =
  | { ok: true; alreadyProcessed?: true; courses: { courseId: string; result: ConfirmResult }[] }
  | { ok: false; reason: "unknown_reference" | "not_successful" | "amount_mismatch"; courses: [] };

/**
 * Turns a Paystack-confirmed cart charge into credited courses. Called from
 * POST /payments/verify and the webhook; both may run for the same order,
 * and confirmPaymentTransaction's own claim makes each course credit once.
 */
export async function confirmPaymentOrder(
  reference: string,
  data: Pick<PaystackVerifyData, "status" | "amount" | "channel" | "paid_at" | "gateway_response">
): Promise<OrderConfirmResult> {
  const order = await prisma.paymentOrder.findUnique({
    where: { reference },
    include: { transactions: { orderBy: { reference: "asc" } } }
  });
  if (!order) return { ok: false, reason: "unknown_reference", courses: [] };

  if (data.status !== "success") {
    if (order.status !== "SUCCESS") {
      const status = data.status === "abandoned" ? "ABANDONED" : "FAILED";
      await prisma.$transaction([
        prisma.paymentOrder.update({
          where: { id: order.id },
          data: { status, gatewayResponse: data.gateway_response ?? undefined, rawPayload: data as object }
        }),
        prisma.paymentTransaction.updateMany({
          where: { orderId: order.id, status: { not: "SUCCESS" } },
          data: { status, gatewayResponse: data.gateway_response ?? undefined }
        })
      ]);
    }
    return { ok: false, reason: "not_successful", courses: [] };
  }

  // The whole charge must match the order, to the kobo, before any course
  // is credited.
  if (data.amount !== order.amount * 100) {
    if (order.status !== "SUCCESS") {
      await prisma.$transaction([
        prisma.paymentOrder.update({
          where: { id: order.id },
          data: { status: "FAILED", gatewayResponse: "Amount mismatch — not credited.", rawPayload: data as object }
        }),
        prisma.paymentTransaction.updateMany({
          where: { orderId: order.id, status: { not: "SUCCESS" } },
          data: { status: "FAILED", gatewayResponse: "Order amount mismatch — not credited." }
        })
      ]);
    }
    return { ok: false, reason: "amount_mismatch", courses: [] };
  }

  const alreadyProcessed = order.status === "SUCCESS";
  if (!alreadyProcessed) {
    await prisma.paymentOrder.updateMany({
      where: { id: order.id, status: { not: "SUCCESS" } },
      data: {
        status: "SUCCESS",
        channel: data.channel ?? undefined,
        gatewayResponse: data.gateway_response ?? undefined,
        paidAt: data.paid_at ? new Date(data.paid_at) : new Date(),
        rawPayload: data as object
      }
    });
  }

  // Each course is credited for its own share of the one charge.
  const courses: { courseId: string; result: ConfirmResult }[] = [];
  for (const txn of order.transactions) {
    const result = await confirmPaymentTransaction(txn.reference, { ...data, amount: txn.amount * 100 });
    courses.push({ courseId: txn.courseId, result });
  }
  return { ok: true, ...(alreadyProcessed ? { alreadyProcessed: true as const } : {}), courses };
}
