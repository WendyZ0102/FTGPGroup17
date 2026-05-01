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

function normalizeEnvironmentNameV4(rawValue) {
  const normalized = String(rawValue || "").trim().toLowerCase();
  if (!normalized) return "development";
  if (normalized === "prod") return "production";
  if (normalized === "stage") return "staging";
  if (["development", "staging", "production", "test"].includes(normalized)) {
    return normalized;
  }
  return normalized;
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
  const appEnv = normalizeEnvironmentNameV4(process.env.APP_ENV || process.env.NODE_ENV || "development");
  const port = parseNumberEnvV4(process.env.PORT, 8788);
  const publicBaseUrl = (process.env.PUBLIC_BASE_URL || `http://localhost:${port}`).replace(/\/$/, "");
  const inferredDatabaseDriver = process.env.DATABASE_URL ? "postgres" : "sqlite";
  const databaseDriver = (process.env.DATABASE_DRIVER || inferredDatabaseDriver).trim().toLowerCase();
  const databaseUrl = (process.env.DATABASE_URL || "").trim();
  const databaseDirectUrl = (
    process.env.DIRECT_URL ||
    process.env.DATABASE_DIRECT_URL ||
    process.env.DATABASE_URL ||
    ""
  ).trim();
  const databasePathFromEnv = process.env.DATABASE_FILE_PATH;
  const databaseFilePath = resolveProjectPathV4(databasePathFromEnv, "./data/dpp.sqlite");
  const inferredStorageDriver = databaseDriver === "postgres" ? "s3" : "local";
  const storageDriver = (process.env.STORAGE_DRIVER || inferredStorageDriver).trim().toLowerCase();
  const storageRootDir = resolveProjectPathV4(process.env.STORAGE_ROOT_DIR, "./data/storage");
  const storagePublicBaseUrl = (process.env.STORAGE_PUBLIC_BASE_URL || "").trim().replace(/\/$/, "");
  const storageEndpoint = (process.env.STORAGE_ENDPOINT || "").trim().replace(/\/$/, "");
  const storageRegion = (process.env.STORAGE_REGION || "auto").trim();
  const storageBucket = (process.env.STORAGE_BUCKET || "").trim();
  const storageAccessKeyId = (process.env.STORAGE_ACCESS_KEY_ID || "").trim();
  const storageSecretAccessKey = (process.env.STORAGE_SECRET_ACCESS_KEY || "").trim();
  const storagePrefix = (process.env.STORAGE_PREFIX || `${appEnv}/v4`).trim().replace(/^\/+|\/+$/g, "");
  const storageForcePathStyle = parseBooleanEnvV4(process.env.STORAGE_FORCE_PATH_STYLE, true);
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
    appEnv,
    port,
    publicBaseUrl,
    databaseDriver,
    databaseUrl,
    databaseDirectUrl,
    databaseFilePath,
    storageDriver,
    storageRootDir,
    storagePublicBaseUrl,
    storageEndpoint,
    storageRegion,
    storageBucket,
    storageAccessKeyId,
    storageSecretAccessKey,
    storagePrefix,
    storageForcePathStyle,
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

  if (config.databaseDriver !== "postgres" && config.databaseDriver !== "sqlite") {
    throw new Error(`Unsupported DATABASE_DRIVER: ${config.databaseDriver}`);
  }
  if (config.storageDriver !== "s3" && config.storageDriver !== "local") {
    throw new Error(`Unsupported STORAGE_DRIVER: ${config.storageDriver}`);
  }

  if (config.databaseDriver === "postgres" && !config.databaseUrl) {
    throw new Error("DATABASE_URL is required when DATABASE_DRIVER=postgres");
  }

  if (config.storageDriver === "s3") {
    const missingStorageVariables = [
      ["STORAGE_ENDPOINT", config.storageEndpoint],
      ["STORAGE_BUCKET", config.storageBucket],
      ["STORAGE_ACCESS_KEY_ID", config.storageAccessKeyId],
      ["STORAGE_SECRET_ACCESS_KEY", config.storageSecretAccessKey],
      ["STORAGE_PUBLIC_BASE_URL", config.storagePublicBaseUrl]
    ].filter((entry) => !entry[1]);
    if (missingStorageVariables.length > 0) {
      throw new Error(
        `Missing required storage config for STORAGE_DRIVER=s3: ${missingStorageVariables.map((entry) => entry[0]).join(", ")}`
      );
    }
  }

  if (config.databaseDriver === "sqlite") {
    fs.mkdirSync(path.dirname(config.databaseFilePath), { recursive: true });
    migrateLegacyDatabaseFileNameV4({
      configuredPath: config.databaseFilePath,
      explicitPathFromEnv: databasePathFromEnv
    });
  }
  if (config.storageDriver === "local") {
    fs.mkdirSync(config.storageRootDir, { recursive: true });
  }
  fs.mkdirSync(config.keyRootDir, { recursive: true });

  return config;
}

export { projectRootDirV4 };
