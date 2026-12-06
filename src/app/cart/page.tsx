import Shell from "@/components/storefront/Shell";
import CartView from "@/components/storefront/CartView";
export const metadata = { title: "Cart", robots: { index: false } };
export default function Cart() { return <Shell><div className="wrap"><h1>Your cart</h1><CartView /></div></Shell>; }
