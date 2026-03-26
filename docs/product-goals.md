# Product Goals

## Working product definition

This project is a desktop-first personal planning app whose first serious job is food and grocery planning, not generic productivity.

The app should help answer:

- What should I eat over the next 7 to 14 days?
- What groceries do I need for that plan?
- Where should I buy them?
- What is the cheapest practical option after considering unit price, calorie value, and budget?
- What food-related tasks should land on the calendar?

Google Calendar is an output and reminder layer, not the main place where planning happens.

## Core problem

The immediate problem is lack of a reliable weekly system. Food is high priority because it affects money, energy, routine, and the rest of the week.

Without structure, the failure pattern is usually:

- no concrete meal plan
- no exact grocery list
- inconsistent shopping choices
- overspending on food
- losing time and energy to deciding what to eat

The first version should reduce that friction before trying to be a full life-management platform.

## Product goals in priority order

### 1. Grocery planning

The app should make grocery shopping concrete and economically legible.

Goals:

- store products with price, size, unit, store, and link
- normalize price into useful comparisons such as price per pound and price per calorie
- generate an exact grocery list from a meal plan
- distinguish planned purchases from pantry assumptions
- help choose the cheapest workable shopping plan, not just the cheapest single item

### 2. Meal planning

The app should turn groceries into an actual weekly food plan.

Goals:

- plan meals across the next 7 to 14 days
- attach ingredients and quantities to meals
- estimate total grocery cost for the plan
- let a meal plan drive a grocery list automatically
- make it easy to revise meals when ingredients or prices change

### 3. Calendar visibility

The app should show the next week or two clearly and export selected items to Google Calendar.

Goals:

- built-in calendar preview in the desktop app
- food prep, shopping, deadline, and money-date items can be exported
- exported Google events can be updated or deleted safely from the app
- the app remains the system of record

### 4. Broader planning

General task planning matters, but it is not the first problem to solve deeply.

Goals:

- keep a basic task/date model in the app
- support money dates and time-sensitive reminders
- expand into a fuller life organizer only after grocery and meal planning are already useful

## Explicit non-goals for v1

Do not try to solve these in the first serious version:

- full nutrition coaching
- full budgeting and transaction import
- restaurant and fast-food optimization
- deep coupon automation across many providers
- household multi-user collaboration
- mobile app first
- broad scraping across multiple grocery services without a stable data model

## Practical v1

The first useful version should do the following well:

- let you define a 7-day meal plan
- generate an exact grocery list from that plan
- let you store candidate grocery items with normalized unit pricing
- show a simple weekly calendar with meals, shopping, and key tasks
- export selected scheduled items to Google Calendar

If the app can do that reliably, it is already valuable.

## Data ideas that matter early

The early model should likely center on these concepts:

- `Meal`
- `Ingredient`
- `Recipe`
- `StoreItem`
- `ShoppingListItem`
- `ScheduledItem`
- `GoogleSyncMapping`

Critical fields for grocery comparison:

- store name
- product name
- current price
- quantity
- unit
- derived normalized prices such as price per pound or price per calorie
- source URL
- last checked timestamp

Critical fields for planning:

- target date
- meal slot such as breakfast/lunch/dinner
- required ingredients and quantities
- export-to-calendar flag

## Questions the app should eventually answer

- What is the cheapest grocery plan for my next week of meals?
- Which ingredients are driving most of the cost?
- Which store has the best option for each needed item?
- What should I buy this week versus what can wait?
- What meal plan stays inside a target food budget?

## Suggested implementation phases

### Phase 0: planning and documentation

- lock the product definition
- agree that grocery and meal planning are the center of gravity
- keep Google Calendar as export, not primary UI

### Phase 1: manual grocery and meal planner

- recipes and meals entered manually
- grocery items entered manually with price and unit data
- derived unit-price calculations
- generated grocery list
- weekly calendar view

### Phase 2: store intelligence

- import or scrape grocery item data from selected stores
- compare alternatives by normalized pricing
- retain source URLs and freshness timestamps
- start with one store source before expanding

### Phase 3: optimization

- suggest cheaper substitutions
- estimate meal plan cost before shopping
- optimize shopping list by budget target and calorie needs
- later consider coupons, combos, and multi-store tradeoffs

### Phase 4: broader planner integration

- stronger task planning
- budget integration beyond money dates
- more complete weekly operations dashboard

## Recommended immediate next build target

Build the smallest useful grocery-first loop:

1. Add manual grocery item records with unit-price calculations.
2. Add basic meal records that reference ingredients.
3. Generate a grocery list from selected meals.
4. Keep the existing calendar preview for meal and shopping events.
5. Delay scraping, coupons, and optimization until the manual workflow proves useful.

That is the fastest path to something you can actually start using.
