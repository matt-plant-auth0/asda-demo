import Link from "next/link";
import { redirect } from "next/navigation";

import { auth0 } from "@/lib/auth0";
import { DELIVERY_ADDRESS as a } from "@/lib/address";

export const dynamic = "force-dynamic";

export default async function Addresses() {
  const session = await auth0.getSession();
  if (!session) redirect("/auth/login?returnTo=/account/addresses");

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <nav className="text-[11px] text-gray-600">
        <Link href="/account">My account</Link> <span className="mx-1">/</span> <b className="text-ink">Delivery addresses</b>
      </nav>
      <h1 className="text-3xl font-black">Delivery addresses</h1>

      <div className="card">
        <div className="flex items-center gap-3">
          <h2 className="font-black">{a.label}</h2>
          <span className="rounded bg-asda-light px-2 py-0.5 text-xs font-bold text-asda-dark">Default</span>
        </div>
        <address className="mt-2 text-sm not-italic leading-relaxed">
          {session.user.name ?? session.user.email}
          <br />
          {a.line1}
          <br />
          {a.line2}
          <br />
          {a.city}
          <br />
          {a.postcode}
          <br />
          {a.country}
        </address>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-black/50">Phone</dt>
          <dd>{a.phone}</dd>
          <dt className="text-black/50">Delivery notes</dt>
          <dd>{a.instructions}</dd>
        </dl>
      </div>
    </div>
  );
}
