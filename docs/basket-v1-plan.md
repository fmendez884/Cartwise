# Basket V1 Plan

## Purpose

Turn the grocery catalog into a practical shopping-decision tool.

The first basket feature should answer:

- What store should I shop at for this basket?
- Which specific products would I buy there?
- What is the estimated total?
- Which requested items are still unresolved?

## First Implementation Scope

The first basket version should stay narrow and dependable.

It should include:

- a simple basket request model stored inside the grocery subsystem
- source-driven basket building from catalog items
- manual target entry only as a fallback
- matching basket targets against existing grocery catalog items
- grouping candidates by retailer/source
- selecting the cheapest practical single-store basket
- surfacing unresolved targets clearly
- storing the recommendation result for later inspection

It should not include:

- multi-store split recommendations
- aggressive fuzzy matching across unrelated products
- coupons or combo logic
- automatic substitutions that hide uncertainty
- meal-plan-generated basket requests yet

## Basket Request Shape

The first request should be deliberately simple.

Suggested top-level fields:

- `id`
- `name`
- `notes`
- `createdAt`
- `updatedAt`
- `targets`

Each target should include:

- `id`
- `label`
- `preferredUnit`
- `preferredQuantity`
- `mustMatchNormalizedUnit`

For v1, a target can work with just a label. Quantity and unit are optional but should already fit the data model.

## Matching Rules

The first matcher should be transparent and conservative.

V1 matching rules:

- compare lowercase target labels against item title and brand text
- prefer exact or strong substring matches
- prefer parsed/comparable items over unparsed items when several candidates exist
- prefer visible sale price when available by using the effective price already stored in the catalog layer
- do not silently select weak matches if confidence is low

If confidence is too low, leave the target unresolved.

## Recommendation Rules

The first recommendation engine should:

1. Collect candidate items for each target.
2. Group them by retailer/source.
3. For each retailer, attempt to satisfy all targets from that single retailer.
4. Compute an estimated total using the chosen item per target.
5. Prefer retailers with full coverage.
6. If multiple retailers have full coverage, choose the lowest total.
7. If no retailer has full coverage, choose the retailer with the best coverage and lowest total among ties, but still report unresolved items.

The result should expose:

- chosen retailer/source
- selected items
- estimated total
- resolved target count
- unresolved targets
- generation timestamp

## UI For V1

The first UI should be lightweight, fit the existing app shell, and feel closer to browsing a store than typing notes into a planner.

Add:

- retailer/source-aware grocery browsing
- search/filter controls on the catalog
- `Add to Basket` actions on product cards
- a visible current basket target list built primarily from clicked catalog items
- a basket request form that still supports simple newline targets as fallback
- a `Generate Recommendation` action
- a recommendation panel showing:
  - chosen retailer
  - estimated total
  - selected items with prices
  - unresolved targets

The UI does not need advanced editing, quantities per line item, or multiple saved baskets yet, but the backend should store the request and result in the grocery subsystem.

## Acceptance Criteria

V1 is successful when:

- a user can type a simple basket request
- the app chooses the best current single-store basket from sample/manual grocery data
- the app shows the recommended items and estimated total
- unresolved targets are visible
- the recommendation is stored in the grocery subsystem
