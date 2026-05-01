import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filenameV4 = fileURLToPath(import.meta.url);
const __dirnameV4 = path.dirname(__filenameV4);
const projectRootDirV4 = path.resolve(__dirnameV4, "..");

function parseBooleanEnvV4(rawValue, fallbackValue) {
  if (rawValue == null || rawValue === "") return fallbackValue;
  return ["1", "true", "yes", "on"].includes(String(rawValue).toLowerCase());
}

function parseNumberEnvV4(rawValue, fallbackValue) {
  const parsed = Number(rawValue);
  return Number.isFinite(parsed) ? parsed : fallbackValue;
}

function resolveProjectPathV4(inputPath, fallbackRelativePath) {
  const candidatePath = inputPath && inputPath.trim().length > 0 ? inputPath : fallbackRelativePath;
  return path.isAbsolute(candidatePath)
    ? candidatePath
    : path.resolve(projectRootDirV4, candidatePath);
}

function migrateLegacyDatabaseFileNameV4({ configuredPath, explicitPathFromEnv }) {
  const legacyPath = path.resolve(projectRootDirV4, "./data/offchain.sqlite");
  const defaultPath = path.resolve(projectRootDirV4, "./data/dpp.sqlite");

  // Only auto-migrate when using the default sqlite location.
  if (explicitPathFromEnv && path.resolve(configuredPath) !== defaultPath) {
    return;
  }

  if (!fs.existsSync(configuredPath) && fs.existsSync(legacyPath)) {
    fs.renameSync(legacyPath, configuredPath);
    const legacyShm = `${legacyPath}-shm`;
    const legacyWal = `${legacyPath}-wal`;
    const nextShm = `${configuredPath}-shm`;
    const nextWal = `${configuredPath}-wal`;
    if (fs.existsSync(legacyShm)) fs.renameSync(legacyShm, nextShm);
    if (fs.existsSync(legacyWal)) fs.renameSync(legacyWal, nextWal);
  }
}

function tryExtractOriginV4(rawUrl) {
  try {
    return new URL(rawUrl).origin;
  } catch {
    return "";
  }
}

export function createConfigV4() {
  const port = parseNumberEnvV4(process.env.PORT, 8788);
  const publicBaseUrl = (process.env.PUBLIC_BASE_URL || `http://localhost:${port}`).replace(/\/$/, "");
  const rawDatabaseDriver = (process.env.DATABASE_DRIVER || "sqlite").trim().toLowerCase();
  const databaseDriver = rawDatabaseDriver === "postgres" ? "sqlite" : rawDatabaseDriver;
  const databasePathFromEnv = process.env.DATABASE_FILE_PATH;
  const databaseFilePath = resolveProjectPathV4(databasePathFromEnv, "./data/dpp.sqlite");
  const storageRootDir = resolveProjectPathV4(process.env.STORAGE_ROOT_DIR, "./data/storage");
  const keyRootDir = resolveProjectPathV4("./data/keys", "./data/keys");
  const configuredAllowedOrigins = (process.env.ALLOWED_ORIGIN || "http://localhost:3000,http://localhost:3001")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  const publicBaseOrigin = tryExtractOriginV4(publicBaseUrl);
  const allowedOrigins = [...new Set([
    ...configuredAllowedOrigins,
    ...(publicBaseOrigin ? [publicBaseOrigin] : [])
  ])];
  const adminApiKey = (process.env.ADMIN_API_KEY || "").trim();
  const legacyIndexerContractAddress = (process.env.INDEXER_CONTRACT_ADDRESS || "").trim();
  const indexerCoreContractAddress = (process.env.INDEXER_CORE_CONTRACT_ADDRESS || "").trim();
  const indexerEscrowContractAddress = (process.env.INDEXER_ESCROW_CONTRACT_ADDRESS || "").trim();
  const indexerInvestmentContractAddress = (process.env.INDEXER_INVESTMENT_CONTRACT_ADDRESS || "").trim();

  const resolvedIndexerCoreContractAddress = indexerCoreContractAddress || (
    legacyIndexerContractAddress && !indexerEscrowContractAddress && !indexerInvestmentContractAddress
      ? legacyIndexerContractAddress
      : ""
  );

  const config = {
    port,
    publicBaseUrl,
    databaseDriver,
    databaseFilePath,
    storageRootDir,
    keyRootDir,
    allowedOrigins,
    adminApiKey,
    indexerEnabled: parseBooleanEnvV4(process.env.INDEXER_ENABLED, false),
    indexerRpcUrl: (process.env.INDEXER_RPC_URL || "").trim(),
    indexerContractAddress: legacyIndexerContractAddress,
    indexerCoreContractAddress: resolvedIndexerCoreContractAddress,
    indexerEscrowContractAddress,
    indexerInvestmentContractAddress,
    indexerStartBlock: process.env.INDEXER_START_BLOCK != null && process.env.INDEXER_START_BLOCK !== ""
      ? parseNumberEnvV4(process.env.INDEXER_START_BLOCK, 0)
      : null,
    indexerPollIntervalMs: parseNumberEnvV4(process.env.INDEXER_POLL_INTERVAL_MS, 15000),
    indexerBlockBatchSize: parseNumberEnvV4(process.env.INDEXER_BLOCK_BATCH_SIZE, 500),
    indexerMaxBatchesPerRun: parseNumberEnvV4(process.env.INDEXER_MAX_BATCHES_PER_RUN, 1)
  };

  if (config.databaseDriver === "sqlite") {
    fs.mkdirSync(path.dirname(config.databaseFilePath), { recursive: true });
    migrateLegacyDatabaseFileNameV4({
      configuredPath: config.databaseFilePath,
      explicitPathFromEnv: databasePathFromEnv
    });
  }
  fs.mkdirSync(config.storageRootDir, { recursive: true });
  fs.mkdirSync(config.keyRootDir, { recursive: true });

  return config;
}

export { projectRootDirV4 };
