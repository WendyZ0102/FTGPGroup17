"use client";

import React, { useState } from "react";
import ProductLookup from "../components/ProductLookup";
import RegistrationForm from "../components/RegistrationForm";
import ActionPanel from "../components/ActionPanel";
import { Package, Search, Settings } from "lucide-react";

export default function Home() {
  const [activeTab, setActiveTab] = useState<"lookup" | "register" | "actions">("lookup");

  return (
    <main className="max-w-6xl mx-auto px-6 py-12">
      <div className="flex flex-col items-center mb-12 text-center">
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-cyan-300 mb-4">
          Digital Product Passport
        </h1>
        <p className="text-slate-400 max-w-2xl text-lg">
          Transparent, immutable lifecycle tracking for products. Verify authenticity, track compliance, and audit history all on-chain.
        </p>
      </div>

      <div className="flex justify-center mb-8">
        <div className="glass-panel p-1.5 flex gap-2 w-full max-w-md">
          <button
            onClick={() => setActiveTab("lookup")}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${
              activeTab === "lookup" ? "bg-slate-800 text-white shadow" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Search size={16} /> Lookup
          </button>
          <button
            onClick={() => setActiveTab("register")}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${
              activeTab === "register" ? "bg-slate-800 text-white shadow" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Package size={16} /> Register
          </button>
          <button
            onClick={() => setActiveTab("actions")}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${
              activeTab === "actions" ? "bg-slate-800 text-white shadow" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Settings size={16} /> Manage
          </button>
        </div>
      </div>

      <div className="max-w-3xl mx-auto">
        {activeTab === "lookup" && <ProductLookup />}
        {activeTab === "register" && <RegistrationForm />}
        {activeTab === "actions" && <ActionPanel />}
      </div>
    </main>
  );
}
