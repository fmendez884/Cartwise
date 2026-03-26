# Scraper Backend

Separate storefront scraping service for `personal-planner`.

Current source support:
- `ALDI`
- `Stop & Shop`

Current capabilities:
- health check
- ALDI seed catalog fetch from real product pages
- cached ALDI search over fetched products
- single ALDI product fetch by URL
- Stop & Shop storefront crawl and status
- optional Apify fallback search for broader external search experiments

Current limitation:
- `/api/search?source=aldi&q=...` searches the backend's cached ALDI catalog, not the full live storefront yet
- browser-driven ALDI search extraction is the next implementation step
- Apify fallback is disabled until you provide `APIFY_TOKEN` and Stop & Shop actor/location env vars
- Apify fallback results are not assumed to be Stop & Shop-specific unless the configured actor guarantees that

Run:

```bash
cd /home/nobara-user/src/personal-planner/scraper-backend
npm install
npm start
```

Default port:

```text
8898
```

Endpoints:

```text
GET  /health
GET  /api/sources
GET  /api/apify/status
POST /api/aldi/seed
GET  /api/search?source=aldi&q=milk
POST /api/product/fetch
GET  /api/stop-shop/status
POST /api/stop-shop/storefront
POST /api/stop-shop/crawl
POST /api/stop-shop/apify/search
```
