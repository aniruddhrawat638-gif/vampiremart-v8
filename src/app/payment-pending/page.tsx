import StatusInfo from "@/components/storefront/StatusInfo";
export const metadata = { title: "Order update", robots: { index: false } };
export default function Page({ searchParams }: { searchParams: { o?: string; e?: string } }) { return <StatusInfo kind="pending" sp={searchParams} />; }
