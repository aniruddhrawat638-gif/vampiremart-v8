import Link from "next/link";
import Shell from "@/components/storefront/Shell";
import { getDb } from "@/lib/mongodb";
export const dynamic = "force-dynamic";
export const metadata = { title: "Catalogue", alternates: { canonical: "/products" } };
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export default async function Products({ searchParams }: { searchParams: { q?: string; category?: string } }) {
  const f: Record<string, unknown> = { status: "published" };
  if (searchParams.q) f.title = { $regex: esc(String(searchParams.q).slice(0, 60)), $options: "i" };
  if (searchParams.category) f.category = String(searchParams.category);
  const db = await getDb();
  const cats = (await db.collection("products").distinct("category", { status: "published" })) as string[];
  const ps = await db.collection("products").find(f).sort({ createdAt: -1 }).limit(48).toArray();
  const inv = await db.collection("inventories").find({ productId: { $in: ps.map((p) => p._id) } }).toArray();
  const inStock = (id: unknown) => { const i = inv.find((x) => String(x.productId) === String(id)); return !!i && i.quantityAvailable - i.quantityReserved > 0; };
  return (<Shell><div className="wrap"><h1>Catalogue</h1>
    <p><Link href="/products">All</Link>{cats.map((c) => <Link key={c} href={`/products?category=${encodeURIComponent(c)}`} style={{ marginLeft: 12 }}>{c}</Link>)}</p>
    <form><input name="q" defaultValue={searchParams.q} placeholder="Search" aria-label="Search" /> <button className="btn" style={{ padding: "6px 16px" }}>Search</button></form>
    {ps.length === 0 && <p>No products yet.</p>}
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(220px,1fr))", gap: 16, marginTop: 16 }}>
      {ps.map((p) => <Link key={String(p._id)} href={`/products/${p.slug}`} className="card" style={{ textDecoration: "none" }}>
        {p.images?.[0] && /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.images[0]} alt={p.title} style={{ width: "100%" }} loading="lazy" />}
        <h3>{p.title}</h3><p>₹{p.price}</p><small className="muted">{p.stockType === "quantity" ? (inStock(p._id) ? "In Stock" : "Out of Stock") : "Available"}</small></Link>)}
    </div></div></Shell>);
}
