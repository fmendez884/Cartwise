import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { loadConfig } from "./config.js";
import { GoogleCalendarClient } from "./google-calendar.js";
import { buildViewModel, syncToGoogle } from "./planner.js";
import { importAldiProductFromUrl, importAldiStarterCatalog } from "./live-import.js";
import {
  buildGroceryState,
  deleteShoppingListEntry,
  deleteItem,
  loadStore,
  saveStore,
  upsertItem,
  upsertBasketRecommendation,
  upsertBasketRequest,
  upsertRetailer,
  upsertShoppingListEntry,
  upsertStoreItem,
  upsertStoreSource
} from "./storage.js";
import { parseJsonSafe } from "./utils.js";
import { buildBasketRecommendation } from "./planner.js";

const config = loadConfig();
const googleClient = new GoogleCalendarClient(config.google);
const publicDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..", "public");

let store = await loadStore(config.storePath);

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);

    if (req.method === "GET" && url.pathname === "/api/state") {
      return sendJson(res, 200, buildViewModel(store));
    }

    if (req.method === "POST" && url.pathname === "/api/items") {
      const payload = await readJson(req);
      const saved = upsertItem(store, payload);
      await saveStore(config.storePath, store);
      return sendJson(res, 200, saved);
    }

    if (req.method === "DELETE" && url.pathname.startsWith("/api/items/")) {
      const id = decodeURIComponent(url.pathname.slice("/api/items/".length));
      const deleted = deleteItem(store, id);
      await saveStore(config.storePath, store);
      return sendJson(res, 200, { deleted });
    }

    if (req.method === "POST" && url.pathname === "/api/google-sync") {
      const result = await syncToGoogle(store, googleClient, config);
      await saveStore(config.storePath, store);
      return sendJson(res, 200, result);
    }

    if (req.method === "GET" && url.pathname === "/api/grocery/state") {
      return sendJson(res, 200, buildGroceryState(store));
    }

    if (req.method === "POST" && url.pathname === "/api/grocery/retailers") {
      const payload = await readJson(req);
      const saved = upsertRetailer(store, payload);
      await saveStore(config.storePath, store);
      return sendJson(res, 200, saved);
    }

    if (req.method === "POST" && url.pathname === "/api/grocery/sources") {
      const payload = await readJson(req);
      const saved = upsertStoreSource(store, payload);
      await saveStore(config.storePath, store);
      return sendJson(res, 200, saved);
    }

    if (req.method === "POST" && url.pathname === "/api/grocery/items") {
      const payload = await readJson(req);
      const saved = upsertStoreItem(store, payload);
      await saveStore(config.storePath, store);
      return sendJson(res, 200, saved);
    }

    if (req.method === "POST" && url.pathname === "/api/grocery/list-items") {
      const payload = await readJson(req);
      const saved = upsertShoppingListEntry(store, payload);
      await saveStore(config.storePath, store);
      return sendJson(res, 200, saved);
    }

    if (req.method === "DELETE" && url.pathname.startsWith("/api/grocery/list-items/")) {
      const id = decodeURIComponent(url.pathname.slice("/api/grocery/list-items/".length));
      const deleted = deleteShoppingListEntry(store, id);
      await saveStore(config.storePath, store);
      return sendJson(res, 200, { deleted });
    }

    if (req.method === "POST" && url.pathname === "/api/grocery/basket-requests") {
      const payload = await readJson(req);
      const saved = upsertBasketRequest(store, payload);
      await saveStore(config.storePath, store);
      return sendJson(res, 200, saved);
    }

    if (req.method === "POST" && url.pathname === "/api/grocery/recommend") {
      const payload = await readJson(req);
      const basketRequest = upsertBasketRequest(store, payload);
      const recommendation = buildBasketRecommendation(store.grocery, basketRequest);
      const savedRecommendation = upsertBasketRecommendation(store, {
        ...recommendation,
        basketRequestId: basketRequest.id
      });
      await saveStore(config.storePath, store);
      return sendJson(res, 200, {
        basketRequest,
        recommendation: savedRecommendation
      });
    }

    if (req.method === "POST" && url.pathname === "/api/grocery/import-aldi-starter") {
      clearSeedAndDerivedGroceryData(store);
      const imported = await importAldiStarterCatalog();
      const importedRetailers = [];
      const importedSources = [];
      const importedItems = [];
      const failures = [];

      for (const entry of imported) {
        if (!entry.ok) {
          failures.push({ url: entry.url, error: entry.error });
          continue;
        }
        importedRetailers.push(upsertRetailer(store, entry.retailer));
        importedSources.push(upsertStoreSource(store, entry.source));
        importedItems.push(upsertStoreItem(store, entry.item));
      }

      await saveStore(config.storePath, store);
      return sendJson(res, 200, {
        ok: true,
        imported: {
          retailers: importedRetailers.length ? 1 : 0,
          sources: importedSources.length ? 1 : 0,
          items: importedItems.length
        },
        failures
      });
    }

    if (req.method === "GET" && url.pathname === "/api/grocery/search") {
      const source = String(url.searchParams.get("source") || "aldi").trim();
      const query = String(url.searchParams.get("q") || "").trim();
      const scraperUrl = new URL("/api/search", config.scraperBackendUrl);
      scraperUrl.searchParams.set("source", source);
      scraperUrl.searchParams.set("q", query);

      const scraperResponse = await fetch(scraperUrl, {
        headers: {
          "user-agent": "personal-planner/0.1 grocery-search"
        }
      });

      if (!scraperResponse.ok) {
        throw new Error(`Scraper backend search failed: ${scraperResponse.status} ${scraperResponse.statusText}`);
      }

      const scraperPayload = await scraperResponse.json();
      const imported = importScraperSearchResults(store, source, scraperPayload.items || []);
      await saveStore(config.storePath, store);
      return sendJson(res, 200, {
        ok: true,
        source,
        query,
        imported,
        total: scraperPayload.total || 0,
        mode: scraperPayload.mode || "",
        warning: scraperPayload.warning || ""
      });
    }

    if (req.method === "GET" && url.pathname === "/api/grocery/aldi-collections") {
      const scraperUrl = new URL("/api/aldi/collections", config.scraperBackendUrl);
      const scraperResponse = await fetch(scraperUrl, {
        headers: {
          "user-agent": "personal-planner/0.1 grocery-crawl"
        }
      });

      if (!scraperResponse.ok) {
        throw new Error(`Scraper backend collections failed: ${scraperResponse.status} ${scraperResponse.statusText}`);
      }

      const scraperPayload = await scraperResponse.json();
      return sendJson(res, 200, scraperPayload);
    }

    if (req.method === "POST" && url.pathname === "/api/grocery/import-aldi-crawl") {
      const payload = await readJson(req);
      const collections = Array.isArray(payload.collections)
        ? payload.collections.map((entry) => String(entry).trim()).filter(Boolean)
        : [];
      const scraperUrl = new URL("/api/aldi/crawl", config.scraperBackendUrl);
      const scraperResponse = await fetch(scraperUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "user-agent": "personal-planner/0.1 grocery-crawl"
        },
        body: JSON.stringify({ collections })
      });

      if (!scraperResponse.ok) {
        throw new Error(`Scraper backend crawl failed: ${scraperResponse.status} ${scraperResponse.statusText}`);
      }

      const scraperPayload = await scraperResponse.json();
      const searchUrl = new URL("/api/search", config.scraperBackendUrl);
      searchUrl.searchParams.set("source", "aldi");
      searchUrl.searchParams.set("q", "");
      searchUrl.searchParams.set("seedIfEmpty", "false");
      const searchResponse = await fetch(searchUrl, {
        headers: {
          "user-agent": "personal-planner/0.1 grocery-crawl"
        }
      });

      if (!searchResponse.ok) {
        throw new Error(`Scraper backend cache read failed: ${searchResponse.status} ${searchResponse.statusText}`);
      }

      const searchPayload = await searchResponse.json();
      const imported = importScraperItems(store, "aldi", searchPayload.items || [], {
        sourceId: "source-aldi-curated-crawl",
        sourceName: "ALDI Curated Crawl",
        sourceNotes: "Populated from scraper backend curated ALDI crawl collections.",
        sourceStatus: "crawl-import-success",
        itemNotes: "Imported from scraper backend curated ALDI crawl collections."
      });
      await saveStore(config.storePath, store);
      return sendJson(res, 200, {
        ok: true,
        source: "aldi",
        mode: scraperPayload.mode || "curated_product_crawl",
        collections: scraperPayload.collections || collections,
        imported,
        total: searchPayload.total || 0
      });
    }

    if (req.method === "POST" && url.pathname === "/api/grocery/import-stop-shop-storefront") {
      const scraperUrl = new URL("/api/stop-shop/storefront", config.scraperBackendUrl);
      const scraperResponse = await fetch(scraperUrl, {
        method: "POST",
        headers: {
          "user-agent": "personal-planner/0.1 grocery-crawl"
        }
      });

      if (!scraperResponse.ok) {
        throw new Error(`Scraper backend Stop & Shop import failed: ${scraperResponse.status} ${scraperResponse.statusText}`);
      }

      const scraperPayload = await scraperResponse.json();
      const imported = importScraperItems(store, "stop_shop", scraperPayload.items || [], {
        sourceId: "source-stop-shop-storefront",
        sourceName: "Stop & Shop Storefront",
        sourceNotes: "Populated from scraper backend Stop & Shop storefront import.",
        sourceStatus: "storefront-import-success",
        itemNotes: "Imported from scraper backend Stop & Shop storefront."
      });
      await saveStore(config.storePath, store);
      return sendJson(res, 200, {
        ok: true,
        source: "stop_shop",
        mode: scraperPayload.mode || "apollo_storefront",
        imported,
        total: scraperPayload.imported || 0
      });
    }

    if (req.method === "GET" && url.pathname === "/api/grocery/stop-shop/status") {
      const scraperUrl = new URL("/api/stop-shop/status", config.scraperBackendUrl);
      const scraperResponse = await fetch(scraperUrl, {
        headers: {
          "user-agent": "personal-planner/0.1 grocery-crawl"
        }
      });

      if (!scraperResponse.ok) {
        throw new Error(`Scraper backend Stop & Shop status failed: ${scraperResponse.status} ${scraperResponse.statusText}`);
      }

      const scraperPayload = await scraperResponse.json();
      return sendJson(res, 200, scraperPayload);
    }

    if (req.method === "GET" && url.pathname === "/api/grocery/apify/status") {
      const scraperUrl = new URL("/api/apify/status", config.scraperBackendUrl);
      const scraperResponse = await fetch(scraperUrl, {
        headers: {
          "user-agent": "personal-planner/0.1 grocery-crawl"
        }
      });

      if (!scraperResponse.ok) {
        throw new Error(`Scraper backend Apify status failed: ${scraperResponse.status} ${scraperResponse.statusText}`);
      }

      const scraperPayload = await scraperResponse.json();
      return sendJson(res, 200, scraperPayload);
    }

    if (req.method === "POST" && url.pathname === "/api/grocery/import-stop-shop-crawl") {
      const payload = await readJson(req);
      const targets = Array.isArray(payload.targets)
        ? payload.targets.map((entry) => String(entry).trim()).filter(Boolean)
        : [];
      const scraperUrl = new URL("/api/stop-shop/crawl", config.scraperBackendUrl);
      const scraperResponse = await fetch(scraperUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "user-agent": "personal-planner/0.1 grocery-crawl"
        },
        body: JSON.stringify({ targets })
      });

      if (!scraperResponse.ok) {
        throw new Error(`Scraper backend Stop & Shop crawl failed: ${scraperResponse.status} ${scraperResponse.statusText}`);
      }

      const scraperPayload = await scraperResponse.json();
      const imported = importScraperItems(store, "stop_shop", scraperPayload.items || [], {
        sourceId: "source-stop-shop-storefront",
        sourceName: "Stop & Shop Storefront",
        sourceNotes: "Populated from scraper backend Stop & Shop storefront crawl.",
        sourceStatus: "storefront-crawl-success",
        itemNotes: "Imported from scraper backend Stop & Shop storefront crawl."
      });
      await saveStore(config.storePath, store);
      return sendJson(res, 200, {
        ok: true,
        source: "stop_shop",
        mode: scraperPayload.mode || "apollo_storefront_crawl",
        targets: scraperPayload.targets || [],
        requestedTargets: scraperPayload.requestedTargets || targets,
        imported,
        total: scraperPayload.total || 0
      });
    }

    if (req.method === "POST" && url.pathname === "/api/grocery/import-stop-shop-full-crawl") {
      const scraperUrl = new URL("/api/stop-shop/crawl-all", config.scraperBackendUrl);
      const scraperResponse = await fetch(scraperUrl, {
        method: "POST",
        headers: {
          "user-agent": "personal-planner/0.1 grocery-crawl"
        }
      });

      if (!scraperResponse.ok) {
        throw new Error(`Scraper backend Stop & Shop full crawl failed: ${scraperResponse.status} ${scraperResponse.statusText}`);
      }

      const scraperPayload = await scraperResponse.json();
      const searchUrl = new URL("/api/search", config.scraperBackendUrl);
      searchUrl.searchParams.set("source", "stop_shop");
      searchUrl.searchParams.set("q", "");
      searchUrl.searchParams.set("seedIfEmpty", "false");
      const searchResponse = await fetch(searchUrl, {
        headers: {
          "user-agent": "personal-planner/0.1 grocery-crawl"
        }
      });

      if (!searchResponse.ok) {
        throw new Error(`Scraper backend Stop & Shop cache read failed: ${searchResponse.status} ${searchResponse.statusText}`);
      }

      const searchPayload = await searchResponse.json();
      const imported = importScraperItems(store, "stop_shop", searchPayload.items || [], {
        sourceId: "source-stop-shop-full-crawl",
        sourceName: "Stop & Shop Full Crawl",
        sourceNotes: "Populated from scraper backend full Stop & Shop department crawl.",
        sourceStatus: "full-crawl-success",
        itemNotes: "Imported from scraper backend full Stop & Shop department crawl."
      });
      await saveStore(config.storePath, store);
      return sendJson(res, 200, {
        ok: true,
        source: "stop_shop",
        mode: scraperPayload.mode || "browser_full_catalog_crawl",
        imported,
        total: searchPayload.total || 0,
        requestedTargets: scraperPayload.requestedTargets || [],
        metrics: scraperPayload.metrics || null,
        background: scraperPayload.background || null
      });
    }

    if (req.method === "POST" && url.pathname === "/api/grocery/sync-stop-shop-cache") {
      const searchUrl = new URL("/api/search", config.scraperBackendUrl);
      searchUrl.searchParams.set("source", "stop_shop");
      searchUrl.searchParams.set("q", "");
      searchUrl.searchParams.set("seedIfEmpty", "false");
      const searchResponse = await fetch(searchUrl, {
        headers: {
          "user-agent": "personal-planner/0.1 grocery-sync"
        }
      });

      if (!searchResponse.ok) {
        throw new Error(`Scraper backend Stop & Shop cache sync failed: ${searchResponse.status} ${searchResponse.statusText}`);
      }

      const searchPayload = await searchResponse.json();
      const imported = importScraperItems(store, "stop_shop", searchPayload.items || [], {
        sourceId: "source-stop-shop-background-cache",
        sourceName: "Stop & Shop Background Cache",
        sourceNotes: "Populated from scraper backend Stop & Shop background cache sync.",
        sourceStatus: "background-cache-sync-success",
        itemNotes: "Imported from scraper backend Stop & Shop background cache sync."
      });
      await saveStore(config.storePath, store);
      return sendJson(res, 200, {
        ok: true,
        source: "stop_shop",
        imported,
        total: searchPayload.total || 0,
        mode: searchPayload.mode || "cache"
      });
    }

    if (req.method === "POST" && url.pathname === "/api/grocery/import-stop-shop-apify-search") {
      const payload = await readJson(req);
      const scraperUrl = new URL("/api/stop-shop/apify/search", config.scraperBackendUrl);
      const scraperResponse = await fetch(scraperUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "user-agent": "personal-planner/0.1 grocery-crawl"
        },
        body: JSON.stringify({
          query: String(payload.query || "").trim()
        })
      });

      if (!scraperResponse.ok) {
        const errorPayload = await parseJsonResponse(scraperResponse);
        throw new Error(
          errorPayload?.error ||
            `Scraper backend Stop & Shop Apify search failed: ${scraperResponse.status} ${scraperResponse.statusText}`
        );
      }

      const scraperPayload = await scraperResponse.json();
      const imported = importScraperItems(store, "stop_shop", scraperPayload.items || [], {
        sourceId: "source-stop-shop-apify-search",
        sourceName: "Stop & Shop Apify Search",
        sourceNotes: "Populated from Apify fallback search results.",
        sourceStatus: "apify-search-success",
        itemNotes: "Imported from Apify fallback search results."
      });
      await saveStore(config.storePath, store);
      return sendJson(res, 200, {
        ok: true,
        source: "stop_shop",
        mode: scraperPayload.mode || "apify_instacart_search",
        query: scraperPayload.query || "",
        imported,
        total: scraperPayload.total || 0,
        warning: scraperPayload.warning || ""
      });
    }

    if (req.method === "POST" && url.pathname === "/api/grocery/import-aldi-product") {
      const payload = await readJson(req);
      const imported = await importAldiProductFromUrl(payload.url);
      const retailer = upsertRetailer(store, imported.retailer);
      const source = upsertStoreSource(store, imported.source);
      const item = upsertStoreItem(store, imported.item);
      await saveStore(config.storePath, store);
      return sendJson(res, 200, {
        ok: true,
        retailer,
        source,
        item
      });
    }

    return serveStatic(publicDir, url.pathname, res);
  } catch (error) {
    return sendJson(res, 500, { error: error.message });
  }
});

server.listen(config.port, () => {
  console.log(`personal planner listening on http://localhost:${config.port}`);
});

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  return parseJsonSafe(Buffer.concat(chunks).toString("utf8"), {});
}

async function parseJsonResponse(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "content-type": "application/json" });
  res.end(`${JSON.stringify(payload)}\n`);
}

async function serveStatic(baseDir, pathname, res) {
  const filePath = pathname === "/" ? path.join(baseDir, "index.html") : path.join(baseDir, pathname);
  try {
    const content = await fs.readFile(filePath);
    res.writeHead(200, { "content-type": contentType(filePath) });
    res.end(content);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
}

function contentType(filePath) {
  if (filePath.endsWith(".html")) return "text/html; charset=utf-8";
  if (filePath.endsWith(".css")) return "text/css; charset=utf-8";
  if (filePath.endsWith(".js")) return "text/javascript; charset=utf-8";
  return "application/octet-stream";
}

function clearSeedAndDerivedGroceryData(store) {
  store.grocery.storeItems = store.grocery.storeItems.filter(
    (entry) => !String(entry.rawSnapshot?.source || "").startsWith("live-aldi-seed-")
  );
  store.grocery.storeSources = store.grocery.storeSources.filter((entry) => entry.id !== "source-aldi-seed");
  store.grocery.retailers = store.grocery.retailers.filter((entry) => entry.id !== "retailer-aldi" || store.grocery.storeItems.some((item) => item.retailerId === entry.id));
  store.grocery.shoppingListEntries = store.grocery.shoppingListEntries.filter((entry) =>
    store.grocery.storeItems.some((item) => item.id === entry.storeItemId)
  );
  store.grocery.basketRequests = [];
  store.grocery.basketRecommendations = [];
}

function importScraperSearchResults(store, source, items) {
  const retailerName = source === "aldi" ? "ALDI" : source === "stop_shop" ? "Stop & Shop" : source.toUpperCase();
  return importScraperItems(store, source, items, {
    sourceId: source === "aldi" ? "source-aldi-search-cache" : `source-${source}-search-cache`,
    sourceName: `${retailerName} Search Cache`,
    sourceNotes: "Populated from scraper backend search results.",
    sourceStatus: "search-import-success",
    itemNotes: "Imported from scraper backend search results."
  });
}

function importScraperItems(store, source, items, options = {}) {
  const retailerId = source === "aldi" ? "retailer-aldi" : `retailer-${source}`;
  const sourceId = options.sourceId || (source === "aldi" ? "source-aldi-search-cache" : `source-${source}-search-cache`);
  const retailerName =
    source === "aldi" ? "ALDI" : source === "stop_shop" ? "Stop & Shop" : source.toUpperCase();
  const provider = options.provider || items.find((item) => String(item?.provider || "").trim())?.provider || `${source}_storefront`;

  upsertRetailer(store, {
    id: retailerId,
    name: retailerName,
    provider,
    region: "Scraper backend import",
    notes: "Imported from scraper backend search results.",
    active: true
  });

  upsertStoreSource(store, {
    id: sourceId,
    retailerId,
    name: options.sourceName || `${retailerName} Search Cache`,
    provider,
    storeContext: options.sourceName || "Imported from scraper backend search results",
    seedUrls: [],
    refreshMode: "manual",
    lastRefreshAt: new Date().toISOString(),
    lastRefreshStatus: options.sourceStatus || "search-import-success",
    notes: options.sourceNotes || "Populated from scraper backend search results.",
    active: true
  });

  let count = 0;
  for (const item of items) {
    upsertStoreItem(store, {
      id: item.id,
      storeSourceId: sourceId,
      retailerId,
      retailerName,
      externalId: item.id,
      productUrl: item.productUrl,
      imageUrl: item.imageUrl,
      title: item.title,
      brand: item.brand,
      category: item.category,
      primaryCategory: item.primaryCategory,
      categories: item.categories,
      categoryGroups: item.categoryGroups,
      sizeText: item.sizeText,
      unitQuantity: item.unitQuantity,
      unitType: item.unitType,
      normalizationStatus: item.normalizationStatus,
      price: item.listPrice ?? item.price,
      salePrice: item.salePrice ?? null,
      listPrice: item.listPrice ?? null,
      dealText: item.dealText ?? "",
      pricePerUnit: item.pricePerUnit ?? null,
      currency: item.currency || "USD",
      lastFetchedAt: item.fetchedAt || new Date().toISOString(),
      rawSnapshot: item.rawSource || { type: "scraper-search-import" },
      notes: options.itemNotes || "Imported from scraper backend search results."
    });
    count += 1;
  }

  return count;
}
