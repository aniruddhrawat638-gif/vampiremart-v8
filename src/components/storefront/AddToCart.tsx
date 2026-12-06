"use client";
import { useState } from "react";
import { readCart, writeCart } from "@/lib/cart";
export default function AddToCart({ productId, title, price, image }: { productId: string; title: string; price: number; image?: string }) {
  const [q, setQ] = useState(1); const [done, setDone] = useState(false);
  function add() {
    const c = readCart(); const e = c.find((i) => i.productId === productId);
    if (e) e.quantity = Math.min(100, e.quantity + q); else c.push({ productId, title, price, image, quantity: q });
    writeCart(c); setDone(true); setTimeout(() => setDone(false), 1500);
  }
  return (<div style={{ display: "flex", gap: 8, alignItems: "center" }}>
    <label>Qty <input type="number" min={1} max={100} value={q} onChange={(e) => setQ(Math.max(1, Math.min(100, Number(e.target.value) || 1)))} style={{ width: 64 }} /></label>
    <button className="btn" onClick={add}>{done ? "Added" : "Add to cart"}</button></div>);
}
