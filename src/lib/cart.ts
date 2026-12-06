export type CartItem = { productId: string; title: string; price: number; image?: string; quantity: number };
const K = "vm_cart";
export function readCart(): CartItem[] { try { const v = JSON.parse(localStorage.getItem(K) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } }
export function writeCart(c: CartItem[]) { try { localStorage.setItem(K, JSON.stringify(c)); } catch { /* storage unavailable */ } window.dispatchEvent(new Event("vm-cart")); }
