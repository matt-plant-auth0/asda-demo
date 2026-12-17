import Link from "next/link";
import { redirect } from "next/navigation";

import { auth0 } from "@/lib/auth0";
import { type Channel, listOrders } from "@/lib/orders";
import { gbp } from "@/lib/products";

export const dynamic = "force-dynamic";

const CHANNELS: Record<Channel, { label: string; icon: string; cls: string }> = {
  web: { label: "Website", icon: "🛒", cls: "bg-sky-100 text-sky-900" },
  personal_agent: { label: "Personal agent", icon: "🤖", cls: "bg-asda-light text-asda-dark" },
  third_party_agent: { label: "Third-party agent", icon: "🔌", cls: "bg-amber-100 text-amber-900" }
};

export default async function Orders() {
  const session = await auth0.getSession();
  if (!session) redirect("/auth/login?returnTo=/account/orders");
  const orders = await listOrders(session.user.sub);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <nav className="text-[11px] text-gray-600">
        <Link href="/account">My account</Link> <span className="mx-1">/</span> <b className="text-ink">Order history</b>
      </nav>
      <h1 className="text-3xl font-black">Order history</h1>
      <p className="text-sm text-black/60">
        Every order on your account, and how it was placed: by you on the website, by a personal agent you signed in, or by an AI
        assistant you connected. The channel is the Auth0 application that placed it.
      </p>

      {!orders.length && (
        <div className="card text-center text-sm text-black/60">
          No orders yet.{" "}
          <Link href="/products" className="font-bold text-asda-dark underline">
            Start shopping
          </Link>
        </div>
      )}

      {orders.map((o) => {
        const ch = CHANNELS[o.channel] ?? CHANNELS.web;
        return (
          <div key={o.orderNo} className="card">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-mono font-bold">{o.orderNo}</span>
              <span className="text-xs text-black/50">
                {new Date(o.placedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/London" })}
              </span>
              <span className={`rounded px-2 py-0.5 text-xs font-bold ${ch.cls}`}>
                {ch.icon} {ch.label}
              </span>
              <span className="ml-auto text-lg font-black">{gbp(o.total)}</span>
            </div>
            <p className="mt-1 text-xs text-black/60">
              Placed via <b>{o.clientName}</b>
              {o.agent && (
                <>
                  {" "}
                  · agent <span className="font-mono">{o.agent}</span>
                </>
              )}
            </p>
            <ul className="mt-3 divide-y text-sm">
              {o.items.map((i) => (
                <li key={i.id} className="flex justify-between py-1.5">
                  <span>
                    {i.qty} × {i.name}
                  </span>
                  <span>{gbp(i.total)}</span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
