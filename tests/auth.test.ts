import { describe, it, expect, vi } from "vitest";
import { SignJWT } from "jose";
const jar = vi.hoisted(() => ({ token: "" }));
vi.mock("next/headers", () => ({ cookies: () => ({ get: () => (jar.token ? { value: jar.token } : undefined), set() {}, delete() {} }) }));
process.env.MONGODB_URI = "mongodb://localhost/x"; process.env.MONGODB_DB = "x"; process.env.STOCK_ENCRYPTION_KEY = Buffer.alloc(32, 1).toString("base64"); process.env.SESSION_SECRET = "s".repeat(40);
const sign = (secret: string, role: string) => new SignJWT({ role }).setProtectedHeader({ alg: "HS256" }).setSubject("a1").setExpirationTime("1h").sign(new TextEncoder().encode(secret));
describe("requireAdmin", () => {
  it("rejects missing cookie with 401", async () => { jar.token = ""; const { requireAdmin } = await import("../src/lib/auth"); await expect(requireAdmin()).rejects.toMatchObject({ status: 401 }); });
  it("accepts a valid admin token", async () => { jar.token = await sign("s".repeat(40), "owner"); const { requireAdmin } = await import("../src/lib/auth"); await expect(requireAdmin()).resolves.toMatchObject({ id: "a1", role: "owner" }); });
  it("rejects wrong role with 403", async () => { jar.token = await sign("s".repeat(40), "viewer"); const { requireAdmin } = await import("../src/lib/auth"); await expect(requireAdmin()).rejects.toMatchObject({ status: 403 }); });
  it("rejects a token signed with another secret", async () => { jar.token = await sign("z".repeat(40), "owner"); const { requireAdmin } = await import("../src/lib/auth"); await expect(requireAdmin()).rejects.toMatchObject({ status: 403 }); });
});
