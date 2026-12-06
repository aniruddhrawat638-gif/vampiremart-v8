import RevenueChart from "@/components/admin/RevenueChart";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
export const dynamic = "force-dynamic";
export default async function Analytics() {
  await requireAdmin().catch(() => redirect("/admin/login"));
  const db = await getDb(); const since = new Date(Date.now() - 30 * 86400000); const paid = { paymentStatus: "PAID" };
  const [tot, days, best, ostat, pstat, low] = await Promise.all([
    db.collection("orders").aggregate([{ $match: paid }, { $group: { _id: null, rev: { $sum: "$total" }, n: { $sum: 1 } } }]).toArray(),
    db.collection("orders").aggregate([{ $match: { ...paid, createdAt: { $gte: since } } }, { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, rev: { $sum: "$total" }, n: { $sum: 1 } } }, { $sort: { _id: 1 } }]).toArray(),
    db.collection("orders").aggregate([{ $match: paid }, { $unwind: "$items" }, { $group: { _id: "$items.title", qty: { $sum: "$items.quantity" }, rev: { $sum: { $multiply: ["$items.quantity", "$items.unitPrice"] } } } }, { $sort: { qty: -1 } }, { $limit: 10 }]).toArray(),
    db.collection("orders").aggregate([{ $group: { _id: "$orderStatus", n: { $sum: 1 } } }]).toArray(),
    db.collection("payments").aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]).toArray(),
    db.collection("inventories").aggregate([{ $match: { $expr: { $lte: [{ $subtract: ["$quantityAvailable", "$quantityReserved"] }, "$lowStockThreshold"] }, stockType: { $ne: "unique" } } }, { $lookup: { from: "products", localField: "productId", foreignField: "_id", as: "p" } }]).toArray()]);
  const rev = tot[0]?.rev ?? 0, n = tot[0]?.n ?? 0, max = Math.max(1, ...days.map((d) => d.rev));
  return (<main style={{ padding: 24, maxWidth: 760 }}><h1>Analytics</h1><p>Verified-paid revenue: ₹{rev} · Paid orders: {n} · Average order value: ₹{n ? Math.round(rev / n) : 0}</p>
    <h3>Revenue, last 30 days</h3>{days.length === 0 && <p>No paid orders in this period.</p>}
    {days.length > 0 && <RevenueChart data={days.map((d) => ({ day: d._id, revenue: d.rev }))} />}
    <h3>Best sellers</h3>{best.length === 0 && <p>No sales yet.</p>}<ul>{best.map((b) => <li key={b._id}>{b._id}: {b.qty} sold · ₹{b.rev}</li>)}</ul>
    <h3>Orders by status</h3><ul>{ostat.map((s) => <li key={s._id}>{s._id}: {s.n}</li>)}</ul>
    <h3>Payments by status</h3><ul>{pstat.map((s) => <li key={s._id}>{s._id}: {s.n}</li>)}</ul>
    <h3>Low stock</h3>{low.length === 0 ? <p>None.</p> : <ul>{low.map((l) => <li key={String(l._id)}>{l.p[0]?.title}: {l.quantityAvailable - l.quantityReserved} left</li>)}</ul>}</main>);
}
