/*
 * V4 frontend hashing and verification utilities.
 * Notes:
 * - This layer stays aligned with the stable serialization rules in `services`, ensuring the metadata hash recalculated in the browser can be compared directly with the on-chain value.
 * - That gives the lookup page a true consumer-side verification loop: fetch off-chain metadata, then verify the hash locally.
 */

export interface MetadataIntegrityResultV4 {
  matches: boolean;
  expectedHash: string;
  actualHash: string;
  contentMode: "json" | "text";
  retrievalMode: "direct" | "proxy";
  fetchedAt: string;
}

export function stableStringifyV4(input: unknown): string {
  if (input === null || typeof input !== "object") {
    return JSON.stringify(input);
  }

  if (Array.isArray(input)) {
    return `[${input.map((item) => stableStringifyV4(item)).join(",")}]`;
  }

  const sourceObject = input as Record<string, unknown>;
  const sortedKeys = Object.keys(sourceObject).sort();
  const body = sortedKeys
    .map((key) => `${JSON.stringify(key)}:${stableStringifyV4(sourceObject[key])}`)
    .join(",");
  return `{${body}}`;
}

function stripSingleTrailingNewlineV4(input: string): string {
  return input.replace(/\r?\n$/, "");
}

function bytesToHexV4(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function sha256HexV4(content: string): Promise<string> {
  const encoded = new TextEncoder().encode(content);
  const digest = await window.crypto.subtle.digest("SHA-256", encoded);
  return bytesToHexV4(new Uint8Array(digest));
}

function normalizeBaseUrlV4(input: string | undefined): string {
  return String(input || "").trim().replace(/\/+$/, "");
}

function buildMetadataProxyUrlV4(proxyBaseUrl: string, metadataUrl: string): string {
  const proxyUrl = new URL(`${normalizeBaseUrlV4(proxyBaseUrl)}/v4/storage/proxy`);
  proxyUrl.searchParams.set("url", metadataUrl);
  return proxyUrl.toString();
}

function getFetchErrorMessageV4(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

async function fetchMetadataTextV4(
  metadataUrl: string,
  options: { proxyBaseUrl?: string } = {}
): Promise<{ rawText: string; retrievalMode: "direct" | "proxy" }> {
  try {
    const response = await fetch(metadataUrl, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Metadata fetch failed: ${response.status}`);
    }
    return {
      rawText: await response.text(),
      retrievalMode: "direct"
    };
  } catch (directError: unknown) {
    const normalizedProxyBaseUrl = normalizeBaseUrlV4(options.proxyBaseUrl);
    if (!normalizedProxyBaseUrl) {
      throw directError;
    }

    try {
      const proxyResponse = await fetch(buildMetadataProxyUrlV4(normalizedProxyBaseUrl, metadataUrl), {
        cache: "no-store"
      });
      if (!proxyResponse.ok) {
        throw new Error(`Metadata proxy fetch failed: ${proxyResponse.status}`);
      }
      return {
        rawText: await proxyResponse.text(),
        retrievalMode: "proxy"
      };
    } catch (proxyError: unknown) {
      throw new Error(
        `Metadata fetch failed directly (${getFetchErrorMessageV4(directError, "request blocked")}) and via proxy (${getFetchErrorMessageV4(proxyError, "proxy unavailable")}).`
      );
    }
  }
}

export async function verifyMetadataIntegrityFromUrlV4(
  metadataUrl: string,
  expectedHash: string,
  options: { proxyBaseUrl?: string } = {}
): Promise<MetadataIntegrityResultV4> {
  const { rawText, retrievalMode } = await fetchMetadataTextV4(metadataUrl, options);
  let normalizedContent = stripSingleTrailingNewlineV4(rawText);
  let contentMode: "json" | "text" = "text";

  // Prefer normalized JSON hashing first so the logic matches the backend prepare flow.
  try {
    const parsed = JSON.parse(rawText);
    normalizedContent = stableStringifyV4(parsed);
    contentMode = "json";
  } catch {
    // For manually entered URLs or non-JSON metadata, fall back to plain-text hash comparison.
  }

  const actualHash = `0x${await sha256HexV4(normalizedContent)}`;
  return {
    matches: actualHash.toLowerCase() === expectedHash.toLowerCase(),
    expectedHash,
    actualHash,
    contentMode,
    retrievalMode,
    fetchedAt: new Date().toISOString()
  };
}
