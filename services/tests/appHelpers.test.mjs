import test from "node:test";
import assert from "node:assert/strict";
import { isAdminRequestAuthorizedV4, isRequestOriginAllowedV4 } from "../src/app.mjs";
import { createConfigV4 } from "../src/config.mjs";
import { buildTrustedStorageProxyTargetUrlV4 } from "../src/routes/prepareRoutes.mjs";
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

test("isRequestOriginAllowedV4 supports exact and wildcard origins for hosted frontends", () => {
  assert.equal(
    isRequestOriginAllowedV4("https://dpp-group17.vercel.app", [
      "https://dpp-group17.vercel.app"
    ]),
    true
  );

  assert.equal(
    isRequestOriginAllowedV4("https://dpp-group17-git-feature-branch.vercel.app", [
      "https://dpp-group17-*.vercel.app"
    ]),
    true
  );

  assert.equal(
    isRequestOriginAllowedV4("https://malicious.example.com", [
      "https://dpp-group17-*.vercel.app"
    ]),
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

test("createConfigV4 accepts postgres database driver and s3 object storage config", () => {
  const originalEnv = {
    PUBLIC_BASE_URL: process.env.PUBLIC_BASE_URL,
    DATABASE_DRIVER: process.env.DATABASE_DRIVER,
    DATABASE_URL: process.env.DATABASE_URL,
    STORAGE_DRIVER: process.env.STORAGE_DRIVER,
    STORAGE_ENDPOINT: process.env.STORAGE_ENDPOINT,
    STORAGE_REGION: process.env.STORAGE_REGION,
    STORAGE_BUCKET: process.env.STORAGE_BUCKET,
    STORAGE_ACCESS_KEY_ID: process.env.STORAGE_ACCESS_KEY_ID,
    STORAGE_SECRET_ACCESS_KEY: process.env.STORAGE_SECRET_ACCESS_KEY,
    STORAGE_PUBLIC_BASE_URL: process.env.STORAGE_PUBLIC_BASE_URL,
    ALLOWED_ORIGIN: process.env.ALLOWED_ORIGIN
  };

  try {
    process.env.PUBLIC_BASE_URL = "https://render.example.com";
    process.env.DATABASE_DRIVER = "postgres";
    process.env.DATABASE_URL = "postgresql://demo:demo@localhost:5432/demo?sslmode=require";
    process.env.STORAGE_DRIVER = "s3";
    process.env.STORAGE_ENDPOINT = "https://example.r2.cloudflarestorage.com";
    process.env.STORAGE_REGION = "auto";
    process.env.STORAGE_BUCKET = "demo-bucket";
    process.env.STORAGE_ACCESS_KEY_ID = "demo-key";
    process.env.STORAGE_SECRET_ACCESS_KEY = "demo-secret";
    process.env.STORAGE_PUBLIC_BASE_URL = "https://pub.example.com";
    process.env.ALLOWED_ORIGIN = "https://dpp-group17.vercel.app";

    const config = createConfigV4();
    assert.equal(config.databaseDriver, "postgres");
    assert.equal(config.storageDriver, "s3");
    assert.equal(config.databaseUrl.includes("postgresql://"), true);
    assert.equal(config.storageBucket, "demo-bucket");
  } finally {
    if (originalEnv.PUBLIC_BASE_URL == null) delete process.env.PUBLIC_BASE_URL;
    else process.env.PUBLIC_BASE_URL = originalEnv.PUBLIC_BASE_URL;

    if (originalEnv.DATABASE_DRIVER == null) delete process.env.DATABASE_DRIVER;
    else process.env.DATABASE_DRIVER = originalEnv.DATABASE_DRIVER;

    if (originalEnv.DATABASE_URL == null) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = originalEnv.DATABASE_URL;

    if (originalEnv.STORAGE_DRIVER == null) delete process.env.STORAGE_DRIVER;
    else process.env.STORAGE_DRIVER = originalEnv.STORAGE_DRIVER;

    if (originalEnv.STORAGE_ENDPOINT == null) delete process.env.STORAGE_ENDPOINT;
    else process.env.STORAGE_ENDPOINT = originalEnv.STORAGE_ENDPOINT;

    if (originalEnv.STORAGE_REGION == null) delete process.env.STORAGE_REGION;
    else process.env.STORAGE_REGION = originalEnv.STORAGE_REGION;

    if (originalEnv.STORAGE_BUCKET == null) delete process.env.STORAGE_BUCKET;
    else process.env.STORAGE_BUCKET = originalEnv.STORAGE_BUCKET;

    if (originalEnv.STORAGE_ACCESS_KEY_ID == null) delete process.env.STORAGE_ACCESS_KEY_ID;
    else process.env.STORAGE_ACCESS_KEY_ID = originalEnv.STORAGE_ACCESS_KEY_ID;

    if (originalEnv.STORAGE_SECRET_ACCESS_KEY == null) delete process.env.STORAGE_SECRET_ACCESS_KEY;
    else process.env.STORAGE_SECRET_ACCESS_KEY = originalEnv.STORAGE_SECRET_ACCESS_KEY;

    if (originalEnv.STORAGE_PUBLIC_BASE_URL == null) delete process.env.STORAGE_PUBLIC_BASE_URL;
    else process.env.STORAGE_PUBLIC_BASE_URL = originalEnv.STORAGE_PUBLIC_BASE_URL;

    if (originalEnv.ALLOWED_ORIGIN == null) delete process.env.ALLOWED_ORIGIN;
    else process.env.ALLOWED_ORIGIN = originalEnv.ALLOWED_ORIGIN;
  }
});

test("buildTrustedStorageProxyTargetUrlV4 only accepts configured storage prefixes", () => {
  const config = {
    publicBaseUrl: "https://ftgp2526-group17.onrender.com",
    storagePublicBaseUrl: "https://pub-59972b7ca44949c3a38d5d65914a1243.r2.dev"
  };

  assert.equal(
    buildTrustedStorageProxyTargetUrlV4(
      "https://pub-59972b7ca44949c3a38d5d65914a1243.r2.dev/production/v4/metadata/demo.json",
      config
    ),
    "https://pub-59972b7ca44949c3a38d5d65914a1243.r2.dev/production/v4/metadata/demo.json"
  );

  assert.equal(
    buildTrustedStorageProxyTargetUrlV4(
      "https://ftgp2526-group17.onrender.com/v4/storage/metadata/demo.json",
      config
    ),
    "https://ftgp2526-group17.onrender.com/v4/storage/metadata/demo.json"
  );

  assert.throws(
    () => buildTrustedStorageProxyTargetUrlV4("https://example.com/demo.json", config),
    /configured public storage urls/
  );
});
