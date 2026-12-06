import PolicyPage from "@/components/storefront/PolicyPage";
export const dynamic = "force-dynamic";
export const metadata = { title: "About", alternates: { canonical: "/about" } };
export default function Page() { return <PolicyPage slug="about" />; }
