import { readBasket, writeBasket } from "@/lib/basket-store";
import type { ApiCaller } from "@/lib/api/auth";

/**
 * Baskets for the ASDA Demo API, for both guests and signed-in customers.
 *  - Signed-in customer: their Auth0 `app_metadata.basket` (shared with the website and the MCP server).
 *  - Signed-out Poppy agent: kept under the Poppy Session key. When the same Session signs in, the guest items are
 *    merged into the customer's basket and the guest copy is dropped, so nothing the agent added is lost.
 *
 * Demo only: guest baskets live in memory, or in Upstash Redis when KV_REST_API_URL / _TOKEN (or UPSTASH_REDIS_REST_*) are set
 * (needed on Vercel, where each serverless instance has its own memory).
 */
type Basket = Record<string, number>;

const memory = ((globalThis as unknown as { __guestBaskets?: Map<string, Basket> }).__guestBaskets ??= new Map());
// Vercel's Upstash integration sets KV_REST_API_*; plain Upstash uses UPSTASH_REDIS_REST_*. Accept either.
const redis = () => {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
};
const TTL = 60 * 60 * 24;

async function cmd(...args: (string | number)[]) {
  const r = redis()!;
  const res = await fetch(r.url, { method: "POST", headers: { authorization: `Bearer ${r.token}` }, body: JSON.stringify(args) });
  return (await res.json()).result;
}

const guestKey = (key: string) => `asda:poppy:basket:${key}`;

async function readGuest(key: string): Promise<Basket> {
  if (redis()) {
    const raw = await cmd("GET", guestKey(key));
    return raw ? JSON.parse(raw) : {};
  }
  return memory.get(key) ?? {};
}

async function writeGuest(key: string, basket: Basket) {
  if (redis()) {
    if (Object.keys(basket).length) await cmd("SET", guestKey(key), JSON.stringify(basket), "EX", TTL);
    else await cmd("DEL", guestKey(key));
    return;
  }
  if (Object.keys(basket).length) memory.set(key, basket);
  else memory.delete(key);
}

export async function readCallerBasket(caller: ApiCaller): Promise<Basket> {
  if (!caller.sub) return readGuest(caller.poppyKey!);
  const basket = await readBasket(caller.sub);
  // The same Poppy Session earlier shopped as a guest: carry that basket over to the customer.
  if (caller.poppyKey) {
    const guest = await readGuest(caller.poppyKey);
    if (Object.keys(guest).length) {
      for (const [id, qty] of Object.entries(guest)) basket[id] = Math.min(20, (basket[id] ?? 0) + qty);
      await writeBasket(caller.sub, basket);
      await writeGuest(caller.poppyKey, {});
      console.log(JSON.stringify({ event: "guest_basket_carried_over", customer: caller.sub, items: Object.keys(guest).length }));
    }
  }
  return basket;
}

export async function writeCallerBasket(caller: ApiCaller, basket: Basket) {
  if (!caller.sub) return writeGuest(caller.poppyKey!, basket);
  await writeBasket(caller.sub, basket);
}

import { byId } from "@/lib/products";

export function linesOf(basket: Basket) {
  return Object.entries(basket).flatMap(([id, qty]) => {
    const product = byId(id);
    return product && qty > 0 ? [{ product, qty, total: product.price * qty }] : [];
  });
}
