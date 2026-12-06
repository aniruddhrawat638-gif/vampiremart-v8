import PolicyPage from "@/components/storefront/PolicyPage";
export const dynamic = "force-dynamic";
export const metadata = { title: "Refund Policy", alternates: { canonical: "/refund" } };
export default function Page() { return <PolicyPage slug="refund" />; }
