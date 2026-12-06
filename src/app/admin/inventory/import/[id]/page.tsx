import { redirect } from "next/navigation";
import { ObjectId } from "mongodb";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
import { commitImport, cancelImport } from "../../../actions";
export const dynamic = "force-dynamic";
export default async function ImportPreview({ params }: { params: { id: string } }) {
  await requireAdmin().catch(() => redirect("/admin/login"));
  if (!/^[a-f0-9]{24}$/.test(params.id)) redirect("/admin/inventory");
  const imp = await (await getDb()).collection("imports").findOne({ _id: new ObjectId(params.id) });
  if (!imp) return <main style={{ padding: 24 }}><p>Import not found or expired.</p></main>;
  return (<main style={{ padding: 24, maxWidth: 640 }}><h1>Import preview</h1>
    <p>Valid new codes: <strong>{imp.rows.length}</strong> · Duplicates (skipped): {imp.duplicates.length} · Invalid rows: {imp.errors.length}</p>
    <p style={{ color: "#999" }}>Codes are encrypted and not displayed.</p>
    {imp.duplicates.length > 0 && <p>Duplicate lines: {imp.duplicates.slice(0, 50).join(", ")}</p>}
    {imp.errors.length > 0 && <ul>{imp.errors.slice(0, 100).map((e: { line: number; message: string }, i: number) => <li key={i}>Line {e.line}: {e.message}</li>)}</ul>}
    <div style={{ display: "flex", gap: 8 }}>
      <form action={commitImport}><input type="hidden" name="id" value={params.id} /><button disabled={imp.rows.length === 0}>Commit {imp.rows.length} codes</button></form>
      <form action={cancelImport}><input type="hidden" name="id" value={params.id} /><button>Cancel</button></form></div></main>);
}
