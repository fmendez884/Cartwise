import crypto from "node:crypto";
import fs from "node:fs/promises";
import { nowIso } from "./utils.js";

const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_CALENDAR_BASE_URL = "https://www.googleapis.com/calendar/v3";
const GOOGLE_SCOPE = "https://www.googleapis.com/auth/calendar";

export class GoogleCalendarClient {
  constructor(config) {
    this.config = config;
    this.tokenCache = null;
    this.serviceAccount = null;
  }

  async loadServiceAccount() {
    if (this.serviceAccount) {
      return this.serviceAccount;
    }

    const raw = await fs.readFile(this.config.serviceAccountKeyPath, "utf8");
    this.serviceAccount = JSON.parse(raw);
    return this.serviceAccount;
  }

  async getAccessToken() {
    if (this.tokenCache && this.tokenCache.expiresAt > Date.now() + 60_000) {
      return this.tokenCache.accessToken;
    }

    const serviceAccount = await this.loadServiceAccount();
    const issuedAt = Math.floor(Date.now() / 1000);
    const expiresAt = issuedAt + 3600;

    const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const claimSet = base64UrlEncode(
      JSON.stringify({
        iss: serviceAccount.client_email,
        scope: GOOGLE_SCOPE,
        aud: GOOGLE_TOKEN_URL,
        exp: expiresAt,
        iat: issuedAt
      })
    );

    const signature = crypto
      .createSign("RSA-SHA256")
      .update(`${header}.${claimSet}`)
      .sign(serviceAccount.private_key);

    const assertion = `${header}.${claimSet}.${base64UrlEncode(signature)}`;

    const response = await fetch(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded"
      },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion
      })
    });

    if (!response.ok) {
      throw new Error(`Google token request failed: ${response.status} ${await response.text()}`);
    }

    const payload = await response.json();
    this.tokenCache = {
      accessToken: payload.access_token,
      expiresAt: Date.now() + payload.expires_in * 1000
    };

    return this.tokenCache.accessToken;
  }

  async request(method, url, body) {
    const accessToken = await this.getAccessToken();
    const response = await fetch(url, {
      method,
      headers: {
        authorization: `Bearer ${accessToken}`,
        "content-type": "application/json"
      },
      body: body ? JSON.stringify(body) : undefined
    });

    if (!response.ok) {
      throw new Error(`Google Calendar API ${method} ${url} failed: ${response.status} ${await response.text()}`);
    }

    if (response.status === 204) {
      return null;
    }

    return response.json();
  }

  async findManagedEvent(calendarId, sourceKey) {
    const url = new URL(`${GOOGLE_CALENDAR_BASE_URL}/calendars/${encodeURIComponent(calendarId)}/events`);
    url.searchParams.set("privateExtendedProperty", `personalOpsSourceKey=${sourceKey}`);
    url.searchParams.set("maxResults", "2");
    url.searchParams.set("singleEvents", "true");

    const payload = await this.request("GET", url.toString());
    return payload.items?.[0] ?? null;
  }

  async upsertEvent(event, existingEventId = null) {
    const calendarId = encodeURIComponent(event.calendarId);
    const body = toGoogleEvent(event);
    let url = `${GOOGLE_CALENDAR_BASE_URL}/calendars/${calendarId}/events`;
    let method = "POST";

    if (existingEventId) {
      url = `${url}/${encodeURIComponent(existingEventId)}`;
      method = "PATCH";
    }

    return this.request(method, url, body);
  }

  async deleteEvent(calendarId, eventId) {
    const url = `${GOOGLE_CALENDAR_BASE_URL}/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`;
    const accessToken = await this.getAccessToken();
    const response = await fetch(url, {
      method: "DELETE",
      headers: {
        authorization: `Bearer ${accessToken}`
      }
    });

    if (!response.ok && response.status !== 404) {
      throw new Error(`Google Calendar delete failed: ${response.status} ${await response.text()}`);
    }
  }
}

function base64UrlEncode(value) {
  const buffer = Buffer.isBuffer(value) ? value : Buffer.from(value);
  return buffer
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function toGoogleEvent(event) {
  const reminders = Array.isArray(event.reminders)
    ? {
        useDefault: false,
        overrides: event.reminders
      }
    : { useDefault: true };

  const baseEvent = {
    summary: event.title,
    description: event.description || "",
    location: event.location || undefined,
    status: event.status || "confirmed",
    reminders,
    extendedProperties: {
      private: {
        personalOpsManaged: "true",
        personalOpsSourceKey: event.sourceKey,
        personalOpsSourceType: event.sourceType,
        personalOpsSyncedAt: nowIso()
      }
    }
  };

  if (event.allDay) {
    return {
      ...baseEvent,
      start: { date: event.start.date },
      end: { date: event.end.date }
    };
  }

  return {
    ...baseEvent,
    start: event.start,
    end: event.end
  };
}

