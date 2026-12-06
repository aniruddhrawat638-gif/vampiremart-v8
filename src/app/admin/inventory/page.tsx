import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
import { adjustStock, setThreshold, addUniqueCodes, previewImport } from "../actions";
export const dynamic = "force-dynamic";
export default async function Inventory() {
  await requireAdmin().catch(() => redirect("/admin/login"));
  const db = await getDb();
  const [ps, invs, uq] = await Promise.all([db.collection("products").find({ status: { $ne: "archived" } }).sort({ title: 1 }).limit(200).toArray(), db.collection("inventories").find().toArray(),
    db.collection("uniqueStock").aggregate([{ $group: { _id: { p: "$productId", s: "$status" }, n: { $sum: 1 } } }]).toArray()]);
  const u = (id: unknown, s: string) => uq.find((x) => String(x._id.p) === String(id) && x._id.s === s)?.n ?? 0;
  const uniques = ps.filter((p) => p.stockType === "unique");
  return (<main style={{ padding: 24 }}><h1>Inventory</h1>
    {uniques.length > 0 && <details><summary>Import unique codes from CSV (columns: code,deliveryMode)</summary>
      <form action={previewImport} style={{ display: "grid", gap: 6, maxWidth: 400 }}><select name="productId">{uniques.map((p) => <option key={String(p._id)} value={String(p._id)}>{p.title}</option>)}</select>
        <input type="file" name="file" accept=".csv,text/csv" required /><button>Preview import</button></form></details>}
    <table><thead><tr><th>Product</th><th>Type</th><th>Available</th><th>Reserved</th><th>Sold</th><th>Low-stock</th><th>Manage</th></tr></thead><tbody>
      {ps.map((p) => { const i = invs.find((x) => String(x.productId) === String(p._id)); const isU = p.stockType === "unique";
        const av = isU ? u(p._id, "available") : (i?.quantityAvailable ?? 0) - (i?.quantityReserved ?? 0); const low = i && av <= i.lowStockThreshold;
        return <tr key={String(p._id)}><td>{p.title}{isU && <> · <Link href={`/admin/stock/${p._id}`}>records</Link></>}</td><td>{p.stockType}</td><td>{av}{low ? " ⚠ low" : ""}</td><td>{isU ? u(p._id, "reserved") : (i?.quantityReserved ?? 0)}</td><td>{isU ? u(p._id, "sold") : (i?.quantitySold ?? 0)}</td><td>{i?.lowStockThreshold ?? "—"}</td>
          <td>{isU ? <form action={addUniqueCodes}><input type="hidden" name="productId" value={String(p._id)} /><textarea name="codes" rows={2} placeholder="one code per line" required /><button>Add codes</button></form>
            : <><form action={adjustStock} style={{ display: "flex", gap: 4, flexWrap: "wrap" }}><input type="hidden" name="productId" value={String(p._id)} /><select name="dir"><option value="add">Add</option><option value="remove">Remove</option></select>
              <input name="amount" type="number" min={1} style={{ width: 70 }} required /><input name="reason" placeholder="reason" /><button>Apply</button></form>
              <form action={setThreshold}><input type="hidden" name="productId" value={String(p._id)} /><input name="threshold" type="number" min={0} defaultValue={i?.lowStockThreshold ?? 5} style={{ width: 70 }} /><button>Set threshold</button></form></>}</td></tr>; })}
    </tbody></table>{ps.length === 0 && <p>No products yet.</p>}</main>);
}
