/**
 * Experiment Center helpers.
 *
 * Auth0 assigns the variation server-side. The post-login Action (auth0/post-login-action.js)
 * writes the assignment into the ID token under the claim below, so the app can react to it.
 * The IDs here are not secrets; they let the /demo page force a variant for a single login.
 */
export const CLAIM_NS = "https://asda-demo/";

export const EXPERIMENT = {
  id: process.env.EXPERIMENT_ID ?? "exp_e16sB2nVUbiTuRxb18m8P8",
  control: process.env.VARIATION_CONTROL_ID ?? "var_3158cH8gYKYHqsP1xdv5TD",
  treatment: process.env.VARIATION_TREATMENT_ID ?? "var_hdYoGhGUz4jExSrRxY2VeQ"
};

export type ExperimentClaim = {
  experiment_id: string;
  variation_id: string;
  is_control: boolean;
  welcome_offer?: "free_delivery" | "five_off" | string;
};

export type AnonymousClaim = {
  anonymous_user_id: string;
  first_seen_at?: string;
  metadata?: Record<string, string>;
};

export function getExperiment(user: Record<string, unknown> | undefined): ExperimentClaim | null {
  return (user?.[`${CLAIM_NS}experiment`] as ExperimentClaim) ?? null;
}

export function getAnonymousClaim(user: Record<string, unknown> | undefined): AnonymousClaim | null {
  return (user?.[`${CLAIM_NS}anonymous_session`] as AnonymousClaim) ?? null;
}

export const OFFERS: Record<string, { label: string; blurb: string }> = {
  free_delivery: { label: "Free delivery", blurb: "Free delivery on your first online shop" },
  five_off: { label: "£5 off", blurb: "£5 off your first online shop" }
};

/** Checkout step-up: baskets above this total need MFA (enforced by the post-login Action for the web client only). */
export const STEPUP_THRESHOLD = 30;
export const MFA_ACR = "http://schemas.openid.net/pape/policies/2007/06/multi-factor";
export const hasMfa = (user: Record<string, unknown> | undefined) =>
  Array.isArray(user?.amr) && (user!.amr as string[]).includes("mfa");
