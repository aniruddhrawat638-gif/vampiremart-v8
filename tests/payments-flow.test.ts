import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { ObjectId, Db } from "mongodb";
import { startDb } from "./helpers";
const fake = vi.hoisted(() => ({ result: null as unknown }));
vi.mock("../src/lib/payments/index", () => ({
  getAdapter: () => ({ name: "famgateway", createPayment: async () => { throw new Error("unused"); }, fetchStatus: async () => fake.result }),
  ProviderNotConfigured: class extends Error {},
}));
let rs: Awaited<ReturnType<typeof startDb>>; let db: Db; let verifyPayment: typeof import("../src/lib/payments/verify").verifyPayment;
beforeAll(async () => { rs = await startDb(); db = await (await import("../src/lib/mongodb")).getDb(); ({ verifyPayment } = await import("../src/lib/payments/verify")); });
afterAll(async () => { await (await (await import("../src/lib/mongodb")).getClient()).close(); await rs.stop(); });
const sys = { type: "system" as const, id: null };
async function seed(stockType: "quantity" | "unique", qty: number, productId?: ObjectId) {
  const pid = productId ?? new ObjectId(), orderId = new ObjectId(), paymentId = new ObjectId(), now = new Date();
  if (!productId) {
    await db.collection("products").insertOne({ _id: pid, title: "P", slug: "p" + pid, price: 100, status: "published", stockType, deliveryMode: "website" });
    if (stockType === "quantity") await db.collection("inventories").insertOne({ productId: pid, stockType, quantityAvailable: 5, quantityReserved: qty, quantitySold: 0, lowStockThreshold: 1 });
  }
  await db.collection("orders").insertOne({ _id: orderId, orderNumber: "VM-" + orderId, customer: { name: "a", email: "a@b.c" }, deliveryPreference: "website", items: [{ productId: pid, title: "P", unitPrice: 100, quantity: qty }], total: 100 * qty, currency: "INR", orderStatus: "awaiting_payment", paymentStatus: "PENDING", deliveryStatus: "not_started", createdAt: now });
  await db.collection("payments").insertOne({ _id: paymentId, orderId, provider: "famgateway", amount: 100 * qty, currency: "INR", providerTransactionId: "T" + paymentId, status: "PENDING", verificationState: "unverified", verifyLockUntil: null, createdAt: now });
  return { pid, orderId, paymentId, txn: "T" + paymentId, qty };
}
const paid = (s: { txn: string; qty: number; orderId: ObjectId }, over = {}) => ({ providerTransactionId: s.txn, providerStatus: "ok", status: "PAID", amount: 100 * s.qty, currency: "INR", orderReference: String(s.orderId), ...over });
describe("payment verification", () => {
  it("marks PAID once, consumes stock once, creates one delivery", async () => {
    const s = await seed("quantity", 2); fake.result = paid(s);
    expect(await verifyPayment(s.paymentId, sys)).toBe("PAID");
    expect((await db.collection("orders").findOne({ _id: s.orderId }))?.paymentStatus).toBe("PAID");
    expect(await db.collection("inventories").findOne({ productId: s.pid })).toMatchObject({ quantityAvailable: 3, quantityReserved: 0, quantitySold: 2 });
    expect(await verifyPayment(s.paymentId, sys)).toBe("skipped");
    expect(await db.collection("deliveries").countDocuments({ orderId: s.orderId })).toBe(1);
    expect((await db.collection("inventories").findOne({ productId: s.pid }))?.quantitySold).toBe(2);
  });
  it("sends amount mismatch to REVIEW with no delivery and stock still held", async () => {
    const s = await seed("quantity", 2); fake.result = paid(s, { amount: 1 });
    expect(await verifyPayment(s.paymentId, sys)).toBe("REVIEW");
    expect((await db.collection("orders").findOne({ _id: s.orderId }))?.paymentStatus).toBe("PENDING");
    expect(await db.collection("deliveries").countDocuments({ orderId: s.orderId })).toBe(0);
    expect((await db.collection("inventories").findOne({ productId: s.pid }))?.quantityReserved).toBe(2);
  });
  it("assigns a unique code to only one order and sends the other to review", async () => {
    const a = await seed("unique", 1); const b = await seed("unique", 1, a.pid);
    await db.collection("uniqueStock").insertOne({ productId: a.pid, status: "available", encryptedValue: "x", codeHash: "h" });
    fake.result = paid(a); expect(await verifyPayment(a.paymentId, sys)).toBe("PAID");
    fake.result = paid(b); expect(await verifyPayment(b.paymentId, sys)).toBe("PAID");
    expect((await db.collection("deliveries").findOne({ orderId: a.orderId }))?.stockItemIds).toHaveLength(1);
    expect(await db.collection("deliveries").findOne({ orderId: b.orderId })).toMatchObject({ status: "review", stockItemIds: [] });
  });
});
