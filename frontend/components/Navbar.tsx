"use client";

import React from "react";
import { LogOut, MoonStar, Network, RefreshCcw, ShieldCheck, SunMedium, Wallet } from "lucide-react";
import { useWeb3V4 } from "../lib/Web3Context";
import { shortAddressV4 } from "../lib/walletService";

export default function Navbar() {
  const {
    walletOptions,
    selectedWalletId,
    setSelectedWalletId,
    refreshWalletOptions,
    address,
    connectWallet,
    disconnectWallet,
    ensureSepolia,
    isSepolia,
    chainIdHex,
    currentRoleProfile
  } = useWeb3V4();

  const roleTags: string[] = [];
  if (currentRoleProfile.isAdmin) roleTags.push("Admin");
  if (currentRoleProfile.isManufacturer) roleTags.push("Manufacturer");
  if (currentRoleProfile.isAuditor) roleTags.push("Auditor");
  if (currentRoleProfile.isLogistics) roleTags.push("Logistics");
  if (currentRoleProfile.isRetailer) roleTags.push("Retailer");

  const [theme, setTheme] = React.useState<"dark" | "light">("dark");

  React.useEffect(() => {
    const savedTheme = window.localStorage.getItem("dpp-theme");
    const preferredDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const initialTheme = savedTheme === "light" || savedTheme === "dark"
      ? savedTheme
      : preferredDark
        ? "dark"
        : "light";
    document.documentElement.setAttribute("data-theme", initialTheme);
    document.documentElement.style.colorScheme = initialTheme;
    setTheme(initialTheme);
  }, []);

  const handleThemeToggle = React.useCallback(() => {
    const nextTheme: "dark" | "light" = theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", nextTheme);
    document.documentElement.style.colorScheme = nextTheme;
    window.localStorage.setItem("dpp-theme", nextTheme);
    setTheme(nextTheme);
  }, [theme]);

  return (
    <header className="topbar-shell px-4 py-5 sm:px-6">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-center gap-4">
            <div className="brand-mark relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl">
              <span className="brand-mark-gloss pointer-events-none absolute inset-0" />
              <svg viewBox="0 0 44 32" className="brand-mark-glyph relative h-7 w-7" fill="none" aria-hidden="true">
                <rect x="3.8" y="4.8" width="36.4" height="22.4" rx="2.4" stroke="url(#brandFrame)" strokeOpacity="0.64" />
                <path d="M7 8V24M7 8H11.3C14.2 8 16.1 9.9 16.1 16C16.1 22.1 14.2 24 11.3 24H7" stroke="url(#brandGlyphDpp)" strokeWidth="2.1" strokeLinecap="square" strokeLinejoin="round" />
                <path d="M19.2 24V10.2M19.2 10.2H23.4C25.9 10.2 27.5 11.8 27.5 14.3C27.5 16.8 25.9 18.4 23.4 18.4H19.2" stroke="url(#brandGlyphDpp)" strokeWidth="2.1" strokeLinecap="square" strokeLinejoin="round" />
                <path d="M27.6 24V10.2M27.6 10.2H31.8C34.3 10.2 35.9 11.8 35.9 14.3C35.9 16.8 34.3 18.4 31.8 18.4H27.6" stroke="url(#brandGlyphDpp)" strokeWidth="2.1" strokeLinecap="square" strokeLinejoin="round" />
                <defs>
                  <linearGradient id="brandFrame" x1="3.8" y1="4.8" x2="40.2" y2="27.2" gradientUnits="userSpaceOnUse">
                    <stop stopColor="var(--logo-glyph-a)" />
                    <stop offset="1" stopColor="var(--logo-glyph-b)" />
                  </linearGradient>
                  <linearGradient id="brandGlyphDpp" x1="5" y1="5" x2="39" y2="27" gradientUnits="userSpaceOnUse">
                    <stop stopColor="var(--logo-glyph-a)" />
                    <stop offset="1" stopColor="var(--logo-glyph-b)" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <div>
              <span className="brand-wordmark block text-[clamp(1.4rem,2.8vw,2rem)] font-extrabold uppercase tracking-[0.11em] leading-none">
                DIGITAL PRODUCT PASSPORT
              </span>
            </div>
          </div>

          <div className="grid w-full gap-3 md:grid-cols-[280px_auto_auto_auto] xl:w-auto">
            <div className="flex items-center gap-2">
              <select
                className="glass-input !py-2.5"
                value={selectedWalletId || ""}
                onChange={(event) => setSelectedWalletId(event.target.value)}
              >
                {walletOptions.length === 0 ? (
                  <option value="">No Wallet Found</option>
                ) : (
                  walletOptions.map((wallet) => (
                    <option key={wallet.id} value={wallet.id}>
                      {wallet.name}
                    </option>
                  ))
                )}
              </select>
              <button type="button" onClick={() => void refreshWalletOptions()} className="glass-button-muted !px-3" title="Rescan wallets">
                <RefreshCcw size={16} />
              </button>
            </div>
            <button
              type="button"
              onClick={() => void ensureSepolia()}
              className={`glass-button flex items-center justify-center gap-2 ${isSepolia ? "!border-emerald-400/60 !bg-[linear-gradient(135deg,#26c58f,#1ea886)] !shadow-[0_12px_26px_rgba(30,168,134,0.35)]" : ""}`}
              title={chainIdHex ? `Current chain: ${chainIdHex}` : "No network detected"}
            >
              <Network size={16} />
              {isSepolia ? "Sepolia Ready" : "Switch Sepolia"}
            </button>

            {address ? (
              <button type="button" onClick={disconnectWallet} className="glass-button-muted flex items-center justify-center gap-2">
                <span className="font-mono text-sm">{shortAddressV4(address)}</span>
                <LogOut size={16} />
              </button>
            ) : (
              <button type="button" onClick={() => void connectWallet()} className="glass-button flex items-center justify-center gap-2">
                <Wallet size={16} />
                Connect Wallet
              </button>
            )}

            <button
              type="button"
              onClick={handleThemeToggle}
              className="theme-switch inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-2 text-sm font-semibold"
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            >
              {theme === "dark" ? <SunMedium size={16} /> : <MoonStar size={16} />}
              {theme === "dark" ? "Light Mode" : "Dark Mode"}
            </button>
          </div>
        </div>

        {address && (
          <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: "var(--ink-sub)" }}>
            <ShieldCheck size={14} className="text-indigo-200" />
            <span className="uppercase tracking-[0.08em] text-[11px]">Role Profile</span>
            {roleTags.length > 0 ? (
              roleTags.map((tag) => (
                <span key={tag} className="status-chip">
                  {tag}
                </span>
              ))
            ) : (
              <span style={{ color: "var(--ink-muted)" }}>No on-chain role found for this address</span>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
