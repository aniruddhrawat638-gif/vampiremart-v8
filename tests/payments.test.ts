import { describe, it, expect } from "vitest";
import { canTransition, validateMatch } from "../src/lib/payments/transitions";
const p = { providerTransactionId: "t1", orderId: "o1", amount: 100, currency: "INR" };
const r = { providerTransactionId: "t1", providerStatus: "x", status: "PAID" as const, amount: 100, currency: "INR", orderReference: "o1" };
describe("payment transitions", () => {
  it("allows PENDING->PAID", () => expect(canTransition("PENDING", "PAID")).toBe(true));
  it("blocks FAILED->PAID", () => expect(canTransition("FAILED", "PAID")).toBe(false));
  it("blocks PAID->PAID", () => expect(canTransition("PAID", "PAID")).toBe(false));
});
describe("provider match validation", () => {
  it("accepts exact match", () => expect(validateMatch(p, r)).toBeNull());
  it("rejects amount", () => expect(validateMatch(p, { ...r, amount: 1 })).toBe("amount mismatch"));
  it("rejects currency", () => expect(validateMatch(p, { ...r, currency: "USD" })).toBe("currency mismatch"));
  it("rejects order", () => expect(validateMatch(p, { ...r, orderReference: "o2" })).toBe("order reference mismatch"));
  it("rejects txn", () => expect(validateMatch(p, { ...r, providerTransactionId: "t2" })).toBe("transaction id mismatch"));
});
