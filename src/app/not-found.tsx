import Link from "next/link";
export const metadata = { title: "Page not found", robots: { index: false } };
export default function NotFound() {
  return (<main style={{ background: "#0b0708", color: "#f5f0e6", minHeight: "100vh", display: "grid", placeItems: "center", textAlign: "center", fontFamily: "Georgia, serif", padding: 24 }}>
    <div><h1 style={{ color: "#c9a24b", fontWeight: 400 }}>Lost in the dark</h1><p>This page does not exist.</p>
      <Link href="/" style={{ color: "#c9a24b" }}>Return home</Link> · <Link href="/products" style={{ color: "#c9a24b" }}>Shop</Link></div></main>);
}
