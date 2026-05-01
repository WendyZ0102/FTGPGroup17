import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createAppV4 } from "./app.mjs";
import { createConfigV4 } from "./config.mjs";
import { createDatabaseV4 } from "./database/database.mjs";
import { createContractIndexerV4 } from "./indexer/contractIndexer.mjs";
import { loadServiceEnvironmentV4 } from "./envLoader.mjs";
import { createEvidenceSignerV4 } from "./signing/evidenceSigner.mjs";
import { createObjectStorageV4 } from "./storage/objectStorage.mjs";

/*
 * V4 service startup entry.
 * Notes:
 * - This assembles configuration, database, object storage, signer, indexer, and the Express app.
 * - It is the actual runnable entry point for `services`.
 */

const serviceRootDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
loadServiceEnvironmentV4({ serviceRootDir });

const config = createConfigV4();
const database = createDatabaseV4({
  databaseDriver: config.databaseDriver,
  databaseFilePath: config.databaseFilePath,
  databaseUrl: config.databaseUrl
});
await database.initializeV4?.();
const storage = createObjectStorageV4(config);
const evidenceSigner = createEvidenceSignerV4({ keyRootDir: config.keyRootDir });
const indexer = createContractIndexerV4({ config, database });
const app = createAppV4({ config, database, storage, evidenceSigner, indexer });

const server = app.listen(config.port, () => {
  const indexerStatus = indexer.getStatusV4();
  console.log(`[offchain-v4] server running at ${config.publicBaseUrl}`);
  console.log(`[offchain-v4] app env: ${config.appEnv}`);
  console.log(`[offchain-v4] database driver: ${config.databaseDriver}`);
  if (config.databaseDriver === "sqlite") {
    console.log(`[offchain-v4] sqlite database: ${config.databaseFilePath}`);
  } else {
    console.log(`[offchain-v4] postgres database: configured`);
  }
  console.log(`[offchain-v4] object storage driver: ${config.storageDriver}`);
  if (config.storageDriver === "local") {
    console.log(`[offchain-v4] object storage path: ${config.storageRootDir}`);
  } else {
    console.log(`[offchain-v4] object storage bucket: ${config.storageBucket}`);
    console.log(`[offchain-v4] object storage endpoint: ${config.storageEndpoint}`);
  }
  console.log(`[offchain-v4] indexer enabled: ${indexerStatus.enabled}`);
  if (indexerStatus.enabled) {
    console.log(`[offchain-v4] indexer contracts: ${JSON.stringify(indexerStatus.contractAddresses || {})}`);
  } else {
    console.warn("[offchain-v4] indexer is disabled. Load demo.env.local or services/.env.local with INDEXER_ENABLED=true, INDEXER_RPC_URL, and core/escrow/investment contract addresses to populate the off-chain timeline.");
  }
});

indexer.startV4();

function shutdownV4(signal) {
  console.log(`[offchain-v4] received ${signal}, shutting down...`);
  indexer.stopV4();
  server.close(async () => {
    await database.closeV4();
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdownV4("SIGINT"));
process.on("SIGTERM", () => shutdownV4("SIGTERM"));
