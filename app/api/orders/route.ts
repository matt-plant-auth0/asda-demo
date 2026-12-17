import { AGENT_SPEND_LIMIT, resolveCaller } from "@/lib/api/auth";
import { linesOf, readCallerBasket, writeCallerBasket } from "@/lib/api/guest-basket";
import { DELIVERY_FEE } from "@/lib/cart";
import { clientName, recordOrder } from "@/lib/orders";
import { gbp } from "@/lib/products";

/**
 * ASDA Demo API: place an order. Needs the customer's account with `create:orders`: a signed-out agent gets the
 * Poppy sign-in challenge (401 + WWW-Authenticate naming the scope), signs the user in, and retries.
 */
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const caller = await resolveCaller(req, { scope: "create:orders", account: true });
  if (caller instanceof Response) return caller;

  const basket = await readCallerBasket(caller); // also carries a guest basket over to the customer
  const lines = linesOf(basket);
  if (!lines.length) return Response.json({ error: "basket_empty" }, { status: 409 });
  const total = lines.reduce((s, l) => s + l.total, 0) + DELIVERY_FEE;

  // Spending authority for delegated (agent) checkouts: bigger orders must be completed on the website,
  // where the step-up MFA policy applies.
  if (caller.delegation.length && total > AGENT_SPEND_LIMIT) {
    return Response.json(
      { error: "spend_limit_exceeded", total, limit: AGENT_SPEND_LIMIT, message: `Over the ${gbp(AGENT_SPEND_LIMIT)} limit for delegated checkouts. Ask the customer to finish on the website.` },
      { status: 403 }
    );
  }

  const orderNo = `ASDA-${Math.floor(100000 + Math.random() * 900000)}`;
  await writeCallerBasket(caller, {});

  // How was it placed? A Poppy session means a personal agent. Otherwise an exchanged token (MCP) means a third-party agent,
  // named by the client at the end of the delegation chain (e.g. ChatGPT), not by our own MCP server's client.
  const personal = Boolean(caller.poppyKey);
  const originId = personal ? caller.clientId : (caller.delegation.at(-1) ?? caller.clientId);
  await recordOrder(caller.sub!, {
    orderNo,
    placedAt: new Date().toISOString(),
    total,
    items: lines.map((l) => ({ id: l.product.id, name: l.product.name, qty: l.qty, total: l.total })),
    channel: personal ? "personal_agent" : "third_party_agent",
    clientName: await clientName(originId),
    clientId: originId,
    agent: caller.agentId
  });

  // Attribution (FR-071 #6/#7): the order is tied to the customer (sub) AND everyone who acted for them (act chain).
  console.log(
    JSON.stringify({
      event: "agent_order",
      orderNo,
      customer: caller.sub,
      agent_id: caller.agentId ?? null,
      delegation: caller.delegation,
      client_id: caller.clientId,
      poppy_session: caller.poppyKey ?? null,
      total
    })
  );
  return Response.json({ orderNo, total, placed_by: { agent_id: caller.agentId ?? null, delegation: caller.delegation, client_id: caller.clientId } });
}
