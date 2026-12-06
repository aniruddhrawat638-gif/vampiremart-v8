import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
import { createProduct, updateProduct } from "../actions";
export const dynamic = "force-dynamic";
const sel = (n: string, o: string[], v?: string) => <label style={{ display: "grid" }}>{n}<select name={n} defaultValue={v}>{o.map((x) => <option key={x}>{x}</option>)}</select></label>;
const inp = (n: string, v: unknown = "", req = false) => <label style={{ display: "grid" }}>{n}<input name={n} defaultValue={String(v)} required={req} /></label>;
const common = (p?: Record<string, unknown>) => [inp("title", p?.title, true), inp("category", p?.category ?? "general", true), inp("price", p?.price, true), inp("compareAtPrice", p?.compareAtPrice ?? ""),
  <label key="d" style={{ display: "grid" }}>description<textarea name="description" rows={4} defaultValue={String(p?.description ?? "")} /></label>,
  <label key="i" style={{ display: "grid" }}>images (https URLs, one per line)<textarea name="images" rows={3} defaultValue={((p?.images as string[]) ?? []).join("\n")} /></label>,
  sel("deliveryMode", ["website", "discord", "manual"], p?.deliveryMode as string), sel("status", ["draft", "published", "archived"], (p?.status as string) ?? "draft"), sel("stockVisibility", ["status", "exact"], p?.stockVisibility as string),
  <label key="f"><input type="checkbox" name="featured" defaultChecked={!!p?.featured} /> featured</label>];
export default async function Products() {
  await requireAdmin().catch(() => redirect("/admin/login"));
  const ps = await (await getDb()).collection("products").find().sort({ createdAt: -1 }).limit(100).toArray();
  return (<main style={{ padding: 24, maxWidth: 720 }}><h1>Products</h1>
    <details><summary>Create product</summary><form action={createProduct} style={{ display: "grid", gap: 6 }}>{common()}
      {sel("stockType", ["quantity", "unique", "manual"])}{inp("quantity", 0)}{inp("lowStockThreshold", 5)}<button>Create</button></form></details>
    {ps.length === 0 && <p>No products yet.</p>}
    {ps.map((p) => <details key={String(p._id)}><summary>{p.title} · ₹{p.price} · {p.status} · {p.stockType}</summary>
      <form action={updateProduct} style={{ display: "grid", gap: 6 }}><input type="hidden" name="id" value={String(p._id)} />{common(p)}<button>Save</button></form>
      <p><a href={`/products/${p.slug}`} target="_blank" rel="noreferrer">Preview page</a> (published products only)</p></details>)}</main>);
}
