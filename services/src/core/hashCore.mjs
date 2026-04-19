import crypto from "node:crypto";
import path from "node:path";
import { id, isHexString } from "ethers";

/*
 * V4 hashing and identifier core utilities.
 * Notes:
 * - This layer stays pure and function-based to make testing and reuse easier.
 * - Backend metadata, trace, and evidence all rely on the stable serialization and hashing logic here.
 */

export function stableStringifyV4(input) {
  if (input === null || typeof input !== "object") {
    return JSON.stringify(input);
  }

  if (Array.isArray(input)) {
    return `[${input.map((item) => stableStringifyV4(item)).join(",")}]`;
  }

  const sourceObject = input;
  const sortedKeys = Object.keys(sourceObject).sort();
  const body = sortedKeys
    .map((key) => `${JSON.stringify(key)}:${stableStringifyV4(sourceObject[key])}`)
    .join(",");
  return `{${body}}`;
}

export function sha256HexV4(content) {
  return crypto.createHash("sha256").update(content).digest("hex");
}

export function sha256BufferHexV4(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

export function toBytes32HexV4(digestHex) {
  return `0x${digestHex}`;
}

export function normalizeProductIdV4(input) {
  return isHexString(input, 32) ? input : id(input);
}

export function slugifyIdentifierV4(input) {
  return String(input || "unknown")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "unknown";
}

export function sanitizeFileNameV4(input) {
  const baseName = path.basename(String(input || "file"));
  return baseName.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 96) || "file";
}

export function deriveObjectIdV4({ objectType, productId, digestHex, extension = "json" }) {
  const slug = slugifyIdentifierV4(productId || objectType);
  const normalizedExtension = extension.replace(/^\./, "") || "bin";
  return `${objectType}-${slug}-${digestHex.slice(0, 20)}.${normalizedExtension}`;
}

export function normalizeValueForJsonV4(input) {
  if (typeof input === "bigint") {
    return input.toString();
  }

  if (Array.isArray(input)) {
    return input.map((item) => normalizeValueForJsonV4(item));
  }

  if (input && typeof input === "object") {
    const entries = Object.entries(input).filter(([key]) => Number.isNaN(Number(key)));
    return Object.fromEntries(entries.map(([key, value]) => [key, normalizeValueForJsonV4(value)]));
  }

  return input;
}
