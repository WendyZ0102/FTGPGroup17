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

export async function verifyMetadataIntegrityFromUrlV4(
  metadataUrl: string,
  expectedHash: string
): Promise<MetadataIntegrityResultV4> {
  const response = await fetch(metadataUrl, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Metadata fetch failed: ${response.status}`);
  }

  const rawText = await response.text();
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
    fetchedAt: new Date().toISOString()
  };
}
