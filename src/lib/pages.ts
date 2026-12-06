import { getDb } from "./mongodb";
export const PAGE_SLUGS = ["about", "contact", "privacy", "terms", "refund"] as const;
const defaults: Record<string, { title: string; body: string }> = {
  about: { title: "About", body: "VampireMart is a digital-products store founded by Aniruddh and Harshit." },
  contact: { title: "Contact", body: "Questions about an order? Reach us using the email below and include your order number." },
  privacy: { title: "Privacy Policy", body: "At checkout we store the name, email and optional Discord username you enter, together with your order and payment records, in order to process and deliver your purchase.\n\n[Template text. Replace with your reviewed policy in Admin > Pages.]" },
  terms: { title: "Terms of Service", body: "[Not published yet. Add your terms in Admin > Pages.]" },
  refund: { title: "Refund Policy", body: "[Not published yet. Add your refund policy in Admin > Pages.]" },
};
export async function getPage(slug: string) {
  const d = await (await getDb()).collection("pages").findOne({ _id: slug as never });
  return { ...defaults[slug], ...(d ? { title: String(d.title), body: String(d.body) } : {}) };
}
