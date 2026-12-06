import { notFound } from "next/navigation";
import Shell from "@/components/storefront/Shell";
import AddToCart from "@/components/storefront/AddToCart";
import { getDb } from "@/lib/mongodb";
export const dynamic = "force-dynamic";
const find = async (slug: string) => (await getDb()).collection("products").findOne({ slug: String(slug), status: "published" });
export async function generateMetadata({ params }: { params: { slug: string } }) {
  const p = await find(params.slug); if (!p) return {};
  return { title: p.title, description: String(p.description).slice(0, 160), alternates: { canonical: `/products/${p.slug}` }, openGraph: { images: p.images?.[0] ? [p.images[0]] : [] } };
}
export default async function Product({ params }: { params: { slug: string } }) {
  const p = await find(params.slug); if (!p) notFound();
  const inv = await (await getDb()).collection("inventories").findOne({ productId: p._id });
  const uniq = p.stockType === "unique" ? await (await getDb()).collection("uniqueStock").countDocuments({ productId: p._id, status: "available" }) : 0;
  const avail = p.stockType === "unique" ? uniq : inv ? inv.quantityAvailable - inv.quantityReserved : 0;
  const buyable = avail > 0;
  return (<Shell><div className="wrap" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))", gap: 24 }}>
    <div>{(p.images ?? []).map((u: string, i: number) => /* eslint-disable-next-line @next/next/no-img-element */ <img key={i} src={u} alt={`${p.title} ${i + 1}`} style={{ width: "100%", marginBottom: 8 }} />)}</div>
    <div><p className="muted">{p.category}</p><h1>{p.title}</h1><p style={{ fontSize: 24 }}>₹{p.price}{p.compareAtPrice ? <s className="muted" style={{ fontSize: 16 }}> ₹{p.compareAtPrice}</s> : null}</p>
      <p style={{ whiteSpace: "pre-wrap" }}>{p.description}</p><p className="muted">Delivery: {p.deliveryMode}</p>
      <p>{avail > 0 ? "In Stock" : "Out of Stock"}</p>
      {buyable && <AddToCart productId={String(p._id)} title={p.title} price={p.price} image={p.images?.[0]} />}</div></div></Shell>);
}
