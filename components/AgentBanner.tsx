import { auth0 } from "@/lib/auth0";

/** Shown when a personal agent (Poppy) is driving this browser: who it is, and whether it is a guest or acting as the customer. */
export async function AgentBanner() {
  const poppy = await auth0.poppy.getContext();
  if (poppy.kind !== "agent") return null;
  const signedIn = poppy.state === "signed_in";
  return (
    <div className="border-b border-asda-dark/20 bg-asda-light text-asda-dark">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-xs">
        <span className="text-base">🤖</span>
        <strong>Agent browsing</strong>
        <span className="rounded bg-white px-2 py-0.5 font-mono">{poppy.act.sub}</span>
        <span>
          {signedIn
            ? "acting as the signed-in customer, with only the access they approved"
            : "browsing as a guest: sign in through your agent to check out"}
        </span>
        <span className="ml-auto font-mono text-[10px] opacity-70">session {poppy.act.poppy_sid.slice(0, 8)}… · scopes: {poppy.scopes.filter((s) => s.includes(":") && !s.startsWith("poppy")).join(" ") || "none"}</span>
      </div>
    </div>
  );
}
