import { resolveCaller } from "@/lib/api/auth";
import { linesOf, readCallerBasket, writeCallerBasket } from "@/lib/api/guest-basket";
import { DELIVERY_FEE } from "@/lib/cart";
import { byId } from "@/lib/products";

/**
 * ASDA Demo API: basket. Works signed out (keyed by the Poppy Session) and signed in (the customer's basket).
 * Requires `write:basket` once there is an access token.
 */
export const dynamic = "force-dynamic";

const view = async (basket: Record<string, number>) => {
  const lines = linesOf(basket);
  const subtotal = lines.reduce((s, l) => s + l.total, 0);
  return {
    lines: lines.map((l) => ({ product_id: l.product.id, name: l.product.name, qty: l.qty, total: l.total })),
    subtotal,
    delivery: lines.length ? DELIVERY_FEE : 0,
    total: lines.length ? subtotal + DELIVERY_FEE : 0
  };
};

export async function GET(req: Request) {
  const caller = await resolveCaller(req, { scope: "write:basket", account: false });
  if (caller instanceof Response) return caller;
  return Response.json({ ...(await view(await readCallerBasket(caller))), signed_in: Boolean(caller.sub) });
}

export async function POST(req: Request) {
  const caller = await resolveCaller(req, { scope: "write:basket", account: false });
  if (caller instanceof Response) return caller;
  const { product_id, quantity = 1 } = (await req.json().catch(() => ({}))) as { product_id?: string; quantity?: number };
  const product = product_id ? byId(product_id) : undefined;
  if (!product) return Response.json({ error: "unknown_product", product_id }, { status: 404 });
  const basket = await readCallerBasket(caller);
  basket[product.id] = Math.min(20, (basket[product.id] ?? 0) + Math.max(1, quantity));
  await writeCallerBasket(caller, basket);
  console.log(JSON.stringify({ event: "api_basket_add", customer: caller.sub, poppy_session: caller.poppyKey ?? null, product: product.id, delegation: caller.delegation }));
  return Response.json({ added: product.name, ...(await view(basket)), signed_in: Boolean(caller.sub) });
}

export async function DELETE(req: Request) {
  const caller = await resolveCaller(req, { scope: "write:basket", account: false });
  if (caller instanceof Response) return caller;
  const productId = new URL(req.url).searchParams.get("product_id");
  if (!productId) return Response.json({ error: "product_id_required" }, { status: 400 });
  const basket = await readCallerBasket(caller);
  delete basket[productId];
  await writeCallerBasket(caller, basket);
  return Response.json({ ...(await view(basket)), signed_in: Boolean(caller.sub) });
}
