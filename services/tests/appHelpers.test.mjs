import test from "node:test";
import assert from "node:assert/strict";
import { isAdminRequestAuthorizedV4 } from "../src/app.mjs";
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

test("isAdminRequestAuthorizedV4 validates bearer/header/query keys when ADMIN_API_KEY is configured", () => {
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
    true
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
