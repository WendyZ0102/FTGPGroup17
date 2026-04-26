"use client";

import React, { useEffect, useState } from "react";
import { RefreshCcw, Save, Settings2, Wallet } from "lucide-react";
import { useWeb3V4 } from "../lib/Web3Context";
import {
  getStoredAdminApiKeyV4,
  setStoredAdminApiKeyV4
} from "../lib/runtimeConfig";

export default function ContractSettingsPanel() {
  const {
    walletOptions,
    selectedWalletId,
    setSelectedWalletId,
    refreshWalletOptions,
    coreContractAddress,
    escrowContractAddress,
    investmentContractAddress,
    setCoreContractAddress,
    setEscrowContractAddress,
    setInvestmentContractAddress,
    selectedWalletLabel
  } = useWeb3V4();
  const [adminApiKey, setAdminApiKey] = useState("");

  useEffect(() => {
    setAdminApiKey(getStoredAdminApiKeyV4());
  }, []);

  return (
    <div className="glass-panel p-6 sm:p-8 space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white mb-2">System Settings</h2>
        <p className="text-sm text-slate-400">Manage wallet source and contract addresses in one dedicated page to keep the header lightweight.</p>
      </div>

      <section className="space-y-3">
        <div className="flex items-center gap-2 text-slate-100">
          <Wallet size={16} className="text-indigo-300" />
          <h3 className="font-semibold">Wallet Source</h3>
        </div>
        <div className="grid gap-3 md:grid-cols-[1fr_auto]">
          <select className="glass-input !py-2.5" value={selectedWalletId || ""} onChange={(event) => setSelectedWalletId(event.target.value)}>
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
          <button type="button" onClick={() => void refreshWalletOptions()} className="glass-button-muted inline-flex items-center justify-center gap-2">
            <RefreshCcw size={16} />
            Rescan Wallets
          </button>
        </div>
        <p className="text-xs text-slate-400">Current wallet source: {selectedWalletLabel || "None"}</p>
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2 text-slate-100">
          <Save size={16} className="text-indigo-300" />
          <h3 className="font-semibold">Admin API Key</h3>
        </div>
        <div>
          <label className="mb-1.5 block text-xs text-slate-400">
            Stored locally for backend admin requests when `ADMIN_API_KEY` is enabled.
          </label>
          <input
            type="password"
            className="glass-input"
            placeholder="Paste admin API key here"
            value={adminApiKey}
            onChange={(event) => {
              const nextValue = event.target.value;
              setAdminApiKey(nextValue);
              setStoredAdminApiKeyV4(nextValue);
            }}
          />
        </div>
        <p className="text-xs text-slate-400">
          This value stays in your browser local storage and is only used to call `/v4/admin/*` endpoints.
        </p>
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2 text-slate-100">
          <Settings2 size={16} className="text-indigo-300" />
          <h3 className="font-semibold">Contract Addresses</h3>
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1.5 block text-xs text-slate-400">Core Registry Contract</label>
            <input
              type="text"
              className="glass-input"
              placeholder="0x..."
              value={coreContractAddress}
              onChange={(event) => setCoreContractAddress(event.target.value.trim())}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-slate-400">Escrow Module Contract</label>
            <input
              type="text"
              className="glass-input"
              placeholder="0x..."
              value={escrowContractAddress}
              onChange={(event) => setEscrowContractAddress(event.target.value.trim())}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-slate-400">Investment Module Contract</label>
            <input
              type="text"
              className="glass-input"
              placeholder="0x..."
              value={investmentContractAddress}
              onChange={(event) => setInvestmentContractAddress(event.target.value.trim())}
            />
          </div>
        </div>

        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-100">
          <span className="inline-flex items-center gap-1 font-semibold">
            <Save size={13} /> Auto saved
          </span>
          <span className="ml-2">Values persist in local storage and are picked up by all panels immediately.</span>
        </div>
      </section>
    </div>
  );
}
