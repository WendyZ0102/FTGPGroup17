import path from "node:path";
import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import {
  deriveObjectIdV4,
  sanitizeFileNameV4,
  sha256BufferHexV4,
  sha256HexV4,
  stableStringifyV4
} from "../core/hashCore.mjs";

const ALLOWED_OBJECT_TYPES_V4 = new Set(["metadata", "trace", "evidence"]);

function normalizeObjectTypeV4(objectType) {
  if (!ALLOWED_OBJECT_TYPES_V4.has(objectType)) {
    throw new Error(`Unsupported objectType: ${objectType}`);
  }
  return objectType;
}

function encodeObjectKeyForUrlV4(objectKey) {
  return objectKey
    .split("/")
    .map((item) => encodeURIComponent(item))
    .join("/");
}

export function createS3ObjectStorageV4({
  endpoint,
  region,
  bucket,
  accessKeyId,
  secretAccessKey,
  publicBaseUrl,
  keyPrefix,
  forcePathStyle
}) {
  const normalizedPrefix = String(keyPrefix || "").trim().replace(/^\/+|\/+$/g, "");
  const client = new S3Client({
    region,
    endpoint,
    forcePathStyle: Boolean(forcePathStyle),
    credentials: {
      accessKeyId,
      secretAccessKey
    }
  });

  function buildObjectKeyV4(objectType, objectId) {
    const normalizedType = normalizeObjectTypeV4(objectType);
    const segments = [normalizedPrefix, normalizedType, objectId].filter(Boolean);
    return segments.join("/");
  }

  function buildObjectUriV4(objectKey) {
    return `${publicBaseUrl}/${encodeObjectKeyForUrlV4(objectKey)}`;
  }

  async function putObjectV4({ objectKey, body, contentType, metadata }) {
    await client.send(new PutObjectCommand({
      Bucket: bucket,
      Key: objectKey,
      Body: body,
      ContentType: contentType,
      Metadata: metadata
    }));
  }

  return {
    driver: "s3",

    async saveJsonObjectV4({ objectType, productId, payload }) {
      const canonicalJson = stableStringifyV4(payload);
      const digestHex = sha256HexV4(canonicalJson);
      const objectId = deriveObjectIdV4({ objectType, productId, digestHex, extension: "json" });
      const objectKey = buildObjectKeyV4(objectType, objectId);

      await putObjectV4({
        objectKey,
        body: `${canonicalJson}\n`,
        contentType: "application/json; charset=utf-8",
        metadata: {
          digesthex: digestHex,
          objecttype: objectType
        }
      });

      return {
        objectId,
        objectKey,
        objectUri: buildObjectUriV4(objectKey),
        storagePath: objectKey,
        digestHex,
        mimeType: "application/json; charset=utf-8"
      };
    },

    async saveBinaryObjectV4({ objectType, productId, buffer, originalFileName, mimeType }) {
      const digestHex = sha256BufferHexV4(buffer);
      const sanitizedName = sanitizeFileNameV4(originalFileName);
      const extension = path.extname(sanitizedName).replace(/^\./, "") || "bin";
      const objectId = deriveObjectIdV4({ objectType, productId, digestHex, extension });
      const objectKey = buildObjectKeyV4(objectType, objectId);

      await putObjectV4({
        objectKey,
        body: buffer,
        contentType: mimeType || "application/octet-stream",
        metadata: {
          digesthex: digestHex,
          objecttype: objectType,
          filename: sanitizedName
        }
      });

      return {
        objectId,
        objectKey,
        objectUri: buildObjectUriV4(objectKey),
        storagePath: objectKey,
        digestHex,
        fileName: sanitizedName,
        mimeType: mimeType || "application/octet-stream"
      };
    },

    async deleteObjectByLocationV4(location) {
      const objectKey = location?.objectKey || location?.storagePath;
      if (!objectKey) return;
      await client.send(new DeleteObjectCommand({
        Bucket: bucket,
        Key: objectKey
      }));
    },

    async deleteObjectByRecordV4(record) {
      await this.deleteObjectByLocationV4({
        objectKey: record?.storage_path
      });
    },

    canServeLocallyV4() {
      return false;
    }
  };
}
