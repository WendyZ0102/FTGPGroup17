/*
 * V4 runtime configuration.
 * Notes:
 * - Environment variables are preferred by default.
 * - If local development is not configured, the code falls back to `http://localhost:8788` to simplify backend integration.
 */

export function getOffchainBaseUrlV4(): string {
  const envValue = process.env.NEXT_PUBLIC_OFFCHAIN_BASE_URL?.trim();
  if (envValue) {
    return envValue.replace(/\/$/, "");
  }

  return "http://localhost:8788";
}

export function isOffchainEnabledV4(): boolean {
  const envValue = process.env.NEXT_PUBLIC_OFFCHAIN_ENABLED?.trim().toLowerCase();
  if (envValue == null || envValue === "") {
    return true;
  }

  return !["0", "false", "no", "off"].includes(envValue);
}

function getTrimmedEnvAddressV4(value: string | undefined): string {
  return value?.trim() || "";
}

export function getDefaultCoreContractAddressV4(): string {
  return getTrimmedEnvAddressV4(process.env.NEXT_PUBLIC_CORE_CONTRACT_ADDRESS);
}

export function getDefaultEscrowContractAddressV4(): string {
  return getTrimmedEnvAddressV4(process.env.NEXT_PUBLIC_ESCROW_CONTRACT_ADDRESS);
}

export function getDefaultInvestmentContractAddressV4(): string {
  return getTrimmedEnvAddressV4(process.env.NEXT_PUBLIC_INVESTMENT_CONTRACT_ADDRESS);
}

export const ADMIN_API_KEY_STORAGE_KEY_V4 = "dpp_v4_admin_api_key";

export function getStoredAdminApiKeyV4(): string {
  if (typeof window === "undefined") {
    return "";
  }

  return window.localStorage.getItem(ADMIN_API_KEY_STORAGE_KEY_V4)?.trim() || "";
}

export function setStoredAdminApiKeyV4(value: string): void {
  if (typeof window === "undefined") {
    return;
  }

  const trimmedValue = value.trim();
  if (trimmedValue) {
    window.localStorage.setItem(ADMIN_API_KEY_STORAGE_KEY_V4, trimmedValue);
  } else {
    window.localStorage.removeItem(ADMIN_API_KEY_STORAGE_KEY_V4);
  }
}
