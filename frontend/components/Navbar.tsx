"use client";

import React from "react";
import { LogOut, Network, RefreshCcw, ShieldCheck, Wallet } from "lucide-react";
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

  return (
    <header className="border-b border-slate-800/80 bg-slate-950/85 px-4 py-4 backdrop-blur-md sm:px-6">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 shadow-lg shadow-indigo-500/20">
              <Wallet className="text-white" size={20} />
            </div>
            <div>
              <span className="block text-xl font-bold tracking-tight">Digital Passport Registry</span>
              <span className="text-xs text-slate-400">Wallet, network, and role status</span>
            </div>
          </div>

          <div className="grid w-full gap-3 md:grid-cols-[240px_auto_auto_auto] xl:w-auto">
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

            <div className="rounded-xl border border-slate-800 bg-slate-900/40 px-3 py-2 text-xs text-slate-400">
              <div>Selected: {selectedWalletLabel || "None"}</div>
              <div>Wallets: {walletOptions.length}</div>
            </div>
          </div>
        </div>

        {address && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
            <ShieldCheck size={14} className="text-indigo-300" />
            <span>Role Profile:</span>
            {roleTags.length > 0 ? (
              roleTags.map((tag) => (
                <span key={tag} className="status-chip border-slate-700 bg-slate-800 text-slate-100">
                  {tag}
                </span>
              ))
            ) : (
              <span className="text-slate-400">No on-chain role found for this address</span>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
