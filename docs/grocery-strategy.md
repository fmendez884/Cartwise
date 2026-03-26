# Grocery Strategy

## Purpose

Grocery intelligence is the current first major subsystem inside `personal-planner`.

## Working Names

Temporary or candidate names for the company/product while access applications and partner conversations are still in progress:

- `Cartwise`
- `Basketwise`
- `Shelfwise`
- `Cartmetric`
- `Grocergrid`
- `Basketscope`
- `Pricepantry`

Current temporary preferred name:

- `Cartwise`

The near-term goal is not to build a full life-management suite or a perfect meal optimizer. The immediate goal is to help answer a practical weekly question:

- Where should I shop?
- What exactly should I buy?
- What is the cheapest practical option from current grocery price data?

This subsystem should be useful on its own first, then integrate more deeply into the broader planner ecosystem over time.

## Core User Questions

The grocery subsystem should eventually answer:

- Which store is the best place to shop this week?
- Which items are cheapest in usable package sizes?
- What is the estimated cost of a full basket?
- Which items are missing, ambiguous, or stale?
- What visible deals are currently worth considering?

Later, it should also help answer:

- Which ingredients are driving meal costs?
- Which meal plan best fits a food budget?
- When is split shopping across multiple stores worth it?

## V1 Outcome

The first serious grocery version should produce:

- a strong, searchable grocery price database
- based on one source first
- refreshed on demand
- with enough normalized data to compare items usefully
- plus a best single-store basket recommendation

This means v1 is successful if the app can:

- ingest product data from one source
- store item price and package data with freshness timestamps
- compare usable normalized prices when quantity parsing works
- recommend the cheapest practical single-store basket from available data
- show unresolved or missing items explicitly instead of hiding uncertainty

## Defaults Chosen

These are the active defaults for the current grocery direction:

- Build inside `personal-planner`, not as a separate project.
- Treat the grocery app as an integrated subsystem that could later be surfaced separately.
- Start with one Instacart-backed retailer/source.
- Use on-demand refresh rather than realtime or scheduled refresh.
- Capture visible listed prices and visible sale prices when present.
- Optimize for best single-store basket first.
- Defer multi-store split optimization until the underlying data model is reliable.
- Defer deep coupon/combo automation.
- Defer meal-plan-driven basket generation until the grocery data workflow is already useful.

## In Scope For V1

- one source configuration and refresh workflow
- one-source grocery item ingestion
- searchable grocery item database
- product title, package/size text, store/source link, price, sale price if visible, freshness timestamp
- normalized quantity/unit parsing when feasible
- normalized value calculations such as price per pound when parsing is reliable
- basket request input
- best practical single-store basket recommendation
- explicit unresolved-item reporting
- manual cleanup/correction path for parser mistakes

## Out Of Scope For V1

- full realtime price refresh
- scheduled background crawling
- multi-store basket optimization
- deep coupon, combo, or loyalty-program logic
- restaurant and fast-food optimization
- complete nutrition intelligence
- full meal planner automation
- household collaboration
- mobile-first delivery

## Data Acquisition Direction

The first source should be an Instacart-backed retailer/source.

The reason for this choice is practical:

- it supports the goal of building a real grocery price database quickly
- it may provide a more consistent listing structure than jumping straight into several unrelated retailer sites
- it keeps the first parser and refresh workflow bounded

The first version should refresh data only when explicitly requested. This keeps the system simpler and makes data freshness visible rather than pretending to be live when it is not.

## Recommendation Philosophy

The first recommendation engine should not try to solve every shopping problem.

It should:

- recommend one practical store first
- choose the best available matching items from that store
- estimate a basket total
- surface missing coverage and stale prices clearly

It should not:

- silently substitute questionable products
- merge multiple stores automatically
- pretend coupon/deal logic is complete when it is not

## Relationship To The Broader Planner

This subsystem lives inside `personal-planner`, but it does not need to wait for all planner features to mature.

The intended order is:

1. Build grocery intelligence and item comparison.
2. Build basket recommendation from grocery data.
3. Connect grocery data to ingredient aliases and meal planning.
4. Push selected shopping or meal-prep actions into the planner/calendar surfaces.

The app should remain one ecosystem, even if grocery becomes the first deeply developed area.

## Future Expansion

Later phases can add:

- ingredient alias mapping
- meal-plan-driven basket generation
- calorie-aware or nutrition-aware comparisons
- multi-store split optimization
- deal and coupon enrichment
- tighter planner/calendar integration
- broader weekly operations support beyond groceries

For now, the main job is simpler: build a trustworthy grocery price database and make it useful for real weekly shopping decisions.
