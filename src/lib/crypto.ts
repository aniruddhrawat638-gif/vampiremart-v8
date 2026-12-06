import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "crypto";
import { env } from "./env";
const key = () => Buffer.from(env().STOCK_ENCRYPTION_KEY, "base64");
export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
}
export function decrypt(payload: string): string {
  const [iv, tag, enc] = payload.split(".").map((p) => Buffer.from(p, "base64"));
  const d = createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}
/** Deterministic keyed hash used only to detect duplicate codes without storing plaintext. */
export const hmac = (code: string) => createHmac("sha256", key()).update(code).digest("hex");
