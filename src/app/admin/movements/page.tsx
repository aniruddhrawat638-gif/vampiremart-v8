import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
export const dynamic = "force-dynamic";
export default async function Movements() {
  await requireAdmin().catch(() => redirect("/admin/login"));
  const db = await getDb(); const ms = await db.collection("stockMovements").find().sort({ createdAt: -1 }).limit(200).toArray();
  const ps = await db.collection("products").find({ _id: { $in: ms.map((m) => m.productId) } }).project({ title: 1 }).toArray();
  const t = (id: unknown) => ps.find((p) => String(p._id) === String(id))?.title ?? String(id);
  return (<main style={{ padding: 24 }}><h1>Stock movements (append-only)</h1>{ms.length === 0 && <p>No movements yet.</p>}
    <table><thead><tr><th>When</th><th>Product</th><th>Type</th><th>Qty</th><th>Before→After</th><th>Order</th><th>Actor</th><th>Reason</th></tr></thead><tbody>
      {ms.map((m) => <tr key={String(m._id)}><td>{new Date(m.createdAt).toLocaleString("en-IN")}</td><td>{t(m.productId)}</td><td>{m.movementType}</td><td>{m.quantity}</td><td>{m.previousBalance}→{m.newBalance}</td><td>{m.relatedOrderId ? String(m.relatedOrderId) : ""}</td><td>{m.actorType}{m.actorId ? ` ${m.actorId}` : ""}</td><td>{m.reason}</td></tr>)}</tbody></table></main>);
}
