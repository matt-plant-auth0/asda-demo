/**
 * Local end-to-end test of the Poppy API path (no network, no Auth0, no Redis): run with
 *   npx tsx --tsconfig tsconfig.json scripts/poppy-e2e.mts
 * Uses the SDK's createTestAgent() to sign real Poppy-Session headers, the real verifier and the real route handlers.
 * Faked: the Management API (basket in app_metadata, client names) and the signed-in access token's claims.
 * Not covered: real Auth0 tokens / DPoP, consent, the browser-join website path, Redis.
 */
process.env.AUTH0_DOMAIN = "asda-demo.oktademo.cloud";
process.env.MCP_M2M_CLIENT_ID = "x";
process.env.MCP_M2M_CLIENT_SECRET = "x";
delete process.env.KV_REST_API_URL;

// Load the SAME (CommonJS) copy of the SDK the app code uses, so error classes match across the test and the app.
import { createRequire } from "node:module";
const req = createRequire(import.meta.url);
const { ApiClient } = req("@auth0/auth0-api-js");
const { createTestAgent } = req("@auth0/auth0-api-js/testing");

const ROOT = process.cwd();
const ORIGIN = "https://asda-demo-one.vercel.app";
const ISSUER = "https://asda-demo.oktademo.cloud/";
const CUSTOMER = "auth0|test-customer";

// ---- Mock only the Auth0 Management API (basket in app_metadata, client names). Everything else passes through. ----
const users = new Map<string, { app_metadata: { basket?: Record<string, number> } }>();
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: any, init?: any) => {
  const url = String(input?.url ?? input);
  if (url.endsWith("/oauth/token")) return Response.json({ access_token: "mgmt", expires_in: 3600 });
  const u = url.match(/\/api\/v2\/users\/([^?]+)/);
  if (u) {
    const id = decodeURIComponent(u[1]);
    const rec = users.get(id) ?? { app_metadata: {} };
    if (init?.method === "PATCH") {
      rec.app_metadata = { ...rec.app_metadata, ...JSON.parse(init.body).app_metadata };
      users.set(id, rec);
    }
    return Response.json(rec);
  }
  if (/\/api\/v2\/clients\//.test(url)) return Response.json({ name: "Poppy Playground" });
  return realFetch(input, init);
}) as typeof fetch;

const agent = await createTestAgent({ cimdUrl: "https://poppyplayground.dev/agent.json" });
const real = new ApiClient({
  domain: process.env.AUTH0_DOMAIN!,
  audience: "https://api.asda-demo.com",
  poppy: { verifySession: true, publicOrigin: ORIGIN, agents: [agent.cimdUrl], agentMetadata: { fetch: agent.fetch } }
});
// Real Session verification; only the access token's account is faked when the test asks to be "signed in".
const client = {
  async verifyPoppyRequest(opts: any) {
    const r: any = await real.verifyPoppyRequest(opts);
    const as = opts.headers["x-test-signed-in-as"];
    if (!as) return r;
    return {
      poppy: { ...r.poppy, state: "signed_in" },
      claims: { sub: as, scope: opts.headers["x-test-scope"] ?? "read:products write:basket create:orders", client_id: "tpc_e4A2vSVDBHKvJYusQZoBdQ", act: { sub: "agt_f9nycaPraB4wvoR3ADQ9HW" } }
    };
  }
};

const { setPoppyApiForTests } = await import(`${ROOT}/lib/api/auth.ts`);
setPoppyApiForTests(client as any);
const products = await import(`${ROOT}/app/api/products/route.ts`);
const basket = await import(`${ROOT}/app/api/basket/route.ts`);
const orders = await import(`${ROOT}/app/api/orders/route.ts`);
const { listOrders } = await import(`${ROOT}/lib/orders.ts`);

let pass = 0, fail = 0;
const check = (name: string, ok: boolean, detail = "") => { ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  -> " + detail}`); };

async function call(handler: (r: Request) => Promise<Response>, method: string, path: string, opts: { sid?: string; sub?: string; body?: unknown; signedIn?: string; scope?: string; headers?: Record<string, string> } = {}) {
  const sid = opts.sid ?? "sid-1";
  const h: Record<string, string> = opts.headers ?? (await agent.createRequestHeaders({ aud: ISSUER, htm: method, htu: `${ORIGIN}${path.split("?")[0]}`, sid, sub: opts.sub ?? "usr_alice", agentId: "agent-1" }));
  if (opts.signedIn) h["x-test-signed-in-as"] = opts.signedIn;
  if (opts.scope) h["x-test-scope"] = opts.scope;
  if (opts.body) h["content-type"] = "application/json";
  const res = await handler(new Request(`${ORIGIN}${path}`, { method, headers: h, body: opts.body ? JSON.stringify(opts.body) : undefined }));
  return { res, json: await res.clone().json().catch(() => null) };
}

// 1. Signed out (guest) browsing + basket
let r = await call(products.GET, "GET", "/api/products?q=milk");
check("guest can search products", r.res.status === 200 && r.json.products?.length === 1, JSON.stringify(r.json));
r = await call(products.GET, "GET", "/api/products?category=Wine");
check("Wine category is searchable (5 bottles)", r.json?.products?.length === 5, JSON.stringify(r.json));
r = await call(basket.POST, "POST", "/api/basket", { body: { product_id: "p1", quantity: 2 } });
check("guest can add to basket", r.res.status === 200 && r.json.signed_in === false && r.json.lines[0].qty === 2, JSON.stringify(r.json));
r = await call(basket.POST, "POST", "/api/basket", { body: { product_id: "p2" } });
r = await call(basket.GET, "GET", "/api/basket");
check("guest basket persists across calls (same Poppy Session)", r.json?.lines?.length === 2, JSON.stringify(r.json));
r = await call(basket.GET, "GET", "/api/basket", { sid: "other-session" });
check("a different Poppy Session has its own empty basket", r.json?.lines?.length === 0, JSON.stringify(r.json));
r = await call(basket.POST, "POST", "/api/basket", { body: { product_id: "nope" } });
check("unknown product -> 404", r.res.status === 404);

// 2. Sign-in challenge at checkout
r = await call(orders.POST, "POST", "/api/orders");
const wa = r.res.headers.get("www-authenticate") ?? "";
check("guest checkout -> 401 sign-in challenge naming create:orders", r.res.status === 401 && wa.includes("create:orders"), `${r.res.status} ${wa}`);

// 3. Signed in: guest basket carries over, order is recorded
r = await call(basket.GET, "GET", "/api/basket", { signedIn: CUSTOMER });
check("after sign-in the guest basket carried over to the customer", r.json?.signed_in === true && r.json.lines.length === 2, JSON.stringify(r.json));
r = await call(basket.GET, "GET", "/api/basket", { signedIn: CUSTOMER });
check("guest copy was consumed (no double carry-over)", r.json?.lines?.reduce((s: number, l: any) => s + l.qty, 0) === 3, JSON.stringify(r.json));
r = await call(orders.POST, "POST", "/api/orders", { signedIn: CUSTOMER });
check("signed-in order succeeds", r.res.status === 200 && /^ASDA-\d{6}$/.test(r.json?.orderNo), JSON.stringify(r.json));
check("order attributes the agent (agt_...)", r.json?.placed_by?.agent_id === "agt_f9nycaPraB4wvoR3ADQ9HW", JSON.stringify(r.json));
const hist = await listOrders(CUSTOMER);
check("order recorded in history as personal_agent + client name", hist.length === 1 && hist[0].channel === "personal_agent" && hist[0].clientName === "Poppy Playground" && hist[0].items.length === 2, JSON.stringify(hist));
r = await call(orders.POST, "POST", "/api/orders", { signedIn: CUSTOMER });
check("empty basket -> 409", r.res.status === 409);

// 4. Spending limit
await call(basket.POST, "POST", "/api/basket", { signedIn: CUSTOMER, body: { product_id: "p16", quantity: 2 } });
r = await call(orders.POST, "POST", "/api/orders", { signedIn: CUSTOMER });
check("over the £50 limit -> 403 spend_limit_exceeded", r.res.status === 403 && r.json?.error === "spend_limit_exceeded", JSON.stringify(r.json));
check("refused order is NOT recorded", (await listOrders(CUSTOMER)).length === 1);

// 5. Scope enforcement
r = await call(orders.POST, "POST", "/api/orders", { signedIn: CUSTOMER, scope: "read:products" });
check("token without create:orders -> 403 insufficient_scope", r.res.status === 403 && (r.res.headers.get("www-authenticate") ?? "").includes("insufficient_scope"), `${r.res.status}`);

// 6. Poppy protocol errors
r = await call(products.GET, "GET", "/api/products", { headers: {} });
check("no Poppy-Session -> 400 invalid_session", r.res.status === 400 && r.json?.error === "invalid_session", JSON.stringify(r.json));
const noVer = await agent.createRequestHeaders({ aud: ISSUER, htm: "GET", htu: `${ORIGIN}/api/products`, version: null });
r = await call(products.GET, "GET", "/api/products", { headers: noVer });
check("missing Poppy-Version -> 400 version_unsupported", r.res.status === 400 && r.json?.error === "version_unsupported", JSON.stringify(r.json));
const wrongUrl = await agent.createRequestHeaders({ aud: ISSUER, htm: "GET", htu: `${ORIGIN}/api/basket` });
r = await call(products.GET, "GET", "/api/products", { headers: wrongUrl });
check("Session signed for another URL -> 400 invalid_session", r.res.status === 400 && r.json?.error === "invalid_session", JSON.stringify(r.json));
const other = await createTestAgent({ cimdUrl: "https://evil.example/agent.json" });
const evil = await other.createRequestHeaders({ aud: ISSUER, htm: "GET", htu: `${ORIGIN}/api/products` });
r = await call(products.GET, "GET", "/api/products", { headers: evil });
check("agent not on the allowlist -> 400", r.res.status === 400, `${r.res.status} ${JSON.stringify(r.json)}`);
const bad = await agent.createRequestHeaders({ aud: ISSUER, htm: "GET", htu: `${ORIGIN}/api/products`, defect: "expired_delegation" });
r = await call(products.GET, "GET", "/api/products", { headers: bad });
check("expired delegation -> 400", r.res.status === 400, `${r.res.status}`);

// 7. MCP-style bearer path still rejects junk tokens
r = await call(basket.GET, "GET", "/api/basket", { headers: { authorization: "Bearer not-a-jwt" } });
check("bearer-only (MCP path) with a bad token -> 401 invalid_token", r.res.status === 401 && r.json?.error === "invalid_token", JSON.stringify(r.json));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
