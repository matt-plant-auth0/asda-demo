import { NextResponse } from "next/server";

import { auth0 } from "@/lib/auth0";
import { readCart, writeCart } from "@/lib/cart";

/**
 * Save a personal agent's basket to the customer's account. The agent shopped as a guest (basket in a cookie in its browser) and
 * signed in, but the cookie is only merged into app_metadata on the next basket write. When the agent is stopped at checkout
 * (over its spending limit) nothing writes, so the customer would open their own browser to an empty basket.
 * writeCart() merges the cookie into app_metadata.basket and deletes the cookie (so the agent's own view isn't double counted).
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const dest = new URL("/checkout?handoff=1", req.url);
  const session = await auth0.getSession();
  if (!session) return NextResponse.redirect(dest);
  try {
    await writeCart(await readCart());
    console.log(JSON.stringify({ event: "agent_basket_saved", customer: session.user.sub, channel: "web" }));
  } catch (err) {
    console.error("[asda-demo] could not save the agent's basket:", (err as Error).message);
  }
  return NextResponse.redirect(dest);
}
