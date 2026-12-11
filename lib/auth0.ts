import { Auth0Client } from "@auth0/nextjs-auth0/server";

/**
 * Auth0 client. Domain / client id / secret / AUTH0_SECRET come from .env.local.
 * AUTH0_DOMAIN is the tenant's CUSTOM DOMAIN (asda-demo.oktademo.cloud).
 */
export const auth0 = new Auth0Client({
  // Anonymous Sessions: pre-login identity. The SDK mounts /auth/anonymous-session and
  // automatically links an active anonymous session to the login/signup transaction
  // (via an anon_transfer_token) so the post-login Action receives event.anonymous_session.
  anonymousSession: {
    enabled: true,
    // The API guests may call (see README: client grant with subject_type "anonymous_user").
    audience: "https://api.asda-demo.com",
    scope: "read:products write:basket",
    cookie: { secure: process.env.NODE_ENV === "production" }
  }
});
