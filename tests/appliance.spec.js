import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { openCard, checkSheet } from "./helpers.js";

/* Appliance WOW Card: cycles learnt from a smart plug's power, how long is left, done, and the laundry waiting. */
// A real washer-dryer cycle (85 minutes, 0.65 kWh), as [seconds from the start, watts]: it heats at
// 8-13 min, spins at ~300 W at 47-52, dries at ~1.2 kW at 55-73 and turns slowly until the end.
const CYCLE = JSON.parse(readFileSync(new URL("./fixtures/washer-cycle.json", import.meta.url), "utf8"));
// The same machine without the drying: a plain washing machine.
const WASH_ONLY = CYCLE.map(([o, v]) => [o, o >= 54 * 60 && o < 75 * 60 ? 40 : v]);
const NOW = new Date(2026, 11, 16, 12, 0, 0).getTime(); // a Wednesday at noon, a peak hour in Spain
const MIN = 60e3, DAY = 864e5;

/*
 * A home with a washing machine plug. past: start times of finished cycles; run: minutes into a
 * cycle running now; after: watts once the last cycle ended (8 = on standby with the laundry inside).
 */
const house = (page, { past = [], run = null, after = 0, plug = "on", price, status, cycle = CYCLE } = {}) => page.evaluate(({ past, run, after, plug, price, status, CYCLE, NOW }) => {
  const base = window.__hass, iso = (t) => new Date(t).toISOString();
  const pts = [{ lu: (NOW - 30 * 864e5) / 1000, s: "0" }];
  for (const s of past) { for (const [o, v] of CYCLE) pts.push({ lu: (s + o * 1000) / 1000, s: String(v) }); pts.push({ lu: (s + 5200e3) / 1000, s: String(after) }); }
  if (run != null) for (const [o, v] of CYCLE) if (o <= run * 60) pts.push({ lu: (NOW - run * 60e3 + o * 1000) / 1000, s: String(v) });
  pts.sort((a, b) => a.lu - b.lu);
  const last = pts.at(-1);
  const states = {}, entities = {};
  const add = (id, state, attributes, t = NOW) => { states[id] = { entity_id: id, state: String(state), attributes, last_changed: iso(t), last_updated: iso(t) }; entities[id] = { entity_id: id, device_id: "plug" }; };
  add("sensor.washer_plug_power", last.s, { device_class: "power", unit_of_measurement: "W", friendly_name: "Washer plug power" }, last.lu * 1000);
  add("switch.washer_plug", plug, { friendly_name: "Washer plug" });
  if (status) {
    add("sensor.washer_status", status, { friendly_name: "Washer status" });
    add("sensor.washer_end", iso(NOW + 25 * 60e3), { device_class: "timestamp" });
    entities["sensor.washer_status"].device_id = entities["sensor.washer_end"].device_id = "lg";
  }
  window.__services = [];
  window.__card.hass = { ...base, states, entities, devices: { plug: { id: "plug", name: "Washer plug" } },
    callService: async (d, s, data) => window.__services.push([d, s, data]),
    callWS: async (m) => (m.type === "history/history_during_period" ? { "sensor.washer_plug_power": pts } : base.callWS(m)),
  };
  window.__card.setConfig({ entity: "sensor.washer_plug_power", ...(price ? { price } : {}) });
}, { past, run, after, plug, price, status, CYCLE: cycle, NOW });
const card = (page) => page.locator("appliance-wow-card");
const two = [NOW - 2 * DAY, NOW - DAY]; // two cycles learnt, yesterday and the day before

test.describe("appliance card", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(NOW);
    await openCard(page, { card: "appliance-wow-card", lang: "en" });
  });

  test("40 minutes into a wash: what it is doing, how long is left and when it finishes", async ({ page }) => {
    await house(page, { past: two, run: 40, price: 0.2 });
    await expect(card(page).locator(".tt")).toHaveText("Washing machine");
    await expect(card(page).locator(".chip")).toHaveText("Washing");
    await expect(card(page).locator(".big")).toHaveText("45 min");
    await expect(card(page).locator(".sm")).toHaveText("Done at about 12:45");
    await expect(card(page).locator(".bar")).toBeVisible();
    await expect(card(page).locator(".ft")).toContainText("so far");
    await expect(card(page).locator(".ft")).toContainText("€");
    await expect(card(page).locator("ha-card")).toHaveClass(/s-run/);
  });

  test("the heating at the start shows as heating the water", async ({ page }) => {
    await house(page, { past: two, run: 10 });
    await expect(card(page).locator(".chip")).toHaveText("Heating the water");
    await expect(card(page).locator("ha-card")).toHaveClass(/ph-heat/);
  });

  test("the spin after the wash", async ({ page }) => {
    await house(page, { past: two, run: 50 });
    await expect(card(page).locator(".chip")).toHaveText("Spinning");
    await expect(card(page).locator("ha-card")).toHaveClass(/ph-spin/);
  });

  test("a washer-dryer drying: the last heavy block tells how long is left, whatever the clock says", async ({ page }) => {
    await house(page, { past: two, run: 60 });
    await expect(card(page).locator(".chip")).toHaveText("Drying");
    await expect(card(page).locator("ha-card")).toHaveClass(/ph-dry/);
    await expect(card(page).locator(".big")).toHaveText(/^2\d min$/);
  });

  test("after the drying, the slow turns that keep the laundry from creasing", async ({ page }) => {
    await house(page, { past: two, run: 79 });
    await expect(card(page).locator(".chip")).toHaveText("Cooling down");
  });

  test("a plain washing machine spins at the end", async ({ page }) => {
    await house(page, { past: two, run: 50, cycle: WASH_ONLY });
    await expect(card(page).locator(".chip")).toHaveText("Spinning");
  });

  test("without past cycles it says how long it has been on, and that it is learning", async ({ page }) => {
    await house(page, { run: 30 });
    await expect(card(page).locator(".big")).toHaveText("28 min");
    await expect(card(page).locator(".sm")).toHaveText("It learns how long it takes after its first full cycle");
    await expect(card(page).locator(".bar")).toBeHidden();
  });

  test("done: the tick, when it finished and how long it took", async ({ page }) => {
    await house(page, { past: [NOW - 95 * MIN], after: 8 });
    await expect(card(page).locator(".big")).toHaveText("Done!");
    await expect(card(page).locator(".sm")).toHaveText(/^Finished at 1[01]:\d\d · took 1 h 2\d min$/);
    await expect(card(page).locator("ha-card")).toHaveClass(/s-done/);
  });

  test("on standby long after the end, the laundry is still inside: a nudge", async ({ page }) => {
    await house(page, { past: [NOW - 150 * MIN], after: 8, cycle: WASH_ONLY });
    await expect(card(page).locator(".note")).toBeVisible();
    await expect(card(page).locator(".note b")).toHaveText(/^The laundry has been waiting for 1 h \d\d min$/);
    await expect(card(page).locator(".note")).toContainText("smell damp");
    await expect(card(page).locator("ha-card")).toHaveClass(/s-wait/);
  });

  test("a washer-dryer that dried: the nudge is about creases, not damp", async ({ page }) => {
    await house(page, { past: [NOW - 150 * MIN], after: 8 });
    await expect(card(page).locator(".note b")).toHaveText(/^The dry laundry has been waiting for 1 h \d\d min$/);
    await expect(card(page).locator(".note")).toContainText("crease less");
  });

  test("switched off after the end: no nudge, the last time and this month", async ({ page }) => {
    await house(page, { past: [NOW - 150 * MIN], after: 0, price: 0.2 });
    await expect(card(page).locator(".big")).toHaveText("Off");
    await expect(card(page).locator(".sm")).toHaveText(/^Last time: today 1[01]:\d\d · 1 h 2\d min$/);
    await expect(card(page).locator(".ft")).toContainText("This month: 1 time");
    await expect(card(page).locator(".note")).toBeHidden();
  });

  test("the plug switched off: it says so, and turns it on in one tap", async ({ page }) => {
    await house(page, { past: two, plug: "off" });
    await expect(card(page).locator(".big")).toHaveText("The plug is off");
    await card(page).locator(".btn").click();
    expect(await page.evaluate(() => window.__services)).toEqual([["switch", "turn_on", { entity_id: "switch.washer_plug" }]]);
  });

  test("with a time-of-use tariff it says when its usual wash is cheaper", async ({ page }) => {
    await page.evaluate(() => window.__sysSet("wow_cards", { price: { tariff: "2.0td", price_peak: 0.3, price_flat: 0.2, price_valley: 0.1, currency: "EUR" } }));
    await house(page, { past: two });
    await expect(card(page).locator(".note b")).toHaveText(/^Cheaper from 00:00: €0\.\d\d instead of €0\.\d\d$/);
  });

  test("an appliance with its own integration: its state and its end time", async ({ page }) => {
    await house(page, { status: "run" });
    await page.evaluate(() => window.__card.setConfig({ entity: "sensor.washer_status" }));
    await expect(card(page).locator(".big")).toHaveText("25 min");
    await expect(card(page).locator(".sm")).toHaveText("Done at about 12:25");
  });

  test("formats: a row keeps what it is doing, when it ends and how long is left", async ({ page }) => {
    await house(page, { past: two, run: 40 });
    await page.evaluate(() => window.__card.setConfig({ entity: "sensor.washer_plug_power", layout: "row" }));
    await expect(card(page).locator("ha-card")).toHaveClass(/f-row/);
    await expect(card(page).locator(".adv")).toHaveText("Washing · 12:45");
    await expect(card(page).locator(".big")).toHaveText("45 min");
    for (const x of [".chip", ".bar", ".ft", ".sm"]) await expect(card(page).locator(x)).toBeHidden();
    expect(await page.evaluate(() => window.__card.getGridOptions())).toEqual({ columns: 6, rows: 1, min_columns: 3, min_rows: 1 });
  });

  test("formats: the laundry waiting fits a compact card; wide puts the nudge beside it", async ({ page }) => {
    await house(page, { past: [NOW - 150 * MIN], after: 8 });
    await page.evaluate(() => window.__card.setConfig({ entity: "sensor.washer_plug_power", grid_options: { columns: 6, rows: 2 } }));
    await expect(card(page).locator("ha-card")).toHaveClass(/f-compact/);
    await expect(card(page).locator(".adv")).toHaveText(/^Laundry waiting 1 h \d\d min$/);
    await expect(card(page).locator(".note")).toBeHidden();
    await page.evaluate(() => window.__card.setConfig({ entity: "sensor.washer_plug_power", grid_options: { columns: 12, rows: 2 } }));
    await expect(card(page).locator("ha-card")).toHaveClass(/f-wide/);
    await expect(card(page).locator(".note")).toBeVisible();
  });

  test("no entity: it says what to pick, and the card passes axe", async ({ page }) => {
    await page.evaluate(() => window.__card.setConfig({}));
    await expect(card(page).locator(".tt")).toHaveText("Choose the appliance");
    await house(page, { past: two, run: 40 });
    const r = await new AxeBuilder({ page }).include("appliance-wow-card").analyze();
    expect(r.violations).toEqual([]);
  });
});

test.describe("appliance fullscreen view", () => {
  const month = () => { const past = []; for (let d = 29; d >= 1; d--) if (d % 3 !== 1) past.push(NOW - d * DAY - (d % 2 ? 2 : 0) * 3600e3); return past; };
  test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(NOW); });

  for (const theme of ["dark", "light"]) test(`a tap opens the month: runs, energy, the last cycle and every cycle (${theme})`, async ({ page }) => {
    await openCard(page, { card: "appliance-wow-card", lang: "en", theme });
    await house(page, { past: month(), price: 0.15 });
    const text = await checkSheet(page, "appliance-wow-card", { name: "appliance", theme, charts: 3 });
    expect(text).toContain("it ran 19 times");
    expect(text).toContain("1 h 23 min");
  });

  test("with animations it grows from the card and ends fully open; the close button takes the focus", async ({ page }) => {
    await openCard(page, { card: "appliance-wow-card", lang: "en" });
    await house(page, { past: month() });
    await card(page).click();
    const sheet = page.locator("wow-sheet");
    await expect.poll(() => sheet.evaluate((el) => getComputedStyle(el.shadowRoot.querySelector(".ov")).clipPath), { timeout: 3000 }).toBe("none");
    expect(await sheet.evaluate((el) => el.shadowRoot.activeElement?.classList.contains("x"))).toBe(true);
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
  });

  test("tap_action: more-info opens Home Assistant's dialog, none does nothing", async ({ page }) => {
    await openCard(page, { card: "appliance-wow-card", lang: "en" });
    await house(page, { past: month() });
    await page.evaluate(() => { window.__mi = []; window.addEventListener("hass-more-info", (e) => window.__mi.push(e.detail.entityId)); window.__card.setConfig({ entity: "sensor.washer_plug_power", tap_action: "more-info" }); });
    await card(page).click();
    expect(await page.evaluate(() => window.__mi)).toEqual(["sensor.washer_plug_power"]);
    await page.evaluate(() => window.__card.setConfig({ entity: "sensor.washer_plug_power", tap_action: "none" }));
    await card(page).click();
    await page.waitForTimeout(300);
    await expect(page.locator("wow-sheet")).toHaveCount(0);
  });
});
