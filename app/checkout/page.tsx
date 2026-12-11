import Link from "next/link";

import { placeOrder } from "@/app/actions";
import { auth0 } from "@/lib/auth0";
import { getCartLines, priceCart } from "@/lib/cart";
import { getExperiment, OFFERS } from "@/lib/experiment";
import { gbp } from "@/lib/products";

export default async function Checkout() {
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

  return (
    <div className="grid gap-6 md:grid-cols-3">
      <div className="card md:col-span-2">
        <h1 className="mb-1 text-2xl font-black">Checkout</h1>
        <p className="mb-4 text-sm text-black/60">
          Delivering to {session.user.name ?? session.user.email} · Simulated checkout, no payment taken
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
        <form action={placeOrder}>
          <button className="btn btn-primary mt-4 w-full">Place order</button>
        </form>
      </div>
    </div>
  );
}
