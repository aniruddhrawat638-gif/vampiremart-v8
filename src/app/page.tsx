import Link from "next/link";
import Shell from "@/components/storefront/Shell";
import { getContent } from "@/lib/content";
import { getDb } from "@/lib/mongodb";
export const dynamic = "force-dynamic";
export default async function Home() {
  const c = await getContent();
  const featured = await (await getDb()).collection("products").find({ status: "published", featured: true }).limit(6).toArray();
  return (<Shell>
    <section className="hero" style={{ padding: "96px 24px", textAlign: "center", backgroundImage: c.heroImage ? `linear-gradient(#000a,#000a),url(${encodeURI(c.heroImage)})` : undefined, backgroundSize: "cover", backgroundPosition: "center" }}>
      <h1 style={{ fontSize: "clamp(2rem,6vw,4rem)" }}>{c.heroTitle}</h1><p>{c.heroSubtitle}</p>
      <Link className="btn" href={c.ctaLink}>{c.ctaLabel}</Link></section>
    {featured.length > 0 && <section className="wrap"><h2>Featured</h2><div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(220px,1fr))", gap: 16 }}>
      {featured.map((p) => <Link key={String(p._id)} href={`/products/${p.slug}`} className="card" style={{ textDecoration: "none" }}>{p.images?.[0] && /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.images[0]} alt={p.title} style={{ width: "100%" }} />}<h3>{p.title}</h3><p>₹{p.price}</p></Link>)}</div></section>}
    {c.blocks.map((b, i) => <section key={i} className="wrap"><h2>{b.title}</h2><p>{b.body}</p>{b.image && /* eslint-disable-next-line @next/next/no-img-element */ <img src={b.image} alt={b.title} style={{ maxWidth: "100%" }} loading="lazy" />}</section>)}
    {c.faq.length > 0 && <section className="wrap"><h2>FAQ</h2>{c.faq.map((f, i) => <details key={i}><summary>{f.q}</summary><p>{f.a}</p></details>)}</section>}
  </Shell>);
}
