"use client";

import React, { useState } from "react";
import { useWeb3 } from "../lib/Web3Context";
import { Search, Loader2, CheckCircle2, XCircle, FileText, User } from "lucide-react";
import { id, isHexString } from "ethers";

export default function ProductLookup() {
  const { contract } = useWeb3();
  const [searchInput, setSearchInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [productData, setProductData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const STATUS_MAP = ["Unknown", "Registered", "InMarket", "Sold", "Repaired", "Recalled", "Recycled", "Retired"];

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setProductData(null);
    if (!searchInput) return;

    if (!contract) {
      setError("Please ensure a valid contract address is set in the navigation bar.");
      return;
    }

    try {
      setIsLoading(true);
      
      let bytes32Id = searchInput;
      if (!isHexString(searchInput, 32)) {
        bytes32Id = id(searchInput);
      }

      const product = await contract.getProduct(bytes32Id);
      if (!product.exists) {
        setError("Product not found in registry.");
      } else {
        setProductData(product);
      }
    } catch (err: any) {
      setError(err?.message || "Failed to fetch product data.");
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (ts: bigint) => {
    if (!ts || ts === 0n) return "Never";
    return new Date(Number(ts) * 1000).toLocaleString();
  };

  return (
    <div className="glass-panel p-6 sm:p-8 space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-2 text-white">Lookup Product</h2>
        <p className="text-slate-400 text-sm">Enter a Product ID (Plain text or 0x... hex format) to retrieve its immutable history.</p>
      </div>

      <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-3.5 text-slate-500" size={20} />
          <input
            type="text"
            placeholder="Product ID or Hex Hash"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="glass-input !pl-12"
            required
            autoFocus
          />
        </div>
        <button type="submit" disabled={isLoading} className="glass-button flex items-center justify-center gap-2 min-w-[140px]">
          {isLoading ? <Loader2 className="animate-spin" size={20} /> : "Lookup"}
        </button>
      </form>

      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-3">
          <XCircle className="text-red-400 mt-0.5" size={18} />
          <p className="text-red-200 text-sm">{error}</p>
        </div>
      )}

      {productData && (
        <div className="space-y-6 animate-in slide-in-from-bottom-4 fade-in duration-500">
          <div className="flex items-center gap-4 p-4 bg-slate-800/50 rounded-xl border border-slate-700/50">
             <div className={`w-3 h-3 rounded-full ${productData.verified ? 'bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.8)]' : 'bg-yellow-400 shadow-[0_0_12px_rgba(250,204,21,0.8)]'}`} />
             <div>
                <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Status</p>
                <p className="text-lg font-bold text-white">{STATUS_MAP[Number(productData.status)] || "Unknown"}</p>
             </div>
             <div className="ml-auto text-right">
                <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Verified</p>
                <p className="text-sm font-medium text-slate-200 flex items-center gap-1 justify-end">
                  {productData.verified ? <CheckCircle2 size={14} className="text-emerald-400"/> : <XCircle size={14} className="text-yellow-400"/>}
                  {productData.verified ? "Yes" : "No"}
                </p>
             </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="p-4 bg-slate-900/50 rounded-xl border border-slate-800">
               <div className="flex items-center gap-2 mb-2 text-indigo-400">
                  <User size={16} />
                  <h3 className="font-semibold text-sm">Manufacturer</h3>
               </div>
               <p className="font-mono text-xs text-slate-300 break-all">{productData.manufacturer}</p>
            </div>
            
            <div className="p-4 bg-slate-900/50 rounded-xl border border-slate-800">
               <div className="flex items-center gap-2 mb-2 text-indigo-400">
                  <FileText size={16} />
                  <h3 className="font-semibold text-sm">Metadata URI</h3>
               </div>
               <a href={productData.metadataURI} target="_blank" rel="noreferrer" className="text-xs text-blue-400 hover:text-blue-300 break-all underline decoration-slate-700 underline-offset-4">
                 {productData.metadataURI}
               </a>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
             <div className="p-3 bg-slate-900/30 rounded-lg border border-slate-800/50">
                <p className="text-xs text-slate-500 mb-1">Created At</p>
                <p className="text-xs text-slate-200">{formatDate(productData.createdAt)}</p>
             </div>
             <div className="p-3 bg-slate-900/30 rounded-lg border border-slate-800/50">
                <p className="text-xs text-slate-500 mb-1">Updated At</p>
                <p className="text-xs text-slate-200">{formatDate(productData.updatedAt)}</p>
             </div>
             <div className="p-3 bg-slate-900/30 rounded-lg border border-slate-800/50">
                <p className="text-xs text-slate-500 mb-1">Trace Count</p>
                <p className="text-sm font-bold text-slate-200">{Number(productData.traceCount)}</p>
             </div>
          </div>

          {productData.verified && (
            <div className="p-4 bg-emerald-950/20 rounded-xl border border-emerald-500/20">
               <h3 className="font-semibold text-sm text-emerald-400 mb-2 border-b border-emerald-900/50 pb-2">Audit Information</h3>
               <p className="text-xs text-slate-400 mb-1">Auditor: <span className="font-mono text-slate-300">{productData.auditor}</span></p>
               <p className="text-xs text-slate-400 mb-1">Note: <span className="text-slate-300">{productData.verificationNote}</span></p>
               <p className="text-xs text-slate-400">Verified: <span className="text-slate-300">{formatDate(productData.verifiedAt)}</span></p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
