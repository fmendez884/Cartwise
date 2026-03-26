import { addDays, itemHash, sortByDate } from "./utils.js";

export function buildViewModel(store) {
  const items = sortByDate(store.items);
  const today = new Date().toISOString().slice(0, 10);
  const horizon = addDays(today, 13);
  const next14Days = items.filter((item) => item.date >= today && item.date <= horizon);
  const groceryCatalog = buildGroceryCatalog(store.grocery);
  const latestBasketRecommendation = getLatestBasketRecommendation(store.grocery);

  return {
    items,
    next14Days,
    grocery: groceryCatalog,
    shoppingList: buildShoppingList(store.grocery, groceryCatalog.items),
    basket: {
      latestRecommendation: latestBasketRecommendation
    },
    sync: store.googleSync
  };
}

export function itemToGoogleEvent(item, calendarId, timezone) {
  const title = item.type === "meal" ? item.title : `${capitalize(item.type)}: ${item.title}`;
  const base = {
    summary: title,
    description: item.notes || "",
    status: item.done ? "cancelled" : "confirmed",
    extendedProperties: {
      private: {
        plannerManaged: "true",
        plannerItemId: item.id,
        plannerItemType: item.type
      }
    }
  };

  if (item.startTime && item.endTime) {
    return {
      ...base,
      start: {
        dateTime: `${item.date}T${item.startTime}:00`,
        timeZone: timezone
      },
      end: {
        dateTime: `${item.date}T${item.endTime}:00`,
        timeZone: timezone
      }
    };
  }

  return {
    ...base,
    start: { date: item.date },
    end: { date: addDays(item.date, 1) }
  };
}

export async function syncToGoogle(store, googleClient, config) {
  if (!(await googleClient.hasCredentials())) {
    throw new Error("Google service account key not found. Add config/google-service-account.json first.");
  }

  const mappings = store.googleSync.mappings || {};
  const result = {
    createdOrUpdated: 0,
    deleted: 0,
    skipped: 0
  };

  const liveIds = new Set();

  for (const item of store.items) {
    const mapping = mappings[item.id] || null;
    if (!item.exportToGoogle) {
      if (mapping?.eventId && mapping?.calendarId) {
        await googleClient.deleteEvent(mapping.calendarId, mapping.eventId);
        delete mappings[item.id];
        result.deleted += 1;
      } else {
        result.skipped += 1;
      }
      continue;
    }

    const calendarId = config.google.calendarIds[item.type];
    if (!calendarId) {
      result.skipped += 1;
      continue;
    }

    const hash = itemHash(item);
    liveIds.add(item.id);

    if (mapping && mapping.hash === hash && mapping.calendarId === calendarId) {
      result.skipped += 1;
      continue;
    }

    const payload = itemToGoogleEvent(item, calendarId, config.timezone);
    const saved = await googleClient.upsertEvent(calendarId, mapping?.eventId || null, payload);
    mappings[item.id] = {
      calendarId,
      eventId: saved.id,
      hash,
      updatedAt: new Date().toISOString()
    };
    result.createdOrUpdated += 1;
  }

  for (const [itemId, mapping] of Object.entries(mappings)) {
    const exists = store.items.some((item) => item.id === itemId);
    if (exists || liveIds.has(itemId)) {
      continue;
    }
    await googleClient.deleteEvent(mapping.calendarId, mapping.eventId);
    delete mappings[itemId];
    result.deleted += 1;
  }

  store.googleSync.mappings = mappings;
  store.googleSync.lastRunAt = new Date().toISOString();
  store.googleSync.lastResult = result;
  return result;
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function buildGroceryCatalog(groceryStore) {
  const retailers = Array.isArray(groceryStore?.retailers) ? groceryStore.retailers : [];
  const sources = Array.isArray(groceryStore?.storeSources) ? groceryStore.storeSources : [];
  const storeItems = Array.isArray(groceryStore?.storeItems) ? groceryStore.storeItems : [];

  const items = storeItems
    .map((item) => {
      const effectivePrice = item.salePrice ?? item.price;
      const normalized = deriveNormalizedPricing(item, effectivePrice);
      const retailer = retailers.find((entry) => entry.id === item.retailerId) || null;
      const source = sources.find((entry) => entry.id === item.storeSourceId) || null;
      const sourceProvider = source?.provider || retailer?.provider || "";
      const imageUrl = sanitizeCatalogImageUrl(item.imageUrl || "");
      const categories = uniqueTextValues(item.categories, item.category, item.primaryCategory);
      const primaryCategory = String(item.primaryCategory || item.category || categories[0] || "").trim();
      const categoryGroups = uniqueTextValues(item.categoryGroups);

      return {
        ...item,
        category: primaryCategory,
        primaryCategory,
        categories,
        categoryGroups,
        retailerName: item.retailerName || retailer?.name || "Unknown retailer",
        sourceName: source?.name || "",
        sourceProvider,
        sourceSurfaceLabel: labelForProvider(sourceProvider),
        imageUrl,
        effectivePrice,
        priceLabel: formatCurrency(effectivePrice, item.currency),
        listPriceLabel: item.salePrice != null ? formatCurrency(item.price, item.currency) : "",
        salePriceLabel: item.salePrice != null ? formatCurrency(item.salePrice, item.currency) : "",
        normalizedPrice: normalized.normalizedPrice,
        normalizedUnit: normalized.normalizedUnit,
        normalizedLabel:
          normalized.normalizedPrice != null && normalized.normalizedUnit
            ? `${formatCurrency(normalized.normalizedPrice, item.currency)} / ${normalized.normalizedUnit}`
            : "Unparsed",
        isComparable: normalized.normalizedPrice != null
      };
    })
    .sort((a, b) => `${a.retailerName} ${a.title}`.localeCompare(`${b.retailerName} ${b.title}`));

  return {
    retailers,
    items,
    totals: {
      retailers: retailers.length,
      items: items.length,
      comparableItems: items.filter((item) => item.isComparable).length
    }
  };
}

function buildShoppingList(groceryStore, catalogItems) {
  const entries = Array.isArray(groceryStore?.shoppingListEntries) ? groceryStore.shoppingListEntries : [];
  const byId = new Map(catalogItems.map((item) => [item.id, item]));

  return entries
    .map((entry) => {
      const item = byId.get(entry.storeItemId);
      return {
        ...entry,
        title: item?.title || "Unknown item",
        retailerName: item?.retailerName || "Unknown retailer",
        sourceSurfaceLabel: item?.sourceSurfaceLabel || "",
        priceLabel: item?.priceLabel || "",
        sizeText: item?.sizeText || "",
        imageUrl: item?.imageUrl || "",
        productUrl: item?.productUrl || "",
        sourceMissing: !item
      };
    })
    .sort((a, b) => Number(a.checked) - Number(b.checked) || a.title.localeCompare(b.title));
}

function labelForProvider(provider) {
  const normalized = String(provider || "").trim().toLowerCase();
  if (normalized === "instacart_storefront") {
    return "Instacart storefront";
  }
  if (normalized === "aldi_storefront") {
    return "ALDI storefront";
  }
  if (normalized === "stop_shop_official_site") {
    return "Stop & Shop official site";
  }
  if (!normalized) {
    return "Unknown source";
  }
  return normalized.replaceAll("_", " ");
}

function sanitizeCatalogImageUrl(url) {
  const value = String(url || "").trim();
  if (!value) {
    return "";
  }

  if (
    /^https:\/\/www\.instacart\.com\/image-server\/\d+x\d+\/filters:fill\(FFFFFF$/i.test(value) ||
    (/^https:\/\/www\.instacart\.com\/image-server\//i.test(value) &&
      !/cloudfront\.net\/product-image\/file\//i.test(value))
  ) {
    return "";
  }

  return value;
}

function uniqueTextValues(...groups) {
  return [...new Set(groups.flat().map((value) => String(value || "").trim()).filter(Boolean))];
}

export function buildBasketRecommendation(groceryStore, basketRequest) {
  const catalog = buildGroceryCatalog(groceryStore);
  const retailers = catalog.retailers;
  const items = catalog.items;
  const targets = Array.isArray(basketRequest?.targets)
    ? basketRequest.targets.filter((target) => String(target.label || "").trim())
    : [];

  const retailerCandidates = retailers
    .map((retailer) => {
      const retailerItems = items.filter((item) => item.retailerId === retailer.id);
      const selectedItems = [];
      const unresolvedTargets = [];

      for (const target of targets) {
        const candidate = chooseBestCandidateForTarget(target, retailerItems);
        if (candidate) {
          selectedItems.push({
            targetId: target.id,
            targetLabel: target.label,
            itemId: candidate.id,
            title: candidate.title,
            retailerId: candidate.retailerId,
            retailerName: candidate.retailerName,
            effectivePrice: candidate.effectivePrice,
            priceLabel: candidate.priceLabel,
            sizeText: candidate.sizeText,
            normalizedLabel: candidate.normalizedLabel,
            productUrl: candidate.productUrl || ""
          });
        } else {
          unresolvedTargets.push({
            targetId: target.id,
            label: target.label
          });
        }
      }

      const estimatedTotal = selectedItems.reduce((sum, entry) => sum + (entry.effectivePrice || 0), 0);
      return {
        retailerId: retailer.id,
        retailerName: retailer.name,
        estimatedTotal,
        selectedItems,
        unresolvedTargets,
        resolvedTargetCount: selectedItems.length
      };
    })
    .filter((entry) => entry.selectedItems.length || entry.unresolvedTargets.length);

  if (!retailerCandidates.length) {
    return {
      retailerId: "",
      retailerName: "No recommendation available",
      estimatedTotal: null,
      selectedItems: [],
      unresolvedTargets: targets.map((target) => ({ targetId: target.id, label: target.label })),
      resolvedTargetCount: 0,
      generatedAt: new Date().toISOString()
    };
  }

  retailerCandidates.sort((a, b) => {
    const coverageDelta = b.resolvedTargetCount - a.resolvedTargetCount;
    if (coverageDelta !== 0) {
      return coverageDelta;
    }
    return a.estimatedTotal - b.estimatedTotal;
  });

  return {
    ...retailerCandidates[0],
    generatedAt: new Date().toISOString()
  };
}

function chooseBestCandidateForTarget(target, retailerItems) {
  const normalizedTarget = normalizeText(target.label);
  const matching = retailerItems
    .filter((item) => isStrongMatch(normalizedTarget, item))
    .sort((a, b) => {
      const comparableDelta = Number(b.isComparable) - Number(a.isComparable);
      if (comparableDelta !== 0) {
        return comparableDelta;
      }
      return (a.effectivePrice ?? Number.MAX_SAFE_INTEGER) - (b.effectivePrice ?? Number.MAX_SAFE_INTEGER);
    });

  return matching[0] || null;
}

function isStrongMatch(normalizedTarget, item) {
  const haystacks = [item.title, item.brand].filter(Boolean).map((value) => normalizeText(value));
  return haystacks.some((value) => value === normalizedTarget || value.includes(normalizedTarget));
}

function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getLatestBasketRecommendation(groceryStore) {
  const recommendations = Array.isArray(groceryStore?.basketRecommendations) ? groceryStore.basketRecommendations : [];
  return [...recommendations].sort((a, b) => String(b.generatedAt || "").localeCompare(String(a.generatedAt || "")))[0] || null;
}

export function deriveNormalizedPricing(item, effectivePrice = item.salePrice ?? item.price) {
  if (!Number.isFinite(effectivePrice) || effectivePrice == null) {
    return {
      normalizedPrice: null,
      normalizedUnit: null
    };
  }

  const quantity = Number(item.unitQuantity);
  const unitType = String(item.unitType || "").toLowerCase();
  if (!Number.isFinite(quantity) || quantity <= 0 || !unitType) {
    return {
      normalizedPrice: null,
      normalizedUnit: null
    };
  }

  if (unitType === "lb") {
    return { normalizedPrice: effectivePrice / quantity, normalizedUnit: "lb" };
  }

  if (unitType === "oz") {
    return { normalizedPrice: effectivePrice / (quantity / 16), normalizedUnit: "lb" };
  }

  if (unitType === "g") {
    return { normalizedPrice: effectivePrice / (quantity / 453.592), normalizedUnit: "lb" };
  }

  if (unitType === "kg") {
    return { normalizedPrice: effectivePrice / (quantity * 2.20462), normalizedUnit: "lb" };
  }

  if (unitType === "ct") {
    return { normalizedPrice: effectivePrice / quantity, normalizedUnit: "ct" };
  }

  return {
    normalizedPrice: null,
    normalizedUnit: null
  };
}

function formatCurrency(value, currency = "USD") {
  if (!Number.isFinite(value)) {
    return "";
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency
  }).format(value);
}
