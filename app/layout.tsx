import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";

import { AgentBanner } from "@/components/AgentBanner";
import { Header } from "@/components/Header";

import "./globals.css";

const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "ASDA Groceries (Auth0 demo)",
  description: "Demo storefront showing Auth0 authentication, anonymous sessions and Experiment Center"
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <AgentBanner />
        <Header />
        {/* `isolate` lets a page (e.g. the Christmas home) paint a full-bleed backdrop behind the white column */}
        <main className="relative isolate flex-1">
          <div className="mx-auto w-full max-w-[1200px] bg-white px-4 pb-10 pt-4">{children}</div>
        </main>
        <footer className="border-t-4 border-asda bg-[#f1f1f1] py-8 text-xs text-gray-600">
          <div className="mx-auto flex max-w-[1200px] flex-wrap justify-between gap-4 px-4">
            <span>
              Demo only. Not affiliated with ASDA. Authentication powered by Auth0. Personal agents welcome: this shop supports the
              Personal Agent Protocol.
            </span>
            <a className="font-bold text-asda-dark underline" href="/demo">
              Auth0 demo panel
            </a>
          </div>
        </footer>
      </body>
    </html>
  );
}
