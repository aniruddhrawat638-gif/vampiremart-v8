import Shell from "@/components/storefront/Shell";
import { revealForOrder } from "@/lib/deliver";
import { getContent } from "@/lib/content";
import { getDb } from "@/lib/mongodb";
export const dynamic = "force-dynamic";
export const metadata = { title: "Order status", robots: { index: false } };
export default async function OrderStatus({ searchParams }: { searchParams: { o?: string; e?: string } }) {
  const o = String(searchParams.o ?? "").trim().toUpperCase().slice(0, 30), e = String(searchParams.e ?? "").trim().toLowerCase().slice(0, 200);
  const c = await getContent();
  const order = o && e && /^[A-Z0-9-]+$/.test(o) ? await (await getDb()).collection("orders").findOne({ orderNumber: o, "customer.email": e }) : null;
  const dels = order && order.paymentStatus === "PAID" ? await revealForOrder(order._id) : [];
  const pay = order ? await (await getDb()).collection("payments").findOne({ orderId: order._id }) : null;
  const note = !order ? "" : order.paymentStatus === "PAID" ? "Payment verified by our server." : ["FAILED", "EXPIRED"].includes(order.paymentStatus) ? "Payment was not completed. This order has been cancelled." : "Awaiting payment confirmation. Status updates only after server-side verification with the payment provider.";
  return (<Shell><div className="wrap"><h1>Order status</h1>
    <form style={{ display: "grid", gap: 8, maxWidth: 360 }}><label>Order number<input name="o" defaultValue={o} required style={{ width: "100%" }} /></label>
      <label>Email<input name="e" type="email" defaultValue={e} required style={{ width: "100%" }} /></label><button className="btn">Look up</button></form>
    {(o || e) && !order && <p role="alert">No matching order found.</p>}
    {order && <div className="card" style={{ marginTop: 16 }}><h2>{order.orderNumber}</h2>
      <p>Order: {order.orderStatus} · Payment: {order.paymentStatus} · Delivery: {order.deliveryStatus}</p><p>{note}</p>
      <ul>{order.items.map((i: { title: string; quantity: number }, k: number) => <li key={k}>{i.title} × {i.quantity}</li>)}</ul>
      {dels.map((d, k) => <div key={k} className="card" style={{ margin: "8px 0" }}><strong>{d.title}</strong> — {d.status}{d.codes.map((cd, j) => <pre key={j} style={{ whiteSpace: "pre-wrap", margin: "4px 0" }}>{cd}</pre>)}</div>)}{pay?.provider === "atlos" && pay.providerMeta && ["PENDING", "PROCESSING"].includes(pay.status) && <div className="card" style={{ margin: "8px 0" }}><strong>Send crypto payment</strong><p>Amount: {pay.providerMeta.displayAmount} {String(pay.providerMeta.assetCode).toUpperCase()} on {String(pay.providerMeta.blockchainCode).toUpperCase()}</p><p style={{ wordBreak: "break-all" }}>Address: {pay.providerMeta.recipientAddress}</p><p className="muted">Send the exact amount. Your order updates only after our server verifies the payment.</p></div>}<p className="muted">Placed {new Date(order.createdAt).toLocaleString("en-IN")} · Total ₹{order.total} · Support: {c.contactEmail}</p></div>}
  </div></Shell>);
}
