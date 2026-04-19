import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Navbar from "../components/Navbar";
import { Web3ProviderV4 } from "../lib/Web3Context";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Product Passport Registry V4",
  description: "DPP V4 frontend with admin console, wallet discovery and real off-chain backend integration."
};

/*
 * Next.js layout entry.
 * Notes:
 * - This file must keep the `layout.tsx` name because it is a framework-convention file.
 * - The internal content has already been switched over to the V4 provider and V4 navigation.
 */
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.className} bg-slate-950 text-slate-50 min-h-screen selection:bg-indigo-500/30`}>
        <Web3ProviderV4>
          <Navbar />
          {children}
        </Web3ProviderV4>
      </body>
    </html>
  );
}
