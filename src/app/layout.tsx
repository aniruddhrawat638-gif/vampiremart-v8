import type { Metadata } from "next";
import { SITE_URL } from "@/lib/site";
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL), title: { default: "VampireMart", template: "%s | VampireMart" },
  description: "VampireMart — curated digital products.", alternates: { canonical: "/" },
  openGraph: { url: SITE_URL, siteName: "VampireMart", type: "website" },
};
export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body style={{ background: "#000", color: "#f5f0e6", fontFamily: "serif" }}>{children}</body></html>;
}
