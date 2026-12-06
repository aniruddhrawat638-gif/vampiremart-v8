"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CartItem, readCart, writeCart } from "@/lib/cart";
export default function CartView() {
  const [items, setItems] = useState<CartItem[] | null>(null);
  useEffect(() => setItems(readCart()), []);
  if (!items) return <p>Loading…</p>;
  const set = (n: CartItem[]) => { setItems(n); writeCart(n); };
  const total = items.reduce((a, i) => a + i.price * i.quantity, 0);
  if (!items.length) return <div><p>Your cart is empty.</p><Link className="btn" href="/products">Continue shopping</Link></div>;
  return (<div>{items.map((i) => <div key={i.productId} className="card" style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
    <span>{i.title} — ₹{i.price}</span>
    <span><input type="number" aria-label={`Quantity for ${i.title}`} min={1} max={100} value={i.quantity} style={{ width: 64 }}
      onChange={(e) => set(items.map((x) => x.productId === i.productId ? { ...x, quantity: Math.max(1, Math.min(100, Number(e.target.value) || 1)) } : x))} />{" "}
      <button className="btn" style={{ padding: "4px 12px" }} onClick={() => set(items.filter((x) => x.productId !== i.productId))}>Remove</button></span></div>)}
    <p>Estimated total: ₹{total} <span className="muted">(final price is confirmed by the server at checkout)</span></p>
    <Link className="btn" href="/products">Continue shopping</Link>{" "}<Link className="btn" href="/checkout">Checkout</Link></div>);
}
