"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, FileText, Link2, Loader2, Search, User, XCircle } from "lucide-react";
import { useWeb3V4 } from "../lib/Web3Context";
import { compareChainHistoryItemsV4, ProductViewV4, getProductV4, loadProductHistoryV4, productExistsV4 } from "../lib/contractService";
import { loadFinanceHistoryV5 } from "../lib/financialContractService";
import { MetadataIntegrityResultV4, verifyMetadataIntegrityFromUrlV4 } from "../lib/hashCore";
import { TimelineItemV4, getProductTimelineV4 } from "../lib/offchainService";
import { getOffchainBaseUrlV4, isOffchainEnabledV4 } from "../lib/runtimeConfig";

/*
 * V4 product lookup panel.
 * Notes:
 * - In addition to the on-chain main data and the off-chain timeline, this panel also includes the raw on-chain event history.
 * - That way, even if the indexer has not finished syncing yet, users still have a usable on-chain history view.
 */

const STATUS_MAP_V4 = ["Unknown", "Registered", "InMarket", "Sold", "Repaired", "Recalled", "Recycled", "Retired"];

type ChainHistoryEntryV4 = {
  eventName: string;
  blockNumber: number;
  txHash: string;
  logIndex?: number;
  source?: string;
  args?: Record<string, unknown>;
};

export default function ProductLookup() {
  const { provider, contractAddress, escrowContractAddress, investmentContractAddress, chainIdHex } = useWeb3V4();
  const [searchInput, setSearchInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [productData, setProductData] = useState<ProductViewV4 | null>(null);
  const [timeline, setTimeline] = useState<TimelineItemV4[]>([]);
  const [chainHistory, setChainHistory] = useState<ChainHistoryEntryV4[]>([]);
  const [metadataIntegrity, setMetadataIntegrity] = useState<MetadataIntegrityResultV4 | null>(null);
  const [metadataIntegrityError, setMetadataIntegrityError] = useState<string | null>(null);
  const [timelineError, setTimelineError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const offchainBaseUrl = useMemo(() => getOffchainBaseUrlV4(), []);
  const offchainEnabled = useMemo(() => isOffchainEnabledV4(), []);
  const activeChainId = useMemo(() => {
    if (!chainIdHex) return undefined;
    const parsed = Number.parseInt(chainIdHex, 16);
    return Number.isFinite(parsed) ? parsed : undefined;
  }, [chainIdHex]);
  const activeContractAddresses = useMemo(
    () => [contractAddress, escrowContractAddress, investmentContractAddress].filter(Boolean),
    [contractAddress, escrowContractAddress, investmentContractAddress]
  );
  const metadataUsesLocalhost = productData?.metadataURI
    ? /https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(productData.metadataURI)
    : false;
  const getErrorMessageV4 = (error: unknown, fallback: string) => {
    if (error instanceof Error && error.message) return error.message;
    return fallback;
  };

  const handleSearch = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setProductData(null);
    setTimeline([]);
    setChainHistory([]);
    setMetadataIntegrity(null);
    setMetadataIntegrityError(null);
    setTimelineError(null);

    if (!searchInput.trim()) return;
    if (!provider || !contractAddress) {
      setError("Please enter a valid Registry contract address at the top first.");
      return;
    }

    try {
      setIsLoading(true);
      const exists = await productExistsV4(provider, contractAddress, searchInput.trim());
      if (!exists) {
        setError("The product was not found on chain.");
        return;
      }

      const product = await getProductV4(provider, contractAddress, searchInput.trim());
      setProductData(product);

      // The lookup page now recalculates `metadataHash` as part of the consumer-side verification loop.
      const [chainEvents, offchainTimeline, integrityResult] = await Promise.all([
        Promise.all([
          loadProductHistoryV4(provider, contractAddress, searchInput.trim()),
          loadFinanceHistoryV5(provider, escrowContractAddress, investmentContractAddress, searchInput.trim())
        ]).then(([coreHistory, financeHistory]) =>
          [...coreHistory, ...financeHistory].sort(compareChainHistoryItemsV4) as ChainHistoryEntryV4[]
        ),
        offchainEnabled
          ? getProductTimelineV4(offchainBaseUrl, searchInput.trim(), {
              chainId: activeChainId,
              contractAddress: activeContractAddresses
            }).catch((timelineErrorValue: unknown) => {
              setTimelineError(getErrorMessageV4(timelineErrorValue, "The off-chain timeline is temporarily unavailable."));
              return [] as TimelineItemV4[];
            })
          : Promise.resolve([] as TimelineItemV4[]),
        verifyMetadataIntegrityFromUrlV4(product.metadataURI, product.metadataHash, {
          proxyBaseUrl: offchainEnabled ? offchainBaseUrl : ""
        }).catch((integrityError: unknown) => {
          setMetadataIntegrityError(getErrorMessageV4(integrityError, "Metadata verification failed."));
          return null;
        })
      ]);

      setChainHistory(
        chainEvents.map((item: ChainHistoryEntryV4) => ({
          eventName: item.eventName,
          blockNumber: item.blockNumber,
          txHash: item.txHash,
          source: item.source,
          args: item.args
        }))
      );
      setTimeline(offchainTimeline.length > 0 ? offchainTimeline : buildFallbackTimelineV4(chainEvents));
      setMetadataIntegrity(integrityResult);
    } catch (searchError: unknown) {
      setError(getErrorMessageV4(searchError, "Lookup failed."));
    } finally {
      setIsLoading(false);
    }
  };

  const formatDateV4 = (timestamp: bigint) => {
    if (!timestamp || timestamp === BigInt(0)) return "Never";
    return new Date(Number(timestamp) * 1000).toLocaleString();
  };

  const buildFallbackTimelineV4 = (chainEventsInput: ChainHistoryEntryV4[]): TimelineItemV4[] =>
    chainEventsInput.map((item) => {
      const rawTimestamp = item.args?.timestamp;
      const timestamp =
        typeof rawTimestamp === "number" || typeof rawTimestamp === "bigint"
          ? new Date(Number(rawTimestamp) * 1000).toISOString()
          : typeof rawTimestamp === "string" && rawTimestamp.trim().length > 0
            ? rawTimestamp
            : "n/a";

      return {
        type: item.eventName,
        txHash: item.txHash,
        blockNumber: item.blockNumber,
        timestamp,
        payload: item.args || {},
        source: "chain-fallback"
      };
    });

  return (
    <div className="glass-panel p-6 sm:p-8 space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-2 text-white">Product Lookup</h2>
        <p className="text-slate-400 text-sm">Check on-chain data, event history, timeline data, and metadata hash integrity.</p>
      </div>

      <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-3.5 text-slate-500" size={20} />
          <input
            type="text"
            placeholder="Product ID or Hex Hash"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            className="glass-input !pl-12"
            required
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
        <div className="space-y-6">
          <div className="flex items-center gap-4 p-4 bg-slate-800/50 rounded-xl border border-slate-700/50">
            <div className={`w-3 h-3 rounded-full ${productData.verified ? "bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.8)]" : "bg-yellow-400 shadow-[0_0_12px_rgba(250,204,21,0.8)]"}`} />
            <div>
              <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Status</p>
              <p className="text-lg font-bold text-white">{STATUS_MAP_V4[Number(productData.status)] || "Unknown"}</p>
            </div>
            <div className="ml-auto text-right">
              <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Verified</p>
              <p className="text-sm font-medium text-slate-200 flex items-center gap-1 justify-end">
                {productData.verified ? <CheckCircle2 size={14} className="text-emerald-400" /> : <XCircle size={14} className="text-yellow-400" />}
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

          {metadataUsesLocalhost ? (
            <div className="p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-xl">
              <p className="text-sm text-yellow-100">
                The product metadata URL still points to `localhost`. That means this product was registered against a local backend endpoint, not a publicly reachable cloud object URL.
              </p>
            </div>
          ) : null}

          <div className="p-4 bg-slate-900/40 rounded-xl border border-slate-700/50">
            <h3 className="font-semibold text-sm text-slate-200 mb-3">Metadata Integrity Check</h3>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="p-3 bg-slate-900/40 rounded-lg border border-slate-800/50">
                <p className="text-xs text-slate-500 mb-1">On-chain Expected Hash</p>
                <p className="font-mono text-xs text-slate-200 break-all">{productData.metadataHash}</p>
              </div>
              <div className="p-3 bg-slate-900/40 rounded-lg border border-slate-800/50">
                <p className="text-xs text-slate-500 mb-1">Browser Recomputed Hash</p>
                <p className="font-mono text-xs text-slate-200 break-all">{metadataIntegrity?.actualHash || "Not available"}</p>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
              {metadataIntegrity ? (
                <div className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 ${metadataIntegrity.matches ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200" : "border-red-500/30 bg-red-500/10 text-red-200"}`}>
                  {metadataIntegrity.matches ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                  {metadataIntegrity.matches ? "Metadata matches the on-chain hash" : "Metadata does not match the on-chain hash"}
                </div>
              ) : (
                <div className="inline-flex items-center gap-2 rounded-full border border-yellow-500/30 bg-yellow-500/10 px-3 py-1 text-yellow-100">
                  <AlertTriangle size={14} />
                  Metadata verification has not been completed yet
                </div>
              )}
              {metadataIntegrity ? (
                <span className="text-slate-400">
                  Mode: {metadataIntegrity.contentMode} via {metadataIntegrity.retrievalMode === "proxy" ? "backend proxy" : "direct fetch"} | Checked at:{" "}
                  {new Date(metadataIntegrity.fetchedAt).toLocaleString()}
                </span>
              ) : null}
            </div>

            {metadataIntegrityError ? (
              <p className="mt-3 text-xs text-yellow-300">
                Unable to automatically recalculate `metadataHash`: {metadataIntegrityError}
              </p>
            ) : null}
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="p-3 bg-slate-900/30 rounded-lg border border-slate-800/50">
              <p className="text-xs text-slate-500 mb-1">Created At</p>
              <p className="text-xs text-slate-200">{formatDateV4(productData.createdAt)}</p>
            </div>
            <div className="p-3 bg-slate-900/30 rounded-lg border border-slate-800/50">
              <p className="text-xs text-slate-500 mb-1">Updated At</p>
              <p className="text-xs text-slate-200">{formatDateV4(productData.updatedAt)}</p>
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
              <p className="text-xs text-slate-400 mb-1">Verified: <span className="text-slate-300">{formatDateV4(productData.verifiedAt)}</span></p>
              {productData.verificationURI ? (
                <p className="text-xs text-slate-400 mt-2 flex items-center gap-2">
                  <Link2 size={14} className="text-emerald-400" />
                  <a href={productData.verificationURI} target="_blank" rel="noreferrer" className="text-emerald-300 underline break-all">
                    {productData.verificationURI}
                  </a>
                </p>
              ) : null}
            </div>
          )}

          <div className="grid lg:grid-cols-2 gap-4">
            <div className="p-4 bg-slate-900/40 rounded-xl border border-slate-700/50">
              <h3 className="font-semibold text-sm text-slate-200 mb-2">On-chain Event History</h3>
              {chainHistory.length === 0 ? (
                <p className="text-xs text-slate-400">No on-chain event history has been loaded yet.</p>
              ) : (
                <div className="space-y-2">
                  {chainHistory.map((item, index) => (
                    <div key={`${item.txHash}-${index}`} className="text-xs text-slate-300 border border-slate-700/50 rounded-lg p-2">
                      {item.source ? <p>source: {item.source}</p> : null}
                      <p>event: {item.eventName}</p>
                      <p>block: {item.blockNumber}</p>
                      <p className="break-all">tx: {item.txHash}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-900/40 rounded-xl border border-slate-700/50">
              <h3 className="font-semibold text-sm text-slate-200 mb-2">Off-chain Timeline</h3>
              {timelineError ? <p className="text-xs text-yellow-300 mb-2">{timelineError}</p> : null}
              {timeline.length === 0 ? (
                <p className="text-xs text-slate-400">The indexer has not returned an aggregated timeline yet, but you can still refer to the on-chain event history on the left.</p>
              ) : (
                <div className="space-y-2">
                  {timeline.map((item, index) => (
                    <div key={`${item.txHash}-${index}`} className="text-xs text-slate-300 border border-slate-700/50 rounded-lg p-2">
                      <p>type: {item.type}</p>
                      <p>block: {item.blockNumber}</p>
                      <p className="break-all">tx: {item.txHash}</p>
                      <p>time: {item.timestamp}</p>
                      <p>source: {item.source || "n/a"}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
