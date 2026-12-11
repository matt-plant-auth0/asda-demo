"use client";

import { UserMFAManagement, UserPasskeyManagement } from "@auth0/universal-components-react";
import { Auth0ComponentProvider } from "@auth0/universal-components-react/rwa";

import "@auth0/universal-components-react/styles";

/**
 * Auth0 Universal Components: self-service MFA + passkey management.
 * Proxy mode: the browser calls /me/v1/* on THIS app; the Auth0 Next.js SDK's built-in
 * proxy attaches a server-side access token for the My Account API.
 */
export function AccountSecurityInner({ domain }: { domain: string }) {
  return (
    <Auth0ComponentProvider
      domain={domain}
      mode="proxy"
      proxyConfig={{ baseUrl: "/" }}
      themeSettings={{
        mode: "light",
        variables: {
          light: {
            "--auth0-primary": "#4d8a10", // ASDA green
            "--auth0-primary-foreground": "#ffffff"
          }
        }
      }}
    >
      <UserMFAManagement
        factorConfig={{
          totp: { visible: true, enabled: true },
          email: { visible: true, enabled: true },
          "recovery-code": { visible: true, enabled: true },
          "webauthn-platform": { visible: true, enabled: true },
          "webauthn-roaming": { visible: true, enabled: true },
          phone: { visible: true, enabled: true },
          "push-notification": { visible: true, enabled: true }
        }}
        customMessages={{
          header: {
            title: "Sign-in security",
            description: "Add extra verification steps to keep your ASDA account and Rewards safe."
          }
        }}
      />
      <div className="mt-6">
        <UserPasskeyManagement
          customMessages={{
            header: {
              title: "Passkeys",
              description: "Sign in faster and more securely, with no password to remember."
            }
          }}
        />
      </div>
    </Auth0ComponentProvider>
  );
}
