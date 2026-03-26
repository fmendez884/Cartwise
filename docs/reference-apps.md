# Reference Apps

## Purpose

This document captures external reference apps that are useful for shaping `personal-planner`.

These are not implementation targets. They are reference points for product direction, UI patterns, and feature boundaries.

## KitchenOwl

Link:

- [KitchenOwl](https://github.com/TomBursch/kitchenowl)

What it is:

- a self-hosted grocery list, recipe, and meal-planning app
- designed around household food coordination rather than generic shopping

What is useful for this project:

- grocery list plus meal planning in one product
- recipe-driven grocery workflows
- expense tracking tied to groceries
- practical household food management features

What not to copy directly:

- the whole product shape
- multi-user complexity before the single-user flow is strong
- building a broad household collaboration system before grocery sourcing and price comparison are good

Best takeaway:

- `KitchenOwl` is a strong reference for how groceries, meals, and practical food planning can live together.

## Grocy

Link:

- [Grocy](https://grocy.info/)

What it is:

- a household management system with strong inventory, shopping list, and stock tracking features

What is useful for this project:

- pantry and stock modeling
- inventory-aware shopping logic
- recipe and shopping-list automation
- threshold-based replenishment ideas
- API-friendly architecture

What not to copy directly:

- the full household ERP feel
- heavy stock-management workflows before basic grocery sourcing is usable
- broad non-grocery modules too early

Best takeaway:

- `Grocy` is the best reference here for inventory and automation, not storefront shopping UX.

## TrizyFlutterShoppingApp

Link:

- [TrizyFlutterShoppingApp](https://github.com/demirelarda/TrizyFlutterShoppingApp)

What it is:

- a shopping/e-commerce UI project built with Flutter

What is useful for this project:

- storefront browsing patterns
- product-card presentation
- search and cart flow ideas
- mobile shopping interaction inspiration

What not to copy directly:

- general e-commerce assumptions that do not fit grocery price comparison
- checkout-oriented design as the core product
- fashion/retail UI patterns that do not help grocery decision-making

Best takeaway:

- `Trizy` is a UI reference, not a product or data-model reference.

## Recommended Borrowing Strategy

For `personal-planner`, the best combination is:

- `KitchenOwl` for grocery + meal-planning product direction
- `Grocy` for inventory and automation concepts
- `Trizy` for storefront/search/cart UI inspiration

The current project still needs its own unique center:

- real grocery source ingestion
- store-to-store price comparison
- economic basket planning
- later meal and calendar integration

## Current Product Direction

The current working direction should remain:

1. real grocery source ingestion
2. searchable cross-store product catalog
3. shopping list from real products
4. price comparison and basket economics
5. later meal planning and broader planner integration

So these apps are references, not replacements for the current roadmap.
