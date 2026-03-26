import test from "node:test";
import assert from "node:assert/strict";
import {
  buildBasketRecommendation,
  buildGroceryCatalog,
  buildViewModel,
  deriveNormalizedPricing,
  itemToGoogleEvent,
  syncToGoogle
} from "../src/planner.js";

test("itemToGoogleEvent builds all-day event when no times exist", () => {
  const event = itemToGoogleEvent(
    {
      id: "meal-1",
      type: "meal",
      title: "Meal: Chili",
      date: "2026-03-26",
      startTime: "",
      endTime: "",
      notes: "Dinner"
    },
    "meals-id",
    "America/New_York"
  );

  assert.equal(event.start.date, "2026-03-26");
  assert.equal(event.end.date, "2026-03-27");
});

test("syncToGoogle updates mapping and deletes disabled exports", async () => {
  const calls = [];
  const deleted = [];
  const googleClient = {
    hasCredentials: async () => true,
    upsertEvent: async (calendarId, eventId, event) => {
      calls.push({ calendarId, eventId, event });
      return { id: eventId || "new-google-id" };
    },
    deleteEvent: async (calendarId, eventId) => {
      deleted.push({ calendarId, eventId });
    }
  };

  const store = {
    items: [
      {
        id: "task-1",
        type: "task",
        title: "Do taxes",
        date: "2026-03-27",
        startTime: "10:00",
        endTime: "11:00",
        notes: "",
        exportToGoogle: true,
        done: false
      },
      {
        id: "meal-1",
        type: "meal",
        title: "Meal: Curry",
        date: "2026-03-28",
        startTime: "",
        endTime: "",
        notes: "",
        exportToGoogle: false,
        done: false
      }
    ],
    googleSync: {
      mappings: {
        "meal-1": {
          calendarId: "meals-id",
          eventId: "old-event",
          hash: "old"
        }
      }
    }
  };

  const result = await syncToGoogle(store, googleClient, {
    timezone: "America/New_York",
    google: {
      calendarIds: {
        task: "tasks-id",
        meal: "meals-id",
        grocery: "tasks-id",
        money: "money-id"
      }
    }
  });

  assert.equal(result.createdOrUpdated, 1);
  assert.equal(result.deleted, 1);
  assert.equal(calls[0].calendarId, "tasks-id");
  assert.equal(deleted[0].eventId, "old-event");
});

test("deriveNormalizedPricing converts ounces to price per pound", () => {
  const normalized = deriveNormalizedPricing(
    {
      unitQuantity: 32,
      unitType: "oz",
      price: 2.89,
      salePrice: 2.49
    },
    2.49
  );

  assert.equal(normalized.normalizedUnit, "lb");
  assert.equal(normalized.normalizedPrice?.toFixed(2), "1.25");
});

test("buildGroceryCatalog enriches store items for catalog display", () => {
  const catalog = buildGroceryCatalog({
    retailers: [{ id: "retailer-1", name: "ALDI" }],
    storeItems: [
      {
        id: "item-1",
        retailerId: "retailer-1",
        retailerName: "",
        imageUrl: "https://example.test/rice.jpg",
        title: "Long Grain Rice",
        category: "Pantry",
        categories: ["Pantry", "Dry Goods & Pasta"],
        categoryGroups: ["Pantry"],
        sizeText: "32 oz",
        unitQuantity: 32,
        unitType: "oz",
        normalizationStatus: "parsed",
        price: 2.89,
        salePrice: 2.49,
        currency: "USD",
        lastFetchedAt: "2026-03-24T18:00:00.000Z"
      }
    ]
  });

  assert.equal(catalog.items.length, 1);
  assert.equal(catalog.items[0].retailerName, "ALDI");
  assert.equal(catalog.items[0].normalizedUnit, "lb");
  assert.equal(catalog.items[0].isComparable, true);
  assert.equal(catalog.items[0].imageUrl, "https://example.test/rice.jpg");
  assert.deepEqual(catalog.items[0].categories, ["Pantry", "Dry Goods & Pasta"]);
  assert.equal(catalog.items[0].primaryCategory, "Pantry");
});

test("buildBasketRecommendation chooses the best single-store basket and leaves unknown targets unresolved", () => {
  const recommendation = buildBasketRecommendation(
    {
      retailers: [
        { id: "retailer-1", name: "ALDI" },
        { id: "retailer-2", name: "Other Store" }
      ],
      storeItems: [
        {
          id: "item-1",
          retailerId: "retailer-1",
          title: "Bananas",
          brand: "",
          sizeText: "per lb",
          unitQuantity: 1,
          unitType: "lb",
          normalizationStatus: "parsed",
          price: 0.69,
          salePrice: null,
          currency: "USD"
        },
        {
          id: "item-2",
          retailerId: "retailer-1",
          title: "Long Grain Rice",
          brand: "",
          sizeText: "32 oz",
          unitQuantity: 32,
          unitType: "oz",
          normalizationStatus: "parsed",
          price: 2.89,
          salePrice: 2.49,
          currency: "USD"
        },
        {
          id: "item-3",
          retailerId: "retailer-2",
          title: "Bananas",
          brand: "",
          sizeText: "per lb",
          unitQuantity: 1,
          unitType: "lb",
          normalizationStatus: "parsed",
          price: 0.79,
          salePrice: null,
          currency: "USD"
        }
      ]
    },
    {
      id: "basket-1",
      targets: [{ id: "target-1", label: "bananas" }, { id: "target-2", label: "rice" }, { id: "target-3", label: "yogurt" }]
    }
  );

  assert.equal(recommendation.retailerName, "ALDI");
  assert.equal(recommendation.selectedItems.length, 2);
  assert.equal(recommendation.unresolvedTargets.length, 1);
  assert.equal(recommendation.unresolvedTargets[0].label, "yogurt");
});

test("buildViewModel enriches saved shopping list entries from the grocery catalog", () => {
  const viewModel = buildViewModel({
    items: [],
    grocery: {
      retailers: [{ id: "retailer-1", name: "ALDI" }],
      storeItems: [
        {
          id: "item-1",
          retailerId: "retailer-1",
          title: "Bananas",
          sizeText: "per lb",
          unitQuantity: 1,
          unitType: "lb",
          normalizationStatus: "parsed",
          price: 0.69,
          salePrice: null,
          currency: "USD",
          productUrl: "https://shop.aldi.us/store/aldi/products/example"
        }
      ],
      shoppingListEntries: [{ id: "list-1", storeItemId: "item-1", quantity: 2, checked: false }],
      basketRequests: [],
      basketRecommendations: []
    },
    googleSync: {
      mappings: {},
      lastRunAt: null,
      lastResult: null
    }
  });

  assert.equal(viewModel.shoppingList.length, 1);
  assert.equal(viewModel.shoppingList[0].title, "Bananas");
  assert.equal(viewModel.shoppingList[0].priceLabel, "$0.69");
  assert.equal(viewModel.shoppingList[0].quantity, 2);
});
