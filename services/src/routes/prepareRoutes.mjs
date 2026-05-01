import { Router } from "express";
import { z } from "zod";
import { normalizeProductIdV4, toBytes32HexV4 } from "../core/hashCore.mjs";

/*
 * V4 metadata/trace preparation routes.
 * Notes:
 * - The frontend submits business JSON here.
 * - The backend stores the content in object storage, computes hashes, writes the database entry, and returns a public URI.
 */

const metadataSchemaV4 = z.object({
  productId: z.string().trim().min(1),
  manufacturerAddress: z.string().trim().min(1),
  metadata: z.record(z.string(), z.unknown())
});

const traceSchemaV4 = z.object({
  productId: z.string().trim().min(1),
  tracePayload: z.record(z.string(), z.unknown())
});

function normalizeBaseUrlPrefixV4(input) {
  return String(input || "").trim().replace(/\/+$/, "");
}

export function buildTrustedStorageProxyTargetUrlV4(rawUrl, config) {
  const candidate = String(rawUrl || "").trim();
  if (!candidate) {
    const error = new Error("Missing url query parameter.");
    error.statusCode = 400;
    throw error;
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(candidate);
  } catch {
    const error = new Error("Invalid storage url.");
    error.statusCode = 400;
    throw error;
  }

  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    const error = new Error("Storage proxy only supports http(s) urls.");
    error.statusCode = 400;
    throw error;
  }

  const trustedPrefixes = [
    normalizeBaseUrlPrefixV4(config?.storagePublicBaseUrl),
    `${normalizeBaseUrlPrefixV4(config?.publicBaseUrl)}/v4/storage`
  ].filter(Boolean);

  const matchedPrefix = trustedPrefixes.find((prefix) => candidate === prefix || candidate.startsWith(`${prefix}/`) || candidate.startsWith(`${prefix}?`));
  if (!matchedPrefix) {
    const error = new Error("Storage proxy only allows configured public storage urls.");
    error.statusCode = 403;
    throw error;
  }

  return parsedUrl.toString();
}

export function createPrepareRouterV4({ config, storage, database, requireAdminV4 = (_req, _res, next) => next() }) {
  const router = Router();

  router.post("/v4/metadata/prepare", requireAdminV4, async (req, res, next) => {
    let savedObject;
    try {
      const payload = metadataSchemaV4.parse(req.body);
      const now = new Date().toISOString();
      const normalizedProductId = normalizeProductIdV4(payload.productId);
      savedObject = await storage.saveJsonObjectV4({
        objectType: "metadata",
        productId: payload.productId,
        payload: {
          ...payload.metadata,
          productIdRaw: payload.productId,
          productIdNormalized: normalizedProductId,
          manufacturerAddress: payload.manufacturerAddress,
          preparedAt: now
        }
      });

      await database.withTransactionV4(async () => {
        await database.insertObjectRecordV4({
          id: savedObject.objectId,
          objectType: "metadata",
          productIdRaw: payload.productId,
          productIdNormalized: normalizedProductId,
          ownerAddress: payload.manufacturerAddress,
          objectUri: savedObject.objectUri,
          contentHash: toBytes32HexV4(savedObject.digestHex),
          digestHex: savedObject.digestHex,
          storagePath: savedObject.storagePath,
          fileName: savedObject.objectId,
          mimeType: savedObject.mimeType,
          metadataJson: payload.metadata,
          createdAt: now
        });
      });

      res.json({
        metadataURI: savedObject.objectUri,
        metadataHash: toBytes32HexV4(savedObject.digestHex),
        cid: savedObject.objectId,
        storageMode: `${storage.driver}-object-storage-v4`
      });
    } catch (error) {
      if (savedObject) {
        await storage.deleteObjectByLocationV4(savedObject);
      }
      next(error);
    }
  });

  router.post("/v4/trace/prepare", requireAdminV4, async (req, res, next) => {
    let savedObject;
    try {
      const payload = traceSchemaV4.parse(req.body);
      const now = new Date().toISOString();
      const normalizedProductId = normalizeProductIdV4(payload.productId);
      savedObject = await storage.saveJsonObjectV4({
        objectType: "trace",
        productId: payload.productId,
        payload: {
          ...payload.tracePayload,
          productIdRaw: payload.productId,
          productIdNormalized: normalizedProductId,
          preparedAt: now
        }
      });

      await database.withTransactionV4(async () => {
        await database.insertObjectRecordV4({
          id: savedObject.objectId,
          objectType: "trace",
          productIdRaw: payload.productId,
          productIdNormalized: normalizedProductId,
          ownerAddress: null,
          objectUri: savedObject.objectUri,
          contentHash: toBytes32HexV4(savedObject.digestHex),
          digestHex: savedObject.digestHex,
          storagePath: savedObject.storagePath,
          fileName: savedObject.objectId,
          mimeType: savedObject.mimeType,
          metadataJson: payload.tracePayload,
          createdAt: now
        });
      });

      res.json({
        recordURI: savedObject.objectUri,
        recordHash: toBytes32HexV4(savedObject.digestHex),
        cid: savedObject.objectId,
        storageMode: `${storage.driver}-object-storage-v4`
      });
    } catch (error) {
      if (savedObject) {
        await storage.deleteObjectByLocationV4(savedObject);
      }
      next(error);
    }
  });

  router.get("/v4/storage/:objectType/:objectId", async (req, res, next) => {
    try {
      if (!storage.canServeLocallyV4()) {
        const objectRecord = await database.getObjectRecordByIdV4(req.params.objectId);
        if (!objectRecord?.object_uri) {
          res.status(404).json({ message: "Object not found" });
          return;
        }
        res.redirect(302, objectRecord.object_uri);
        return;
      }
      const filePath = storage.resolveObjectFilePathV4(req.params.objectType, req.params.objectId);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.attachment(req.params.objectId);
      res.sendFile(filePath);
    } catch (error) {
      next(error);
    }
  });

  router.get("/v4/storage/proxy", async (req, res, next) => {
    try {
      const targetUrl = buildTrustedStorageProxyTargetUrlV4(req.query.url, config);
      const upstreamResponse = await fetch(targetUrl, {
        headers: {
          accept: "application/json, text/plain;q=0.9, */*;q=0.8"
        }
      });

      if (!upstreamResponse.ok) {
        res.status(upstreamResponse.status).json({
          message: `Upstream storage responded with ${upstreamResponse.status}.`
        });
        return;
      }

      const contentType = upstreamResponse.headers.get("content-type") || "application/octet-stream";
      const cacheControl = upstreamResponse.headers.get("cache-control");
      const lastModified = upstreamResponse.headers.get("last-modified");
      const etag = upstreamResponse.headers.get("etag");
      const bodyBuffer = Buffer.from(await upstreamResponse.arrayBuffer());

      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Type", contentType);
      res.setHeader("Content-Length", String(bodyBuffer.length));
      if (cacheControl) {
        res.setHeader("Cache-Control", cacheControl);
      } else {
        res.setHeader("Cache-Control", "public, max-age=60");
      }
      if (lastModified) {
        res.setHeader("Last-Modified", lastModified);
      }
      if (etag) {
        res.setHeader("ETag", etag);
      }
      res.status(200).send(bodyBuffer);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
