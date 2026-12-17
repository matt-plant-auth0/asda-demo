import Link from "next/link";
import { redirect } from "next/navigation";

import { placeOrder } from "@/app/actions";
import { formatAddress } from "@/lib/address";
import { AGENT_SPEND_LIMIT } from "@/lib/api/auth";
import { auth0 } from "@/lib/auth0";
import { getCartLines, hasCookieCart, priceCart } from "@/lib/cart";
import { getExperiment, hasMfa, MFA_ACR, OFFERS, STEPUP_THRESHOLD } from "@/lib/experiment";
import { gbp } from "@/lib/products";

export default async function Checkout({ searchParams }: PageProps<"/checkout">) {
  const [session, lines] = await Promise.all([auth0.getSession(), getCartLines()]);

  if (!lines.length) {
    return (
      <div className="card text-center">
        <h1 className="text-2xl font-black">Nothing to check out</h1>
        <Link href="/products" className="btn btn-primary mt-4">
          Browse groceries
        </Link>
      </div>
    );
  }

  // Guests can build a basket freely; an account is only needed at checkout.
  if (!session) {
    return (
      <div className="card mx-auto max-w-lg text-center">
        <h1 className="text-2xl font-black">Sign in to check out</h1>
        <p className="mt-2 text-sm text-black/70">
          Your basket ({lines.reduce((s, l) => s + l.qty, 0)} items) is saved and will be waiting for you.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <a href="/auth/login?returnTo=/checkout" className="btn btn-primary">
            Sign in
          </a>
          <a href="/auth/login?screen_hint=signup&returnTo=/checkout" className="btn btn-outline">
            Create an account
          </a>
        </div>
      </div>
    );
  }

  const experiment = getExperiment(session.user);
  const offer = experiment?.welcome_offer ? OFFERS[experiment.welcome_offer] : undefined;
  const { subtotal, delivery, discount, total } = priceCart(lines, experiment?.welcome_offer);

  const poppy = await auth0.poppy.getContext();
  const isAgent = poppy.kind === "agent";
  // Agents can't complete MFA in a browser join, so they get a spending limit instead of the step-up.
  const overAgentLimit = isAgent && total > AGENT_SPEND_LIMIT;
  // The agent can't finish this order, so save its basket to the customer's account (via the handoff route, which also clears
  // the agent's guest cookie) and the customer can complete it from their own browser. `handoff` guards against a redirect loop.
  if (overAgentLimit && !(await searchParams).handoff && (await hasCookieCart())) redirect("/checkout/handoff");
  const needsStepUp = !isAgent && total > STEPUP_THRESHOLD && !hasMfa(session.user);
  const stepUpHref = `/auth/login?returnTo=/checkout&acr_values=${encodeURIComponent(MFA_ACR)}`;

  return (
    <div className="grid gap-6 md:grid-cols-3">
      <div className="card md:col-span-2">
        <h1 className="mb-1 text-2xl font-black">Checkout</h1>
        <p className="mb-4 text-sm text-black/60">
          Simulated checkout, no payment taken
        </p>
        <ul className="divide-y text-sm">
          {lines.map(({ product, qty, total }) => (
            <li key={product.id} className="flex justify-between py-2">
              <span>{qty} × {product.name}</span>
              <span>{gbp(total)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-5 rounded-xl bg-asda-light p-4 text-sm">
          <p className="font-bold">Delivery address</p>
          <p className="text-black/60">
            {session.user.name ?? session.user.email}, {formatAddress()}
          </p>
          <Link href="/account/addresses" className="text-xs font-bold text-asda-dark underline">
            View saved addresses
          </Link>
        </div>
        <div className="mt-3 rounded-xl bg-asda-light p-4 text-sm">
          <p className="font-bold">Payment</p>
          <p className="text-black/60">Visa ending 4242 (dummy)</p>
        </div>
      </div>

      <div className="card h-fit">
        <h2 className="text-lg font-black">Order total</h2>
        <dl className="mt-3 space-y-1 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{gbp(subtotal)}</dd></div>
          <div className="flex justify-between"><dt>Delivery</dt><dd>{delivery ? gbp(delivery) : "FREE"}</dd></div>
          {discount > 0 && (
            <div className="flex justify-between text-asda-dark"><dt>Welcome offer</dt><dd>−{gbp(discount)}</dd></div>
          )}
          <div className="flex justify-between border-t pt-2 text-base font-black"><dt>Total</dt><dd>{gbp(total)}</dd></div>
        </dl>
        {offer && (
          <p className="mt-3 rounded-lg bg-asda-light p-2 text-xs font-bold">🎉 {offer.blurb}</p>
        )}
        {overAgentLimit ? (
          <div className="mt-4 rounded-[3px] border border-asda-dark bg-asda-light p-3 text-sm">
            <p className="font-bold">Over the agent spending limit</p>
            <p className="mt-1 text-black/70">
              Orders over {gbp(AGENT_SPEND_LIMIT)} placed through a personal agent must be completed by the customer in their own browser. This basket has been saved to the customer&apos;s account, so it will be waiting for them when they sign in at asda-demo-one.vercel.app.
            </p>
          </div>
        ) : needsStepUp ? (
          <div className="mt-4 rounded-[3px] border border-asda-dark bg-asda-light p-3 text-sm">
            <p className="font-bold">🔒 Extra security for larger orders</p>
            <p className="mt-1 text-black/70">
              Orders over £{STEPUP_THRESHOLD} need a quick second check. You&apos;ll come straight back to your basket.
            </p>
            <a href={stepUpHref} className="btn btn-primary mt-3 w-full">
              Verify it&apos;s you
            </a>
          </div>
        ) : (
          <form action={placeOrder}>
            <button className="btn btn-primary mt-4 w-full">Place order</button>
            {total > STEPUP_THRESHOLD && <p className="mt-2 text-center text-xs text-asda-dark">✓ Verified with MFA</p>}
          </form>
        )}
      </div>
    </div>
  );
}
