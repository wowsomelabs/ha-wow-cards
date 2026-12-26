import { test, expect } from "@playwright/test";
import { openCard } from "./helpers.js";

/* What a device used and cost, by tariff period (wow-cost.js), and the cards with a view of their own that use it. */
const NOW = new Date(2026, 11, 16, 21, 0, 0).getTime(); // a Wednesday
const setPrice = (page, price) => page.evaluate((price) => window.__sysSet("wow_cards", { price }), price);
const TD = { tariff: "2.0td", price_peak: 0.3, price_flat: 0.2, price_valley: 0.1, currency: "EUR" };

test("the climate view tells its energy in the language of the dashboard", async ({ page }) => {
  await openCard(page, { card: "climate-wow-card", lang: "es" });
  await page.evaluate(({ NOW }) => {
    const c = window.__card, id = "sensor.plug", base = window.__hass;
    c.setConfig({ entity: "climate.c", power_entity: id });
    c.hass = { ...base, language: "es", locale: { ...base.locale, language: "es-ES" }, states: { ...base.states, [id]: { entity_id: id, state: "1000", attributes: { unit_of_measurement: "W" } } },
      callWS: async (m) => (m.type === "recorder/statistics_during_period" ? { [id]: Array.from({ length: 24 }, (_, i) => ({ start: NOW - (24 - i) * 36e5, mean: 1000 })) } : base.callWS(m)) };
  }, { NOW });
  await page.locator("climate-wow-card").click({ position: { x: 40, y: 20 } });
  await expect(page.locator("climate-wow-dialog .panel").first()).toContainText("Energía"); // lang-allow: the Spanish text on purpose
});

test("the fan speeds and vane positions of an LG in the language of the dashboard", async ({ page }) => {
  await openCard(page, { card: "climate-wow-card", lang: "es" });
  await page.evaluate(() => {
    const c = window.__card, b = window.__hass, st = b.states["climate.c"];
    c.setConfig({ entity: "climate.c" });
    c.hass = { ...b, language: "es", locale: { ...b.locale, language: "es-ES" }, states: { ...b.states, "climate.c": { ...st, attributes: { ...st.attributes, fan_mode: "LOW_MID", fan_modes: ["low", "LOW_MID", "MID_HIGH"], swing_mode: "Off", swing_modes: ["Off", "Top", "MiddleTop1", "MiddleBottom2", "Bottom", "Swing"] } } },
      formatEntityAttributeValue: (s, k, v) => (v === "low" ? "Bajo" : v.replaceAll("_", " ")) }; // Home Assistant knows some; the rest it only tidies up
  });
  await page.locator("climate-wow-card").click({ position: { x: 40, y: 20 } });
  await expect(page.locator("climate-wow-dialog .sg:is([data-k=fan],[data-k=swing])")).toHaveText(["Bajo", "Medio bajo", "Medio alto", "Fijo", "Arriba", "Centro arriba 1", "Centro abajo 2", "Abajo", "Oscilar"]); // lang-allow: Spanish on purpose
});

test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(NOW); });

test("energy that crosses a change of period is shared out by time", async ({ page }) => {
  await openCard(page, { card: "fridge-wow-card", lang: "en" });
  await setPrice(page, TD);
  const r = await page.evaluate(async () => {
    const C = globalThis.__wowCost, at = (h, m = 0) => new Date(2026, 11, 16, h, m).getTime(), px = await C.price(window.__hass, {}, at(0), at(20));
    return C.sum([{ a: at(7, 30), b: at(8, 30), e: 2 }, { a: at(9, 45), b: at(10, 15), e: 1 }], px);
  });
  expect(r.per.map((o) => [o.k, +o.e.toFixed(6), +o.c.toFixed(6)])).toEqual([["valley", 1, 0.1], ["flat", 1.5, 0.3], ["peak", 0.5, 0.15]]);
  expect(r.cost).toBeCloseTo(0.55);
});

test("a price that changes by the hour is the one of each hour, in the unit of its sensor; without a price there is no cost", async ({ page }) => {
  await openCard(page, { card: "fridge-wow-card", lang: "en" });
  const run = () => page.evaluate(async () => {
    const t = new Date(2026, 11, 16, 10).getTime(), H = 36e5;
    const h = { ...window.__hass, states: { "sensor.pvpc": { state: "200", attributes: { unit_of_measurement: "€/MWh" } } }, callWS: async () => ({ "sensor.pvpc": [{ start: t, mean: 100 }, { start: t + H, mean: 300 }] }) };
    const px = await globalThis.__wowCost.price(h, {}, t, t + 3 * H);
    return px && [px(t + 60e3), px(t + H), px(t + 2 * H)].map((x) => +x.toFixed(4));
  });
  expect(await run()).toBeNull();
  await setPrice(page, { tariff: "sensor", buy_price_entity: "sensor.pvpc" });
  expect(await run()).toEqual([0.1, 0.3, 0.2]); // the hour without a record, at today's price
});

for (const chosen of [true, false]) test(`climate: what it used and cost, from ${chosen ? "the plug chosen" : "the device's own sensor"}`, async ({ page }) => {
  await openCard(page, { card: "climate-wow-card", lang: "en" });
  await setPrice(page, TD);
  await page.evaluate(({ chosen, NOW }) => {
    const base = window.__hass, id = chosen ? "sensor.plug" : "sensor.ac_power", st = { entity_id: id, state: "1000", attributes: { device_class: "power", unit_of_measurement: "W" } };
    window.__card.setConfig({ entity: "climate.c", ...(chosen ? { power_entity: id } : {}) });
    window.__card.hass = { ...base, states: { ...base.states, [id]: st }, entities: { ...base.entities, "climate.c": { entity_id: "climate.c", device_id: "ac" }, "sensor.ac_power": { entity_id: "sensor.ac_power", device_id: "ac" } },
      callWS: async (m) => {
        if (m.type !== "recorder/statistics_during_period" || !m.statistic_ids.includes(id)) return base.callWS(m);
        const out = [];
        for (let t = Math.ceil(Date.parse(m.start_time) / 36e5) * 36e5; t < Math.min(NOW, Date.parse(m.end_time)); t += 36e5) out.push({ start: t, mean: 1000 });
        return { [id]: out };
      } };
  }, { chosen, NOW });
  await page.locator("climate-wow-card").click({ position: { x: 40, y: 20 } });
  const panel = page.locator("climate-wow-dialog .panel, climate-wow-overlay .panel").first();
  await expect(panel).toContainText("When it used it", { ignoreCase: true });
  const text = (await panel.innerText()).replace(/\s+/g, " ");
  expect(text).toMatch(/Cost €4\.80 €0\.20\/kWh on average/);
  expect(text).toMatch(/Off-peak €0\.80 8 kWh · 33 %/);
  if (process.env.LOOK) await page.waitForTimeout(1500);
  if (process.env.LOOK) await panel.evaluate((e) => e.lastElementChild.scrollIntoView({ block: "end" }));
  if (process.env.LOOK) await page.screenshot({ path: `${process.env.LOOK}/climate-cost.png` });
});
