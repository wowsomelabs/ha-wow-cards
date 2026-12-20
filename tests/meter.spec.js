import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openCard, checkSheet } from "./helpers.js";

/* Meter WOW Card: water and gas meters from the Energy dashboard, today hour by hour, and the night warning. */
const at = (h, m = 0) => { const d = new Date(); d.setHours(h, m, 0, 0); return d; };

/* A house with meters. hours: { water|gas: { "-1:8": 40, "0:2": 5 } } is the change of each hour
 * (day 0 is today, -1 yesterday); five: the 5-minute changes of the current hour, oldest first. */
const house = (page, { water, gas, prefs = true, prices = {}, hours = {}, five = {}, flow } = {}) => page.evaluate(({ water, gas, prefs, prices, hours, five, flow }) => {
  const base = window.__hass, now = Date.now(), iso = (t) => new Date(t).toISOString();
  const day0 = new Date(now); day0.setHours(0, 0, 0, 0);
  const states = {}, entities = {}, devices = { meterdev: { id: "meterdev", name: "Water meter" } };
  const add = (id, state, attributes, reg = {}) => { states[id] = { entity_id: id, state: String(state), attributes, last_changed: iso(now), last_updated: iso(now) }; entities[id] = { entity_id: id, ...reg }; };
  if (water != null) add("sensor.water_meter", water, { device_class: "water", state_class: "total_increasing", unit_of_measurement: "m³" }, { device_id: "meterdev" });
  if (gas != null) add("sensor.gas_meter", gas, { device_class: "gas", state_class: "total_increasing", unit_of_measurement: "m³" });
  if (flow != null) add("sensor.water_flow", flow, { device_class: "volume_flow_rate", unit_of_measurement: "L/min" }, { device_id: "meterdev" });
  const ids = { water: "sensor.water_meter", gas: "sensor.gas_meter" };
  const rows = (k, period) => {
    if (period === "5minute") { const h0 = Math.floor(now / 3600e3) * 3600e3; return (five[k] || []).map((c, i) => ({ start: h0 + i * 300e3, end: h0 + (i + 1) * 300e3, change: c })); }
    return Object.entries(hours[k] || {}).map(([key, c]) => { const [d, h] = key.split(":").map(Number); const t = day0.getTime() + d * 864e5 + h * 3600e3; return { start: t, end: t + 3600e3, change: c }; });
  };
  window.__calls = [];
  window.__card.hass = { ...base, states, entities, devices, config: { ...(base.config || {}), currency: "EUR", unit_system: { volume: "L" } },
    callWS: async (m) => {
      window.__calls.push(m.type);
      if (m.type === "energy/get_prefs") {
        if (!prefs) throw { code: "not_found" };
        return { energy_sources: [
          ...(water != null ? [{ type: "water", stat_energy_from: ids.water, number_energy_price: prices.water ?? null }] : []),
          ...(gas != null ? [{ type: "gas", stat_energy_from: ids.gas, number_energy_price: prices.gas ?? null }] : []),
        ] };
      }
      if (m.type === "recorder/statistics_during_period") {
        const o = {};
        for (const id of m.statistic_ids) { const k = id === ids.gas ? "gas" : "water"; o[id] = rows(k, m.period); }
        return o;
      }
      return base.callWS(m);
    },
  };
}, { water, gas, prefs, prices, hours, five, flow });
const card = (page) => page.locator("meter-wow-card");

test.describe("meter card", () => {
  test.beforeEach(async ({ page }) => {
    await openCard(page, { card: "meter-wow-card", lang: "en" });
    await page.clock.setFixedTime(at(10, 30));
  });

  test("today's litres and cost, and how they compare with yesterday at this time", async ({ page }) => {
    // today 08:00 120 L and 09:00 30 L, plus 10 L this half hour; yesterday until 10:30, 200 L
    await house(page, { water: 312.5, prices: { water: 2 }, hours: { water: { "-1:8": 180, "-1:10": 40, "0:8": 120, "0:9": 30 } }, five: { water: [4, 6, 0, 0, 0, 0] } });
    await expect(card(page).locator(".v")).toHaveText("160L");
    await expect(card(page).locator(".cost")).toHaveText("€0.32");
    await expect(card(page).locator(".sm")).toHaveText("Today · 20 % less than yesterday at this time");
    await expect(card(page).locator(".rate")).toHaveText("No water running");
    await expect(card(page).locator("ha-card")).not.toHaveClass(/\bon\b/);
    await expect(card(page).locator(".bars")).toHaveAttribute("aria-label", "Today by hour: most at 08:00 (120 L)");
    await expect(card(page).locator(".tabs")).toBeHidden();
  });

  test("water running: the pipe flows and says how much per minute", async ({ page }) => {
    await house(page, { water: 312.5, hours: { water: { "0:9": 30 } }, five: { water: [0, 0, 0, 0, 0, 30] } });
    await expect(card(page).locator("ha-card")).toHaveClass(/\bon\b/);
    await expect(card(page).locator(".rate")).toHaveText("Now 6 L/min");
  });

  test("a flow sensor on the meter's device wins", async ({ page }) => {
    await house(page, { water: 312.5, flow: 12.5, hours: { water: { "0:9": 30 } } });
    await expect(card(page).locator(".rate")).toHaveText("Now 13 L/min");
  });

  test("what the meter moves after loading adds to today without asking again", async ({ page }) => {
    await house(page, { water: 312.5, hours: { water: { "0:9": 30 } } });
    await expect(card(page).locator(".v")).toHaveText("30L");
    await page.evaluate(() => { const h = window.__card._hass; window.__card.hass = { ...h, states: { ...h.states, "sensor.water_meter": { ...h.states["sensor.water_meter"], state: "312.52" } } }; });
    await expect(card(page).locator(".v")).toHaveText("50L");
  });

  test("water every hour of the night: the warning says since when", async ({ page }) => {
    await house(page, { water: 312.5, hours: { water: { "0:1": 3, "0:2": 2, "0:3": 2, "0:4": 3, "0:5": 2, "0:8": 90 } } });
    await expect(card(page).locator("ha-card")).toHaveClass(/isleak/);
    await expect(card(page).locator(".leak b")).toHaveText("Water ran all night since 01:00");
    await expect(card(page).locator(".leak span")).toHaveText("Not one hour without water: a cistern or a tap?");
    await expect(card(page).locator(".bars i.n")).toHaveCount(5);
  });

  test("after midnight the warning is about the night before, and says so", async ({ page }) => {
    await page.clock.setFixedTime(at(0, 30));
    await house(page, { water: 312.5, hours: { water: { "-1:1": 3, "-1:2": 2, "-1:3": 2, "-1:4": 3, "-1:5": 2, "-1:8": 90 } } });
    await expect(card(page).locator("ha-card")).toHaveClass(/isleak/);
    await expect(card(page).locator(".leak b")).toHaveText("Water has run since yesterday at 01:00");
    await expect(card(page).locator(".v")).toHaveText("0L");
  });

  test("one dry hour at night is enough: no warning", async ({ page }) => {
    await house(page, { water: 312.5, hours: { water: { "0:1": 3, "0:2": 2, "0:4": 3, "0:5": 2 } } });
    await expect(card(page).locator(".v")).toHaveText("10L");
    await expect(card(page).locator("ha-card")).not.toHaveClass(/isleak/);
  });

  test("gas: m³, never a night warning, and a tab to switch when there is water too", async ({ page }) => {
    await house(page, { water: 312.5, gas: 1500, five: { water: [0, 0, 0, 0, 0, 30] }, hours: { water: { "0:9": 30 }, gas: { "0:1": 0.2, "0:2": 0.2, "0:3": 0.2, "0:4": 0.2, "0:5": 0.2, "0:8": 0.4 } } });
    await expect(card(page).locator(".tab")).toHaveText(["Water", "Gas"]);
    await expect(card(page).locator(".tab").first()).toHaveAttribute("aria-pressed", "true");
    await card(page).locator(".tab").nth(1).click();
    await expect(card(page).locator(".tt")).toHaveText("Gas");
    await expect(card(page).locator(".v")).toHaveText("1.4m³");
    await expect(card(page).locator(".rate")).toHaveText("No gas being used");
    await expect(card(page).locator("ha-card")).not.toHaveClass(/isleak/);
  });

  test("without the Energy dashboard it finds the sensors of class water", async ({ page }) => {
    await house(page, { water: 312.5, prefs: false, hours: { water: { "0:9": 45 } } });
    await expect(card(page).locator(".tt")).toHaveText("Water");
    await expect(card(page).locator(".v")).toHaveText("45L");
  });

  test("formats: a row keeps today's litres and the flow now; the night warning in short", async ({ page }) => {
    await house(page, { water: 312.5, hours: { water: { "0:9": 30 } }, five: { water: [0, 0, 0, 0, 0, 30] } });
    await page.evaluate(() => window.__card.setConfig({ layout: "row" }));
    await expect(card(page).locator("ha-card")).toHaveClass(/f-row/);
    await expect(card(page).locator(".adv")).toHaveText("Now 6 L/min");
    await expect(card(page).locator(".v")).toBeVisible();
    for (const x of [".bars", ".pipe", ".cost"]) await expect(card(page).locator(x)).toBeHidden();
    await house(page, { water: 312.5, hours: { water: { "0:1": 3, "0:2": 2, "0:3": 2, "0:4": 3, "0:5": 2, "0:8": 90 } } });
    await page.evaluate(() => window.__card.setConfig({ layout: "row" })); // the statistics again, with the night
    await expect(card(page).locator(".adv")).toHaveText("Leak? Since 01:00");
    await expect(card(page).locator(".leak")).toBeHidden();
  });

  test("formats: wide puts today hour by hour beside the litres", async ({ page }) => {
    await house(page, { water: 312.5, hours: { water: { "0:9": 30 } } });
    await page.evaluate(() => window.__card.setConfig({ layout: "wide" }));
    await expect(card(page).locator("ha-card")).toHaveClass(/f-wide/);
    await expect(card(page).locator(".bars")).toBeVisible();
    await expect(card(page).locator(".pipe")).toBeHidden();
    expect(await page.evaluate(() => window.__card.getGridOptions())).toEqual({ columns: 12, rows: 2, min_columns: 3, min_rows: 1 });
  });

  test("no meter: it says where to add one", async ({ page }) => {
    await house(page, {});
    await expect(card(page).locator(".tt")).toHaveText("No meter yet");
    await expect(card(page).locator(".v")).toBeHidden();
  });

  for (const theme of ["dark", "light"]) {
    test(`passes axe with water running and the night warning (${theme})`, async ({ page }) => {
      await page.evaluate((theme) => window.__card.setConfig({ theme, animations: false }), theme);
      await house(page, { water: 312.5, gas: 1500, prices: { water: 2 }, hours: { water: { "0:1": 3, "0:2": 2, "0:3": 2, "0:4": 3, "0:5": 2, "0:8": 90 } }, five: { water: [0, 0, 0, 0, 0, 30] } });
      await expect(card(page).locator("ha-card")).toHaveClass(/isleak/);
      const r = await new AxeBuilder({ page }).include("meter-wow-card").analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
    });
  }
});

test.describe("meter fullscreen view", () => {
  for (const theme of ["dark", "light"]) test(`a tap opens the month: each day, what it cost and the nights it ran (${theme})`, async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 16, 12, 0, 0));
    await openCard(page, { card: "meter-wow-card", lang: "en", theme });
    await house(page, { water: 812.4, prices: { water: 2 } });
    await page.evaluate(() => {
      // About 180 L a day, in the morning and the evening, and a drip on two nights.
      const D = 864e5, H = 3600e3, d0 = new Date(); d0.setHours(0, 0, 0, 0);
      const use = (t) => { const d = new Date(t), h = d.getHours(), n = Math.floor((d0.getTime() - t) / D); return (h >= 7 && h < 9 ? 45 : h >= 20 && h < 22 ? 40 : h >= 12 && h < 14 ? 6 : 0) * (1 + ((n * 7) % 5) / 10) + ((n === 4 || n === 11) && h >= 1 && h < 5 ? 2 : 0); };
      const h = window.__card._hass, base = h.callWS;
      window.__card.hass = { ...h, callWS: async (m) => {
        if (m.type !== "recorder/statistics_during_period" || !["day", "hour", "month"].includes(m.period)) return base(m);
        const t0 = Date.parse(m.start_time), t1 = Math.min(Date.parse(m.end_time), Date.now()), rows = [];
        for (let t = Math.floor(t0 / H) * H; t < t1; ) {
          const d = new Date(t), next = m.period === "hour" ? t + H : m.period === "day" ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() : new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
          let c = 0;
          for (let x = t; x < Math.min(next, t1); x += H) c += use(x);
          rows.push({ start: t, end: next, change: c });
          t = next;
        }
        return Object.fromEntries(m.statistic_ids.map((id) => [id, rows]));
      } };
    });
    const text = await checkSheet(page, "meter-wow-card", { name: "meter", theme, charts: 2 });
    expect(text).toMatch(/In the last 30 days you used/);
    expect(text).toContain("On 2 nights it never stopped running");
    expect(text).toMatch(/costing €\d/);
  });
});
