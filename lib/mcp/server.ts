import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { DELIVERY_FEE } from "@/lib/cart";
import { byId, categories, gbp, products } from "@/lib/products";
import { basketLines, readBasket, writeBasket } from "@/lib/basket-store";

/** Per-order spending limit for agent-initiated checkouts (FR-071: "agent permissions limited by spending authority"). */
export const AGENT_SPEND_LIMIT = Number(process.env.MCP_SPEND_LIMIT ?? 50);

type Ctx = { http?: { authInfo?: { clientId: string; scopes: string[]; extra?: Record<string, unknown> } } };

function caller(ctx: Ctx, scope: string) {
  const a = ctx.http?.authInfo;
  const sub = a?.extra?.sub as string | undefined;
  if (!a || !sub) throw new Error("Not authenticated");
  if (!a.scopes.includes(scope)) throw new Error(`Missing required scope: ${scope}`);
  const agentId = a.extra?.agentId as string | undefined;
  return { sub, agent: agentId ?? a.clientId, agentLinked: Boolean(agentId), clientId: a.clientId };
}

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
      const { sub } = caller(ctx as Ctx, "basket:write");
      const lines = await basketLines(sub);
      if (!lines.length) return text("The basket is empty.");
      const subtotal = lines.reduce((s, l) => s + l.total, 0);
      return text(
        lines.map((l) => `${l.qty} × ${l.product.name} = ${gbp(l.total)}`).join("\n") +
          `\nSubtotal ${gbp(subtotal)} · delivery ${gbp(DELIVERY_FEE)} · total ${gbp(subtotal + DELIVERY_FEE)}`
      );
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
      const { sub } = caller(ctx as Ctx, "basket:write");
      const p = byId(product_id);
      if (!p) return { ...text(`Unknown product ${product_id}`), isError: true };
      const basket = await readBasket(sub);
      basket[p.id] = Math.min(20, (basket[p.id] ?? 0) + (quantity ?? 1));
      await writeBasket(sub, basket);
      return text(`Added ${quantity ?? 1} × ${p.name}. Basket now has ${Object.values(basket).reduce((a, b) => a + b, 0)} items.`);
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
      const { sub } = caller(ctx as Ctx, "basket:write");
      const basket = await readBasket(sub);
      delete basket[product_id];
      await writeBasket(sub, basket);
      return text(`Removed ${product_id} from the basket.`);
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
      const { sub, agent, agentLinked, clientId } = caller(ctx as Ctx, "checkout:create");
      const lines = await basketLines(sub);
      if (!lines.length) return { ...text("The basket is empty."), isError: true };
      const total = lines.reduce((s, l) => s + l.total, 0) + DELIVERY_FEE;
      if (total > AGENT_SPEND_LIMIT) {
        return {
          ...text(
            `Order total ${gbp(total)} is over the ${gbp(AGENT_SPEND_LIMIT)} limit the customer has set for AI agents. ` +
              `Ask them to review and complete this order on the ASDA website instead.`
          ),
          isError: true
        };
      }
      const orderNo = `ASDA-${Math.floor(100000 + Math.random() * 900000)}`;
      await writeBasket(sub, {});
      // Attribution (FR-071 #6/#7): the order is tied to BOTH the customer (sub) and the agent (client id).
      console.log(JSON.stringify({ event: "agent_order", orderNo, customer: sub, agent_id: agentLinked ? agent : null, client_id: clientId, total }));
      return text(
        `Order ${orderNo} placed for ${gbp(total)} (simulated). Placed by ${agentLinked ? `agent ${agent}` : `client ${clientId} (not linked to an Auth0 agent)`} on behalf of the customer.`
      );
    }
  );
}
