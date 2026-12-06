import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { randomBytes } from "crypto";
import { z } from "zod";
import { getDb } from "@/lib/mongodb";
import { reserveQuantity, releaseQuantity, reserveUnique, releaseUnique } from "@/lib/inventory";
import { getAdapter, ProviderNotConfigured } from "@/lib/payments";

const body = z.object({
  customer: z.object({ name: z.string().min(1).max(100), email: z.string().email().toLowerCase(), discord: z.string().max(64).optional() }),
  deliveryPreference: z.enum(["website", "discord"]),
  provider: z.enum(["famgateway", "atlos"]),
  crypto: z.object({ assetCode: z.string().regex(/^[a-z0-9]{2,12}$/i), blockchainCode: z.string().regex(/^[a-z0-9]{2,12}$/i) }).optional(),
  items: z.array(z.object({ productId: z.string().regex(/^[a-f0-9]{24}$/), quantity: z.number().int().min(1).max(100) })).min(1).max(20),
});

export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { customer, items, provider, deliveryPreference, crypto } = parsed.data;
  if (provider === "atlos" && !crypto) return NextResponse.json({ error: "Choose a crypto asset and network" }, { status: 400 });
  const db = await getDb();
  const orderId = new ObjectId();
  const reserved: { id: ObjectId; qty: number }[] = [];
  try {
    const lines = [];
    let total = 0;
    for (const it of items) {
      const p = await db.collection("products").findOne({ _id: new ObjectId(it.productId), status: "published" });
      if (!p) throw new Error("Product unavailable");
      if (p.stockType === "quantity") {
        if (!(await reserveQuantity(p._id, it.quantity, orderId))) throw new Error(`Insufficient stock: ${p.title}`);
        reserved.push({ id: p._id, qty: it.quantity });
      } else if (p.stockType === "unique") {
        if (!(await reserveUnique(p._id, it.quantity, orderId))) throw new Error(`Insufficient stock: ${p.title}`);
      } else {
        const inv = await db.collection("inventories").findOne({ productId: p._id });
        if (!inv || inv.quantityAvailable < it.quantity) throw new Error(`Insufficient stock: ${p.title}`);
      }
      total += p.price * it.quantity; // price from DB only
      lines.push({ productId: p._id, title: p.title, unitPrice: p.price, quantity: it.quantity });
    }
    const now = new Date();
    const orderNumber = "VM-" + randomBytes(5).toString("hex").toUpperCase();
    await db.collection("orders").insertOne({ _id: orderId, orderNumber,
      customer, deliveryPreference, items: lines, subtotal: total, total, currency: "INR",
      orderStatus: "awaiting_payment", paymentStatus: "CREATED", deliveryStatus: "not_started", createdAt: now, updatedAt: now });
    await db.collection("payments").insertOne({ orderId, provider, amount: total, currency: "INR", providerTransactionId: null,
      status: "CREATED", verificationState: "unverified", idempotencyKey: orderId.toHexString(), createdAt: now, updatedAt: now });
    let paymentUrl: string | null = null; let note: string | undefined;
    try {
      const r = await getAdapter(provider).createPayment({ orderId: orderId.toHexString(), amount: total, currency: "INR", customerEmail: customer.email, customerName: customer.name, crypto });
      await db.collection("payments").updateOne({ orderId }, { $set: { providerTransactionId: r.providerTransactionId, providerMeta: r.meta ?? null, status: "PENDING", updatedAt: new Date() } });
      paymentUrl = r.redirectUrl ?? null;
    } catch (e) {
      if (!(e instanceof ProviderNotConfigured)) {
        await db.collection("payments").updateOne({ orderId }, { $set: { status: "FAILED", updatedAt: new Date() } });
        await db.collection("orders").updateOne({ _id: orderId }, { $set: { orderStatus: "cancelled", paymentStatus: "FAILED" } });
        for (const r of reserved) await releaseQuantity(r.id, r.qty, orderId);
        await releaseUnique(orderId);
        reserved.length = 0;
        return NextResponse.json({ error: "Payment provider error" }, { status: 502 });
      }
      note = "Payment provider not implemented";
    }
    return NextResponse.json({ orderId: orderId.toHexString(), orderNumber, paymentUrl, note }, { status: 201 });
  } catch (e) {
    for (const r of reserved) await releaseQuantity(r.id, r.qty, orderId);
        await releaseUnique(orderId);
    return NextResponse.json({ error: e instanceof Error ? e.message : "Checkout failed" }, { status: 409 });
  }
}
