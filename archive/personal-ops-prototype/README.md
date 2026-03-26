# Personal Ops

Local-first stack for personal planning, meals, groceries, and budget reminders, with Google Calendar as the phone-visible weekly dashboard.

## What this repo sets up

- `Vikunja` for tasks and dated work
- `Mealie` for recipes, meal planning, and grocery workflow
- `Actual Budget` for budgeting and schedules
- `sync-service` for pushing tasks, meals, and critical finance events into Google Calendar

The sync service is intentionally small and opinionated:
- Vikunja is polled through its API and optional webhooks can trigger faster reconciliation.
- Mealie meal plans are polled through its API; its scheduled mealplan webhooks can also trigger faster syncs.
- Finance events come from [`config/finance-events.json`](/home/nobara-user/src/personal-ops/config/finance-events.json) in v1 so you can get useful payday and bill reminders immediately without waiting on deeper Actual integration.

## Current machine note

This machine has `podman`, but no compose provider is installed right now. The repo includes [`compose.yaml`](/home/nobara-user/src/personal-ops/compose.yaml) because it is still the cleanest way to run the stack once you install either Docker Compose, `podman-compose`, or Podman's compose plugin.

Until then, you can still run the sync service directly with Node for local development.

## Quick start

1. Copy `.env.example` to `.env`.
2. Create Google calendars for tasks, meals, money, and optional weekly review.
3. Create a Google Cloud service account, enable the Google Calendar API, download the JSON key, and place it at `config/google-service-account.json`.
4. Share each Google calendar with the service account email and grant `Make changes to events`.
5. Create API tokens in Vikunja and Mealie, then set `VIKUNJA_TOKEN` and `MEALIE_TOKEN` in `.env`.
6. Review [`config/finance-events.json`](/home/nobara-user/src/personal-ops/config/finance-events.json) and replace the sample rent/payday/review schedule with your own.

## Running the sync service directly

From [`sync-service`](/home/nobara-user/src/personal-ops/sync-service):

```bash
npm test
node src/index.js
```

The service listens on `http://localhost:8787` by default.

Useful endpoints:

- `GET /health`
- `POST /sync`
- `POST /webhooks/vikunja`
- `POST /webhooks/mealie`

## Running the full stack later

Once a compose provider is installed:

```bash
cp .env.example .env
mkdir -p data/vikunja/files data/vikunja/db data/mealie data/actual data/runtime
podman compose up -d
```

If Vikunja file uploads fail, make sure the mounted `data/vikunja/files` directory is writable by UID `1000`.

## Service behavior

### Vikunja to Google Calendar

- Uses `VIKUNJA_TASKS_PATH`, defaulting to `/api/v1/tasks/all`
- Maps tasks with due dates into the tasks calendar
- Skips completed tasks by default
- Treats date-only due dates as all-day events
- Preserves stable source IDs in Google event private metadata so re-syncs are idempotent

### Mealie to Google Calendar

- Uses `MEALIE_MEALPLAN_PATH`, defaulting to `/api/households/mealplans`
- Pulls meal plans for the configured lookahead window
- Creates all-day events such as `Meal: Dinner - Chili`
- Uses webhooks only as a sync trigger; the source of truth remains the mealplan API

### Finance config to Google Calendar

- Supports `once`, `weekly`, `biweekly`, `monthly`, and `yearly` schedules
- Generates occurrences only inside the configured lookahead window
- Sends only critical money events to the calendar in v1

## App-side setup notes

### Vikunja

- Set your timezone correctly.
- Create one API token under `Settings -> API Tokens`.
- Optional: add a user webhook pointing to `${PUBLIC_SYNC_BASE_URL}/webhooks/vikunja`.
- Recommended workflow: one Inbox-style capture project plus saved filters for `Next 7 days`, `Food`, `Errands`, and `Money`.

### Mealie

- Create one API token under `User Profile -> API Tokens`.
- Use the meal planner for the current and next week.
- Optional: configure a household webhook of type `mealplan` to `${PUBLIC_SYNC_BASE_URL}/webhooks/mealie` so changes reconcile faster.

### Actual Budget

- Use Actual as the budget system of record.
- Set up schedules for recurring bills and paydays in Actual.
- Mirror only the time-critical events you want on your phone into [`config/finance-events.json`](/home/nobara-user/src/personal-ops/config/finance-events.json) for now.

## Verification checklist

- Create one dated task in Vikunja and confirm it appears in the tasks calendar after `POST /sync`.
- Add one meal plan entry in Mealie for a future day and confirm it appears in the meals calendar.
- Adjust a finance date in the config and confirm the money calendar updates after `POST /sync`.
- Confirm the next 7 days in Google Calendar is readable on your phone without too much noise.

