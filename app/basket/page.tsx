import Link from "next/link";

import { setQuantity } from "@/app/actions";
import { getCartLines, priceCart } from "@/lib/cart";
import { gbp } from "@/lib/products";

export default async function Basket() {
  const lines = await getCartLines();
  const { subtotal } = priceCart(lines);

  if (!lines.length) {
    return (
      <div className="card text-center">
        <h1 className="text-2xl font-black">Your basket is empty</h1>
        <Link href="/products" className="btn btn-primary mt-4">
          Browse groceries
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-3">
      <div className="card md:col-span-2">
        <h1 className="mb-4 text-2xl font-black">Your basket</h1>
        <ul className="divide-y">
          {lines.map(({ product, qty, total }) => (
            <li key={product.id} className="flex items-center gap-4 py-3">
              <span className={`flex h-14 w-14 items-center justify-center rounded-xl text-3xl ${product.tint}`}>{product.emoji}</span>
              <div className="flex-1">
                <p className="text-sm font-bold">{product.name}</p>
                <p className="text-xs text-black/50">{product.size} · {gbp(product.price)} each</p>
              </div>
              <form action={setQuantity} className="flex items-center gap-1">
                <input type="hidden" name="id" value={product.id} />
                <button name="qty" value={qty - 1} className="btn bg-black/5 !px-3 !py-1">−</button>
                <span className="w-6 text-center text-sm font-bold">{qty}</span>
                <button name="qty" value={qty + 1} className="btn bg-black/5 !px-3 !py-1">+</button>
              </form>
              <span className="w-16 text-right font-bold">{gbp(total)}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="card h-fit">
        <h2 className="text-lg font-black">Summary</h2>
        <p className="mt-3 flex justify-between text-sm">
          <span>Subtotal</span>
          <span>{gbp(subtotal)}</span>
        </p>
        <p className="mt-1 text-xs text-black/50">Delivery and offers are applied at checkout.</p>
        <Link href="/checkout" className="btn btn-primary mt-4 w-full">
          Checkout
        </Link>
      </div>
    </div>
  );
}
