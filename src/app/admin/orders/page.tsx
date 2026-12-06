import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
export const dynamic = "force-dynamic";
export default async function Orders({ searchParams }: { searchParams: { q?: string; status?: string } }) {
  await requireAdmin().catch(() => redirect("/admin/login"));
  const q = String(searchParams.q ?? "").trim().slice(0, 200); const st = String(searchParams.status ?? "");
  const f: Record<string, unknown> = {};
  if (q) f.$or = [{ orderNumber: q.toUpperCase() }, { "customer.email": q.toLowerCase() }];
  if (["awaiting_payment", "paid", "cancelled"].includes(st)) f.orderStatus = st;
  const os = await (await getDb()).collection("orders").find(f).sort({ createdAt: -1 }).limit(100).toArray();
  return (<main style={{ padding: 24 }}><h1>Orders</h1>
    <form style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><input name="q" defaultValue={q} placeholder="Order number or email" /><select name="status" defaultValue={st}><option value="">All</option><option>awaiting_payment</option><option>paid</option><option>cancelled</option></select><button>Filter</button>
      <a href="/api/admin/orders/export">Export CSV</a></form>
    {os.length === 0 && <p>No orders.</p>}
    <table><thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th><th>Payment</th><th>Delivery</th><th>Created</th></tr></thead><tbody>
      {os.map((o) => <tr key={String(o._id)}><td><Link href={`/admin/orders/${o._id}`}>{o.orderNumber}</Link></td><td>{o.customer.email}</td><td>₹{o.total}</td><td>{o.orderStatus}</td><td>{o.paymentStatus}</td><td>{o.deliveryStatus}</td><td>{new Date(o.createdAt).toLocaleString("en-IN")}</td></tr>)}</tbody></table></main>);
}
