import { createHash } from "node:crypto";

import { API_AUDIENCE } from "@/lib/api/auth";

/**
 * On-Behalf-Of token exchange (RFC 8693). The MCP server presents the access token ChatGPT gave it
 * (aud = the MCP server) and receives a NEW token for the ASDA Demo API. The user stays `sub`;
 * the `act` claim records the delegation chain: MCP server client -> ChatGPT agent (agt_...).
 *
 * Done with a Custom API client linked to the MCP resource server (MCP_OBO_CLIENT_ID / _SECRET).
 */
const domain = () => (process.env.AUTH0_DOMAIN ?? "").replace(/^https?:\/\//, "").replace(/\/$/, "");

const cache = new Map<string, { token: string; exp: number }>();

export const oboEnabled = () => Boolean(process.env.MCP_OBO_CLIENT_ID && process.env.MCP_OBO_CLIENT_SECRET);

export async function exchangeForApi(subjectToken: string, scope: string): Promise<string> {
  // Access tokens are reusable until they expire, so cache per (incoming token, scope) rather than exchanging on every call.
  const key = `${createHash("sha256").update(subjectToken).digest("hex").slice(0, 24)}:${scope}`;
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now() + 30_000) return hit.token;

  const res = await fetch(`https://${domain()}/oauth/token`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      grant_type: "urn:ietf:params:oauth:grant-type:token-exchange",
      client_id: process.env.MCP_OBO_CLIENT_ID,
      client_secret: process.env.MCP_OBO_CLIENT_SECRET,
      subject_token: subjectToken,
      subject_token_type: "urn:ietf:params:oauth:token-type:access_token",
      requested_token_type: "urn:ietf:params:oauth:token-type:access_token",
      audience: API_AUDIENCE,
      scope
    })
  });
  if (!res.ok) throw new Error(`Token exchange failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  const json = await res.json();
  if (cache.size > 200) cache.clear();
  cache.set(key, { token: json.access_token, exp: Date.now() + (json.expires_in ?? 300) * 1000 });
  return json.access_token;
}

/** Call the ASDA Demo API as the user, via the exchanged token. */
export async function callApi(origin: string, subjectToken: string, scope: string, path: string, init?: RequestInit) {
  const token = await exchangeForApi(subjectToken, scope);
  const res = await fetch(`${origin}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...init?.headers }
  });
  const body = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, body };
}
