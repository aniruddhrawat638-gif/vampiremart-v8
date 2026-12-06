import { SITE_URL } from "@/lib/site";
export default function robots() {
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/orders", "/order-status", "/cart", "/checkout", "/order-success", "/payment-failed", "/payment-pending"] }], sitemap: `${SITE_URL}/sitemap.xml` };
}
