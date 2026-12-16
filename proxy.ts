import { NextRequest } from "next/server";

import { auth0 } from "./lib/auth0";

export async function proxy(request: NextRequest) {
  // Mounts /auth/login, /auth/callback, /auth/logout, /auth/profile, /auth/anonymous-session ...
  const response = await auth0.middleware(request);

  const { pathname, searchParams } = request.nextUrl;

  // The SDK's /me/* and /my-org/* proxy forwards upstream's `content-encoding` header, but fetch has
  // already decompressed the body, so browsers fail with ERR_CONTENT_DECODING_FAILED. Strip both.
  if (pathname.startsWith("/me/") || pathname.startsWith("/my-org/")) {
    response.headers.delete("content-encoding");
    response.headers.delete("content-length");
    return response;
  }
  if (pathname.startsWith("/auth")) return response;

  // Agent traffic (MCP server, the bearer-protected /api/* and OAuth discovery documents) is bearer-token based: no cookies, no guest sessions.
  if (pathname.startsWith("/mcp") || pathname.startsWith("/api/") || pathname.startsWith("/.well-known") || pathname === "/openapi.json") return response;

  // Don't mint sessions for Next.js link prefetches.
  const isPrefetch =
    request.headers.get("next-router-prefetch") === "1" ||
    request.headers.get("purpose") === "prefetch";
  if (isPrefetch) return response;

  // First touch by a visitor with no account session: start an anonymous session and record
  // what we know about them. Metadata is write-once and capped at 1KB, so keep it small and
  // non-sensitive. The post-login Action copies it onto the profile when they sign up / in.
  const session = await auth0.getSession(request);
  if (!session) {
    const existing = await auth0.getAnonymousSession(request);
    if (!existing) {
      try {
        await auth0.createAnonymousSession(request, response, {
          metadata: {
            channel: "web",
            landing_path: pathname,
            locale: request.headers.get("accept-language")?.split(",")[0] ?? "en-GB",
            utm_source: searchParams.get("utm_source") ?? "direct"
          }
        });
      } catch (err) {
        // Never block browsing because the anonymous session couldn't be created.
        console.warn("[asda-demo] anonymous session not created:", (err as Error).message);
      }
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)"]
};
