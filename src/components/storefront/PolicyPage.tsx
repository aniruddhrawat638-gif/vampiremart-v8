import Shell from "./Shell";
import { getPage } from "@/lib/pages";
import { getContent } from "@/lib/content";
export default async function PolicyPage({ slug }: { slug: string }) {
  const p = await getPage(slug); const c = await getContent();
  return <Shell><div className="wrap"><h1>{p.title}</h1><p style={{ whiteSpace: "pre-wrap" }}>{p.body}</p>
    {slug === "contact" && <p>Email: <a href={`mailto:${c.contactEmail}`}>{c.contactEmail}</a></p>}</div></Shell>;
}
