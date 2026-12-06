import { describe, it, expect, vi, beforeEach } from "vitest";
import { atlos, formatUnits } from "../src/lib/payments/atlos";
const stored = { providerMeta: { assetCode: "usdt", blockchainCode: "bsc", amount: "1000200", recipientAddress: "0xabc" }, amount: 100, currency: "INR", orderId: "o1" };
const reply = (body: unknown, ok = true) => ({ ok, status: ok ? 200 : 500, text: async () => JSON.stringify(body) });
beforeEach(() => { process.env.ATLOS_API_KEY = "k"; process.env.ATLOS_MERCHANT_ID = "m"; });
describe("formatUnits", () => { it("formats", () => { expect(formatUnits("1000200", 6)).toBe("1.0002"); expect(formatUnits("5", 6)).toBe("0.000005"); expect(formatUnits("2000000", 6)).toBe("2"); }); });
describe("atlos adapter (mocked fetch; verifies our code against the documented shapes, not the live API)", () => {
  it("maps documented statuses and flags mismatches", async () => {
    const g = (o: object) => vi.stubGlobal("fetch", vi.fn(async () => reply({ Id: "p1", AssetCode: "usdt", BlockchainCode: "bsc", Amount: "1000200", RecipientAddress: "0xabc", Status: 100, ...o })));
    g({}); expect((await atlos.fetchStatus("p1", stored)).status).toBe("PAID");
    g({ Status: 10 }); expect((await atlos.fetchStatus("p1", stored)).status).toBe("PROCESSING");
    g({ Status: 59 }); expect((await atlos.fetchStatus("p1", stored)).status).toBe("EXPIRED");
    g({ Amount: "1" }); expect((await atlos.fetchStatus("p1", stored)).mismatch).toBe("crypto amount mismatch");
    g({ RecipientAddress: "0xevil" }); expect((await atlos.fetchStatus("p1", stored)).mismatch).toBe("recipient address mismatch");
    g({ Status: 7 }); await expect(atlos.fetchStatus("p1", stored)).rejects.toThrow("unknown payment status");
  });
  it("sends ApiSecret header and creates asset->invoice->payment", async () => {
    const calls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: { headers: Record<string, string> }) => {
      calls.push(url.replace("https://api.atlos.io/gateway/rest/", "")); expect(init.headers.ApiSecret).toBe("k");
      if (url.endsWith("Asset/List")) return reply([{ Code: "usdt", Blockchains: [{ Code: "bsc", Decimals: 18 }] }]);
      if (url.endsWith("Invoice/Create")) return reply({ Id: "inv1", PaymentLink: "x" });
      return reply({ Id: "p1", Amount: "1000000000000000000", RecipientAddress: "0xabc" });
    }));
    const r = await atlos.createPayment({ orderId: "o1", amount: 100, currency: "INR", crypto: { assetCode: "USDT", blockchainCode: "BSC" } });
    expect(calls).toEqual(["Asset/List", "Invoice/Create", "Payment/Create"]); expect(r.providerTransactionId).toBe("p1"); expect(r.meta?.displayAmount).toBe("1");
  });
  it("rejects unsupported asset", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => reply([{ Code: "btc", Blockchains: [{ Code: "btc", Decimals: 8 }] }])));
    await expect(atlos.createPayment({ orderId: "o", amount: 1, currency: "INR", crypto: { assetCode: "usdt", blockchainCode: "bsc" } })).rejects.toThrow("Unsupported");
  });
});
