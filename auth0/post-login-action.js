/**
 * ASDA demo - Post Login Action
 *  1. Anonymous Sessions: copy first-touch data captured before login/signup into user_metadata.
 *  2. Experiment Center: expose the assigned variation to the app via an ID token claim.
 */
exports.onExecutePostLogin = async (event, api) => {
  const ns = "https://asda-demo/";

  // --- Anonymous session transfer -------------------------------------------------------------
  const anon = event.anonymous_session;
  if (anon) {
    const alreadyTransferred =
      event.user.user_metadata?.anonymous_session?.session_id === anon.session_id;

    if (!alreadyTransferred) {
      api.user.setUserMetadata("anonymous_session", {
        anonymous_user_id: anon.user_id,
        session_id: anon.session_id,
        first_seen_at: anon.created_at,
        transferred_at: new Date().toISOString(),
        ...anon.metadata,
      });
    }

  }

  // Surface the (new or previously transferred) data to the app so the demo can show it.
  const transferred =
    event.user.user_metadata?.anonymous_session ??
    (anon && { anonymous_user_id: anon.user_id, first_seen_at: anon.created_at, ...anon.metadata });
  if (transferred) {
    const { anonymous_user_id, first_seen_at, session_id, transferred_at, ...metadata } = transferred;
    api.idToken.setCustomClaim(`${ns}anonymous_session`, { anonymous_user_id, first_seen_at, metadata });
  }

  // --- Checkout step-up (website only) -----------------------------------------------------------
  // The storefront asks for MFA at checkout by sending acr_values on /authorize (basket over the threshold).
  // Scoped to the web client so AI agents / other relying parties are never challenged by this rule.
  const WEB_CLIENT_ID = "psg7QZD8nswxzHfKP4hWWAcV6BA1u9c2";
  const MFA_ACR = "http://schemas.openid.net/pape/policies/2007/06/multi-factor";
  if (event.client.client_id === WEB_CLIENT_ID && event.transaction?.acr_values?.includes(MFA_ACR)) {
    api.multifactor.enable("any", { allowRememberBrowser: false });
  }

  // --- Configurable UserInfo / token claims (FR-075) --------------------------------------------
  // ASDA-defined customer attributes, released per application via client metadata
  // (Dashboard > Applications > <app> > Settings > Advanced > Application Metadata): userinfo_claims = full | minimal.
  // Different applications therefore receive different claim sets with no code change.
  const meta = event.user.user_metadata || {};
  const attrs = {
    asda_rewards_id: meta.rewards_id || "RW-" + event.user.user_id.split("|")[1].slice(-8).toUpperCase(),
    asda_rewards_tier: meta.rewards_tier || "Silver",
    asda_preferred_store: meta.preferred_store || "Leeds Stourton",
    asda_marketing_consent: meta.marketing_consent === true,
  };
  const release = (event.client.metadata && event.client.metadata.userinfo_claims) || "minimal";
  const released = release === "full" ? attrs : { asda_rewards_tier: attrs.asda_rewards_tier };
  for (const [k, v] of Object.entries(released)) {
    api.idToken.setCustomClaim(k, v);
    api.accessToken.setCustomClaim(k, v); // also returned by /userinfo
  }

  // --- Experiment Center ----------------------------------------------------------------------
  const ec = event.experiment; // null when no experiment is active
  if (ec) {
    api.idToken.setCustomClaim(`${ns}experiment`, {
      experiment_id: ec.experiment_id,
      variation_id: ec.variation_id,
      is_control: ec.is_control,
      welcome_offer: ec.config?.welcome_offer?.value,
    });
  }
};
