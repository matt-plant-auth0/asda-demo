import { gbp, type Product } from "@/lib/products";

export function Stars({ rating, reviews }: { rating: number; reviews: number }) {
  const full = Math.round(rating);
  return (
    <span className="inline-flex items-center gap-1 text-[11px]" aria-label={`${rating} out of 5`}>
      <span className="tracking-tighter text-[#f5a300]">
        {"★".repeat(full)}
        <span className="text-gray-300">{"★".repeat(5 - full)}</span>
      </span>
      <span className="text-gray-500">({reviews})</span>
    </span>
  );
}

export function Heart() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6 fill-none stroke-ink" strokeWidth="1.8" aria-hidden>
      <path d="M12 20.5s-8-4.6-8-10.4A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 8 2.5c0 5.800-8 10.400-8 10.400z" />
    </svg>
  );
}

export function RollbackBadge() {
  return (
    <span className="inline-block rounded-full bg-rollback px-3 py-0.5 text-[11px] font-black italic tracking-tight text-white">
      ↺ Rollback
    </span>
  );
}

export function LifeBadge({ text }: { text: string }) {
  return (
    <span className="inline-block rounded-[3px] bg-asda-dark px-1.5 py-0.5 text-[10px] font-bold leading-tight text-white">
      {text}
    </span>
  );
}

export function Price({ product, big }: { product: Product; big?: boolean }) {
  return (
    <div>
      <p className={`font-bold ${big ? "text-3xl" : "text-sm"}`}>
        {product.was && <span className="mr-1 text-[10px] font-normal text-gray-500 line-through">{gbp(product.was)}</span>}
        {gbp(product.price)}
      </p>
      <p className="text-[11px] text-gray-500">{product.unit}</p>
    </div>
  );
}
