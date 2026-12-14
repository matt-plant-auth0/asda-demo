import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { AGENT_SPEND_LIMIT } from "@/lib/api/auth";
import { callApi } from "@/lib/mcp/obo";
import { byId, categories, gbp, products } from "@/lib/products";

type Ctx = { http?: { authInfo?: { token: string; clientId: string; scopes: string[]; extra?: Record<string, unknown> } } };

function caller(ctx: Ctx, scope: string) {
  const a = ctx.http?.authInfo;
  const sub = a?.extra?.sub as string | undefined;
  if (!a || !sub) throw new Error("Not authenticated");
  if (!a.scopes.includes(scope)) throw new Error(`Missing required scope: ${scope}`);
  const agentId = a.extra?.agentId as string | undefined;
  return { sub, token: a.token, origin: a.extra?.origin as string, agentId, clientId: a.clientId };
}

type Basket = { lines: { qty: number; name: string; total: number }[]; subtotal: number; delivery: number; total: number };
const fmtBasket = (b: Basket) =>
  b.lines.length
    ? b.lines.map((l) => `${l.qty} × ${l.name} = ${gbp(l.total)}`).join("\n") +
      `\nSubtotal ${gbp(b.subtotal)} · delivery ${gbp(b.delivery)} · total ${gbp(b.total)}`
    : "The basket is empty.";
const apiError = (r: { status: number; body: Record<string, unknown> }) => ({
  ...text(`ASDA API refused the request (${r.status}): ${String(r.body.message ?? r.body.error ?? "unknown error")}`),
  isError: true
});

const text = (t: string) => ({ content: [{ type: "text" as const, text: t }] });
const fmtProduct = (p: (typeof products)[number]) =>
  `${p.id} · ${p.name} (${p.size}) · ${gbp(p.price)}${p.was ? ` (Rollback, was ${gbp(p.was)})` : ""} · ${p.category}`;

export function registerTools(server: McpServer) {
  server.registerTool(
    "search_products",
    {
      title: "Search ASDA products",
      description: `Browse the ASDA grocery catalogue. Optionally filter by text and/or category (${categories.filter((c) => c !== "All").join(", ")}).`,
      inputSchema: z.object({ query: z.string().optional(), category: z.string().optional() })
    },
    async ({ query, category }, ctx) => {
      caller(ctx as Ctx, "products:read");
      const q = query?.toLowerCase();
      const list = products.filter(
        (p) =>
          (!category || p.category.toLowerCase() === category.toLowerCase()) &&
          (!q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q))
      );
      return text(list.length ? list.map(fmtProduct).join("\n") : "No products found.");
    }
  );

  server.registerTool(
    "get_product",
    {
      title: "Get product details",
      description: "Get full details for one product by id (for example p1).",
      inputSchema: z.object({ product_id: z.string() })
    },
    async ({ product_id }, ctx) => {
      caller(ctx as Ctx, "products:read");
      const p = byId(product_id);
      if (!p) return { ...text(`Unknown product ${product_id}`), isError: true };
      return text(`${fmtProduct(p)}\nRating ${p.rating}/5 from ${p.reviews} reviews · ${p.unit}${p.life ? ` · ${p.life}` : ""}`);
    }
  );

  server.registerTool(
    "view_basket",
    { title: "View basket", description: "Show the customer's current basket and total.", inputSchema: z.object({}) },
    async (_args, ctx) => {
      const c = caller(ctx as Ctx, "basket:write");
      const r = await callApi(c.origin, c.token, "write:basket", "/api/basket");
      return r.ok ? text(fmtBasket(r.body as unknown as Basket)) : apiError(r);
    }
  );

  server.registerTool(
    "add_to_basket",
    {
      title: "Add to basket",
      description: "Add a product to the customer's basket.",
      inputSchema: z.object({ product_id: z.string(), quantity: z.number().int().min(1).max(20).default(1) })
    },
    async ({ product_id, quantity }, ctx) => {
      const c = caller(ctx as Ctx, "basket:write");
      if (!byId(product_id)) return { ...text(`Unknown product ${product_id}`), isError: true };
      const r = await callApi(c.origin, c.token, "write:basket", "/api/basket", {
        method: "POST",
        body: JSON.stringify({ product_id, quantity })
      });
      return r.ok ? text(`Added ${quantity ?? 1} × ${(r.body as { added: string }).added}.\n${fmtBasket(r.body as unknown as Basket)}`) : apiError(r);
    }
  );

  server.registerTool(
    "remove_from_basket",
    {
      title: "Remove from basket",
      description: "Remove a product from the customer's basket.",
      inputSchema: z.object({ product_id: z.string() })
    },
    async ({ product_id }, ctx) => {
      const c = caller(ctx as Ctx, "basket:write");
      const r = await callApi(c.origin, c.token, "write:basket", `/api/basket?product_id=${encodeURIComponent(product_id)}`, { method: "DELETE" });
      return r.ok ? text(`Removed ${product_id}.\n${fmtBasket(r.body as unknown as Basket)}`) : apiError(r);
    }
  );

  server.registerTool(
    "checkout",
    {
      title: "Check out",
      description: `Place the order for everything in the basket (simulated, no payment taken). Orders over ${gbp(AGENT_SPEND_LIMIT)} are refused: the customer must finish those on asda.com.`,
      inputSchema: z.object({})
    },
    async (_args, ctx) => {
      const c = caller(ctx as Ctx, "checkout:create");
      const r = await callApi(c.origin, c.token, "create:orders", "/api/orders", { method: "POST" });
      if (!r.ok) {
        return r.body.error === "spend_limit_exceeded"
          ? {
              ...text(
                `Order total ${gbp(Number(r.body.total))} is over the ${gbp(AGENT_SPEND_LIMIT)} limit the customer has set for AI agents. ` +
                  `Ask them to review and complete this order on the ASDA website instead.`
              ),
              isError: true
            }
          : apiError(r);
      }
      const o = r.body as { orderNo: string; total: number; placed_by: { agent_id: string | null; delegation: string[] } };
      return text(
        `Order ${o.orderNo} placed for ${gbp(o.total)} (simulated). Placed on behalf of the customer by ` +
          `${o.placed_by.agent_id ? `agent ${o.placed_by.agent_id}` : "an unlinked client"} (delegation chain: ${o.placed_by.delegation.join(" → ") || "none"}).`
      );
    }
  );
}
