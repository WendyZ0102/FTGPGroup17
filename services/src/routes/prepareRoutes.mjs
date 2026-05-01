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

export function createPrepareRouterV4({ storage, database, requireAdminV4 = (_req, _res, next) => next() }) {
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

  return router;
}
