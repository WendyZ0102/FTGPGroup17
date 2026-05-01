import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";

/*
 * Shared env loader for the backend.
 * Notes:
 * - We keep the project-level demo env files optional, but when they exist they should be loaded automatically.
 * - This avoids the backend silently running with `INDEXER_ENABLED=false` just because the user launched it from a fresh checkout.
 */

export function loadServiceEnvironmentV4({ serviceRootDir }) {
  const projectRootDir = path.resolve(serviceRootDir, "..");
  const isProductionRuntime = String(process.env.APP_ENV || process.env.NODE_ENV || "").toLowerCase() === "production";
  const envPaths = [
    // Keep the demo example out of production so deployed env vars are not overwritten by local defaults.
    ...(isProductionRuntime ? [] : [path.resolve(projectRootDir, "demo.env.example")]),
    path.resolve(projectRootDir, "demo.env.local"),
    path.resolve(projectRootDir, "demo.env"),
    path.resolve(serviceRootDir, ".env.local"),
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

  if (!process.env.PUBLIC_BASE_URL && process.env.PORT) {
    process.env.PUBLIC_BASE_URL = `http://localhost:${process.env.PORT}`;
  }
}
