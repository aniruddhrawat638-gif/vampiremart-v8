import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
const base = z.object({ title: z.string().min(1).max(120), description: z.string().max(5000).default(""), category: z.string().max(60).default("general"),
  price: z.number().positive().max(10000000), compareAtPrice: z.number().positive().optional(), images: z.array(z.string().url()).max(10).default([]),
  stockType: z.enum(["quantity", "unique", "manual"]), deliveryMode: z.enum(["website", "discord", "manual"]).default("website"),
  status: z.enum(["draft", "published", "archived"]).default("draft"), featured: z.boolean().default(false), quantity: z.number().int().min(0).default(0), lowStockThreshold: z.number().int().min(0).default(5) });
const guard = async () => { try { return await requireAdmin(); } catch (r) { return r as Response; } };
export async function GET() {
  const a = await guard(); if (a instanceof Response) return a;
  return NextResponse.json(await (await getDb()).collection("products").find().sort({ createdAt: -1 }).limit(200).toArray());
}
export async function POST(req: Request) {
  const a = await guard(); if (a instanceof Response) return a;
  const p = base.safeParse(await req.json().catch(() => null)); if (!p.success) return NextResponse.json({ error: p.error.flatten() }, { status: 400 });
  const { quantity, lowStockThreshold, ...prod } = p.data; const db = await getDb(); const now = new Date();
  const slug = prod.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Math.random().toString(36).slice(2, 6);
  const r = await db.collection("products").insertOne({ ...prod, slug, stockVisibility: "status", createdAt: now, updatedAt: now });
  await db.collection("inventories").insertOne({ productId: r.insertedId, stockType: prod.stockType, quantityAvailable: quantity, quantityReserved: 0, quantitySold: 0, lowStockThreshold, updatedAt: now });
  if (quantity > 0) await db.collection("stockMovements").insertOne({ productId: r.insertedId, movementType: "initial", quantity, previousBalance: 0, newBalance: quantity, relatedOrderId: null, actorType: "admin", actorId: a.id, reason: "product created", createdAt: now });
  await db.collection("auditLogs").insertOne({ actorId: a.id, action: "product.create", entityType: "product", entityId: String(r.insertedId), metadata: {}, createdAt: now });
  return NextResponse.json({ id: r.insertedId }, { status: 201 });
}
export async function PATCH(req: Request) {
  const a = await guard(); if (a instanceof Response) return a;
  const p = base.partial().omit({ quantity: true, lowStockThreshold: true, stockType: true }).extend({ id: z.string().regex(/^[a-f0-9]{24}$/) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: p.error.flatten() }, { status: 400 });
  const { id, ...set } = p.data; const db = await getDb();
  await db.collection("products").updateOne({ _id: new ObjectId(id) }, { $set: { ...set, updatedAt: new Date() } });
  await db.collection("auditLogs").insertOne({ actorId: a.id, action: "product.update", entityType: "product", entityId: id, metadata: {}, createdAt: new Date() });
  return NextResponse.json({ ok: true });
}
