import fs from "node:fs/promises";
import { addDays, buildEventHash, coerceArray, formatDateOnly, isIsoDateOnly, minutesToReminder, parseTimeOnDate } from "./utils.js";

export async function collectSourceEvents(config) {
  const now = new Date();
  const horizon = addDays(now, config.syncLookaheadDays);
  const events = [];

  if (config.vikunja.enabled) {
    events.push(...(await fetchVikunjaEvents(config, now, horizon)));
  }

  if (config.mealie.enabled) {
    events.push(...(await fetchMealieEvents(config, now, horizon)));
  }

  events.push(...(await loadFinanceEvents(config, now, horizon)));

  return events.map((event) => ({
    ...event,
    eventHash: buildEventHash(event)
  }));
}

export async function fetchVikunjaEvents(config, now, horizon) {
  const url = new URL(`${config.vikunja.baseUrl}${config.vikunja.tasksPath}`);
  url.searchParams.set("sort_by[]", "due_date");
  url.searchParams.set("order_by[]", "asc");

  const response = await fetch(url, {
    headers: {
      authorization: `Bearer ${config.vikunja.token}`,
      accept: "application/json"
    }
  });

  if (!response.ok) {
    throw new Error(`Vikunja task fetch failed: ${response.status} ${await response.text()}`);
  }

  const payload = await response.json();
  const tasks = Array.isArray(payload) ? payload : payload?.items ?? [];

  return tasks
    .filter((task) => !coerceBoolean(task.done))
    .map((task) => normalizeVikunjaTask(task, config))
    .filter(Boolean)
    .filter((event) => {
      const startDate = event.allDay ? new Date(`${event.start.date}T00:00:00Z`) : new Date(event.start.dateTime);
      return startDate >= startOfDayUtc(now) && startDate <= horizon;
    });
}

export async function fetchMealieEvents(config, now, horizon) {
  const url = new URL(`${config.mealie.baseUrl}${config.mealie.mealplanPath}`);
  url.searchParams.set("start_date", formatDateOnly(now));
  url.searchParams.set("end_date", formatDateOnly(horizon));
  url.searchParams.set("perPage", "200");

  const response = await fetch(url, {
    headers: {
      authorization: `Bearer ${config.mealie.token}`,
      accept: "application/json"
    }
  });

  if (!response.ok) {
    throw new Error(`Mealie mealplan fetch failed: ${response.status} ${await response.text()}`);
  }

  const payload = await response.json();
  const items = Array.isArray(payload) ? payload : payload?.items ?? [];

  return items.map((item) => normalizeMealieMeal(item, config)).filter(Boolean);
}

export async function loadFinanceEvents(config, now, horizon) {
  const raw = await fs.readFile(config.financeConfigPath, "utf8");
  const parsed = JSON.parse(raw);
  const items = Array.isArray(parsed?.events) ? parsed.events : [];
  const results = [];
  const start = startOfDayUtc(now);
  const end = endOfDayUtc(horizon);

  for (const item of items) {
    const occurrences = expandSchedule(item, start, end);
    for (const occurrence of occurrences) {
      const event = normalizeFinanceEvent(item, occurrence.date, config);
      if (event) {
        results.push(event);
      }
    }
  }

  return results;
}

export function normalizeVikunjaTask(task, config) {
  const dueDate = task.due_date || task.dueDate || null;
  if (!dueDate) {
    return null;
  }

  const title = String(task.title || task.text || "Untitled task").trim();
  const labels = (task.labels || []).map((label) => label.title || label.name).filter(Boolean);
  const descriptionLines = [
    task.description || "",
    labels.length ? `Labels: ${labels.join(", ")}` : "",
    task.project_id ? `Project ID: ${task.project_id}` : ""
  ].filter(Boolean);

  const sourceId = String(task.id);
  const calendarId = config.google.calendarIds.tasks;
  if (!calendarId) {
    return null;
  }

  if (isIsoDateOnly(dueDate)) {
    const endDate = formatDateOnly(addDays(new Date(`${dueDate}T00:00:00Z`), 1));
    return {
      sourceType: "vikunja",
      sourceId,
      sourceKey: `vikunja:${sourceId}`,
      calendarId,
      title: `Task: ${title}`,
      description: descriptionLines.join("\n\n"),
      allDay: true,
      start: { date: dueDate },
      end: { date: endDate },
      reminders: []
    };
  }

  const start = new Date(dueDate);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  return {
    sourceType: "vikunja",
    sourceId,
    sourceKey: `vikunja:${sourceId}`,
    calendarId,
    title: `Task: ${title}`,
    description: descriptionLines.join("\n\n"),
    allDay: false,
    start: {
      dateTime: start.toISOString(),
      timeZone: config.timezone
    },
    end: {
      dateTime: end.toISOString(),
      timeZone: config.timezone
    },
    reminders: []
  };
}

export function normalizeMealieMeal(item, config) {
  const date = item.date || item.day || null;
  if (!date) {
    return null;
  }

  const recipeName =
    item.recipe?.name ||
    item.recipe?.title ||
    item.title ||
    item.text ||
    "Planned meal";
  const entryType = capitalize(item.entryType || item.entry_type || "Meal");
  const sourceId = String(item.id || `${date}:${entryType}:${recipeName}`);
  const calendarId = config.google.calendarIds.meals;

  if (!calendarId) {
    return null;
  }

  return {
    sourceType: "mealie",
    sourceId,
    sourceKey: `mealie:${sourceId}`,
    calendarId,
    title: `Meal: ${entryType} - ${recipeName}`,
    description: [item.text, item.recipe?.slug ? `Recipe slug: ${item.recipe.slug}` : ""].filter(Boolean).join("\n\n"),
    allDay: true,
    start: { date },
    end: { date: formatDateOnly(addDays(new Date(`${date}T00:00:00Z`), 1)) },
    reminders: []
  };
}

export function normalizeFinanceEvent(item, occurrenceDate, config) {
  const calendarKey = item.calendar || "money";
  const calendarId = config.google.calendarIds[calendarKey];
  if (!calendarId) {
    return null;
  }

  const sourceId = `${item.id}:${occurrenceDate}`;
  const reminders = coerceArray(item.reminders).map(minutesToReminder).filter(Boolean);
  const time = item.time || null;
  const title = item.title || "Money event";

  if (!time?.start || !time?.end) {
    return {
      sourceType: "finance",
      sourceId,
      sourceKey: `finance:${sourceId}`,
      calendarId,
      title,
      description: item.description || "",
      allDay: true,
      start: { date: occurrenceDate },
      end: { date: formatDateOnly(addDays(new Date(`${occurrenceDate}T00:00:00Z`), 1)) },
      reminders
    };
  }

  return {
    sourceType: "finance",
    sourceId,
    sourceKey: `finance:${sourceId}`,
    calendarId,
    title,
    description: item.description || "",
    allDay: false,
    start: parseTimeOnDate(occurrenceDate, time.start, config.timezone),
    end: parseTimeOnDate(occurrenceDate, time.end, config.timezone),
    reminders
  };
}

export function expandSchedule(item, windowStart, windowEnd) {
  const schedule = item.schedule || {};
  const type = schedule.type || "once";
  switch (type) {
    case "once":
      return schedule.date && withinWindow(schedule.date, windowStart, windowEnd) ? [{ date: schedule.date }] : [];
    case "weekly":
      return expandWeekly(windowStart, windowEnd, schedule.weekday ?? 0, 7);
    case "biweekly":
      return expandBiweekly(windowStart, windowEnd, schedule.anchorDate);
    case "monthly":
      return expandMonthly(windowStart, windowEnd, schedule.day ?? 1);
    case "yearly":
      return expandYearly(windowStart, windowEnd, schedule.month ?? 1, schedule.day ?? 1);
    default:
      return [];
  }
}

function expandWeekly(windowStart, windowEnd, weekday, stepDays) {
  const current = new Date(windowStart);
  while (current.getUTCDay() !== weekday) {
    current.setUTCDate(current.getUTCDate() + 1);
  }

  const results = [];
  while (current <= windowEnd) {
    results.push({ date: formatDateOnly(current) });
    current.setUTCDate(current.getUTCDate() + stepDays);
  }
  return results;
}

function expandBiweekly(windowStart, windowEnd, anchorDate) {
  if (!anchorDate) {
    return [];
  }

  const current = new Date(`${anchorDate}T00:00:00Z`);
  while (current < windowStart) {
    current.setUTCDate(current.getUTCDate() + 14);
  }

  const results = [];
  while (current <= windowEnd) {
    results.push({ date: formatDateOnly(current) });
    current.setUTCDate(current.getUTCDate() + 14);
  }
  return results;
}

function expandMonthly(windowStart, windowEnd, dayOfMonth) {
  const results = [];
  const current = new Date(Date.UTC(windowStart.getUTCFullYear(), windowStart.getUTCMonth(), 1));
  const last = new Date(Date.UTC(windowEnd.getUTCFullYear(), windowEnd.getUTCMonth(), 1));

  while (current <= last) {
    const candidate = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth(), clampDay(current, dayOfMonth)));
    if (candidate >= windowStart && candidate <= windowEnd) {
      results.push({ date: formatDateOnly(candidate) });
    }
    current.setUTCMonth(current.getUTCMonth() + 1);
  }
  return results;
}

function expandYearly(windowStart, windowEnd, month, day) {
  const results = [];
  for (let year = windowStart.getUTCFullYear(); year <= windowEnd.getUTCFullYear(); year += 1) {
    const candidate = new Date(Date.UTC(year, month - 1, 1));
    candidate.setUTCDate(clampDay(candidate, day));
    if (candidate >= windowStart && candidate <= windowEnd) {
      results.push({ date: formatDateOnly(candidate) });
    }
  }
  return results;
}

function clampDay(monthDate, day) {
  const lastDay = new Date(Date.UTC(monthDate.getUTCFullYear(), monthDate.getUTCMonth() + 1, 0)).getUTCDate();
  return Math.max(1, Math.min(day, lastDay));
}

function withinWindow(dateOnly, windowStart, windowEnd) {
  const candidate = new Date(`${dateOnly}T00:00:00Z`);
  return candidate >= windowStart && candidate <= windowEnd;
}

function coerceBoolean(value) {
  return value === true || value === 1 || value === "true";
}

function capitalize(value) {
  if (!value) {
    return "";
  }
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function startOfDayUtc(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function endOfDayUtc(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999));
}

