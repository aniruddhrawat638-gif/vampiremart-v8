import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { getDb } from "@/lib/mongodb";
import { verifyPayment, expireUnstarted } from "@/lib/payments/verify";
import { POLLABLE } from "@/lib/payments/transitions";
// Called by a scheduler you configure (e.g. cron) with `Authorization: Bearer $CRON_SECRET`. No webhooks.
async function run(req: Request) {
  const secret = process.env.CRON_SECRET ?? ""; const got = req.headers.get("authorization") ?? "";
  const a = Buffer.from(got), b = Buffer.from(`Bearer ${secret}`);
  if (!secret || a.length !== b.length || !timingSafeEqual(a, b)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const batch = Number(process.env.PAYMENT_POLL_BATCH);
  if (!(batch > 0)) return NextResponse.json({ error: "PAYMENT_POLL_BATCH not configured" }, { status: 500 });
  const due = await (await getDb()).collection("payments").find({ status: { $in: POLLABLE }, providerTransactionId: { $ne: null } }).sort({ lastCheckedAt: 1 }).limit(batch).toArray();
  const results: Record<string, number> = {};
  for (const p of due) { const r = await verifyPayment(p._id, { type: "system", id: null }); results[r] = (results[r] ?? 0) + 1; }
  const expired = await expireUnstarted();
  return NextResponse.json({ checked: due.length, results, expired });
}
export const GET = run; export const POST = run;
