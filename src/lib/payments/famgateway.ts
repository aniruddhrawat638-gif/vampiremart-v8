import { PaymentProviderAdapter, ProviderNotConfigured } from "./types";
// NOT IMPLEMENTED. Needs from official FamGateway docs: base URL, auth method, create-payment and
// status endpoints, request/response fields, status->PaymentStatus map, polling limits.
const nope = () => { throw new ProviderNotConfigured("FamGateway adapter not implemented: requires official API documentation"); };
export const famgateway: PaymentProviderAdapter = { name: "famgateway", createPayment: async () => nope(), fetchStatus: async () => nope() };
