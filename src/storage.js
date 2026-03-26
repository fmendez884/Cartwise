import fs from "node:fs/promises";
import path from "node:path";
import { nowIso } from "./utils.js";

const EMPTY_STORE = {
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

export async function loadStore(storePath) {
  try {
    const raw = await fs.readFile(storePath, "utf8");
    const parsed = JSON.parse(raw);
    return {
      items: Array.isArray(parsed?.items) ? parsed.items : [],
      grocery: normalizeGroceryStore(parsed?.grocery),
      googleSync: {
        mappings: parsed?.googleSync?.mappings || {},
        lastRunAt: parsed?.googleSync?.lastRunAt || null,
        lastResult: parsed?.googleSync?.lastResult || null
      }
    };
  } catch (error) {
    if (error.code === "ENOENT") {
      return structuredClone(EMPTY_STORE);
    }
    throw error;
  }
}

export async function saveStore(storePath, store) {
  await fs.mkdir(path.dirname(storePath), { recursive: true });
  await fs.writeFile(storePath, `${JSON.stringify(store, null, 2)}\n`, "utf8");
}

export async function loadJsonFile(filePath) {
  const raw = await fs.readFile(filePath, "utf8");
  return JSON.parse(raw);
}

export function upsertItem(store, input) {
  const now = nowIso();
  const normalized = normalizeItem(input, now);
  const existingIndex = store.items.findIndex((item) => item.id === normalized.id);
  if (existingIndex >= 0) {
    normalized.createdAt = store.items[existingIndex].createdAt;
    store.items[existingIndex] = normalized;
  } else {
    store.items.push(normalized);
  }
  return normalized;
}

export function deleteItem(store, id) {
  const existing = store.items.find((item) => item.id === id) || null;
  store.items = store.items.filter((item) => item.id !== id);
  return existing;
}

export function upsertRetailer(store, input) {
  const now = nowIso();
  const normalized = normalizeRetailer(input, now);
  return upsertById(store.grocery.retailers, normalized);
}

export function upsertStoreSource(store, input) {
  const now = nowIso();
  const normalized = normalizeStoreSource(input, now);
  return upsertById(store.grocery.storeSources, normalized);
}

export function upsertStoreItem(store, input) {
  const now = nowIso();
  const normalized = normalizeStoreItem(input, now);
  return upsertStoreItemByIdentity(store.grocery.storeItems, normalized);
}

export function upsertShoppingListEntry(store, input) {
  const now = nowIso();
  const normalized = normalizeShoppingListEntry(input, now);
  return upsertById(store.grocery.shoppingListEntries, normalized);
}

export function deleteShoppingListEntry(store, id) {
  const existing = store.grocery.shoppingListEntries.find((entry) => entry.id === id) || null;
  store.grocery.shoppingListEntries = store.grocery.shoppingListEntries.filter((entry) => entry.id !== id);
  return existing;
}

export function upsertBasketRequest(store, input) {
  const now = nowIso();
  const normalized = normalizeBasketRequest(input, now);
  return upsertById(store.grocery.basketRequests, normalized);
}

export function upsertBasketRecommendation(store, input) {
  const now = nowIso();
  const normalized = normalizeBasketRecommendation(input, now);
  return upsertById(store.grocery.basketRecommendations, normalized);
}

export function buildGroceryState(store) {
  return {
    retailers: [...store.grocery.retailers].sort((a, b) => a.name.localeCompare(b.name)),
    storeSources: [...store.grocery.storeSources].sort((a, b) => a.name.localeCompare(b.name)),
    storeItems: [...store.grocery.storeItems].sort((a, b) => {
      const retailerA = a.retailerName || "";
      const retailerB = b.retailerName || "";
      return `${retailerA} ${a.title}`.localeCompare(`${retailerB} ${b.title}`);
    }),
    shoppingListEntries: [...store.grocery.shoppingListEntries],
    basketRequests: [...store.grocery.basketRequests],
    basketRecommendations: [...store.grocery.basketRecommendations]
  };
}

function normalizeItem(input, now) {
  return {
    id: String(input.id || cryptoRandomId()),
    type: normalizeType(input.type),
    title: String(input.title || "").trim(),
    date: String(input.date || "").trim(),
    startTime: String(input.startTime || "").trim(),
    endTime: String(input.endTime || "").trim(),
    notes: String(input.notes || "").trim(),
    exportToGoogle: Boolean(input.exportToGoogle),
    done: Boolean(input.done),
    createdAt: input.createdAt || now,
    updatedAt: now
  };
}

function normalizeRetailer(input, now) {
  return {
    id: String(input.id || cryptoRandomId()),
    name: String(input.name || "").trim(),
    provider: String(input.provider || "").trim(),
    region: String(input.region || "").trim(),
    notes: String(input.notes || "").trim(),
    active: input.active !== false,
    createdAt: input.createdAt || now,
    updatedAt: now
  };
}

function normalizeStoreSource(input, now) {
  return {
    id: String(input.id || cryptoRandomId()),
    retailerId: String(input.retailerId || "").trim(),
    name: String(input.name || "").trim(),
    provider: String(input.provider || "").trim(),
    storeContext: String(input.storeContext || "").trim(),
    seedUrls: Array.isArray(input.seedUrls)
      ? input.seedUrls.map((value) => String(value).trim()).filter(Boolean)
      : [],
    refreshMode: String(input.refreshMode || "manual").trim(),
    lastRefreshAt: input.lastRefreshAt || null,
    lastRefreshStatus: String(input.lastRefreshStatus || "").trim(),
    notes: String(input.notes || "").trim(),
    active: input.active !== false,
    createdAt: input.createdAt || now,
    updatedAt: now
  };
}

function normalizeStoreItem(input, now) {
  const categoryMetadata = normalizeCategoryMetadata(input);

  return {
    id: String(input.id || cryptoRandomId()),
    storeSourceId: String(input.storeSourceId || "").trim(),
    retailerId: String(input.retailerId || "").trim(),
    retailerName: String(input.retailerName || "").trim(),
    externalId: String(input.externalId || "").trim(),
    productUrl: String(input.productUrl || "").trim(),
    imageUrl: String(input.imageUrl || "").trim(),
    title: String(input.title || "").trim(),
    brand: String(input.brand || "").trim(),
    category: categoryMetadata.primaryCategory,
    primaryCategory: categoryMetadata.primaryCategory,
    categories: categoryMetadata.categories,
    categoryGroups: categoryMetadata.categoryGroups,
    sizeText: String(input.sizeText || "").trim(),
    unitQuantity: coerceNullableNumber(input.unitQuantity),
    unitType: String(input.unitType || "").trim(),
    normalizationStatus: String(input.normalizationStatus || "unparsed").trim(),
    price: coerceNullableNumber(input.price),
    salePrice: coerceNullableNumber(input.salePrice),
    listPrice: coerceNullableNumber(input.listPrice),
    dealText: String(input.dealText || "").trim(),
    pricePerUnit: normalizePricePerUnit(input.pricePerUnit),
    currency: String(input.currency || "USD").trim(),
    lastFetchedAt: input.lastFetchedAt || null,
    rawSnapshot: input.rawSnapshot ?? null,
    notes: String(input.notes || "").trim(),
    createdAt: input.createdAt || now,
    updatedAt: now
  };
}

function normalizeBasketRequest(input, now) {
  return {
    id: String(input.id || cryptoRandomId()),
    name: String(input.name || "Weekly Basket").trim(),
    notes: String(input.notes || "").trim(),
    targets: Array.isArray(input.targets)
      ? input.targets.map((target) => normalizeBasketTarget(target))
      : [],
    createdAt: input.createdAt || now,
    updatedAt: now
  };
}

function normalizeShoppingListEntry(input, now) {
  return {
    id: String(input.id || cryptoRandomId()),
    storeItemId: String(input.storeItemId || "").trim(),
    quantity: coercePositiveInteger(input.quantity, 1),
    checked: Boolean(input.checked),
    notes: String(input.notes || "").trim(),
    createdAt: input.createdAt || now,
    updatedAt: now
  };
}

function normalizeBasketTarget(input) {
  return {
    id: String(input.id || cryptoRandomId()),
    label: String(input.label || "").trim(),
    preferredUnit: String(input.preferredUnit || "").trim(),
    preferredQuantity: coerceNullableNumber(input.preferredQuantity),
    mustMatchNormalizedUnit: Boolean(input.mustMatchNormalizedUnit)
  };
}

function normalizeBasketRecommendation(input, now) {
  return {
    id: String(input.id || cryptoRandomId()),
    basketRequestId: String(input.basketRequestId || "").trim(),
    retailerId: String(input.retailerId || "").trim(),
    retailerName: String(input.retailerName || "").trim(),
    estimatedTotal: coerceNullableNumber(input.estimatedTotal),
    selectedItems: Array.isArray(input.selectedItems) ? input.selectedItems : [],
    unresolvedTargets: Array.isArray(input.unresolvedTargets) ? input.unresolvedTargets : [],
    resolvedTargetCount: Number.isFinite(Number(input.resolvedTargetCount)) ? Number(input.resolvedTargetCount) : 0,
    generatedAt: input.generatedAt || now,
    createdAt: input.createdAt || now,
    updatedAt: now
  };
}

function normalizeType(value) {
  const allowed = new Set(["task", "meal", "grocery", "money"]);
  return allowed.has(value) ? value : "task";
}

function cryptoRandomId() {
  return Math.random().toString(36).slice(2, 10);
}

function normalizeGroceryStore(input) {
  return {
    retailers: Array.isArray(input?.retailers) ? input.retailers : [],
    storeSources: Array.isArray(input?.storeSources) ? input.storeSources : [],
    storeItems: Array.isArray(input?.storeItems)
      ? input.storeItems.map((item) => ({
          ...item,
          category: categoryValueFromLoadedItem(item),
          primaryCategory: categoryValueFromLoadedItem(item),
          categories: categoriesFromLoadedItem(item),
          categoryGroups: categoryGroupsFromLoadedItem(item)
        }))
      : [],
    shoppingListEntries: Array.isArray(input?.shoppingListEntries) ? input.shoppingListEntries : [],
    basketRequests: Array.isArray(input?.basketRequests) ? input.basketRequests : [],
    basketRecommendations: Array.isArray(input?.basketRecommendations) ? input.basketRecommendations : []
  };
}

function upsertById(collection, normalized) {
  const existingIndex = collection.findIndex((entry) => entry.id === normalized.id);
  if (existingIndex >= 0) {
    normalized.createdAt = collection[existingIndex].createdAt;
    collection[existingIndex] = normalized;
  } else {
    collection.push(normalized);
  }
  return normalized;
}

function upsertStoreItemByIdentity(collection, normalized) {
  const existingIndex = collection.findIndex((entry) => {
    if (normalized.id && entry.id === normalized.id) {
      return true;
    }
    if (normalized.productUrl && entry.productUrl && entry.productUrl === normalized.productUrl) {
      return true;
    }
    if (
      normalized.storeSourceId &&
      normalized.externalId &&
      entry.storeSourceId === normalized.storeSourceId &&
      entry.externalId === normalized.externalId
    ) {
      return true;
    }
    return false;
  });

  if (existingIndex >= 0) {
    normalized.id = collection[existingIndex].id;
    normalized.createdAt = collection[existingIndex].createdAt;
    collection[existingIndex] = normalized;
  } else {
    collection.push(normalized);
  }

  return normalized;
}

function coerceNullableNumber(value) {
  if (value === "" || value == null) {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function normalizePricePerUnit(value) {
  if (!value || typeof value !== "object") {
    return null;
  }

  const price = coerceNullableNumber(value.price);
  const unit = String(value.unit || "").trim();
  if (price == null || !unit) {
    return null;
  }

  return { price, unit };
}

function normalizeCategoryMetadata(input) {
  const baseCategories = categoriesFromLoadedItem(input);
  const derivedGroups = rawCategoryGroupsFromItem(input, baseCategories);
  const categories = [...new Set([...baseCategories, ...derivedGroups])];
  const primaryCategory = String(input?.primaryCategory || categories[0] || "").trim();
  const categoryGroups = derivedGroups;

  return {
    primaryCategory,
    categories,
    categoryGroups
  };
}

function categoriesFromLoadedItem(input) {
  const rawValues = Array.isArray(input?.categories) && input.categories.length
    ? input.categories
    : input?.category != null
      ? [input.category]
      : [];

  return [...new Set(rawValues.map((value) => String(value || "").trim()).filter(Boolean))];
}

function categoryGroupsFromLoadedItem(input) {
  return rawCategoryGroupsFromItem(input, categoriesFromLoadedItem(input));
}

function rawCategoryGroupsFromItem(input, categories = []) {
  const rawValues = Array.isArray(input?.categoryGroups) ? input.categoryGroups : [];
  const derived = rawValues.length ? rawValues : categories.map(classifyCategoryGroup);
  return [...new Set(derived.map((value) => String(value || "").trim()).filter(Boolean))];
}

function categoryValueFromLoadedItem(input) {
  return String(input?.primaryCategory || categoriesFromLoadedItem(input)[0] || "").trim();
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
  if (/(chicken|beef|pork|meat|seafood|fish|salmon|shrimp|protein|turkey|ham)/i.test(normalized)) {
    return "Meat & Seafood";
  }
  if (/(chip|cookie|snack|candy|pretzel|cracker)/i.test(normalized)) {
    return "Snacks & Candy";
  }
  if (/(frozen|ice cream|pizza|waffle)/i.test(normalized)) {
    return "Frozen";
  }
  if (/(pasta|rice|canned|pantry|dry goods|soup|beans|cereal|oat|breakfast|sauce)/i.test(normalized)) {
    return "Pantry";
  }
  if (/(bread|bagel|bakery|tortilla|roll)/i.test(normalized)) {
    return "Bakery";
  }
  if (/(juice|water|soda|coffee|tea|beverage)/i.test(normalized)) {
    return "Beverages";
  }
  return "";
}

function coercePositiveInteger(value, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) {
    return fallback;
  }
  return Math.max(1, Math.round(number));
}
