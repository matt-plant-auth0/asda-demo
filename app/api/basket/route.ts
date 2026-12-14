import { requireScope } from "@/lib/api/auth";
import { basketLines, readBasket, writeBasket } from "@/lib/basket-store";
import { DELIVERY_FEE } from "@/lib/cart";
import { byId } from "@/lib/products";

/** ASDA Demo API: basket. Requires an access token for https://api.asda-demo.com with `write:basket`. */
export const dynamic = "force-dynamic";

async function view(sub: string) {
  const lines = await basketLines(sub);
  const subtotal = lines.reduce((s, l) => s + l.total, 0);
  return {
    lines: lines.map((l) => ({ product_id: l.product.id, name: l.product.name, qty: l.qty, total: l.total })),
    subtotal,
    delivery: lines.length ? DELIVERY_FEE : 0,
    total: lines.length ? subtotal + DELIVERY_FEE : 0
  };
}

export async function GET(req: Request) {
  const caller = await requireScope(req, "write:basket");
  if (caller instanceof Response) return caller;
  return Response.json(await view(caller.sub));
}

export async function POST(req: Request) {
  const caller = await requireScope(req, "write:basket");
  if (caller instanceof Response) return caller;
  const { product_id, quantity = 1 } = (await req.json().catch(() => ({}))) as { product_id?: string; quantity?: number };
  const product = product_id ? byId(product_id) : undefined;
  if (!product) return Response.json({ error: "unknown_product", product_id }, { status: 404 });
  const basket = await readBasket(caller.sub);
  basket[product.id] = Math.min(20, (basket[product.id] ?? 0) + Math.max(1, quantity));
  await writeBasket(caller.sub, basket);
  console.log(JSON.stringify({ event: "api_basket_add", customer: caller.sub, product: product.id, delegation: caller.delegation }));
  return Response.json({ added: product.name, ...(await view(caller.sub)) });
}

export async function DELETE(req: Request) {
  const caller = await requireScope(req, "write:basket");
  if (caller instanceof Response) return caller;
  const productId = new URL(req.url).searchParams.get("product_id");
  if (!productId) return Response.json({ error: "product_id_required" }, { status: 400 });
  const basket = await readBasket(caller.sub);
  delete basket[productId];
  await writeBasket(caller.sub, basket);
  return Response.json(await view(caller.sub));
}
