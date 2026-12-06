import PolicyPage from "@/components/storefront/PolicyPage";
export const dynamic = "force-dynamic";
export const metadata = { title: "Privacy Policy", alternates: { canonical: "/privacy" } };
export default function Page() { return <PolicyPage slug="privacy" />; }
