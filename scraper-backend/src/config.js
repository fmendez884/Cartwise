import fs from "node:fs";
import path from "node:path";

const backendRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const projectRoot = path.resolve(backendRoot, "..");

loadDotEnv(path.join(projectRoot, ".env"));
loadDotEnv(path.join(backendRoot, ".env"));

export function loadScraperConfig() {
  return {
    port: Number(process.env.SCRAPER_BACKEND_PORT || 8898),
    stopShop: {
      backgroundCrawlEnabled: String(process.env.STOP_SHOP_BACKGROUND_CRAWL_ENABLED || "true").trim() !== "false",
      backgroundCrawlIntervalMinutes: Number(process.env.STOP_SHOP_BACKGROUND_CRAWL_INTERVAL_MINUTES || 240),
      backgroundCrawlStartupDelayMs: Number(process.env.STOP_SHOP_BACKGROUND_CRAWL_STARTUP_DELAY_MS || 5000)
    },
    apify: {
      token: String(process.env.APIFY_TOKEN || "").trim(),
      stopShopMode: String(process.env.STOP_SHOP_APIFY_MODE || "instacart_search").trim(),
      stopShopActorId: String(process.env.STOP_SHOP_APIFY_ACTOR_ID || "rigelbytes/instacart-scraper").trim(),
      postalCode: String(process.env.STOP_SHOP_APIFY_POSTAL_CODE || "").trim(),
      streetAddress: String(process.env.STOP_SHOP_APIFY_STREET_ADDRESS || "").trim(),
      maxProducts: Number(process.env.STOP_SHOP_APIFY_MAX_PRODUCTS || 20)
    }
  };
}

function loadDotEnv(envPath) {
  if (!fs.existsSync(envPath)) {
    return;
  }

  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const equalsIndex = trimmed.indexOf("=");
    if (equalsIndex <= 0) {
      continue;
    }

    const key = trimmed.slice(0, equalsIndex).trim();
    const value = trimmed.slice(equalsIndex + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}
