import test from "node:test";
import assert from "node:assert/strict";
import {
  buildStopShopCoverageMetrics,
  buildStopShopStatus,
  parseStopShopStorefront,
  fetchStopShopCrawl,
  normalizeStopShopRenderedSearchItems
} from "../src/stop-shop.js";

test("parseStopShopStorefront extracts structured Apollo items with sale pricing", () => {
  const apollo = {
    __META: {},
    Items: {
      '{"ids":["items_1"]}': {
        items: [
          {
            id: "items_1",
            name: "Store Brand Whole Milk",
            brandName: "store brand",
            size: "1 gal",
            productId: "3192238",
            evergreenUrl: "3192238-sb-milk-whole-1-gl",
            viewSection: {
              itemImage: {
                url: "https://example.test/milk.jpg"
              },
              trackingProperties: {
                product_category_name: "Plain Milk"
              }
            },
            price: {
              viewSection: {
                priceValueString: "4.99",
                fullPriceString: "$5.49"
              }
            }
          }
        ]
      }
    },
    DepartmentNavCollections: {
      "{}": {
        deptCollections: [
          { slug: "dairy", name: "Dairy & Eggs" },
          { slug: "produce", name: "Produce" }
        ]
      }
    }
  };
  const html = `<!doctype html><script id="node-apollo-state" type="application/json">${encodeURIComponent(JSON.stringify(apollo))}</script>`;
  const parsed = parseStopShopStorefront(html, {
    fetchedAt: "2026-03-25T00:00:00.000Z"
  });

  assert.equal(parsed.items.length, 1);
  assert.equal(parsed.items[0].title, "Store Brand Whole Milk");
  assert.equal(parsed.items[0].brand, "Store Brand");
  assert.equal(parsed.items[0].price, 5.49);
  assert.equal(parsed.items[0].salePrice, 4.99);
  assert.equal(parsed.items[0].sizeText, "1 gal");
  assert.equal(parsed.items[0].unitType, "gal");
  assert.deepEqual(parsed.items[0].categories, ["Plain Milk"]);
  assert.deepEqual(parsed.items[0].categoryGroups, ["Dairy & Eggs"]);
  assert.equal(parsed.items[0].primaryCategory, "Plain Milk");
  assert.ok(parsed.targets.some((target) => target.id === "dairy"));
});

test("buildStopShopStatus reports cached item totals", () => {
  const status = buildStopShopStatus({
    sources: {
      stop_shop: {
        items: [{ id: "1" }, { id: "2" }],
        updatedAt: "2026-03-25T12:00:00.000Z",
        background: {
          enabled: true,
          running: false
        }
      }
    }
  });

  assert.equal(status.itemCount, 2);
  assert.equal(status.updatedAt, "2026-03-25T12:00:00.000Z");
  assert.ok(status.crawlTargets.some((target) => target.id === "storefront"));
  assert.equal(status.background.enabled, true);
});

test("buildStopShopCoverageMetrics counts categories and sale-priced items", () => {
  const metrics = buildStopShopCoverageMetrics([
    { category: "Produce", categories: ["Produce"], salePrice: null, unitQuantity: 1, unitType: "lb" },
    { category: "Produce", categories: ["Produce", "Fruit"], salePrice: 3.99, pricePerUnit: { price: 1.99, unit: "lb" } },
    { category: "Dairy & Eggs", categories: ["Dairy & Eggs"], salePrice: 2.99 }
  ], {
    lastRefreshed: "2026-03-25T12:00:00.000Z"
  });

  assert.equal(metrics.itemsDiscovered, 3);
  assert.equal(metrics.categoriesCovered, 3);
  assert.equal(metrics.itemsWithSalePrice, 2);
  assert.equal(metrics.itemsWithPricePerUnit, 1);
  assert.equal(metrics.comparableItems, 1);
  assert.equal(metrics.lastRefreshed, "2026-03-25T12:00:00.000Z");
});

test("fetchStopShopCrawl returns storefront items when storefront target is requested", async () => {
  const originalFetch = globalThis.fetch;
  const apollo = {
    __META: {},
    Items: {
      '{"ids":["items_1"]}': {
        items: [
          {
            id: "items_1",
            name: "Banana",
            size: "1 each",
            productId: "2748189",
            evergreenUrl: "2748189-banana-each",
            viewSection: {
              itemImage: { url: "https://example.test/banana.jpg" },
              trackingProperties: { product_category_name: "Yellow Bananas" }
            },
            price: {
              viewSection: {
                priceValueString: "0.36"
              }
            }
          },
          {
            id: "items_2",
            name: "Store Brand Whole Milk",
            size: "1 gal",
            productId: "3192238",
            evergreenUrl: "3192238-sb-milk-whole-1-gl",
            viewSection: {
              itemImage: { url: "https://example.test/milk.jpg" },
              trackingProperties: { product_category_name: "Plain Milk" }
            },
            price: {
              viewSection: {
                priceValueString: "4.99"
              }
            }
          }
        ]
      }
    }
  };

  globalThis.fetch = async () =>
    new Response(
      `<!doctype html><script id="node-apollo-state" type="application/json">${encodeURIComponent(JSON.stringify(apollo))}</script>`,
      { status: 200, headers: { "content-type": "text/html" } }
    );

  try {
    const crawl = await fetchStopShopCrawl(["storefront"]);
    assert.deepEqual(crawl.requestedTargets, ["storefront"]);
    assert.equal(crawl.items.length, 2);
    assert.ok(crawl.items.some((item) => item.title === "Banana"));
    assert.ok(crawl.items.some((item) => item.title === "Store Brand Whole Milk"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("normalizeStopShopRenderedSearchItems extracts live browser search cards", () => {
  const items = normalizeStopShopRenderedSearchItems(
    [
      {
        href: "/products/3192238-sb-milk-whole-1-gl?retailerSlug=stop-shop",
        title: "Store Brand Whole Milk",
        imageUrl: "https://example.test/milk.png",
        text: "Store choice Best seller Current price: $4.99 $499 Store Brand Whole Milk 1 gal • 2 sizes Many in stock"
      },
      {
        href: "/products/3151715-tuscan-milk-whole-vitamin-d-0-5-gal?retailerSlug=stop-shop",
        title: "Tuscan Whole Milk",
        imageUrl: "https://example.test/tuscan.png",
        text: "Whole Current price: $3.99 $359 reg. $3.99 With loyalty card Tuscan Whole Milk 0.5 gal"
      }
    ],
    "2026-03-25T00:00:00.000Z"
  );

  assert.equal(items.length, 2);
  assert.equal(items[0].title, "Store Brand Whole Milk");
  assert.equal(items[0].price, 4.99);
  assert.equal(items[0].unitType, "gal");
  assert.equal(items[1].salePrice, 3.59);
  assert.equal(items[1].listPrice, 3.99);
  assert.equal(items[1].price, 3.99);
  assert.equal(items[1].title, "Tuscan Whole Milk");
  assert.equal(items[1].unitQuantity, 0.5);
});
