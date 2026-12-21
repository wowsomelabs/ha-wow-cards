import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openCard, checkSheet } from "./helpers.js";

/* Tank WOW Card: the level as a liquid, how long it lasts, refills and rain, and when to order. */
const NOW = new Date(2026, 11, 16, 12, 0, 0).getTime();
const HR = 36e5;

/*
 * A tank sensor. v: the reading now; u: its unit; curve(hoursAgo) → the reading then, for 30 days
 * of hourly statistics (none: no history); live: [[minutes ago, value], …] readings of the last hour.
 */
const tank = (page, { id = "sensor.tank", name = "Tank", v, u = "%", dc, curve, live = [], config = {} } = {}) => page.evaluate(({ id, name, v, u, dc, curve, live, config, NOW, HR }) => {
  const base = window.__hass, iso = (t) => new Date(t).toISOString();
  const fn = curve ? new Function("h", `return (${curve})(h)`) : null;
  const rows = [];
  if (fn) for (let h = 30 * 24; h >= 1; h--) { const x = fn(h); if (x != null) rows.push({ start: Math.floor((NOW - h * HR) / HR) * HR, mean: x }); }
  const st = (val, t) => ({ entity_id: id, state: String(val), attributes: { friendly_name: name, unit_of_measurement: u, ...(dc ? { device_class: dc } : {}) }, last_changed: iso(t), last_updated: iso(t) });
  const card = window.__card;
  const hass = { ...base, states: { [id]: st(live.length ? live[0][1] : v, NOW - (live[0]?.[0] ?? 0) * 60e3) }, entities: { [id]: { entity_id: id } },
    callWS: async (m) => (m.type === "recorder/statistics_during_period" ? { [id]: rows } : m.type === "history/history_during_period" ? { [id]: [] } : base.callWS(m)) };
  card.hass = hass;
  card.setConfig({ entity: id, ...config });
  for (const [ago, val] of live.slice(1)) card.hass = { ...hass, states: { [id]: st(val, NOW - ago * 60e3) } };
  if (live.length) card.hass = { ...hass, states: { [id]: st(v, NOW) } };
}, { id, name, v, u, dc, curve: curve && curve.toString(), live, config, NOW, HR });

const card = (page) => page.locator("tank-wow-card");

test.describe("tank card", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(NOW);
    await openCard(page, { card: "tank-wow-card", lang: "en" });
  });

  test("heating oil: days left at the real pace, and the date to order by", async ({ page }) => {
    // 1000 L, 14 L a day, refilled 24 days ago.
    await tank(page, { name: "Heating oil tank", v: 26, curve: (h) => (h < 24 * 24 ? 26 + (1.4 * h) / 24 : 26 + (1.4 * h) / 24 - 55), config: { capacity: 1000, price: 1.05 } });
    await expect(card(page).locator(".big")).toHaveText("26%");
    await expect(card(page).locator(".sm")).toHaveText("260 L of 1,000 L");
    await expect(card(page).locator(".chip")).toHaveText("≈ 19 days");
    await expect(card(page).locator(".note b")).toHaveText("Order heating oil before Dec 28");
    await expect(card(page).locator(".note span")).toHaveText("About 19 days left at this pace. Filling it: 740 L · €777.00.");
    await expect(card(page).locator(".strip .ad")).toHaveCount(1);
  });

  test("heating oil running out: order now, and what filling it costs", async ({ page }) => {
    await tank(page, { name: "Diesel", v: 12, curve: (h) => 12 + (1.4 * h) / 24, config: { capacity: 1000, price: 1 } });
    await expect(card(page).locator("ha-card")).toHaveClass(/\blow\b/);
    await expect(card(page).locator(".note")).toHaveClass(/warn/);
    await expect(card(page).locator(".note b")).toHaveText("Order heating oil now");
    await expect(card(page).locator(".note span")).toContainText("Filling it: 880 L");
  });

  test("rain: what came in last night, apart from what is used", async ({ page }) => {
    // 5000 L, 60 L a day, +340 L 8 hours ago and +1500 L 12 days ago.
    const curve = (h) => 3200 + (60 * h) / 24 - (h >= 8 ? 340 : 0) - (h >= 288 ? 1500 : 0);
    await tank(page, { name: "Rainwater tank", v: 3200, u: "L", dc: "volume_storage", curve, config: { capacity: 5000 } });
    await expect(card(page).locator(".big")).toHaveText("64%");
    await expect(card(page).locator(".note b")).toHaveText("+340 L from the rain");
    await expect(card(page).locator(".note span")).toHaveText(/^7 h ago\. About 5\d days left at this pace\.$/);
    await expect(card(page).locator(".strip .ad")).toHaveCount(2);
  });

  test("rain starting now: a new rain, «just now», and the pace does not change", async ({ page }) => {
    const curve = (h) => 3200 + (60 * h) / 24 - (h >= 8 ? 340 : 0) - (h >= 288 ? 1500 : 0);
    await tank(page, { name: "Rainwater tank", v: 3520, u: "L", dc: "volume_storage", curve, live: [[20, 3200], [10, 3340]], config: { capacity: 5000 } });
    await expect(card(page).locator("ha-card")).toHaveClass(/\bfill\b/);
    await expect(card(page).locator(".note b")).toHaveText(/^\+3[12]\d L from the rain$/);
    await expect(card(page).locator(".note span")).toHaveText(/^Just now\. About 5\d days left at this pace\.$/);
  });

  test("a full rainwater tank: a good time to water the garden", async ({ page }) => {
    await tank(page, { name: "Rain cistern", v: 4900, u: "L", curve: () => 4900, config: { capacity: 5000 } });
    await expect(card(page).locator(".note b")).toHaveText("The tank is full");
  });

  test("pellets in kilos, without capacity: the pace and how long it lasts", async ({ page }) => {
    await tank(page, { name: "Pellet silo", v: 420, u: "kg", curve: (h) => 420 + (18 * h) / 24 - (h >= 480 ? 700 : 0) });
    await expect(card(page).locator(".big")).toHaveText("420kg");
    await expect(card(page).locator(".chip")).toHaveText("≈ 23 days");
    await expect(card(page).locator(".note b")).toHaveText("Order pellets before Jan 1");
  });

  test("an ultrasonic sensor: it asks for the depth, then turns the distance into a level", async ({ page }) => {
    await tank(page, { name: "Water tank level", v: 70, u: "cm", dc: "distance" });
    await expect(card(page).locator(".tt")).toHaveText("How deep is the tank?");
    await expect(card(page).locator(".sm")).toHaveText(/reads 70 cm now/);
    await tank(page, { name: "Water tank level", v: 70, u: "cm", dc: "distance", config: { empty_distance: 170, full_distance: 20, capacity: 3000 } });
    await expect(card(page).locator(".big")).toHaveText("67%");
    await expect(card(page).locator(".sm")).toHaveText("2,000 L of 3,000 L");
    await expect(card(page).locator(".note b")).toHaveText("Learning the pace");
  });

  test("a pool that drops more than evaporation: a leak warning", async ({ page }) => {
    // 3 cm a day, topped up 6 days ago.
    await tank(page, { name: "Pool level", v: 40, u: "cm", dc: "distance", curve: (h) => 40 - (3 * h) / 24 + (h >= 144 ? 24 : 0), config: { empty_distance: 120, full_distance: 10 } });
    await expect(card(page).locator(".note b")).toHaveText("The pool loses 3 cm a day");
  });

  test("filling now: the surface moves; still when the level stops", async ({ page }) => {
    await tank(page, { name: "Water tank", v: 62, live: [[25, 55], [12, 58]], curve: () => 55 });
    await expect(card(page).locator("ha-card")).toHaveClass(/\bfill\b/);
    await tank(page, { name: "Water tank", v: 62, curve: () => 62 });
    await expect(card(page).locator("ha-card")).not.toHaveClass(/\bfill\b/);
  });

  test("formats: a row keeps the level and the advice in short", async ({ page }) => {
    await tank(page, { name: "Diesel", v: 12, curve: (h) => 12 + (1.4 * h) / 24, config: { capacity: 1000, layout: "row" } });
    await expect(card(page).locator("ha-card")).toHaveClass(/f-row/);
    await expect(card(page).locator(".adv")).toHaveText("Order now");
    for (const x of [".note", ".strip", ".chip"]) await expect(card(page).locator(x)).toBeHidden();
    expect(await page.evaluate(() => window.__card.getGridOptions())).toEqual({ columns: 6, rows: 1, min_columns: 3, min_rows: 1 });
  });

  test("no sensor yet: it says what to pick, and the card passes axe in both themes", async ({ page }) => {
    await page.evaluate(() => { window.__card.setConfig({ entity: "" }); window.__card.hass = window.__hass; });
    await expect(card(page).locator(".tt")).toHaveText("Choose a tank sensor");
    for (const theme of ["dark", "light"]) {
      await tank(page, { name: "Diesel", v: 12, curve: (h) => 12 + (1.4 * h) / 24, config: { capacity: 1000, theme } });
      await expect(card(page).locator(".note b")).toHaveText("Order heating oil now");
      const r = await new AxeBuilder({ page }).include("tank-wow-card").analyze();
      expect(r.violations.map((x) => x.id)).toEqual([]);
    }
  });
});

test.describe("tank fullscreen view", () => {
  for (const theme of ["dark", "light"]) test(`a tap opens the month: the level, what it uses each day and the refill (${theme})`, async ({ page }) => {
    await page.clock.setFixedTime(NOW);
    await openCard(page, { card: "tank-wow-card", lang: "en", theme });
    await tank(page, { name: "Heating oil tank", v: 26, curve: (h) => (h < 24 * 24 ? 26 + (1.4 * h) / 24 : 26 + (1.4 * h) / 24 - 55), config: { capacity: 1000, price: 1.05 } });
    const text = await checkSheet(page, "tank-wow-card", { name: "tank", theme, charts: 2 });
    expect(text).toMatch(/uses about 1[34] L a day/);
    expect(text).toContain("refilled once");
  });
  test("the level axis ends at the tank's capacity, not at the next round number", async ({ page }) => {
    await page.clock.setFixedTime(NOW);
    await openCard(page, { card: "tank-wow-card", lang: "en" });
    await tank(page, { name: "Rainwater tank", v: 64, curve: (h) => 64 + (1.2 * h) / 24, config: { capacity: 5000 } });
    await page.locator("tank-wow-card").click();
    const sheet = page.locator("wow-sheet");
    const level = () => sheet.evaluate((el) => {
      const svg = [...el.shadowRoot.querySelectorAll("svg")].find((s) => s.querySelector("text.ax"));
      return svg ? [...svg.querySelectorAll("text.ax")].map((t) => t.textContent) : [];
    });
    await expect.poll(async () => (await level()).length).toBeGreaterThan(1);
    const axis = await level();
    expect(axis.at(-1)).toMatch(/^5[,.]?000/);
    expect(axis.join(" ")).not.toMatch(/6[,.]?000/);
  });
});
