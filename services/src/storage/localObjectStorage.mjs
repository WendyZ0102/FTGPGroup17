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
 * - This is a development fallback implementation for file-backed object persistence.
 * - Production deployments should use the S3-compatible driver (for example, Cloudflare R2).
 */

const ALLOWED_OBJECT_TYPES_V4 = new Set(["metadata", "trace", "evidence"]);
const OBJECT_ID_PATTERN_V4 = /^[a-zA-Z0-9._-]{1,200}$/;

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

  function validateObjectIdV4(objectId) {
    const normalizedObjectId = String(objectId || "").trim();
    if (!OBJECT_ID_PATTERN_V4.test(normalizedObjectId)) {
      throw new Error("Invalid object id");
    }
    return normalizedObjectId;
  }

  function resolveObjectFilePathV4(objectType, objectId) {
    const baseDirectory = ensureObjectDirectoryV4(objectType);
    const safeObjectId = validateObjectIdV4(objectId);
    const absolutePath = path.resolve(baseDirectory, safeObjectId);
    const relativePath = path.relative(baseDirectory, absolutePath);
    if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
      throw new Error("Invalid object path");
    }
    return absolutePath;
  }

  return {
    driver: "local",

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
        objectKey: `${objectType}/${objectId}`,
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
        objectKey: `${objectType}/${objectId}`,
        digestHex,
        fileName: sanitizedName,
        mimeType: mimeType || "application/octet-stream"
      };
    },

    deleteObjectByRecordV4(record) {
      if (!record?.storage_path) return;
      if (fs.existsSync(record.storage_path)) {
        fs.unlinkSync(record.storage_path);
      }
    },

    deleteObjectByLocationV4(location) {
      if (!location?.storagePath) return;
      if (fs.existsSync(location.storagePath)) {
        fs.unlinkSync(location.storagePath);
      }
    },

    canServeLocallyV4() {
      return true;
    },

    resolveObjectFilePathV4
  };
}
