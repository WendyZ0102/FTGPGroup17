import fs from "node:fs";
import path from "node:path";
import {
  deriveObjectIdV4,
  sanitizeFileNameV4,
  sha256BufferHexV4,
  sha256HexV4,
  stableStringifyV4
} from "../core/hashCore.mjs";

/*
 * V4 local object storage layer.
 * Notes:
 * - The current implementation uses the local file system to simulate "real" object storage.
 * - That gives the frontend a real accessible URL instead of just a placeholder string.
 * - If we later connect S3, OSS, or IPFS, only this layer needs to be replaced.
 */

const ALLOWED_OBJECT_TYPES_V4 = new Set(["metadata", "trace", "evidence"]);

export function createLocalObjectStorageV4({ storageRootDir, publicBaseUrl }) {
  fs.mkdirSync(storageRootDir, { recursive: true });

  function ensureObjectDirectoryV4(objectType) {
    if (!ALLOWED_OBJECT_TYPES_V4.has(objectType)) {
      throw new Error(`Unsupported objectType: ${objectType}`);
    }

    const directoryPath = path.resolve(storageRootDir, objectType);
    fs.mkdirSync(directoryPath, { recursive: true });
    return directoryPath;
  }

  function buildObjectUriV4(objectType, objectId) {
    return `${publicBaseUrl}/v4/storage/${objectType}/${encodeURIComponent(objectId)}`;
  }

  function resolveObjectFilePathV4(objectType, objectId) {
    const baseDirectory = ensureObjectDirectoryV4(objectType);
    const absolutePath = path.resolve(baseDirectory, objectId);
    if (!absolutePath.startsWith(baseDirectory)) {
      throw new Error("Invalid object path");
    }
    return absolutePath;
  }

  return {
    saveJsonObjectV4({ objectType, productId, payload }) {
      const canonicalJson = stableStringifyV4(payload);
      const digestHex = sha256HexV4(canonicalJson);
      const objectId = deriveObjectIdV4({ objectType, productId, digestHex, extension: "json" });
      const storagePath = resolveObjectFilePathV4(objectType, objectId);

      if (!fs.existsSync(storagePath)) {
        fs.writeFileSync(storagePath, `${canonicalJson}\n`, "utf8");
      }

      return {
        objectId,
        objectUri: buildObjectUriV4(objectType, objectId),
        storagePath,
        digestHex,
        mimeType: "application/json; charset=utf-8"
      };
    },

    saveBinaryObjectV4({ objectType, productId, buffer, originalFileName, mimeType }) {
      const digestHex = sha256BufferHexV4(buffer);
      const sanitizedName = sanitizeFileNameV4(originalFileName);
      const extension = path.extname(sanitizedName).replace(/^\./, "") || "bin";
      const objectId = deriveObjectIdV4({ objectType, productId, digestHex, extension });
      const storagePath = resolveObjectFilePathV4(objectType, objectId);

      if (!fs.existsSync(storagePath)) {
        fs.writeFileSync(storagePath, buffer);
      }

      return {
        objectId,
        objectUri: buildObjectUriV4(objectType, objectId),
        storagePath,
        digestHex,
        fileName: sanitizedName,
        mimeType: mimeType || "application/octet-stream"
      };
    },

    resolveObjectFilePathV4
  };
}
