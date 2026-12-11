"use client";

import dynamic from "next/dynamic";

// The Universal Components touch `document` while rendering, so skip server rendering for them.
const Inner = dynamic(() => import("./AccountSecurityInner").then((m) => m.AccountSecurityInner), {
  ssr: false,
  loading: () => <p className="text-sm text-black/50">Loading security settings…</p>
});

export function AccountSecurity({ domain }: { domain: string }) {
  return <Inner domain={domain} />;
}
