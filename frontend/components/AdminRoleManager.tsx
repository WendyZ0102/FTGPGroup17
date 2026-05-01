"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Database, Loader2, RefreshCcw, ServerCog, Shield, ToggleLeft, ToggleRight } from "lucide-react";
import { useWeb3V4 } from "../lib/Web3Context";
import {
  RoleKindV4,
  RoleProfileV4,
  getContractPausedStateV4,
  getRoleProfileV4,
  grantRoleV4,
  pauseContractV4,
  revokeRoleV4,
  unpauseContractV4
} from "../lib/contractService";
import {
  getAdminSummaryV4,
  getHealthV4,
  getProductTimelineV4,
  TimelineItemV4
} from "../lib/offchainService";
import type { AdminSummaryResponseV4, IndexerStatusV4 } from "../lib/offchainService";
import { buildPermissionMatrixV4, EMPTY_ROLE_PROFILE_V4 } from "../lib/roleMatrix";
import { getOffchainBaseUrlV4, isOffchainEnabledV4 } from "../lib/runtimeConfig";

/*
 * V4 admin page.
 * Notes:
 * - This is the implementation version of the "admin role management page" described in section 7 of READMEV3.
 * - Admins can view system status, inspect the target address role profile, execute grant/revoke, and pause/resume the contract here.
 */

const ROLE_LABEL_MAP_V4: Record<RoleKindV4, string> = {
  manufacturer: "Manufacturer",
  auditor: "Auditor",
  logistics: "Logistics",
  retailer: "Retailer"
};

export default function AdminRoleManager() {
  const {
    signer,
    provider,
    address,
    contractAddress,
    isSepolia,
    currentRoleProfile,
    refreshCurrentRoleProfile
  } = useWeb3V4();
  const permissions = buildPermissionMatrixV4(currentRoleProfile);
  const offchainBaseUrl = useMemo(() => getOffchainBaseUrlV4(), []);
  const offchainEnabled = useMemo(() => isOffchainEnabledV4(), []);
  const currentRoleTags = useMemo(() => {
    const tags: string[] = [];
    if (currentRoleProfile.isAdmin) tags.push("Admin");
    if (currentRoleProfile.isManufacturer) tags.push("Manufacturer");
    if (currentRoleProfile.isAuditor) tags.push("Auditor");
    if (currentRoleProfile.isLogistics) tags.push("Logistics");
    if (currentRoleProfile.isRetailer) tags.push("Retailer");
    return tags;
  }, [currentRoleProfile]);
  const backendModeLabel = useMemo(() => {
    try {
      const hostname = new URL(offchainBaseUrl).hostname.toLowerCase();
      return ["localhost", "127.0.0.1"].includes(hostname) ? "Local backend" : "Cloud/Public backend";
    } catch {
      return "Custom backend";
    }
  }, [offchainBaseUrl]);

  const [targetAddress, setTargetAddress] = useState("");
  const [targetProfile, setTargetProfile] = useState<RoleProfileV4>(EMPTY_ROLE_PROFILE_V4);
  const [contractPaused, setContractPaused] = useState<boolean | null>(null);
  const [backendHealth, setBackendHealth] = useState<string>("Not loaded");
  const [summary, setSummary] = useState<AdminSummaryResponseV4 | null>(null);
  const [indexerStatus, setIndexerStatus] = useState<IndexerStatusV4 | null>(null);
  const [systemTimeline, setSystemTimeline] = useState<TimelineItemV4[]>([]);
  const [feedback, setFeedback] = useState("");
  const [loading, setLoading] = useState(false);

  const getErrorMessageV4 = (error: unknown, fallback: string) => {
    if (error instanceof Error && error.message) return error.message;
    return fallback;
  };

  const loadSystemStatus = useCallback(async () => {
    if (!offchainEnabled) {
      setBackendHealth("Backend not enabled");
      setSystemTimeline([]);
      return;
    }

    try {
      const health = await getHealthV4(offchainBaseUrl);
      setBackendHealth(health.ok ? "Healthy" : "Unhealthy");
      setSystemTimeline(await getProductTimelineV4(offchainBaseUrl, "__system__").catch(() => []));
      try {
        const summaryValue = await getAdminSummaryV4(offchainBaseUrl);
        setSummary(summaryValue);
        setIndexerStatus(summaryValue.indexer);
      } catch {
        setSummary(null);
        setIndexerStatus(null);
        setBackendHealth(`${health.ok ? "Healthy" : "Unhealthy"} (admin data unavailable)`);
      }
    } catch (error: unknown) {
      setBackendHealth(`Unavailable: ${getErrorMessageV4(error, "unknown")}`);
    }
  }, [offchainBaseUrl, offchainEnabled]);

  useEffect(() => {
    void loadSystemStatus();
  }, [loadSystemStatus]);

  useEffect(() => {
    let active = true;

    async function loadPausedStateV4() {
      if (!provider || !contractAddress) {
        if (active) setContractPaused(null);
        return;
      }

      try {
        const paused = await getContractPausedStateV4(provider, contractAddress);
        if (active) setContractPaused(paused);
      } catch {
        if (active) setContractPaused(null);
      }
    }

    void loadPausedStateV4();
    return () => {
      active = false;
    };
  }, [provider, contractAddress]);

  const handleLoadTargetProfile = async () => {
    if (!provider || !contractAddress || !targetAddress.trim()) {
      setFeedback("Please connect your wallet, enter the contract address, and provide the target address.");
      return;
    }

    try {
      setLoading(true);
      const profile = await getRoleProfileV4(provider, contractAddress, targetAddress.trim());
      setTargetProfile(profile);
      setFeedback("The target address role profile was loaded successfully.");
    } catch (error: unknown) {
      setFeedback(getErrorMessageV4(error, "Failed to load the target address role profile."));
    } finally {
      setLoading(false);
    }
  };

  const executeAdminTx = async (action: () => Promise<unknown>, successMessage: string) => {
    if (!permissions.canManageRoles) {
      setFeedback("The current wallet is not an admin and cannot perform this management action.");
      return;
    }

    if (!signer || !contractAddress || !address) {
      setFeedback("Please connect your wallet first and enter the current Registry contract address at the top.");
      return;
    }

    if (!isSepolia) {
      setFeedback("Please switch to the Sepolia network first. Admin actions must also be executed on the correct network.");
      return;
    }

    try {
      setLoading(true);
      setFeedback("Submitting admin transaction, please confirm in your wallet...");
      await action();
      setFeedback(successMessage);
      await refreshCurrentRoleProfile();
      if (targetAddress.trim()) {
        const refreshedTargetProfile = await getRoleProfileV4(provider!, contractAddress, targetAddress.trim());
        setTargetProfile(refreshedTargetProfile);
      }
      if (provider && contractAddress) {
        setContractPaused(await getContractPausedStateV4(provider, contractAddress));
      }
    } catch (error: unknown) {
      if (typeof error === "object" && error && "reason" in error && typeof error.reason === "string" && error.reason) {
        setFeedback(error.reason);
      } else {
        setFeedback(getErrorMessageV4(error, "Admin transaction failed."));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass-panel p-6 sm:p-8 space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white mb-2">Admin Console</h2>
        <p className="text-slate-400 text-sm">
          View system health and manage roles and contract pause state.
        </p>
      </div>

      {!permissions.canManageRoles && (
        <div className="p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-xl flex items-start gap-3">
          <AlertCircle className="text-yellow-300 mt-0.5" size={18} />
          <div className="text-yellow-100 text-sm space-y-1">
            <p>
              The current wallet does not have admin permission. You can still view system status, but the grant/revoke and pause/unpause buttons will be disabled.
            </p>
            <p>
              This does not mean the wallet has lost the manufacturer role. A manufacturer wallet should still show &quot;Not an admin&quot; here unless it also has `DEFAULT_ADMIN_ROLE`.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <div className="p-4 rounded-2xl border border-slate-800 bg-slate-900/40">
          <div className="flex items-center gap-2 text-slate-200 mb-2"><Shield size={16} /> Current admin status</div>
          <div className="text-sm text-slate-300">{currentRoleProfile.isAdmin ? "Has DEFAULT_ADMIN_ROLE" : "Not an admin"}</div>
          <div className="mt-3 flex flex-wrap gap-2">
            {currentRoleTags.length > 0 ? currentRoleTags.map((tag) => (
              <span key={tag} className="inline-flex items-center rounded-full border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-100">
                {tag}
              </span>
            )) : (
              <span className="text-xs text-slate-500">No on-chain role found for this wallet</span>
            )}
          </div>
        </div>
        <div className="p-4 rounded-2xl border border-slate-800 bg-slate-900/40">
          <div className="flex items-center gap-2 text-slate-200 mb-2"><ServerCog size={16} /> Backend health</div>
          <div className="text-sm text-slate-300 break-all">{backendHealth}</div>
          <div className="mt-2 text-xs text-slate-500 break-all">{backendModeLabel}: {offchainBaseUrl}</div>
        </div>
        <div className="p-4 rounded-2xl border border-slate-800 bg-slate-900/40">
          <div className="flex items-center gap-2 text-slate-200 mb-2"><Database size={16} /> Contract pause status</div>
          <div className="text-sm text-slate-300">{contractPaused == null ? "Not loaded" : contractPaused ? "Paused" : "Running"}</div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
        <div className="font-semibold text-slate-100 mb-2">Recent System Events</div>
        {systemTimeline.length > 0 ? (
          <div className="space-y-2 text-sm text-slate-300">
            {systemTimeline.slice(-8).reverse().map((item) => (
              <div key={`${item.txHash}-${item.blockNumber}-${item.logIndex ?? 0}`} className="rounded-lg border border-slate-800 bg-slate-950/40 p-3">
                <p className="text-slate-100">{item.type}</p>
                <p className="text-xs text-slate-400 break-all">{item.txHash}</p>
                <p className="text-xs text-slate-400">Block {item.blockNumber}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">No system events have been indexed yet.</p>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => void loadSystemStatus()} className="glass-button-muted flex items-center gap-2">
          <RefreshCcw size={16} /> Refresh Backend Status
        </button>
        <button type="button" disabled={loading || !permissions.canPauseContract || contractPaused === true} onClick={() => void executeAdminTx(() => pauseContractV4(signer!, contractAddress!), "The contract has been paused.") } className="glass-button-muted flex items-center gap-2">
          <ToggleLeft size={16} /> Pause Contract
        </button>
        <button type="button" disabled={loading || !permissions.canPauseContract || contractPaused === false} onClick={() => void executeAdminTx(() => unpauseContractV4(signer!, contractAddress!), "The contract has resumed write operations.") } className="glass-button-muted flex items-center gap-2">
          <ToggleRight size={16} /> Unpause Contract
        </button>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">Target Address</label>
            <div className="flex gap-3">
              <input type="text" className="glass-input" placeholder="0x..." value={targetAddress} onChange={(event) => setTargetAddress(event.target.value.trim())} />
              <button type="button" onClick={() => void handleLoadTargetProfile()} disabled={loading || !targetAddress} className="glass-button min-w-[140px] flex items-center justify-center gap-2">
                {loading ? <Loader2 className="animate-spin" size={18} /> : "Load Roles"}
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-800">
            <table className="w-full text-sm">
              <thead className="bg-slate-900/80 text-slate-200">
                <tr>
                  <th className="text-left p-3">Role</th>
                  <th className="text-left p-3">Current</th>
                  <th className="text-right p-3">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-slate-900/40 text-slate-300">
                {Object.entries(ROLE_LABEL_MAP_V4).map(([roleKey, roleLabel]) => {
                  const typedRoleKey = roleKey as RoleKindV4;
                  const currentValue = (
                    {
                      manufacturer: targetProfile.isManufacturer,
                      auditor: targetProfile.isAuditor,
                      logistics: targetProfile.isLogistics,
                      retailer: targetProfile.isRetailer
                    } as const
                  )[typedRoleKey];

                  return (
                    <tr key={typedRoleKey} className="border-t border-slate-800">
                      <td className="p-3 font-medium text-slate-100">{roleLabel}</td>
                      <td className="p-3">{currentValue ? <span className="text-emerald-300">Granted</span> : <span className="text-slate-500">Missing</span>}</td>
                      <td className="p-3">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            className="glass-button-muted"
                            disabled={!permissions.canManageRoles || loading || !targetAddress}
                            onClick={() => void executeAdminTx(() => grantRoleV4(signer!, contractAddress!, typedRoleKey, targetAddress), `${roleLabel} granted to the target address.`)}
                          >
                            Grant
                          </button>
                          <button
                            type="button"
                            className="glass-button-muted"
                            disabled={!permissions.canManageRoles || loading || !targetAddress}
                            onClick={() => void executeAdminTx(() => revokeRoleV4(signer!, contractAddress!, typedRoleKey, targetAddress), `${roleLabel} revoked from the target address.`)}
                          >
                            Revoke
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-4">
          <div className="p-4 rounded-2xl border border-slate-800 bg-slate-900/40">
            <div className="font-semibold text-slate-100 mb-2">Backend Summary</div>
            {summary ? (
              <div className="space-y-2 text-sm text-slate-300">
                <p>Object Count: {summary.summary.objectCount}</p>
                <p>Timeline Count: {summary.summary.timelineCount}</p>
                <p>Evidence Count: {summary.summary.evidenceCount}</p>
                <p>Last Synced Block: {summary.summary.lastSyncedBlock ?? "n/a"}</p>
                <p>Signer Algorithm: {summary.signer.algorithm}</p>
              </div>
            ) : (
              <p className="text-sm text-slate-500">Backend summary has not been loaded yet.</p>
            )}
          </div>

          <div className="p-4 rounded-2xl border border-slate-800 bg-slate-900/40">
            <div className="font-semibold text-slate-100 mb-2">Indexer Status</div>
            {indexerStatus ? (
              <div className="space-y-2 text-sm text-slate-300">
                <p>Enabled: {String(indexerStatus.enabled)}</p>
                <p>Healthy: {String(indexerStatus.healthy)}</p>
                <p>Syncing: {String(indexerStatus.syncInProgress)}</p>
                <p>Last Run: {indexerStatus.lastRunAt || "n/a"}</p>
                <p>Last Synced Block: {indexerStatus.lastSyncedBlock ?? "n/a"}</p>
                <p>Last Indexed Events: {indexerStatus.lastIndexedEvents}</p>
                {indexerStatus.lastError ? <p className="text-red-300 break-all">Last Error: {indexerStatus.lastError}</p> : null}
              </div>
            ) : (
              <p className="text-sm text-slate-500">Indexer status has not been loaded yet.</p>
            )}
          </div>
        </div>
      </div>

      {feedback && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-start gap-3">
          <CheckCircle2 className="text-emerald-400 shrink-0 mt-0.5" size={18} />
          <p className="text-emerald-100 text-sm">{feedback}</p>
        </div>
      )}
    </div>
  );
}
