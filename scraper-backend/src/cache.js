import fs from "node:fs/promises";
import path from "node:path";

const EMPTY_CACHE = {
  sources: {
    aldi: {
      items: [],
      lastSeedAt: null,
      updatedAt: null,
      metrics: null,
      background: null,
      lastMode: null
    },
    stop_shop: {
      items: [],
      lastSeedAt: null,
      updatedAt: null,
      metrics: null,
      background: null,
      lastMode: null
    }
  }
};

function normalizeSourceState(input) {
  return {
    items: Array.isArray(input?.items) ? input.items : [],
    lastSeedAt: input?.lastSeedAt || null,
    updatedAt: input?.updatedAt || null,
    metrics: input?.metrics || null,
    background: input?.background || null,
    lastMode: input?.lastMode || null
  };
}

export async function loadCache(cachePath) {
  try {
    const raw = await fs.readFile(cachePath, "utf8");
    const parsed = JSON.parse(raw);
    return {
      sources: {
        aldi: normalizeSourceState(parsed?.sources?.aldi),
        stop_shop: normalizeSourceState(parsed?.sources?.stop_shop)
      }
    };
  } catch (error) {
    if (error.code === "ENOENT") {
      return structuredClone(EMPTY_CACHE);
    }
    throw error;
  }
}

export async function saveCache(cachePath, cache) {
  await fs.mkdir(path.dirname(cachePath), { recursive: true });
  await fs.writeFile(cachePath, `${JSON.stringify(cache, null, 2)}\n`, "utf8");
}

export function upsertSourceItems(cache, sourceName, items, metadata = {}) {
  const source = normalizeSourceState(cache.sources[sourceName]);
  const nextItems = [...source.items];

  for (const item of items) {
    const existingIndex = nextItems.findIndex((entry) => entry.productUrl === item.productUrl || entry.id === item.id);
    if (existingIndex >= 0) {
      nextItems[existingIndex] = {
        ...nextItems[existingIndex],
        ...item,
        createdAt: nextItems[existingIndex].createdAt || item.createdAt
      };
    } else {
      nextItems.push(item);
    }
  }

  const now = new Date().toISOString();
  cache.sources[sourceName] = {
    items: nextItems,
    lastSeedAt: now,
    updatedAt: metadata.updatedAt || now,
    metrics: metadata.metrics || source.metrics || null,
    background: metadata.background || source.background || null,
    lastMode: metadata.lastMode || source.lastMode || null
  };

  return cache.sources[sourceName];
}

export function updateSourceMetadata(cache, sourceName, metadata = {}) {
  const source = normalizeSourceState(cache.sources[sourceName]);
  cache.sources[sourceName] = {
    ...source,
    updatedAt: metadata.updatedAt || source.updatedAt,
    metrics: metadata.metrics !== undefined ? metadata.metrics : source.metrics,
    background: metadata.background !== undefined ? metadata.background : source.background,
    lastMode: metadata.lastMode !== undefined ? metadata.lastMode : source.lastMode
  };

  return cache.sources[sourceName];
}

export function searchCachedItems(cache, sourceName, query) {
  const source = cache.sources[sourceName] || { items: [] };
  const searchTerm = normalize(query);

  return source.items.filter((item) => {
    if (!searchTerm) {
      return true;
    }

    return [item.title, item.brand, item.category, ...(Array.isArray(item.categories) ? item.categories : []), ...(Array.isArray(item.categoryGroups) ? item.categoryGroups : []), item.sizeText]
      .filter(Boolean)
      .some((value) => normalize(value).includes(searchTerm));
  });
}

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
