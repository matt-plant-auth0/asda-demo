import { cookies } from "next/headers";

import { byId, type Product } from "./products";

/**
 * The basket is a plain cookie ({ productId: qty }) - no database. Because it is just a cookie,
 * a guest's basket naturally survives signing up / logging in, which is the point of the demo.
 * (Anonymous session metadata is write-once, so it isn't a good place for a mutable basket.)
 */
const COOKIE = "asda_cart";

export type CartLine = { product: Product; qty: number; total: number };

export async function readCart(): Promise<Record<string, number>> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export async function writeCart(cart: Record<string, number>) {
  (await cookies()).set(COOKIE, JSON.stringify(cart), {
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
    sameSite: "lax"
  });
}

export async function clearCart() {
  (await cookies()).delete(COOKIE);
}

export async function getCartLines(): Promise<CartLine[]> {
  const cart = await readCart();
  return Object.entries(cart).flatMap(([id, qty]) => {
    const product = byId(id);
    return product && qty > 0 ? [{ product, qty, total: product.price * qty }] : [];
  });
}

export const DELIVERY_FEE = 4.5;

export function priceCart(lines: CartLine[], offer?: string) {
  const subtotal = lines.reduce((s, l) => s + l.total, 0);
  let delivery = lines.length ? DELIVERY_FEE : 0;
  let discount = 0;
  if (offer === "free_delivery") delivery = 0;
  if (offer === "five_off") discount = Math.min(5, subtotal);
  return { subtotal, delivery, discount, total: subtotal + delivery - discount };
}
