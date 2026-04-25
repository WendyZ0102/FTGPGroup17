"use client";

import React from "react";
import { LogOut, Network, RefreshCcw, Settings2, ShieldCheck, Wallet } from "lucide-react";
import { useWeb3V4 } from "../lib/Web3Context";
import { shortAddressV4 } from "../lib/walletService";

/*
 * V4 top navigation.
 * Notes:
 * - Provides multi-wallet selection, wallet connection, network switching, and contract address input.
 * - It also shows the current account's on-chain role profile in the header so users can quickly see what they are allowed to do.
 */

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
    contractAddress,
    coreContractAddress,
    escrowContractAddress,
    investmentContractAddress,
    setCoreContractAddress,
    setEscrowContractAddress,
    setInvestmentContractAddress,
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
    <nav className="sticky top-0 z-50 glass-panel !rounded-none !border-x-0 !border-t-0 mb-8 px-6 py-4 flex flex-col gap-4">
      <div className="flex flex-col xl:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-3 self-start xl:self-center">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Wallet className="text-white" size={20} />
          </div>
          <div>
            <span className="font-bold text-xl tracking-tight block">DigitalPassportRegistry V4</span>
            <span className="text-xs text-slate-400">Frontend, wallet, multi-role management, and V4 backend integration build</span>
          </div>
        </div>

        <div className="grid w-full xl:w-auto xl:grid-cols-[220px_260px_260px_260px_auto_auto_auto] gap-3 items-center">
          <div className="flex gap-2 items-center">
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

          <div className="relative w-full group">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Settings2 size={16} className="text-slate-400 group-focus-within:text-indigo-400 transition-colors" />
            </div>
            <input
              type="text"
              className="w-full pl-10 pr-4 py-2.5 bg-slate-900/50 border border-slate-700/50 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl text-sm transition-all"
              placeholder="Core Contract Address (0x...)"
              value={coreContractAddress}
              onChange={(event) => setCoreContractAddress(event.target.value.trim())}
            />
          </div>

          <div className="relative w-full group">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Settings2 size={16} className="text-slate-400 group-focus-within:text-indigo-400 transition-colors" />
            </div>
            <input
              type="text"
              className="w-full pl-10 pr-4 py-2.5 bg-slate-900/50 border border-slate-700/50 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl text-sm transition-all"
              placeholder="Escrow Contract Address (0x...)"
              value={escrowContractAddress}
              onChange={(event) => setEscrowContractAddress(event.target.value.trim())}
            />
          </div>

          <div className="relative w-full group">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Settings2 size={16} className="text-slate-400 group-focus-within:text-indigo-400 transition-colors" />
            </div>
            <input
              type="text"
              className="w-full pl-10 pr-4 py-2.5 bg-slate-900/50 border border-slate-700/50 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl text-sm transition-all"
              placeholder="Investment Contract Address (0x...)"
              value={investmentContractAddress}
              onChange={(event) => setInvestmentContractAddress(event.target.value.trim())}
            />
          </div>

          <button
            type="button"
            onClick={() => void ensureSepolia()}
            className={`glass-button flex items-center gap-2 justify-center ${isSepolia ? "!bg-emerald-700/70 !border-emerald-600" : ""}`}
            title={chainIdHex ? `Current chain: ${chainIdHex}` : "No network detected"}
          >
            <Network size={16} />
            {isSepolia ? "Sepolia Ready" : "Switch Sepolia"}
          </button>

          {address ? (
            <button
              type="button"
              onClick={disconnectWallet}
              className="glass-button-muted flex items-center gap-2 justify-center"
            >
              <span className="font-mono text-sm">{shortAddressV4(address)}</span>
              <LogOut size={16} />
            </button>
          ) : (
            <button type="button" onClick={() => void connectWallet()} className="glass-button flex items-center gap-2 justify-center">
              <Wallet size={16} />
              Connect Wallet
            </button>
          )}

          <div className="text-xs text-slate-400 xl:text-right">
            <div>Selected Wallet: {selectedWalletLabel || "None"}</div>
            <div>Wallet Count: {walletOptions.length}</div>
          </div>
        </div>
      </div>

      {address && contractAddress && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 px-1">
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
    </nav>
  );
}
