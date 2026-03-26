import http from "node:http";
import path from "node:path";
import { loadCache, saveCache, searchCachedItems, updateSourceMetadata, upsertSourceItems } from "./cache.js";
import { buildApifyStatus, searchStopShopViaApify } from "./apify.js";
import {
  buildSearchResponse,
  fetchAldiCatalogByCollections,
  fetchAldiProductByUrl,
  fetchAldiSeedCatalog,
  listAldiSeedCollections
} from "./aldi.js";
import { loadScraperConfig } from "./config.js";
import {
  buildStopShopSearchResponse,
  buildStopShopCoverageMetrics,
  buildStopShopStatus,
  fetchStopShopCrawl,
  fetchStopShopFullCatalog,
  fetchStopShopSearch,
  fetchStopShopStorefront
} from "./stop-shop.js";

const config = loadScraperConfig();
const port = config.port;
const cachePath = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..", "data", "cache.json");

const cache = await loadCache(cachePath);
let stopShopBackgroundJob = null;

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);

    if (req.method === "GET" && url.pathname === "/health") {
      return sendJson(res, 200, {
        ok: true,
        service: "scraper-backend",
        sources: ["aldi", "stop_shop"]
      });
    }

    if (req.method === "GET" && url.pathname === "/api/sources") {
      return sendJson(res, 200, {
        sources: [
          {
            id: "aldi",
            name: "ALDI",
            capabilities: ["seed_catalog", "collection_crawl", "product_fetch", "cache_search"]
          },
          {
            id: "stop_shop",
            name: "Stop & Shop",
            capabilities: ["storefront_fetch", "storefront_crawl", "cache_search", "status"]
          }
        ]
      });
    }

    if (req.method === "GET" && url.pathname === "/api/apify/status") {
      return sendJson(res, 200, buildApifyStatus(config.apify));
    }

    if (req.method === "POST" && url.pathname === "/api/stop-shop/apify/search") {
      const payload = await readJson(req);
      const result = await searchStopShopViaApify(payload.query, config.apify);
      return sendJson(res, 200, result);
    }

    if (req.method === "GET" && url.pathname === "/api/aldi/collections") {
      return sendJson(res, 200, {
        source: "aldi",
        mode: "curated_product_crawl",
        collections: listAldiSeedCollections()
      });
    }

    if (req.method === "POST" && url.pathname === "/api/aldi/seed") {
      const items = await fetchAldiSeedCatalog();
      const source = upsertSourceItems(cache, "aldi", items);
      await saveCache(cachePath, cache);
      return sendJson(res, 200, {
        ok: true,
        source: "aldi",
        imported: items.length,
        updatedAt: source.updatedAt
      });
    }

    if (req.method === "POST" && url.pathname === "/api/aldi/crawl") {
      const payload = await readJson(req);
      const collectionIds = Array.isArray(payload.collections)
        ? payload.collections.map((entry) => String(entry).trim()).filter(Boolean)
        : [];
      const items = await fetchAldiCatalogByCollections(collectionIds);
      const source = upsertSourceItems(cache, "aldi", items);
      await saveCache(cachePath, cache);
      return sendJson(res, 200, {
        ok: true,
        source: "aldi",
        mode: "curated_product_crawl",
        collections: collectionIds.length ? collectionIds : listAldiSeedCollections().map((entry) => entry.id),
        imported: items.length,
        updatedAt: source.updatedAt
      });
    }

    if (req.method === "POST" && url.pathname === "/api/stop-shop/storefront") {
      const payload = await fetchStopShopStorefront();
      const source = upsertSourceItems(cache, "stop_shop", payload.items, {
        lastMode: payload.mode,
        metrics: buildStopShopCoverageMetrics(payload.items, {
          lastRefreshed: new Date().toISOString()
        })
      });
      await saveCache(cachePath, cache);
      return sendJson(res, 200, {
        ok: true,
        source: "stop_shop",
        mode: payload.mode,
        imported: payload.items.length,
        items: payload.items,
        targets: payload.targets,
        updatedAt: source.updatedAt
      });
    }

    if (req.method === "GET" && url.pathname === "/api/stop-shop/status") {
      return sendJson(res, 200, buildStopShopStatus(cache));
    }

    if (req.method === "POST" && url.pathname === "/api/stop-shop/crawl") {
      const payload = await readJson(req);
      const targetIds = Array.isArray(payload.targets)
        ? payload.targets.map((entry) => String(entry).trim()).filter(Boolean)
        : [];
      const crawl = await fetchStopShopCrawl(targetIds);
      const source = upsertSourceItems(cache, "stop_shop", crawl.items, {
        lastMode: crawl.mode,
        metrics: buildStopShopCoverageMetrics(crawl.items, {
          lastRefreshed: new Date().toISOString(),
          crawlTargets: crawl.requestedTargets || []
        })
      });
      await saveCache(cachePath, cache);
      return sendJson(res, 200, {
        ok: true,
        source: "stop_shop",
        mode: crawl.mode,
        requestedTargets: crawl.requestedTargets,
        targets: crawl.targets,
        imported: crawl.items.length,
        items: crawl.items,
        total: source.items.length,
        updatedAt: source.updatedAt
      });
    }

    if (req.method === "POST" && url.pathname === "/api/stop-shop/crawl-all") {
      const result = await runStopShopBackgroundRefresh("manual");
      return sendJson(res, 200, {
        ok: true,
        source: "stop_shop",
        mode: result.mode,
        requestedTargets: result.requestedTargets,
        targets: result.targets,
        imported: result.imported,
        total: result.total,
        updatedAt: result.updatedAt,
        metrics: result.metrics,
        background: result.background
      });
    }

    if (req.method === "GET" && url.pathname === "/api/search") {
      const source = String(url.searchParams.get("source") || "").trim();
      const query = String(url.searchParams.get("q") || "").trim();
      const seedIfEmpty = url.searchParams.get("seedIfEmpty") !== "false";

      if (!["aldi", "stop_shop"].includes(source)) {
        return sendJson(res, 400, { error: "Supported sources are source=aldi and source=stop_shop." });
      }

      if (!cache.sources[source]?.items?.length && seedIfEmpty) {
        if (source === "aldi") {
          const items = await fetchAldiSeedCatalog();
          upsertSourceItems(cache, "aldi", items);
        } else {
          const payload = await fetchStopShopStorefront();
          upsertSourceItems(cache, "stop_shop", payload.items, {
            lastMode: payload.mode,
            metrics: buildStopShopCoverageMetrics(payload.items, {
              lastRefreshed: new Date().toISOString()
            })
          });
        }
        await saveCache(cachePath, cache);
      }

      if (source === "stop_shop" && query) {
        const payload = await fetchStopShopSearch(query);
        upsertSourceItems(cache, "stop_shop", payload.items, {
          lastMode: payload.mode,
          metrics: buildStopShopCoverageMetrics(
            (cache.sources.stop_shop?.items || []).concat(payload.items || []),
            { lastRefreshed: new Date().toISOString() }
          )
        });
        await saveCache(cachePath, cache);
        return sendJson(res, 200, payload);
      }

      const results = searchCachedItems(cache, source, query);
      if (source === "stop_shop") {
        return sendJson(res, 200, buildStopShopSearchResponse(query, results));
      }
      return sendJson(res, 200, buildSearchResponse(query, results));
    }

    if (req.method === "POST" && url.pathname === "/api/product/fetch") {
      const payload = await readJson(req);
      if (String(payload.source || "") !== "aldi") {
        return sendJson(res, 400, { error: "Only source=aldi is supported right now." });
      }
      const item = await fetchAldiProductByUrl(payload.url);
      upsertSourceItems(cache, "aldi", [item]);
      await saveCache(cachePath, cache);
      return sendJson(res, 200, { ok: true, item });
    }

    return sendJson(res, 404, { error: "Not found" });
  } catch (error) {
    return sendJson(res, 500, { error: error.message });
  }
});

server.listen(port, () => {
  console.log(`scraper backend listening on http://localhost:${port}`);
  scheduleStopShopBackgroundCrawl();
});

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "content-type": "application/json" });
  res.end(`${JSON.stringify(payload)}\n`);
}

function scheduleStopShopBackgroundCrawl() {
  if (!config.stopShop.backgroundCrawlEnabled) {
    return;
  }

  const intervalMs = Math.max(15, config.stopShop.backgroundCrawlIntervalMinutes) * 60 * 1000;
  const startupDelayMs = Math.max(0, config.stopShop.backgroundCrawlStartupDelayMs);

  setTimeout(() => {
    runStopShopBackgroundRefresh("startup").catch((error) => {
      console.error("stop_shop background crawl failed on startup:", error.message);
    });
  }, startupDelayMs);

  setInterval(() => {
    runStopShopBackgroundRefresh("interval").catch((error) => {
      console.error("stop_shop background crawl failed on interval:", error.message);
    });
  }, intervalMs);
}

async function runStopShopBackgroundRefresh(reason) {
  if (stopShopBackgroundJob) {
    return stopShopBackgroundJob;
  }

  stopShopBackgroundJob = (async () => {
    const startedAt = new Date().toISOString();
    const background = {
      enabled: Boolean(config.stopShop.backgroundCrawlEnabled),
      running: true,
      lastReason: reason,
      lastStartedAt: startedAt,
      lastCompletedAt: cache.sources.stop_shop?.background?.lastCompletedAt || null,
      lastError: null,
      intervalMinutes: config.stopShop.backgroundCrawlIntervalMinutes
    };
    updateSourceMetadata(cache, "stop_shop", { background });
    await saveCache(cachePath, cache);

    try {
      const crawl = await fetchStopShopFullCatalog();
      const source = upsertSourceItems(cache, "stop_shop", crawl.items, {
        lastMode: crawl.mode,
        metrics: crawl.metrics || buildStopShopCoverageMetrics(crawl.items, { lastRefreshed: new Date().toISOString() })
      });
      source.background = {
        ...background,
        running: false,
        lastCompletedAt: source.updatedAt,
        lastItemCount: source.items.length,
        lastError: null
      };
      await saveCache(cachePath, cache);
      return {
        mode: crawl.mode,
        requestedTargets: crawl.requestedTargets,
        targets: crawl.targets,
        imported: crawl.items.length,
        total: source.items.length,
        updatedAt: source.updatedAt,
        metrics: source.metrics,
        background: source.background
      };
    } catch (error) {
      const source = updateSourceMetadata(cache, "stop_shop", {
        background: {
          ...background,
          running: false,
          lastError: error.message
        }
      });
      await saveCache(cachePath, cache);
      source.background = source.background;
      throw error;
    } finally {
      stopShopBackgroundJob = null;
    }
  })();

  return stopShopBackgroundJob;
}
