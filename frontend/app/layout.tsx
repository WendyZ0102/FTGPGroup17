import type { Metadata } from "next";
import "./globals.css";
import AppShell from "../components/layout/AppShell";
import { Web3ProviderV4 } from "../lib/Web3Context";

export const metadata: Metadata = {
  title: "Digital Product Passport",
  description: "Frontend for wallet access, product lifecycle operations, finance, and admin control.",
  icons: {
    icon: "/icon.svg",
    shortcut: "/icon.svg",
    apple: "/icon.svg"
  }
};

/*
 * Next.js layout entry.
 * Notes:
 * - This file must keep the `layout.tsx` name because it is a framework-convention file.
 * - The internal content has already been switched over to the V4 provider and V4 navigation.
 */
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <body className="app-root selection:bg-indigo-500/30">
        <Web3ProviderV4>
          <AppShell>{children}</AppShell>
        </Web3ProviderV4>
      </body>
    </html>
  );
}
