"use client";

import React, { useState } from "react";
import { HandCoins, Landmark, Package, Search, Settings, ShieldCheck } from "lucide-react";
import ActionPanel from "../components/ActionPanel";
import AdminRoleManager from "../components/AdminRoleManager";
import EscrowPanel from "../components/EscrowPanel";
import FinancePanel from "../components/FinancePanel";
import ProductLookup from "../components/ProductLookup";
import RegistrationForm from "../components/RegistrationForm";

/*
 * V4 home console.
 * Notes:
 * - An Admin tab was added so administrative capabilities have a first-class entry point.
 * - This cleanly separates the customer-facing business flow from the back-office system management flow.
 */
export default function Home() {
  const [activeTab, setActiveTab] = useState<"lookup" | "register" | "actions" | "escrow" | "finance" | "admin">("lookup");

  return (
    <main className="max-w-7xl mx-auto px-6 py-12">
      <div className="flex flex-col items-center mb-12 text-center">
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-cyan-300 mb-4">
          Digital Product Passport V4
        </h1>
        <p className="text-slate-400 max-w-3xl text-lg">
          This version connects the frontend, multi-wallet support, admin role management, and the real off-chain backend, so it is no longer just a contract demo page but a much more complete DPP V4 workspace.
        </p>
      </div>

      <div className="flex justify-center mb-8">
        <div className="glass-panel p-1.5 flex flex-wrap gap-2 w-full max-w-4xl">
          <button type="button" onClick={() => setActiveTab("lookup")} className={`flex-1 min-w-[120px] flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${activeTab === "lookup" ? "bg-slate-800 text-white shadow" : "text-slate-400 hover:text-slate-200"}`}>
            <Search size={16} /> Lookup
          </button>
          <button type="button" onClick={() => setActiveTab("register")} className={`flex-1 min-w-[120px] flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${activeTab === "register" ? "bg-slate-800 text-white shadow" : "text-slate-400 hover:text-slate-200"}`}>
            <Package size={16} /> Register
          </button>
          <button type="button" onClick={() => setActiveTab("actions")} className={`flex-1 min-w-[120px] flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${activeTab === "actions" ? "bg-slate-800 text-white shadow" : "text-slate-400 hover:text-slate-200"}`}>
            <Settings size={16} /> Manage
          </button>
          <button type="button" onClick={() => setActiveTab("escrow")} className={`flex-1 min-w-[120px] flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${activeTab === "escrow" ? "bg-slate-800 text-white shadow" : "text-slate-400 hover:text-slate-200"}`}>
            <HandCoins size={16} /> Escrow
          </button>
          <button type="button" onClick={() => setActiveTab("finance")} className={`flex-1 min-w-[120px] flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${activeTab === "finance" ? "bg-slate-800 text-white shadow" : "text-slate-400 hover:text-slate-200"}`}>
            <Landmark size={16} /> Finance
          </button>
          <button type="button" onClick={() => setActiveTab("admin")} className={`flex-1 min-w-[120px] flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${activeTab === "admin" ? "bg-slate-800 text-white shadow" : "text-slate-400 hover:text-slate-200"}`}>
            <ShieldCheck size={16} /> Admin
          </button>
        </div>
      </div>

      <div className="max-w-5xl mx-auto">
        {activeTab === "lookup" && <ProductLookup />}
        {activeTab === "register" && <RegistrationForm />}
        {activeTab === "actions" && <ActionPanel />}
        {activeTab === "escrow" && <EscrowPanel />}
        {activeTab === "finance" && <FinancePanel />}
        {activeTab === "admin" && <AdminRoleManager />}
      </div>
    </main>
  );
}
