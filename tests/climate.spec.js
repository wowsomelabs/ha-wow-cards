import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openCard } from "./helpers.js";

/* Climate WOW Card: what the appliance says about itself, next to its climate entity. */
const ac = (page, left, { id = "sensor.ac_filter_remaining_life", config = {}, unit = "%" } = {}) => page.evaluate(({ left, id, config, unit }) => {
  const b = window.__hass, dev = (x) => ({ entity_id: x, device_id: "ac" });
  window.__card.setConfig({ entity: "climate.c", ...config });
  window.__card.hass = { ...b, states: { ...b.states, [id]: { entity_id: id, state: String(left), attributes: { unit_of_measurement: unit } } }, entities: { ...b.entities, "climate.c": dev("climate.c"), [id]: dev(id) } };
}, { left, id, config, unit });
const card = (page) => page.locator("climate-wow-card");

test("a filter with little life left is told on the card, and goes once it is reset", async ({ page }) => {
  await openCard(page, { card: "climate-wow-card", lang: "en" });
  await ac(page, 0);
  await expect(card(page).locator(".flt")).toBeVisible();
  await expect(card(page).getByRole("img", { name: "Time to clean the filter · Filter 0 %" })).toBeVisible();
  await ac(page, 100);
  await expect(card(page).locator(".flt")).toBeHidden();
});

test("no warning when it is not wanted, not known, or says how much was used", async ({ page }) => {
  await openCard(page, { card: "climate-wow-card", lang: "en" });
  for (const [left, o] of [[0, { config: { show_filter: false } }], ["unavailable", {}], [0, { id: "sensor.ac_filter_used" }], [5, { unit: "h" }]]) {
    await ac(page, left, o);
    await expect(card(page).locator(".flt")).toBeHidden();
  }
});

for (const theme of ["dark", "light"]) test(`the fullscreen view says what to do with the filter · ${theme}`, async ({ page }) => {
  await openCard(page, { card: "climate-wow-card", lang: "en" });
  await ac(page, 4, { config: { theme } });
  await card(page).click({ position: { x: 40, y: 20 } });
  const view = page.locator("climate-wow-dialog");
  await expect(view.getByRole("status")).toContainText("Time to clean the filter4 % of its life left.");
  await expect(view.locator(".pill.warn")).toHaveText("Filter 4 %");
  await page.waitForTimeout(500);
  if (process.env.LOOK) await page.screenshot({ path: `${process.env.LOOK}/filter-${theme}.png` });
  const { violations } = await new AxeBuilder({ page }).include("climate-wow-dialog").analyze();
  expect(violations.filter((v) => ["serious", "critical"].includes(v.impact)).map((v) => v.id)).toEqual([]);
});
