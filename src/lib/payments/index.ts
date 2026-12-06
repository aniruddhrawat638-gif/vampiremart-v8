import { famgateway } from "./famgateway";
import { atlos } from "./atlos";
import type { PaymentProviderAdapter } from "./types";
export { ProviderNotConfigured } from "./types";
export const getAdapter = (name: string): PaymentProviderAdapter => {
  if (name === "famgateway") return famgateway;
  if (name === "atlos") return atlos;
  throw new Error("Unknown provider");
};
