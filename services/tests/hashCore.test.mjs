import test from "node:test";
import assert from "node:assert/strict";
import { normalizeProductIdV4, sha256HexV4, stableStringifyV4 } from "../src/core/hashCore.mjs";

test("stableStringifyV4 sorts keys so equivalent JSON produces the same output", () => {
  const left = stableStringifyV4({ b: 2, a: 1 });
  const right = stableStringifyV4({ a: 1, b: 2 });
  assert.equal(left, right);
  assert.equal(sha256HexV4(left), sha256HexV4(right));
});

test("normalizeProductIdV4 converts plain text into bytes32", () => {
  const normalized = normalizeProductIdV4("SKU-001");
  assert.equal(normalized.startsWith("0x"), true);
  assert.equal(normalized.length, 66);
});
