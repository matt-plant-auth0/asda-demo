import { Auth0Client, filterDefaultIdTokenClaims } from "@auth0/nextjs-auth0/server";

import poppyConfig from "../poppy.json";

/**
 * Auth0 client. Domain / client id / secret / AUTH0_SECRET come from .env.local.
 * AUTH0_DOMAIN is the tenant's CUSTOM DOMAIN (asda-demo.oktademo.cloud).
 */
// My Account API (used by the Universal Components on /account). Its audience is
// https://{custom domain}/me/ - the SAME domain the SDK uses everywhere else.
const tenantDomain = (process.env.AUTH0_DOMAIN ?? "").replace(/^https?:\/\//, "").replace(/\/$/, "");
export const MY_ACCOUNT_AUDIENCE = `https://${tenantDomain}/me/`;
const MY_ACCOUNT_SCOPES = [
  "create:me:authentication_methods",
  "read:me:authentication_methods",
  "update:me:authentication_methods",
  "delete:me:authentication_methods",
  "read:me:factors"
].join(" ");

const DEFAULT_AUDIENCE = "https://api.asda-demo.com";

export const auth0 = new Auth0Client({
  // By default the SDK drops non-standard ID token claims from the session. Keep the ones our
  // post-login Action adds (anonymous session transfer + Experiment Center assignment).
  beforeSessionSaved: async (session) => {
    const claims = session.user as Record<string, unknown>;
    const custom = Object.fromEntries(
      Object.entries(claims).filter(([k]) => k.startsWith("https://asda-demo/") || k.startsWith("asda_") || k === "amr" || k === "sub_profile")
    );
    return { ...session, user: { ...filterDefaultIdTokenClaims(claims), ...custom } };
  },
  // A scope map (per-audience) requires a default audience. Extra audiences such as the
  // My Account API are fetched on demand by the SDK's built-in /me/* proxy using the
  // user's refresh token (Multi-Resource Refresh Token, see README).
  authorizationParameters: {
    audience: DEFAULT_AUDIENCE,
    scope: {
      // The API scopes matter for Poppy: after a browser join Auth0 grants the website only what the customer approved
      // for the agent, so the website token (and the guest/agent checks) can be scoped to those.
      [DEFAULT_AUDIENCE]: "openid profile email offline_access read:products write:basket create:orders",
      [MY_ACCOUNT_AUDIENCE]: MY_ACCOUNT_SCOPES
    }
  },
  // Anonymous Sessions: pre-login identity. The SDK mounts /auth/anonymous-session and
  // automatically links an active anonymous session to the login/signup transaction
  // (via an anon_transfer_token) so the post-login Action receives event.anonymous_session.
  // Personal Agent Protocol (beta): serves /.well-known/poppy.json + oauth-protected-resource, accepts Auth0's browser
  // join at /auth/login, and exposes auth0.poppy.getContext() so pages can tell an agent from a person.
  poppy: { config: poppyConfig },
  anonymousSession: {
    enabled: true,
    // The API guests may call (see README: client grant with subject_type "anonymous_user").
    audience: "https://api.asda-demo.com",
    scope: "read:products write:basket",
    cookie: { secure: process.env.NODE_ENV === "production" }
  }
});
