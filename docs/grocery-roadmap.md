# Grocery Roadmap

## Phase 0: Documentation

- record product intent
- record technical design
- keep the direction anchored inside `personal-planner`

## Phase 1: One-Source Grocery Database

- configure one Instacart-backed source
- refresh on demand
- ingest visible product data
- store prices, sale prices, size text, links, and timestamps
- normalize common units where possible
- make the item database searchable

## Phase 2: Basket Recommendation

- create basket requests
- match requested targets to candidate store items
- compute best practical single-store basket
- expose unresolved targets and freshness issues

## Phase 3: Ingredient And Meal Integration

- introduce ingredient aliases
- connect groceries to recipes and meals
- generate grocery targets from a meal plan

## Phase 4: Expanded Intelligence

- improve deal handling
- consider multi-store optimization
- enrich nutrition or calorie-aware comparisons
- feed shopping actions into broader planner and calendar workflows

