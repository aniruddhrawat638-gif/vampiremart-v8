import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
export const dynamic = "force-dynamic";
export default async function Audit() {
  await requireAdmin().catch(() => redirect("/admin/login"));
  const ls = await (await getDb()).collection("auditLogs").find().sort({ createdAt: -1 }).limit(300).toArray();
  return (<main style={{ padding: 24 }}><h1>Audit log</h1>{ls.length === 0 && <p>No entries yet.</p>}
    <table><thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead><tbody>
      {ls.map((l) => <tr key={String(l._id)}><td>{new Date(l.createdAt).toLocaleString("en-IN")}</td><td>{l.actorId}</td><td>{l.action}</td><td>{l.entityType} {l.entityId}</td><td>{JSON.stringify(l.metadata ?? {})}</td></tr>)}</tbody></table></main>);
}
