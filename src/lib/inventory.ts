import { ClientSession, Document, ObjectId } from "mongodb";
import { getDb } from "./mongodb";
// Atomic: only succeeds if (available - reserved) >= qty. Appends a stock movement.
export async function reserveQuantity(productId: ObjectId, qty: number, orderId: ObjectId, session?: ClientSession) {
  const db = await getDb();
  const inv = await db.collection("inventories").findOneAndUpdate(
    { productId, stockType: "quantity", $expr: { $gte: [{ $subtract: ["$quantityAvailable", "$quantityReserved"] }, qty] } },
    { $inc: { quantityReserved: qty }, $set: { updatedAt: new Date() } },
    { returnDocument: "before", session });
  if (!inv) return false;
  await db.collection("stockMovements").insertOne({
    productId, inventoryId: inv._id, movementType: "reserve", quantity: qty,
    previousBalance: inv.quantityAvailable - inv.quantityReserved,
    newBalance: inv.quantityAvailable - inv.quantityReserved - qty,
    relatedOrderId: orderId, actorType: "system", actorId: null, reason: "checkout", createdAt: new Date() }, { session });
  return true;
}
export async function releaseQuantity(productId: ObjectId, qty: number, orderId: ObjectId, session?: ClientSession) {
  const db = await getDb();
  const inv = await db.collection("inventories").findOneAndUpdate(
    { productId, quantityReserved: { $gte: qty } },
    { $inc: { quantityReserved: -qty }, $set: { updatedAt: new Date() } }, { returnDocument: "before", session });
  if (!inv) return;
  await db.collection("stockMovements").insertOne({
    productId, inventoryId: inv._id, movementType: "release", quantity: qty,
    previousBalance: inv.quantityAvailable - inv.quantityReserved,
    newBalance: inv.quantityAvailable - inv.quantityReserved + qty,
    relatedOrderId: orderId, actorType: "system", actorId: null, reason: "release", createdAt: new Date() }, { session });
}
export async function releaseUnique(orderId: ObjectId, productId?: ObjectId, session?: ClientSession) {
  const db = await getDb(); const f: Document = { reservedForOrderId: orderId, status: "reserved" }; if (productId) f.productId = productId;
  let total = 0;
  for (const pid of await db.collection("uniqueStock").distinct("productId", f, { session })) {
    const r = await db.collection("uniqueStock").updateMany({ ...f, productId: pid }, { $set: { status: "available", reservedForOrderId: null, reservedUntil: null, updatedAt: new Date() } }, { session });
    if (r.modifiedCount > 0) { total += r.modifiedCount; await db.collection("stockMovements").insertOne({ productId: pid, inventoryId: null, movementType: "unique_released", quantity: r.modifiedCount, previousBalance: 0, newBalance: 0, relatedOrderId: orderId, actorType: "system", actorId: null, reason: "release", createdAt: new Date() }, { session }); }
  }
  return total;
}
/** Claims `qty` specific codes for the order. All-or-nothing. */
export async function reserveUnique(productId: ObjectId, qty: number, orderId: ObjectId) {
  const db = await getDb(); const mins = Number(process.env.PAYMENT_EXPIRY_MINUTES); const until = mins > 0 ? new Date(Date.now() + mins * 60000) : null; let got = 0;
  for (let i = 0; i < qty; i++) {
    const r = await db.collection("uniqueStock").findOneAndUpdate({ productId, status: "available" }, { $set: { status: "reserved", reservedForOrderId: orderId, reservedUntil: until, updatedAt: new Date() } });
    if (!r) break; got++;
  }
  if (got < qty) { await releaseUnique(orderId, productId); return false; }
  await db.collection("stockMovements").insertOne({ productId, inventoryId: null, movementType: "unique_reserved", quantity: qty, previousBalance: 0, newBalance: 0, relatedOrderId: orderId, actorType: "system", actorId: null, reason: "checkout", createdAt: new Date() });
  return true;
}
