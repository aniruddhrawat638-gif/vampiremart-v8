import Shell from "@/components/storefront/Shell";
import { getContent } from "@/lib/content";
export const dynamic = "force-dynamic";
export const metadata = { title: "FAQ", alternates: { canonical: "/faq" } };
export default async function Faq() {
  const c = await getContent();
  return (<Shell><div className="wrap"><h1>FAQ</h1>
    {c.faq.length === 0 ? <p>No questions have been published yet.</p> : c.faq.map((f, i) => <details key={i}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div></Shell>);
}
