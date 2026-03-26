import test from "node:test";
import assert from "node:assert/strict";
import { getAldiSeedUrls, listAldiSeedCollections } from "../src/aldi.js";

test("listAldiSeedCollections exposes named crawl collections", () => {
  const collections = listAldiSeedCollections();
  assert.ok(collections.some((entry) => entry.id === "produce"));
  assert.ok(collections.some((entry) => entry.id === "dairy"));
});

test("getAldiSeedUrls deduplicates URLs across requested collections", () => {
  const urls = getAldiSeedUrls(["essentials", "produce"]);
  assert.ok(urls.some((url) => url.includes("/products/25720157-bananas-per-lb")));
  assert.equal(urls.length, new Set(urls).size);
});
