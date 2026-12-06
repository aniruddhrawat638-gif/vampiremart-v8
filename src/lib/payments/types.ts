export type PaymentStatus = "CREATED" | "PENDING" | "PROCESSING" | "PAID" | "FAILED" | "EXPIRED" | "REFUND_PENDING" | "REFUNDED" | "REVIEW";
export interface ProviderStatusResult {
  providerTransactionId: string; providerStatus: string; status: PaymentStatus;
  amount: number; currency: string; orderReference: string;
  /** Set by an adapter when provider data contradicts what we stored at creation; forces REVIEW. */
  mismatch?: string;
}
export interface CreateInput {
  orderId: string; amount: number; currency: string; customerEmail?: string; customerName?: string;
  crypto?: { assetCode: string; blockchainCode: string };
}
export interface CreateResult { providerTransactionId: string; redirectUrl?: string; meta?: Record<string, unknown> }
export interface StoredPayment { providerMeta?: Record<string, unknown> | null; amount: number; currency: string; orderId: unknown }
export interface PaymentProviderAdapter {
  name: "famgateway" | "atlos";
  createPayment(i: CreateInput): Promise<CreateResult>;
  /** Authenticated server-side status fetch. Must map provider statuses to PaymentStatus; unknown statuses must throw. */
  fetchStatus(providerTransactionId: string, stored?: StoredPayment): Promise<ProviderStatusResult>;
}
export class ProviderNotConfigured extends Error {}
