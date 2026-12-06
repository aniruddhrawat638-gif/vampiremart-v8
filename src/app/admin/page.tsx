import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { Content, getContent, saveContent } from "@/lib/content";
import { getDb } from "@/lib/mongodb";
export const dynamic = "force-dynamic";
const url = (u: string) => (/^(https:\/\/|\/)/.test(u) && !u.startsWith("//") ? u.slice(0, 500) : "");
const color = (v: string, d: string) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : d);
const font = (v: string, d: string) => (/^[\w\s,'"-]{1,100}$/.test(v) ? v : d);
async function save(fd: FormData) {
  "use server";
  const a = await requireAdmin().catch(() => redirect("/admin/login"));
  const cur = await getContent();
  const s = (k: string, m = 500) => String(fd.get(k) ?? "").slice(0, m).trim();
  const lines = (k: string) => s(k, 8000).split("\n").map((l) => l.split("|").map((x) => x.trim())).filter((p) => p[0]);
  const t = cur.theme;
  const next: Content = {
    storeName: s("storeName", 80), logoUrl: url(s("logoUrl")), announcement: s("announcement", 200), heroTitle: s("heroTitle", 150), heroSubtitle: s("heroSubtitle", 300),
    heroImage: url(s("heroImage")), ctaLabel: s("ctaLabel", 40), ctaLink: url(s("ctaLink")) || "/products", contactEmail: s("contactEmail", 120), footerText: s("footerText", 200),
    customCss: s("customCss", 10000).replace(/<\/style/gi, "").replace(/@import/gi, "").replace(/javascript:/gi, "").replace(/expression\(/gi, ""),
    theme: { bg: color(s("bg"), t.bg), surface: color(s("surface"), t.surface), text: color(s("text"), t.text), muted: color(s("muted"), t.muted), accent: color(s("accent"), t.accent), accent2: color(s("accent2"), t.accent2),
      heading: font(s("heading"), t.heading), body: font(s("body"), t.body), radius: Math.max(0, Math.min(40, Number(s("radius")) || 0)) },
    nav: lines("nav").map((p) => ({ label: p[0].slice(0, 40), href: url(p[1] ?? "") })).filter((n) => n.href),
    blocks: lines("blocks").map((p) => ({ title: p[0].slice(0, 120), body: (p[1] ?? "").slice(0, 2000), image: url(p[2] ?? "") })),
    tracks: lines("tracks").map((p) => ({ title: p[0].slice(0, 120), artist: (p[1] ?? "").slice(0, 120), url: url(p[2] ?? "") })),
    faq: lines("faq").map((p) => ({ q: p[0], a: p.slice(1).join("|") })),
  };
  await saveContent(next);
  await (await getDb()).collection("auditLogs").insertOne({ actorId: a.id, action: "content.update", entityType: "storeSettings", entityId: "site", metadata: {}, createdAt: new Date() });
  revalidatePath("/", "layout");
}
export default async function Admin() {
  await requireAdmin().catch(() => redirect("/admin/login"));
  const c = await getContent(); const db = await getDb();
  const [orders, products] = await Promise.all([db.collection("orders").countDocuments(), db.collection("products").countDocuments()]);
  const rev = await db.collection("orders").aggregate([{ $match: { paymentStatus: "PAID" } }, { $group: { _id: null, t: { $sum: "$total" } } }]).toArray();
  const startToday = new Date(); startToday.setHours(0, 0, 0, 0);
  const [pending, completed, low, todayRev, recent] = await Promise.all([
    db.collection("orders").countDocuments({ orderStatus: "awaiting_payment" }),
    db.collection("orders").countDocuments({ deliveryStatus: "delivered" }),
    db.collection("inventories").countDocuments({ stockType: { $ne: "unique" }, $expr: { $lte: [{ $subtract: ["$quantityAvailable", "$quantityReserved"] }, "$lowStockThreshold"] } }),
    db.collection("orders").aggregate([{ $match: { paymentStatus: "PAID", createdAt: { $gte: startToday } } }, { $group: { _id: null, t: { $sum: "$total" } } }]).toArray(),
    db.collection("orders").find().sort({ createdAt: -1 }).limit(5).toArray(),
  ]);
  const f = (k: string, label: string, v: string | number) => <label key={k} style={{ display: "grid" }}>{label}<input name={k} defaultValue={String(v)} /></label>;
  const ta = (k: string, label: string, v: string, rows = 5) => <label key={k} style={{ display: "grid" }}>{label}<textarea name={k} rows={rows} defaultValue={v} /></label>;
  const j = (a: string[][]) => a.map((r) => r.join("|")).join("\n");
  return (<main style={{ padding: 24, maxWidth: 680, background: "#000", color: "#fff", minHeight: "100vh" }}><h1>Admin Studio</h1>
    <p>Orders: {orders} · Pending: {pending} · Delivered: {completed} · Products: {products} · Low stock: {low}</p>
    <p>Verified-paid revenue: ₹{rev[0]?.t ?? 0} · Today: ₹{todayRev[0]?.t ?? 0}</p>
    <h3>Recent orders</h3>{recent.length === 0 ? <p>No orders yet.</p> : <ul>{recent.map((o) => <li key={String(o._id)}><Link href={`/admin/orders/${o._id}`}>{o.orderNumber}</Link> · ₹{o.total} · {o.orderStatus}</li>)}</ul>}
    <h2>Edit storefront</h2>
    <form action={save} style={{ display: "grid", gap: 8 }}>
      {f("storeName", "Store name", c.storeName)}{f("logoUrl", "Official logo URL (https:// or /path)", c.logoUrl)}{f("announcement", "Announcement bar", c.announcement)}
      {f("heroTitle", "Hero title", c.heroTitle)}{f("heroSubtitle", "Hero subtitle", c.heroSubtitle)}{f("heroImage", "Hero image URL", c.heroImage)}{f("ctaLabel", "Button label", c.ctaLabel)}{f("ctaLink", "Button link", c.ctaLink)}
      {f("contactEmail", "Contact email", c.contactEmail)}{f("footerText", "Footer text", c.footerText)}
      <h3>Theme</h3>{(["bg", "surface", "text", "muted", "accent", "accent2"] as const).map((k) => f(k, `${k} (#rrggbb)`, c.theme[k]))}
      {f("heading", "Heading font stack", c.theme.heading)}{f("body", "Body font stack", c.theme.body)}{f("radius", "Corner radius (px)", c.theme.radius)}
      {ta("nav", "Navigation (label|link per line; label “Cart” shows the live count)", j(c.nav.map((n) => [n.label, n.href])), 4)}
      {ta("blocks", "Homepage sections (title|text|image URL per line)", j(c.blocks.map((b) => [b.title, b.body, b.image])), 5)}
      {ta("tracks", "Playlist (title|artist|audio URL per line — use audio you are licensed to play)", j(c.tracks.map((t) => [t.title, t.artist, t.url])), 6)}
      {ta("faq", "FAQ (question|answer per line)", j(c.faq.map((q) => [q.q, q.a])), 5)}
      {ta("customCss", "Custom CSS (any storefront detail; prefix selectors with .vm)", c.customCss, 8)}
      <button>Save</button></form></main>);
}
