"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Activity, FileText, FileUp, Loader2, ShieldCheck, UploadCloud, Zap } from "lucide-react";
import { useWeb3V4 } from "../lib/Web3Context";
import {
  addTraceRecordV4,
  getProductV4,
  updateProductMetadataV4,
  updateProductStatusV4,
  verifyProductV4,
  verifyProductWithEvidenceURIV4
} from "../lib/contractService";
import {
  EvidenceUploadResponseV4,
  prepareMetadataFromJsonV4,
  prepareTraceV4,
  uploadEvidenceFileV4,
  verifyEvidenceSignatureV4
} from "../lib/offchainService";
import { buildPermissionMatrixV4 } from "../lib/roleMatrix";
import { getOffchainBaseUrlV4, isOffchainEnabledV4 } from "../lib/runtimeConfig";

/*
 * V4 action panel.
 * Notes:
 * - It continues the V3 status update, verification, and trace features.
 * - It also adds evidence file upload, signature verification, and frontend permission matrix control.
 */

export type ActionPanelSectionV4 = "metadata" | "status" | "verify" | "trace";

interface ActionPanelPropsV4 {
  forcedAction?: ActionPanelSectionV4;
}

export default function ActionPanel({ forcedAction }: ActionPanelPropsV4) {
  const { provider, signer, address, contractAddress, isSepolia, currentRoleProfile } = useWeb3V4();
  const permissions = buildPermissionMatrixV4(currentRoleProfile);
  const [activeAction, setActiveAction] = useState<ActionPanelSectionV4>(forcedAction || "metadata");

  const [productId, setProductId] = useState("");
  const [metadataURI, setMetadataURI] = useState("");
  const [metadataHash, setMetadataHash] = useState("");
  const [metadataJson, setMetadataJson] = useState("");
  const [statusInput, setStatusInput] = useState("1");
  const [verifyPassed, setVerifyPassed] = useState(true);
  const [verifyNote, setVerifyNote] = useState("");
  const [verifyHash, setVerifyHash] = useState("");
  const [verifyEvidenceURI, setVerifyEvidenceURI] = useState("");
  const [traceURI, setTraceURI] = useState("");
  const [traceHash, setTraceHash] = useState("");
  const [tracePayloadJson, setTracePayloadJson] = useState("");
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [uploadedEvidence, setUploadedEvidence] = useState<EvidenceUploadResponseV4 | null>(null);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");

  const offchainBaseUrl = useMemo(() => getOffchainBaseUrlV4(), []);
  const offchainEnabled = useMemo(() => isOffchainEnabledV4(), []);

  useEffect(() => {
    if (forcedAction) {
      setActiveAction(forcedAction);
    }
  }, [forcedAction]);

  const executeTx = async (txFunc: () => Promise<unknown>) => {
    if (!signer || !contractAddress || !address) {
      setFeedback("Please connect your wallet first and enter the current Registry contract address at the top.");
      return;
    }

    if (!isSepolia) {
      setFeedback("Please switch to the Sepolia network first.");
      return;
    }

    try {
      setLoading(true);
      setFeedback("Submitting transaction, please confirm in your wallet...");
      await txFunc();
      setFeedback("Transaction has been confirmed on chain.");
    } catch (error: any) {
      setFeedback(error?.reason || error?.message || "Transaction failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateMetadata = () => {
    if (!permissions.canUpdateMetadata) {
      setFeedback("The current wallet cannot update metadata. Only an admin or manufacturer may initiate this action, and product ownership will still be validated by the contract.");
      return;
    }

    void executeTx(async () => {
      let resolvedMetadataURI = metadataURI.trim();
      let resolvedMetadataHash = metadataHash.trim();

      // If the user inputs metadata JSON directly, prefer the backend prepare flow to generate the real URI/hash.
      if (offchainEnabled && metadataJson.trim()) {
        const product = await getProductV4(provider!, contractAddress!, productId);
        const prepared = await prepareMetadataFromJsonV4(offchainBaseUrl, {
          productId,
          manufacturerAddress: product.manufacturer,
          metadataJson
        });
        resolvedMetadataURI = prepared.metadataURI;
        resolvedMetadataHash = prepared.metadataHash;
      }

      if (!resolvedMetadataURI || !resolvedMetadataHash) {
        throw new Error("Missing metadata URI/hash. Enter them manually or let the backend prepare metadata JSON first.");
      }

      await updateProductMetadataV4(signer!, contractAddress!, {
        productId,
        metadataURI: resolvedMetadataURI,
        metadataHash: resolvedMetadataHash
      });
    });
  };

  const handleUpdateStatus = () => {
    if (!permissions.canUpdateStatus) {
      setFeedback("The current wallet cannot update the status. Only admins, manufacturers, logistics, and retailers can perform this action.");
      return;
    }

    void executeTx(() =>
      updateProductStatusV4(signer!, contractAddress!, {
        productId,
        newStatus: Number(statusInput)
      })
    );
  };

  const handleVerify = () => {
    if (!permissions.canVerify) {
      setFeedback("The current wallet does not have `AUDITOR_ROLE`; the frontend has blocked the verification submission.");
      return;
    }

    void executeTx(async () => {
      if (verifyEvidenceURI.trim()) {
        await verifyProductWithEvidenceURIV4(signer!, contractAddress!, {
          productId,
          passed: verifyPassed,
          note: verifyNote,
          evidenceURI: verifyEvidenceURI,
          evidenceHash: verifyHash
        });
        return;
      }

      await verifyProductV4(signer!, contractAddress!, {
        productId,
        passed: verifyPassed,
        note: verifyNote,
        evidenceHash: verifyHash
      });
    });
  };

  const handleTrace = () => {
    if (!permissions.canAddTrace) {
      setFeedback("The current wallet cannot append trace records.");
      return;
    }

    void executeTx(async () => {
      let resolvedTraceURI = traceURI.trim();
      let resolvedTraceHash = traceHash.trim();

      if (offchainEnabled && tracePayloadJson.trim()) {
        const prepared = await prepareTraceV4(offchainBaseUrl, {
          productId,
          tracePayload: JSON.parse(tracePayloadJson)
        });
        resolvedTraceURI = prepared.recordURI;
        resolvedTraceHash = prepared.recordHash;
      }

      if (!resolvedTraceURI || !resolvedTraceHash) {
        throw new Error("Missing trace URI/hash. Enter them manually or let the backend prepare trace JSON first.");
      }

      await addTraceRecordV4(signer!, contractAddress!, {
        productId,
        recordURI: resolvedTraceURI,
        recordHash: resolvedTraceHash
      });
    });
  };

  const handleUploadEvidence = async () => {
    if (!offchainEnabled) {
      setFeedback("Backend integration is disabled, so evidence upload is unavailable.");
      return;
    }

    if (!evidenceFile) {
      setFeedback("Please select an evidence file first.");
      return;
    }

    if (!productId.trim()) {
      setFeedback("Please enter the Product ID before uploading the evidence file.");
      return;
    }

    try {
      setLoading(true);
      setFeedback("Uploading the evidence file and requesting a backend signature...");
      const uploaded = await uploadEvidenceFileV4(offchainBaseUrl, {
        productId,
        operatorAddress: address || undefined,
        file: evidenceFile
      });
      setUploadedEvidence(uploaded);
      setVerifyEvidenceURI(uploaded.evidenceURI);
      setVerifyHash(uploaded.evidenceHash);

      const verified = await verifyEvidenceSignatureV4(offchainBaseUrl, { recordId: uploaded.recordId });
      setFeedback(
        verified.valid
          ? `Evidence file uploaded successfully. The backend generated a signature and verification passed. recordId=${uploaded.recordId}`
          : "The evidence file was uploaded, but backend verification failed."
      );
    } catch (error: any) {
      setFeedback(error?.message || "Evidence upload failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass-panel p-6 sm:p-8">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-white mb-2">Product Lifecycle</h2>
        <p className="text-slate-400 text-sm">
          Manage metadata, status, verification, and trace records from one workflow.
        </p>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4 text-xs">
        <div className="p-3 rounded-xl border border-slate-800 bg-slate-900/40 text-slate-300">
          <div className="font-semibold text-slate-100 mb-1">Metadata Permission</div>
          <div>{permissions.canUpdateMetadata ? "Allowed" : "No access"}</div>
        </div>
        <div className="p-3 rounded-xl border border-slate-800 bg-slate-900/40 text-slate-300">
          <div className="font-semibold text-slate-100 mb-1">Status Permission</div>
          <div>{permissions.canUpdateStatus ? "Allowed" : "No access"}</div>
        </div>
        <div className="p-3 rounded-xl border border-slate-800 bg-slate-900/40 text-slate-300">
          <div className="font-semibold text-slate-100 mb-1">Verify Permission</div>
          <div>{permissions.canVerify ? "Allowed" : "No access"}</div>
        </div>
        <div className="p-3 rounded-xl border border-slate-800 bg-slate-900/40 text-slate-300">
          <div className="font-semibold text-slate-100 mb-1">Trace Permission</div>
          <div>{permissions.canAddTrace ? "Allowed" : "No access"}</div>
        </div>
      </div>

      <div className="mb-8">
        <label className="block text-sm font-medium text-slate-300 mb-1.5">Target Product ID</label>
        <input
          required
          type="text"
          className="glass-input"
          placeholder="Product ID"
          value={productId}
          onChange={(event) => setProductId(event.target.value)}
        />
      </div>

      {!forcedAction ? (
        <div className="flex bg-slate-900/50 p-1 rounded-xl mb-6">
          <button type="button" onClick={() => setActiveAction("metadata")} className={`flex-1 flex justify-center items-center gap-2 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${activeAction === "metadata" ? "bg-indigo-600 shadow text-white" : "text-slate-400 hover:text-white"}`}>
            <FileText size={16} /> Update Metadata
          </button>
          <button type="button" onClick={() => setActiveAction("status")} className={`flex-1 flex justify-center items-center gap-2 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${activeAction === "status" ? "bg-indigo-600 shadow text-white" : "text-slate-400 hover:text-white"}`}>
            <Activity size={16} /> Update Status
          </button>
          <button type="button" onClick={() => setActiveAction("verify")} className={`flex-1 flex justify-center items-center gap-2 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${activeAction === "verify" ? "bg-indigo-600 shadow text-white" : "text-slate-400 hover:text-white"}`}>
            <ShieldCheck size={16} /> Verify
          </button>
          <button type="button" onClick={() => setActiveAction("trace")} className={`flex-1 flex justify-center items-center gap-2 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${activeAction === "trace" ? "bg-indigo-600 shadow text-white" : "text-slate-400 hover:text-white"}`}>
            <Zap size={16} /> Add Trace
          </button>
        </div>
      ) : null}

      <div className="space-y-4">
        {activeAction === "metadata" && (
          <div className="space-y-4">
            <input
              type="url"
              placeholder="Metadata URI (Manual)"
              className="glass-input"
              value={metadataURI}
              onChange={(event) => setMetadataURI(event.target.value)}
            />
            <input
              type="text"
              placeholder="Metadata Hash (Manual)"
              className="glass-input"
              value={metadataHash}
              onChange={(event) => setMetadataHash(event.target.value)}
            />
            <textarea
              className="glass-input min-h-[110px]"
              placeholder='Metadata JSON (Backend Prepare), for example {"sku":"SKU-001","origin":"UK"}'
              value={metadataJson}
              onChange={(event) => setMetadataJson(event.target.value)}
            />
            <button type="button" onClick={handleUpdateMetadata} disabled={loading || !productId || !permissions.canUpdateMetadata} className="glass-button w-full flex items-center justify-center gap-2">
              {loading ? <Loader2 className="animate-spin" size={18} /> : "Update Metadata"}
            </button>
            <p className={`text-xs ${offchainEnabled ? "text-emerald-300" : "text-yellow-300"}`}>
              {offchainEnabled ? `Backend enabled: ${offchainBaseUrl}` : "Backend is not configured; use manual Metadata URI/Hash input."}
            </p>
          </div>
        )}

        {activeAction === "status" && (
          <div className="space-y-4">
            <label className="block text-sm mb-1.5 text-slate-300">New Phase/Status (0-7)</label>
            <select className="glass-input w-full" value={statusInput} onChange={(event) => setStatusInput(event.target.value)}>
              <option value="0">0: Unknown</option>
              <option value="1">1: Registered</option>
              <option value="2">2: InMarket</option>
              <option value="3">3: Sold</option>
              <option value="4">4: Repaired</option>
              <option value="5">5: Recalled</option>
              <option value="6">6: Recycled</option>
              <option value="7">7: Retired</option>
            </select>
            <button type="button" onClick={handleUpdateStatus} disabled={loading || !productId || !permissions.canUpdateStatus} className="glass-button w-full flex items-center justify-center gap-2">
              {loading ? <Loader2 className="animate-spin" size={18} /> : "Set Status"}
            </button>
          </div>
        )}

        {activeAction === "verify" && (
          <div className="space-y-4">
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
            <input type="text" placeholder="Audit Note" className="glass-input" value={verifyNote} onChange={(event) => setVerifyNote(event.target.value)} />
            <input type="url" placeholder="Evidence URI" className="glass-input" value={verifyEvidenceURI} onChange={(event) => setVerifyEvidenceURI(event.target.value)} />
            <input type="text" placeholder="Evidence Hash" className="glass-input" value={verifyHash} onChange={(event) => setVerifyHash(event.target.value)} />
            <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/40 space-y-3">
              <div className="flex items-center gap-2 text-sm text-slate-200">
                <FileUp size={16} className="text-indigo-300" />
                <span>Upload Evidence File via Backend</span>
              </div>
              <input type="file" className="glass-input !py-2.5" onChange={(event) => setEvidenceFile(event.target.files?.[0] || null)} />
              <button type="button" onClick={() => void handleUploadEvidence()} disabled={loading || !evidenceFile} className="glass-button-muted w-full flex items-center justify-center gap-2">
                {loading ? <Loader2 className="animate-spin" size={18} /> : <UploadCloud size={18} />}
                Upload & Sign Evidence
              </button>
              {uploadedEvidence ? (
                <div className="text-xs text-slate-300 space-y-1">
                  <p>recordId: {uploadedEvidence.recordId}</p>
                  <p className="break-all">uri: {uploadedEvidence.evidenceURI}</p>
                  <p className="break-all">hash: {uploadedEvidence.evidenceHash}</p>
                </div>
              ) : null}
            </div>
            <button type="button" onClick={handleVerify} disabled={loading || !productId || !verifyHash || !permissions.canVerify} className="glass-button w-full flex items-center justify-center gap-2">
              {loading ? <Loader2 className="animate-spin" size={18} /> : "Submit Verification"}
            </button>
          </div>
        )}

        {activeAction === "trace" && (
          <div className="space-y-4">
            <input type="url" placeholder="Trace Record URI (Manual)" className="glass-input" value={traceURI} onChange={(event) => setTraceURI(event.target.value)} />
            <input type="text" placeholder="Trace Hash (Manual)" className="glass-input" value={traceHash} onChange={(event) => setTraceHash(event.target.value)} />
            <textarea
              className="glass-input min-h-[110px]"
              placeholder='Trace JSON (Backend Prepare), for example {"type":"shipping","from":"A","to":"B"}'
              value={tracePayloadJson}
              onChange={(event) => setTracePayloadJson(event.target.value)}
            />
            <button type="button" onClick={handleTrace} disabled={loading || !productId || !permissions.canAddTrace} className="glass-button w-full flex items-center justify-center gap-2">
              {loading ? <Loader2 className="animate-spin" size={18} /> : "Append Trace Record"}
            </button>
            <p className={`text-xs ${offchainEnabled ? "text-emerald-300" : "text-yellow-300"}`}>
              {offchainEnabled ? `Backend enabled: ${offchainBaseUrl}` : "Backend is not configured; use manual Trace URI/Hash input."}
            </p>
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
