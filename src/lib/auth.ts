import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { env } from "./env";
import { getDb } from "./mongodb";
const secret = () => new TextEncoder().encode(env().SESSION_SECRET);
export const hashPassword = (p: string) => bcrypt.hash(p, 12);
export async function login(email: string, password: string) {
  const db = await getDb();
  const admin = await db.collection("admins").findOne({ email: email.toLowerCase(), status: "active" });
  const ok = await bcrypt.compare(password, admin?.passwordHash ?? "$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvali");
  if (!admin || !ok) return false;
  const token = await new SignJWT({ role: admin.role }).setProtectedHeader({ alg: "HS256" })
    .setSubject(String(admin._id)).setExpirationTime("8h").sign(secret());
  cookies().set("vm_admin", token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 28800 });
  await db.collection("admins").updateOne({ _id: admin._id }, { $set: { lastLoginAt: new Date() } });
  return true;
}
export async function requireAdmin(roles: string[] = ["owner", "admin"]) {
  const t = cookies().get("vm_admin")?.value;
  if (!t) throw new Response("Unauthorized", { status: 401 });
  try {
    const { payload } = await jwtVerify(t, secret());
    if (!roles.includes(payload.role as string)) throw 0;
    return { id: payload.sub as string, role: payload.role as string };
  } catch { throw new Response("Forbidden", { status: 403 }); }
}
