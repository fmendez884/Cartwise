import * as cheerio from "cheerio";
import puppeteer from "puppeteer-core";

const STOP_AND_SHOP_STOREFRONT_URL = "https://www.instacart.com/store/stop-shop/storefront";
const STOP_AND_SHOP_SEARCH_URL = "https://www.instacart.com/store/stop-shop/s";
const CHROME_PATH = process.env.CHROME_PATH || "/usr/sbin/google-chrome";

const DEFAULT_STOP_SHOP_TARGETS = [
  { id: "storefront", label: "Storefront Mix", description: "Current featured storefront assortment." },
  { id: "produce", label: "Produce", description: "Fruit and vegetable-heavy storefront items." },
  { id: "dairy", label: "Dairy & Eggs", description: "Milk, yogurt, eggs, and cheese." },
  { id: "meat-and-seafood", label: "Meat & Seafood", description: "Protein-heavy storefront items." },
  { id: "snacks-and-candy", label: "Snacks & Candy", description: "Snacks and shelf-stable treats." },
  { id: "frozen", label: "Frozen", description: "Frozen foods and quick meals." },
  { id: "dry-goods-pasta", label: "Dry Goods & Pasta", description: "Shelf-stable dry goods and pasta." },
  { id: "breakfast-foods", label: "Breakfast Foods", description: "Cereal, oats, waffles, and breakfast staples." },
  { id: "canned-goods", label: "Canned Goods", description: "Canned vegetables, soups, and pantry staples." },
  { id: "beverages", label: "Beverages", description: "Drinks, juice, water, and soda." },
  { id: "bakery", label: "Bakery", description: "Bread, bagels, tortillas, and baked goods." }
];

const DEFAULT_STOP_SHOP_DISCOVERY_QUERIES = [
  "milk",
  "eggs",
  "bread",
  "banana",
  "chicken",
  "beef",
  "rice",
  "pasta",
  "cheese",
  "yogurt",
  "coffee",
  "juice",
  "soda",
  "chips",
  "cereal",
  "frozen pizza",
  "ice cream",
  "broccoli",
  "onion",
  "tomato",
  "salmon",
  "pork"
];

export async function fetchStopShopStorefront() {
  const { html, fetchedAt } = await fetchStopShopHtml(STOP_AND_SHOP_STOREFRONT_URL);
  const parsed = parseStopShopStorefront(html, {
    pageUrl: STOP_AND_SHOP_STOREFRONT_URL,
    fetchedAt
  });

  return {
    source: "stop_shop",
    mode: "apollo_storefront",
    url: STOP_AND_SHOP_STOREFRONT_URL,
    total: parsed.items.length,
    items: parsed.items,
    targets: parsed.targets
  };
}

export async function fetchStopShopFullCatalog() {
  const { html, fetchedAt } = await fetchStopShopHtml(STOP_AND_SHOP_STOREFRONT_URL);
  const parsed = parseStopShopStorefront(html, {
    pageUrl: STOP_AND_SHOP_STOREFRONT_URL,
    fetchedAt
  });
  const availableTargets = mergeTargets(parsed.targets, DEFAULT_STOP_SHOP_TARGETS);
  const collectionTargets = availableTargets.map((target) => target.id).filter((targetId) => targetId !== "storefront");
  const browser = await launchBrowser();

  try {
    const crawledItems = [...parsed.items];
    for (const targetId of collectionTargets) {
      const listing = await fetchStopShopBrowserListing(browser, buildStopShopCollectionUrl(targetId), {
        pageType: "collection",
        targetId
      });
      crawledItems.push(...listing.items);
    }

    for (const query of DEFAULT_STOP_SHOP_DISCOVERY_QUERIES) {
      const searchUrl = new URL(STOP_AND_SHOP_SEARCH_URL);
      searchUrl.searchParams.set("k", query);
      const listing = await fetchStopShopBrowserListing(browser, searchUrl.toString(), {
        pageType: "search",
        query
      });
      crawledItems.push(...listing.items);
    }

    const items = dedupeByUrl(crawledItems);
    return {
      source: "stop_shop",
      mode: "browser_full_catalog_crawl",
      targets: availableTargets,
      requestedTargets: collectionTargets,
      discoveryQueries: DEFAULT_STOP_SHOP_DISCOVERY_QUERIES,
      metrics: buildStopShopCoverageMetrics(items, {
        lastRefreshed: new Date().toISOString(),
        crawlTargets: collectionTargets,
        discoveryQueries: DEFAULT_STOP_SHOP_DISCOVERY_QUERIES
      }),
      total: items.length,
      items
    };
  } finally {
    await browser.close();
  }
}

export async function fetchStopShopSearch(query) {
  const normalizedQuery = String(query || "").trim();
  if (!normalizedQuery) {
    return {
      source: "stop_shop",
      query: "",
      mode: "browser_search",
      total: 0,
      items: []
    };
  }

  const browser = await launchBrowser();

  try {
    const searchUrl = new URL(STOP_AND_SHOP_SEARCH_URL);
    searchUrl.searchParams.set("k", normalizedQuery);
    const listing = await fetchStopShopBrowserListing(browser, searchUrl.toString(), {
      pageType: "search",
      query: normalizedQuery
    });
    return {
      source: "stop_shop",
      query: normalizedQuery,
      mode: "browser_search",
      total: listing.items.length,
      items: listing.items
    };
  } finally {
    await browser.close();
  }
}

export async function fetchStopShopCrawl(targetIds = []) {
  const { html, fetchedAt } = await fetchStopShopHtml(STOP_AND_SHOP_STOREFRONT_URL);
  const parsed = parseStopShopStorefront(html, {
    pageUrl: STOP_AND_SHOP_STOREFRONT_URL,
    fetchedAt
  });
  const availableTargets = mergeTargets(parsed.targets, DEFAULT_STOP_SHOP_TARGETS);
  const requestedTargets = normalizeRequestedTargets(targetIds, availableTargets);
  let items = filterStopShopItemsByTargets(parsed.items, requestedTargets);
  const collectionTargets = requestedTargets.filter((targetId) => targetId !== "storefront");

  if (collectionTargets.length) {
    const browser = await launchBrowser();
    try {
      const crawledItems = [];
      for (const targetId of collectionTargets) {
        const listing = await fetchStopShopBrowserListing(browser, buildStopShopCollectionUrl(targetId), {
          pageType: "collection",
          targetId
        });
        crawledItems.push(...listing.items);
      }
      items = dedupeByUrl([...items, ...crawledItems]);
    } finally {
      await browser.close();
    }
  }

  return {
    source: "stop_shop",
    mode: collectionTargets.length ? "browser_collection_crawl" : "apollo_storefront_crawl",
    targets: availableTargets,
    requestedTargets,
    metrics: buildStopShopCoverageMetrics(items, {
      lastRefreshed: new Date().toISOString(),
      crawlTargets: requestedTargets
    }),
    total: items.length,
    items
  };
}

export function buildStopShopStatus(cache) {
  const source = cache?.sources?.stop_shop || { items: [], updatedAt: null };
  return {
    source: "stop_shop",
    retailer: "Stop & Shop",
    mode: source.lastMode || "apollo_storefront",
    itemCount: Array.isArray(source.items) ? source.items.length : 0,
    updatedAt: source.updatedAt || null,
    metrics:
      source.metrics ||
      buildStopShopCoverageMetrics(source.items || [], {
        lastRefreshed: source.updatedAt || null
      }),
    background: source.background || null,
    crawlTargets: DEFAULT_STOP_SHOP_TARGETS,
    discoveryQueries: DEFAULT_STOP_SHOP_DISCOVERY_QUERIES
  };
}

export function buildStopShopSearchResponse(query, items) {
  return {
    source: "stop_shop",
    query,
    mode: "cache",
    total: items.length,
    items
  };
}

export function normalizeStopShopRenderedSearchItems(cards, fetchedAt = new Date().toISOString()) {
  const items = [];

  for (const card of Array.isArray(cards) ? cards : []) {
    const normalized = normalizeStopShopRenderedSearchCard(card, fetchedAt);
    if (normalized) {
      items.push(normalized);
    }
  }

  return dedupeByUrl(items);
}

export function buildStopShopCoverageMetrics(items, options = {}) {
  const normalizedItems = Array.isArray(items) ? items : [];
  const categories = new Set();
  let itemsWithSalePrice = 0;
  let comparableItems = 0;
  let itemsWithPricePerUnit = 0;

  for (const item of normalizedItems) {
    const itemCategories =
      Array.isArray(item?.categories) && item.categories.length
        ? item.categories
        : item?.category
          ? [item.category]
          : [];

    for (const category of itemCategories) {
      if (category) {
        categories.add(String(category).trim());
      }
    }
    if (item?.salePrice != null && Number.isFinite(Number(item.salePrice))) {
      itemsWithSalePrice += 1;
    }
    if (item?.pricePerUnit?.price != null && item?.pricePerUnit?.unit) {
      itemsWithPricePerUnit += 1;
    }
    if (item?.unitQuantity != null && item?.unitType) {
      comparableItems += 1;
    }
  }

  return {
    itemsDiscovered: normalizedItems.length,
    categoriesCovered: categories.size,
    categoryNames: [...categories].sort(),
    itemsWithSalePrice,
    itemsWithPricePerUnit,
    comparableItems,
    lastRefreshed: options.lastRefreshed || null,
    crawlTargets: Array.isArray(options.crawlTargets) ? options.crawlTargets : [],
    discoveryQueries: Array.isArray(options.discoveryQueries) ? options.discoveryQueries : []
  };
}

export function parseStopShopStorefront(html, options = {}) {
  const pageUrl = options.pageUrl || STOP_AND_SHOP_STOREFRONT_URL;
  const fetchedAt = options.fetchedAt || new Date().toISOString();
  const apollo = extractApolloState(html);
  const apolloItems = apollo ? parseStopShopApolloItems(apollo, fetchedAt) : [];
  const cardItems = parseStopShopCardItems(html, fetchedAt, pageUrl);
  const items = mergeStopShopItems(apolloItems, cardItems);
  const targets = apollo ? discoverStopShopTargets(apollo) : DEFAULT_STOP_SHOP_TARGETS;

  return {
    items,
    targets
  };
}

async function fetchStopShopHtml(url) {
  const response = await fetch(url, {
    headers: {
      "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36",
      accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "accept-language": "en-US,en;q=0.9"
    }
  });

  if (!response.ok) {
    throw new Error(`Stop & Shop storefront fetch failed: ${response.status} ${response.statusText}`);
  }

  return {
    html: await response.text(),
    fetchedAt: new Date().toISOString()
  };
}

function extractApolloState(html) {
  const $ = cheerio.load(html);
  const encoded = $("#node-apollo-state").html();
  if (!encoded) {
    return null;
  }

  try {
    return JSON.parse(decodeURIComponent(encoded));
  } catch {
    return null;
  }
}

function parseStopShopApolloItems(apollo, fetchedAt) {
  const groups = [];

  for (const group of Object.values(apollo?.Items || {})) {
    if (Array.isArray(group?.items)) {
      groups.push(group.items);
    }
  }

  for (const group of Object.values(apollo?.DiscoveryDiscoverItems || {})) {
    if (Array.isArray(group?.discoverItems?.items)) {
      groups.push(group.discoverItems.items);
    }
  }

  for (const group of Object.values(apollo?.DiscoveryProductCategoryItems || {})) {
    if (Array.isArray(group?.productCategoryItems?.items)) {
      groups.push(group.productCategoryItems.items);
    }
  }

  const items = [];
  for (const group of groups) {
    for (const item of group) {
      const normalized = mapApolloItemToStoreItem(item, fetchedAt);
      if (normalized) {
        items.push(normalized);
      }
    }
  }

  return dedupeByUrl(items);
}

function mapApolloItemToStoreItem(item, fetchedAt) {
  const evergreenUrl = String(item?.evergreenUrl || "").trim();
  if (!evergreenUrl) {
    return null;
  }

  const productUrl = evergreenUrl.startsWith("http")
    ? evergreenUrl
    : `https://www.instacart.com/store/stop-shop/products/${evergreenUrl}`;
  const imageUrl = normalizeImageUrl(item?.viewSection?.itemImage?.url || item?.viewSection?.itemTransparentImage?.url || "");
  const sizeText = String(item?.size || "").trim();
  const normalized = parseSizeText(sizeText);
  const priceView = item?.price?.viewSection || {};
  const currentPrice = firstFiniteNumber([
    priceView.priceValueString,
    priceView.priceString
  ]);
  const listPrice = firstFiniteNumber([
    priceView.fullPriceString
  ]);
  const tracking = item?.viewSection?.trackingProperties || {};
  const categoryMetadata = buildCategoryMetadata(
    String(tracking.product_category_name || "").trim(),
    titleCase(String(item?.collection?.name || "").trim())
  );
  const title = String(item?.name || "").trim();
  const brand = normalizeBrand(item?.brandName || "");
  const pricePerUnit = extractPricePerUnitFromApollo(item);

  return {
    id: `stop-shop-${item.id || item.productId || evergreenUrl}`,
    source: "stop_shop",
    retailer: "Stop & Shop",
    provider: "instacart_storefront",
    productUrl,
    title,
    brand,
    category: categoryMetadata.primaryCategory,
    primaryCategory: categoryMetadata.primaryCategory,
    categories: categoryMetadata.categories,
    categoryGroups: categoryMetadata.categoryGroups,
    imageUrl,
    sizeText,
    unitQuantity: normalized.unitQuantity,
    unitType: normalized.unitType,
    normalizationStatus: normalized.normalizationStatus,
    price: listPrice ?? currentPrice,
    salePrice: listPrice != null && currentPrice != null && currentPrice < listPrice ? currentPrice : null,
    listPrice,
    dealText: currentPrice != null && listPrice != null && currentPrice < listPrice ? "Sale" : "",
    pricePerUnit,
    currency: "USD",
    fetchedAt,
    rawSource: {
      type: "stop_shop_apollo_item",
      sourceId: item.id || "",
      productId: String(item?.productId || ""),
      evergreenUrl
    }
  };
}

function extractPricePerUnitFromApollo(item) {
  const strings = [
    item?.price?.parWeightTotalEstimate?.viewSection?.pricePerUnitString,
    item?.price?.viewSection?.itemCard?.pricePerUnitString,
    item?.price?.viewSection?.itemDetails?.pricePerUnitString
  ].filter(Boolean);

  for (const value of strings) {
    const match = String(value).match(/\$([0-9]+(?:\.[0-9]{1,2})?)\s*\/\s*(lb|oz|ct|each|pkg|gal|fl oz)/i);
    if (match) {
      return {
        price: Number(match[1]),
        unit: match[2].toLowerCase()
      };
    }
  }

  return null;
}

function parseStopShopCardItems(html, fetchedAt, pageUrl) {
  const $ = cheerio.load(html);
  const items = [];

  $('li[data-testid^="item_list_item_"] h3').each((_, element) => {
    const card = $(element);
    const link = card.find('a[href^="/store/stop-shop/products/"]').first();
    if (!link.length) {
      return;
    }

    const href = String(link.attr("href") || "").trim();
    const productUrl = href.startsWith("http") ? href : `https://www.instacart.com${href}`;
    const imageUrl = normalizeImageUrl(String(card.find('img[data-testid="item-card-image"]').first().attr("src") || ""));
    const blockText = normalizeWhitespace(card.text());
    const title = extractTitle(card, blockText);
    const sizeText = extractSizeText(blockText);
    const price = extractScreenReaderPrice(card, /Current price:\s*\$([0-9]+(?:\.[0-9]{1,2})?)/i);
    const salePrice = extractVisibleSalePrice(blockText, price);
    const listPrice = extractListPrice(blockText);
    const normalized = parseSizeText(sizeText);
    const pricePerUnit = extractPricePerUnit(blockText);
    const externalId = extractExternalId(href);
    const dealText = extractDealText(blockText, listPrice, salePrice);
    const categoryMetadata = buildCategoryMetadata(inferCategory(blockText));

    items.push({
      id: `stop-shop-${externalId}`,
      source: "stop_shop",
      retailer: "Stop & Shop",
      provider: "instacart_storefront",
      productUrl,
      title,
      brand: inferBrand(title),
      category: categoryMetadata.primaryCategory,
      primaryCategory: categoryMetadata.primaryCategory,
      categories: categoryMetadata.categories,
      categoryGroups: categoryMetadata.categoryGroups,
      imageUrl,
      sizeText,
      unitQuantity: normalized.unitQuantity,
      unitType: normalized.unitType,
      normalizationStatus: normalized.normalizationStatus,
      price: listPrice ?? salePrice ?? price,
      salePrice: listPrice != null && salePrice != null && salePrice < listPrice ? salePrice : null,
      listPrice,
      dealText,
      pricePerUnit,
      currency: "USD",
      fetchedAt,
      rawSource: {
        type: "stop_shop_storefront_card",
        url: pageUrl,
        text: blockText
      }
    });
  });

  return dedupeByUrl(items);
}

function normalizeStopShopRenderedSearchCard(card, fetchedAt, meta = {}) {
  const href = String(card?.href || "").trim();
  if (!href) {
    return null;
  }

  const productUrl = href.startsWith("http") ? href : `https://www.instacart.com${href}`;
  const blockText = normalizeWhitespace(card?.text || "");
  const title = String(card?.title || "").trim() || extractTitleFromText(blockText);
  const sizeText = extractSizeText(blockText);
  const listPrice = extractListPrice(blockText);
  const currentPrice = extractCurrentPriceFromText(blockText);
  const visibleSalePrice = extractVisibleSalePrice(blockText, currentPrice);
  const salePrice =
    listPrice != null && visibleSalePrice != null && visibleSalePrice < listPrice ? visibleSalePrice : null;
  const normalized = parseSizeText(sizeText);
  const externalId = extractExternalId(href);
  const dealText = extractDealText(blockText, listPrice, salePrice);
  const categoryMetadata = buildCategoryMetadata(inferCategory(blockText));

  return {
    id: `stop-shop-${externalId}`,
    source: "stop_shop",
    retailer: "Stop & Shop",
    provider: "instacart_storefront",
    productUrl,
    title: title || "Unknown item",
    brand: inferBrand(title),
    category: categoryMetadata.primaryCategory,
    primaryCategory: categoryMetadata.primaryCategory,
    categories: categoryMetadata.categories,
    categoryGroups: categoryMetadata.categoryGroups,
    imageUrl: normalizeImageUrl(card?.imageUrl || ""),
    sizeText,
    unitQuantity: normalized.unitQuantity,
    unitType: normalized.unitType,
    normalizationStatus: normalized.normalizationStatus,
    price: listPrice ?? salePrice ?? currentPrice,
    salePrice,
    listPrice,
    dealText,
    pricePerUnit: extractPricePerUnit(blockText),
    currency: "USD",
    fetchedAt,
    rawSource: {
      type: meta.pageType === "collection" ? "stop_shop_browser_collection_card" : "stop_shop_browser_search_card",
      href,
      text: blockText,
      targetId: meta.targetId || "",
      query: meta.query || ""
    }
  };
}

function discoverStopShopTargets(apollo) {
  const collections = [];
  for (const entry of Object.values(apollo?.DepartmentNavCollections || {})) {
    const deptCollections = entry?.deptCollections || [];
    for (const collection of deptCollections) {
      const slug = String(collection?.slug || "").trim();
      const name = String(collection?.name || "").trim();
      if (!slug || !name) {
        continue;
      }

      collections.push({
        id: slug,
        label: name,
        description: `Stop & Shop ${name} department.`
      });
    }
  }

  return mergeTargets(collections, DEFAULT_STOP_SHOP_TARGETS);
}

function mergeStopShopItems(primaryItems, fallbackItems) {
  const byUrl = new Map();

  for (const item of fallbackItems) {
    byUrl.set(item.productUrl, item);
  }

  for (const item of primaryItems) {
    const existing = byUrl.get(item.productUrl);
    byUrl.set(item.productUrl, {
      ...existing,
      ...item,
      imageUrl: item.imageUrl || existing?.imageUrl || "",
      sizeText: item.sizeText || existing?.sizeText || "",
      category: item.category || existing?.category || "",
      primaryCategory: item.primaryCategory || existing?.primaryCategory || item.category || existing?.category || "",
      categories: mergeTextLists(item.categories, existing?.categories, item.category, existing?.category),
      categoryGroups: mergeTextLists(item.categoryGroups, existing?.categoryGroups),
      pricePerUnit: item.pricePerUnit || existing?.pricePerUnit || null,
      rawSource: item.rawSource || existing?.rawSource || null
    });
  }

  return [...byUrl.values()];
}

function mergeTargets(dynamicTargets, defaults) {
  const byId = new Map();
  for (const target of [...defaults, ...dynamicTargets]) {
    byId.set(target.id, target);
  }
  return [...byId.values()];
}

function normalizeRequestedTargets(targetIds, availableTargets) {
  const available = new Set(availableTargets.map((target) => target.id));
  const requested = Array.isArray(targetIds)
    ? targetIds.map((entry) => String(entry).trim()).filter(Boolean)
    : [];
  if (!requested.length) {
    return ["storefront"];
  }
  return requested.filter((entry) => available.has(entry));
}

function filterStopShopItemsByTargets(items, targetIds) {
  if (!Array.isArray(targetIds) || !targetIds.length || targetIds.includes("storefront")) {
    return items;
  }

  return items.filter((item) => {
    const haystack = normalizeWhitespace(
      [item.title, item.primaryCategory, ...(Array.isArray(item.categories) ? item.categories : []), ...(Array.isArray(item.categoryGroups) ? item.categoryGroups : [])]
        .filter(Boolean)
        .join(" ")
    );
    return targetIds.some((targetId) => matchesStopShopTarget(haystack, targetId));
  });
}

function buildCategoryMetadata(...candidates) {
  const categories = mergeTextLists(...candidates);
  const primaryCategory = categories[0] || "";
  const categoryGroups = mergeTextLists(...categories.map(classifyCategoryGroup));

  return {
    primaryCategory,
    categories,
    categoryGroups
  };
}

function classifyCategoryGroup(category) {
  const normalized = String(category || "").toLowerCase();
  if (!normalized) {
    return "";
  }
  if (/(milk|yogurt|cheese|egg|dairy|cream|butter)/i.test(normalized)) {
    return "Dairy & Eggs";
  }
  if (/(banana|produce|fruit|vegetable|lettuce|pepper|onion|tomato|broccoli|salad|avocado|apple|berry|grape)/i.test(normalized)) {
    return "Produce";
  }
  if (/(chicken|beef|pork|meat|seafood|fish|salmon|shrimp|protein)/i.test(normalized)) {
    return "Meat & Seafood";
  }
  if (/(chip|cookie|snack|candy|pretzel|cracker)/i.test(normalized)) {
    return "Snacks & Candy";
  }
  if (/(frozen|ice cream|pizza|waffle)/i.test(normalized)) {
    return "Frozen";
  }
  if (/(pasta|rice|canned|pantry|dry goods|soup|beans|cereal|oat|breakfast)/i.test(normalized)) {
    return "Pantry";
  }
  if (/(bread|bagel|bakery|tortilla)/i.test(normalized)) {
    return "Bakery";
  }
  if (/(juice|water|soda|coffee|tea|beverage)/i.test(normalized)) {
    return "Beverages";
  }
  return titleCase(String(category || "").trim());
}

function mergeTextLists(...groups) {
  return [...new Set(groups.flat().map((value) => String(value || "").trim()).filter(Boolean))];
}

function titleCase(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase())
    .trim();
}

function matchesStopShopTarget(text, targetId) {
  const normalized = String(targetId || "").toLowerCase();
  if (normalized === "produce") {
    return /(banana|berry|grape|avocado|cucumber|pepper|onion|produce|fruit|vegetable)/i.test(text);
  }
  if (normalized === "dairy" || normalized === "dairy-and-eggs") {
    return /(milk|egg|cheese|yogurt|dairy)/i.test(text);
  }
  if (normalized === "meat-and-seafood") {
    return /(chicken|beef|meat|seafood|rotisserie|nugget|protein)/i.test(text);
  }
  if (normalized === "snacks-and-candy") {
    return /(chip|cookie|pretzel|snack|candy|goldfish)/i.test(text);
  }
  return text.toLowerCase().includes(normalized.replaceAll("-", " "));
}

function dedupeByUrl(items) {
  const byUrl = new Map();
  for (const item of items) {
    byUrl.set(item.productUrl, item);
  }
  return [...byUrl.values()];
}

function extractTitle(card, blockText) {
  const title = card
    .find("img[data-testid='item-card-image']")
    .first()
    .attr("alt");

  if (title) {
    return String(title).trim();
  }

  const match = blockText.match(/(?:With loyalty card\s+)?([A-Za-z0-9'&().,+/% -]+?)\s+(?:★★★★★|[0-9]+(?:\.[0-9]+)?\s*(?:oz|lb|ct|gal|fl oz|qt|pkg|each))/);
  return match ? match[1].trim() : "Unknown item";
}

function extractScreenReaderPrice(card, pattern) {
  const srText = card.find(".screen-reader-only").first().text().replace(/\s+/g, " ").trim();
  const match = srText.match(pattern);
  if (!match) {
    return null;
  }
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : null;
}

function extractVisibleSalePrice(text, currentPrice) {
  const compact = text.replace(/\s+/g, "");
  const current = Number(currentPrice);
  if (Number.isFinite(current)) {
    const currentCompact = current.toFixed(2).replace(".", "");
    const match = compact.match(new RegExp(`Currentprice:\\$[0-9]+(?:\\.[0-9]{2})?\\$(${currentCompact})reg\\.`, "i"));
    if (match) {
      return current;
    }
  }

  const explicit = compact.match(/Currentprice:\$[0-9]+(?:\.[0-9]{2})?\$([0-9]+)([0-9]{2})reg\./i);
  if (!explicit) {
    return null;
  }
  const value = Number(`${explicit[1]}.${explicit[2]}`);
  return Number.isFinite(value) ? value : null;
}

function extractCurrentPriceFromText(text) {
  const match = String(text || "").match(/Current price:\s*\$([0-9]+(?:\.[0-9]{1,2})?)/i);
  if (!match) {
    return null;
  }
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : null;
}

function extractDealText(text, listPrice, salePrice) {
  const raw = String(text || "");
  if (Number.isFinite(Number(listPrice)) && Number.isFinite(Number(salePrice)) && Number(salePrice) < Number(listPrice)) {
    if (/with loyalty card/i.test(raw)) {
      return "With loyalty card";
    }
    if (/sale/i.test(raw)) {
      return "Sale";
    }
    return "Discount";
  }
  return "";
}

function extractListPrice(text) {
  const match = text.match(/reg\.\s*\$([0-9]+(?:\.[0-9]{1,2})?)/i);
  if (!match) {
    return null;
  }
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : null;
}

function extractPricePerUnit(text) {
  const match = text.match(/\$([0-9]+(?:\.[0-9]{1,2})?)\s*\/\s*(lb|oz|ct|each|pkg|gal|fl oz)/i);
  if (!match) {
    return null;
  }
  return {
    price: Number(match[1]),
    unit: match[2].toLowerCase()
  };
}

function extractSizeText(text) {
  const patterns = [
    /(?:^|[^\d])(\d+\s*x\s*\d+(?:\.\d+)?\s*(?:fl oz|oz))\b/i,
    /(?:^|[^\d.])(\d+(?:\.\d+)?\s*(?:fl oz|oz|lb|ct|gal|qt))\b/i,
    /(?:^|[^\d.])(\d+\s*each)\b/i
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      return (match[1] || match[0]).trim();
    }
  }

  return "";
}

function extractExternalId(href) {
  const match = String(href).match(/\/products\/([^/?#]+)/);
  return match ? match[1] : String(href);
}

function extractTitleFromText(text) {
  const normalized = normalizeWhitespace(text)
    .replace(/^Add/i, "")
    .replace(/Current price:\s*\$[0-9]+(?:\.[0-9]{1,2})?/i, "")
    .replace(/\$[0-9]+(?:\.[0-9]{2})?/g, "")
    .replace(/\breg\.\s*\$[0-9]+(?:\.[0-9]{1,2})?/gi, "")
    .replace(/reg\./gi, " ")
    .replace(/With loyalty card/gi, "")
    .replace(/Best seller|Store choice|Sponsored|Whole|2%|1%/gi, " ")
    .replace(/Many in stock/gi, " ")
    .replace(/★★★★★/g, " ")
    .replace(/\([0-9]+\)/g, " ")
    .trim();

  const sizeText = extractSizeText(normalized);
  const title = sizeText ? normalized.replace(sizeText, "").trim() : normalized;
  return title.replace(/\s+/g, " ").trim();
}

function normalizeImageUrl(url) {
  if (!url) {
    return "";
  }
  return String(url).split(" ")[0].trim();
}

function extractPreferredImageUrl(image) {
  if (!image) {
    return "";
  }

  const src = String(image.getAttribute("src") || "").trim();
  if (src) {
    return src;
  }

  const srcset = String(image.getAttribute("srcset") || "").trim();
  if (!srcset) {
    return "";
  }

  const candidates = srcset
    .split(/,\s+(?=https?:\/\/)/i)
    .map((entry) => entry.trim().split(/\s+/)[0])
    .filter(Boolean);

  return candidates[0] || "";
}

async function launchBrowser() {
  return puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: "new",
    args: ["--no-sandbox", "--disable-gpu"]
  });
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchStopShopBrowserListing(browser, url, meta = {}) {
  const page = await browser.newPage();

  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 90000 });
    await page.waitForSelector('a[href*="/products/"]', { timeout: 30000 });
    await expandStopShopListing(page);

    const fetchedAt = new Date().toISOString();
    const cards = await page.evaluate(() => {
      const anchors = [...document.querySelectorAll('a[href*="/products/"]')];
      const seen = new Set();
      const items = [];

      for (const anchor of anchors) {
        const href = String(anchor.getAttribute("href") || "").trim();
        if (!href || seen.has(href)) {
          continue;
        }

        const card = anchor.closest('li, [aria-label="product card"], [role="group"]') || anchor.parentElement;
        if (!card) {
          continue;
        }

        seen.add(href);
        const image = card.querySelector('img[data-testid="item-card-image"], img[data-testid="item-image"], img');
        const src = String(image?.getAttribute("src") || "").trim();
        const srcset = String(image?.getAttribute("srcset") || "").trim();
        const imageUrl = src
          ? src
          : srcset
              .split(/,\s+(?=https?:\/\/)/i)
              .map((entry) => entry.trim().split(/\s+/)[0])
              .filter(Boolean)[0] || "";
        items.push({
          href,
          title: String(image?.getAttribute("alt") || "").trim(),
          imageUrl,
          text: String(card.textContent || "").replace(/\s+/g, " ").trim()
        });
      }

      return items;
    });

    return {
      url,
      fetchedAt,
      items: dedupeByUrl(
        cards
          .map((card) => normalizeStopShopRenderedSearchCard(card, fetchedAt, meta))
          .filter(Boolean)
      )
    };
  } finally {
    await page.close();
  }
}

function buildStopShopCollectionUrl(targetId) {
  return `https://www.instacart.com/store/stop-shop/collections/${encodeURIComponent(String(targetId || "").trim())}`;
}

async function expandStopShopListing(page) {
  let previousCount = 0;
  let stablePasses = 0;

  for (let attempt = 0; attempt < 16; attempt += 1) {
    const count = await page.evaluate(() => document.querySelectorAll('a[href*="/products/"]').length);
    if (count <= previousCount) {
      stablePasses += 1;
    } else {
      stablePasses = 0;
      previousCount = count;
    }

    if (stablePasses >= 2) {
      break;
    }

    const clicked = await page.evaluate(() => {
      const button = [...document.querySelectorAll("button")]
        .find((entry) => /load more/i.test(String(entry.textContent || "").trim()));
      if (!button) {
        return false;
      }
      button.click();
      return true;
    });

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await delay(clicked ? 2200 : 1500);
  }
}

function inferBrand(title) {
  const value = String(title || "").trim();
  if (!value) {
    return "";
  }
  const firstWord = value.split(/\s+/)[0];
  return firstWord.length > 2 ? firstWord : "";
}

function normalizeBrand(value) {
  return String(value || "")
    .trim()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function inferCategory(text) {
  if (/chicken|beef|meat|seafood/i.test(text)) return "Meat & Seafood";
  if (/cheese/i.test(text)) return "Cheese";
  if (/banana|strawberr|grapes|avocado|onion|pepper|cucumber|tomato|produce|fruit/i.test(text)) return "Produce";
  if (/egg|milk|yogurt/i.test(text)) return "Dairy & Eggs";
  if (/chip|cookie|pretzel|snack/i.test(text)) return "Snacks & Candy";
  return "";
}

function parseSizeText(sizeText) {
  const value = String(sizeText || "").trim().toLowerCase();
  if (!value) {
    return { unitQuantity: null, unitType: "", normalizationStatus: "unparsed" };
  }

  const xMatch = value.match(/(\d+)\s*x\s*(\d+(?:\.\d+)?)\s*(fl oz|oz)/);
  if (xMatch) {
    return {
      unitQuantity: Number(xMatch[1]) * Number(xMatch[2]),
      unitType: xMatch[3],
      normalizationStatus: "parsed"
    };
  }

  const match = value.match(/(\d+(?:\.\d+)?)\s*(lb|oz|fl oz|g|kg|ct|gal|qt|each)\b/);
  if (match) {
    return {
      unitQuantity: Number(match[1]),
      unitType: match[2],
      normalizationStatus: "parsed"
    };
  }

  if (/per\s+lb/i.test(value)) {
    return {
      unitQuantity: 1,
      unitType: "lb",
      normalizationStatus: "parsed"
    };
  }

  return { unitQuantity: null, unitType: "", normalizationStatus: "unparsed" };
}

function firstFiniteNumber(values) {
  for (const value of values) {
    const stringValue = String(value ?? "").trim();
    if (!stringValue) {
      continue;
    }
    const parsed = Number(stringValue.replace(/[^0-9.]/g, ""));
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return null;
}

function normalizeWhitespace(value) {
  return String(value || "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
