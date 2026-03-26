import test from "node:test";
import assert from "node:assert/strict";
import { searchCachedItems, upsertSourceItems } from "../src/cache.js";

test("upsertSourceItems deduplicates by product URL", () => {
  const cache = {
    sources: {
      aldi: {
        items: [],
        lastSeedAt: null,
        updatedAt: null
      }
    }
  };

  upsertSourceItems(cache, "aldi", [
    { id: "one", productUrl: "https://shop.aldi.us/store/aldi/products/bananas", title: "Bananas" }
  ]);
  upsertSourceItems(cache, "aldi", [
    { id: "two", productUrl: "https://shop.aldi.us/store/aldi/products/bananas", title: "Bananas Organic" }
  ]);

  assert.equal(cache.sources.aldi.items.length, 1);
  assert.equal(cache.sources.aldi.items[0].title, "Bananas Organic");
});

test("searchCachedItems matches against title and category", () => {
  const cache = {
    sources: {
      aldi: {
        items: [
          { title: "Bananas", category: "Fresh Produce", categories: ["Fresh Produce", "Fruit"], brand: "", sizeText: "per lb" },
          { title: "Greek Yogurt", category: "Dairy", categoryGroups: ["Dairy & Eggs"], brand: "Friendly Farms", sizeText: "4 ct" }
        ]
      }
    }
  };

  assert.equal(searchCachedItems(cache, "aldi", "banana").length, 1);
  assert.equal(searchCachedItems(cache, "aldi", "dairy").length, 1);
  assert.equal(searchCachedItems(cache, "aldi", "fruit").length, 1);
  assert.equal(searchCachedItems(cache, "aldi", "").length, 2);
});
