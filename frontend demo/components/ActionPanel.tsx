"use client";

import React, { useState } from "react";
import { useWeb3 } from "../lib/Web3Context";
import { id, isHexString } from "ethers";
import { Loader2, Zap, ShieldCheck, Activity } from "lucide-react";

export default function ActionPanel() {
  const { contract, signer } = useWeb3();
  const [activeAction, setActiveAction] = useState<"status" | "verify" | "trace">("status");
  
  const [productId, setProductId] = useState("");
  const [statusInput, setStatusInput] = useState("1");
  const [verifyPassed, setVerifyPassed] = useState(true);
  const [verifyNote, setVerifyNote] = useState("");
  const [verifyHash, setVerifyHash] = useState("");
  const [traceURI, setTraceURI] = useState("");
  const [traceHash, setTraceHash] = useState("");

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");

  const executeTx = async (txFunc: () => Promise<any>) => {
    if (!contract || !signer) {
      setFeedback("Error: Wallet not connected or contract not set.");
      return;
    }
    try {
      setLoading(true);
      setFeedback("Confirming transaction...");
      const tx = await txFunc();
      setFeedback("Transaction pending...");
      await tx.wait();
      setFeedback("Transaction completely successfully!");
      
      setVerifyNote(""); setVerifyHash(""); setTraceURI(""); setTraceHash("");
    } catch (err: any) {
      setFeedback(err?.reason || err?.message || "Transaction failed.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = () => {
    executeTx(() => {
      let b32Id = isHexString(productId, 32) ? productId : id(productId);
      return contract!.updateProductStatus(b32Id, parseInt(statusInput));
    });
  };

  const handleVerify = () => {
    executeTx(() => {
      let b32Id = isHexString(productId, 32) ? productId : id(productId);
      let evHash = isHexString(verifyHash, 32) ? verifyHash : id(verifyHash);
      return contract!.verifyProduct(b32Id, verifyPassed, verifyNote, evHash);
    });
  };

  const handleTrace = () => {
    executeTx(() => {
      let b32Id = isHexString(productId, 32) ? productId : id(productId);
      let tHash = isHexString(traceHash, 32) ? traceHash : id(traceHash);
      return contract!.addTraceRecord(b32Id, traceURI, tHash);
    });
  };

  return (
    <div className="glass-panel p-6 sm:p-8">
       <div className="mb-6">
        <h2 className="text-2xl font-bold text-white mb-2">Manage Product Lifecycle</h2>
        <p className="text-slate-400 text-sm">Perform administrative or auditing actions on existing products.</p>
      </div>

      <div className="mb-8">
        <label className="block text-sm font-medium text-slate-300 mb-1.5">Target Product ID</label>
        <input
          required
          type="text"
          className="glass-input"
          placeholder="Product ID"
          value={productId}
          onChange={(e) => setProductId(e.target.value)}
        />
      </div>

      <div className="flex bg-slate-900/50 p-1 rounded-xl mb-6">
        <button
           onClick={() => setActiveAction("status")}
           className={`flex-1 flex justify-center items-center gap-2 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${activeAction === "status" ? "bg-indigo-600 shadow text-white" : "text-slate-400 hover:text-white"}`}
        >
          <Activity size={16}/> Update Status
        </button>
        <button
           onClick={() => setActiveAction("verify")}
           className={`flex-1 flex justify-center items-center gap-2 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${activeAction === "verify" ? "bg-indigo-600 shadow text-white" : "text-slate-400 hover:text-white"}`}
        >
          <ShieldCheck size={16}/> Verify
        </button>
        <button
           onClick={() => setActiveAction("trace")}
           className={`flex-1 flex justify-center items-center gap-2 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${activeAction === "trace" ? "bg-indigo-600 shadow text-white" : "text-slate-400 hover:text-white"}`}
        >
          <Zap size={16}/> Add Trace
        </button>
      </div>

      <div className="space-y-4">
         {activeAction === "status" && (
           <div className="animate-in fade-in slide-in-from-right-4 duration-300">
             <label className="block text-sm mb-1.5 text-slate-300">New Phase/Status (0-7)</label>
             <select 
                className="glass-input w-full mb-4"
                value={statusInput}
                onChange={(e) => setStatusInput(e.target.value)}
             >
               <option value="0">0: Unknown</option>
               <option value="1">1: Registered</option>
               <option value="2">2: InMarket</option>
               <option value="3">3: Sold</option>
               <option value="4">4: Repaired</option>
               <option value="5">5: Recalled</option>
               <option value="6">6: Recycled</option>
               <option value="7">7: Retired</option>
             </select>
             <button onClick={handleUpdateStatus} disabled={loading || !productId} className="glass-button w-full flex items-center justify-center gap-2">
                 {loading ? <Loader2 className="animate-spin" size={18}/> : "Set Status"}
             </button>
           </div>
         )}

         {activeAction === "verify" && (
           <div className="animate-in fade-in slide-in-from-right-4 duration-300 space-y-4">
             <div className="flex items-center gap-4 py-2">
                <label className="text-sm text-slate-300 flex items-center gap-2 cursor-pointer">
                  <input type="radio" checked={verifyPassed} onChange={() => setVerifyPassed(true)} className="accent-indigo-500" />
                  Pass Audit
                </label>
                <label className="text-sm text-slate-300 flex items-center gap-2 cursor-pointer">
                  <input type="radio" checked={!verifyPassed} onChange={() => setVerifyPassed(false)} className="accent-pink-500" />
                  Fail Audit
                </label>
             </div>
             <input type="text" placeholder="Audit Note" className="glass-input" value={verifyNote} onChange={e=>setVerifyNote(e.target.value)} />
             <input type="text" placeholder="Evidence Hash" className="glass-input" value={verifyHash} onChange={e=>setVerifyHash(e.target.value)} />
             <button onClick={handleVerify} disabled={loading || !productId} className="glass-button w-full flex items-center justify-center gap-2">
                 {loading ? <Loader2 className="animate-spin" size={18}/> : "Submit Verification"}
             </button>
           </div>
         )}

         {activeAction === "trace" && (
           <div className="animate-in fade-in slide-in-from-right-4 duration-300 space-y-4">
             <input type="url" placeholder="Trace Record URI" className="glass-input" value={traceURI} onChange={e=>setTraceURI(e.target.value)} />
             <input type="text" placeholder="Trace Hash" className="glass-input" value={traceHash} onChange={e=>setTraceHash(e.target.value)} />
             <button onClick={handleTrace} disabled={loading || !productId} className="glass-button w-full flex items-center justify-center gap-2">
                 {loading ? <Loader2 className="animate-spin" size={18}/> : "Append Trace Record"}
             </button>
           </div>
         )}
      </div>

      {feedback && (
        <div className="mt-6 text-center text-sm font-medium p-3 bg-slate-800/50 border border-slate-700/50 rounded-xl text-slate-300">
           {feedback}
        </div>
      )}
    </div>
  );
}
