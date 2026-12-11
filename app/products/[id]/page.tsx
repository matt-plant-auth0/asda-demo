import Link from "next/link";
import { notFound } from "next/navigation";

import { addToBasket } from "@/app/actions";
import { Heart, LifeBadge, Price, RollbackBadge, Stars } from "@/components/ui";
import { byId } from "@/lib/products";

export default async function ProductPage({ params }: PageProps<"/products/[id]">) {
  const product = byId((await params).id);
  if (!product) notFound();

  return (
    <div>
      <nav className="mb-6 border-b border-line pb-3 text-[11px] text-gray-600">
        <Link href="/">Home</Link> <span className="mx-1">/</span>
        <Link href="/products">Groceries</Link> <span className="mx-1">/</span>
        <Link href={`/products?category=${product.category}`}>{product.category}</Link> <span className="mx-1">/</span>
        <b className="text-ink">{product.name}</b>
      </nav>

      <div className="grid gap-8 md:grid-cols-[1fr_1.6fr]">
        <div className={`flex h-80 items-center justify-center rounded-lg text-[9rem] ${product.tint}`}>{product.emoji}</div>

        <div>
          <h1 className="text-2xl font-medium">
            {product.name} {product.size}
          </h1>
          <p className="mt-1 text-[11px] text-gray-500">{product.size}</p>
          <div className="mt-2 border-b border-line pb-3">
            <Stars rating={product.rating} reviews={product.reviews} />
          </div>

          <div className="mt-4">
            <Price product={product} big />
          </div>
          {product.was && (
            <div className="mt-2">
              <RollbackBadge />
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-3 border-b border-line pb-5">
            <form action={addToBasket}>
              <input type="hidden" name="id" value={product.id} />
              <button className="btn btn-primary !px-10">Add</button>
            </form>
            <button className="btn btn-outline gap-2">
              <span className="scale-75">
                <Heart />
              </span>
              Favourite
            </button>
            <Link href={`/products?category=${product.category}`} className="btn btn-outline">
              View rest of shelf
            </Link>
          </div>

          {product.life && (
            <p className="mt-4 flex items-center gap-3 text-xs">
              <LifeBadge text={product.life} /> Typically fresh for {product.life.replace(/\D+/g, "").slice(0, 2)} days
            </p>
          )}

          <h2 className="mt-8 border-t border-line pt-6 text-lg font-medium">Dietary and lifestyle</h2>
          <div className="mt-3 grid grid-cols-2 gap-6 text-xs">
            <div>
              <h3 className="mb-1 text-sm font-medium">Allergy advice</h3>
              <p>Please check the pack for allergen information. (Demo data)</p>
            </div>
            <div>
              <h3 className="mb-1 text-sm font-medium">Lifestyle</h3>
              <p className="text-gray-500">Suitable for vegetarians (where applicable)</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
