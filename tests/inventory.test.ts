import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { ObjectId, Db } from "mongodb";
import { startDb } from "./helpers";
let rs: Awaited<ReturnType<typeof startDb>>; let db: Db; let inv: typeof import("../src/lib/inventory");
beforeAll(async () => { rs = await startDb(); db = await (await import("../src/lib/mongodb")).getDb(); inv = await import("../src/lib/inventory"); });
afterAll(async () => { await (await (await import("../src/lib/mongodb")).getClient()).close(); await rs.stop(); });
const seed = async (n: number) => { const productId = new ObjectId(); await db.collection("inventories").insertOne({ productId, stockType: "quantity", quantityAvailable: n, quantityReserved: 0, quantitySold: 0, lowStockThreshold: 1 }); return productId; };
describe("quantity reservation", () => {
  it("never oversells under concurrency", async () => {
    const p = await seed(5);
    const r = await Promise.all(Array.from({ length: 10 }, () => inv.reserveQuantity(p, 1, new ObjectId())));
    expect(r.filter(Boolean)).toHaveLength(5);
    expect((await db.collection("inventories").findOne({ productId: p }))?.quantityReserved).toBe(5);
    expect(await db.collection("stockMovements").countDocuments({ productId: p, movementType: "reserve" })).toBe(5);
  });
  it("releases reservations and records a movement", async () => {
    const p = await seed(3); const o = new ObjectId();
    expect(await inv.reserveQuantity(p, 2, o)).toBe(true); await inv.releaseQuantity(p, 2, o);
    expect((await db.collection("inventories").findOne({ productId: p }))?.quantityReserved).toBe(0);
    expect(await db.collection("stockMovements").countDocuments({ productId: p, movementType: "release" })).toBe(1);
  });
  it("rejects reservation above available", async () => { const p = await seed(1); expect(await inv.reserveQuantity(p, 2, new ObjectId())).toBe(false); });
});
describe("unique reservation", () => {
  it("is all-or-nothing and releasable", async () => {
    const p = new ObjectId(); const o = new ObjectId();
    await db.collection("uniqueStock").insertMany([0, 1].map((i) => ({ productId: p, status: "available", encryptedValue: "x", codeHash: "h" + i })));
    expect(await inv.reserveUnique(p, 3, o)).toBe(false);
    expect(await db.collection("uniqueStock").countDocuments({ productId: p, status: "available" })).toBe(2);
    expect(await inv.reserveUnique(p, 2, o)).toBe(true);
    expect(await inv.releaseUnique(o)).toBe(2);
    expect(await db.collection("uniqueStock").countDocuments({ productId: p, status: "available" })).toBe(2);
  });
});
