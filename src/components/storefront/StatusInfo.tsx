import Link from "next/link";
import Shell from "./Shell";
const T = {
  success: ["Order placed", "Thank you. Your order has been created. This page does not confirm payment: payment is confirmed only by our server checking with the payment provider. Check your order status for the verified result."],
  failed: ["Payment not completed", "We could not confirm a payment for this order. If you were charged, contact support with your order number. Check your order status for the verified result."],
  pending: ["Payment pending", "We are waiting for the payment provider to confirm your payment. This can take a little while. Check your order status to see when it is verified."],
} as const;
export default function StatusInfo({ kind, sp }: { kind: keyof typeof T; sp: { o?: string; e?: string } }) {
  const q = new URLSearchParams(); if (sp.o) q.set("o", String(sp.o).slice(0, 30)); if (sp.e) q.set("e", String(sp.e).slice(0, 200));
  return (<Shell><div className="wrap" style={{ textAlign: "center" }}><h1>{T[kind][0]}</h1><p>{T[kind][1]}</p>
    <Link className="btn" href={`/order-status${q.toString() ? "?" + q : ""}`}>Check order status</Link>{" "}<Link className="btn" href="/products">Continue shopping</Link></div></Shell>);
}
