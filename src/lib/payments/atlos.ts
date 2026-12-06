import { CreateInput, CreateResult, PaymentProviderAdapter, PaymentStatus, ProviderNotConfigured, ProviderStatusResult, StoredPayment } from "./types";
/**
 * ATLOS adapter built from the official docs (https://atlos.io/docs/api/overview):
 * base https://api.atlos.io/gateway/rest/, auth header `ApiSecret`, POST JSON.
 * Flow ("Build your own UI"): Asset/List -> Invoice/Create -> Payment/Create; status via Payment/Get (poll only, no postbacks).
 * UNTESTED against the live API. Assumptions: JSON request bodies; raw-object responses as in the docs' examples.
 */
const BASE = "https://api.atlos.io/gateway/rest/";
// Payment/Get "Status Values": 0 new, 10 pending (in mempool), 100 success, 55 canceled, 59 expired.
const MAP: Record<number, PaymentStatus> = { 0: "PENDING", 10: "PROCESSING", 100: "PAID", 55: "FAILED", 59: "EXPIRED" };
async function call<T>(path: string, body: unknown): Promise<T> {
  const secret = process.env.ATLOS_API_KEY;
  if (!secret) throw new ProviderNotConfigured("ATLOS_API_KEY is not set");
  const r = await fetch(BASE + path, { method: "POST", headers: { "Content-Type": "application/json", ApiSecret: secret }, body: JSON.stringify(body), cache: "no-store" });
  const text = await r.text(); let j: unknown;
  try { j = JSON.parse(text); } catch { throw new Error(`ATLOS ${path}: non-JSON response (HTTP ${r.status})`); }
  if (!r.ok) throw new Error(`ATLOS ${path}: HTTP ${r.status}`);
  return j as T;
}
/** "1000200" with 6 decimals -> "1.0002" (amounts are integers in smallest units per the docs). */
export function formatUnits(raw: string, decimals: number): string {
  if (!/^\d+$/.test(raw)) throw new Error("bad amount");
  if (decimals <= 0) return raw;
  const s = raw.padStart(decimals + 1, "0"); const i = s.slice(0, -decimals), f = s.slice(-decimals).replace(/0+$/, "");
  return f ? `${i}.${f}` : i;
}
type Asset = { Code: string; Blockchains: { Code: string; Decimals: string | number }[] };
export const atlos: PaymentProviderAdapter = {
  name: "atlos",
  async createPayment(i: CreateInput): Promise<CreateResult> {
    const merchantId = process.env.ATLOS_MERCHANT_ID;
    if (!merchantId || !process.env.ATLOS_API_KEY) throw new ProviderNotConfigured("ATLOS_API_KEY / ATLOS_MERCHANT_ID not set");
    if (!i.crypto) throw new Error("Asset and network are required for ATLOS");
    const { assetCode, blockchainCode } = i.crypto;
    const assets = await call<Asset[]>("Asset/List", { MerchantId: merchantId, OrderAmount: i.amount, OrderCurrency: i.currency });
    const chain = assets.find((a) => a.Code.toLowerCase() === assetCode.toLowerCase())?.Blockchains.find((b) => b.Code.toLowerCase() === blockchainCode.toLowerCase());
    if (!chain) throw new Error("Unsupported asset/network for this merchant");
    const inv = await call<{ Id: string; PaymentLink: string }>("Invoice/Create", { MerchantId: merchantId, OrderId: i.orderId, OrderAmount: i.amount, OrderCurrency: i.currency, UserName: i.customerName, UserEmail: i.customerEmail, Memo: `Order ${i.orderId}` });
    if (!inv?.Id) throw new Error("ATLOS Invoice/Create returned no Id");
    const pay = await call<{ Id: string; Amount: string; RecipientAddress: string }>("Payment/Create", { InvoiceId: inv.Id, AssetCode: assetCode.toLowerCase(), BlockchainCode: blockchainCode.toLowerCase(), IsEvm: false, UserAddress: null });
    if (!pay?.Id || !pay.RecipientAddress || !pay.Amount) throw new Error("ATLOS Payment/Create returned incomplete data");
    return { providerTransactionId: String(pay.Id), meta: { invoiceId: inv.Id, assetCode: assetCode.toLowerCase(), blockchainCode: blockchainCode.toLowerCase(), amount: String(pay.Amount), recipientAddress: pay.RecipientAddress, displayAmount: formatUnits(String(pay.Amount), Number(chain.Decimals)) } };
  },
  async fetchStatus(ref: string, p?: StoredPayment): Promise<ProviderStatusResult> {
    const g = await call<Record<string, unknown>>("Payment/Get", { PaymentId: ref });
    const code = Number(g.Status); const status = MAP[code];
    if (!status) throw new Error(`ATLOS: unknown payment status ${String(g.Status)}`);
    const m = p?.providerMeta; let mismatch: string | undefined;
    if (!m) mismatch = "missing stored payment details";
    else if (String(g.Id) !== ref) mismatch = "payment id mismatch";
    else if (String(g.AssetCode).toLowerCase() !== String(m.assetCode) || String(g.BlockchainCode).toLowerCase() !== String(m.blockchainCode)) mismatch = "asset/network mismatch";
    else if (String(g.Amount) !== String(m.amount)) mismatch = "crypto amount mismatch";
    else if (String(g.RecipientAddress) !== String(m.recipientAddress)) mismatch = "recipient address mismatch";
    // Payment/Get has no order/fiat fields, so order binding comes from our stored paymentId->order link plus the checks above.
    return { providerTransactionId: String(g.Id), providerStatus: String(code), status, amount: p?.amount ?? 0, currency: p?.currency ?? "", orderReference: String(p?.orderId ?? ""), mismatch };
  },
};
