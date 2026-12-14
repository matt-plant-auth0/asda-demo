import { createRemoteJWKSet, jwtVerify } from "jose";

/** Verifies the Auth0 access token presented to the MCP server (issuer, audience, signature, expiry). */
const domain = () => (process.env.AUTH0_DOMAIN ?? "").replace(/^https?:\/\//, "").replace(/\/$/, "");
export const issuer = () => `https://${domain()}/`;

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

/** Strip trailing slashes so `https://host/` + `/mcp` never becomes `https://host//mcp`. */
const trim = (u: string) => u.replace(/\/+$/, "");

export function appOrigin(req: Request) {
  return trim(process.env.APP_BASE_URL ?? new URL(req.url).origin);
}

export function mcpAudience(origin: string) {
  return trim(process.env.MCP_AUDIENCE ?? `${trim(origin)}/mcp`);
}

export async function verifyMcpToken(req: Request, bearer?: string) {
  if (!bearer) return undefined;
  jwks ??= createRemoteJWKSet(new URL(`${issuer()}.well-known/jwks.json`));
  const origin = appOrigin(req);
  try {
    const { payload } = await jwtVerify(bearer, jwks, { issuer: issuer(), audience: mcpAudience(origin) });
    const scopes = typeof payload.scope === "string" ? payload.scope.split(" ") : [];
    return {
      token: bearer,
      clientId: String(payload.azp ?? payload.client_id ?? "unknown"),
      scopes,
      expiresAt: payload.exp,
      // Agent as Principal: for a standard login by an agent-linked client the user stays `sub` and the
      // agent appears as `act.sub` (agt_... or its external_agent_id). Fall back to the client id if absent.
      extra: {
        sub: String(payload.sub),
        origin,
        agentId: (payload.act as { sub?: string } | undefined)?.sub,
        clientProfile: payload.client_profile as string | undefined
      }
    };
  } catch (err) {
    console.warn("[mcp] token rejected:", (err as Error).message);
    return undefined;
  }
}

/** Every scope the MCP server uses. Advertised in the 401 challenge and the discovery document so clients request them all up front. */
export const MCP_SCOPES = ["products:read", "basket:write", "checkout:create"];
