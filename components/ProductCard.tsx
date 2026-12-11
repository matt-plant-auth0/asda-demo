import Link from "next/link";

import { addToBasket } from "@/app/actions";
import { type Product } from "@/lib/products";

import { Heart, LifeBadge, Price, RollbackBadge, Stars } from "./ui";

/** A bordered grid cell, as on asda.com listing pages. Use inside <ProductGrid>. */
export function ProductCard({ product }: { product: Product }) {
  return (
    <div className="flex flex-col bg-white p-3 text-center">
      <Link href={`/products/${product.id}`} className="relative">
        <div className={`mx-auto flex h-28 w-28 items-center justify-center rounded-lg text-6xl ${product.tint}`}>{product.emoji}</div>
        {product.life && (
          <span className="absolute right-0 top-0">
            <LifeBadge text={product.life} />
          </span>
        )}
      </Link>
      <div className="mt-3 flex items-center justify-between px-1">
        <Heart />
        <span className="text-[11px] text-gray-600">{product.size}</span>
      </div>
      <Link href={`/products/${product.id}`} className="mt-2 line-clamp-3 min-h-[3.2rem] text-xs leading-snug hover:underline">
        {product.name} {product.size}
      </Link>
      <div className="mt-1">
        <Stars rating={product.rating} reviews={product.reviews} />
      </div>
      <div className="mt-2 flex min-h-6 justify-center">{product.was && <RollbackBadge />}</div>
      <div className="mt-2 flex justify-center">
        <Price product={product} />
      </div>
      <form action={addToBasket} className="mt-auto pt-3">
        <input type="hidden" name="id" value={product.id} />
        <button className="btn btn-primary w-full">Add</button>
      </form>
    </div>
  );
}

export function ProductGrid({ products, cols = "md:grid-cols-4" }: { products: Product[]; cols?: string }) {
  return (
    <div className={`grid grid-cols-2 gap-px border border-line bg-line ${cols}`}>
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}
