"use client";

import React from "react";
import { useWeb3 } from "../lib/Web3Context";
import { Wallet, LogOut, Settings2 } from "lucide-react";

export default function Navbar() {
  const { address, connectWallet, disconnectWallet, contractAddress, setContractAddress } = useWeb3();

  return (
    <nav className="sticky top-0 z-50 glass-panel !rounded-none !border-x-0 !border-t-0 mb-8 px-6 py-4 flex flex-col sm:flex-row justify-between items-center gap-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20">
          <Wallet className="text-white" size={20} />
        </div>
        <span className="font-bold text-xl tracking-tight">DigitalPassportRegistry</span>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 items-center w-full sm:w-auto mt-2 sm:mt-0">
        <div className="relative w-full sm:w-80 group">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Settings2 size={16} className="text-slate-400 group-focus-within:text-indigo-400 transition-colors" />
          </div>
          <input
            type="text"
            className="w-full pl-10 pr-4 py-2 bg-slate-900/50 border border-slate-700/50 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl text-sm transition-all"
            placeholder="Contract Address (0x...)"
            value={contractAddress}
            onChange={(e) => setContractAddress(e.target.value)}
          />
        </div>

        {address ? (
          <button
            onClick={disconnectWallet}
            className="glass-button flex items-center gap-2 !bg-slate-800 hover:!bg-slate-700 !border-slate-700 w-full sm:w-auto justify-center"
          >
            <span className="font-mono text-sm max-w-[120px] truncate">
              {address}
            </span>
            <LogOut size={16} />
          </button>
        ) : (
          <button onClick={connectWallet} className="glass-button flex items-center gap-2 w-full sm:w-auto justify-center">
            <Wallet size={16} /> Connect Wallet
          </button>
        )}
      </div>
    </nav>
  );
}
