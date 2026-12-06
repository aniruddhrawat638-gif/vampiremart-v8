import { getDb } from "./mongodb";
export type Theme = { bg: string; surface: string; text: string; muted: string; accent: string; accent2: string; heading: string; body: string; radius: number };
export type Content = {
  storeName: string; logoUrl: string; announcement: string; heroTitle: string; heroSubtitle: string; heroImage: string; ctaLabel: string; ctaLink: string;
  contactEmail: string; footerText: string; theme: Theme; customCss: string;
  nav: { label: string; href: string }[]; blocks: { title: string; body: string; image: string }[];
  tracks: { title: string; artist: string; url: string }[]; faq: { q: string; a: string }[];
};
export const defaults: Content = {
  storeName: "VampireMart", logoUrl: "", announcement: "", heroTitle: "Digital goods, delivered with intent.",
  heroSubtitle: "Curated digital products for those who appreciate the finer details.", heroImage: "", ctaLabel: "Shop Now", ctaLink: "/products",
  contactEmail: "vampiremart.contact@gmail.com", footerText: "© VampireMart", customCss: "",
  theme: { bg: "#0b0708", surface: "#17100f", text: "#f5f0e6", muted: "#9a9490", accent: "#c9a24b", accent2: "#5a0f1e", heading: "Georgia, 'Times New Roman', serif", body: "system-ui, sans-serif", radius: 0 },
  nav: [{ label: "Shop", href: "/products" }, { label: "Cart", href: "/cart" }, { label: "Order status", href: "/order-status" }],
  blocks: [],
  tracks: ["Kangna", "Main Tera Boyfriend", "Bom Diggy Diggy", "Good Luck Charm", "Blue Eyes"].map((title) => ({ title, artist: "", url: "" })),
  faq: [],
};
export async function getContent(): Promise<Content> {
  const d = await (await getDb()).collection("storeSettings").findOne({ _id: "site" as never });
  const s = d?.content ?? {};
  return { ...defaults, ...s, theme: { ...defaults.theme, ...(s.theme ?? {}) } };
}
export async function saveContent(c: Content) {
  await (await getDb()).collection("storeSettings").updateOne({ _id: "site" as never }, { $set: { content: c, updatedAt: new Date() } }, { upsert: true });
}
