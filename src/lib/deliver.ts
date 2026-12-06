import { ObjectId } from "mongodb";
import { getDb } from "./mongodb";
import { decrypt } from "./crypto";
/** Only called for orders whose payment is PAID (server-verified). Codes are never logged. */
export async function revealForOrder(orderId: ObjectId) {
  const db = await getDb(); const out: { title: string; status: string; codes: string[] }[] = [];
  for (const d of await db.collection("deliveries").find({ orderId }).toArray()) {
    const p = await db.collection("products").findOne({ _id: d.productId }); let codes: string[] = []; let status = d.status as string;
    if (d.stockItemIds?.length && ["pending", "delivered"].includes(d.status)) {
      codes = (await db.collection("uniqueStock").find({ _id: { $in: d.stockItemIds } }).toArray()).map((i) => decrypt(i.encryptedValue));
      if (d.status === "pending") {
        const u = await db.collection("deliveries").updateOne({ _id: d._id, status: "pending" }, { $set: { status: "delivered", deliveredAt: new Date(), updatedAt: new Date() } });
        if (u.modifiedCount === 1) await db.collection("auditLogs").insertOne({ actorId: "system", action: "delivery.revealed", entityType: "delivery", entityId: String(d._id), metadata: {}, createdAt: new Date() });
        status = "delivered";
      }
    }
    out.push({ title: p?.title ?? "", status, codes });
  }
  if (out.length && out.every((d) => d.status === "delivered")) await db.collection("orders").updateOne({ _id: orderId }, { $set: { deliveryStatus: "delivered", updatedAt: new Date() } });
  return out;
}
