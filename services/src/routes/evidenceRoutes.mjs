import { Router } from "express";
import fs from "node:fs";
import multer from "multer";
import { z } from "zod";
import { createEvidenceManifestV4 } from "../signing/evidenceSigner.mjs";
import { normalizeProductIdV4, toBytes32HexV4 } from "../core/hashCore.mjs";

/*
 * V4 evidence routes.
 * Notes:
 * - This handles uploading evidence files, generating evidence URI/hash values, and attaching signatures.
 * - The frontend evidence page can consume the response directly and then write the URI/hash on-chain.
 */

const uploadMiddlewareV4 = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024
  }
});

const verifySchemaV4 = z.object({
  recordId: z.string().trim().optional(),
  manifest: z.record(z.string(), z.unknown()).optional(),
  signatureBase64: z.string().trim().optional(),
  publicKeyPem: z.string().trim().optional()
});

export function createEvidenceRouterV4({ storage, database, evidenceSigner, requireAdminV4 = (_req, _res, next) => next() }) {
  const router = Router();

  router.post("/v4/evidence/upload", requireAdminV4, uploadMiddlewareV4.single("file"), async (req, res, next) => {
    let savedFile;
    try {
      if (!req.file) {
        throw new Error("An evidence file must be uploaded.");
      }

      const productIdRaw = String(req.body.productId || "").trim();
      const productIdNormalized = productIdRaw ? normalizeProductIdV4(productIdRaw) : null;
      const operatorAddress = String(req.body.operatorAddress || "").trim() || null;
      const uploadedAt = new Date().toISOString();

      savedFile = storage.saveBinaryObjectV4({
        objectType: "evidence",
        productId: productIdRaw || "evidence",
        buffer: req.file.buffer,
        originalFileName: req.file.originalname,
        mimeType: req.file.mimetype
      });

      const manifest = createEvidenceManifestV4({
        productIdRaw,
        productIdNormalized,
        operatorAddress,
        evidenceUri: savedFile.objectUri,
        evidenceHash: toBytes32HexV4(savedFile.digestHex),
        fileName: savedFile.fileName,
        mimeType: savedFile.mimeType,
        fileSize: req.file.size,
        uploadedAt
      });

      const signedManifest = evidenceSigner.signEvidenceManifestV4(manifest);
      const recordId = `evidence-${savedFile.objectId}`;
      const evidenceRecord = database.withTransactionV4(() => {
        const objectRecord = database.insertObjectRecordV4({
          id: savedFile.objectId,
          objectType: "evidence",
          productIdRaw,
          productIdNormalized,
          ownerAddress: operatorAddress,
          objectUri: savedFile.objectUri,
          contentHash: toBytes32HexV4(savedFile.digestHex),
          digestHex: savedFile.digestHex,
          storagePath: savedFile.storagePath,
          fileName: savedFile.fileName,
          mimeType: savedFile.mimeType,
          metadataJson: {
            fileSize: req.file.size,
            fieldName: req.file.fieldname
          },
          createdAt: uploadedAt
        });

        return database.insertEvidenceRecordV4({
          id: recordId,
          productIdRaw,
          productIdNormalized,
          objectRecordId: objectRecord.id,
          evidenceUri: savedFile.objectUri,
          evidenceHash: toBytes32HexV4(savedFile.digestHex),
          manifest,
          signatureBase64: signedManifest.signatureBase64,
          publicKeyPem: signedManifest.publicKeyPem,
          algorithm: signedManifest.algorithm,
          createdAt: uploadedAt
        });
      });

      res.json({
        recordId,
        evidenceURI: savedFile.objectUri,
        evidenceHash: toBytes32HexV4(savedFile.digestHex),
        fileName: savedFile.fileName,
        mimeType: savedFile.mimeType,
        signatureBase64: signedManifest.signatureBase64,
        publicKeyPem: signedManifest.publicKeyPem,
        manifest,
        verifyEndpoint: "/v4/evidence/verify",
        stored: evidenceRecord != null
      });
    } catch (error) {
      if (savedFile?.storagePath && fs.existsSync(savedFile.storagePath)) {
        fs.unlinkSync(savedFile.storagePath);
      }
      next(error);
    }
  });

  router.post("/v4/evidence/verify", async (req, res, next) => {
    try {
      const payload = verifySchemaV4.parse(req.body);
      let manifest = payload.manifest || null;
      let signatureBase64 = payload.signatureBase64 || null;
      let publicKeyPem = payload.publicKeyPem || null;

      if (payload.recordId) {
        const existingRecord = await database.getEvidenceRecordByIdV4(payload.recordId);
        if (!existingRecord) {
          res.status(404).json({ message: "The specified evidence record was not found." });
          return;
        }
        manifest = existingRecord.manifest_json;
        signatureBase64 = existingRecord.signature_base64;
        publicKeyPem = existingRecord.public_key_pem;
      }

      if (!manifest || !signatureBase64 || !publicKeyPem) {
        throw new Error("To verify a signature, provide `manifest`, `signatureBase64`, and `publicKeyPem`, or provide `recordId` directly.");
      }

      const result = evidenceSigner.verifyEvidenceManifestV4({ manifest, signatureBase64, publicKeyPem });
      res.json({
        valid: result.isValid,
        manifestHash: result.manifestHash,
        verifiedAt: new Date().toISOString()
      });
    } catch (error) {
      next(error);
    }
  });

  router.get("/v4/evidence/:recordId", async (req, res, next) => {
    try {
      const record = await database.getEvidenceRecordByIdV4(req.params.recordId);
      if (!record) {
        res.status(404).json({ message: "Evidence record does not exist" });
        return;
      }
      res.json(record);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
