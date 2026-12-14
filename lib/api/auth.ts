import { createRemoteJWKSet, jwtVerify } from "jose";

/**
 * Verifies access tokens for the ASDA Demo API (audience https://api.asda-demo.com).
 * The MCP server obtains these through an On-Behalf-Of token exchange, so they carry the delegation chain in `act`.
 */
const domain = () => (process.env.AUTH0_DOMAIN ?? "").replace(/^https?:\/\//, "").replace(/\/$/, "");
export const API_AUDIENCE = process.env.API_AUDIENCE ?? "https://api.asda-demo.com";

/** Per-order spending limit for agent-initiated checkouts (FR-071: "agent permissions limited by spending authority"). */
export const AGENT_SPEND_LIMIT = Number(process.env.MCP_SPEND_LIMIT ?? 50);

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

type Act = { sub?: string; client_id?: string; sub_profile?: string; act?: Act };

export type ApiCaller = {
  sub: string;
  scopes: string[];
  /** Client that requested this token (the MCP server's Custom API client after an exchange). */
  clientId: string;
  /** Delegation chain, outermost actor first, e.g. ["<mcp custom api client>", "agt_..."]. */
  delegation: string[];
  /** The Auth0 agent (agt_...) in the chain, if any. */
  agentId?: string;
};

export async function verifyApiToken(req: Request): Promise<ApiCaller | Response> {
  const bearer = req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  const challenge = { "WWW-Authenticate": `Bearer realm="${API_AUDIENCE}"` };
  if (!bearer) return Response.json({ error: "missing_token" }, { status: 401, headers: challenge });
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
    return Response.json({ error: "invalid_token" }, { status: 401, headers: challenge });
  }
}

/** Resolve the caller and require a scope. Returns either the caller or an error Response. */
export async function requireScope(req: Request, scope: string): Promise<ApiCaller | Response> {
  const caller = await verifyApiToken(req);
  if (caller instanceof Response) return caller;
  if (!caller.scopes.includes(scope)) return Response.json({ error: "insufficient_scope", scope }, { status: 403 });
  return caller;
}
