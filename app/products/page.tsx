import Link from "next/link";

import { ProductGrid } from "@/components/ProductCard";
import { categories, products } from "@/lib/products";

export default async function Products({ searchParams }: PageProps<"/products">) {
  const sp = await searchParams;
  const rawCat = sp.category;
  const category = typeof rawCat === "string" && categories.includes(rawCat) ? rawCat : "All";
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";

  const list = products
    .filter((p) => category === "All" || p.category === category)
    .filter((p) => !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));

  const title = q ? `Results for “${sp.q}”` : category === "All" ? "Groceries" : category;

  return (
    <div>
      <nav className="mb-4 text-[11px] text-gray-600">
        <Link href="/">Home</Link> <span className="mx-1">/</span>
        <Link href="/products">Groceries</Link>
        {category !== "All" && (
          <>
            <span className="mx-1">/</span>
            <b className="text-ink">{category}</b>
          </>
        )}
      </nav>
      <h1 className="text-2xl font-medium">{title}</h1>

      <h2 className="mt-5 text-base font-medium">Explore Aisles</h2>
      <div className="mt-3 flex flex-wrap gap-3">
        {categories.map((c) => (
          <Link
            key={c}
            href={c === "All" ? "/products" : `/products?category=${c}`}
            className={`rounded-[3px] border border-asda-dark px-3 py-1.5 text-sm font-bold ${
              c === category ? "bg-asda-dark text-white" : "bg-white text-asda-dark hover:bg-asda-light"
            }`}
          >
            {c === "All" ? "All groceries" : c}
          </Link>
        ))}
      </div>

      <h3 className="mb-3 mt-8 text-sm font-medium">{title} Top Rollbacks &amp; Offers</h3>
      {list.length ? <ProductGrid products={list} cols="md:grid-cols-5" /> : <p className="text-sm text-gray-600">No products found.</p>}
    </div>
  );
}
