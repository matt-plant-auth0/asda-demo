import { redirect } from "next/navigation";

import { auth0 } from "@/lib/auth0";
import { getAnonymousClaim, getExperiment, OFFERS } from "@/lib/experiment";

export default async function Account() {
  const session = await auth0.getSession();
  if (!session) redirect("/auth/login?returnTo=/account");

  const { user } = session;
  const anon = getAnonymousClaim(user);
  const experiment = getExperiment(user);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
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
