/**
 * Tiny key-value layer shared by the guest baskets and the order history (demo only).
 * Uses Upstash Redis over REST when configured (Vercel's integration sets KV_REST_API_*; plain Upstash uses UPSTASH_REDIS_REST_*),
 * otherwise falls back to process memory, which is fine locally but not across Vercel serverless instances.
 */
const config = () => {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
};

export const kvEnabled = () => config() !== null;

/** Run one Redis command, e.g. cmd("LRANGE", key, 0, 49). */
export async function cmd(...args: (string | number)[]) {
  const r = config()!;
  const res = await fetch(r.url, { method: "POST", headers: { authorization: `Bearer ${r.token}` }, body: JSON.stringify(args) });
  if (!res.ok) throw new Error(`Redis ${args[0]} failed (${res.status})`);
  return (await res.json()).result;
}

/** In-memory stand-in for local development, shared across hot reloads. */
export const memory = ((globalThis as unknown as { __kvMemory?: Map<string, unknown> }).__kvMemory ??= new Map<string, unknown>());
