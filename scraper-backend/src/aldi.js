import puppeteer from "puppeteer-core";
import seedCollections from "../config/aldi-crawl-seeds.json" with { type: "json" };

const CHROME_PATH = process.env.CHROME_PATH || "/usr/sbin/google-chrome";

const DEFAULT_CRAWL_COLLECTIONS = ["essentials", "produce", "dairy", "protein", "pantry"];

export async function fetchAldiSeedCatalog() {
  return fetchAldiCatalogByCollections(DEFAULT_CRAWL_COLLECTIONS);
}

export async function fetchAldiCatalogByCollections(collectionIds = []) {
  const urls = getAldiSeedUrls(collectionIds);
  const browser = await launchBrowser();

  try {
    const items = [];
    for (const url of urls) {
      items.push(await fetchAldiProduct(browser, url));
    }
    return items;
  } finally {
    await browser.close();
  }
}

export async function fetchAldiProductByUrl(url) {
  const browser = await launchBrowser();
  try {
    return await fetchAldiProduct(browser, url);
  } finally {
    await browser.close();
  }
}

export function buildSearchResponse(query, items) {
  return {
    source: "aldi",
    query,
    mode: "cache",
    warning:
      "This backend currently searches its cached ALDI catalog. Browser-driven ALDI storefront search extraction is the next step.",
    total: items.length,
    items
  };
}

export function listAldiSeedCollections() {
  return Object.entries(seedCollections).map(([id, entry]) => ({
    id,
    label: entry.label,
    description: entry.description,
    urlCount: Array.isArray(entry.urls) ? entry.urls.length : 0
  }));
}

export function getAldiSeedUrls(collectionIds = []) {
  const chosenIds = collectionIds.length ? collectionIds : DEFAULT_CRAWL_COLLECTIONS;
  const urls = new Set();
  for (const id of chosenIds) {
    const entry = seedCollections[id];
    if (!entry) {
      continue;
    }
    for (const url of entry.urls || []) {
      urls.add(url);
    }
  }
  return [...urls];
}

async function fetchAldiProduct(browser, url) {
  const page = await browser.newPage();

  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
    const payload = await page.evaluate(() => {
      const scripts = [...document.querySelectorAll('script[type="application/ld+json"]')];
      for (const script of scripts) {
        try {
          const parsed = JSON.parse(script.textContent);
          const graph = Array.isArray(parsed?.["@graph"]) ? parsed["@graph"] : [parsed];
          const product = graph.find((entry) => entry?.["@type"] === "Product");
          if (product) {
            return product;
          }
        } catch {
          continue;
        }
      }
      return null;
    });

    if (!payload) {
      throw new Error("Could not find ALDI product structured data.");
    }

    return normalizeAldiProduct(url, payload);
  } finally {
    await page.close();
  }
}

async function launchBrowser() {
  return puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: "new",
    args: ["--no-sandbox", "--disable-gpu"]
  });
}

function normalizeAldiProduct(url, payload) {
  const image = Array.isArray(payload.image) ? payload.image[0] || "" : payload.image || "";
  const price = Number(payload.offers?.price);
  const sizeText = String(payload.size || "").trim();
  const parsedSize = parseSizeText(sizeText);

  return {
    id: `aldi-${extractSlug(url)}`,
    source: "aldi",
    retailer: "ALDI",
    provider: "aldi_storefront",
    productUrl: url,
    title: String(payload.name || "").trim(),
    brand: String(payload.brand?.name || "").trim(),
    category: String(payload.category || "").trim(),
    imageUrl: String(image),
    sizeText,
    unitQuantity: parsedSize.unitQuantity,
    unitType: parsedSize.unitType,
    normalizationStatus: parsedSize.normalizationStatus,
    price: Number.isFinite(price) ? price : null,
    currency: String(payload.offers?.priceCurrency || "USD").trim(),
    fetchedAt: new Date().toISOString(),
    rawSource: {
      type: "aldi_product_page",
      url
    }
  };
}

function extractSlug(url) {
  const match = String(url).match(/\/products\/([^/?#]+)/);
  return match ? match[1] : String(url);
}

function parseSizeText(sizeText) {
  const value = String(sizeText || "").trim().toLowerCase();
  if (!value) {
    return { unitQuantity: null, unitType: "", normalizationStatus: "unparsed" };
  }

  if (value === "per lb") {
    return { unitQuantity: 1, unitType: "lb", normalizationStatus: "parsed" };
  }

  const match = value.match(/(\d+(?:\.\d+)?)\s*(lb|oz|g|kg|ct)\b/);
  if (match) {
    return {
      unitQuantity: Number(match[1]),
      unitType: match[2],
      normalizationStatus: "parsed"
    };
  }

  return { unitQuantity: null, unitType: "", normalizationStatus: "unparsed" };
}
