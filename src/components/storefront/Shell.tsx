import Link from "next/link";
import { getContent } from "@/lib/content";
import CartLink from "./CartLink";
import Music from "./Music";
const GOTHIC = `.vm{line-height:1.7}.vm h1{letter-spacing:.04em}.vm h2{border-bottom:1px solid #ffffff22;padding-bottom:8px;letter-spacing:.06em}.vm header nav a{text-transform:uppercase;letter-spacing:.2em;font-size:12px;text-decoration:none;transition:color .3s}.vm header nav a:hover{color:var(--accent)}.vm .btn{text-transform:uppercase;letter-spacing:.18em;font-size:12px;transition:all .35s}.vm .card{transition:border-color .35s,transform .35s}.vm .card:hover{border-color:var(--accent);transform:translateY(-3px)}.vm .hero{min-height:70vh;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:inset 0 0 160px #000}.vm footer{margin-top:64px}.vm details{border-bottom:1px solid #ffffff22;padding:8px 0}`;
export default async function Shell({ children }: { children: React.ReactNode }) {
  const c = await getContent(); const t = c.theme;
  const vars = { "--bg": t.bg, "--surface": t.surface, "--text": t.text, "--muted": t.muted, "--accent": t.accent, "--accent2": t.accent2, "--heading": t.heading, "--body": t.body, "--radius": `${t.radius}px` } as React.CSSProperties;
  const css = `.vm{background:var(--bg);color:var(--text);font-family:var(--body);min-height:100vh}.vm h1,.vm h2,.vm h3{font-family:var(--heading);font-weight:400}.vm a{color:inherit}.vm .btn{display:inline-block;padding:12px 28px;border:1px solid var(--accent);color:var(--accent);background:transparent;border-radius:var(--radius);cursor:pointer;font:inherit}.vm .btn:hover{background:var(--accent);color:var(--bg)}.vm .card{background:var(--surface);border:1px solid #ffffff22;border-radius:var(--radius);padding:12px}.vm .wrap{max-width:1100px;margin:0 auto;padding:24px}.vm input,.vm select,.vm textarea{background:var(--surface);color:var(--text);border:1px solid #ffffff33;padding:8px;border-radius:var(--radius);font:inherit}.vm .muted{color:var(--muted)}@media (prefers-reduced-motion:reduce){.vm *{transition:none!important;animation:none!important}}`
    + GOTHIC + c.customCss;
  return (<div className="vm" style={vars}><style dangerouslySetInnerHTML={{ __html: css }} />
    {c.announcement && <div style={{ background: "var(--accent2)", padding: 8, textAlign: "center" }}>{c.announcement}</div>}
    <header className="wrap" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, borderBottom: "1px solid #ffffff22" }}>
      <Link href="/" style={{ textDecoration: "none", color: "var(--accent)" }}>
        {c.logoUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={c.logoUrl} alt={c.storeName} style={{ height: 40 }} /> : <strong>{c.storeName}</strong>}</Link>
      <nav style={{ display: "flex", gap: 16 }}>{c.nav.map((n, i) => n.label === "Cart" ? <CartLink key={i} href={n.href} label={n.label} /> : <Link key={i} href={n.href}>{n.label}</Link>)}</nav>
    </header>
    <main>{children}</main>
    <footer className="wrap" style={{ borderTop: "1px solid #ffffff22" }}>
      <p>{(["about","contact","faq","privacy","terms","refund"] as const).map((k) => <Link key={k} href={`/${k}`} style={{ marginRight: 12 }}>{k === "faq" ? "FAQ" : k === "refund" ? "Refund Policy" : k === "terms" ? "Terms" : k === "privacy" ? "Privacy" : k[0].toUpperCase() + k.slice(1)}</Link>)}</p><p className="muted">{c.footerText} · {c.contactEmail}</p>
      <Music tracks={c.tracks} />
    </footer></div>);
}
