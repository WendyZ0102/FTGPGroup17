"use client";

import React, { useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Plus } from "lucide-react";
import { useWeb3V4 } from "../lib/Web3Context";
import { registerProductV4 } from "../lib/contractService";
import { prepareMetadataFromJsonV4 } from "../lib/offchainService";
import { buildPermissionMatrixV4 } from "../lib/roleMatrix";
import { getOffchainBaseUrlV4, isOffchainEnabledV4 } from "../lib/runtimeConfig";

/*
 * V4 product registration panel.
 * Notes:
 * - Permission matrix hints were added so users do not discover missing permissions only after clicking a button.
 * - Off-chain metadata preprocessing is now wired to the V4 backend's real object storage interface.
 */

export default function RegistrationForm() {
  const { signer, address, contractAddress, isSepolia, currentRoleProfile } = useWeb3V4();
  const permissions = buildPermissionMatrixV4(currentRoleProfile);

  const [formData, setFormData] = useState({
    productId: "",
    metadataURI: "",
    metadataHash: "",
    metadataJson: ""
  });
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const offchainBaseUrl = useMemo(() => getOffchainBaseUrlV4(), []);
  const offchainEnabled = useMemo(() => isOffchainEnabledV4(), []);
  const metadataUriPlaceholder = useMemo(() => {
    const normalizedBaseUrl = offchainBaseUrl.replace(/\/$/, "");
    return normalizedBaseUrl
      ? `${normalizedBaseUrl}/v4/storage/metadata/...`
      : "https://ftgp2526-group17.onrender.com/v4/storage/metadata/...";
  }, [offchainBaseUrl]);
  const getErrorMessageV4 = (error: unknown, fallback: string) => {
    if (typeof error === "object" && error && "reason" in error && typeof error.reason === "string" && error.reason) {
      return error.reason;
    }
    if (error instanceof Error && error.message) return error.message;
    return fallback;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setStatus("loading");
    setMessage("");

    if (!permissions.canRegister) {
      setStatus("error");
      setMessage("The current wallet does not have `MANUFACTURER_ROLE`; the frontend has blocked submission. Please grant the manufacturer role on the Admin page first.");
      return;
    }

    if (!signer || !address || !contractAddress) {
      setStatus("error");
      setMessage("Please connect your wallet first and enter the current Registry contract address at the top.");
      return;
    }

    if (!isSepolia) {
      setStatus("error");
      setMessage("Please switch to the Sepolia network before submitting the transaction.");
      return;
    }

    try {
      let resolvedMetadataURI = formData.metadataURI.trim();
      let resolvedMetadataHash = formData.metadataHash.trim();

      if (offchainEnabled && formData.metadataJson.trim()) {
        const prepared = await prepareMetadataFromJsonV4(offchainBaseUrl, {
          productId: formData.productId,
          manufacturerAddress: address,
          metadataJson: formData.metadataJson
        });
        resolvedMetadataURI = prepared.metadataURI;
        resolvedMetadataHash = prepared.metadataHash;
      }

      if (!resolvedMetadataURI || !resolvedMetadataHash) {
        setStatus("error");
        setMessage("Missing `metadataURI` or `metadataHash`. You can fill them in manually or let the backend prepare the JSON and return a real URL.");
        return;
      }

      await registerProductV4(signer, contractAddress, {
        productId: formData.productId,
        metadataURI: resolvedMetadataURI,
        metadataHash: resolvedMetadataHash
      });

      setStatus("success");
      setMessage(`Product registered successfully, metadataURI=${resolvedMetadataURI}`);
      setFormData({ productId: "", metadataURI: "", metadataHash: "", metadataJson: "" });
    } catch (error: unknown) {
      setStatus("error");
      setMessage(getErrorMessageV4(error, "Transaction failed."));
    }
  };

  return (
    <div className="glass-panel p-6 sm:p-8">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-white mb-2">Register New Product</h2>
        <p className="text-slate-400 text-sm">
          Register a product and optionally prepare metadata through the backend.
        </p>
      </div>

      {!permissions.canRegister && (
        <div className="mb-5 p-3 rounded-xl border border-yellow-600/30 bg-yellow-900/20 text-yellow-200 text-xs">
          The current wallet does not have the manufacturer role and cannot register products. Please grant `MANUFACTURER_ROLE` to this address on the Admin page.
        </div>
      )}

      {offchainEnabled ? (
        <div className="mb-5 p-3 rounded-xl border border-emerald-600/30 bg-emerald-900/20 text-emerald-200 text-xs">
          Backend enabled: {offchainBaseUrl}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Product Identifier</label>
          <input
            required
            type="text"
            className="glass-input"
            placeholder="SKU or hex string"
            value={formData.productId}
            onChange={(event) => setFormData({ ...formData, productId: event.target.value })}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Metadata URI (Manual)</label>
          <input
            type="url"
            className="glass-input"
            placeholder={metadataUriPlaceholder}
            value={formData.metadataURI}
            onChange={(event) => setFormData({ ...formData, metadataURI: event.target.value })}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Metadata Hash (Manual)</label>
          <input
            type="text"
            className="glass-input"
            placeholder="0x..."
            value={formData.metadataHash}
            onChange={(event) => setFormData({ ...formData, metadataHash: event.target.value })}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Metadata JSON (Backend Prepare)</label>
          <textarea
            className="glass-input min-h-[140px]"
            placeholder='{"sku":"SKU-001","batch":"B2026","origin":"UK"}'
            value={formData.metadataJson}
            onChange={(event) => setFormData({ ...formData, metadataJson: event.target.value })}
          />
        </div>

        <button type="submit" disabled={status === "loading" || !permissions.canRegister} className="glass-button w-full flex items-center justify-center gap-2 py-3 mt-4">
          {status === "loading" ? <Loader2 className="animate-spin" size={20} /> : <Plus size={20} />}
          {status === "loading" ? "Processing Registration..." : "Register Product"}
        </button>
      </form>

      {status === "error" && (
        <div className="mt-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-3">
          <AlertCircle className="text-red-400 shrink-0 mt-0.5" size={18} />
          <p className="text-red-200 text-sm">{message}</p>
        </div>
      )}

      {status === "success" && (
        <div className="mt-6 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-start gap-3">
          <CheckCircle2 className="text-emerald-400 shrink-0 mt-0.5" size={18} />
          <p className="text-emerald-200 text-sm">{message}</p>
        </div>
      )}
    </div>
  );
}
