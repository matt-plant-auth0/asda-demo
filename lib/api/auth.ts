import { ApiClient, getDelegationChain, SignInRequiredError, toHttpErrorResponse } from "@auth0/auth0-api-js";
import { createRemoteJWKSet, jwtVerify } from "jose";

import poppyConfig from "@/poppy.json";

/**
 * Verifies callers of the ASDA Demo API (audience https://api.asda-demo.com). Two kinds of caller:
 *  1. Personal agents (Poppy): a signed `Poppy-Session` header, plus an access token once the user has signed in.
 *     Signed out, the agent is a guest identified only by its Poppy Session.
 *  2. The MCP server, which holds an On-Behalf-Of token (no Poppy header). It carries the delegation chain in `act`.
 */
const domain = () => (process.env.AUTH0_DOMAIN ?? "").replace(/^https?:\/\//, "").replace(/\/$/, "");
export const API_AUDIENCE = process.env.API_AUDIENCE ?? "https://api.asda-demo.com";

/** Per-order spending limit for agent-initiated checkouts (FR-071: "agent permissions limited by spending authority"). */
export const AGENT_SPEND_LIMIT = Number(process.env.MCP_SPEND_LIMIT ?? 50);

/** Agents allowed to call the API, by client metadata URL. Defaults to the Poppy Playground and Muse; override with POPPY_AGENTS=url1,url2. */
const AGENTS = (process.env.POPPY_AGENTS ?? "https://poppyplayground.dev/agent.json,https://muse.ai/poppy/agent.json").split(",").map((s) => s.trim()).filter(Boolean);

let apiClient: ApiClient | null = null;
const poppyApi = () =>
  (apiClient ??= new ApiClient({
    domain: domain(),
    audience: API_AUDIENCE,
    poppy: { verifySession: true, publicOrigin: `https://${poppyConfig.organization.domain}`, agents: AGENTS }
  }));

/** Test seam: lets the end-to-end test swap in a client that trusts a fake agent. Not used in the app. */
export const setPoppyApiForTests = (client: Pick<ApiClient, "verifyPoppyRequest">) => (apiClient = client as ApiClient);

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

type Act = { sub?: string; act?: Act };

export type ApiCaller = {
  /** The customer's Auth0 user id. Null for a signed-out agent (guest). */
  sub: string | null;
  scopes: string[];
  /** Client that requested this token (the MCP server's Custom API client after an exchange, or the agent's client). */
  clientId: string;
  /** Delegation chain, outermost actor first, e.g. ["agt_..."] or ["<mcp custom api client>", "agt_..."]. */
  delegation: string[];
  /** The Auth0 agent (agt_...) in the chain, if any. */
  agentId?: string;
  /** Poppy Session key (Session ID + User ID). Present for Poppy agent calls, signed in or not. */
  poppyKey?: string;
};

const bearerChallenge = { "WWW-Authenticate": `Bearer realm="${API_AUDIENCE}"` };

/** Turn an SDK error into the HTTP response the Poppy spec asks for. */
function sdkErrorResponse(error: unknown): Response {
  const failure = toHttpErrorResponse(error);
  if (!failure) {
    console.error("[api] unexpected auth error:", error);
    return Response.json({ error: "server_error" }, { status: 500 });
  }
  const headers = new Headers();
  for (const [k, v] of Object.entries(failure.headers)) for (const value of Array.isArray(v) ? v : [v]) headers.append(k, value);
  return failure.body ? Response.json(failure.body, { status: failure.status, headers }) : new Response(null, { status: failure.status, headers });
}

async function verifyBearer(bearer: string): Promise<ApiCaller | Response> {
  jwks ??= createRemoteJWKSet(new URL(`https://${domain()}/.well-known/jwks.json`));
  try {
    const { payload } = await jwtVerify(bearer, jwks, { issuer: `https://${domain()}/`, audience: API_AUDIENCE });
    const delegation: string[] = [];
    for (let a = payload.act as Act | undefined; a; a = a.act) if (a.sub) delegation.push(a.sub);
    return {
      sub: String(payload.sub),
      scopes: typeof payload.scope === "string" ? payload.scope.split(" ") : [],
      clientId: String(payload.azp ?? payload.client_id ?? "unknown"),
      delegation,
      agentId: delegation.find((s) => s.startsWith("agt_"))
    };
  } catch (err) {
    console.warn("[api] token rejected:", (err as Error).message);
    return Response.json({ error: "invalid_token" }, { status: 401, headers: bearerChallenge });
  }
}

/**
 * Resolve who is calling.
 *  - `account: true`  : needs a signed-in customer (a signed-out agent gets the Poppy sign-in challenge naming `scope`).
 *  - `account: false` : guests allowed (a Poppy Session is enough).
 * `scope` is enforced whenever there is an access token.
 */
export async function resolveCaller(req: Request, opts: { scope: string; account: boolean }): Promise<ApiCaller | Response> {
  const bearerOnly = !req.headers.has("poppy-session") && /^Bearer /i.test(req.headers.get("authorization") ?? "");

  // No Poppy-Session and no bearer falls through to verifyPoppyRequest, which answers 400 invalid_session as the spec asks.
  if (bearerOnly) {
    // MCP server / plain OAuth client: bearer token only.
    const caller = await verifyBearer(req.headers.get("authorization")!.replace(/^Bearer /i, ""));
    if (caller instanceof Response) return caller;
    if (!caller.scopes.includes(opts.scope)) return Response.json({ error: "insufficient_scope", scope: opts.scope }, { status: 403 });
    return caller;
  }

  try {
    const { poppy, claims } = await poppyApi().verifyPoppyRequest({
      method: req.method,
      url: req.url,
      headers: Object.fromEntries(req.headers),
      requireSession: true
    });
    const signedIn = poppy.state === "signed_in" && Boolean(claims?.sub);
    if (!signedIn) {
      if (opts.account) throw new SignInRequiredError({ scope: opts.scope });
      return { sub: null, scopes: [], clientId: poppy.agent.id, delegation: [poppy.agent.id], poppyKey: poppy.key };
    }
    const scopes = String((claims as Record<string, unknown>).scope ?? "").split(" ").filter(Boolean);
    if (!scopes.includes(opts.scope)) {
      return new Response(null, {
        status: 403,
        headers: [
          ["WWW-Authenticate", `Bearer realm="${API_AUDIENCE}", error="insufficient_scope", scope="${opts.scope}"`],
          ["WWW-Authenticate", `DPoP error="insufficient_scope", scope="${opts.scope}", algs="ES256"`]
        ]
      });
    }
    const delegation = getDelegationChain(claims!);
    const c = claims as Record<string, unknown>;
    return {
      sub: String(claims!.sub),
      scopes,
      clientId: String(c.client_id ?? c.azp ?? poppy.agent.id),
      delegation: delegation.length ? delegation : [poppy.agent.id],
      agentId: [...delegation, poppy.agent.id].find((s) => s.startsWith("agt_")),
      poppyKey: poppy.key
    };
  } catch (error) {
    return sdkErrorResponse(error);
  }
}
