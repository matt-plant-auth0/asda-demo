/**
 * Signed-in basket storage, shared by the website AND the MCP server (demo only).
 * No database: the basket lives in the user's Auth0 `app_metadata.basket`, read/written with the
 * Management API using a dedicated M2M client (scopes: read/update users + app_metadata only).
 */
import { byId } from "@/lib/products";

type Basket = Record<string, number>;

const domain = () => (process.env.AUTH0_DOMAIN ?? "").replace(/^https?:\/\//, "").replace(/\/$/, "");

let cached: { token: string; exp: number } | null = null;

async function mgmtToken(): Promise<string> {
  if (cached && cached.exp > Date.now() + 30_000) return cached.token;
  const res = await fetch(`https://${domain()}/oauth/token`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      grant_type: "client_credentials",
      client_id: process.env.MCP_M2M_CLIENT_ID,
      client_secret: process.env.MCP_M2M_CLIENT_SECRET,
      audience: process.env.MCP_MGMT_AUDIENCE ?? `https://${domain()}/api/v2/`
    })
  });
  if (!res.ok) throw new Error(`Management API token request failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  cached = { token: json.access_token, exp: Date.now() + json.expires_in * 1000 };
  return cached.token;
}

export async function mgmt(path: string, init?: RequestInit) {
  const res = await fetch(`https://${domain()}/api/v2/${path}`, {
    ...init,
    headers: { authorization: `Bearer ${await mgmtToken()}`, "content-type": "application/json", ...init?.headers }
  });
  if (!res.ok) throw new Error(`Management API ${path} failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

/** False when the M2M credentials aren't configured (e.g. local dev): callers fall back to the cookie basket. */
export const basketEnabled = () => Boolean(process.env.MCP_M2M_CLIENT_ID && process.env.MCP_M2M_CLIENT_SECRET);

export async function readBasket(userId: string): Promise<Basket> {
  const user = await mgmt(`users/${encodeURIComponent(userId)}?fields=app_metadata&include_fields=true`);
  return (user.app_metadata?.basket as Basket) ?? {};
}

export async function writeBasket(userId: string, basket: Basket) {
  // PATCH merges app_metadata at the top level, so only `basket` is touched.
  await mgmt(`users/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    body: JSON.stringify({ app_metadata: { basket } })
  });
}

export async function basketLines(userId: string) {
  const basket = await readBasket(userId);
  return Object.entries(basket).flatMap(([id, qty]) => {
    const product = byId(id);
    return product && qty > 0 ? [{ product, qty, total: product.price * qty }] : [];
  });
}
