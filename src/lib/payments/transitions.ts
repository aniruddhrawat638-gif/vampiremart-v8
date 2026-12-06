import type { PaymentStatus, ProviderStatusResult } from "./types";
const T: Record<PaymentStatus, PaymentStatus[]> = {
  CREATED: ["PENDING", "FAILED", "EXPIRED"],
  PENDING: ["PROCESSING", "PAID", "FAILED", "EXPIRED", "REVIEW"],
  PROCESSING: ["PAID", "FAILED", "EXPIRED", "REVIEW"],
  PAID: ["REFUND_PENDING", "REVIEW"], REFUND_PENDING: ["REFUNDED", "REVIEW"],
  FAILED: [], EXPIRED: ["REVIEW"], REFUNDED: [], REVIEW: [],
};
export const canTransition = (a: PaymentStatus, b: PaymentStatus) => T[a].includes(b);
export const POLLABLE: PaymentStatus[] = ["PENDING", "PROCESSING"];
/** Returns null when provider data matches our records, else the mismatch reason. */
export function validateMatch(p: { providerTransactionId: string; orderId: unknown; amount: number; currency: string }, r: ProviderStatusResult) {
  if (r.providerTransactionId !== p.providerTransactionId) return "transaction id mismatch";
  if (r.orderReference !== String(p.orderId)) return "order reference mismatch";
  if (r.amount !== p.amount) return "amount mismatch";
  if (r.currency !== p.currency) return "currency mismatch";
  return null;
}
