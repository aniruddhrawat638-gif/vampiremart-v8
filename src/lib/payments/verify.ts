import { ClientSession, Document, ObjectId } from "mongodb";
import { getClient, getDb } from "../mongodb";
import { releaseQuantity, releaseUnique } from "../inventory";
import { notifyDiscord } from "../discord";
import { getAdapter } from "./index";
import { canTransition, POLLABLE, validateMatch } from "./transitions";
import type { PaymentStatus, ProviderStatusResult } from "./types";

const cfg = (k: string) => { const v = Number(process.env[k]); if (!(v > 0)) throw new Error(`${k} must be set (positive number)`); return v; };
const audit = async (action: string, entityId: string, actorId: string, metadata: Document, session?: ClientSession) =>
  (await getDb()).collection("auditLogs").insertOne({ actorId, action, entityType: "payment", entityId, metadata, createdAt: new Date() }, { session });

async function cancelAndRelease(order: Document, next: PaymentStatus, session: ClientSession) {
  const db = await getDb();
  const r = await db.collection("orders").updateOne({ _id: order._id, paymentStatus: { $ne: "PAID" } }, { $set: { orderStatus: "cancelled", paymentStatus: next, updatedAt: new Date() } }, { session });
  if (r.modifiedCount !== 1) return;
  await releaseUnique(order._id, undefined, session);
  for (const it of order.items) {
    const p = await db.collection("products").findOne({ _id: it.productId }, { session });
    if (p?.stockType === "quantity") await releaseQuantity(it.productId, it.quantity, order._id, session);
  }
}

async function finalizeOrder(order: Document, session: ClientSession) {
  const db = await getDb(); const now = new Date();
  for (const it of order.items) {
    const p = await db.collection("products").findOne({ _id: it.productId }, { session });
    if (!p) throw new Error("product missing");
    let status = "pending"; let stockItemIds: ObjectId[] = [];
    if (p.stockType === "quantity") {
      const inv = await db.collection("inventories").findOneAndUpdate({ productId: p._id, quantityReserved: { $gte: it.quantity } },
        { $inc: { quantityReserved: -it.quantity, quantityAvailable: -it.quantity, quantitySold: it.quantity }, $set: { updatedAt: now } }, { returnDocument: "before", session });
      if (!inv) throw new Error("reservation missing"); // aborts txn; payment stays pending for retry/admin
      await db.collection("stockMovements").insertOne({ productId: p._id, inventoryId: inv._id, movementType: "sale", quantity: it.quantity,
        previousBalance: inv.quantityAvailable, newBalance: inv.quantityAvailable - it.quantity, relatedOrderId: order._id, actorType: "system", actorId: null, reason: "payment verified", createdAt: now }, { session });
    } else if (p.stockType === "unique") {
      for (let i = 0; i < it.quantity; i++) {
        const claim = { $set: { status: "sold", soldToOrderId: order._id, updatedAt: now } };
        const u = (await db.collection("uniqueStock").findOneAndUpdate({ productId: p._id, status: "reserved", reservedForOrderId: order._id }, claim, { session }))
          ?? (await db.collection("uniqueStock").findOneAndUpdate({ productId: p._id, status: "available" }, claim, { session }));
        if (!u) { status = "review"; break; } // paid but out of codes: manual review, nothing lost
        stockItemIds.push(u._id);
        await db.collection("stockMovements").insertOne({ productId: p._id, inventoryId: null, movementType: "unique_assigned", quantity: 1, previousBalance: 0, newBalance: 0, relatedOrderId: order._id, actorType: "system", actorId: null, reason: "payment verified", createdAt: now }, { session });
      }
    } else status = "pending_manual";
    await db.collection("deliveries").insertOne({ orderId: order._id, productId: p._id, deliveryMode: p.deliveryMode, status, stockItemIds, assignedAdminId: null, deliveryReference: null, deliveredAt: null, createdAt: now, updatedAt: now }, { session });
  }
  await db.collection("orders").updateOne({ _id: order._id }, { $set: { orderStatus: "paid", paymentStatus: "PAID", deliveryStatus: "pending", updatedAt: now } }, { session });
}

export async function verifyPayment(paymentId: ObjectId, actor: { type: "system" | "admin"; id: string | null }) {
  const db = await getDb(); const now = new Date();
  const interval = cfg("PAYMENT_POLL_MIN_INTERVAL_SECONDS"); const expiryMin = cfg("PAYMENT_EXPIRY_MINUTES");
  // Claim + rate-limit: lock doubles as the minimum spacing between provider calls.
  const p = await db.collection("payments").findOneAndUpdate(
    { _id: paymentId, status: { $in: POLLABLE }, providerTransactionId: { $ne: null }, $or: [{ verifyLockUntil: null }, { verifyLockUntil: { $lt: now } }] },
    { $set: { verifyLockUntil: new Date(now.getTime() + interval * 1000), lastCheckedAt: now } }, { returnDocument: "after" });
  if (!p) return "skipped";
  const aid = actor.id ?? "system";
  let r: ProviderStatusResult;
  try { r = await getAdapter(p.provider).fetchStatus(p.providerTransactionId, { providerMeta: p.providerMeta, amount: p.amount, currency: p.currency, orderId: p.orderId }); }
  catch (e) { await audit("payment.verify_error", String(p._id), aid, { message: e instanceof Error ? e.message : "error" }); return "error"; }
  const order = await db.collection("orders").findOne({ _id: p.orderId });
  const bad = order ? (validateMatch({ providerTransactionId: p.providerTransactionId, orderId: p.orderId, amount: p.amount, currency: p.currency }, r) ?? r.mismatch ?? null) : "order missing";
  let next: PaymentStatus = bad ? "REVIEW" : r.status;
  if (!bad && POLLABLE.includes(next) && now.getTime() - p.createdAt.getTime() > expiryMin * 60000) next = "EXPIRED";
  if (next === p.status || !order || !canTransition(p.status, next)) return "unchanged";
  let won = false;
  const session = (await getClient()).startSession();
  try {
    await session.withTransaction(async () => {
      const u = await db.collection("payments").updateOne({ _id: p._id, status: { $in: POLLABLE } },
        { $set: { status: next, providerStatus: r.providerStatus, verificationState: bad ? "mismatch" : next === "PAID" ? "verified" : "unverified", verifiedAt: now, updatedAt: now } }, { session });
      if (u.modifiedCount !== 1) return; // another worker already moved it: idempotent no-op
      if (next === "PAID") { await finalizeOrder(order, session); won = true; }
      else if (next === "FAILED" || next === "EXPIRED") await cancelAndRelease(order, next, session);
      await audit("payment.status_change", String(p._id), aid, { from: p.status, to: next, mismatch: bad ?? null }, session);
    });
  } catch (e) { await audit("payment.finalize_error", String(p._id), aid, { message: e instanceof Error ? e.message : "error" }); return "error"; }
  finally { await session.endSession(); }
  if (won && order.deliveryPreference === "discord" && order.customer?.discord) {
    const ok = await notifyDiscord(String(order.customer.discord), `Your VampireMart order ${order.orderNumber} is confirmed. View your delivery at https://vampiremart.store/order-status`);
    await audit("discord.notify", String(p._id), "system", { ok });
  }
  return next;
}

/** Releases reservations for payments that never reached a provider (no transaction id) after the expiry window. */
export async function expireUnstarted() {
  const db = await getDb(); const cutoff = new Date(Date.now() - cfg("PAYMENT_EXPIRY_MINUTES") * 60000); let n = 0;
  const stale = await db.collection("payments").find({ status: "CREATED", providerTransactionId: null, createdAt: { $lt: cutoff } }).limit(50).toArray();
  for (const p of stale) {
    const session = (await getClient()).startSession();
    try {
      await session.withTransaction(async () => {
        const u = await db.collection("payments").updateOne({ _id: p._id, status: "CREATED" }, { $set: { status: "EXPIRED", updatedAt: new Date() } }, { session });
        if (u.modifiedCount !== 1) return;
        const order = await db.collection("orders").findOne({ _id: p.orderId }, { session });
        if (order) await cancelAndRelease(order, "EXPIRED", session);
        await audit("payment.expired_unstarted", String(p._id), "system", {}, session); n++;
      });
    } finally { await session.endSession(); }
  }
  return n;
}
