import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
const cell = (v: unknown) => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
export async function GET() {
  try { await requireAdmin(); } catch (r) { return r as Response; }
  const os = await (await getDb()).collection("orders").find().sort({ createdAt: -1 }).limit(5000).toArray();
  const rows = [["orderNumber", "email", "name", "total", "currency", "orderStatus", "paymentStatus", "deliveryStatus", "createdAt"], ...os.map((o) => [o.orderNumber, o.customer.email, o.customer.name, o.total, o.currency, o.orderStatus, o.paymentStatus, o.deliveryStatus, new Date(o.createdAt).toISOString()])];
  return new Response(rows.map((r) => r.map(cell).join(",")).join("\n"), { headers: { "Content-Type": "text/csv", "Content-Disposition": "attachment; filename=orders.csv" } });
}
