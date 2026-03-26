# ALDI Scrape Strategy

## Current Choice
Use `product-page crawl from category/search discoveries where available` as the active ALDI ingestion path for now.

This is the most reliable route we have today because:
- ALDI product pages expose usable structured product data in the HTML
- ALDI search/category pages load, but their real product results come from protected internal requests
- direct replay of those internal search requests gets blocked with `403`

So the current strategy is:
- keep product-page ingestion as the stable core
- crawl sets of real ALDI product pages grouped by named collections
- use those crawled products to populate the in-app catalog and grocery list flow
- defer true live ALDI search extraction until the protected search flow is more stable

## What We Observed
- `www.aldi.us/store/aldi/s?k=...` loads the storefront shell
- product results are populated by internal GraphQL requests like `SearchResultsPlacements`
- those requests include session and storefront values such as `retailerInventorySessionToken`, `shopId`, `postalCode`, `zoneId`, and page-view headers
- direct HTTP replay of those search requests gets blocked by CloudFront with `403`
- ALDI product pages still return structured `Product` data and official product images

## Practical v1 Path
The scraper backend now supports curated real-product crawl collections for ALDI.

These collections are not mock data. They are lists of real ALDI product URLs grouped by purpose:
- `essentials`
- `produce`
- `dairy`
- `protein`
- `pantry`

That gives us a way to:
- crawl more than a tiny starter set
- keep ingestion deterministic
- avoid forcing users to paste product URLs one at a time
- expand coverage gradually as we learn which products and categories matter most

## Limitations
- This is not true live ALDI search yet
- Collection pages do not currently expose product URLs directly in SSR HTML
- Search/category result extraction is still blocked by protected internal requests
- Coverage is only as broad as the curated real-product URL sets we maintain

## Near-Term Roadmap
1. Keep growing curated ALDI crawl collections with real product pages.
2. Add planner-side actions to import specific ALDI crawl collections, not just a generic starter set.
3. Improve cache freshness and refresh flows in the scraper backend.
4. Keep probing browser-session approaches for true live ALDI search extraction.
5. If ALDI search remains blocked, consider a browser-assisted path for discovery while keeping product-page ingestion as the stable storage layer.
