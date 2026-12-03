import { Router } from "express";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/api-auth";
import { verifyPaystackTransaction, verifyWebhookSignature } from "@/lib/paystack";
import { confirmPaymentTransaction } from "@/lib/payment-ledger";
import {
  ChargeError,
  MAX_ORDER_COURSES,
  confirmPaymentOrder,
  isOrderReference,
  newReference,
  prepareCourseCharge,
  type DeliveryMode,
  type PaymentPlan
} from "@/lib/payment-orders";

const router = Router();

function chargeInput(body: Record<string, unknown>) {
  return {
    deliveryMode: (body.deliveryMode === "VIRTUAL_ZOOM" ? "VIRTUAL_ZOOM" : "PHYSICAL_LAB") as DeliveryMode,
    source: typeof body.source === "string" && body.source.trim() ? body.source.trim() : "website"
  };
}

// Creates (or reuses) the Enrollment row and opens a new PaymentTransaction
// ledger entry for one Paystack charge, then hands the frontend everything
// it needs to open the Paystack Inline popup. No money has moved yet —
// that only happens once POST /verify or the webhook confirms it.
router.post("/init", async (req, res) => {
  const session = await getSessionUser(req);
  if (!session) {
    return res.status(401).json({ error: "Not authenticated." });
  }

  const body = req.body ?? {};
  const courseId = typeof body.courseId === "string" ? body.courseId : "";
  if (!courseId) {
    return res.status(400).json({ error: "courseId is required." });
  }
  const user = await prisma.user.findUnique({ where: { id: session.id }, select: { email: true } });
  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  let charge;
  try {
    charge = await prepareCourseCharge({
      userId: session.id,
      courseId,
      paymentPlan: body.paymentPlan === "installment" ? "installment" : "full",
      payWhat: body.payWhat === "next" ? "next" : "balance",
      ...chargeInput(body)
    });
  } catch (err) {
    if (err instanceof ChargeError) return res.status(err.status).json({ error: err.message });
    throw err;
  }

  const reference = newReference("bems");
  await prisma.paymentTransaction.create({
    data: { reference, userId: session.id, courseId, paymentPlan: charge.enrollment.paymentPlan, amount: charge.amount, status: "PENDING" }
  });

  return res.json({
    reference,
    amount: charge.amount,
    amountKobo: charge.amount * 100,
    email: user.email,
    publicKey: process.env.PAYSTACK_PUBLIC_KEY || ""
  });
});

// A cart: several courses in one Paystack charge. Each course is prepared
// exactly as /init would (its own Enrollment and ledger row, the deposit on
// the 3-part plan), grouped under one PaymentOrder whose reference is the
// one Paystack sees. Nothing is created unless every course can be charged.
router.post("/order/init", async (req, res) => {
  const session = await getSessionUser(req);
  if (!session) {
    return res.status(401).json({ error: "Not authenticated." });
  }

  const body = req.body ?? {};
  const rawItems: unknown[] = Array.isArray(body.items) ? body.items : [];
  const items = rawItems
    .map((i) => (i && typeof i === "object" ? (i as Record<string, unknown>) : {}))
    .map((i) => ({
      courseId: typeof i.courseId === "string" ? i.courseId : "",
      paymentPlan: (i.paymentPlan === "installment" ? "installment" : "full") as PaymentPlan
    }));
  if (items.length === 0 || items.some((i) => !i.courseId)) {
    return res.status(400).json({ error: "Your cart is empty." });
  }
  if (items.length > MAX_ORDER_COURSES) {
    return res.status(400).json({ error: `You can check out up to ${MAX_ORDER_COURSES} courses at a time.` });
  }
  if (new Set(items.map((i) => i.courseId)).size !== items.length) {
    return res.status(400).json({ error: "A course is in your cart twice." });
  }
  const user = await prisma.user.findUnique({ where: { id: session.id }, select: { email: true } });
  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  // Check every course before creating anything, so one that can't be paid
  // for (already paid, refunded) doesn't leave half an order behind.
  const courses = await prisma.course.findMany({ where: { id: { in: items.map((i) => i.courseId) } } });
  if (courses.length !== items.length) {
    return res.status(404).json({ error: "A course in your cart is no longer available." });
  }
  const existing = await prisma.enrollment.findMany({
    where: { userId: session.id, courseId: { in: items.map((i) => i.courseId) } },
    select: { courseId: true, amountPaid: true, totalDue: true, paymentStatus: true }
  });
  for (const e of existing) {
    const title = courses.find((c) => c.id === e.courseId)?.title ?? "A course";
    if (e.paymentStatus === "REFUNDED") {
      return res.status(400).json({ error: `Your ${title} registration was refunded. Please contact admissions to re-register.`, courseId: e.courseId });
    }
    if (e.amountPaid > 0) {
      return res.status(400).json({
        error: e.amountPaid >= e.totalDue
          ? `You've already paid for ${title}. Remove it from your cart.`
          : `You've already started paying for ${title}. Pay its balance from your dashboard and remove it from your cart.`,
        courseId: e.courseId
      });
    }
  }

  const charges = [];
  try {
    for (const item of items) {
      charges.push(await prepareCourseCharge({ userId: session.id, ...item, ...chargeInput(body) }));
    }
  } catch (err) {
    if (err instanceof ChargeError) return res.status(err.status).json({ error: err.message });
    throw err;
  }

  const reference = newReference("bemsord");
  const amount = charges.reduce((sum, c) => sum + c.amount, 0);
  await prisma.paymentOrder.create({
    data: {
      reference,
      userId: session.id,
      amount,
      transactions: {
        create: charges.map((c, i) => ({
          reference: `${reference}_${i + 1}`,
          userId: session.id,
          courseId: c.course.id,
          paymentPlan: c.enrollment.paymentPlan,
          amount: c.amount,
          status: "PENDING" as const
        }))
      }
    }
  });

  return res.json({
    reference,
    amount,
    amountKobo: amount * 100,
    email: user.email,
    publicKey: process.env.PAYSTACK_PUBLIC_KEY || "",
    items: charges.map((c) => ({ courseId: c.course.id, title: c.course.title, paymentPlan: c.enrollment.paymentPlan, amount: c.amount }))
  });
});

// Called by the frontend right after Paystack's popup reports success —
// re-verifies against Paystack's own API rather than trusting the popup's
// callback payload, then applies the same confirm logic the webhook uses.
router.post("/verify", async (req, res) => {
  const session = await getSessionUser(req);
  if (!session) {
    return res.status(401).json({ error: "Not authenticated." });
  }

  const reference = typeof req.body?.reference === "string" ? req.body.reference : "";
  if (!reference) {
    return res.status(400).json({ error: "reference is required." });
  }

  // A cart order: verify the one charge, credit each course, and report
  // each course's state for the order-complete page.
  if (isOrderReference(reference)) {
    const order = await prisma.paymentOrder.findUnique({ where: { reference }, select: { userId: true, transactions: { select: { courseId: true } } } });
    if (!order || order.userId !== session.id) {
      return res.status(404).json({ error: "Payment reference not found." });
    }
    let verifiedOrder;
    try {
      verifiedOrder = await verifyPaystackTransaction(reference);
    } catch (err) {
      console.error("Paystack verify call failed:", err);
      return res.status(502).json({ error: "Could not reach Paystack to verify this payment." });
    }
    const orderResult = await confirmPaymentOrder(reference, verifiedOrder);
    const enrollments = await prisma.enrollment.findMany({
      where: { userId: session.id, courseId: { in: order.transactions.map((t) => t.courseId) } },
      select: { courseId: true, paymentStatus: true, amountPaid: true, totalDue: true, status: true }
    });
    return res.json({
      ok: orderResult.ok,
      reason: orderResult.ok ? undefined : orderResult.reason,
      awaitingApproval: enrollments.some((e) => e.status === "PENDING" && e.paymentStatus !== "PENDING"),
      courses: enrollments.map((e) => ({
        courseId: e.courseId,
        paymentStatus: e.paymentStatus,
        enrollmentStatus: e.status,
        awaitingApproval: e.status === "PENDING" && e.paymentStatus !== "PENDING",
        amountPaid: e.amountPaid,
        totalDue: e.totalDue
      }))
    });
  }

  const txn = await prisma.paymentTransaction.findUnique({ where: { reference } });
  if (!txn || txn.userId !== session.id) {
    return res.status(404).json({ error: "Payment reference not found." });
  }

  let verified;
  try {
    verified = await verifyPaystackTransaction(reference);
  } catch (err) {
    console.error("Paystack verify call failed:", err);
    return res.status(502).json({ error: "Could not reach Paystack to verify this payment." });
  }

  const result = await confirmPaymentTransaction(reference, verified);

  const enrollment = await prisma.enrollment.findUnique({
    where: { userId_courseId: { userId: session.id, courseId: txn.courseId } },
    select: { paymentStatus: true, amountPaid: true, totalDue: true, status: true }
  });

  return res.json({
    ok: result.ok,
    reason: result.ok ? undefined : result.reason,
    paymentStatus: enrollment?.paymentStatus ?? "PENDING",
    // "PENDING" after a successful first payment = paid, waiting for an
    // admin to confirm the registration. The frontend shows that state
    // instead of sending the student into a still-locked classroom.
    enrollmentStatus: enrollment?.status ?? "PENDING",
    awaitingApproval: enrollment?.status === "PENDING" && enrollment.paymentStatus !== "PENDING",
    amountPaid: enrollment?.amountPaid ?? 0,
    totalDue: enrollment?.totalDue ?? 0
  });
});

// The student's own record of what they've paid — their half of the same
// ledger the admin payment-ledger view reads from.
router.get("/history", async (req, res) => {
  const session = await getSessionUser(req);
  if (!session) {
    return res.status(401).json({ error: "Not authenticated." });
  }

  const transactions = await prisma.paymentTransaction.findMany({
    where: { userId: session.id },
    orderBy: { createdAt: "desc" },
    include: { course: { select: { title: true, slug: true } } }
  });

  return res.json({
    transactions: transactions.map((t) => ({
      id: t.id,
      reference: t.reference,
      courseTitle: t.course.title,
      courseSlug: t.course.slug,
      paymentPlan: t.paymentPlan,
      amount: t.amount,
      status: t.status,
      channel: t.channel,
      paidAt: t.paidAt ? t.paidAt.toISOString() : null,
      createdAt: t.createdAt.toISOString()
    }))
  });
});

// Paystack's server-to-server notification — the actual source of truth,
// since a student closing the tab right after paying would otherwise never
// trigger POST /verify. Express's json() middleware (see index.ts) stashes
// the raw request bytes on req.rawBody specifically so the HMAC signature
// below can be checked against the exact bytes Paystack signed.
router.post("/webhook", async (req, res) => {
  const signature = req.headers["x-paystack-signature"];
  const rawBody = (req as unknown as { rawBody?: Buffer }).rawBody;

  if (!rawBody || !verifyWebhookSignature(rawBody, typeof signature === "string" ? signature : undefined)) {
    return res.status(401).json({ error: "Invalid signature." });
  }

  const event = req.body;
  if (event?.event === "charge.success" && event.data?.reference) {
    const ref = String(event.data.reference);
    const confirm = isOrderReference(ref) ? confirmPaymentOrder(ref, event.data) : confirmPaymentTransaction(ref, event.data);
    await confirm.catch((err) => {
      console.error("Webhook payment confirmation failed:", err);
    });
  }

  // Paystack retries on anything but a 2xx — always acknowledge receipt
  // even for events we don't act on.
  return res.status(200).json({ received: true });
});

export default router;
