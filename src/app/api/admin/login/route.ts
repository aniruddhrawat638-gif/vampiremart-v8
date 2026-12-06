import { NextResponse } from "next/server";
import { z } from "zod";
import { login } from "@/lib/auth";
const hits = new Map<string, { n: number; t: number }>();
export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "x";
  const h = hits.get(ip); const now = Date.now();
  if (h && now - h.t < 900000 && h.n >= 5) return NextResponse.json({ error: "Too many attempts" }, { status: 429 });
  const b = z.object({ email: z.string().email(), password: z.string().min(1) }).safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: "Invalid" }, { status: 400 });
  if (!(await login(b.data.email, b.data.password))) { hits.set(ip, { n: (h && now - h.t < 900000 ? h.n : 0) + 1, t: h && now - h.t < 900000 ? h.t : now }); return NextResponse.json({ error: "Invalid credentials" }, { status: 401 }); }
  hits.delete(ip);
  return NextResponse.json({ ok: true });
}
