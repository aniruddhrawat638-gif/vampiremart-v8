import Shell from "@/components/storefront/Shell";
import CheckoutForm from "@/components/storefront/CheckoutForm";
export const metadata = { title: "Checkout", robots: { index: false } };
export default function Checkout() { return <Shell><div className="wrap"><h1>Checkout</h1><CheckoutForm /></div></Shell>; }
