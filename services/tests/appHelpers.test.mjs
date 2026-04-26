import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { isAdminRequestAuthorizedV4 } from "../src/app.mjs";
import { createConfigV4 } from "../src/config.mjs";
import { buildTimelineQueryContextV4 } from "../src/routes/timelineRoutes.mjs";

test("isAdminRequestAuthorizedV4 allows all requests when ADMIN_API_KEY is not configured", () => {
  assert.equal(
    isAdminRequestAuthorizedV4({
      adminApiKey: "",
      authorizationHeader: "",
      adminKeyHeader: "",
      adminKeyQuery: ""
    }),
    true
  );
});

test("isAdminRequestAuthorizedV4 validates bearer/header keys when ADMIN_API_KEY is configured", () => {
  const adminApiKey = "top-secret";

  assert.equal(
    isAdminRequestAuthorizedV4({
      adminApiKey,
      authorizationHeader: "",
      adminKeyHeader: "",
      adminKeyQuery: ""
    }),
    false
  );

  assert.equal(
    isAdminRequestAuthorizedV4({
      adminApiKey,
      authorizationHeader: "Bearer top-secret",
      adminKeyHeader: "",
      adminKeyQuery: ""
    }),
    true
  );

  assert.equal(
    isAdminRequestAuthorizedV4({
      adminApiKey,
      authorizationHeader: "",
      adminKeyHeader: "top-secret",
      adminKeyQuery: ""
    }),
    true
  );

  assert.equal(
    isAdminRequestAuthorizedV4({
      adminApiKey,
      authorizationHeader: "",
      adminKeyHeader: "",
      adminKeyQuery: "top-secret"
    }),
    false
  );
});

test("buildTimelineQueryContextV4 uses configured contracts by default and query override when provided", () => {
  const config = {
    indexerCoreContractAddress: "0xCoreAddress",
    indexerEscrowContractAddress: "0xEscrowAddress",
    indexerInvestmentContractAddress: "0xInvestmentAddress",
    indexerContractAddress: ""
  };

  const defaultContext = buildTimelineQueryContextV4({
    config,
    query: {}
  });
  assert.deepEqual(defaultContext, {
    chainId: null,
    contractAddresses: ["0xcoreaddress", "0xescrowaddress", "0xinvestmentaddress"]
  });

  const overriddenContext = buildTimelineQueryContextV4({
    config,
    query: {
      chainId: "11155111",
      contractAddress: "0xAAA, 0xBBB"
    }
  });
  assert.deepEqual(overriddenContext, {
    chainId: 11155111,
    contractAddresses: ["0xaaa", "0xbbb"]
  });
});

test("createConfigV4 normalizes legacy postgres DATABASE_DRIVER to sqlite", () => {
  const originalEnv = {
    DATABASE_DRIVER: process.env.DATABASE_DRIVER,
    DATABASE_FILE_PATH: process.env.DATABASE_FILE_PATH,
    STORAGE_ROOT_DIR: process.env.STORAGE_ROOT_DIR,
    ALLOWED_ORIGIN: process.env.ALLOWED_ORIGIN
  };

  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "dpp-config-v4-"));

  try {
    process.env.DATABASE_DRIVER = "postgres";
    process.env.DATABASE_FILE_PATH = path.join(tempRoot, "legacy.sqlite");
    process.env.STORAGE_ROOT_DIR = path.join(tempRoot, "storage");
    process.env.ALLOWED_ORIGIN = "http://localhost:3000";

    const config = createConfigV4();
    assert.equal(config.databaseDriver, "sqlite");
    assert.equal(path.resolve(config.databaseFilePath), path.resolve(tempRoot, "legacy.sqlite"));
  } finally {
    if (originalEnv.DATABASE_DRIVER == null) delete process.env.DATABASE_DRIVER;
    else process.env.DATABASE_DRIVER = originalEnv.DATABASE_DRIVER;

    if (originalEnv.DATABASE_FILE_PATH == null) delete process.env.DATABASE_FILE_PATH;
    else process.env.DATABASE_FILE_PATH = originalEnv.DATABASE_FILE_PATH;

    if (originalEnv.STORAGE_ROOT_DIR == null) delete process.env.STORAGE_ROOT_DIR;
    else process.env.STORAGE_ROOT_DIR = originalEnv.STORAGE_ROOT_DIR;

    if (originalEnv.ALLOWED_ORIGIN == null) delete process.env.ALLOWED_ORIGIN;
    else process.env.ALLOWED_ORIGIN = originalEnv.ALLOWED_ORIGIN;
  }
});
