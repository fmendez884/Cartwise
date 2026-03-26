import test from "node:test";
import assert from "node:assert/strict";
import { buildApifyStatus, searchStopShopViaApify } from "../src/apify.js";

test("buildApifyStatus reports disabled when token is missing", () => {
  const status = buildApifyStatus({
    token: "",
    stopShopMode: "instacart_search",
    stopShopActorId: "rigelbytes/instacart-scraper",
    postalCode: "",
    streetAddress: "",
    maxProducts: 20
  });

  assert.equal(status.enabled, false);
  assert.equal(status.stopShop.configured, false);
  assert.equal(status.stopShop.mode, "instacart_search");
});

test("searchStopShopViaApify rejects when token is missing", async () => {
  await assert.rejects(
    () =>
      searchStopShopViaApify("milk", {
        token: "",
        stopShopMode: "instacart_search",
        stopShopActorId: "rigelbytes/instacart-scraper",
        postalCode: "08837",
        streetAddress: "2300 Griffin Road",
        maxProducts: 20
      }),
    /APIFY_TOKEN is not configured/
  );
});
