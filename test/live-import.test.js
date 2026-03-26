import test from "node:test";
import assert from "node:assert/strict";
import { parseSizeText } from "../src/live-import.js";

test("parseSizeText handles per-lb product sizes", () => {
  const parsed = parseSizeText("per lb");
  assert.equal(parsed.unitQuantity, 1);
  assert.equal(parsed.unitType, "lb");
  assert.equal(parsed.normalizationStatus, "parsed");
});

test("parseSizeText handles common numeric units", () => {
  const parsed = parseSizeText("32 oz");
  assert.equal(parsed.unitQuantity, 32);
  assert.equal(parsed.unitType, "oz");
  assert.equal(parsed.normalizationStatus, "parsed");
});
