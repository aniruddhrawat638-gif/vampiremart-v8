"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { readCart } from "@/lib/cart";
export default function CartLink({ href, label }: { href: string; label: string }) {
  const [n, setN] = useState(0);
  useEffect(() => { const u = () => setN(readCart().reduce((a, i) => a + i.quantity, 0)); u(); window.addEventListener("vm-cart", u); window.addEventListener("storage", u); return () => { window.removeEventListener("vm-cart", u); window.removeEventListener("storage", u); }; }, []);
  return <Link href={href}>{label}{n > 0 ? ` (${n})` : ""}</Link>;
}
