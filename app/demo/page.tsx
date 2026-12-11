import { auth0 } from "@/lib/auth0";
import { EXPERIMENT, getExperiment } from "@/lib/experiment";

const Pre = ({ children }: { children: unknown }) => (
  <pre className="mt-2 overflow-x-auto rounded-lg bg-ink p-3 text-xs text-asda">{JSON.stringify(children, null, 2)}</pre>
);

export default async function Demo() {
  const [session, anon] = await Promise.all([auth0.getSession(), auth0.getAnonymousSession()]);
  const experiment = getExperiment(session?.user);

  const force = (variation: string, signup: boolean) =>
    `/auth/login?experiment_id=${EXPERIMENT.id}&variation_id=${variation}${signup ? "&screen_hint=signup" : ""}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black">Auth0 demo panel</h1>
        <p className="text-sm text-black/60">Presenter view: what Auth0 knows about this visitor right now.</p>
      </div>

      <section className="card">
        <h2 className="text-lg font-black">1 · Anonymous session</h2>
        <p className="text-sm text-black/60">
          Created on first visit, before any login. Its metadata is moved onto the user profile by a post-login Action when the visitor
          signs up or in.
        </p>
        {anon ? (
          <Pre>{{ id: anon.id, expiresAt: new Date(anon.expiresAt * 1000).toISOString(), metadata: anon.metadata }}</Pre>
        ) : (
          <p className="mt-2 text-sm">
            {session ? "Signed in - the anonymous session was consumed at login." : "No anonymous session yet - reload the page."}
          </p>
        )}
      </section>

      <section className="card">
        <h2 className="text-lg font-black">2 · Experiment Center</h2>
        <p className="text-sm text-black/60">
          Auth0 splits traffic 50/50 on the authentication flow. Variant <i>Rewards messaging</i> changes the signup copy (in Universal
          Login) and the welcome offer shown at checkout. Force a variant for a single login, for demo purposes
          (sign out first, and use a private window to start a new Auth0 session):
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a href={force(EXPERIMENT.control, true)} className="btn btn-outline">Register as Control</a>
          <a href={force(EXPERIMENT.treatment, true)} className="btn btn-primary">Register as Rewards messaging</a>
          <a href={force(EXPERIMENT.control, false)} className="btn btn-outline">Sign in as Control</a>
          <a href={force(EXPERIMENT.treatment, false)} className="btn btn-primary">Sign in as Rewards messaging</a>
        </div>
        <p className="mt-3 text-sm">
          Current login assignment:{" "}
          {experiment ? <b>{experiment.is_control ? "Control" : "Rewards messaging"}</b> : <span className="text-black/50">none (signed out or no active experiment)</span>}
        </p>
        {experiment && <Pre>{experiment}</Pre>}
      </section>

      <section className="card">
        <h2 className="text-lg font-black">3 · ID token claims</h2>
        {session ? <Pre>{session.user}</Pre> : <p className="mt-2 text-sm text-black/60">Sign in to see the claims issued by Auth0 on the custom domain.</p>}
      </section>
    </div>
  );
}
