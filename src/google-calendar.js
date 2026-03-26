import crypto from "node:crypto";
import fs from "node:fs/promises";

const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_CALENDAR_BASE = "https://www.googleapis.com/calendar/v3";
const GOOGLE_SCOPE = "https://www.googleapis.com/auth/calendar";

export class GoogleCalendarClient {
  constructor(config) {
    this.config = config;
    this.tokenCache = null;
    this.serviceAccount = null;
  }

  async hasCredentials() {
    try {
      await fs.access(this.config.serviceAccountKeyPath);
      return true;
    } catch {
      return false;
    }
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
    const now = Math.floor(Date.now() / 1000);
    const jwt = signJwt(serviceAccount, now);
    const response = await fetch(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: jwt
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
      throw new Error(`Google Calendar request failed: ${response.status} ${await response.text()}`);
    }

    if (response.status === 204) {
      return null;
    }
    return response.json();
  }

  async upsertEvent(calendarId, eventId, event) {
    const base = `${GOOGLE_CALENDAR_BASE}/calendars/${encodeURIComponent(calendarId)}/events`;
    const method = eventId ? "PATCH" : "POST";
    const url = eventId ? `${base}/${encodeURIComponent(eventId)}` : base;
    return this.request(method, url, event);
  }

  async deleteEvent(calendarId, eventId) {
    const accessToken = await this.getAccessToken();
    const url = `${GOOGLE_CALENDAR_BASE}/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`;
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

function signJwt(serviceAccount, now) {
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64Url(
    JSON.stringify({
      iss: serviceAccount.client_email,
      scope: GOOGLE_SCOPE,
      aud: GOOGLE_TOKEN_URL,
      iat: now,
      exp: now + 3600
    })
  );
  const signature = crypto
    .createSign("RSA-SHA256")
    .update(`${header}.${claims}`)
    .sign(serviceAccount.private_key);
  return `${header}.${claims}.${base64Url(signature)}`;
}

function base64Url(value) {
  const buffer = Buffer.isBuffer(value) ? value : Buffer.from(value);
  return buffer.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

