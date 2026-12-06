"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { Document, ObjectId } from "mongodb";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getClient, getDb } from "@/lib/mongodb";
import { encrypt, hmac } from "@/lib/crypto";
import { parseStockCsv } from "@/lib/csv";
import { releaseQuantity, releaseUnique } from "@/lib/inventory";
import { PAGE_SLUGS } from "@/lib/pages";

const admin = () => requireAdmin().catch(() => redirect("/admin/login"));
const oid = (v: FormDataEntryValue | null) => { const s = String(v ?? ""); if (!/^[a-f0-9]{24}$/.test(s)) throw new Error("Bad id"); return new ObjectId(s); };
const audit = async (actorId: string, action: string, entityType: string, entityId: string, metadata: Document = {}) =>
  (await getDb()).collection("auditLogs").insertOne({ actorId, action, entityType, entityId, metadata, createdAt: new Date() });
const opt = (v: unknown) => (v === "" || v == null ? undefined : v);
const prod = z.object({
  title: z.string().min(1).max(120), description: z.string().max(5000), category: z.string().min(1).max(60),
  price: z.coerce.number().positive().max(1e7), compareAtPrice: z.preprocess(opt, z.coerce.number().positive().optional()),
  images: z.string().transform((s) => s.split("\n").map((x) => x.trim()).filter(Boolean)).pipe(z.array(z.string().url().startsWith("https://")).max(10)),
  deliveryMode: z.enum(["website", "discord", "manual"]), status: z.enum(["draft", "published", "archived"]),
  stockVisibility: z.enum(["status", "exact"]), featured: z.preprocess((v) => v === "on", z.boolean()),
});

export async function logout() { cookies().delete("vm_admin"); redirect("/admin/login"); }

export async function createProduct(fd: FormData) {
  const a = await admin(); const db = await getDb();
  const raw = Object.fromEntries(fd);
  const d = prod.extend({ stockType: z.enum(["quantity", "unique", "manual"]), quantity: z.coerce.number().int().min(0).max(1e6).default(0), lowStockThreshold: z.coerce.number().int().min(0).default(5) }).parse(raw);
  const { quantity, lowStockThreshold, ...p } = d; const now = new Date();
  const slug = p.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Math.random().toString(36).slice(2, 6);
  const r = await db.collection("products").insertOne({ ...p, slug, createdAt: now, updatedAt: now });
  const q = p.stockType === "unique" ? 0 : quantity;
  await db.collection("inventories").insertOne({ productId: r.insertedId, stockType: p.stockType, quantityAvailable: q, quantityReserved: 0, quantitySold: 0, lowStockThreshold, updatedAt: now });
  if (q > 0) await db.collection("stockMovements").insertOne({ productId: r.insertedId, movementType: "initial", quantity: q, previousBalance: 0, newBalance: q, relatedOrderId: null, actorType: "admin", actorId: a.id, reason: "product created", createdAt: now });
  await audit(a.id, "product.create", "product", String(r.insertedId));
  revalidatePath("/admin/products"); revalidatePath("/products");
}
export async function updateProduct(fd: FormData) {
  const a = await admin(); const id = oid(fd.get("id")); const p = prod.parse(Object.fromEntries(fd));
  const set: Document = { ...p, updatedAt: new Date() }; if (p.compareAtPrice === undefined) { delete set.compareAtPrice; }
  await (await getDb()).collection("products").updateOne({ _id: id }, { $set: set, ...(p.compareAtPrice === undefined ? { $unset: { compareAtPrice: "" } } : {}) });
  await audit(a.id, "product.update", "product", String(id), { status: p.status });
  revalidatePath("/admin/products"); revalidatePath("/products");
}
export async function adjustStock(fd: FormData) {
  const a = await admin(); const db = await getDb(); const productId = oid(fd.get("productId"));
  const n = z.coerce.number().int().positive().max(1e6).parse(fd.get("amount")); const dir = fd.get("dir") === "remove" ? -1 : 1;
  const reason = String(fd.get("reason") ?? "").slice(0, 200) || "manual adjustment";
  const filter: Document = dir === 1 ? { productId } : { productId, $expr: { $gte: [{ $subtract: ["$quantityAvailable", "$quantityReserved"] }, n] } };
  const inv = await db.collection("inventories").findOneAndUpdate(filter, { $inc: { quantityAvailable: dir * n }, $set: { updatedAt: new Date() } }, { returnDocument: "before" });
  if (!inv) throw new Error("Cannot remove more than the unreserved stock");
  await db.collection("stockMovements").insertOne({ productId, inventoryId: inv._id, movementType: dir === 1 ? "add" : "remove", quantity: n, previousBalance: inv.quantityAvailable, newBalance: inv.quantityAvailable + dir * n, relatedOrderId: null, actorType: "admin", actorId: a.id, reason, createdAt: new Date() });
  await audit(a.id, "inventory.adjust", "product", String(productId), { dir, n });
  revalidatePath("/admin/inventory");
}
export async function setThreshold(fd: FormData) {
  const a = await admin(); const productId = oid(fd.get("productId")); const t = z.coerce.number().int().min(0).parse(fd.get("threshold"));
  await (await getDb()).collection("inventories").updateOne({ productId }, { $set: { lowStockThreshold: t, updatedAt: new Date() } });
  await audit(a.id, "inventory.threshold", "product", String(productId), { t }); revalidatePath("/admin/inventory");
}
type Prepared = { enc: string; hash: string; deliveryMode: string };
async function insertCodes(productId: ObjectId, rows: Prepared[], adminId: string) {
  const db = await getDb(); const now = new Date(); let inserted = 0;
  const before = await db.collection("uniqueStock").countDocuments({ productId, status: "available" });
  try {
    inserted = (await db.collection("uniqueStock").insertMany(rows.map((x) => ({ productId, encryptedValue: x.enc, codeHash: x.hash, status: "available", deliveryMode: x.deliveryMode, reservedForOrderId: null, reservedUntil: null, soldToOrderId: null, createdAt: now, updatedAt: now })), { ordered: false })).insertedCount;
  } catch (e) { if ((e as { code?: number }).code !== 11000) throw e; inserted = (e as { insertedCount?: number }).insertedCount ?? 0; }
  if (inserted) await db.collection("stockMovements").insertOne({ productId, inventoryId: null, movementType: "unique_added", quantity: inserted, previousBalance: before, newBalance: before + inserted, relatedOrderId: null, actorType: "admin", actorId: adminId, reason: "codes added", createdAt: now });
  await audit(adminId, "inventory.codes_added", "product", String(productId), { inserted });
  return inserted;
}
const prep = (code: string, deliveryMode = "website"): Prepared => ({ enc: encrypt(code), hash: hmac(code), deliveryMode });
async function uniqueProduct(id: ObjectId) { const p = await (await getDb()).collection("products").findOne({ _id: id }); if (p?.stockType !== "unique") throw new Error("Product is not unique-stock"); }
export async function addUniqueCodes(fd: FormData) {
  const a = await admin(); const productId = oid(fd.get("productId")); await uniqueProduct(productId);
  const codes = [...new Set(String(fd.get("codes") ?? "").split("\n").map((x) => x.trim()).filter((x) => x && x.length <= 500))].slice(0, 5000);
  if (codes.length) await insertCodes(productId, codes.map((c) => prep(c)), a.id);
  revalidatePath("/admin/inventory");
}
export async function previewImport(fd: FormData) {
  const a = await admin(); const productId = oid(fd.get("productId")); await uniqueProduct(productId);
  const f = fd.get("file"); if (!(f instanceof File) || f.size === 0 || f.size > 1_000_000) throw new Error("Upload a CSV under 1 MB");
  const { rows, errors } = parseStockCsv(await f.text()); const db = await getDb();
  const seen = new Set<string>(); const dup: number[] = []; const good: (Prepared & { line: number })[] = [];
  const hashes = rows.map((r) => hmac(r.code));
  const existing = new Set((await db.collection("uniqueStock").find({ productId, codeHash: { $in: hashes } }).project({ codeHash: 1 }).toArray()).map((x) => x.codeHash));
  rows.forEach((r, i) => { if (seen.has(hashes[i]) || existing.has(hashes[i])) dup.push(r.line); else { seen.add(hashes[i]); good.push({ ...prep(r.code, r.deliveryMode), hash: hashes[i], line: r.line }); } });
  const r = await db.collection("imports").insertOne({ productId, adminId: a.id, rows: good, errors, duplicates: dup, createdAt: new Date() });
  redirect(`/admin/inventory/import/${r.insertedId}`);
}
export async function commitImport(fd: FormData) {
  const a = await admin(); const db = await getDb(); const id = oid(fd.get("id"));
  const imp = await db.collection("imports").findOneAndDelete({ _id: id });
  if (!imp) throw new Error("Import expired or already processed");
  if (imp.rows.length) await insertCodes(imp.productId, imp.rows, a.id);
  revalidatePath("/admin/inventory"); redirect("/admin/inventory");
}
export async function cancelImport(fd: FormData) { await admin(); await (await getDb()).collection("imports").deleteOne({ _id: oid(fd.get("id")) }); redirect("/admin/inventory"); }

export async function addNote(fd: FormData) {
  const a = await admin(); const id = oid(fd.get("orderId")); const text = String(fd.get("text") ?? "").trim().slice(0, 1000); if (!text) return;
  await (await getDb()).collection("orders").updateOne({ _id: id }, { $push: { internalNotes: { adminId: a.id, text, at: new Date() } } } as Document);
  await audit(a.id, "order.note", "order", String(id)); revalidatePath(`/admin/orders/${id}`);
}
export async function assignFulfilment(fd: FormData) {
  const a = await admin(); const id = oid(fd.get("deliveryId")); const db = await getDb();
  const d = await db.collection("deliveries").findOneAndUpdate({ _id: id, status: { $in: ["pending", "pending_manual", "review"] } }, { $set: { assignedAdminId: a.id, status: "in_progress", updatedAt: new Date() } });
  if (d) { await audit(a.id, "delivery.assign", "delivery", String(id)); revalidatePath(`/admin/orders/${d.orderId}`); }
}
export async function completeDelivery(fd: FormData) {
  const a = await admin(); const db = await getDb(); const id = oid(fd.get("deliveryId")); const ref = String(fd.get("reference") ?? "").slice(0, 200);
  const d = await db.collection("deliveries").findOne({ _id: id }); if (!d) throw new Error("Not found");
  const o = await db.collection("orders").findOne({ _id: d.orderId }); if (o?.paymentStatus !== "PAID") throw new Error("Order is not verified paid");
  await db.collection("deliveries").updateOne({ _id: id }, { $set: { status: "delivered", deliveryReference: ref, deliveredAt: new Date(), updatedAt: new Date() } });
  if (!(await db.collection("deliveries").countDocuments({ orderId: d.orderId, status: { $ne: "delivered" } }))) await db.collection("orders").updateOne({ _id: d.orderId }, { $set: { deliveryStatus: "delivered", updatedAt: new Date() } });
  await audit(a.id, "delivery.complete", "delivery", String(id)); revalidatePath(`/admin/orders/${d.orderId}`);
}
export async function cancelOrder(fd: FormData) {
  const a = await admin(); const id = oid(fd.get("orderId")); const db = await getDb(); const session = (await getClient()).startSession();
  try {
    await session.withTransaction(async () => {
      const pay = await db.collection("payments").updateOne({ orderId: id, status: "CREATED" }, { $set: { status: "FAILED", updatedAt: new Date() } }, { session });
      if (pay.modifiedCount !== 1) throw new Error("Only orders whose payment never reached a provider can be cancelled here");
      const o = await db.collection("orders").findOneAndUpdate({ _id: id, orderStatus: "awaiting_payment" }, { $set: { orderStatus: "cancelled", paymentStatus: "FAILED", updatedAt: new Date() } }, { session });
      if (!o) throw new Error("Order not eligible");
      await releaseUnique(id, undefined, session);
      for (const it of o.items) { const p = await db.collection("products").findOne({ _id: it.productId }, { session }); if (p?.stockType === "quantity") await releaseQuantity(it.productId, it.quantity, id, session); }
    });
  } finally { await session.endSession(); }
  await audit(a.id, "order.cancel", "order", String(id)); revalidatePath(`/admin/orders/${id}`);
}
export async function savePage(fd: FormData) {
  const a = await admin(); const slug = String(fd.get("slug"));
  if (!(PAGE_SLUGS as readonly string[]).includes(slug)) throw new Error("Bad page");
  await (await getDb()).collection("pages").updateOne({ _id: slug as never }, { $set: { title: String(fd.get("title") ?? "").slice(0, 120), body: String(fd.get("body") ?? "").slice(0, 20000), updatedAt: new Date() } }, { upsert: true });
  await audit(a.id, "page.update", "page", slug); revalidatePath(`/${slug}`);
}

export async function requestRefund(fd: FormData) {
  const a = await admin(); const db = await getDb(); const id = oid(fd.get("paymentId"));
  const p = await db.collection("payments").findOneAndUpdate({ _id: id, status: "PAID" }, { $set: { status: "REFUND_PENDING", updatedAt: new Date() } });
  if (!p) throw new Error("Only PAID payments can enter refund");
  await db.collection("orders").updateOne({ _id: p.orderId }, { $set: { paymentStatus: "REFUND_PENDING", updatedAt: new Date() } });
  await audit(a.id, "payment.refund_requested", "payment", String(id), { reason: String(fd.get("reason") ?? "").slice(0, 300) }); revalidatePath(`/admin/orders/${p.orderId}`);
}
/** Records that you refunded the customer OUTSIDE this system (no provider refund API is called). */
export async function markRefunded(fd: FormData) {
  const a = await admin(); const db = await getDb(); const id = oid(fd.get("paymentId"));
  const p = await db.collection("payments").findOneAndUpdate({ _id: id, status: "REFUND_PENDING" }, { $set: { status: "REFUNDED", refundReference: String(fd.get("reference") ?? "").slice(0, 200), updatedAt: new Date() } });
  if (!p) throw new Error("Payment is not awaiting refund");
  await db.collection("orders").updateOne({ _id: p.orderId }, { $set: { paymentStatus: "REFUNDED", orderStatus: "refunded", updatedAt: new Date() } });
  await audit(a.id, "payment.refunded", "payment", String(id)); revalidatePath(`/admin/orders/${p.orderId}`);
}
