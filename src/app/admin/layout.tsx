import Link from "next/link";
import { logout } from "./actions";
const links = [["Dashboard", "/admin"], ["Products", "/admin/products"], ["Inventory", "/admin/inventory"], ["Orders", "/admin/orders"], ["Payments", "/admin/payments"], ["Analytics", "/admin/analytics"], ["Movements", "/admin/movements"], ["Audit", "/admin/audit"], ["Pages", "/admin/pages"]];
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (<div className="ad" style={{ background: "#000", color: "#fff", minHeight: "100vh", fontFamily: "system-ui, sans-serif" }}>
    <style>{`.ad a{color:#c9a24b}.ad table{width:100%;border-collapse:collapse}.ad td,.ad th{border-bottom:1px solid #333;padding:6px;text-align:left;vertical-align:top}.ad input,.ad select,.ad textarea{background:#111;color:#fff;border:1px solid #333;padding:6px}.ad button{background:#111;color:#c9a24b;border:1px solid #c9a24b;padding:6px 12px;cursor:pointer}.ad details{border:1px solid #222;padding:8px;margin:8px 0}`}</style>
    <nav style={{ display: "flex", gap: 14, flexWrap: "wrap", padding: 12, borderBottom: "1px solid #333", alignItems: "center" }}>
      {links.map(([l, h]) => <Link key={h} href={h}>{l}</Link>)}<form action={logout}><button>Logout</button></form></nav>{children}</div>);
}
