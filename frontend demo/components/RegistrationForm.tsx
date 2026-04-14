"use client";

import React, { useState } from "react";
import { useWeb3 } from "../lib/Web3Context";
import { Loader2, Plus, AlertCircle, CheckCircle2 } from "lucide-react";
import { id, isHexString } from "ethers";

export default function RegistrationForm() {
  const { contract, signer, address } = useWeb3();
  const [formData, setFormData] = useState({
    productId: "",
    metadataURI: "",
    metadataHash: ""
  });
  
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("loading");
    setMessage("");

    if (!contract || !signer || !address) {
      setStatus("error");
      setMessage("Please connect your wallet and set the contract address.");
      return;
    }

    try {
      let bytes32Id = formData.productId;
      if (!isHexString(bytes32Id, 32)) bytes32Id = id(bytes32Id);

      let mHash = formData.metadataHash;
      if (!isHexString(mHash, 32)) mHash = id(mHash);
      
      const tx = await contract.registerProduct(bytes32Id, formData.metadataURI, mHash);
      setMessage("Transaction submitted. Waiting for confirmation...");
      
      await tx.wait();
      
      setStatus("success");
      setMessage("Product successfully registered!");
      setFormData({ productId: "", metadataURI: "", metadataHash: "" });
    } catch (err: any) {
      setStatus("error");
      setMessage(err?.reason || err?.message || "Transaction failed.");
      console.error(err);
    }
  };

  return (
    <div className="glass-panel p-6 sm:p-8">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-white mb-2">Register New Product</h2>
        <p className="text-slate-400 text-sm">Requires MANUFACTURER_ROLE. Securely initialize a product's lifecycle on the blockchain.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Product Identifier</label>
          <input
            required
            type="text"
            className="glass-input"
            placeholder="SKU or hex string"
            value={formData.productId}
            onChange={(e) => setFormData({ ...formData, productId: e.target.value })}
          />
        </div>

        <div>
           <label className="block text-sm font-medium text-slate-300 mb-1.5">Metadata URI</label>
           <input
             required
             type="url"
             className="glass-input"
             placeholder="https://"
             value={formData.metadataURI}
             onChange={(e) => setFormData({ ...formData, metadataURI: e.target.value })}
           />
        </div>

        <div>
           <label className="block text-sm font-medium text-slate-300 mb-1.5">Metadata Hash (Optional Text to Hash / Hex)</label>
           <input
             required
             type="text"
             className="glass-input"
             placeholder="String or hex hash"
             value={formData.metadataHash}
             onChange={(e) => setFormData({ ...formData, metadataHash: e.target.value })}
           />
        </div>

        <button 
          type="submit" 
          disabled={status === "loading"} 
          className="glass-button w-full flex items-center justify-center gap-2 py-3 mt-4"
        >
          {status === "loading" ? <Loader2 className="animate-spin" size={20} /> : <Plus size={20} />}
          {status === "loading" ? "Processing Registration..." : "Register Product"}
        </button>
      </form>

      {status === "error" && (
        <div className="mt-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-3 animate-in fade-in zoom-in duration-300">
          <AlertCircle className="text-red-400 shrink-0 mt-0.5" size={18} />
          <p className="text-red-200 text-sm">{message}</p>
        </div>
      )}

      {status === "success" && (
        <div className="mt-6 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-start gap-3 animate-in fade-in zoom-in duration-300">
          <CheckCircle2 className="text-emerald-400 shrink-0 mt-0.5" size={18} />
          <p className="text-emerald-200 text-sm">{message}</p>
        </div>
      )}
    </div>
  );
}
