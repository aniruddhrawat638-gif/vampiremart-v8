import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ObjectId } from "mongodb";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
import { verifyPayment } from "@/lib/payments/verify";
export const dynamic = "force-dynamic";
async function retry(fd: FormData) {
  "use server";
  const a = await requireAdmin().catch(() => redirect("/admin/login"));
  const id = String(fd.get("id"));
  if (!/^[a-f0-9]{24}$/.test(id)) return;
  await verifyPayment(new ObjectId(id), { type: "admin", id: a.id });
  revalidatePath("/admin/payments");
}
export default async function Payments() {
  await requireAdmin().catch(() => redirect("/admin/login"));
  const ps = await (await getDb()).collection("payments").find().sort({ createdAt: -1 }).limit(50).toArray();
  return (<main style={{ padding: 24 }}><h1>Payments</h1>{ps.length === 0 && <p>No payments yet.</p>}
    <table><thead><tr><th>Order</th><th>Provider</th><th>Amount</th><th>Status</th><th>Txn</th><th>Verification</th><th /></tr></thead><tbody>
      {ps.map((p) => <tr key={String(p._id)}><td>{String(p.orderId)}</td><td>{p.provider}</td><td>{p.amount} {p.currency}</td><td>{p.status}</td><td>{p.providerTransactionId ?? "—"}</td><td>{p.verificationState}</td>
        <td>{(p.status === "PENDING" || p.status === "PROCESSING") && <form action={retry}><input type="hidden" name="id" value={String(p._id)} /><button>Verify now</button></form>}</td></tr>)}
    </tbody></table></main>);
}
