import { Contract, JsonRpcProvider } from "ethers";
import { normalizeValueForJsonV4 } from "../core/hashCore.mjs";

/*
 * V4 on-chain event indexer.
 * Notes:
 * - This indexer listens to contract events and writes the results into SQLite.
 * - That way, the frontend does not need to scan the chain on every timeline query, which keeps responses more stable.
 * - It currently uses periodic polling because it is simple to deploy, and it can later be upgraded to a queue or daemon process.
 */

const INDEXER_ABI_V4 = [
  "event ProductRegistered(bytes32 indexed productId, address indexed manufacturer, string metadataURI, bytes32 metadataHash, uint64 timestamp)",
  "event ProductMetadataUpdatedV3(bytes32 indexed productId, address indexed operator, string oldMetadataURI, string newMetadataURI, bytes32 oldMetadataHash, bytes32 newMetadataHash, uint64 timestamp)",
  "event TraceRecordAdded(bytes32 indexed productId, uint64 indexed index, address indexed operator, string recordURI, bytes32 recordHash, bytes32 prevTraceHash, bytes32 newTraceHash, uint64 timestamp)",
  "event ProductStatusUpdated(bytes32 indexed productId, address indexed operator, uint8 prevStatus, uint8 newStatus, uint64 timestamp)",
  "event ProductVerified(bytes32 indexed productId, address indexed auditor, bool passed, string note, bytes32 evidenceHash, uint64 timestamp)",
  "event ProductVerifiedWithURI(bytes32 indexed productId, address indexed auditor, bool passed, string note, string evidenceURI, bytes32 evidenceHash, uint64 timestamp)"
];

const EVENT_TYPE_MAP_V4 = {
  ProductRegistered: "register",
  ProductMetadataUpdatedV3: "metadata",
  TraceRecordAdded: "trace",
  ProductStatusUpdated: "status",
  ProductVerified: "verify",
  ProductVerifiedWithURI: "verify"
};

export function createContractIndexerV4({ config, database }) {
  let provider = null;
  let contract = null;
  let runningTimer = null;
  let syncInProgress = false;
  let stopped = false;

  const status = {
    enabled: Boolean(config.indexerEnabled && config.indexerRpcUrl && config.indexerContractAddress),
    contractAddress: config.indexerContractAddress || null,
    rpcUrl: config.indexerRpcUrl || null,
    lastRunAt: null,
    lastSyncedBlock: database.getIndexerStateV4("last_synced_block"),
    lastIndexedEvents: 0,
    healthy: false,
    lastError: null
  };

  async function getProviderAndContractV4() {
    if (!provider) {
      provider = new JsonRpcProvider(config.indexerRpcUrl);
    }
    if (!contract) {
      contract = new Contract(config.indexerContractAddress, INDEXER_ABI_V4, provider);
    }
    return { provider, contract };
  }

  async function getBlockTimestampIsoV4(blockNumber, blockCache) {
    if (blockCache.has(blockNumber)) {
      return blockCache.get(blockNumber);
    }

    const block = await provider.getBlock(blockNumber);
    const isoTimestamp = new Date(Number(block?.timestamp || 0) * 1000).toISOString();
    blockCache.set(blockNumber, isoTimestamp);
    return isoTimestamp;
  }

  async function syncOnceV4() {
    if (!status.enabled || syncInProgress || stopped) return;

    syncInProgress = true;
    try {
      const { provider: activeProvider, contract: activeContract } = await getProviderAndContractV4();
      const latestBlock = await activeProvider.getBlockNumber();
      const cursorValue = database.getIndexerStateV4("last_synced_block");
      const initialCursor = cursorValue == null
        ? (config.indexerStartBlock ?? latestBlock)
        : Number(cursorValue);

      const fromBlock = cursorValue == null ? initialCursor : initialCursor + 1;
      if (cursorValue == null) {
        database.setIndexerStateV4("last_synced_block", Math.max(fromBlock - 1, 0));
      }

      if (fromBlock > latestBlock) {
        status.lastRunAt = new Date().toISOString();
        status.healthy = true;
        status.lastError = null;
        return;
      }

      const toBlock = Math.min(fromBlock + config.indexerBlockBatchSize - 1, latestBlock);
      const blockCache = new Map();

      const eventGroups = await Promise.all([
        activeContract.queryFilter(activeContract.filters.ProductRegistered(), fromBlock, toBlock),
        activeContract.queryFilter(activeContract.filters.ProductMetadataUpdatedV3(), fromBlock, toBlock),
        activeContract.queryFilter(activeContract.filters.TraceRecordAdded(), fromBlock, toBlock),
        activeContract.queryFilter(activeContract.filters.ProductStatusUpdated(), fromBlock, toBlock),
        activeContract.queryFilter(activeContract.filters.ProductVerified(), fromBlock, toBlock),
        activeContract.queryFilter(activeContract.filters.ProductVerifiedWithURI(), fromBlock, toBlock)
      ]);

      const mergedEvents = eventGroups.flat().sort((left, right) => {
        const blockDiff = Number(left.blockNumber) - Number(right.blockNumber);
        if (blockDiff !== 0) return blockDiff;
        return Number(left.index ?? 0) - Number(right.index ?? 0);
      });

      for (const eventLog of mergedEvents) {
        const payload = normalizeValueForJsonV4(eventLog.args || {});
        const productId = String(payload.productId || "");
        const eventType = EVENT_TYPE_MAP_V4[eventLog.eventName] || "unknown";
        const timestamp = await getBlockTimestampIsoV4(Number(eventLog.blockNumber), blockCache);
        const eventKey = `${String(eventLog.transactionHash)}:${Number(eventLog.index ?? 0)}:${String(eventLog.eventName)}`;

        database.insertTimelineItemV4({
          eventKey,
          productId,
          eventType,
          txHash: String(eventLog.transactionHash),
          blockNumber: Number(eventLog.blockNumber),
          logIndex: Number(eventLog.index ?? 0),
          timestamp,
          payload,
          source: "chain-indexer-v4",
          createdAt: new Date().toISOString()
        });
      }

      database.setIndexerStateV4("last_synced_block", toBlock);
      status.lastRunAt = new Date().toISOString();
      status.lastSyncedBlock = String(toBlock);
      status.lastIndexedEvents = mergedEvents.length;
      status.healthy = true;
      status.lastError = null;
    } catch (error) {
      status.lastRunAt = new Date().toISOString();
      status.healthy = false;
      status.lastError = error instanceof Error ? error.message : String(error);
    } finally {
      syncInProgress = false;
      if (!stopped && status.enabled) {
        runningTimer = setTimeout(syncOnceV4, config.indexerPollIntervalMs);
      }
    }
  }

  return {
    startV4() {
      if (!status.enabled) return;
      stopped = false;
      void syncOnceV4();
    },

    stopV4() {
      stopped = true;
      if (runningTimer) {
        clearTimeout(runningTimer);
        runningTimer = null;
      }
    },

    getStatusV4() {
      return {
        ...status,
        syncInProgress
      };
    }
  };
}
