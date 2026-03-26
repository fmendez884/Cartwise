import crypto from "node:crypto";

export function nowIso() {
  return new Date().toISOString();
}

export function parseJsonSafe(value, fallback = null) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function stableJson(value) {
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableJson(item)).join(",")}]`;
  }
  if (value && typeof value === "object") {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

export function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function itemHash(item) {
  return sha256(
    stableJson({
      type: item.type,
      title: item.title,
      date: item.date,
      startTime: item.startTime,
      endTime: item.endTime,
      notes: item.notes,
      done: item.done,
      exportToGoogle: item.exportToGoogle
    })
  );
}

export function addDays(dateString, days) {
  const date = new Date(`${dateString}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function sortByDate(items) {
  return [...items].sort((a, b) => {
    const keyA = `${a.date || ""} ${a.startTime || ""} ${a.title || ""}`;
    const keyB = `${b.date || ""} ${b.startTime || ""} ${b.title || ""}`;
    return keyA.localeCompare(keyB);
  });
}

