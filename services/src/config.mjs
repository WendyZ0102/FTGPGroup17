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
  const databaseDriver = (process.env.DATABASE_DRIVER || "postgres").trim().toLowerCase();
  const databaseUrl = (process.env.DATABASE_URL || "").trim();
  const databaseDirectUrl = (
    process.env.DIRECT_URL ||
    process.env.DATABASE_DIRECT_URL ||
    process.env.DATABASE_URL ||
    ""
  ).trim();
  const storageDriver = (process.env.STORAGE_DRIVER || "s3").trim().toLowerCase();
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
    storageDriver,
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

  if (config.databaseDriver !== "postgres") {
    throw new Error(`DATABASE_DRIVER must be postgres, got: ${config.databaseDriver}`);
  }
  if (config.storageDriver !== "s3") {
    throw new Error(`STORAGE_DRIVER must be s3, got: ${config.storageDriver}`);
  }

  if (!config.databaseUrl) {
    throw new Error("DATABASE_URL is required when DATABASE_DRIVER=postgres");
  }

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

  fs.mkdirSync(config.keyRootDir, { recursive: true });

  return config;
}

export { projectRootDirV4 };
