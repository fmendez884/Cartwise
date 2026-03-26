# Grocery Technical Design

## System Boundaries

The grocery subsystem should be implemented inside `personal-planner` as a first-class module, not as a separate repository or service.

This keeps:

- one project root
- one deployment/runtime model
- one UI shell
- one long-term ecosystem for planner integration

The subsystem should still be internally separated enough that it can later support its own routes, storage layer, and workflows without being tangled with the current generic planner item model.

## Core Entities

The grocery subsystem should introduce these planned entities.

### `StoreSource`

Represents a configured grocery source.

Suggested fields:

- `id`
- `name`
- `provider` such as `instacart`
- `storeContext`
- `seedUrls`
- `lastRefreshAt`
- `lastRefreshStatus`
- `notes`

### `StoreItem`

Represents one observed product from a source.

Suggested fields:

- `id`
- `storeSourceId`
- `externalId` if available
- `productUrl`
- `title`
- `brand`
- `sizeText`
- `unitQuantity`
- `unitType`
- `normalizationStatus`
- `price`
- `salePrice`
- `currency`
- `lastFetchedAt`
- `rawSnapshot`

`normalizationStatus` should distinguish:

- parsed and comparable
- parsed with warnings
- unparsed/fallback only

### `IngredientAlias`

Maps user concepts like `chicken breast` or `rice` to candidate store items later.

Suggested fields:

- `id`
- `label`
- `notes`
- `preferredUnit`
- `candidateStoreItemIds`

This is not required for the first ingestion version, but the schema should leave room for it.

### `BasketRequest`

Represents a requested shopping basket.

Suggested fields:

- `id`
- `targets`
- `createdAt`
- `notes`

Each target should include:

- requested label
- desired quantity if known
- preferred unit if known
- optional must-have constraints

### `BasketRecommendation`

Represents the result of running basket selection for one store.

Suggested fields:

- `id`
- `basketRequestId`
- `storeSourceId`
- `selectedItems`
- `estimatedTotal`
- `unresolvedTargets`
- `generatedAt`

## Source Refresh Flow

The first source refresh flow should be on demand:

1. User selects a configured `StoreSource`.
2. User triggers refresh manually.
3. App fetches the configured page or pages.
4. App parses visible product entries.
5. App extracts price, sale price if visible, size text, title, link, and supporting metadata.
6. App stores or updates `StoreItem` records.
7. App records `lastFetchedAt`, refresh status, and raw parser context for debugging.

This should not be treated as realtime. Freshness must be explicit in the UI.

## Normalization Rules

The first normalization layer should be narrow and dependable.

Normalize when confidence is good for common forms such as:

- `16 oz`
- `2 lb`
- `12 ct`
- `32 fl oz`
- `1 gal`
- metric weight forms such as `500 g` or `1 kg`

When parsing succeeds:

- compute normalized quantity
- store normalized unit type
- enable value comparisons such as price per pound

When parsing fails:

- keep the item
- preserve the original `sizeText`
- mark normalization as fallback/unparsed
- exclude the item from strict normalized comparisons when necessary

The system should prefer honesty over fake precision.

## Value Comparison Rules

The first comparison layer should support:

- raw listed price
- visible sale price when present
- one normalized price metric when reliable, such as price per pound

Price-per-calorie should be deferred unless calorie data enters through a trustworthy enrichment source or careful manual entry. It should not block the first build.

## Basket Recommendation Flow

The first recommendation engine should optimize for the cheapest practical single-store basket.

Proposed flow:

1. User enters a basket request.
2. App finds candidate `StoreItem` matches per requested target.
3. App groups candidates by source/store.
4. App computes the cheapest valid basket per store using only confident matches.
5. App selects the best single-store result.
6. App returns:
   - selected products
   - estimated total
   - stale data indicators
   - unresolved targets

Important behavior:

- unresolved items must remain unresolved
- weak matches should not be silently chosen
- stores with better coverage may beat stores with slightly cheaper partial baskets

## Manual Correction Path

The parser will not be perfect. v1 should therefore include a manual correction path for:

- size text normalization fixes
- unit type fixes
- duplicate cleanup
- title cleanup
- candidate item suppression when a result is clearly wrong

Manual corrections should be layered on top of scraped data rather than requiring the raw source data to be rewritten conceptually.

## Integration Path

The grocery subsystem should integrate into the broader planner in this order:

1. Grocery source configuration and ingestion
2. Grocery item search and comparison
3. Basket request and recommendation
4. Ingredient alias mapping
5. Meal-plan integration
6. Planner/calendar actions such as shopping trip scheduling

This sequence keeps the data acquisition and recommendation model stable before deeper planner coupling.

## Deferred Technical Problems

The following are intentionally deferred:

- scheduled background refresh
- multi-store basket optimization
- coupon stacking and combo modeling
- robust anti-bot or login-heavy source handling
- deep nutrition enrichment
- generalized multi-provider ingestion framework

These may matter later, but they should not distort the first implementation.

