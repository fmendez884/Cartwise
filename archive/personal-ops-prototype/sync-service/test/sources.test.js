import test from "node:test";
import assert from "node:assert/strict";
import { expandSchedule, normalizeFinanceEvent, normalizeMealieMeal, normalizeVikunjaTask } from "../src/sources.js";

const config = {
  timezone: "America/New_York",
  google: {
    calendarIds: {
      tasks: "tasks-id",
      meals: "meals-id",
      money: "money-id",
      weekly_review: "review-id"
    }
  }
};

test("normalizeVikunjaTask creates all-day event for date-only due date", () => {
  const event = normalizeVikunjaTask(
    {
      id: 42,
      title: "Call clinic",
      due_date: "2026-03-28",
      labels: [{ title: "health" }]
    },
    config
  );

  assert.equal(event.title, "Task: Call clinic");
  assert.equal(event.allDay, true);
  assert.equal(event.start.date, "2026-03-28");
  assert.equal(event.end.date, "2026-03-29");
});

test("normalizeMealieMeal creates all-day meal event", () => {
  const event = normalizeMealieMeal(
    {
      id: "meal-1",
      date: "2026-03-29",
      entryType: "dinner",
      recipe: { name: "Chili" }
    },
    config
  );

  assert.equal(event.title, "Meal: Dinner - Chili");
  assert.equal(event.start.date, "2026-03-29");
  assert.equal(event.end.date, "2026-03-30");
});

test("expandSchedule supports monthly and biweekly rules", () => {
  const windowStart = new Date("2026-03-24T00:00:00Z");
  const windowEnd = new Date("2026-04-30T23:59:59Z");

  const monthly = expandSchedule(
    {
      schedule: {
        type: "monthly",
        day: 1
      }
    },
    windowStart,
    windowEnd
  );
  const biweekly = expandSchedule(
    {
      schedule: {
        type: "biweekly",
        anchorDate: "2026-03-27"
      }
    },
    windowStart,
    windowEnd
  );

  assert.deepEqual(monthly.map((item) => item.date), ["2026-04-01"]);
  assert.deepEqual(biweekly.map((item) => item.date), ["2026-03-27", "2026-04-10", "2026-04-24"]);
});

test("normalizeFinanceEvent creates timed weekly review event", () => {
  const event = normalizeFinanceEvent(
    {
      id: "weekly-review",
      title: "Weekly Review",
      calendar: "weekly_review",
      time: {
        start: "18:00",
        end: "18:45"
      },
      reminders: [120]
    },
    "2026-03-29",
    config
  );

  assert.equal(event.allDay, false);
  assert.equal(event.start.dateTime, "2026-03-29T18:00:00");
  assert.equal(event.end.dateTime, "2026-03-29T18:45:00");
  assert.equal(event.reminders[0].minutes, 120);
});
