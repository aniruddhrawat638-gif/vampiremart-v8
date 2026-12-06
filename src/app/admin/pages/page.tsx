import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getPage, PAGE_SLUGS } from "@/lib/pages";
import { savePage } from "../actions";
export const dynamic = "force-dynamic";
export default async function Pages() {
  await requireAdmin().catch(() => redirect("/admin/login"));
  const ps = await Promise.all(PAGE_SLUGS.map(async (s) => ({ s, ...(await getPage(s)) })));
  return (<main style={{ padding: 24, maxWidth: 680 }}><h1>Pages</h1><p>Edit About, Contact, Privacy, Terms and Refund pages. Have legal text reviewed by a professional.</p>
    {ps.map((p) => <details key={p.s}><summary>/{p.s}</summary><form action={savePage} style={{ display: "grid", gap: 6 }}><input type="hidden" name="slug" value={p.s} />
      <input name="title" defaultValue={p.title} /><textarea name="body" rows={10} defaultValue={p.body} /><button>Save</button></form></details>)}</main>);
}
