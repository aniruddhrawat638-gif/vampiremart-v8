import PolicyPage from "@/components/storefront/PolicyPage";
export const dynamic = "force-dynamic";
export const metadata = { title: "Contact", alternates: { canonical: "/contact" } };
export default function Page() { return <PolicyPage slug="contact" />; }
