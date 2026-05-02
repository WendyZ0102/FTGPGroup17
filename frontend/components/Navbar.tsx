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
            <div className="relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl border border-slate-200/35 bg-gradient-to-br from-slate-600/60 via-slate-900 to-black shadow-[0_16px_36px_rgba(2,6,20,0.55)]">
              <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(145deg,rgba(255,255,255,0.24),transparent_38%)]" />
              <svg viewBox="0 0 32 32" className="relative h-7 w-7" fill="none" aria-hidden="true">
                <path d="M7 6.5H13.6C18.571 6.5 22.6 10.529 22.6 15.5C22.6 20.471 18.571 24.5 13.6 24.5H10.6V21H13.2C16.236 21 18.7 18.536 18.7 15.5C18.7 12.464 16.236 10 13.2 10H10.6V27H7V6.5Z" fill="url(#brandGlyph)" />
                <path d="M16.3 10.8H22.7C26.732 10.8 30 14.068 30 18.1C30 22.132 26.732 25.4 22.7 25.4H20.6V21.8H22.5C24.489 21.8 26.1 20.189 26.1 18.2C26.1 16.211 24.489 14.6 22.5 14.6H20V27H16.3V10.8Z" fill="url(#brandGlyph)" fillOpacity="0.96" />
                <defs>
                  <linearGradient id="brandGlyph" x1="7" y1="6.5" x2="29.5" y2="27" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#FFFFFF" />
                    <stop offset="1" stopColor="#DEE8F8" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <div>
              <span className="block bg-gradient-to-r from-cyan-200 via-white to-indigo-200 bg-clip-text text-[clamp(1.4rem,2.8vw,2rem)] font-extrabold uppercase tracking-[0.11em] leading-none text-transparent drop-shadow-[0_0_18px_rgba(83,149,255,0.3)]">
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
