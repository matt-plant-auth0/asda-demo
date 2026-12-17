import Link from "next/link";
import { redirect } from "next/navigation";

import { AccountSecurity } from "@/components/AccountSecurity";
import { auth0 } from "@/lib/auth0";
import { getAnonymousClaim, getExperiment, OFFERS } from "@/lib/experiment";

export default async function Account() {
  const session = await auth0.getSession();
  if (!session) redirect("/auth/login?returnTo=/account");

  const { user } = session;
  const tenantDomain = (process.env.AUTH0_DOMAIN ?? "").replace(/^https?:\/\//, "").replace(/\/$/, "");
  const anon = getAnonymousClaim(user);
  const experiment = getExperiment(user);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-3xl font-black">My account</h1>

      <div className="card flex items-center gap-4">
        {user.picture && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.picture} alt="" className="h-16 w-16 rounded-full" />
        )}
        <div>
          <p className="text-lg font-bold">{user.name}</p>
          <p className="text-sm text-black/60">{user.email}</p>
          <p className="font-mono text-xs text-black/40">{user.sub}</p>
        </div>
      </div>

      <Link href="/account/orders" className="card flex items-center justify-between hover:bg-asda-light">
        <span>
          <span className="block font-black">Order history</span>
          <span className="text-sm text-black/60">Your orders, and whether you or an agent placed them</span>
        </span>
        <span className="text-2xl text-asda-dark">›</span>
      </Link>

      <Link href="/account/addresses" className="card flex items-center justify-between hover:bg-asda-light">
        <span>
          <span className="block font-black">Delivery addresses</span>
          <span className="text-sm text-black/60">10 Demo Street, Farringdon, London EC1M 4AB</span>
        </span>
        <span className="text-2xl text-asda-dark">›</span>
      </Link>

      <div className="card">
        <h2 className="font-black">Security (Auth0 Universal Components)</h2>
        <p className="mb-3 mt-1 text-sm text-black/60">
          Self-service MFA and passkey enrolment, rendered by Auth0&apos;s My Account components. No custom enrolment UI or API code.
        </p>
        <AccountSecurity domain={tenantDomain} />
      </div>

      <div className="card">
        <h2 className="font-black">Carried over from your guest visit</h2>
        {anon ? (
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-black/50">Guest ID</dt><dd className="font-mono">{anon.anonymous_user_id}</dd>
            <dt className="text-black/50">First seen</dt><dd>{anon.first_seen_at}</dd>
            {Object.entries(anon.metadata ?? {}).map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-black/50">{k}</dt><dd>{String(v)}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-2 text-sm text-black/60">
            No anonymous session was linked to this login. Browse as a guest first, then register, to see it.
          </p>
        )}
      </div>

      <div className="card">
        <h2 className="font-black">Experiment Center assignment</h2>
        {experiment ? (
          <p className="mt-2 text-sm">
            Variant <b>{experiment.is_control ? "Control" : "Rewards messaging"}</b> · welcome offer:{" "}
            <b>{OFFERS[experiment.welcome_offer ?? ""]?.label ?? experiment.welcome_offer}</b>
          </p>
        ) : (
          <p className="mt-2 text-sm text-black/60">No experiment was active for this login.</p>
        )}
      </div>
    </div>
  );
}
