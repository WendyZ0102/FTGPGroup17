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
  return getOffchainBaseUrlV4().length > 0;
}
