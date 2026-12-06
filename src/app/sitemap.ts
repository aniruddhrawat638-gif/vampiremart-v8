import { SITE_URL } from "@/lib/site";
export default function sitemap() { return ["", "/products", "/about", "/contact", "/faq", "/privacy", "/terms", "/refund"].map((p) => ({ url: SITE_URL + p, lastModified: new Date() })); }
