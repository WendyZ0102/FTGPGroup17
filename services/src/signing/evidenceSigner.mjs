import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { sha256HexV4, stableStringifyV4 } from "../core/hashCore.mjs";

/*
 * V4 evidence signer.
 * Notes:
 * - This module generates or loads the local Ed25519 key pair.
 * - Uploaded evidence is turned into a manifest and signed here.
 * - That gives off-chain evidence verifiable signature integrity in addition to a hash.
 */

export function createEvidenceSignerV4({ keyRootDir }) {
  const privateKeyPath = path.resolve(keyRootDir, "evidencePrivateKeyV4.pem");
  const publicKeyPath = path.resolve(keyRootDir, "evidencePublicKeyV4.pem");

  fs.mkdirSync(keyRootDir, { recursive: true });

  if (!fs.existsSync(privateKeyPath) || !fs.existsSync(publicKeyPath)) {
    const { privateKey, publicKey } = crypto.generateKeyPairSync("ed25519");
    fs.writeFileSync(
      privateKeyPath,
      privateKey.export({ type: "pkcs8", format: "pem" }),
      "utf8"
    );
    fs.writeFileSync(
      publicKeyPath,
      publicKey.export({ type: "spki", format: "pem" }),
      "utf8"
    );
  }

  const privateKeyPem = fs.readFileSync(privateKeyPath, "utf8");
  const publicKeyPem = fs.readFileSync(publicKeyPath, "utf8");
  const privateKey = crypto.createPrivateKey(privateKeyPem);
  const publicKey = crypto.createPublicKey(publicKeyPem);

  return {
    getPublicKeyPemV4() {
      return publicKeyPem;
    },

    signEvidenceManifestV4(manifest) {
      const canonicalManifest = stableStringifyV4(manifest);
      const signatureBase64 = crypto.sign(null, Buffer.from(canonicalManifest), privateKey).toString("base64");
      return {
        algorithm: "ed25519",
        canonicalManifest,
        manifestHash: sha256HexV4(canonicalManifest),
        signatureBase64,
        publicKeyPem
      };
    },

    verifyEvidenceManifestV4({ manifest, signatureBase64, publicKeyPem: inputPublicKeyPem = publicKeyPem }) {
      const canonicalManifest = stableStringifyV4(manifest);
      const isValid = crypto.verify(
        null,
        Buffer.from(canonicalManifest),
        crypto.createPublicKey(inputPublicKeyPem),
        Buffer.from(signatureBase64, "base64")
      );

      return {
        isValid,
        manifestHash: sha256HexV4(canonicalManifest),
        canonicalManifest
      };
    }
  };
}

export function createEvidenceManifestV4({
  productIdRaw,
  productIdNormalized,
  operatorAddress,
  evidenceUri,
  evidenceHash,
  fileName,
  mimeType,
  fileSize,
  uploadedAt
}) {
  return {
    version: "v4",
    productIdRaw,
    productIdNormalized,
    operatorAddress,
    evidenceUri,
    evidenceHash,
    fileName,
    mimeType,
    fileSize,
    uploadedAt
  };
}
