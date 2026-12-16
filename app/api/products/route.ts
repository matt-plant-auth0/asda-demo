import { resolveCaller } from "@/lib/api/auth";
import { categories, products } from "@/lib/products";

/** ASDA Demo API: product catalogue. Public: works for a signed-out agent (Poppy Session only). */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const caller = await resolveCaller(req, { scope: "read:products", account: false });
  if (caller instanceof Response) return caller;
  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.toLowerCase();
  const category = url.searchParams.get("category")?.toLowerCase();
  const items = products
    .filter((p) => (!q || `${p.name} ${p.category}`.toLowerCase().includes(q)) && (!category || p.category.toLowerCase() === category))
    .map((p) => ({ product_id: p.id, name: p.name, size: p.size, price: p.price, was_price: p.was ?? null, unit_price: p.unit, category: p.category }));
  return Response.json({ categories: categories.filter((c) => c !== "All"), products: items });
}
