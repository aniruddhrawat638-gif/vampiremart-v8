import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { ObjectId, Db } from "mongodb";
import { startDb } from "./helpers";
let rs: Awaited<ReturnType<typeof startDb>>; let db: Db; let POST: typeof import("../src/app/api/checkout/route").POST;
beforeAll(async () => { rs = await startDb(); db = await (await import("../src/lib/mongodb")).getDb(); ({ POST } = await import("../src/app/api/checkout/route")); });
afterAll(async () => { await (await (await import("../src/lib/mongodb")).getClient()).close(); await rs.stop(); });
const req = (b: unknown) => new Request("http://localhost/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
async function product(stockType: "quantity" | "unique", qty: number, status = "published") {
  const _id = new ObjectId();
  await db.collection("products").insertOne({ _id, title: "P", slug: "p" + _id, price: 100, status, stockType, deliveryMode: "website" });
  if (stockType === "quantity") await db.collection("inventories").insertOne({ productId: _id, stockType, quantityAvailable: qty, quantityReserved: 0, quantitySold: 0, lowStockThreshold: 1 });
  else await db.collection("uniqueStock").insertMany(Array.from({ length: qty }, (_, i) => ({ productId: _id, status: "available", encryptedValue: "x", codeHash: _id + "h" + i })));
  return _id;
}
const body = (items: { id: ObjectId; q: number }[]) => ({ customer: { name: "A", email: "A@B.com" }, deliveryPreference: "website", provider: "famgateway", items: items.map((i) => ({ productId: String(i.id), quantity: i.q, price: 1 })) });
describe("checkout", () => {
  it("uses the server price, lowercases email and reserves stock", async () => {
    const id = await product("quantity", 3); const res = await POST(req(body([{ id, q: 2 }]))); expect(res.status).toBe(201);
    const o = await db.collection("orders").findOne({ orderNumber: (await res.json()).orderNumber });
    expect(o?.total).toBe(200); expect(o?.customer.email).toBe("a@b.com"); expect(o?.paymentStatus).toBe("CREATED");
    expect((await db.collection("inventories").findOne({ productId: id }))?.quantityReserved).toBe(2);
  });
  it("rejects over-stock without reserving", async () => {
    const id = await product("quantity", 3); expect((await POST(req(body([{ id, q: 5 }])))).status).toBe(409);
    expect((await db.collection("inventories").findOne({ productId: id }))?.quantityReserved).toBe(0);
  });
  it("rejects unpublished products", async () => { const id = await product("quantity", 3, "draft"); expect((await POST(req(body([{ id, q: 1 }])))).status).toBe(409); });
  it("rolls back partial reservations on multi-item failure", async () => {
    const a = await product("quantity", 3), b = await product("quantity", 1);
    expect((await POST(req(body([{ id: a, q: 2 }, { id: b, q: 2 }])))).status).toBe(409);
    expect((await db.collection("inventories").findOne({ productId: a }))?.quantityReserved).toBe(0);
  });
  it("reserves specific unique codes at checkout", async () => {
    const id = await product("unique", 2); expect((await POST(req(body([{ id, q: 2 }])))).status).toBe(201);
    expect(await db.collection("uniqueStock").countDocuments({ productId: id, status: "reserved" })).toBe(2);
    expect((await POST(req(body([{ id, q: 1 }])))).status).toBe(409);
  });
  it("rejects invalid input", async () => { expect((await POST(req({ items: [] }))).status).toBe(400); });
});
