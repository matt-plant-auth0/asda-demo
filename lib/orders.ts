import { mgmt } from "@/lib/basket-store";
import { cmd, kvEnabled, memory } from "@/lib/kv";

/**
 * Order history (demo only): a Redis list per customer, newest first. Nothing is charged or fulfilled.
 * Each order records HOW it was placed, using the Auth0 client behind the request:
 *   web             the storefront itself (a person)
 *   personal_agent  a Personal Agent Protocol (Poppy) agent such as the Poppy Playground or Muse, via the website or the API
 *   third_party_agent  an agent reaching us through our MCP server (e.g. ChatGPT)
 */
export type Channel = "web" | "personal_agent" | "third_party_agent";

export type OrderRecord = {
  orderNo: string;
  placedAt: string;
  total: number;
  items: { id: string; name: string; qty: number; total: number }[];
  channel: Channel;
  /** Auth0 client name, e.g. "ASDA Demo Storefront", "Poppy Playground", "ChatGPT". */
  clientName: string;
  clientId?: string;
  /** Auth0 agent (agt_...) or the agent's URL, when an agent acted. */
  agent?: string;
};

const MAX_ORDERS = 50;
const key = (customer: string) => `asda:orders:${customer}`;

const names = new Map<string, string>();

/** Auth0 client id -> display name (Management API, cached). Falls back to whatever it was given. */
export async function clientName(id: string | undefined | null): Promise<string> {
  if (!id) return "Unknown client";
  if (!/^[A-Za-z0-9_-]{20,}$/.test(id) || id.startsWith("agt_")) {
    // A URL (an agent with no Auth0 client) reads better as its host.
    try {
      return new URL(id).host;
    } catch {
      return id;
    }
  }
  const hit = names.get(id);
  if (hit) return hit;
  try {
    const { name } = await mgmt(`clients/${encodeURIComponent(id)}?fields=name&include_fields=true`);
    if (name) {
      names.set(id, name);
      return name;
    }
  } catch (err) {
    console.warn("[orders] could not resolve client name:", (err as Error).message);
  }
  return id;
}

export async function recordOrder(customer: string, order: OrderRecord) {
  try {
    if (kvEnabled()) {
      await cmd("LPUSH", key(customer), JSON.stringify(order));
      await cmd("LTRIM", key(customer), 0, MAX_ORDERS - 1);
      return;
    }
    const list = (memory.get(key(customer)) as OrderRecord[] | undefined) ?? [];
    memory.set(key(customer), [order, ...list].slice(0, MAX_ORDERS));
  } catch (err) {
    // Never fail an order because the history couldn't be written.
    console.error("[orders] could not record order:", (err as Error).message);
  }
}

export async function listOrders(customer: string): Promise<OrderRecord[]> {
  if (kvEnabled()) {
    const rows: string[] = (await cmd("LRANGE", key(customer), 0, MAX_ORDERS - 1)) ?? [];
    return rows.map((r) => JSON.parse(r));
  }
  return (memory.get(key(customer)) as OrderRecord[] | undefined) ?? [];
}
