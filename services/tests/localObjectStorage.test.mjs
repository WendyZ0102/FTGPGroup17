import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createLocalObjectStorageV4 } from "../src/storage/localObjectStorage.mjs";

test("resolveObjectFilePathV4 rejects path traversal payloads", () => {
  const tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "dpp-storage-v4-"));
  const storage = createLocalObjectStorageV4({
    storageRootDir: tempDirectory,
    publicBaseUrl: "http://localhost:8788"
  });

  assert.throws(
    () => storage.resolveObjectFilePathV4("metadata", "../secrets.txt"),
    /Invalid object id/
  );

  assert.throws(
    () => storage.resolveObjectFilePathV4("metadata", "metadata-foo-123.json/../../etc/passwd"),
    /Invalid object id/
  );
});

test("resolveObjectFilePathV4 keeps valid object ids inside storage root", () => {
  const tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "dpp-storage-v4-"));
  const storage = createLocalObjectStorageV4({
    storageRootDir: tempDirectory,
    publicBaseUrl: "http://localhost:8788"
  });

  const resolvedPath = storage.resolveObjectFilePathV4(
    "metadata",
    "metadata-sku-001-6b3238ab40de3e432a6b.json"
  );

  assert.ok(resolvedPath.startsWith(path.resolve(tempDirectory, "metadata")));
  assert.equal(path.basename(resolvedPath), "metadata-sku-001-6b3238ab40de3e432a6b.json");
});
