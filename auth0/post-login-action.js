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
