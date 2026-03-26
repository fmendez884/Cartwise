# Build Board

Project-local kanban board for `personal-planner`.

Use this as the lightweight source of truth for active build work. Move items between sections as work progresses. Keep cards short and concrete.

## Backlog

- [ ] Design ingredient alias model for future meal-plan integration
- [ ] Design shopping trip scheduling flow into planner/calendar
- [ ] Plan nutrition or calorie-enrichment strategy
- [ ] Evaluate future multi-store basket optimization rules
- [ ] Plan future coupon and deal-enrichment strategy

## Next

- [ ] Add manual/sample grocery data ingestion path before live scraping
- [ ] Add manual grocery item/source entry UI
- [ ] Add live parsing-friendly refresh workflow for one source
- [ ] Add batch live product URL import flow for real store pages

## Doing

- [ ] Keep grocery planning docs aligned with implementation as the subsystem takes shape

## Blocked

- [ ] Live Instacart source parser
  Depends on the internal grocery data model and sample/manual ingestion path being stable first.

## Done

- [x] Create base desktop planner shell
- [x] Add local storage-backed planner items
- [x] Add Google Calendar export with update/delete-safe event mapping
- [x] Write grocery strategy documentation
- [x] Write grocery technical design documentation
- [x] Write grocery roadmap documentation
- [x] Add grocery subsystem storage model separate from the flat planner `items` list
- [x] Add unit normalization for common package strings like `oz`, `lb`, `g`, `kg`, and `ct`
- [x] Add normalized price calculations such as price per pound
- [x] Build searchable grocery catalog UI
- [x] Define `StoreSource`, `StoreItem`, `BasketRequest`, and `BasketRecommendation` shapes in code
- [x] Build basket request model and recommendation flow
  See [`docs/basket-v1-plan.md`](/home/nobara-user/src/personal-planner/docs/basket-v1-plan.md).
- [x] Make basket building source-driven with product-card selection and retailer filtering
- [x] Add first live ALDI product-page import endpoint
