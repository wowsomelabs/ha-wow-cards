import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openCard, checkSheet } from "./helpers.js";

/* Air WOW Card: a room that breathes, what the air is like, and when and how long to air it. */
const NOW = new Date(2026, 11, 16, 22, 0, 0).getTime(); // a Wednesday evening

/*
 * A bedroom with an air sensor (CO₂, PM2.5, humidity… on one device). win: minutes since it
 * opened; outdoor: an outdoor PM2.5 sensor; station: the card shows an outdoor station instead.
 * history: [[minutes ago, value], …] of the lead measure.
 */
const room = (page, { co2, pm25, hum, voc, radon, win, outdoor, station, history = [], config = {} } = {}) => page.evaluate(({ co2, pm25, hum, voc, radon, win, outdoor, station, history, config, NOW }) => {
  const base = window.__hass, iso = (t) => new Date(t).toISOString();
  const states = {}, entities = {};
  const add = (id, state, attributes, dev = "air", extra = {}, t = NOW) => { states[id] = { entity_id: id, state: String(state), attributes, last_changed: iso(t), last_updated: iso(t) }; entities[id] = { entity_id: id, device_id: dev, ...extra }; };
  let lead = null;
  if (station) {
    add("sensor.city_pm25", station.v, { device_class: station.dc || "pm25", unit_of_measurement: station.u ?? "µg/m³", friendly_name: "City PM2.5" }, "waqi", { platform: "waqi" });
    lead = "sensor.city_pm25";
  }
  if (co2 != null) add("sensor.bedroom_co2", co2, { device_class: "carbon_dioxide", unit_of_measurement: "ppm", friendly_name: "Bedroom CO2" });
  if (pm25 != null) add("sensor.bedroom_pm25", pm25, { device_class: "pm25", unit_of_measurement: "µg/m³", friendly_name: "Bedroom PM2.5" });
  if (hum != null) add("sensor.bedroom_humidity", hum, { device_class: "humidity", unit_of_measurement: "%", friendly_name: "Bedroom humidity" });
  if (voc != null) add("sensor.bedroom_voc", voc, { device_class: "volatile_organic_compounds_parts", unit_of_measurement: "ppb", friendly_name: "Bedroom VOC" });
  if (radon != null) add("sensor.bedroom_radon", radon, { unit_of_measurement: "Bq/m³", friendly_name: "Bedroom radon" });
  if (outdoor != null) add("sensor.outdoor_pm25", outdoor, { device_class: "pm25", unit_of_measurement: "µg/m³", friendly_name: "Outdoor PM2.5" }, "out");
  if (win != null) add("binary_sensor.bedroom_window", "on", { device_class: "window" }, "win", {}, NOW - win * 60e3);
  const entity = lead || Object.keys(states).find((x) => x.startsWith("sensor.bedroom")) || "";
  const pts = history.map(([ago, v]) => ({ lu: (NOW - ago * 60e3) / 1000, s: String(v) }));
  window.__card.hass = { ...base, states, entities,
    devices: { air: { id: "air", name: "Air monitor", area_id: "bedroom" }, waqi: { id: "waqi", name: "City station" } },
    areas: { bedroom: { area_id: "bedroom", name: "Bedroom" } },
    callWS: async (m) => (m.type === "history/history_during_period" ? { [m.entity_ids[0]]: pts } : base.callWS(m)),
  };
  window.__card.setConfig({ entity, ...(outdoor != null ? { outdoor_entity: "sensor.outdoor_pm25" } : {}), ...(win != null ? { window_entity: "binary_sensor.bedroom_window" } : {}), ...config });
}, { co2, pm25, hum, voc, radon, win, outdoor, station, history, config, NOW });
const card = (page) => page.locator("air-wow-card");
const note = (page) => card(page).locator(".note b");

test.describe("air card", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(NOW);
    await openCard(page, { card: "air-wow-card", lang: "en" });
  });

  test("a stuffy bedroom: the CO₂, the other measures, and how long to open the window", async ({ page }) => {
    await room(page, { co2: 1150, pm25: 8, hum: 48 });
    await expect(card(page).locator(".tt")).toHaveText("Bedroom");
    await expect(card(page).locator(".chip")).toHaveText("Fair air");
    await expect(card(page).locator(".big")).toHaveText("1,150ppm");
    await expect(card(page).locator(".sm")).toHaveText("CO₂");
    await expect(card(page).locator(".ms")).toContainText("PM2.5 8 µg/m³");
    await expect(card(page).locator(".ms")).toContainText("Humidity 48 %");
    await expect(note(page)).toHaveText("Open the window for 10 min");
    await expect(card(page).locator(".mt.on")).toHaveCount(3);
  });

  test("with poor air outside, only a short airing", async ({ page }) => {
    await room(page, { co2: 1500, outdoor: 60 });
    await expect(note(page)).toHaveText("Air it for just 5 min");
    await expect(card(page).locator(".note span")).toHaveText("The air outside is poor too (PM2.5 60 µg/m³).");
  });

  test("the window open: CO₂ coming down since it opened, the panes open", async ({ page }) => {
    await room(page, { co2: 900, win: 10, history: [[30, 1380], [12, 1400], [5, 1100], [0, 900]] });
    await expect(note(page)).toHaveText("Airing the room");
    await expect(card(page).locator(".note span")).toHaveText("CO₂ 1,400 → 900 ppm");
    await expect(card(page).locator("ha-card")).toHaveClass(/open/);
  });

  test("the window open and the air fresh again: it can be closed", async ({ page }) => {
    await room(page, { co2: 640, win: 15 });
    await expect(note(page)).toHaveText("You can close the window");
    await expect(card(page).locator(".chip")).toHaveText("Clean air");
  });

  test("particles from cooking: the worst measure leads, with a speck for each bit", async ({ page }) => {
    await room(page, { co2: 620, pm25: 48 });
    await expect(card(page).locator(".chip")).toHaveText("Poor air");
    await expect(card(page).locator(".big")).toHaveText("48µg/m³");
    await expect(card(page).locator(".sm")).toHaveText("PM2.5");
    await expect(note(page)).toHaveText("Particles in the air (PM2.5 48 µg/m³)");
    await expect(card(page).locator(".mt.on")).toHaveCount(19);
    await expect(card(page).locator("ha-card")).toHaveClass(/l2/);
  });

  test("CO₂ rising: when it will be stuffy", async ({ page }) => {
    await room(page, { co2: 850, history: [[45, 700], [30, 750], [15, 800], [0, 850]] });
    await expect(note(page)).toHaveText("Stuffy at about 22:45");
  });

  test("the last 24 hours as a strip", async ({ page }) => {
    const history = Array.from({ length: 49 }, (_, i) => [1440 - i * 30, i > 40 ? 1300 : 600]);
    await room(page, { co2: 1300, history });
    await expect(card(page).locator(".strip")).toBeVisible();
    await expect(card(page).locator(".strip")).toHaveAttribute("aria-label", "CO₂, last 24 hours");
    await expect(card(page).locator(".sl")).toContainText("now");
  });

  test("an outdoor station with poor air: keep the windows closed, and when it is usually cleaner", async ({ page }) => {
    // A week where the air is clean at 15:00 and poor the rest of the day.
    const history = [];
    for (let m = 7 * 24 * 60; m >= 0; m -= 60) history.push([m, new Date(NOW - m * 60e3).getHours() === 15 ? 8 : 60]);
    await room(page, { station: { v: 60 }, history });
    await expect(card(page).locator(".tt")).toHaveText("Air");
    await expect(card(page).locator(".sm")).toHaveText("PM2.5 outside");
    await expect(note(page)).toHaveText("Keep the windows closed");
    await expect(card(page).locator(".note span")).toHaveText("The air outside is poor (PM2.5 60 µg/m³). It is usually cleaner at about 15:00.");
    await expect(card(page).locator("ha-card")).toHaveClass(/out/);
  });

  test("an outdoor station with clean air: a good time to air the house", async ({ page }) => {
    await room(page, { station: { v: 30, dc: "aqi", u: "" } });
    await expect(note(page)).toHaveText("A good time to air the house");
    await expect(card(page).locator(".big")).toHaveText("30");
  });

  test("too humid: beads on the glass", async ({ page }) => {
    await room(page, { co2: 600, hum: 78 });
    await expect(note(page)).toHaveText("Too humid (78 %)");
    await expect(card(page).locator("ha-card")).toHaveClass(/wet/);
  });

  test("VOC and radon have their own advice", async ({ page }) => {
    await room(page, { co2: 600, voc: 900 });
    await expect(note(page)).toHaveText("Chemicals in the air (900 ppb)");
    await room(page, { co2: 600, radon: 350 });
    await expect(note(page)).toHaveText("Radon is high (350 Bq/m³)");
  });

  test("formats: a row keeps the value and the advice in one line", async ({ page }) => {
    await room(page, { co2: 1150, pm25: 8, config: { layout: "row" } });
    await expect(card(page).locator("ha-card")).toHaveClass(/f-row/);
    await expect(card(page).locator(".adv")).toHaveText("Air it 10 min");
    await expect(card(page).locator(".big")).toBeVisible();
    for (const x of [".note", ".strip", ".ms", ".chip"]) await expect(card(page).locator(x)).toBeHidden();
    expect(await page.evaluate(() => window.__card.getGridOptions())).toEqual({ columns: 6, rows: 1, min_columns: 3, min_rows: 1 });
  });

  test("formats: on automatic, the size given on the dashboard picks the format", async ({ page }) => {
    const fmt = async (grid_options) => {
      await room(page, { co2: 1150, pm25: 8, config: grid_options ? { grid_options } : {} });
      return (await card(page).locator("ha-card").getAttribute("class")).match(/f-(\w+)/)[1];
    };
    expect(await fmt(null)).toBe("full");
    expect(await fmt({ columns: 6, rows: 1 })).toBe("row");
    expect(await fmt({ columns: 6, rows: 2 })).toBe("compact");
    expect(await fmt({ columns: 12, rows: 2 })).toBe("wide");
    expect(await fmt({ columns: 6, rows: 3 })).toBe("tile");
    expect(await fmt({ columns: 12, rows: 5 })).toBe("full");
    expect(await page.evaluate(() => window.__card.getGridOptions())).toEqual({ columns: 12, rows: "auto", min_columns: 3, min_rows: 1 });
  });

  test("formats: compact shows the advice line, wide shows the advice box beside the value", async ({ page }) => {
    await room(page, { co2: 1150, config: { layout: "compact" } });
    await expect(card(page).locator(".adv")).toHaveText("Air it 10 min");
    await expect(card(page).locator(".note")).toBeHidden();
    await room(page, { co2: 1150, config: { layout: "wide" } });
    await expect(card(page).locator(".note b")).toHaveText("Open the window for 10 min");
    await expect(card(page).locator(".adv")).toBeHidden();
    expect(await page.evaluate(() => window.__card.getGridOptions().columns)).toBe(12);
  });

  test("no entity: it says what to pick, and the card passes axe", async ({ page }) => {
    await page.evaluate(() => window.__card.setConfig({}));
    await expect(card(page).locator(".tt")).toHaveText("Choose an air sensor");
    await room(page, { co2: 1150, pm25: 8, hum: 48 });
    const r = await new AxeBuilder({ page }).include("air-wow-card").analyze();
    expect(r.violations).toEqual([]);
  });
});

test.describe("air fullscreen view", () => {
  for (const theme of ["dark", "light"]) test(`a tap opens the day: CO₂ against its levels, the airings and how much they helped (${theme})`, async ({ page }) => {
    await page.clock.setFixedTime(NOW);
    await openCard(page, { card: "air-wow-card", lang: "en", theme });
    await room(page, { co2: 950, pm25: 6, hum: 48, win: 400 });
    await page.evaluate((NOW) => {
      // CO₂ climbs through the night and falls twice when the window opens, at 7:00 and at 18:00.
      const M = 60e3, pts = { co2: [], pm: [], hum: [], win: [{ s: "off", lu: (NOW - 24 * 60 * M) / 1000 }] };
      for (let m = 24 * 60; m >= 0; m -= 10) {
        const t = NOW - m * M, h = new Date(t).getHours() + new Date(t).getMinutes() / 60;
        const co2 = h >= 7 && h < 7.5 ? 1500 - (h - 7) * 1600 : h >= 18 && h < 18.5 ? 1100 - (h - 18) * 1000 : h < 7 ? 700 + h * 115 : 650 + ((h - 7.5) % 10.5) * 45;
        pts.co2.push({ s: String(Math.round(co2)), lu: t / 1000 });
        pts.pm.push({ s: String(4 + Math.round(3 * Math.sin(h))), lu: t / 1000 });
        pts.hum.push({ s: String(45 + Math.round(5 * Math.cos(h / 3))), lu: t / 1000 });
      }
      for (const [a, b] of [[7, 7.5], [18, 18.5]]) { const d = new Date(NOW); d.setHours(0, 0, 0, 0); pts.win.push({ s: "on", lu: (d.getTime() + a * 3600e3) / 1000 }, { s: "off", lu: (d.getTime() + b * 3600e3) / 1000 }); }
      const by = { "sensor.bedroom_co2": pts.co2, "sensor.bedroom_pm25": pts.pm, "sensor.bedroom_humidity": pts.hum, "binary_sensor.bedroom_window": pts.win };
      const h = window.__card._hass, base = h.callWS;
      window.__card.hass = { ...h, callWS: async (m) => (m.type === "history/history_during_period" ? Object.fromEntries(m.entity_ids.map((id) => [id, by[id] || []])) : base(m)) };
    }, NOW);
    const text = await checkSheet(page, "air-wow-card", { name: "air", theme, charts: 3 });
    expect(text).toMatch(/the air was clean \d+%/);
    expect(text).toContain("You aired it 2 times");
  });
});
