import { AGENT_SPEND_LIMIT, requireScope } from "@/lib/api/auth";
import { basketLines, writeBasket } from "@/lib/basket-store";
import { DELIVERY_FEE } from "@/lib/cart";
import { gbp } from "@/lib/products";

/** ASDA Demo API: place an order. Requires an access token for https://api.asda-demo.com with `create:orders`. */
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const caller = await requireScope(req, "create:orders");
  if (caller instanceof Response) return caller;

  const lines = await basketLines(caller.sub);
  if (!lines.length) return Response.json({ error: "basket_empty" }, { status: 409 });
  const total = lines.reduce((s, l) => s + l.total, 0) + DELIVERY_FEE;

  // Spending authority for delegated (agent) checkouts: bigger orders must be completed on the website,
  // where the step-up MFA policy applies.
  if (caller.delegation.length && total > AGENT_SPEND_LIMIT) {
    return Response.json(
      { error: "spend_limit_exceeded", total, limit: AGENT_SPEND_LIMIT, message: `Over the ${gbp(AGENT_SPEND_LIMIT)} limit for delegated checkouts` },
      { status: 403 }
    );
  }

  const orderNo = `ASDA-${Math.floor(100000 + Math.random() * 900000)}`;
  await writeBasket(caller.sub, {});

  // Attribution (FR-071 #6/#7): the order is tied to the customer (sub) AND everyone who acted for them (act chain).
  console.log(
    JSON.stringify({
      event: "agent_order",
      orderNo,
      customer: caller.sub,
      agent_id: caller.agentId ?? null,
      delegation: caller.delegation,
      client_id: caller.clientId,
      total
    })
  );
  return Response.json({ orderNo, total, placed_by: { agent_id: caller.agentId ?? null, delegation: caller.delegation, client_id: caller.clientId } });
}
