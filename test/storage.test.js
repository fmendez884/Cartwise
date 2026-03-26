import test from "node:test";
import assert from "node:assert/strict";
import {
  buildGroceryState,
  deleteShoppingListEntry,
  loadStore,
  upsertBasketRecommendation,
  upsertBasketRequest,
  upsertRetailer,
  upsertShoppingListEntry,
  upsertStoreItem,
  upsertStoreSource
} from "../src/storage.js";

test("loadStore backfills empty grocery subsystem when missing", async () => {
  const store = await loadStore("/tmp/this-file-should-not-exist-personal-planner.json");

  assert.deepEqual(store.grocery.retailers, []);
  assert.deepEqual(store.grocery.storeSources, []);
  assert.deepEqual(store.grocery.storeItems, []);
  assert.deepEqual(store.grocery.shoppingListEntries, []);
});

test("upsertRetailer and upsertStoreSource keep grocery data separate from planner items", () => {
  const store = {
    items: [],
    grocery: {
      retailers: [],
      storeSources: [],
      storeItems: [],
      shoppingListEntries: [],
      basketRequests: [],
      basketRecommendations: []
    },
    googleSync: {
      mappings: {},
      lastRunAt: null,
      lastResult: null
    }
  };

  const retailer = upsertRetailer(store, {
    id: "retailer-1",
    name: "ALDI",
    provider: "aldi_storefront"
  });

  const source = upsertStoreSource(store, {
    id: "source-1",
    retailerId: retailer.id,
    name: "ALDI Storefront Source",
    seedUrls: ["https://example.test/store"]
  });

  assert.equal(store.items.length, 0);
  assert.equal(store.grocery.retailers.length, 1);
  assert.equal(store.grocery.storeSources.length, 1);
  assert.equal(source.retailerId, "retailer-1");
});

test("upsertStoreItem preserves normalized grocery fields for future comparisons", () => {
  const store = {
    items: [],
    grocery: {
      retailers: [],
      storeSources: [],
      storeItems: [],
      shoppingListEntries: [],
      basketRequests: [],
      basketRecommendations: []
    },
    googleSync: {
      mappings: {},
      lastRunAt: null,
      lastResult: null
    }
  };

  upsertStoreItem(store, {
    id: "item-1",
    retailerName: "ALDI",
    title: "Bananas",
    sizeText: "per lb",
    unitQuantity: 1,
    unitType: "lb",
    normalizationStatus: "parsed",
    price: 0.69,
    salePrice: 0.59,
    listPrice: 0.69,
    dealText: "Sale",
    pricePerUnit: { price: 0.59, unit: "lb" }
  });

  const groceryState = buildGroceryState(store);
  assert.equal(groceryState.storeItems.length, 1);
  assert.equal(groceryState.storeItems[0].unitType, "lb");
  assert.equal(groceryState.storeItems[0].price, 0.69);
  assert.equal(groceryState.storeItems[0].salePrice, 0.59);
  assert.equal(groceryState.storeItems[0].listPrice, 0.69);
  assert.equal(groceryState.storeItems[0].dealText, "Sale");
  assert.deepEqual(groceryState.storeItems[0].pricePerUnit, { price: 0.59, unit: "lb" });
  assert.equal(groceryState.storeItems[0].normalizationStatus, "parsed");
  assert.equal(groceryState.storeItems[0].imageUrl, "");
});

test("basket requests and recommendations are stored inside the grocery subsystem", () => {
  const store = {
    items: [],
    grocery: {
      retailers: [],
      storeSources: [],
      storeItems: [],
      shoppingListEntries: [],
      basketRequests: [],
      basketRecommendations: []
    },
    googleSync: {
      mappings: {},
      lastRunAt: null,
      lastResult: null
    }
  };

  const request = upsertBasketRequest(store, {
    id: "basket-1",
    name: "Weekly Basket",
    targets: [{ label: "bananas" }]
  });

  const recommendation = upsertBasketRecommendation(store, {
    id: "rec-1",
    basketRequestId: request.id,
    retailerId: "retailer-1",
    retailerName: "ALDI",
    selectedItems: [],
    unresolvedTargets: [{ label: "bananas" }]
  });

  assert.equal(store.grocery.basketRequests.length, 1);
  assert.equal(store.grocery.basketRecommendations.length, 1);
  assert.equal(recommendation.basketRequestId, "basket-1");
});

test("shopping list entries are stored separately and can be removed", () => {
  const store = {
    items: [],
    grocery: {
      retailers: [],
      storeSources: [],
      storeItems: [],
      shoppingListEntries: [],
      basketRequests: [],
      basketRecommendations: []
    },
    googleSync: {
      mappings: {},
      lastRunAt: null,
      lastResult: null
    }
  };

  const entry = upsertShoppingListEntry(store, {
    id: "list-1",
    storeItemId: "item-1",
    quantity: 2
  });

  assert.equal(store.grocery.shoppingListEntries.length, 1);
  assert.equal(entry.quantity, 2);

  const deleted = deleteShoppingListEntry(store, "list-1");
  assert.equal(deleted.id, "list-1");
  assert.equal(store.grocery.shoppingListEntries.length, 0);
});

test("upsertStoreItem deduplicates by product URL for live imports", () => {
  const store = {
    items: [],
    grocery: {
      retailers: [],
      storeSources: [],
      storeItems: [],
      shoppingListEntries: [],
      basketRequests: [],
      basketRecommendations: []
    },
    googleSync: {
      mappings: {},
      lastRunAt: null,
      lastResult: null
    }
  };

  upsertStoreItem(store, {
    id: "first",
    storeSourceId: "source-1",
    retailerId: "retailer-1",
    productUrl: "https://shop.aldi.us/store/aldi/products/example",
    title: "Old Title"
  });

  const updated = upsertStoreItem(store, {
    storeSourceId: "source-1",
    retailerId: "retailer-1",
    productUrl: "https://shop.aldi.us/store/aldi/products/example",
    title: "New Title"
  });

  assert.equal(store.grocery.storeItems.length, 1);
  assert.equal(updated.id, "first");
  assert.equal(store.grocery.storeItems[0].title, "New Title");
});
