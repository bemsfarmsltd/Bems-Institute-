import { describe, it, expect, afterAll, beforeAll, afterEach, vi } from "vitest";
import type { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { confirmPaymentOrder } from "@/lib/payment-orders";
import { lagosDate } from "@/lib/installments";
import { createTestAdmin, createTestStudent, cleanupTestData, SessionAgent, TEST_PASSWORD, testEmail } from "./helpers";

// A cart: several courses paid in one Paystack charge. Each course keeps
// its own Enrollment and ledger row; the order groups them under the one
// reference Paystack sees.

const STAMP = Date.now();
const A = { slug: `vitest-order-a-${STAMP}`, priceFull: 50000, priceParts: 60000, deposit: 20000 };
const B = { slug: `vitest-order-b-${STAMP}`, priceFull: 30000, priceParts: 36000, deposit: 12000 };
let aId = "";
let bId = "";

async function staff(label: string, role: UserRole) {
  const email = testEmail(label);
  await prisma.user.create({ data: { name: `Vitest ${label}`, email, passwordHash: await hashPassword(TEST_PASSWORD), role } });
  const agent = new SessionAgent();
  expect((await agent.post("/api/auth/login", { email, password: TEST_PASSWORD })).status).toBe(200);
  return agent;
}

const success = (amountKobo: number) => ({ status: "success" as const, amount: amountKobo, channel: "card", paid_at: new Date().toISOString(), gateway_response: "Approved" });

beforeAll(async () => {
  for (const c of [A, B]) {
    const course = await prisma.course.create({
      data: { slug: c.slug, title: `Vitest ${c.slug}`, tutor: "Vitest Tutor", tutorRole: "Tutor", tagline: "For tests", priceFull: c.priceFull, priceParts: c.priceParts, deposit: c.deposit, finalProject: "Test" }
    });
    if (c === A) aId = course.id;
    else bId = course.id;
  }
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

afterAll(async () => {
  await cleanupTestData();
  await prisma.course.deleteMany({ where: { slug: { in: [A.slug, B.slug] } } });
});

describe("cart orders", () => {
  it("opens one charge for several courses, each with its own registration and ledger row", async () => {
    expect((await new SessionAgent().post("/api/payments/order/init", { items: [{ courseId: aId }] })).status).toBe(401);
    const { agent, userId } = await createTestStudent("order-init");
    expect((await agent.post("/api/payments/order/init", { items: [] })).status).toBe(400);
    expect((await agent.post("/api/payments/order/init", { items: [{ courseId: aId }, { courseId: aId }] })).status).toBe(400);
    expect((await agent.post("/api/payments/order/init", { items: [{ courseId: "nope" }] })).status).toBe(404);
    const tooMany = Array.from({ length: 11 }, (_, i) => ({ courseId: `c${i}` }));
    expect((await agent.post("/api/payments/order/init", { items: tooMany })).status).toBe(400);

    const res = await agent.post("/api/payments/order/init", {
      items: [{ courseId: aId, paymentPlan: "full" }, { courseId: bId, paymentPlan: "installment" }],
      deliveryMode: "VIRTUAL_ZOOM"
    });
    expect(res.status).toBe(200);
    // Full price for A, the deposit for B's 3-part plan.
    expect(res.body.amount).toBe(A.priceFull + B.deposit);
    expect(res.body.amountKobo).toBe((A.priceFull + B.deposit) * 100);
    expect(res.body.reference).toMatch(/^bemsord_/);
    expect(res.body.items).toEqual([
      expect.objectContaining({ courseId: aId, paymentPlan: "full", amount: A.priceFull }),
      expect.objectContaining({ courseId: bId, paymentPlan: "installment", amount: B.deposit })
    ]);

    const order = await prisma.paymentOrder.findUniqueOrThrow({ where: { reference: res.body.reference }, include: { transactions: { orderBy: { reference: "asc" } } } });
    expect(order).toMatchObject({ userId, amount: A.priceFull + B.deposit, status: "PENDING" });
    expect(order.transactions.map((t) => [t.reference, t.courseId, t.amount, t.status])).toEqual([
      [`${res.body.reference}_1`, aId, A.priceFull, "PENDING"],
      [`${res.body.reference}_2`, bId, B.deposit, "PENDING"]
    ]);
    const enrollments = await prisma.enrollment.findMany({ where: { userId }, orderBy: { totalDue: "asc" } });
    expect(enrollments.map((e) => [e.courseId, e.paymentPlan, e.totalDue, e.deliveryMode, e.status])).toEqual([
      [bId, "installment", B.priceParts, "VIRTUAL_ZOOM", "PENDING"],
      [aId, "full", A.priceFull, "VIRTUAL_ZOOM", "PENDING"]
    ]);
  });

  it("credits every course once, and refuses a charge that doesn't match the order", async () => {
    const { agent, userId } = await createTestStudent("order-confirm");
    const init = (await agent.post("/api/payments/order/init", { items: [{ courseId: aId, paymentPlan: "full" }, { courseId: bId, paymentPlan: "installment" }] })).body;

    // Short by a naira: nothing is credited.
    const short = await confirmPaymentOrder(init.reference, success(init.amountKobo - 100));
    expect(short).toMatchObject({ ok: false, reason: "amount_mismatch" });
    expect((await prisma.enrollment.findMany({ where: { userId } })).every((e) => e.amountPaid === 0)).toBe(true);
    expect((await prisma.paymentOrder.findUniqueOrThrow({ where: { reference: init.reference } })).status).toBe("FAILED");

    // The right amount (e.g. the webhook arriving after a bad callback) credits both.
    const ok = await confirmPaymentOrder(init.reference, success(init.amountKobo));
    expect(ok.ok).toBe(true);
    const byCourse = async () => Object.fromEntries((await prisma.enrollment.findMany({ where: { userId } })).map((e) => [e.courseId, [e.amountPaid, e.paymentStatus, e.status]]));
    expect(await byCourse()).toEqual({ [aId]: [A.priceFull, "PAID_FULL", "PENDING"], [bId]: [B.deposit, "PARTIAL", "PENDING"] });
    const txns = await prisma.paymentTransaction.findMany({ where: { reference: { startsWith: init.reference } } });
    expect(txns.every((t) => t.status === "SUCCESS" && t.channel === "card")).toBe(true);
    expect((await prisma.paymentOrder.findUniqueOrThrow({ where: { reference: init.reference } })).status).toBe("SUCCESS");

    // Verify and webhook both arrive: the second is a no-op.
    const again = await confirmPaymentOrder(init.reference, success(init.amountKobo));
    expect(again).toMatchObject({ ok: true, alreadyProcessed: true });
    expect(await byCourse()).toEqual({ [aId]: [A.priceFull, "PAID_FULL", "PENDING"], [bId]: [B.deposit, "PARTIAL", "PENDING"] });

    // Paid courses can't be put through the cart again.
    const repeat = await agent.post("/api/payments/order/init", { items: [{ courseId: aId }] });
    expect(repeat.status).toBe(400);
    expect(repeat.body.courseId).toBe(aId);
    const balance = await agent.post("/api/payments/order/init", { items: [{ courseId: bId }] });
    expect(balance.status).toBe(400);
    expect(balance.body.error).toMatch(/balance/i);
    expect(await prisma.paymentOrder.count({ where: { userId } })).toBe(1);
  });

  it("marks a failed or abandoned charge without crediting anything", async () => {
    const { agent, userId } = await createTestStudent("order-failed");
    const init = (await agent.post("/api/payments/order/init", { items: [{ courseId: aId }, { courseId: bId }] })).body;
    const res = await confirmPaymentOrder(init.reference, { status: "abandoned", amount: init.amountKobo, channel: null, paid_at: null, gateway_response: "Abandoned" } as never);
    expect(res).toMatchObject({ ok: false, reason: "not_successful" });
    expect((await prisma.paymentOrder.findUniqueOrThrow({ where: { reference: init.reference } })).status).toBe("ABANDONED");
    expect((await prisma.paymentTransaction.findMany({ where: { orderId: { not: null }, userId } })).every((t) => t.status === "ABANDONED")).toBe(true);
    expect((await prisma.enrollment.findMany({ where: { userId } })).every((e) => e.amountPaid === 0)).toBe(true);
    expect((await confirmPaymentOrder("bemsord_unknown", success(100))).ok).toBe(false);
  });

  it("verifies an order with Paystack and reports each course", async () => {
    vi.stubEnv("PAYSTACK_SECRET_KEY", "sk_test_vitest");
    const { agent } = await createTestStudent("order-verify");
    const other = await createTestStudent("order-verify-other");
    const init = (await agent.post("/api/payments/order/init", { items: [{ courseId: aId }, { courseId: bId }] })).body;
    const realFetch = globalThis.fetch;
    vi.stubGlobal("fetch", async (url: string | URL, reqInit?: RequestInit) => {
      const u = String(url);
      if (u.startsWith("https://api.paystack.co/transaction/verify/")) {
        return new Response(JSON.stringify({ status: true, data: { reference: init.reference, ...success(init.amountKobo) } }));
      }
      return realFetch(url, reqInit);
    });
    // Someone else's order reference isn't theirs to verify.
    expect((await other.agent.post("/api/payments/verify", { reference: init.reference })).status).toBe(404);
    const res = await agent.post("/api/payments/verify", { reference: init.reference });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.awaitingApproval).toBe(true);
    expect(res.body.courses).toHaveLength(2);
    expect(res.body.courses.every((c: { paymentStatus: string; awaitingApproval: boolean }) => c.paymentStatus === "PAID_FULL" && c.awaitingApproval)).toBe(true);
  });

  it("matches a cart payment as one row in the daily Paystack check, and finance can recheck it", async () => {
    vi.stubEnv("PAYSTACK_SECRET_KEY", "sk_test_vitest");
    const { agent: admin } = await createTestAdmin("order-recon-admin");
    const paid = await createTestStudent("order-recon-paid");
    const pending = await createTestStudent("order-recon-pending");
    const paidOrder = (await paid.agent.post("/api/payments/order/init", { items: [{ courseId: aId }, { courseId: bId }] })).body;
    await confirmPaymentOrder(paidOrder.reference, success(paidOrder.amountKobo));
    const notCredited = (await pending.agent.post("/api/payments/order/init", { items: [{ courseId: aId }] })).body;

    const paystack = [
      { reference: paidOrder.reference, amount: paidOrder.amountKobo, status: "success", paid_at: new Date().toISOString(), channel: "card" },
      { reference: notCredited.reference, amount: notCredited.amountKobo, status: "success", paid_at: new Date().toISOString(), channel: "card" }
    ];
    const realFetch = globalThis.fetch;
    vi.stubGlobal("fetch", async (url: string | URL, reqInit?: RequestInit) => {
      const u = String(url);
      if (u.startsWith("https://api.paystack.co/transaction?")) return new Response(JSON.stringify({ status: true, data: paystack, meta: { pageCount: 1 } }));
      if (u.startsWith("https://api.paystack.co/transaction/verify/")) {
        const ref = decodeURIComponent(u.split("/").pop()!);
        const hit = paystack.find((p) => p.reference === ref);
        return new Response(JSON.stringify({ status: true, data: hit ? { ...hit, gateway_response: "Approved" } : { reference: ref, status: "failed", amount: 0, channel: null, paid_at: null, gateway_response: "Declined" } }));
      }
      return realFetch(url, reqInit);
    });

    const r = (await admin.get(`/api/finance/reconciliation?date=${lagosDate(new Date())}`)).body;
    const find = (k: string, ref: string) => (r[k] as { reference: string; amount: number; courseTitle: string }[]).find((x) => x.reference === ref);
    const matched = find("matched", paidOrder.reference);
    expect(matched).toBeTruthy();
    expect(matched!.amount).toBe(paidOrder.amount);
    expect(matched!.courseTitle).toContain(`Vitest ${A.slug}`);
    expect(matched!.courseTitle).toContain(`Vitest ${B.slug}`);
    expect(find("paystackOnly", paidOrder.reference)).toBeUndefined();
    expect(find("paystackOnly", notCredited.reference)).toBeTruthy();

    const fin = await staff("order-recon-finance", "FINANCE");
    const re = await fin.post(`/api/finance/reconciliation/${notCredited.reference}/recheck`);
    expect(re.status).toBe(200);
    expect(re.body.result).toEqual({ ok: true });
    expect((await prisma.enrollment.findFirstOrThrow({ where: { userId: pending.userId, courseId: aId } })).amountPaid).toBe(A.priceFull);
  });
});
