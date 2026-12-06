import { getDb, getClient } from "../src/lib/mongodb";
(async () => {
  const db = await getDb();
  await db.collection("products").createIndexes([{ key: { slug: 1 }, unique: true }, { key: { status: 1, createdAt: -1 } }]);
  await db.collection("inventories").createIndex({ productId: 1 }, { unique: true });
  await db.collection("uniqueStock").createIndexes([{ key: { productId: 1, status: 1 } }, { key: { encryptedValue: 1 } }]);
  await db.collection("stockMovements").createIndex({ productId: 1, createdAt: -1 });
  await db.collection("orders").createIndexes([{ key: { orderNumber: 1 }, unique: true }, { key: { "customer.email": 1 } }, { key: { orderStatus: 1, createdAt: -1 } }]);
  await db.collection("payments").createIndexes([{ key: { orderId: 1 } }, { key: { idempotencyKey: 1 }, unique: true }, { key: { providerTransactionId: 1 }, sparse: true }]);
  await db.collection("admins").createIndex({ email: 1 }, { unique: true });
  await db.collection("uniqueStock").createIndex({ productId: 1, codeHash: 1 }, { unique: true });
  await db.collection("imports").createIndex({ createdAt: 1 }, { expireAfterSeconds: 86400 });
  await db.collection("auditLogs").createIndex({ createdAt: -1 });
  console.log("Indexes ready");
  await (await getClient()).close();
})();
