import { Interface, JsonRpcProvider } from "ethers";
import { normalizeProductIdV4, normalizeValueForJsonV4 } from "../core/hashCore.mjs";

/*
 * V4 on-chain event indexer.
 * Notes:
 * - The original implementation indexed a single contract address.
 * - The deployable demo now splits the chain logic into Core / Escrow / Investment modules.
 * - This indexer therefore keeps one RPC provider but tracks multiple contracts, cursors, and event groups.
 */

const CORE_INDEXER_ABI_V4 = [
  "event RoleGranted(bytes32 indexed role, address indexed account, address indexed sender)",
  "event RoleRevoked(bytes32 indexed role, address indexed account, address indexed sender)",
  "event Paused(address account)",
  "event Unpaused(address account)",
  "event ProductRegistered(bytes32 indexed productId, address indexed manufacturer, string metadataURI, bytes32 metadataHash, uint64 timestamp)",
  "event ProductMetadataUpdated(bytes32 indexed productId, address indexed operator, string metadataURI, bytes32 metadataHash, uint64 timestamp)",
  "event ProductMetadataUpdatedV3(bytes32 indexed productId, address indexed operator, string oldMetadataURI, string newMetadataURI, bytes32 oldMetadataHash, bytes32 newMetadataHash, uint64 timestamp)",
  "event TraceRecordAdded(bytes32 indexed productId, uint64 indexed index, address indexed operator, string recordURI, bytes32 recordHash, bytes32 prevTraceHash, bytes32 newTraceHash, uint64 timestamp)",
  "event ProductStatusUpdated(bytes32 indexed productId, address indexed operator, uint8 prevStatus, uint8 newStatus, uint64 timestamp)",
  "event ProductVerified(bytes32 indexed productId, address indexed auditor, bool passed, string note, bytes32 evidenceHash, uint64 timestamp)",
  "event ProductVerifiedWithURI(bytes32 indexed productId, address indexed auditor, bool passed, string note, string evidenceURI, bytes32 evidenceHash, uint64 timestamp)"
];

const ESCROW_INDEXER_ABI_V4 = [
  "event ProductCustomerAssignedV5(bytes32 indexed productId, address indexed customer, address indexed operator, uint64 timestamp)",
  "event PaymentCustodianConfiguredV5(bytes32 indexed productId, address indexed custodian, address indexed operator, uint64 timestamp)",
  "event SupplyChainParticipantApprovedV5(bytes32 indexed productId, address indexed participant, address indexed operator, uint64 timestamp)",
  "event SupplyChainParticipantRevokedV5(bytes32 indexed productId, address indexed participant, address indexed operator, uint64 timestamp)",
  "event CustomerPaymentFundedV5(bytes32 indexed productId, address indexed customer, uint256 depositedWei, uint256 mintedUnits, uint256 paymentReserveWei, uint64 timestamp)",
  "event PaymentUnitsAllocatedV5(bytes32 indexed productId, address indexed participant, address indexed operator, uint256 units, bool custodial, uint64 timestamp)",
  "event CustodiedPaymentReleasedV5(bytes32 indexed productId, address indexed participant, address indexed custodian, uint256 units, uint64 timestamp)",
  "event PaymentUnitsRedeemedV5(bytes32 indexed productId, address indexed participant, uint256 burnedUnits, uint256 redeemedWei, uint64 timestamp)",
  "event CustomerPaymentRefundedV5(bytes32 indexed productId, address indexed customer, uint256 burnedUnits, uint256 refundedWei, uint64 timestamp)"
];

const INVESTMENT_INDEXER_ABI_V4 = [
  "event InvestmentTermsConfiguredV5(bytes32 indexed productId, address indexed capitalReceiver, address indexed operator, uint256 basePriceWei, uint256 slopeWei, uint64 timestamp)",
  "event ProductInvestmentMintedV5(bytes32 indexed productId, address indexed investor, uint256 investedWei, uint256 mintedUnits, uint256 totalUnitsOutstanding, uint64 timestamp)",
  "event InvestmentCapitalWithdrawnV5(bytes32 indexed productId, address indexed receiver, address indexed operator, uint256 amountWei, uint64 timestamp)",
  "event InvestmentReturnDepositedV5(bytes32 indexed productId, address indexed payer, uint256 amountWei, uint256 returnPoolWei, uint64 timestamp)",
  "event InvestmentRedemptionOpenedV5(bytes32 indexed productId, address indexed operator, uint64 timestamp)",
  "event InvestmentUnitsRedeemedV5(bytes32 indexed productId, address indexed investor, uint256 burnedUnits, uint256 redeemedWei, uint64 timestamp)"
];

const CORE_EVENT_TYPE_MAP_V4 = {
  RoleGranted: "system_role_granted",
  RoleRevoked: "system_role_revoked",
  Paused: "system_paused",
  Unpaused: "system_unpaused",
  ProductRegistered: "register",
  ProductMetadataUpdated: "metadata",
  TraceRecordAdded: "trace",
  ProductStatusUpdated: "status",
  ProductVerified: "verify",
  ProductVerifiedWithURI: "verify"
};

const ESCROW_EVENT_TYPE_MAP_V4 = {
  ProductCustomerAssignedV5: "finance_customer_assigned",
  PaymentCustodianConfiguredV5: "finance_custodian_configured",
  SupplyChainParticipantApprovedV5: "finance_participant_approved",
  SupplyChainParticipantRevokedV5: "finance_participant_revoked",
  CustomerPaymentFundedV5: "finance_payment_funded",
  PaymentUnitsAllocatedV5: "finance_payment_allocated",
  CustodiedPaymentReleasedV5: "finance_payment_released",
  PaymentUnitsRedeemedV5: "finance_payment_redeemed",
  CustomerPaymentRefundedV5: "finance_payment_refunded"
};

const INVESTMENT_EVENT_TYPE_MAP_V4 = {
  InvestmentTermsConfiguredV5: "finance_investment_terms",
  ProductInvestmentMintedV5: "finance_investment_minted",
  InvestmentCapitalWithdrawnV5: "finance_capital_withdrawn",
  InvestmentReturnDepositedV5: "finance_return_deposited",
  InvestmentRedemptionOpenedV5: "finance_redemption_opened",
  InvestmentUnitsRedeemedV5: "finance_investment_redeemed"
};

function createModuleDefinitionV4(name, address, abi, eventTypeMap) {
  return {
    name,
    address: address || "",
    abi,
    eventTypeMap,
    eventNames: Object.keys(eventTypeMap)
  };
}

function buildIndexerModulesV4(config) {
  const explicitModules = [
    createModuleDefinitionV4("core", config.indexerCoreContractAddress, CORE_INDEXER_ABI_V4, CORE_EVENT_TYPE_MAP_V4),
    createModuleDefinitionV4("escrow", config.indexerEscrowContractAddress, ESCROW_INDEXER_ABI_V4, ESCROW_EVENT_TYPE_MAP_V4),
    createModuleDefinitionV4("investment", config.indexerInvestmentContractAddress, INVESTMENT_INDEXER_ABI_V4, INVESTMENT_EVENT_TYPE_MAP_V4)
  ].filter((module) => Boolean(module.address));

  if (explicitModules.length > 0) {
    return explicitModules;
  }

  if (!config.indexerContractAddress) {
    return [];
  }

  return [
    createModuleDefinitionV4(
      "registry",
      config.indexerContractAddress,
      [...CORE_INDEXER_ABI_V4, ...ESCROW_INDEXER_ABI_V4, ...INVESTMENT_INDEXER_ABI_V4],
      {
        ...CORE_EVENT_TYPE_MAP_V4,
        ...ESCROW_EVENT_TYPE_MAP_V4,
        ...INVESTMENT_EVENT_TYPE_MAP_V4
      }
    )
  ];
}

function createModuleStatusV4(module) {
  return {
    name: module.name,
    enabled: Boolean(module.address),
    contractAddress: module.address || null,
    lastRunAt: null,
    lastSyncedBlock: null,
    lastIndexedEvents: 0,
    healthy: false,
    lastError: null,
    syncInProgress: false
  };
}

function maxIsoTimestampV4(values) {
  const filtered = values.filter(Boolean);
  if (filtered.length === 0) return null;
  return filtered.sort().at(-1) || null;
}

function aggregateLastSyncedBlockV4(moduleStatuses) {
  const enabledModules = moduleStatuses.filter((item) => item.enabled);
  if (enabledModules.length === 0) return null;
  return enabledModules
    .map((item) => `${item.name}:${item.lastSyncedBlock ?? "n/a"}`)
    .join(" | ");
}

function aggregateLastErrorV4(moduleStatuses) {
  const errors = moduleStatuses
    .filter((item) => item.lastError)
    .map((item) => `${item.name}: ${item.lastError}`);

  return errors.length > 0 ? errors.join(" | ") : null;
}

export function createContractIndexerV4({ config, database }) {
  let provider = null;
  let runningTimer = null;
  let stopped = false;
  let moduleRunOffset = 0;
  const systemProductId = normalizeProductIdV4("__system__");

  const modules = buildIndexerModulesV4(config);
  const interfaces = new Map(
    modules.map((module) => [module.name, new Interface(module.abi)])
  );
  const moduleStatuses = Object.fromEntries(
    modules.map((module) => [module.name, createModuleStatusV4(module)])
  );

  function computeAggregateStatusV4() {
    const statuses = Object.values(moduleStatuses);
    const enabledModules = statuses.filter((item) => item.enabled);

    return {
      enabled: Boolean(config.indexerEnabled && config.indexerRpcUrl && enabledModules.length > 0),
      contractAddress: enabledModules.length === 1 ? enabledModules[0].contractAddress : null,
      contractAddresses: Object.fromEntries(
        enabledModules.map((item) => [item.name, item.contractAddress])
      ),
      rpcUrl: config.indexerRpcUrl || null,
      lastRunAt: maxIsoTimestampV4(enabledModules.map((item) => item.lastRunAt)),
      lastSyncedBlock: aggregateLastSyncedBlockV4(enabledModules),
      lastIndexedEvents: enabledModules.reduce((sum, item) => sum + Number(item.lastIndexedEvents || 0), 0),
      healthy: enabledModules.length > 0 && enabledModules.every((item) => item.healthy),
      lastError: aggregateLastErrorV4(enabledModules),
      syncInProgress: enabledModules.some((item) => item.syncInProgress),
      modules: Object.fromEntries(statuses.map((item) => [item.name, { ...item }]))
    };
  }

  async function getProviderV4() {
    if (!provider) {
      provider = new JsonRpcProvider(config.indexerRpcUrl);
    }
    return provider;
  }

  async function getBlockTimestampIsoV4(blockNumber, blockCache) {
    if (blockCache.has(blockNumber)) {
      return blockCache.get(blockNumber);
    }

    const activeProvider = await getProviderV4();
    const block = await activeProvider.getBlock(blockNumber);
    const isoTimestamp = new Date(Number(block?.timestamp || 0) * 1000).toISOString();
    blockCache.set(blockNumber, isoTimestamp);
    return isoTimestamp;
  }

  async function syncModuleOnceV4(module, network, latestBlock, blockCache) {
    const moduleStatus = moduleStatuses[module.name];
    if (!moduleStatus.enabled || stopped) return;

    moduleStatus.syncInProgress = true;
    try {
      const cursorContext = {
        chainId: Number(network.chainId),
        contractAddress: module.address
      };
      const cursorValue = await database.getIndexerStateV4("last_synced_block", cursorContext);
      const initialCursor = cursorValue == null
        ? (config.indexerStartBlock ?? 0)
        : Number(cursorValue);

      let fromBlock = cursorValue == null ? initialCursor : initialCursor + 1;
      if (cursorValue == null) {
        await database.setIndexerStateV4("last_synced_block", Math.max(fromBlock - 1, 0), cursorContext);
      }

      if (fromBlock > latestBlock) {
        moduleStatus.lastRunAt = new Date().toISOString();
        moduleStatus.lastSyncedBlock = cursorValue;
        moduleStatus.lastIndexedEvents = 0;
        moduleStatus.healthy = true;
        moduleStatus.lastError = null;
        return;
      }

      let totalIndexedEvents = 0;
      let finalSyncedBlock = cursorValue == null ? Math.max(fromBlock - 1, 0) : Number(cursorValue);

      let batchesProcessed = 0;

      while (fromBlock <= latestBlock && !stopped && batchesProcessed < config.indexerMaxBatchesPerRun) {
        const toBlock = Math.min(fromBlock + config.indexerBlockBatchSize - 1, latestBlock);
        const activeProvider = await getProviderV4();
        const rawLogs = await activeProvider.getLogs({
          address: module.address,
          fromBlock,
          toBlock
        });
        const activeInterface = interfaces.get(module.name);

        const mergedEvents = rawLogs
          .map((rawLog) => {
            try {
              const parsedLog = activeInterface.parseLog(rawLog);
              return {
                ...rawLog,
                eventName: parsedLog?.name || null,
                args: parsedLog?.args || null
              };
            } catch {
              return null;
            }
          })
          .filter((eventLog) => eventLog && eventLog.eventName && module.eventTypeMap[eventLog.eventName])
          .sort((left, right) => {
            const blockDiff = Number(left.blockNumber) - Number(right.blockNumber);
            if (blockDiff !== 0) return blockDiff;
            return Number(left.index ?? left.logIndex ?? 0) - Number(right.index ?? right.logIndex ?? 0);
          });

        for (const eventLog of mergedEvents) {
          const payload = normalizeValueForJsonV4(eventLog.args || {});
          const isSystemEvent =
            eventLog.eventName === "RoleGranted" ||
            eventLog.eventName === "RoleRevoked" ||
            eventLog.eventName === "Paused" ||
            eventLog.eventName === "Unpaused";
          const productId = isSystemEvent ? systemProductId : String(payload.productId || "");
          const eventType = module.eventTypeMap[eventLog.eventName] || "unknown";
          const timestamp = await getBlockTimestampIsoV4(Number(eventLog.blockNumber), blockCache);
          const logIndex = Number(eventLog.index ?? eventLog.logIndex ?? 0);
          const eventKey = `${String(eventLog.transactionHash)}:${logIndex}:${String(eventLog.eventName)}`;

          await database.insertTimelineItemV4({
            eventKey,
            productId,
            eventType,
            eventName: eventLog.eventName,
            txHash: String(eventLog.transactionHash),
            blockNumber: Number(eventLog.blockNumber),
            logIndex,
            timestamp,
            payload,
            source: `chain-indexer-v4:${module.name}`,
            createdAt: new Date().toISOString()
          }, cursorContext);

          if (typeof database.insertFinanceLedgerEventV5 === "function") {
            await database.insertFinanceLedgerEventV5({
              eventName: eventLog.eventName,
              eventType,
              productId,
              txHash: String(eventLog.transactionHash),
              blockNumber: Number(eventLog.blockNumber),
              logIndex,
              timestamp,
              payload
            }, cursorContext);
          }
        }

        await database.setIndexerStateV4("last_synced_block", toBlock, cursorContext);
        totalIndexedEvents += mergedEvents.length;
        finalSyncedBlock = toBlock;
        fromBlock = toBlock + 1;
        batchesProcessed += 1;
      }

      moduleStatus.lastRunAt = new Date().toISOString();
      moduleStatus.lastSyncedBlock = String(finalSyncedBlock);
      moduleStatus.lastIndexedEvents = totalIndexedEvents;
      moduleStatus.healthy = true;
      moduleStatus.lastError = null;
    } catch (error) {
      moduleStatus.lastRunAt = new Date().toISOString();
      moduleStatus.healthy = false;
      moduleStatus.lastError = error instanceof Error ? error.message : String(error);
    } finally {
      moduleStatus.syncInProgress = false;
    }
  }

  async function syncOnceV4() {
    const aggregateStatus = computeAggregateStatusV4();
    if (!aggregateStatus.enabled || stopped) return;

    try {
      const activeProvider = await getProviderV4();
      const latestBlock = await activeProvider.getBlockNumber();
      const network = await activeProvider.getNetwork();
      const blockCache = new Map();

      const orderedModules = modules.map((_, index) => modules[(index + moduleRunOffset) % modules.length]);
      moduleRunOffset = modules.length > 0 ? (moduleRunOffset + 1) % modules.length : 0;

      for (const module of orderedModules) {
        await syncModuleOnceV4(module, network, latestBlock, blockCache);
      }
    } finally {
      if (!stopped && computeAggregateStatusV4().enabled) {
        runningTimer = setTimeout(syncOnceV4, config.indexerPollIntervalMs);
      }
    }
  }

  return {
    startV4() {
      if (!computeAggregateStatusV4().enabled) return;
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
      return computeAggregateStatusV4();
    }
  };
}
