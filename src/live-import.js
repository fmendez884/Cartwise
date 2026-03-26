const ALDI_RETAILER_ID = "retailer-aldi";
const ALDI_SEED_SOURCE_ID = "source-aldi-seed";
const ALDI_PRODUCT_SOURCE_ID = "source-aldi-product-page";

export const ALDI_STARTER_URLS = [
  "https://shop.aldi.us/store/aldi/products/25720157-bananas-per-lb",
  "https://shop.aldi.us/store/aldi/products/20182512-friendly-farms-whole-milk-toasted-coconut-vanilla-greek-yogurt-4-ct",
  "https://shop.aldi.us/store/aldi/products/19546425-friendly-farms-organic-2-milk-64-fl-oz"
];

export async function importAldiProductFromUrl(productUrl) {
  const url = normalizeAldiProductUrl(productUrl);
  const parsedProduct = await fetchAldiProduct(url);
  return buildAldiImportEnvelope({
    url,
    sourceId: ALDI_PRODUCT_SOURCE_ID,
    sourceName: "Aldi Product Page Import",
    sourceContext: "Single live ALDI product import",
    sourceNotes: "Live product-page import source.",
    seedUrls: [url],
    refreshStatus: "live-import-success",
    rawSource: "live-aldi-product-page",
    note: "Imported from a live ALDI product page.",
    parsedProduct
  });
}

export async function importAldiStarterCatalog() {
  const importedItems = [];

  for (const url of ALDI_STARTER_URLS) {
    try {
      const parsedProduct = await fetchAldiProduct(url);
      importedItems.push(
        buildAldiImportEnvelope({
          url,
          sourceId: ALDI_SEED_SOURCE_ID,
          sourceName: "ALDI Seed Catalog",
          sourceContext: "Curated live ALDI essentials import",
          sourceNotes: "Real ALDI seed catalog fetched from live product pages.",
          seedUrls: ALDI_STARTER_URLS,
          refreshStatus: "seed-import-success",
          rawSource: "live-aldi-seed-catalog",
          note: "Imported from the ALDI seed catalog.",
          parsedProduct
        })
      );
    } catch (error) {
      importedItems.push({
        ok: false,
        url,
        error: error.message
      });
    }
  }

  return importedItems;
}

function extractStructuredProduct(html) {
  const scriptMatches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  for (const match of scriptMatches) {
    try {
      const parsed = JSON.parse(match[1]);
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
}

async function fetchAldiProduct(url) {
  const response = await fetch(url, {
    headers: {
      "user-agent": "personal-planner/0.1 live-import"
    }
  });

  if (!response.ok) {
    throw new Error(`Live import failed: ${response.status} ${response.statusText}`);
  }

  const html = await response.text();
  const structuredProduct = extractStructuredProduct(html);
  if (!structuredProduct) {
    throw new Error("Could not find product structured data on the ALDI product page.");
  }
  return structuredProduct;
}

function buildAldiImportEnvelope({
  url,
  sourceId,
  sourceName,
  sourceContext,
  sourceNotes,
  seedUrls,
  refreshStatus,
  rawSource,
  note,
  parsedProduct
}) {
  const parsed = parseSizeText(parsedProduct.size || "");
  const retailerName = "ALDI";
  const effectiveImage = Array.isArray(parsedProduct.image) ? parsedProduct.image[0] || "" : parsedProduct.image || "";
  const offeredPrice = Number(parsedProduct.offers?.price);

  return {
    ok: true,
    retailer: {
      id: ALDI_RETAILER_ID,
      name: retailerName,
      provider: "aldi_storefront",
      region: "Live ALDI import",
      notes: "Created or updated from live ALDI storefront imports.",
      active: true
    },
    source: {
      id: sourceId,
      retailerId: ALDI_RETAILER_ID,
      name: sourceName,
      provider: "aldi_storefront",
      storeContext: sourceContext,
      seedUrls,
      refreshMode: "manual",
      lastRefreshAt: new Date().toISOString(),
      lastRefreshStatus: refreshStatus,
      notes: sourceNotes,
      active: true
    },
    item: {
      id: `aldi-item-${extractProductSlugOrId(url)}`,
      externalId: extractProductSlugOrId(url),
      storeSourceId: sourceId,
      retailerId: ALDI_RETAILER_ID,
      retailerName,
      productUrl: url,
      imageUrl: String(effectiveImage || ""),
      title: String(parsedProduct.name || "").trim(),
      brand: String(parsedProduct.brand?.name || "").trim(),
      category: String(parsedProduct.category || "").trim(),
      sizeText: String(parsedProduct.size || "").trim(),
      unitQuantity: parsed.unitQuantity,
      unitType: parsed.unitType,
      normalizationStatus: parsed.normalizationStatus,
      price: Number.isFinite(offeredPrice) ? offeredPrice : null,
      salePrice: null,
      currency: String(parsedProduct.offers?.priceCurrency || "USD").trim(),
      lastFetchedAt: new Date().toISOString(),
      rawSnapshot: {
        source: rawSource,
        importedFrom: url
      },
      notes: note
    }
  };
}

export function parseSizeText(sizeText) {
  const value = String(sizeText || "").trim().toLowerCase();
  if (!value) {
    return {
      unitQuantity: null,
      unitType: "",
      normalizationStatus: "unparsed"
    };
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

  return {
    unitQuantity: null,
    unitType: "",
    normalizationStatus: "unparsed"
  };
}

function extractProductSlugOrId(url) {
  const match = url.match(/\/products\/([^/?#]+)/);
  return match ? match[1] : url;
}

function normalizeAldiProductUrl(productUrl) {
  const url = String(productUrl || "").trim();
  if (!url) {
    throw new Error("A product URL is required.");
  }
  if (!/^https:\/\/shop\.aldi\.us\/store\/aldi\/products\//.test(url)) {
    throw new Error("Only shop.aldi.us ALDI product URLs are supported right now.");
  }
  return url;
}
