import Link from "next/link";

import { ProductGrid } from "@/components/ProductCard";
import { auth0 } from "@/lib/auth0";
import { products } from "@/lib/products";

const categoryTiles = [
  { label: "Christmas", emoji: "🎄", bg: "bg-asda-red text-white", href: "/products" },
  { label: "Buy 6 Save 25% on Wine", emoji: "🍷", bg: "bg-[#c8302b] text-white", href: "/products?category=Drinks" },
  { label: "Exceptional by Asda", emoji: "✨", bg: "bg-[#0f3d2e] text-[#e8c670]", href: "/products" },
  { label: "Fresh Fruit & Veg", emoji: "🍌", bg: "bg-yellow-100", href: "/products?category=Fresh" },
  { label: "Dairy & Eggs", emoji: "🥛", bg: "bg-sky-100", href: "/products?category=Dairy" },
  { label: "Meat, Poultry & Fish", emoji: "🍗", bg: "bg-orange-100", href: "/products?category=Fresh" },
  { label: "Bakery", emoji: "🥐", bg: "bg-amber-100", href: "/products?category=Bakery" },
  { label: "Cupboard", emoji: "🍝", bg: "bg-rose-100", href: "/products?category=Cupboard" }
];

const promos = [
  { title: "PARTY FOOD PERFECTION", sub: "Mix & match any 3 for 2", emoji: "🥟", bg: "from-[#16352b] to-[#0c1f1a]" },
  { title: "BUY 6 OR MORE SAVE 25%", sub: "On wine", emoji: "🍾", bg: "from-[#0e2b3a] to-[#071a24]" },
  { title: "BETTER THAN HALF PRICE", sub: "Christmas roasts", emoji: "🍖", bg: "from-[#3a1a12] to-[#1c0c08]" },
  { title: "EXCEPTIONAL CHEESEBOARD", sub: "£10 Rollback · 875g", emoji: "🧀", bg: "from-[#14301f] to-[#0a1a11]" }
];

export default async function Home() {
  const session = await auth0.getSession();

  return (
    <>
      <div className="xmas absolute inset-0 -z-10" aria-hidden />

      {/* Seasonal banner */}
      <div className="flex items-center justify-between rounded-[3px] bg-asda-red px-4 py-2 text-xs font-bold text-white">
        <span className="mx-auto">Book your slot between 20th and 23rd December today to secure your Christmas Delivery or Collection Slot</span>
        <Link href="/basket" className="underline">
          View
        </Link>
      </div>

      {/* Auth0 touchpoint: register / welcome (replaces Azure B2C journeys) */}
      {!session && (
        <div className="mt-3 flex items-center justify-between rounded-[3px] bg-asda-light px-4 py-2.5 text-sm">
          <span>
            <b>New to ASDA online?</b> Register for a welcome offer on your first shop. You can browse and fill your basket as a guest first.
          </span>
          <a href="/auth/login?screen_hint=signup" className="btn btn-primary ml-4 shrink-0">
            Register
          </a>
        </div>
      )}

      {/* Categories */}
      <h2 className="mt-5 text-base font-bold">Shop our categories</h2>
      <div className="mt-3 flex gap-5 overflow-x-auto pb-2">
        {categoryTiles.map((c) => (
          <Link key={c.label} href={c.href} className="w-[96px] shrink-0 text-center">
            <span className={`mx-auto flex h-20 w-20 items-center justify-center rounded-full text-4xl ${c.bg}`}>{c.emoji}</span>
            <span className="mt-1.5 block text-xs font-medium leading-tight text-asda-dark">{c.label}</span>
          </Link>
        ))}
      </div>
      <div className="mt-1 flex justify-center gap-1.5" aria-hidden>
        <span className="h-2 w-2 rounded-full bg-asda-dark" />
        <span className="h-2 w-2 rounded-full border border-gray-400" />
        <span className="h-2 w-2 rounded-full border border-gray-400" />
      </div>

      {/* Promo tiles */}
      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {promos.map((p) => (
          <div key={p.title} className={`relative flex aspect-square flex-col justify-between overflow-hidden rounded-[3px] bg-gradient-to-br p-3 text-white ${p.bg}`}>
            <div>
              <p className="text-lg font-black leading-tight tracking-tight">{p.title}</p>
              <p className="mt-1 text-xs text-white/70">{p.sub}</p>
            </div>
            <span className="absolute right-2 top-1/2 -translate-y-1/2 text-7xl opacity-90">{p.emoji}</span>
            <Link href="/products" className="z-10 w-fit rounded-[3px] bg-white px-4 py-1.5 text-xs font-bold text-ink">
              Shop now
            </Link>
          </div>
        ))}
      </div>

      {/* Top picks */}
      <div className="mb-3 mt-8 flex items-center justify-between">
        <h2 className="text-lg font-bold">Top Picks</h2>
        <Link href="/products" className="text-sm font-bold text-asda-dark underline">
          See all
        </Link>
      </div>
      <ProductGrid products={products.slice(0, 8)} />
    </>
  );
}
