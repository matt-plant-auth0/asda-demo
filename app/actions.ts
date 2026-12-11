"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth0 } from "@/lib/auth0";
import { clearCart, getCartLines, priceCart, readCart, writeCart } from "@/lib/cart";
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
  // Enforce step-up server-side too, so it cannot be skipped by posting the form directly.
  const { total } = priceCart(await getCartLines(), getExperiment(session.user)?.welcome_offer);
  if (total > STEPUP_THRESHOLD && !hasMfa(session.user)) redirect("/checkout");
  const orderNo = `ASDA-${Math.floor(100000 + Math.random() * 900000)}`;
  await clearCart();
  redirect(`/checkout/confirmation?order=${orderNo}`);
}
