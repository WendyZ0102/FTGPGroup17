"use client";

import React from "react";
import { LogOut, MoonStar, Network, RefreshCcw, ShieldCheck, SunMedium, Wallet } from "lucide-react";
import { useWeb3V4 } from "../lib/Web3Context";
import { shortAddressV4 } from "../lib/walletService";

export default function Navbar() {
  const {
    walletOptions,
    selectedWalletId,
    selectedWalletLabel,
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

  const [theme, setTheme] = React.useState<"light" | "dark">("dark");

  React.useEffect(() => {
    const storedTheme = typeof window !== "undefined" ? window.localStorage.getItem("dpp-theme") : null;
    const preferredDark = typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const initialTheme = storedTheme === "light" || storedTheme === "dark" ? storedTheme : preferredDark ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", initialTheme);
    document.documentElement.style.colorScheme = initialTheme;
    setTheme(initialTheme);
  }, []);

  const toggleTheme = React.useCallback(() => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", nextTheme);
    document.documentElement.style.colorScheme = nextTheme;
    window.localStorage.setItem("dpp-theme", nextTheme);
    setTheme(nextTheme);
  }, [theme]);

  return (
    <header className="topbar-shell px-4 py-4 sm:px-6">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 via-indigo-600 to-blue-700 shadow-lg shadow-cyan-500/25 ring-1 ring-cyan-300/30">
              <svg viewBox="0 0 24 24" className="h-6 w-6 text-white" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3.5" y="5" width="12.5" height="14" rx="2.2" />
                <path d="M9 9h4.5" />
                <path d="M9 12h5.5" />
                <path d="M16 9.5h3.5a1 1 0 0 1 1 1v6.2a1 1 0 0 1-1 1H16" />
                <circle cx="17.8" cy="13.7" r="0.6" />
              </svg>
            </div>
            <div>
              <span className="block bg-gradient-to-r from-cyan-200 via-sky-100 to-indigo-200 bg-clip-text text-[1.5rem] font-extrabold uppercase tracking-[0.08em] leading-none text-transparent drop-shadow-[0_0_10px_rgba(56,189,248,0.28)]">
                DIGITAL PRODUCT PASSPORT
              </span>
            </div>
          </div>

          <div className="grid w-full gap-3 md:grid-cols-[240px_auto_auto_auto_auto] xl:w-auto">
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

            <button type="button" onClick={toggleTheme} className="theme-toggle inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 font-medium">
              {theme === "dark" ? <SunMedium size={16} /> : <MoonStar size={16} />}
              {theme === "dark" ? "Light" : "Dark"}
            </button>

            <button
              type="button"
              onClick={() => void ensureSepolia()}
              className={`glass-button flex items-center justify-center gap-2 ${isSepolia ? "!border-emerald-600 !bg-emerald-700/70" : ""}`}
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

            <div className="stat-box rounded-xl px-3 py-2 text-xs">
              <div>Selected: {selectedWalletLabel || "None"}</div>
              <div>Wallets: {walletOptions.length}</div>
            </div>
          </div>
        </div>

        {address && (
          <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: "var(--text-subtle)" }}>
            <ShieldCheck size={14} className="text-indigo-300" />
            <span>Role Profile:</span>
            {roleTags.length > 0 ? (
              roleTags.map((tag) => (
                <span key={tag} className="status-chip">
                  {tag}
                </span>
              ))
            ) : (
              <span style={{ color: "var(--text-muted)" }}>No on-chain role found for this address</span>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
