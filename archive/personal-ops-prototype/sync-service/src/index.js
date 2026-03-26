import http from "node:http";
import crypto from "node:crypto";
import { loadConfig } from "./config.js";
import { GoogleCalendarClient } from "./google.js";
import { collectSourceEvents } from "./sources.js";
import { loadState, saveState } from "./state.js";
import { debounce, nowIso } from "./utils.js";

const config = loadConfig();
const googleClient = new GoogleCalendarClient(config.google);

let state = await loadState(config.statePath);
let syncInFlight = null;

async function runSync(reason = "manual") {
  if (syncInFlight) {
    return syncInFlight;
  }

  syncInFlight = (async () => {
    console.log(`[${nowIso()}] Sync start (${reason})`);

    const sourceEvents = await collectSourceEvents(config);
    const desiredKeys = new Set();

    for (const event of sourceEvents) {
      desiredKeys.add(event.sourceKey);
      const existing = state.events[event.sourceKey] || null;
      if (existing && existing.eventHash === event.eventHash) {
        continue;
      }

      let currentGoogleEventId = existing?.eventId || null;
      if (!currentGoogleEventId) {
        const existingGoogleEvent = await googleClient.findManagedEvent(event.calendarId, event.sourceKey);
        currentGoogleEventId = existingGoogleEvent?.id || null;
      }

      const savedEvent = await googleClient.upsertEvent(event, currentGoogleEventId);
      state.events[event.sourceKey] = {
        sourceType: event.sourceType,
        calendarId: event.calendarId,
        eventId: savedEvent.id,
        eventHash: event.eventHash,
        updatedAt: nowIso()
      };
      console.log(`[${nowIso()}] Upserted ${event.sourceKey}`);
    }

    for (const [sourceKey, previous] of Object.entries(state.events)) {
      if (desiredKeys.has(sourceKey)) {
        continue;
      }
      await googleClient.deleteEvent(previous.calendarId, previous.eventId);
      delete state.events[sourceKey];
      console.log(`[${nowIso()}] Deleted ${sourceKey}`);
    }

    await saveState(config.statePath, state);
    console.log(`[${nowIso()}] Sync complete (${reason})`);
    return { synced: sourceEvents.length, managed: Object.keys(state.events).length };
  })();

  try {
    return await syncInFlight;
  } finally {
    syncInFlight = null;
  }
}

const triggerSyncSoon = debounce((reason) => {
  runSync(reason).catch((error) => {
    console.error(`[${nowIso()}] Deferred sync failed`, error);
  });
}, 1000);

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/health") {
      return json(res, 200, {
        ok: true,
        env: config.env,
        timezone: config.timezone,
        syncIntervalMs: config.syncIntervalMs
      });
    }

    if (req.method === "POST" && req.url === "/sync") {
      const result = await runSync("http");
      return json(res, 200, { ok: true, ...result });
    }

    if (req.method === "POST" && req.url === "/webhooks/vikunja") {
      const body = await readRawBody(req);
      verifyOptionalHmac(req, body, config.vikunja.webhookSecret, "x-vikunja-signature");
      triggerSyncSoon("vikunja-webhook");
      return json(res, 202, { ok: true });
    }

    if (req.method === "POST" && req.url === "/webhooks/mealie") {
      const body = await readRawBody(req);
      verifyOptionalBearer(req, config.mealie.webhookSecret);
      console.log(`[${nowIso()}] Received Mealie webhook payload (${body.length} bytes)`);
      triggerSyncSoon("mealie-webhook");
      return json(res, 202, { ok: true });
    }

    return json(res, 404, { ok: false, error: "Not found" });
  } catch (error) {
    console.error(`[${nowIso()}] Request failed`, error);
    return json(res, 500, { ok: false, error: error.message });
  }
});

server.listen(config.port, () => {
  console.log(`[${nowIso()}] personal-ops sync service listening on port ${config.port}`);
});

setInterval(() => {
  runSync("interval").catch((error) => {
    console.error(`[${nowIso()}] Interval sync failed`, error);
  });
}, config.syncIntervalMs).unref();

runSync("startup").catch((error) => {
  console.error(`[${nowIso()}] Startup sync failed`, error);
});

function json(res, statusCode, payload) {
  res.writeHead(statusCode, { "content-type": "application/json" });
  res.end(`${JSON.stringify(payload)}\n`);
}

async function readRawBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function verifyOptionalHmac(req, body, secret, headerName) {
  if (!secret) {
    return;
  }
  const signature = req.headers[headerName];
  if (!signature || Array.isArray(signature)) {
    throw new Error(`Missing ${headerName} header`);
  }
  const expected = crypto.createHmac("sha256", secret).update(body).digest("hex");
  if (signature !== expected) {
    throw new Error(`Invalid ${headerName} signature`);
  }
}

function verifyOptionalBearer(req, secret) {
  if (!secret) {
    return;
  }
  const authorization = req.headers.authorization || "";
  if (authorization !== `Bearer ${secret}`) {
    throw new Error("Invalid mealie webhook bearer token");
  }
}

