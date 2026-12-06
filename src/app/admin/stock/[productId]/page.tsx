import { notFound, redirect } from "next/navigation";
import { ObjectId } from "mongodb";
import { requireAdmin } from "@/lib/auth";
import { hmac } from "@/lib/crypto";
import { getDb } from "@/lib/mongodb";
export const dynamic = "force-dynamic";
export default async function Stock({ params, searchParams }: { params: { productId: string }; searchParams: { status?: string; q?: string } }) {
  await requireAdmin().catch(() => redirect("/admin/login"));
  if (!/^[a-f0-9]{24}$/.test(params.productId)) notFound();
  const db = await getDb(); const productId = new ObjectId(params.productId);
  const p = await db.collection("products").findOne({ _id: productId }); if (!p) notFound();
  const f: Record<string, unknown> = { productId }; const st = String(searchParams.status ?? ""); const q = String(searchParams.q ?? "").trim().slice(0, 500);
  if (["available", "reserved", "sold"].includes(st)) f.status = st;
  if (q) f.codeHash = hmac(q); // search by exact code without ever displaying codes
  const rs = await db.collection("uniqueStock").find(f).sort({ createdAt: -1 }).limit(200).project({ encryptedValue: 0 }).toArray();
  return (<main style={{ padding: 24 }}><h1>Stock records: {p.title}</h1><p style={{ color: "#999" }}>Code values are never displayed. Search matches an exact code.</p>
    <form style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><select name="status" defaultValue={st}><option value="">All</option><option>available</option><option>reserved</option><option>sold</option></select>
      <input name="q" defaultValue={q} placeholder="Exact code" /><button>Filter</button></form>
    {rs.length === 0 && <p>No records.</p>}
    <table><thead><tr><th>Record</th><th>Status</th><th>Mode</th><th>Added</th><th>Reserved for</th><th>Sold to</th></tr></thead><tbody>
      {rs.map((r) => <tr key={String(r._id)}><td>…{String(r._id).slice(-8)}</td><td>{r.status}</td><td>{r.deliveryMode}</td><td>{new Date(r.createdAt).toLocaleString("en-IN")}</td><td>{r.reservedForOrderId ? String(r.reservedForOrderId) : ""}</td><td>{r.soldToOrderId ? String(r.soldToOrderId) : ""}</td></tr>)}</tbody></table></main>);
}
