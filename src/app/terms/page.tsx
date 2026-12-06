import PolicyPage from "@/components/storefront/PolicyPage";
export const dynamic = "force-dynamic";
export const metadata = { title: "Terms of Service", alternates: { canonical: "/terms" } };
export default function Page() { return <PolicyPage slug="terms" />; }
