"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { AGENT_SPEND_LIMIT } from "@/lib/api/auth";
import { auth0 } from "@/lib/auth0";
import { clearCart, getCartLines, priceCart, readCart, writeCart } from "@/lib/cart";
import { clientName, recordOrder } from "@/lib/orders";
import { getExperiment, hasMfa, STEPUP_THRESHOLD } from "@/lib/experiment";

export async function addToBasket(formData: FormData) {
  const id = String(formData.get("id"));
  const cart = await readCart();
  cart[id] = (cart[id] ?? 0) + 1;
  await writeCart(cart);
  revalidatePath("/", "layout");
}

export async function setQuantity(formData: FormData) {
  const id = String(formData.get("id"));
  const qty = Number(formData.get("qty"));
  const cart = await readCart();
  if (qty > 0) cart[id] = qty;
  else delete cart[id];
  await writeCart(cart);
  revalidatePath("/", "layout");
}

// Simulated order placement - nothing is stored or charged.
export async function placeOrder() {
  const session = await auth0.getSession();
  if (!session) redirect("/auth/login?returnTo=/checkout");
  const experiment = getExperiment(session.user)?.welcome_offer;
  const lines = await getCartLines();
  const { total } = priceCart(lines, experiment);
  const poppy = await auth0.poppy.getContext();

  if (poppy.kind === "agent") {
    // A personal agent drives this browser. It cannot complete MFA, so instead of the step-up it is held to a spending limit:
    // bigger orders must be finished by the customer themselves.
    if (total > AGENT_SPEND_LIMIT) redirect("/checkout");
  } else if (total > STEPUP_THRESHOLD && !hasMfa(session.user)) {
    // Enforce step-up server-side too, so it cannot be skipped by posting the form directly.
    redirect("/checkout");
  }

  const orderNo = `ASDA-${Math.floor(100000 + Math.random() * 900000)}`;
  // Attribution (FR-071): tie the order to the customer (sub) AND the agent that acted for them (act.sub).
  console.log(
    JSON.stringify({
      event: poppy.kind === "agent" ? "agent_order" : "order",
      channel: "web",
      orderNo,
      customer: session.user.sub,
      agent_id: poppy.kind === "agent" ? poppy.act.sub : null,
      poppy_agent_id: poppy.kind === "agent" ? (poppy.act.poppy_agent_id ?? null) : null,
      client_id: poppy.kind === "agent" ? (poppy.act.client_id ?? null) : null,
      total
    })
  );
  const agentClient = poppy.kind === "agent" ? poppy.act.client_id : undefined;
  await recordOrder(session.user.sub, {
    orderNo,
    placedAt: new Date().toISOString(),
    total,
    items: lines.map((l) => ({ id: l.product.id, name: l.product.name, qty: l.qty, total: l.total })),
    channel: poppy.kind === "agent" ? "personal_agent" : "web",
    clientName: await clientName(poppy.kind === "agent" ? (agentClient ?? poppy.act.sub) : process.env.AUTH0_CLIENT_ID),
    clientId: poppy.kind === "agent" ? agentClient : process.env.AUTH0_CLIENT_ID,
    agent: poppy.kind === "agent" ? poppy.act.sub : undefined
  });
  await clearCart();
  redirect(`/checkout/confirmation?order=${orderNo}`);
}
