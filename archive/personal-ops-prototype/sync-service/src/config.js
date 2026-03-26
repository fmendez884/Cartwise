import fs from "node:fs/promises";
import path from "node:path";
import { parseJsonSafe } from "./utils.js";

const rootDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..", "..");

function resolvePathFromRoot(value, fallback) {
  const raw = value || fallback;
  if (!raw) {
    return null;
  }
  return path.isAbsolute(raw) ? raw : path.resolve(rootDir, raw);
}

export function loadConfig() {
  const syncIntervalMinutes = Number(process.env.SYNC_INTERVAL_MINUTES || 15);
  const syncLookaheadDays = Number(process.env.SYNC_LOOKAHEAD_DAYS || 35);

  return {
    env: process.env.NODE_ENV || "development",
    port: Number(process.env.SYNC_PORT || 8787),
    timezone: process.env.TZ || "UTC",
    syncIntervalMs: syncIntervalMinutes * 60_000,
    syncLookaheadDays,
    statePath: resolvePathFromRoot(process.env.SYNC_STATE_PATH, "./data/runtime/state.json"),
    financeConfigPath: resolvePathFromRoot(process.env.FINANCE_CONFIG_PATH, "./config/finance-events.json"),
    google: {
      serviceAccountKeyPath: resolvePathFromRoot(
        process.env.GOOGLE_SERVICE_ACCOUNT_KEY_PATH,
        "./config/google-service-account.json"
      ),
      calendarIds: {
        tasks: process.env.GOOGLE_TASKS_CALENDAR_ID || "",
        meals: process.env.GOOGLE_MEALS_CALENDAR_ID || "",
        money: process.env.GOOGLE_MONEY_CALENDAR_ID || "",
        weekly_review: process.env.GOOGLE_WEEKLY_REVIEW_CALENDAR_ID || ""
      }
    },
    vikunja: {
      enabled: Boolean(process.env.VIKUNJA_BASE_URL && process.env.VIKUNJA_TOKEN),
      baseUrl: (process.env.VIKUNJA_BASE_URL || "").replace(/\/+$/, ""),
      token: process.env.VIKUNJA_TOKEN || "",
      tasksPath: process.env.VIKUNJA_TASKS_PATH || "/api/v1/tasks/all",
      webhookSecret: process.env.VIKUNJA_WEBHOOK_SECRET || ""
    },
    mealie: {
      enabled: Boolean(process.env.MEALIE_BASE_URL && process.env.MEALIE_TOKEN),
      baseUrl: (process.env.MEALIE_BASE_URL || "").replace(/\/+$/, ""),
      token: process.env.MEALIE_TOKEN || "",
      mealplanPath: process.env.MEALIE_MEALPLAN_PATH || "/api/households/mealplans",
      webhookSecret: process.env.MEALIE_WEBHOOK_SECRET || ""
    }
  };
}

export async function loadFinanceConfig(financeConfigPath) {
  const raw = await fs.readFile(financeConfigPath, "utf8");
  const parsed = parseJsonSafe(raw, {});
  return Array.isArray(parsed?.events) ? parsed.events : [];
}

