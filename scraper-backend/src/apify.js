export function buildApifyStatus(config) {
  const enabled = Boolean(config?.token);
  return {
    enabled,
    provider: "apify",
    stopShop: {
      configured: enabled && Boolean(config?.stopShopActorId),
      mode: config?.stopShopMode || "",
      actorId: config?.stopShopActorId || "",
      postalCodeConfigured: Boolean(config?.postalCode),
      streetAddressConfigured: Boolean(config?.streetAddress),
      maxProducts: config?.maxProducts || 0,
      warning:
        config?.stopShopMode === "instacart_search"
          ? "Instacart actor results may not be Stop & Shop-specific unless the selected actor and inputs enforce that."
          : "Configured actor is treated as Stop & Shop-specific."
    }
  };
}

export async function searchStopShopViaApify(query, config) {
  const normalizedQuery = String(query || "").trim();
  if (!normalizedQuery) {
    throw new Error("Apify search requires a non-empty query.");
  }
  if (!config?.token) {
    throw new Error("APIFY_TOKEN is not configured.");
  }
  if (!config?.stopShopActorId) {
    throw new Error("STOP_SHOP_APIFY_ACTOR_ID is not configured.");
  }

  const mode = config.stopShopMode || "instacart_search";
  if (mode !== "instacart_search") {
    throw new Error(`Unsupported STOP_SHOP_APIFY_MODE: ${mode}`);
  }
  if (!config.postalCode || !config.streetAddress) {
    throw new Error("STOP_SHOP_APIFY_POSTAL_CODE and STOP_SHOP_APIFY_STREET_ADDRESS are required for Apify Instacart search.");
  }

  const input = {
    searchQuery: normalizedQuery,
    postalCode: config.postalCode,
    streetAddress: config.streetAddress,
    maxProducts: config.maxProducts || 20
  };

  const response = await fetch(
    `https://api.apify.com/v2/acts/${encodeURIComponent(config.stopShopActorId)}/run-sync-get-dataset-items`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${config.token}`,
        "content-type": "application/json"
      },
      body: JSON.stringify(input)
    }
  );

  if (!response.ok) {
    const message = await safeText(response);
    throw new Error(`Apify actor run failed: ${response.status} ${response.statusText}${message ? ` - ${message}` : ""}`);
  }

  const payload = await response.json();
  const items = Array.isArray(payload) ? payload.map((item) => normalizeApifyInstacartItem(item)) : [];

  return {
    source: "apify",
    retailer: "unknown",
    mode: "apify_instacart_search",
    actorId: config.stopShopActorId,
    query: normalizedQuery,
    total: items.length,
    items,
    warning:
      "Apify fallback results depend on the configured actor. Validate retailer identity before treating them as Stop & Shop-specific."
  };
}

function normalizeApifyInstacartItem(raw) {
  const title = firstString(raw, [
    "name",
    "title",
    "productName",
    "product_name",
    "Product Name"
  ]);
  const productUrl = firstString(raw, [
    "url",
    "productUrl",
    "product_url",
    "link"
  ]);
  const imageUrl = firstString(raw, [
    "imageUrl",
    "image",
    "image_url",
    "thumbnail"
  ]);
  const brand = firstString(raw, [
    "brand",
    "brandName",
    "brand_name"
  ]);
  const retailer = firstString(raw, [
    "retailer",
    "retailerName",
    "storeName",
    "store_name"
  ]);
  const sizeText = firstString(raw, [
    "size",
    "packageSize",
    "package_size",
    "quantity"
  ]);
  const price = firstFiniteNumber([
    raw?.price,
    raw?.currentPrice,
    raw?.current_price,
    raw?.salePrice,
    raw?.sale_price,
    raw?.priceString,
    raw?.price_string
  ]);

  return {
    id: `apify-${hashValue(productUrl || title || JSON.stringify(raw).slice(0, 120))}`,
    source: "apify_instacart_search",
    retailer: retailer || "Unknown retailer",
    provider: "apify",
    productUrl,
    title: title || "Unknown item",
    brand,
    category: firstString(raw, ["category", "department"]),
    imageUrl,
    sizeText,
    unitQuantity: null,
    unitType: "",
    normalizationStatus: "unparsed",
    price,
    salePrice: null,
    listPrice: null,
    pricePerUnit: null,
    currency: "USD",
    fetchedAt: new Date().toISOString(),
    rawSource: {
      type: "apify_instacart_search",
      raw
    }
  };
}

function firstString(source, keys) {
  for (const key of keys) {
    const value = source?.[key];
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return "";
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

function hashValue(value) {
  let hash = 0;
  const input = String(value || "");
  for (let index = 0; index < input.length; index += 1) {
    hash = (hash << 5) - hash + input.charCodeAt(index);
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
}

async function safeText(response) {
  try {
    const text = await response.text();
    return text.slice(0, 400);
  } catch {
    return "";
  }
}
