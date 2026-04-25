import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { createAppV4 } from "./app.mjs";
import { createConfigV4 } from "./config.mjs";
import { createDatabaseV4 } from "./database/database.mjs";
import { createPostgresDatabaseV4 } from "./database/postgresDatabase.mjs";
import { createContractIndexerV4 } from "./indexer/contractIndexer.mjs";
import { createEvidenceSignerV4 } from "./signing/evidenceSigner.mjs";
import { createLocalObjectStorageV4 } from "./storage/localObjectStorage.mjs";

/*
 * V4 service startup entry.
 * Notes:
 * - This assembles configuration, database, object storage, signer, indexer, and the Express app.
 * - It is the actual runnable entry point for `services`.
 */

const serviceRootDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const localEnvPath = resolve(serviceRootDir, ".env.local");
const defaultEnvPath = resolve(serviceRootDir, ".env");

if (existsSync(localEnvPath)) {
  dotenv.config({ path: localEnvPath });
} else if (existsSync(defaultEnvPath)) {
  dotenv.config({ path: defaultEnvPath });
}

const config = createConfigV4();
if (config.databaseDriver === "postgres" && !config.postgresConnectionString) {
  throw new Error("DATABASE_DRIVER=postgres requires POSTGRES_CONNECTION_STRING or DATABASE_URL.");
}
const database = config.databaseDriver === "postgres"
  ? await createPostgresDatabaseV4({
      connectionString: config.postgresConnectionString,
      ssl: config.postgresSsl
    })
  : createDatabaseV4({ databaseFilePath: config.databaseFilePath });
const storage = createLocalObjectStorageV4({
  storageRootDir: config.storageRootDir,
  publicBaseUrl: config.publicBaseUrl
});
const evidenceSigner = createEvidenceSignerV4({ keyRootDir: config.keyRootDir });
const indexer = createContractIndexerV4({ config, database });
const app = createAppV4({ config, database, storage, evidenceSigner, indexer });

const server = app.listen(config.port, () => {
  const indexerStatus = indexer.getStatusV4();
  console.log(`[offchain-v4] server running at ${config.publicBaseUrl}`);
  console.log(`[offchain-v4] database driver: ${config.databaseDriver}`);
  if (config.databaseDriver === "postgres") {
    console.log("[offchain-v4] postgres database: configured");
  } else {
    console.log(`[offchain-v4] sqlite database: ${config.databaseFilePath}`);
  }
  console.log(`[offchain-v4] object storage: ${config.storageRootDir}`);
  console.log(`[offchain-v4] indexer enabled: ${indexerStatus.enabled}`);
  if (indexerStatus.enabled) {
    console.log(`[offchain-v4] indexer contracts: ${JSON.stringify(indexerStatus.contractAddresses || {})}`);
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
