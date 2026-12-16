# ASDA × Auth0 demo storefront

Simple Next.js (App Router) grocery storefront with hard-coded products and a simulated checkout.
Azure B2C is replaced by Auth0 (custom domain `asda-demo.oktademo.cloud`), and it showcases
**Anonymous Sessions** and **Experiment Center**.

```bash
npm run dev   # http://localhost:3000
```

Secrets live in `.env.local` (git-ignored): `AUTH0_DOMAIN`, `AUTH0_CLIENT_ID`, `AUTH0_CLIENT_SECRET`, `AUTH0_SECRET`, `APP_BASE_URL`.

## Demo script

1. Open the site in a fresh private window and browse. Header shows `guest · anon@…`: an **anonymous session** was created on first touch (`proxy.ts`) with first-touch metadata (landing page, locale, utm source).
2. Add items to the basket, click **Checkout**: guests are asked to sign in / register, and the basket (a cookie) survives.
3. **Register**. The SDK attaches an `anon_transfer_token` to `/authorize`; the post-login Action receives `event.anonymous_session` and copies it to `user_metadata`.
4. Back in the app, `/account` shows the carried-over guest data and the experiment variant; checkout applies the variant's welcome offer.
5. `/demo` is the presenter panel: live anonymous session, ID token claims, and buttons to **force a variant** for a single login (`experiment_id` / `variation_id` params).

## What was configured on the `asda-demo` tenant

| Item | Detail |
| --- | --- |
| Application | "ASDA Demo Storefront" (regular web), `anonymous_sessions.active = true`, DB connection enabled |
| Tenant sessions | anonymous lifetime 144000 min (100 days), `activate_cookie = false` (cookieless transfer ticket, since app and auth domains differ) |
| API | "ASDA Demo API" `https://api.asda-demo.com`, anonymous policy `require_client_grant` + client grant (`subject_type: anonymous_user`, scopes `read:products write:basket`). Anonymous token minting needs an audience |
| Action | "ASDA Demo - Anonymous transfer & experiment claims" (source in `auth0/post-login-action.js`), bound to post-login |
| Feature flag | "ASDA Signup & Welcome Offer": `signup_headline`, `signup_cta`, `welcome_offer` |
| Experiment | "ASDA Signup Messaging Test", **active**, 50/50 on the `authentication` flow. Control vs "Rewards messaging" |

IDs: experiment `exp_e16sB2nVUbiTuRxb18m8P8`, control `var_3158cH8gYKYHqsP1xdv5TD`, treatment `var_hdYoGhGUz4jExSrRxY2VeQ` (in `lib/experiment.ts`).

## Showing the variant in Universal Login

Experiment context is passed to page templates automatically. In your branded template / signup partial:

```ejs
<% if (typeof experiment !== 'undefined' && experiment) { %>
  <h1><%= experiment.config.signup_headline.value %></h1>
<% } else { %>
  <h1>Create your ASDA account</h1>
<% } %>
```

Use `experiment.config.signup_cta.value` for the button label. Without a template change, the A/B difference is still visible in-app (welcome offer at checkout, `/account`, `/demo`).

## Deploying to Vercel

- Add the five env vars above (set `APP_BASE_URL` to the Vercel URL), plus optionally `EXPERIMENT_ID`, `VARIATION_CONTROL_ID`, `VARIATION_TREATMENT_ID`.
- In the Auth0 app add the Vercel URL to Allowed Callback URLs (`https://<host>/auth/callback`), Allowed Logout URLs and Allowed Web Origins.

## Notes

- Anonymous session metadata is **write-once** (max 1 KB), so the basket is a cookie, not session metadata.
- Anonymous Sessions and Experiment Center are Early Access features; only one experiment can be active per tenant.

## My Account page: Auth0 Universal Components

`/account` renders `UserMFAManagement` (MFA factors + passkeys) from `@auth0/universal-components-react` in **proxy mode**.
The browser calls `/me/v1/*` on this app; the Auth0 Next.js SDK's built-in proxy adds a server-side My Account API access token.

Tenant setup (one-off):

1. **Dashboard > Applications > APIs > Activate** the *Auth0 My Account API* (cannot be done via the Management API).
2. Application **ASDA Demo Storefront > API Access > Auth0 My Account API > Edit** (user access): grant
   `create/read/update/delete:me:authentication_methods` and `read:me:factors`.
3. Enable **Multi-Resource Refresh Tokens** for the app on the My Account audience
   (`https://<custom-domain>/me/`, same five scopes), so the proxy can fetch the `/me/` token from the refresh token.
4. Enable the MFA factors you want (OTP, email, recovery code, WebAuthn) under **Security > Multi-factor Auth**.
5. Sign out and in again so the session carries a refresh token.

## Agentic commerce: MCP server + CIMD (FR-071)

`/mcp` is a mock ASDA shopping MCP server (`mcp-handler`), protected by Auth0 (API identifier = `<APP_BASE_URL>/mcp`).
Tools: `search_products`, `get_product`, `view_basket`, `add_to_basket`, `remove_from_basket`, `checkout` (simulated, capped at £50 per agent order).
The basket for signed-in users is stored in their Auth0 `app_metadata.basket` via a dedicated M2M client, and is shared between the website and the MCP server (demo only). Guests keep a cookie basket that is merged in on their first change after signing in. Without the M2M env vars the site falls back to the cookie basket.

Vercel env vars needed: `MCP_M2M_CLIENT_ID`, `MCP_M2M_CLIENT_SECRET`, `MCP_MGMT_AUDIENCE=https://asda-demo.cic-demo-platform.auth0app.com/api/v2/`, `APP_BASE_URL=https://asda-demo-one.vercel.app`.
Tenant: CIMD + dynamic CIMD enabled, resource-parameter profile `compatibility`, DB connection promoted to domain level,
default third-party grant on the MCP API (`products:read basket:write checkout:create`).
In ChatGPT: add a custom MCP connector pointing at `https://asda-demo-one.vercel.app/mcp`.

## MCP → API via On-Behalf-Of token exchange

ChatGPT's access token has `aud = https://<app>/mcp`. The basket and checkout tools don't act on it directly: the MCP server
exchanges it (RFC 8693 OBO, grant `urn:ietf:params:oauth:grant-type:token-exchange`) for a token with
`aud = https://api.asda-demo.com` and then calls `/api/basket` and `/api/orders`, which validate that token.

- Tenant: Custom API client "ASDA MCP Server (Custom API Client)" (`app_type: resource_server`, `resource_server_identifier` = the MCP audience), user-delegated grant on the demo API (`read:products write:basket create:orders`), `token_exchange.allow_any_profile_of_type: ["on_behalf_of_token_exchange"]`. It is linked to the ChatGPT agent (Agent as Principal): the agent-linked client performing the exchange is what puts the agent's ID in the outermost `act.sub`. The demo API also has `agent_subject_claims: auth0-v1`.
- The exchanged token keeps `sub` = the customer and carries the chain in `act`: `{ sub: agt_… (ChatGPT agent), act: { sub: <originating ChatGPT client> } }`.
- Env: `MCP_OBO_CLIENT_ID`, `MCP_OBO_CLIENT_SECRET` (optionally `API_AUDIENCE`).
- Demo story: the MCP token (aud MCP) can't call the API directly; only the exchanged token can, and the order log line (`agent_order`) records the full delegation chain.

## Personal agents (Poppy / Personal Agent Protocol, beta)

Agents such as the [Poppy Playground](https://poppyplayground.dev/) can shop the store with no sign-in, then ask the customer to sign in at checkout.

| Piece | Where |
| --- | --- |
| Discovery (`/.well-known/poppy.json`, `/.well-known/oauth-protected-resource`) | served by `@auth0/nextjs-auth0` (4.36 beta) from `poppy.json` |
| API description for agents | `app/openapi.json/route.ts` |
| Verifying `Poppy-Session` + access token, sign-in challenge | `lib/api/auth.ts` (`@auth0/auth0-api-js` 1.8 beta) |
| Guest basket (keyed by the Poppy Session) that carries over on sign-in | `lib/api/guest-basket.ts` |
| Browser join (agent drives the website) + "Agent browsing" banner | `lib/auth0.ts` `poppy` option, `components/AgentBanner.tsx` |

- `poppy.json` is generated by `auth0 poppy setup` (beta CLI) and committed; it holds no secrets. Do not re-run `auth0 poppy config`: the API identifier (`https://api.asda-demo.com`) is not a real host, so the generated `apis` entry would be dropped.
- Agents allowed to call the API: `POPPY_AGENTS` (comma separated client metadata URLs, default the Playground and Muse). Register each agent with `auth0 agents register <url> --api https://api.asda-demo.com --scopes read:products,write:basket,create:orders,poppy:browser-sign-in`.
- Guest baskets are in memory locally. On Vercel connect Upstash Redis (it sets `KV_REST_API_URL` / `KV_REST_API_TOKEN`, which the code reads), otherwise a guest basket can be lost between serverless instances.
- The checkout step-up MFA only fires for the `acr_values` request, so a browser join never prompts. Agent orders are capped by `MCP_SPEND_LIMIT`.
