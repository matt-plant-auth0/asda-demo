import { NextResponse } from "next/server";

/** Agents commonly guess /search?q=...; the storefront's search lives at /products?q=... */
export function GET(req: Request) {
  const url = new URL(req.url);
  return NextResponse.redirect(new URL(`/products${url.search}`, url), 308);
}
