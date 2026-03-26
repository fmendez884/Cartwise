import crypto from "node:crypto";

export function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function nowIso() {
  return new Date().toISOString();
}

export function addDays(date, days) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

export function formatDateOnly(date) {
  return date.toISOString().slice(0, 10);
}

export function parseJsonSafe(value, fallback = null) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function debounce(fn, waitMs) {
  let timeout = null;
  return (...args) => {
    if (timeout) {
      clearTimeout(timeout);
    }
    timeout = setTimeout(() => {
      timeout = null;
      fn(...args);
    }, waitMs);
  };
}

export function stableJson(value) {
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableJson(item)).join(",")}]`;
  }

  if (value && typeof value === "object") {
    const keys = Object.keys(value).sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(",")}}`;
  }

  return JSON.stringify(value);
}

export function coerceArray(value) {
  if (Array.isArray(value)) {
    return value;
  }
  if (value == null) {
    return [];
  }
  return [value];
}

export function minutesToReminder(minutes) {
  if (!Number.isFinite(minutes) || minutes < 0) {
    return null;
  }
  return { method: "popup", minutes };
}

export function isIsoDateOnly(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function parseTimeOnDate(dateOnly, hhmm, timezone = "UTC") {
  const dateTime = `${dateOnly}T${hhmm}:00`;
  return {
    dateTime,
    timeZone: timezone
  };
}

export function buildEventHash(event) {
  return sha256(
    stableJson({
      title: event.title,
      description: event.description,
      start: event.start,
      end: event.end,
      reminders: event.reminders,
      location: event.location,
      status: event.status,
      calendarId: event.calendarId
    })
  );
}

