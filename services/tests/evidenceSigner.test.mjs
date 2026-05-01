import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createEvidenceManifestV4, createEvidenceSignerV4 } from "../src/signing/evidenceSigner.mjs";

test("evidenceSignerV4 can sign and verify correctly", () => {
  const tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "dpp-evidence-v4-"));
  const signer = createEvidenceSignerV4({ keyRootDir: tempDirectory });
  const manifest = createEvidenceManifestV4({
    productIdRaw: "SKU-001",
    productIdNormalized: "0x1234",
    operatorAddress: "0xabc",
    evidenceUri: "https://render.example.com/v4/storage/evidence/demo.bin",
    evidenceHash: "0xdeadbeef",
    fileName: "demo.pdf",
    mimeType: "application/pdf",
    fileSize: 123,
    uploadedAt: new Date("2026-04-19T00:00:00.000Z").toISOString()
  });

  const signed = signer.signEvidenceManifestV4(manifest);
  const verified = signer.verifyEvidenceManifestV4({
    manifest,
    signatureBase64: signed.signatureBase64,
    publicKeyPem: signed.publicKeyPem
  });

  assert.equal(verified.isValid, true);

  const tampered = signer.verifyEvidenceManifestV4({
    manifest: { ...manifest, fileSize: 456 },
    signatureBase64: signed.signatureBase64,
    publicKeyPem: signed.publicKeyPem
  });

  assert.equal(tampered.isValid, false);
});
