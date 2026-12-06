import { MongoMemoryReplSet } from "mongodb-memory-server";
export async function startDb() {
  const rs = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  process.env.MONGODB_URI = rs.getUri(); process.env.MONGODB_DB = "t" + Date.now();
  process.env.STOCK_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64"); process.env.SESSION_SECRET = "x".repeat(40);
  process.env.PAYMENT_POLL_MIN_INTERVAL_SECONDS = "1"; process.env.PAYMENT_EXPIRY_MINUTES = "30";
  return rs;
}
