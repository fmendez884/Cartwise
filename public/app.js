const state = {
  items: [],
  next14Days: [],
  grocery: {
    items: [],
    retailers: [],
    totals: {
      retailers: 0,
      items: 0,
      comparableItems: 0
    }
  },
  shoppingList: [],
  basket: {
    latestRecommendation: null,
    currentTargets: []
  },
  ui: {
    collapsedPanels: {
      tools: true,
      calendar: true,
      agenda: false,
      "planner-form": true,
      grocery: false,
      "shopping-list": false,
      basket: true
    },
    groceryStatus: "",
    groceryPage: 1,
    autoCatalogLoadStarted: false,
    categoryGroupFilters: {
      include: [],
      exclude: []
    },
    categoryFilters: {
      include: [],
      exclude: []
    },
    sourceSurfaceFilters: {
      include: [],
      exclude: []
    }
  },
  sync: null
};

const AUTO_STOP_SHOP_TARGETS = [
  "produce",
  "dairy",
  "meat-and-seafood",
  "frozen",
  "dry-goods-pasta",
  "breakfast-foods",
  "canned-goods"
];
const AUTO_STOP_SHOP_MIN_ITEMS = 600;

const els = {
  calendarGrid: document.getElementById("calendar-grid"),
  agendaList: document.getElementById("agenda-list"),
  groceryCatalog: document.getElementById("grocery-catalog"),
  grocerySummary: document.getElementById("grocery-summary"),
  grocerySearch: document.getElementById("grocery-search"),
  grocerySearchStatus: document.getElementById("grocery-search-status"),
  grocerySourceSelect: document.getElementById("grocery-source-select"),
  searchSourceButton: document.getElementById("search-source-button"),
  stopShopTargetSelect: document.getElementById("stop-shop-target-select"),
  importStopShopCrawlButton: document.getElementById("import-stop-shop-crawl-button"),
  stopShopStatus: document.getElementById("stop-shop-status"),
  stopShopApifyButton: document.getElementById("stop-shop-apify-button"),
  apifyStatus: document.getElementById("apify-status"),
  aldiCollectionSelect: document.getElementById("aldi-collection-select"),
  importAldiCollectionButton: document.getElementById("import-aldi-collection-button"),
  clearGroceryFiltersButton: document.getElementById("clear-grocery-filters"),
  openShoppingListButton: document.getElementById("open-shopping-list"),
  groceryRetailer: document.getElementById("grocery-retailer"),
  groceryCategoryGroupPool: document.getElementById("grocery-category-group-pool"),
  categoryGroupIncludeButton: document.getElementById("category-group-include-button"),
  categoryGroupExcludeButton: document.getElementById("category-group-exclude-button"),
  categoryGroupClearButton: document.getElementById("category-group-clear-button"),
  groceryCategoryGroupIncludeChips: document.getElementById("grocery-category-group-include-chips"),
  groceryCategoryGroupExcludeChips: document.getElementById("grocery-category-group-exclude-chips"),
  groceryCategoryPool: document.getElementById("grocery-category-pool"),
  categoryIncludeButton: document.getElementById("category-include-button"),
  categoryExcludeButton: document.getElementById("category-exclude-button"),
  categoryClearButton: document.getElementById("category-clear-button"),
  groceryCategoryIncludeChips: document.getElementById("grocery-category-include-chips"),
  groceryCategoryExcludeChips: document.getElementById("grocery-category-exclude-chips"),
  grocerySourceSurfacePool: document.getElementById("grocery-source-surface-pool"),
  sourceIncludeButton: document.getElementById("source-include-button"),
  sourceExcludeButton: document.getElementById("source-exclude-button"),
  sourceClearButton: document.getElementById("source-clear-button"),
  grocerySourceIncludeChips: document.getElementById("grocery-source-include-chips"),
  grocerySourceExcludeChips: document.getElementById("grocery-source-exclude-chips"),
  groceryFilter: document.getElementById("grocery-filter"),
  groceryExclusionFilter: document.getElementById("grocery-exclusion-filter"),
  grocerySort: document.getElementById("grocery-sort"),
  groceryPageSize: document.getElementById("grocery-page-size"),
  catalogActiveFilters: document.getElementById("catalog-active-filters"),
  catalogPrevPage: document.getElementById("catalog-prev-page"),
  catalogNextPage: document.getElementById("catalog-next-page"),
  catalogPageLabel: document.getElementById("catalog-page-label"),
  shoppingList: document.getElementById("shopping-list"),
  shoppingListCount: document.getElementById("shopping-list-count"),
  basketForm: document.getElementById("basket-form"),
  basketName: document.getElementById("basket-name"),
  basketTargets: document.getElementById("basket-targets"),
  basketTargetList: document.getElementById("basket-target-list"),
  basketNotes: document.getElementById("basket-notes"),
  basketStore: document.getElementById("basket-store"),
  basketTotal: document.getElementById("basket-total"),
  basketSelected: document.getElementById("basket-selected"),
  basketUnresolved: document.getElementById("basket-unresolved"),
  syncStatus: document.getElementById("sync-status"),
  compareDrawer: document.getElementById("compare-drawer"),
  compareClose: document.getElementById("compare-close"),
  compareTitle: document.getElementById("compare-title"),
  compareBody: document.getElementById("compare-body"),
  shoppingListDrawer: document.getElementById("shopping-list-drawer"),
  shoppingListClose: document.getElementById("shopping-list-close"),
  form: document.getElementById("item-form"),
  syncButton: document.getElementById("sync-button"),
  resetButton: document.getElementById("reset-button"),
  fields: {
    id: document.getElementById("item-id"),
    type: document.getElementById("item-type"),
    title: document.getElementById("item-title"),
    date: document.getElementById("item-date"),
    startTime: document.getElementById("item-start-time"),
    endTime: document.getElementById("item-end-time"),
    notes: document.getElementById("item-notes"),
    exportToGoogle: document.getElementById("item-export"),
    done: document.getElementById("item-done")
  }
};

els.form.addEventListener("submit", onSubmit);
els.resetButton.addEventListener("click", resetForm);
els.syncButton.addEventListener("click", syncGoogle);
els.searchSourceButton.addEventListener("click", searchSelectedSourceCatalog);
els.importAldiCollectionButton.addEventListener("click", importAldiCollection);
els.clearGroceryFiltersButton.addEventListener("click", clearGroceryFilters);
els.openShoppingListButton.addEventListener("click", openShoppingListDrawer);
els.importStopShopCrawlButton.addEventListener("click", importStopShopTarget);
els.stopShopApifyButton.addEventListener("click", importStopShopApifySearch);
els.grocerySearch.addEventListener("input", resetCatalogPage);
els.grocerySearch.addEventListener("keydown", onCatalogSearchKeydown);
els.groceryRetailer.addEventListener("change", resetCatalogPage);
els.categoryGroupIncludeButton.addEventListener("click", () => applyFilterPoolSelection("category-group", "include"));
els.categoryGroupExcludeButton.addEventListener("click", () => applyFilterPoolSelection("category-group", "exclude"));
els.categoryGroupClearButton.addEventListener("click", () => clearFilterGroup("category-group"));
els.categoryIncludeButton.addEventListener("click", () => applyFilterPoolSelection("category", "include"));
els.categoryExcludeButton.addEventListener("click", () => applyFilterPoolSelection("category", "exclude"));
els.categoryClearButton.addEventListener("click", () => clearFilterGroup("category"));
els.sourceIncludeButton.addEventListener("click", () => applyFilterPoolSelection("source", "include"));
els.sourceExcludeButton.addEventListener("click", () => applyFilterPoolSelection("source", "exclude"));
els.sourceClearButton.addEventListener("click", () => clearFilterGroup("source"));
els.groceryFilter.addEventListener("change", resetCatalogPage);
els.groceryExclusionFilter.addEventListener("change", resetCatalogPage);
els.grocerySort.addEventListener("change", resetCatalogPage);
els.groceryPageSize.addEventListener("change", resetCatalogPage);
els.catalogPrevPage.addEventListener("click", () => changeCatalogPage(-1));
els.catalogNextPage.addEventListener("click", () => changeCatalogPage(1));
els.compareClose.addEventListener("click", closeCompareDrawer);
els.compareDrawer.querySelectorAll("[data-close-compare]").forEach((node) => {
  node.addEventListener("click", closeCompareDrawer);
});
els.shoppingListClose.addEventListener("click", closeShoppingListDrawer);
els.shoppingListDrawer.querySelectorAll("[data-close-shopping-list]").forEach((node) => {
  node.addEventListener("click", closeShoppingListDrawer);
});
els.basketForm.addEventListener("submit", generateBasketRecommendation);
document.querySelectorAll("[data-toggle-panel]").forEach((button) => {
  button.addEventListener("click", () => togglePanel(button.dataset.togglePanel));
});

await refresh();
await loadAldiCollections();
await loadStopShopStatus();
await loadApifyStatus();
await autoLoadCatalogIfNeeded();

async function refresh() {
  const response = await fetch("/api/state");
  const payload = await response.json();
  state.items = payload.items;
  state.next14Days = payload.next14Days;
  state.grocery = payload.grocery || state.grocery;
  state.shoppingList = payload.shoppingList || [];
  state.basket = {
    ...state.basket,
    ...(payload.basket || {})
  };
  state.sync = payload.sync;
  render();
}

function render() {
  renderPanelState();
  renderCalendar();
  renderAgenda();
  renderGroceryCatalog();
  renderShoppingList();
  renderCompareDrawer();
  renderBasketRecommendation();
  renderBasketTargetList();
  renderSyncStatus();
}

function renderCalendar() {
  const today = new Date();
  const dates = Array.from({ length: 14 }, (_, index) => {
    const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + index));
    return date.toISOString().slice(0, 10);
  });

  els.calendarGrid.innerHTML = "";
  for (const date of dates) {
    const items = state.items.filter((item) => item.date === date);
    const card = document.createElement("section");
    card.className = `day-card${date === today.toISOString().slice(0, 10) ? " today" : ""}`;
    card.innerHTML = `
      <h3>${formatDay(date)}</h3>
      <div class="chip-list">
        ${items
          .map(
            (item) => `
              <div class="chip ${item.type}">
                <strong>${escapeHtml(item.title)}</strong>
                <div class="meta">${formatMeta(item)}</div>
              </div>
            `
          )
          .join("") || '<div class="meta">Nothing planned.</div>'}
      </div>
    `;
    els.calendarGrid.appendChild(card);
  }
}

function renderAgenda() {
  els.agendaList.innerHTML = state.next14Days
    .map(
      (item) => `
        <article class="agenda-item ${item.type}">
          <strong>${escapeHtml(item.title)}</strong>
          <div class="meta">${formatDay(item.date)}${item.startTime ? `, ${item.startTime}${item.endTime ? `-${item.endTime}` : ""}` : ""}</div>
          <div class="meta">${escapeHtml(item.notes || "")}</div>
          <div class="meta">Google export: ${item.exportToGoogle ? "on" : "off"}${item.done ? " • done" : ""}</div>
          <div class="agenda-actions">
            <button data-edit="${item.id}" class="ghost">Edit</button>
            <button data-delete="${item.id}" class="ghost">Delete</button>
          </div>
        </article>
      `
    )
    .join("");

  els.agendaList.querySelectorAll("[data-edit]").forEach((button) => {
    button.addEventListener("click", () => editItem(button.dataset.edit));
  });
  els.agendaList.querySelectorAll("[data-delete]").forEach((button) => {
    button.addEventListener("click", () => deleteItem(button.dataset.delete));
  });
}

function renderSyncStatus() {
  const lastRunAt = state.sync?.lastRunAt;
  const lastResult = state.sync?.lastResult;
  if (!lastRunAt) {
    els.syncStatus.textContent = "No sync run yet.";
    return;
  }
  els.syncStatus.textContent = `Last sync ${new Date(lastRunAt).toLocaleString()} • updated ${lastResult?.createdOrUpdated || 0}, deleted ${lastResult?.deleted || 0}, skipped ${lastResult?.skipped || 0}`;
}

function renderGroceryCatalog() {
  els.grocerySearchStatus.textContent = state.ui.groceryStatus || "";
  const searchTerm = els.grocerySearch.value.trim().toLowerCase();
  const retailerFilter = els.groceryRetailer.value;
  const categoryGroupFilter = state.ui.categoryGroupFilters.include;
  const excludeCategoryGroupFilter = state.ui.categoryGroupFilters.exclude;
  const categoryFilter = state.ui.categoryFilters.include;
  const excludeCategoryFilter = state.ui.categoryFilters.exclude;
  const sourceSurfaceFilter = state.ui.sourceSurfaceFilters.include;
  const excludeSourceSurfaceFilter = state.ui.sourceSurfaceFilters.exclude;
  const filterValue = els.groceryFilter.value;
  const exclusionFilterValue = els.groceryExclusionFilter.value;
  const sortValue = els.grocerySort.value;
  const pageSizeValue = els.groceryPageSize.value;
  renderRetailerOptions();
  renderCategoryGroupManager();
  renderCategoryManager();
  renderSourceSurfaceManager();
  const filteredItems = state.grocery.items.filter((item) => {
    const itemCategories = item.categories?.length ? item.categories : item.category ? [item.category] : [];
    const itemCategoryGroups = item.categoryGroups?.length ? item.categoryGroups : [];
    const matchesSearch =
      !searchTerm ||
      [item.title, item.brand, item.retailerName, item.sizeText, ...itemCategories, ...itemCategoryGroups]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(searchTerm));

    if (!matchesSearch) {
      return false;
    }

    if (retailerFilter !== "all" && item.retailerId !== retailerFilter) {
      return false;
    }

    if (categoryGroupFilter.length && !itemCategoryGroups.some((group) => categoryGroupFilter.includes(group))) {
      return false;
    }

    if (excludeCategoryGroupFilter.length && itemCategoryGroups.some((group) => excludeCategoryGroupFilter.includes(group))) {
      return false;
    }

    if (categoryFilter.length && !itemCategories.some((category) => categoryFilter.includes(category))) {
      return false;
    }

    if (excludeCategoryFilter.length && itemCategories.some((category) => excludeCategoryFilter.includes(category))) {
      return false;
    }

    if (sourceSurfaceFilter.length && !sourceSurfaceFilter.includes(item.sourceSurfaceLabel || "")) {
      return false;
    }

    if (excludeSourceSurfaceFilter.length && excludeSourceSurfaceFilter.includes(item.sourceSurfaceLabel || "")) {
      return false;
    }

    if (filterValue === "comparable") {
      return item.isComparable;
    }
    if (filterValue === "unit-price") {
      return Boolean(item.pricePerUnit?.price != null && item.pricePerUnit?.unit);
    }
    if (filterValue === "unparsed") {
      return !item.isComparable || item.normalizationStatus !== "parsed";
    }
    if (filterValue === "sales") {
      return item.salePrice != null;
    }

    if (exclusionFilterValue === "exclude-sales" && item.salePrice != null) {
      return false;
    }
    if (exclusionFilterValue === "exclude-unparsed" && (!item.isComparable || item.normalizationStatus !== "parsed")) {
      return false;
    }
    if (exclusionFilterValue === "exclude-unit-price" && item.pricePerUnit?.price != null && item.pricePerUnit?.unit) {
      return false;
    }

    return true;
  });
  const sortedItems = sortCatalogItems(filteredItems, sortValue);
  renderPageSizeOptions(sortedItems.length);
  const activePageSizeValue = els.groceryPageSize.value;
  const pageSize = resolvePageSize(activePageSizeValue, sortedItems.length);
  const totalPages = pageSize ? Math.max(1, Math.ceil(sortedItems.length / pageSize)) : 1;
  state.ui.groceryPage = Math.min(state.ui.groceryPage, totalPages);
  const currentPage = state.ui.groceryPage;
  const startIndex = pageSize ? (currentPage - 1) * pageSize : 0;
  const pagedItems = pageSize ? sortedItems.slice(startIndex, startIndex + pageSize) : sortedItems;

  const totals = state.grocery.totals || { retailers: 0, items: 0, comparableItems: 0 };
  els.grocerySummary.textContent = `Showing ${sortedItems.length} of ${totals.items} items across ${totals.retailers} retailers • ${totals.comparableItems} comparable`;
  els.catalogActiveFilters.textContent = describeActiveFilters({
    retailerFilter,
    categoryGroupFilter,
    excludeCategoryGroupFilter,
    categoryFilter,
    excludeCategoryFilter,
    sourceSurfaceFilter,
    excludeSourceSurfaceFilter,
    filterValue,
    exclusionFilterValue,
    searchTerm
  });
  const autoPageSize = recommendedPageSize(sortedItems.length);
  els.catalogPageLabel.textContent = pageSize
    ? `Page ${currentPage} of ${totalPages}${activePageSizeValue === "auto" ? ` • Auto ${autoPageSize === "all" ? "all" : `${autoPageSize}/page`}` : ""}`
    : `Showing all ${sortedItems.length}`;
  els.catalogPrevPage.disabled = !pageSize || currentPage <= 1;
  els.catalogNextPage.disabled = !pageSize || currentPage >= totalPages;

  if (!sortedItems.length) {
    els.groceryCatalog.innerHTML = `
      <div class="empty-state">
        No grocery items match the current search or filter. Import a Stop & Shop target or an ALDI collection to populate the catalog.
      </div>
    `;
    return;
  }

  els.groceryCatalog.innerHTML = pagedItems
    .map(
      (item) => `
        <article class="catalog-card">
          ${item.imageUrl ? `<img class="catalog-image" src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.title)}" loading="lazy" data-image-title="${escapeAttribute(item.title)}" data-image-surface="${escapeAttribute(item.sourceSurfaceLabel || "")}" />` : ""}
          <header>
            <div>
              <h3>${escapeHtml(item.title)}</h3>
              <div class="meta">${escapeHtml(item.brand || item.retailerName)}${item.primaryCategory ? ` • ${escapeHtml(item.primaryCategory)}` : ""}</div>
              <div class="meta">Source surface: ${escapeHtml(item.sourceSurfaceLabel || "Unknown source")}</div>
            </div>
            <div class="catalog-card-head-actions">
              <button type="button" class="ghost compact" data-compare-item="${item.id}">Compare</button>
              <span class="status-badge ${escapeHtml(statusClass(item.normalizationStatus))}">
                ${escapeHtml(item.normalizationStatus || "unknown")}
              </span>
            </div>
          </header>
          <div class="price-line">
            <span class="price">${escapeHtml(item.priceLabel || "No price")}</span>
            ${item.salePrice != null ? `<span class="sale-badge">Sale ${escapeHtml(item.salePriceLabel)}</span>` : ""}
            ${item.salePrice != null && item.listPriceLabel ? `<span class="meta">List ${escapeHtml(item.listPriceLabel)}</span>` : ""}
          </div>
          <div class="catalog-meta">
            <div><strong>Retailer:</strong> ${escapeHtml(item.retailerName)}</div>
            ${item.categories?.length ? `<div><strong>Categories:</strong> ${escapeHtml(item.categories.join(", "))}</div>` : ""}
            <div><strong>Size:</strong> ${escapeHtml(item.sizeText || "Unknown")}</div>
            <div><strong>Normalized:</strong> ${escapeHtml(item.normalizedLabel)}</div>
            ${item.pricePerUnit?.price != null && item.pricePerUnit?.unit ? `<div><strong>Unit price:</strong> ${escapeHtml(formatMoney(item.pricePerUnit.price))} / ${escapeHtml(item.pricePerUnit.unit)}</div>` : ""}
            ${item.dealText ? `<div><strong>Deal:</strong> ${escapeHtml(item.dealText)}</div>` : ""}
            <div><strong>Source:</strong> ${escapeHtml(item.sourceSurfaceLabel || "Unknown source")}</div>
            <div><strong>Fetched:</strong> ${escapeHtml(formatTimestamp(item.lastFetchedAt))}</div>
          </div>
          <div class="catalog-actions">
            <button type="button" data-add-list="${item.id}">Add to List</button>
            ${item.productUrl ? `<a class="ghost-link" href="${escapeAttribute(item.productUrl)}" target="_blank" rel="noreferrer">Source</a>` : ""}
          </div>
        </article>
      `
    )
    .join("");

  els.groceryCatalog.querySelectorAll("[data-add-list]").forEach((button) => {
    button.addEventListener("click", () => addItemToShoppingList(button.dataset.addList));
  });
  els.groceryCatalog.querySelectorAll("[data-compare-item]").forEach((button) => {
    button.addEventListener("click", () => openCompareDrawer(button.dataset.compareItem));
  });
  bindImageLogging(els.groceryCatalog);
}

function renderShoppingList() {
  els.shoppingListCount.textContent = `${state.shoppingList.length} item${state.shoppingList.length === 1 ? "" : "s"}`;
  els.openShoppingListButton.textContent = `Grocery List (${state.shoppingList.length})`;
  if (!state.shoppingList.length) {
    els.shoppingList.innerHTML = '<div class="empty-state">Add products from the catalog to start your grocery list.</div>';
    return;
  }

  els.shoppingList.innerHTML = state.shoppingList
    .map(
      (entry) => `
        <article class="shopping-list-entry${entry.checked ? " is-checked" : ""}">
          ${entry.imageUrl ? `<img class="shopping-list-image" src="${escapeHtml(entry.imageUrl)}" alt="${escapeHtml(entry.title)}" loading="lazy" data-image-title="${escapeAttribute(entry.title)}" data-image-surface="${escapeAttribute(entry.sourceSurfaceLabel || "")}" />` : ""}
          <div class="shopping-list-copy">
            <div class="shopping-list-head">
              <strong>${escapeHtml(entry.title)}</strong>
              <span class="meta">${escapeHtml(entry.retailerName)}</span>
            </div>
            <div class="meta">Qty ${entry.quantity}${entry.sizeText ? ` • ${escapeHtml(entry.sizeText)}` : ""}${entry.priceLabel ? ` • ${escapeHtml(entry.priceLabel)}` : ""}</div>
            <div class="meta">${escapeHtml(entry.sourceSurfaceLabel || "Unknown source")}</div>
            ${entry.notes ? `<div class="meta">${escapeHtml(entry.notes)}</div>` : ""}
            <div class="shopping-list-actions">
              <button type="button" class="ghost" data-toggle-list="${entry.id}">${entry.checked ? "Uncheck" : "Check"}</button>
              <button type="button" class="ghost" data-increment-list="${entry.id}">+1</button>
              <button type="button" class="ghost" data-remove-list="${entry.id}">Remove</button>
              ${entry.productUrl ? `<a href="${escapeAttribute(entry.productUrl)}" target="_blank" rel="noreferrer">Open ${escapeHtml(entry.sourceSurfaceLabel || "source page")}</a>` : ""}
            </div>
          </div>
        </article>
      `
    )
    .join("");

  els.shoppingList.querySelectorAll("[data-toggle-list]").forEach((button) => {
    button.addEventListener("click", () => toggleShoppingListEntry(button.dataset.toggleList));
  });
  els.shoppingList.querySelectorAll("[data-increment-list]").forEach((button) => {
    button.addEventListener("click", () => incrementShoppingListEntry(button.dataset.incrementList));
  });
  els.shoppingList.querySelectorAll("[data-remove-list]").forEach((button) => {
    button.addEventListener("click", () => removeShoppingListEntry(button.dataset.removeList));
  });
  bindImageLogging(els.shoppingList);
}

function renderCompareDrawer() {
  const itemId = state.ui.compareItemId;
  if (!itemId) {
    els.compareDrawer.classList.add("is-hidden");
    els.compareDrawer.setAttribute("aria-hidden", "true");
    return;
  }

  const selected = state.grocery.items.find((item) => item.id === itemId);
  if (!selected) {
    closeCompareDrawer();
    return;
  }

  const matches = findComparableItems(selected);
  els.compareTitle.textContent = selected.title;
  els.compareBody.innerHTML = matches.length
    ? matches
        .map(
          (item) => `
            <article class="compare-entry${item.id === selected.id ? " is-selected" : ""}">
              <div class="compare-entry-head">
                <strong>${escapeHtml(item.retailerName)}</strong>
                <span class="meta">${escapeHtml(item.sourceSurfaceLabel || "Unknown source")}</span>
              </div>
              <div class="compare-entry-copy">
                <div class="meta">${escapeHtml(item.title)}</div>
                <div class="price-line">
                  <span class="price">${escapeHtml(item.priceLabel || "No price")}</span>
                  ${item.salePrice != null ? `<span class="sale-badge">Sale ${escapeHtml(item.salePriceLabel)}</span>` : ""}
                  ${item.listPriceLabel ? `<span class="meta">List ${escapeHtml(item.listPriceLabel)}</span>` : ""}
                </div>
                <div class="meta">${escapeHtml(item.sizeText || "Unknown size")}${item.normalizedLabel ? ` • ${escapeHtml(item.normalizedLabel)}` : ""}</div>
                ${item.pricePerUnit?.price != null && item.pricePerUnit?.unit ? `<div class="meta">Unit price: ${escapeHtml(formatMoney(item.pricePerUnit.price))} / ${escapeHtml(item.pricePerUnit.unit)}</div>` : ""}
                ${item.dealText ? `<div class="meta">Deal: ${escapeHtml(item.dealText)}</div>` : ""}
                <div class="compare-actions">
                  <button type="button" data-add-list="${item.id}">Add to List</button>
                  ${item.productUrl ? `<a class="ghost-link" href="${escapeAttribute(item.productUrl)}" target="_blank" rel="noreferrer">Open Source</a>` : ""}
                </div>
              </div>
            </article>
          `
        )
        .join("")
    : '<div class="empty-state">No comparable matches found yet in the imported catalog.</div>';

  els.compareBody.querySelectorAll("[data-add-list]").forEach((button) => {
    button.addEventListener("click", () => addItemToShoppingList(button.dataset.addList));
  });

  els.compareDrawer.classList.remove("is-hidden");
  els.compareDrawer.setAttribute("aria-hidden", "false");
}

function openShoppingListDrawer() {
  els.shoppingListDrawer.classList.remove("is-hidden");
  els.shoppingListDrawer.setAttribute("aria-hidden", "false");
}

function closeShoppingListDrawer() {
  els.shoppingListDrawer.classList.add("is-hidden");
  els.shoppingListDrawer.setAttribute("aria-hidden", "true");
}

function renderBasketRecommendation() {
  const recommendation = state.basket?.latestRecommendation;
  if (!recommendation) {
    els.basketStore.textContent = "No recommendation yet.";
    els.basketTotal.textContent = "";
    els.basketSelected.innerHTML = '<div class="empty-state">Generate a basket recommendation to see selected products.</div>';
    els.basketUnresolved.innerHTML = '<div class="empty-state">Unresolved items will appear here.</div>';
    return;
  }

  els.basketStore.textContent = `Recommended Store: ${recommendation.retailerName || "Unknown"}`;
  els.basketTotal.textContent =
    recommendation.estimatedTotal != null
      ? `Estimated Total: ${formatMoney(recommendation.estimatedTotal)}`
      : "No total available";

  els.basketSelected.innerHTML = recommendation.selectedItems?.length
    ? recommendation.selectedItems
        .map(
          (item) => `
            <div class="basket-entry">
              <strong>${escapeHtml(item.targetLabel)}</strong>
              <div class="meta">${escapeHtml(item.title)} • ${escapeHtml(item.priceLabel || "")}</div>
              <div class="meta">${escapeHtml(item.sizeText || "")}${item.normalizedLabel ? ` • ${escapeHtml(item.normalizedLabel)}` : ""}</div>
            </div>
          `
        )
        .join("")
    : '<div class="empty-state">No items were resolved for this basket.</div>';

  els.basketUnresolved.innerHTML = recommendation.unresolvedTargets?.length
    ? recommendation.unresolvedTargets
        .map(
          (target) => `
            <div class="basket-entry unresolved">
              <strong>${escapeHtml(target.label)}</strong>
              <div class="meta">No strong match found in the current catalog.</div>
            </div>
          `
        )
        .join("")
    : '<div class="empty-state">All basket targets were resolved.</div>';
}

function renderBasketTargetList() {
  syncTargetsFromTextarea();
  if (!state.basket.currentTargets.length) {
    els.basketTargetList.innerHTML = '<div class="empty-state">Add items from the catalog or type one item per line above.</div>';
    return;
  }

  els.basketTargetList.innerHTML = state.basket.currentTargets
    .map(
      (target, index) => `
        <div class="basket-entry current">
          <div>
            <strong>${escapeHtml(target.label)}</strong>
            ${target.sourceTitle ? `<div class="meta">From catalog: ${escapeHtml(target.sourceTitle)}</div>` : '<div class="meta">Manual or derived target</div>'}
          </div>
          <button type="button" class="ghost" data-remove-target="${index}">Remove</button>
        </div>
      `
    )
    .join("");

  els.basketTargetList.querySelectorAll("[data-remove-target]").forEach((button) => {
    button.addEventListener("click", () => removeBasketTarget(Number(button.dataset.removeTarget)));
  });
}

async function onSubmit(event) {
  event.preventDefault();
  const payload = {
    id: els.fields.id.value || undefined,
    type: els.fields.type.value,
    title: els.fields.title.value,
    date: els.fields.date.value,
    startTime: els.fields.startTime.value,
    endTime: els.fields.endTime.value,
    notes: els.fields.notes.value,
    exportToGoogle: els.fields.exportToGoogle.checked,
    done: els.fields.done.checked
  };

  await fetch("/api/items", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload)
  });

  resetForm();
  await refresh();
}

function editItem(id) {
  const item = state.items.find((entry) => entry.id === id);
  if (!item) {
    return;
  }
  els.fields.id.value = item.id;
  els.fields.type.value = item.type;
  els.fields.title.value = item.title;
  els.fields.date.value = item.date;
  els.fields.startTime.value = item.startTime || "";
  els.fields.endTime.value = item.endTime || "";
  els.fields.notes.value = item.notes || "";
  els.fields.exportToGoogle.checked = Boolean(item.exportToGoogle);
  els.fields.done.checked = Boolean(item.done);
}

async function deleteItem(id) {
  await fetch(`/api/items/${encodeURIComponent(id)}`, { method: "DELETE" });
  await refresh();
}

async function syncGoogle() {
  const response = await fetch("/api/google-sync", { method: "POST" });
  const payload = await response.json();
  if (payload.error) {
    window.alert(payload.error);
  }
  await refresh();
}

async function loadAldiCollections() {
  const response = await fetch("/api/grocery/aldi-collections");
  const payload = await response.json();
  if (payload.error || !Array.isArray(payload.collections)) {
    return;
  }

  const currentValue = els.aldiCollectionSelect.value || "essentials";
  els.aldiCollectionSelect.innerHTML = payload.collections
    .map((entry) => `<option value="${escapeAttribute(entry.id)}">${escapeHtml(entry.label)}</option>`)
    .join("");

  if ([...els.aldiCollectionSelect.options].some((option) => option.value === currentValue)) {
    els.aldiCollectionSelect.value = currentValue;
  }
}

async function searchSelectedSourceCatalog() {
  const query = els.grocerySearch.value.trim();
  if (!query) {
    window.alert("Enter a grocery search term first.");
    return;
  }

  const source = els.grocerySourceSelect.value || "aldi";
  const response = await fetch(`/api/grocery/search?source=${encodeURIComponent(source)}&q=${encodeURIComponent(query)}`);
  const payload = await response.json();
  if (payload.error) {
    window.alert(payload.error);
    return;
  }

  const sourceLabel = els.grocerySourceSelect.options[els.grocerySourceSelect.selectedIndex]?.textContent || source;
  const pieces = [`Imported ${payload.imported || 0} ${sourceLabel} result${payload.imported === 1 ? "" : "s"} for "${query}".`];
  if (payload.total != null) {
    pieces.push(`Backend returned ${payload.total} total.`);
  }
  if (payload.mode) {
    pieces.push(`Mode: ${payload.mode}.`);
  }
  if (payload.warning) {
    pieces.push(payload.warning);
  }
  state.ui.groceryStatus = pieces.join(" ");

  await refresh();
}

async function onCatalogSearchKeydown(event) {
  if (event.key !== "Enter") {
    return;
  }

  event.preventDefault();
  const query = els.grocerySearch.value.trim();
  if (!query) {
    return;
  }

  const source = primarySearchSource();
  els.grocerySourceSelect.value = source;
  await searchSelectedSourceCatalog();
}

async function loadStopShopStatus() {
  const response = await fetch("/api/grocery/stop-shop/status");
  const payload = await response.json();
  if (payload.error) {
    els.stopShopStatus.textContent = "Stop & Shop status unavailable.";
    return;
  }

  const targets = Array.isArray(payload.crawlTargets) ? payload.crawlTargets : [];
  const currentValue = els.stopShopTargetSelect.value || "storefront";
  els.stopShopTargetSelect.innerHTML = targets
    .map((entry) => `<option value="${escapeAttribute(entry.id)}">${escapeHtml(entry.label)}</option>`)
    .join("");
  if ([...els.stopShopTargetSelect.options].some((option) => option.value === currentValue)) {
    els.stopShopTargetSelect.value = currentValue;
  }

  state.ui.stopShopStatusPayload = payload;
  const updatedAt = payload.updatedAt ? formatTimestamp(payload.updatedAt) : "never";
  const metrics = payload.metrics || {};
  const background = payload.background || {};
  const pieces = [
    `Cached ${payload.itemCount || 0} Stop & Shop items`,
    `categories ${metrics.categoriesCovered || 0}`,
    `sale-priced ${metrics.itemsWithSalePrice || 0}`,
    `last updated ${updatedAt}`
  ];
  if (background.enabled) {
    pieces.push(background.running ? "background crawl running" : "background crawl on");
  }
  els.stopShopStatus.textContent = `${pieces.join(" • ")}.`;
}

async function autoLoadCatalogIfNeeded() {
  if (state.ui.autoCatalogLoadStarted) {
    return;
  }

  state.ui.autoCatalogLoadStarted = true;
  const stopShopCount = state.grocery.items.filter((item) => item.retailerId === "retailer-stop_shop").length;
  const remoteCount = state.ui.stopShopStatusPayload?.itemCount || 0;
  const sessionKey = "personal-planner:auto-stop-shop-loaded";

  try {
    if (stopShopCount >= AUTO_STOP_SHOP_MIN_ITEMS || sessionStorage.getItem(sessionKey) === "done") {
      return;
    }
  } catch {
    // ignore sessionStorage failures
  }

  if (remoteCount > stopShopCount) {
    state.ui.groceryStatus = "Syncing newer Stop & Shop catalog from background cache...";
    renderGroceryCatalog();

    const syncResponse = await fetch("/api/grocery/sync-stop-shop-cache", { method: "POST" });
    const syncPayload = await syncResponse.json();
    if (!syncPayload.error) {
      try {
        sessionStorage.setItem(sessionKey, "done");
      } catch {
        // ignore
      }
      state.ui.groceryStatus = `Synced ${syncPayload.imported || 0} Stop & Shop items from the background cache.`;
      await refresh();
      await loadStopShopStatus();
      return;
    }
  }

  state.ui.groceryStatus = "Loading more Stop & Shop products automatically...";
  renderGroceryCatalog();

  const response = await fetch("/api/grocery/import-stop-shop-full-crawl", {
    method: "POST"
  });
  const payload = await response.json();

  if (payload.error) {
    state.ui.groceryStatus = `Automatic Stop & Shop refresh failed: ${payload.error}`;
    renderGroceryCatalog();
    return;
  }

  try {
    sessionStorage.setItem(sessionKey, "done");
  } catch {
    // ignore sessionStorage failures
  }

  state.ui.groceryStatus = `Loaded ${payload.imported || 0} Stop & Shop items automatically from a full department crawl.`;
  await refresh();
  await loadStopShopStatus();
}

async function loadApifyStatus() {
  const response = await fetch("/api/grocery/apify/status");
  const payload = await response.json();
  if (payload.error) {
    els.apifyStatus.textContent = "Apify fallback unavailable.";
    return;
  }

  if (!payload.enabled) {
    els.apifyStatus.textContent = "Apify fallback disabled. Add APIFY_TOKEN to enable it.";
    return;
  }

  els.apifyStatus.textContent = `Apify fallback enabled • actor ${payload.stopShop?.actorId || "unknown"} • mode ${payload.stopShop?.mode || "unknown"}.`;
}

async function importStopShopTarget() {
  const target = els.stopShopTargetSelect.value || "storefront";
  const response = await fetch("/api/grocery/import-stop-shop-crawl", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ targets: [target] })
  });
  const payload = await response.json();
  if (payload.error) {
    window.alert(payload.error);
    return;
  }

  const label = els.stopShopTargetSelect.options[els.stopShopTargetSelect.selectedIndex]?.textContent || target;
  state.ui.groceryStatus = `Imported ${payload.imported || 0} Stop & Shop items from ${label}. Total cached Stop & Shop items: ${payload.total || 0}. Mode: ${payload.mode || "apollo_storefront_crawl"}.`;
  els.grocerySourceSelect.value = "stop_shop";
  clearGroceryFilters(false);
  await refresh();
  await loadStopShopStatus();
}

async function importStopShopApifySearch() {
  const query = els.grocerySearch.value.trim();
  if (!query) {
    window.alert("Enter a search term first for the Apify fallback search.");
    return;
  }

  const response = await fetch("/api/grocery/import-stop-shop-apify-search", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query })
  });
  const payload = await response.json();
  if (payload.error) {
    window.alert(payload.error);
    return;
  }

  const pieces = [`Imported ${payload.imported || 0} Apify fallback result${payload.imported === 1 ? "" : "s"} for "${query}".`];
  if (payload.total != null) {
    pieces.push(`Backend returned ${payload.total} total.`);
  }
  if (payload.mode) {
    pieces.push(`Mode: ${payload.mode}.`);
  }
  if (payload.warning) {
    pieces.push(payload.warning);
  }
  state.ui.groceryStatus = pieces.join(" ");
  els.grocerySourceSelect.value = "stop_shop";
  await refresh();
  await loadApifyStatus();
}

async function importAldiCollection() {
  const collection = els.aldiCollectionSelect.value;
  if (!collection) {
    window.alert("Choose an ALDI collection first.");
    return;
  }

  const response = await fetch("/api/grocery/import-aldi-crawl", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ collections: [collection] })
  });
  const payload = await response.json();
  if (payload.error) {
    window.alert(payload.error);
    return;
  }

  const label = els.aldiCollectionSelect.options[els.aldiCollectionSelect.selectedIndex]?.textContent || collection;
  state.ui.groceryStatus = `Imported ${payload.imported || 0} ALDI items from the ${label} crawl. Total cached ALDI items: ${payload.total || 0}. Mode: ${payload.mode || "curated_product_crawl"}.`;
  clearGroceryFilters(false);
  await refresh();
}

async function generateBasketRecommendation(event) {
  event.preventDefault();
  syncTargetsFromTextarea();
  const targets = state.basket.currentTargets.map((target) => ({
    label: target.label
  }));

  const response = await fetch("/api/grocery/recommend", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: els.basketName.value || "Weekly Basket",
      notes: els.basketNotes.value || "",
      targets
    })
  });

  const payload = await response.json();
  if (payload.error) {
    window.alert(payload.error);
    return;
  }

  state.basket.latestRecommendation = payload.recommendation;
  renderBasketRecommendation();
}

function resetForm() {
  els.form.reset();
  els.fields.id.value = "";
}

function formatDay(dateString) {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric"
  });
}

function formatMeta(item) {
  const time = item.startTime ? `${item.startTime}${item.endTime ? `-${item.endTime}` : ""}` : "All day";
  return `${labelForType(item.type)} • ${time}`;
}

function labelForType(type) {
  return type.charAt(0).toUpperCase() + type.slice(1);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function escapeAttribute(value) {
  return escapeHtml(value).replaceAll("'", "&#39;");
}

function formatTimestamp(value) {
  if (!value) {
    return "Unknown";
  }
  return new Date(value).toLocaleString();
}

function statusClass(value) {
  if (value === "parsed") {
    return "parsed";
  }
  if (value === "warning") {
    return "warning";
  }
  return "unparsed";
}

function renderRetailerOptions() {
  const currentValue = els.groceryRetailer.value || "all";
  const options = [
    '<option value="all">All Retailers</option>',
    ...state.grocery.retailers.map(
      (retailer) => `<option value="${escapeHtml(retailer.id)}">${escapeHtml(retailer.name)}</option>`
    )
  ];
  els.groceryRetailer.innerHTML = options.join("");
  if ([...els.groceryRetailer.options].some((option) => option.value === currentValue)) {
    els.groceryRetailer.value = currentValue;
  }
}

function renderCategoryManager() {
  const categories = [...new Set(state.grocery.items.flatMap((item) => item.categories?.length ? item.categories : item.category ? [item.category] : []).filter(Boolean))].sort();
  els.groceryCategoryPool.innerHTML = categories.map((label) => `<option value="${escapeHtml(label)}">${escapeHtml(label)}</option>`).join("");
  renderFilterChips(els.groceryCategoryIncludeChips, state.ui.categoryFilters.include, "category", "include");
  renderFilterChips(els.groceryCategoryExcludeChips, state.ui.categoryFilters.exclude, "category", "exclude");
}

function renderCategoryGroupManager() {
  const groups = [...new Set(state.grocery.items.flatMap((item) => item.categoryGroups || []).filter(Boolean))].sort();
  els.groceryCategoryGroupPool.innerHTML = groups.map((label) => `<option value="${escapeHtml(label)}">${escapeHtml(label)}</option>`).join("");
  renderFilterChips(els.groceryCategoryGroupIncludeChips, state.ui.categoryGroupFilters.include, "category-group", "include");
  renderFilterChips(els.groceryCategoryGroupExcludeChips, state.ui.categoryGroupFilters.exclude, "category-group", "exclude");
}

function renderSourceSurfaceManager() {
  const surfaces = [...new Set(state.grocery.items.map((item) => item.sourceSurfaceLabel).filter(Boolean))].sort();
  els.grocerySourceSurfacePool.innerHTML = surfaces.map((label) => `<option value="${escapeHtml(label)}">${escapeHtml(label)}</option>`).join("");
  renderFilterChips(els.grocerySourceIncludeChips, state.ui.sourceSurfaceFilters.include, "source", "include");
  renderFilterChips(els.grocerySourceExcludeChips, state.ui.sourceSurfaceFilters.exclude, "source", "exclude");
}

function clearMultiSelect(select) {
  for (const option of select.options) {
    option.selected = false;
  }
}

function clearGroceryFilters(renderAfter = true) {
  els.grocerySearch.value = "";
  els.groceryRetailer.value = "all";
  els.groceryFilter.value = "all";
  els.groceryExclusionFilter.value = "none";
  state.ui.categoryGroupFilters.include = [];
  state.ui.categoryGroupFilters.exclude = [];
  state.ui.categoryFilters.include = [];
  state.ui.categoryFilters.exclude = [];
  state.ui.sourceSurfaceFilters.include = [];
  state.ui.sourceSurfaceFilters.exclude = [];
  state.ui.groceryPage = 1;
  if (renderAfter) {
    renderGroceryCatalog();
  }
}

function renderPageSizeOptions(totalItems) {
  const currentValue = els.groceryPageSize.value || "auto";
  const autoSize = recommendedPageSize(totalItems);
  const sizes = [12, 24, 48, 96, 120, 240, 480, 720, 960].filter((size) => size < totalItems);
  els.groceryPageSize.innerHTML = [
    `<option value="auto">Auto (${autoSize === "all" ? "Show All" : `${autoSize}/page`})</option>`,
    ...sizes.map((size) => `<option value="${size}">${size} Per Page</option>`),
    '<option value="all">Show All</option>'
  ].join("");
  if ([...els.groceryPageSize.options].some((option) => option.value === currentValue)) {
    els.groceryPageSize.value = currentValue;
  } else {
    els.groceryPageSize.value = "auto";
  }
}

function recommendedPageSize(totalItems) {
  if (totalItems <= 200) {
    return "all";
  }
  if (totalItems <= 1000) {
    return 96;
  }
  if (totalItems <= 3000) {
    return 240;
  }
  if (totalItems <= 8000) {
    return 480;
  }
  return 720;
}

function resolvePageSize(pageSizeValue, totalItems) {
  if (pageSizeValue === "all") {
    return null;
  }
  if (pageSizeValue === "auto") {
    const recommended = recommendedPageSize(totalItems);
    return recommended === "all" ? null : recommended;
  }
  return Math.max(1, Number(pageSizeValue) || 12);
}

function primarySearchSource() {
  const retailer = els.groceryRetailer.value;
  if (retailer === "retailer-aldi") {
    return "aldi";
  }
  return "stop_shop";
}

function sortCatalogItems(items, sortValue) {
  const sorted = [...items];
  sorted.sort((left, right) => {
    if (sortValue === "price-low") {
      return compareNullableNumbers(left.effectivePrice, right.effectivePrice) || left.title.localeCompare(right.title);
    }
    if (sortValue === "price-high") {
      return compareNullableNumbers(right.effectivePrice, left.effectivePrice) || left.title.localeCompare(right.title);
    }
    if (sortValue === "recent") {
      return String(right.lastFetchedAt || "").localeCompare(String(left.lastFetchedAt || "")) || left.title.localeCompare(right.title);
    }
    if (sortValue === "title") {
      return left.title.localeCompare(right.title);
    }
    return `${left.retailerName} ${left.title}`.localeCompare(`${right.retailerName} ${right.title}`);
  });
  return sorted;
}

function compareNullableNumbers(left, right) {
  const a = Number.isFinite(left) ? left : Number.POSITIVE_INFINITY;
  const b = Number.isFinite(right) ? right : Number.POSITIVE_INFINITY;
  return a - b;
}

function selectedValues(select) {
  return [...select.selectedOptions].map((option) => option.value).filter(Boolean);
}

function restoreSelectedValues(select, values) {
  const wanted = new Set(values || []);
  for (const option of select.options) {
    option.selected = wanted.has(option.value);
  }
}

function describeActiveFilters(filters) {
  const pieces = [];
  if (filters.searchTerm) pieces.push(`search: ${filters.searchTerm}`);
  if (filters.retailerFilter !== "all") pieces.push(`retailer`);
  if (filters.categoryGroupFilter.length) pieces.push(`include ${filters.categoryGroupFilter.length} groups`);
  if (filters.excludeCategoryGroupFilter.length) pieces.push(`exclude ${filters.excludeCategoryGroupFilter.length} groups`);
  if (filters.categoryFilter.length) pieces.push(`include ${filters.categoryFilter.length} categories`);
  if (filters.excludeCategoryFilter.length) pieces.push(`exclude ${filters.excludeCategoryFilter.length} categories`);
  if (filters.sourceSurfaceFilter.length) pieces.push(`include ${filters.sourceSurfaceFilter.length} sources`);
  if (filters.excludeSourceSurfaceFilter.length) pieces.push(`exclude ${filters.excludeSourceSurfaceFilter.length} sources`);
  if (filters.filterValue !== "all") pieces.push(filters.filterValue.replace("-", " "));
  if (filters.exclusionFilterValue !== "none") pieces.push(filters.exclusionFilterValue.replace("exclude-", "no "));
  return pieces.length ? pieces.join(" • ") : "No filters applied.";
}

function applyFilterPoolSelection(kind, mode) {
  const select =
    kind === "category-group"
      ? els.groceryCategoryGroupPool
      : kind === "category"
        ? els.groceryCategoryPool
        : els.grocerySourceSurfacePool;
  const selected = selectedValues(select);
  if (!selected.length) {
    return;
  }

  const targetState =
    kind === "category-group"
      ? state.ui.categoryGroupFilters
      : kind === "category"
        ? state.ui.categoryFilters
        : state.ui.sourceSurfaceFilters;
  const otherMode = mode === "include" ? "exclude" : "include";
  targetState[mode] = [...new Set([...targetState[mode], ...selected])];
  targetState[otherMode] = targetState[otherMode].filter((value) => !selected.includes(value));
  clearMultiSelect(select);
  resetCatalogPage();
}

function clearFilterGroup(kind) {
  if (kind === "category-group") {
    state.ui.categoryGroupFilters.include = [];
    state.ui.categoryGroupFilters.exclude = [];
    clearMultiSelect(els.groceryCategoryGroupPool);
  } else if (kind === "category") {
    state.ui.categoryFilters.include = [];
    state.ui.categoryFilters.exclude = [];
    clearMultiSelect(els.groceryCategoryPool);
  } else {
    state.ui.sourceSurfaceFilters.include = [];
    state.ui.sourceSurfaceFilters.exclude = [];
    clearMultiSelect(els.grocerySourceSurfacePool);
  }
  resetCatalogPage();
}

function removeFilterChip(kind, mode, value) {
  const targetState =
    kind === "category-group"
      ? state.ui.categoryGroupFilters
      : kind === "category"
        ? state.ui.categoryFilters
        : state.ui.sourceSurfaceFilters;
  targetState[mode] = targetState[mode].filter((entry) => entry !== value);
  resetCatalogPage();
}

function renderFilterChips(container, values, kind, mode) {
  if (!values.length) {
    container.innerHTML = '<span class="meta">None</span>';
    return;
  }

  container.innerHTML = values
    .map(
      (value) => `
        <button type="button" class="filter-chip ${mode}" data-remove-filter="${escapeAttribute(kind)}" data-filter-mode="${escapeAttribute(mode)}" data-filter-value="${escapeAttribute(value)}">
          ${escapeHtml(value)}
          <span aria-hidden="true">×</span>
        </button>
      `
    )
    .join("");

  container.querySelectorAll("[data-remove-filter]").forEach((button) => {
    button.addEventListener("click", () =>
      removeFilterChip(button.dataset.removeFilter, button.dataset.filterMode, button.dataset.filterValue)
    );
  });
}

function openCompareDrawer(itemId) {
  state.ui.compareItemId = itemId;
  renderCompareDrawer();
}

function closeCompareDrawer() {
  state.ui.compareItemId = null;
  renderCompareDrawer();
}

function normalizeCompareKey(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function findComparableItems(selected) {
  const exactTitle = normalizeCompareKey(selected.title);
  const brand = normalizeCompareKey(selected.brand);
  return state.grocery.items
    .filter((item) => {
      const itemTitle = normalizeCompareKey(item.title);
      const itemBrand = normalizeCompareKey(item.brand);
      const sharedCategory = (selected.categories || []).some((category) => (item.categories || []).includes(category));
      if (item.id === selected.id) return true;
      if (exactTitle && itemTitle === exactTitle) return true;
      if (brand && itemBrand === brand && sharedCategory) return true;
      return false;
    })
    .sort((left, right) => compareNullableNumbers(left.effectivePrice, right.effectivePrice) || left.retailerName.localeCompare(right.retailerName));
}

function resetCatalogPage() {
  state.ui.groceryPage = 1;
  renderGroceryCatalog();
}

function changeCatalogPage(delta) {
  const nextPage = Math.max(1, state.ui.groceryPage + delta);
  if (nextPage === state.ui.groceryPage) {
    return;
  }
  state.ui.groceryPage = nextPage;
  renderGroceryCatalog();
}

function renderPanelState() {
  document.querySelectorAll("[data-panel]").forEach((panel) => {
    const panelId = panel.dataset.panel;
    const collapsed = Boolean(state.ui.collapsedPanels[panelId]);
    panel.classList.toggle("is-collapsed", collapsed);
    const toggle = panel.querySelector("[data-toggle-panel]");
    if (toggle) {
      toggle.textContent = collapsed ? "Show" : "Hide";
      toggle.setAttribute("aria-expanded", String(!collapsed));
    }
  });
}

function togglePanel(panelId) {
  state.ui.collapsedPanels[panelId] = !state.ui.collapsedPanels[panelId];
  renderPanelState();
}

function bindImageLogging(container) {
  container.querySelectorAll("img").forEach((img) => {
    img.addEventListener(
      "error",
      () => {
        console.warn("Image load failed", {
          title: img.dataset.imageTitle || img.alt || "Unknown item",
          sourceSurface: img.dataset.imageSurface || "Unknown source",
          src: img.currentSrc || img.src
        });
        img.removeAttribute("src");
        img.classList.add("image-broken");
      },
      { once: true }
    );
  });
}

function addItemToBasket(itemId) {
  const item = state.grocery.items.find((entry) => entry.id === itemId);
  if (!item) {
    return;
  }

  const label = item.title.trim();
  const existing = state.basket.currentTargets.find((target) => target.label.toLowerCase() === label.toLowerCase());
  if (existing) {
    return;
  }

  state.basket.currentTargets.push({
    label,
    sourceTitle: item.title,
    retailerName: item.retailerName
  });
  syncTextareaFromTargets();
  renderBasketTargetList();
}

async function addItemToShoppingList(itemId) {
  const existing = state.shoppingList.find((entry) => entry.storeItemId === itemId);
  const payload = existing
    ? { ...existing, quantity: Number(existing.quantity || 1) + 1 }
    : { storeItemId: itemId, quantity: 1, checked: false };

  await fetch("/api/grocery/list-items", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload)
  });

  await refresh();
}

async function toggleShoppingListEntry(entryId) {
  const entry = state.shoppingList.find((item) => item.id === entryId);
  if (!entry) {
    return;
  }

  await fetch("/api/grocery/list-items", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      ...entry,
      checked: !entry.checked
    })
  });

  await refresh();
}

async function incrementShoppingListEntry(entryId) {
  const entry = state.shoppingList.find((item) => item.id === entryId);
  if (!entry) {
    return;
  }

  await fetch("/api/grocery/list-items", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      ...entry,
      quantity: Number(entry.quantity || 1) + 1
    })
  });

  await refresh();
}

async function removeShoppingListEntry(entryId) {
  await fetch(`/api/grocery/list-items/${encodeURIComponent(entryId)}`, {
    method: "DELETE"
  });
  await refresh();
}

function removeBasketTarget(index) {
  state.basket.currentTargets.splice(index, 1);
  syncTextareaFromTargets();
  renderBasketTargetList();
}

function syncTargetsFromTextarea() {
  const manualTargets = els.basketTargets.value
    .split(/\r?\n/)
    .map((value) => value.trim())
    .filter(Boolean);

  const existingByLabel = new Map(
    state.basket.currentTargets.map((target) => [target.label.toLowerCase(), target])
  );

  state.basket.currentTargets = manualTargets.map((label) => existingByLabel.get(label.toLowerCase()) || { label });
}

function syncTextareaFromTargets() {
  els.basketTargets.value = state.basket.currentTargets.map((target) => target.label).join("\n");
}

function formatMoney(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(value);
}
