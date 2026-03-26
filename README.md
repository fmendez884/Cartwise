# Personal Planner

Desktop-first planning app with a calendar preview, a short planning horizon, and Google Calendar export that can create, update, and delete synced events.

The current scaffold is a base, not the final product definition. The near-term product direction is now grocery-first and meal-planning-first, with broader planning features layered in only after the food workflow is useful.

## Current Build Focus

The active direction is grocery intelligence inside `personal-planner`.

The current planning docs for that subsystem are:

- [`docs/grocery-strategy.md`](/home/nobara-user/src/personal-planner/docs/grocery-strategy.md)
- [`docs/grocery-technical-design.md`](/home/nobara-user/src/personal-planner/docs/grocery-technical-design.md)
- [`docs/grocery-roadmap.md`](/home/nobara-user/src/personal-planner/docs/grocery-roadmap.md)
- [`docs/aldi-scrape-strategy.md`](/home/nobara-user/src/personal-planner/docs/aldi-scrape-strategy.md)
- [`docs/instacart-application-drafts.md`](/home/nobara-user/src/personal-planner/docs/instacart-application-drafts.md)
- [`docs/reference-apps.md`](/home/nobara-user/src/personal-planner/docs/reference-apps.md)

These docs are additive and do not replace the broader project framing in [`docs/product-goals.md`](/home/nobara-user/src/personal-planner/docs/product-goals.md).

## What it does

- Shows a calendar view and a focused next-14-days agenda
- Manages four item types: tasks, meals, groceries, money dates
- Stores everything locally in one JSON file
- Exports selected items to Google Calendar
- Tracks Google event IDs so later edits and deletes reconcile cleanly

## Current product direction

The highest-priority problem is not generic planning. It is reducing food chaos, cost, and decision fatigue quickly enough to be useful right away.

That means the practical order is:

1. Grocery planning
2. Meal planning tied to groceries and budget
3. Calendar visibility for food-related commitments
4. Broader personal planning

The working goals and phased priorities live in [`docs/product-goals.md`](/home/nobara-user/src/personal-planner/docs/product-goals.md).

## Run it

```bash
cp .env.example .env
node src/index.js
```

Open `http://localhost:8899`.

## Google Calendar setup

1. Create Google calendars for tasks, meals, and money.
2. Enable the Google Calendar API in a Google Cloud project.
3. Create a service account and download its JSON key.
4. Put the key at `config/google-service-account.json`.
5. Share the target calendars with the service account email and grant event-edit access.
6. Fill in the calendar IDs in `.env`.

Once that is configured, use the `Sync to Google Calendar` button in the app.

## Data model

The app stores items in `data/store.json`. Each item includes:

- `id`
- `type`
- `title`
- `date`
- `startTime`
- `endTime`
- `notes`
- `exportToGoogle`
- `done`

Google sync mappings are stored alongside the items so the app can revise or delete exported events safely.
