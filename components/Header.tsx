import Image from "next/image";
import Link from "next/link";

import { auth0 } from "@/lib/auth0";
import { getCartLines } from "@/lib/cart";
import { categories, gbp } from "@/lib/products";

const subNav = [
  { label: "Delivery Pass", href: "/products", icon: "🚚" },
  { label: "Rollback", href: "/products", icon: "↺" },
  { label: "Christmas", href: "/products", icon: "🎄" },
  { label: "£1 & less", href: "/products", icon: "£" }
];

export async function Header() {
  const [session, anon, lines] = await Promise.all([
    auth0.getSession(),
    auth0.getAnonymousSession(),
    getCartLines()
  ]);
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const total = lines.reduce((s, l) => s + l.total, 0);
  const user = session?.user;

  return (
    <header className="bg-white">
      <div className="mx-auto max-w-[1200px] px-4">
        {/* Utility row + account buttons */}
        <div className="flex items-start justify-between pt-5 text-[11px] text-gray-700">
          <div className="flex gap-6 pt-1">
            <span>About Asda</span>
            <span>Store Locator</span>
            <span>Help Centre</span>
            {!user && anon && (
              <span className="rounded bg-asda-light px-2 font-mono text-[10px] text-asda-dark" title="Auth0 anonymous session">
                guest · {anon.id.slice(0, 13)}…
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 text-sm">
            {user ? (
              <>
                <Link href="/account" className="font-bold">
                  Hi, {user.given_name ?? user.name ?? user.email}
                </Link>
                <a href="/auth/logout" className="btn btn-blue-outline !px-5">
                  Sign out
                </a>
              </>
            ) : (
              <>
                {/* Plain anchors on purpose: /auth/* are route handlers, not pages. */}
                <a href="/auth/login?screen_hint=signup" className="btn btn-blue-outline !px-5">
                  Register
                </a>
                <a href="/auth/login" className="btn btn-blue !px-5">
                  Sign in
                </a>
              </>
            )}
          </div>
        </div>

        {/* Logo + search + basket */}
        <div className="flex items-center gap-8 pb-3 pt-1">
          <Link href="/" aria-label="ASDA home" className="shrink-0">
            <Image src="/asda-logo.png" alt="ASDA" width={600} height={176} priority className="h-auto w-[80px]" />
          </Link>
          <form action="/products" className="ml-[18%] flex max-w-[420px] flex-1">
            <input
              name="q"
              placeholder="Search for..."
              className="w-full rounded-l-[3px] border border-gray-400 px-2 py-1.5 text-sm outline-none focus:border-asda-dark"
            />
            <button className="rounded-r-[3px] bg-asda-dark px-2.5 text-white" aria-label="Search">
              <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-white" strokeWidth="2.4">
                <circle cx="10.500" cy="10.500" r="6.500" />
                <path d="M15.500 15.500L21 21" />
              </svg>
            </button>
          </form>
          <Link href="/basket" className="btn btn-outline ml-auto gap-2">
            🛒 {count} {count === 1 ? "item" : "items"} · {gbp(total)}
          </Link>
        </div>
      </div>

      {/* Grey nav bar */}
      <div className="bg-[#f1f1f1]">
        <nav className="mx-auto flex h-[35px] max-w-[1200px] items-center justify-between px-4 text-[13px] font-medium">
          <div className="flex h-full items-center gap-8">
            <div className="group relative flex h-full items-center">
              <Link href="/products" className="flex items-center gap-1">
                Groceries <span className="text-[10px]">▼</span>
              </Link>
              <div className="absolute left-0 top-full z-20 hidden w-48 border border-line bg-white py-1 shadow group-hover:block">
                {categories.map((c) => (
                  <Link
                    key={c}
                    href={c === "All" ? "/products" : `/products?category=${c}`}
                    className="block px-4 py-1.5 hover:bg-asda-light"
                  >
                    {c === "All" ? "All groceries" : c}
                  </Link>
                ))}
              </div>
            </div>
            <Link href="/products">Offers</Link>
            <Link href="/basket">Regulars &amp; Favourites</Link>
          </div>
          <div className="flex items-center gap-6">
            <span className="font-serif text-base font-bold italic">George</span>
            <span className="text-[13px] font-black text-asda">
              ASDA <span className="text-[9px] font-normal text-gray-500">money</span>
            </span>
            <Link href="/demo" className="flex items-center gap-1">
              Auth0 demo <span className="text-[10px]">▼</span>
            </Link>
          </div>
        </nav>
      </div>

      {/* Sub nav */}
      <div className="mx-auto max-w-[1200px] px-4">
        <ul className="flex items-center justify-center gap-0 border-b border-line py-3 text-[13px]">
          {subNav.map((s, i) => (
            <li key={s.label} className={`px-5 ${i < subNav.length - 1 ? "border-r border-line" : ""}`}>
              <Link href={s.href} className="flex items-center gap-2">
                <span className="text-base">{s.icon}</span>
                {s.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </header>
  );
}
