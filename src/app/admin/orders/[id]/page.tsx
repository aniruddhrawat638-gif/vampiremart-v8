import { notFound, redirect } from "next/navigation";
import { ObjectId } from "mongodb";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
import { addNote, assignFulfilment, completeDelivery, cancelOrder, requestRefund, markRefunded } from "../../actions";
export const dynamic = "force-dynamic";
export default async function OrderDetail({ params }: { params: { id: string } }) {
  await requireAdmin().catch(() => redirect("/admin/login"));
  if (!/^[a-f0-9]{24}$/.test(params.id)) notFound();
  const db = await getDb(); const id = new ObjectId(params.id);
  const o = await db.collection("orders").findOne({ _id: id }); if (!o) notFound();
  const [pays, dels, mvs] = await Promise.all([db.collection("payments").find({ orderId: id }).toArray(), db.collection("deliveries").find({ orderId: id }).toArray(), db.collection("stockMovements").find({ relatedOrderId: id }).sort({ createdAt: 1 }).toArray()]);
  const cancellable = o.orderStatus === "awaiting_payment" && pays.some((p) => p.status === "CREATED");
  return (<main style={{ padding: 24, maxWidth: 800 }}><h1>{o.orderNumber}</h1>
    <p>{o.customer.name} · {o.customer.email}{o.customer.discord ? ` · Discord: ${o.customer.discord}` : ""} · delivery pref: {o.deliveryPreference}</p>
    <p>Order: {o.orderStatus} · Payment: {o.paymentStatus} · Delivery: {o.deliveryStatus} · Total ₹{o.total}</p>
    <ul>{o.items.map((i: { title: string; quantity: number; unitPrice: number }, k: number) => <li key={k}>{i.title} × {i.quantity} @ ₹{i.unitPrice}</li>)}</ul>
    <h3>Payments</h3>{pays.map((p) => <div key={String(p._id)}><p>{p.provider} · {p.status} · {p.verificationState} · txn {p.providerTransactionId ?? "—"}</p>
      {p.status === "PAID" && <form action={requestRefund}><input type="hidden" name="paymentId" value={String(p._id)} /><input name="reason" placeholder="refund reason" /><button>Move to refund pending</button></form>}
      {p.status === "REFUND_PENDING" && <form action={markRefunded}><input type="hidden" name="paymentId" value={String(p._id)} /><input name="reference" placeholder="refund reference (done outside this system)" required /><button>Record refund completed</button></form>}</div>)}
    {cancellable && <form action={cancelOrder}><input type="hidden" name="orderId" value={params.id} /><button>Cancel order &amp; release stock</button></form>}
    <h3>Deliveries</h3>{dels.length === 0 && <p>None (created only after verified payment).</p>}
    {dels.map((d) => <div key={String(d._id)} style={{ border: "1px solid #333", padding: 8, margin: "6px 0" }}><p>{d.deliveryMode} · {d.status}{d.assignedAdminId ? ` · assigned ${d.assignedAdminId}` : ""}</p>
      {d.status !== "delivered" && <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <form action={assignFulfilment}><input type="hidden" name="deliveryId" value={String(d._id)} /><button>Assign to me</button></form>
        <form action={completeDelivery}><input type="hidden" name="deliveryId" value={String(d._id)} /><input name="reference" placeholder="delivery reference" /><button>Mark delivered</button></form></div>}</div>)}
    <h3>Stock movements</h3>{mvs.map((m) => <p key={String(m._id)}>{m.movementType} × {m.quantity} ({m.previousBalance}→{m.newBalance})</p>)}
    <h3>Internal notes</h3>{(o.internalNotes ?? []).map((n: { text: string; at: Date }, k: number) => <p key={k}>{new Date(n.at).toLocaleString("en-IN")}: {n.text}</p>)}
    <form action={addNote}><input type="hidden" name="orderId" value={params.id} /><input name="text" required /><button>Add note</button></form></main>);
}
