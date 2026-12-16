import { cookies } from "next/headers";
import { cache } from "react";

import { auth0 } from "./auth0";
import { basketEnabled, readBasket, writeBasket } from "./basket-store";
import { byId, type Product } from "./products";

/**
 * Basket = { productId: qty }, no database.
 *  - Guests: a plain cookie, so the basket survives signing up / logging in.
 *  - Signed in: the user's Auth0 `app_metadata.basket`, which the MCP server (ChatGPT) reads and writes too,
 *    so the website and the AI agent share one basket (demo only). Any guest cookie items are merged in on the
 *    next write, then the cookie is dropped. Reads never mutate cookies (they run during rendering).
 * (Anonymous session metadata is write-once, so it isn't a good place for a mutable basket.)
 */
const COOKIE = "asda_cart";

export type CartLine = { product: Product; qty: number; total: number };

type Cart = Record<string, number>;

async function readCookieCart(): Promise<Cart> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

/** The signed-in user's id when the shared basket is available, otherwise null (guest or no M2M credentials). */
async function sharedBasketUser(): Promise<string | null> {
  if (!basketEnabled()) return null;
  return (await auth0.getSession())?.user.sub ?? null;
}

// The header and the page both read the basket on every request. Share one Management API read per request,
// and drop it on writes so a server action's re-render never sees a stale basket.
const requestBasket = cache(() => ({ read: null as Promise<Cart> | null }));

/** True when this browser still holds a guest basket cookie that has not been saved to the account yet. */
export async function hasCookieCart(): Promise<boolean> {
  return Object.keys(await readCookieCart()).length > 0;
}

export function readCart(): Promise<Cart> {
  const holder = requestBasket();
  return (holder.read ??= loadCart());
}

async function loadCart(): Promise<Cart> {
  const cookieCart = await readCookieCart();
  const uid = await sharedBasketUser();
  if (!uid) return cookieCart;
  try {
    const merged: Cart = { ...(await readBasket(uid)) };
    for (const [id, qty] of Object.entries(cookieCart)) merged[id] = (merged[id] ?? 0) + qty;
    return merged;
  } catch (err) {
    // Never take the whole site down because the Management API hiccupped.
    console.warn("[asda-demo] shared basket unavailable, using cookie basket:", (err as Error).message);
    return cookieCart;
  }
}

export async function writeCart(cart: Cart) {
  requestBasket().read = null;
  const uid = await sharedBasketUser();
  if (uid) {
    await writeBasket(uid, cart);
    (await cookies()).delete(COOKIE); // any guest items were merged into `cart` by readCart()
    return;
  }
  (await cookies()).set(COOKIE, JSON.stringify(cart), {
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
    sameSite: "lax"
  });
}

export async function clearCart() {
  requestBasket().read = null;
  const uid = await sharedBasketUser();
  if (uid) await writeBasket(uid, {});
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
