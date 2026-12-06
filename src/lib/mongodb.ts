import { MongoClient } from "mongodb";
import { env } from "./env";
const g = globalThis as unknown as { _mc?: Promise<MongoClient> };
export async function getDb() {
  const e = env();
  g._mc ??= new MongoClient(e.MONGODB_URI).connect();
  return (await g._mc).db(e.MONGODB_DB);
}
export const getClient = async () => { await getDb(); return g._mc!; };
