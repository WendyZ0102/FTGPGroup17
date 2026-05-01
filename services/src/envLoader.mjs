import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";

/*
 * Shared env loader for the backend.
 * Notes:
 * - This repository no longer auto-loads local override env files.
 * - Hosted env files and platform environment variables are the only supported sources.
 */

export function loadServiceEnvironmentV4({ serviceRootDir }) {
  const runtimeEnv = String(process.env.APP_ENV || process.env.NODE_ENV || "development").toLowerCase();
  const envPaths = [
    path.resolve(serviceRootDir, `.env.${runtimeEnv}`),
    path.resolve(serviceRootDir, ".env")
  ];

  for (const envPath of envPaths) {
    if (fs.existsSync(envPath)) {
      const parsed = dotenv.parse(fs.readFileSync(envPath));
      for (const [key, value] of Object.entries(parsed)) {
        if (value !== "") {
          process.env[key] = value;
        }
      }
    }
  }

  if (!process.env.INDEXER_RPC_URL && process.env.SEPOLIA_RPC_URL) {
    process.env.INDEXER_RPC_URL = process.env.SEPOLIA_RPC_URL;
  }

  if (!process.env.INDEXER_CORE_CONTRACT_ADDRESS && process.env.CORE_CONTRACT_ADDRESS) {
    process.env.INDEXER_CORE_CONTRACT_ADDRESS = process.env.CORE_CONTRACT_ADDRESS;
  }

  if (!process.env.INDEXER_ESCROW_CONTRACT_ADDRESS && process.env.ESCROW_CONTRACT_ADDRESS) {
    process.env.INDEXER_ESCROW_CONTRACT_ADDRESS = process.env.ESCROW_CONTRACT_ADDRESS;
  }

  if (!process.env.INDEXER_INVESTMENT_CONTRACT_ADDRESS && process.env.INVESTMENT_CONTRACT_ADDRESS) {
    process.env.INDEXER_INVESTMENT_CONTRACT_ADDRESS = process.env.INVESTMENT_CONTRACT_ADDRESS;
  }

  if (!process.env.INDEXER_START_BLOCK && process.env.SEPOLIA_START_BLOCK) {
    process.env.INDEXER_START_BLOCK = process.env.SEPOLIA_START_BLOCK;
  }
}
