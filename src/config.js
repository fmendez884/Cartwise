import fs from "node:fs";
import path from "node:path";

const rootDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

loadDotEnv();

function resolvePath(value, fallback) {
  const raw = value || fallback;
  return path.isAbsolute(raw) ? raw : path.resolve(rootDir, raw);
}

export function loadConfig() {
  return {
    port: Number(process.env.PORT || 8899),
    timezone: process.env.TZ || "America/New_York",
    storePath: resolvePath(process.env.STORE_PATH, "./data/store.json"),
    scraperBackendUrl: process.env.SCRAPER_BACKEND_URL || "http://localhost:8898",
    google: {
      serviceAccountKeyPath: resolvePath(
        process.env.GOOGLE_SERVICE_ACCOUNT_KEY_PATH,
        "./config/google-service-account.json"
      ),
      calendarIds: {
        task: process.env.GOOGLE_TASKS_CALENDAR_ID || "",
        meal: process.env.GOOGLE_MEALS_CALENDAR_ID || "",
        grocery: process.env.GOOGLE_TASKS_CALENDAR_ID || "",
        money: process.env.GOOGLE_MONEY_CALENDAR_ID || ""
      }
    }
  };
}

function loadDotEnv() {
  const envPath = path.resolve(rootDir, ".env");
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
