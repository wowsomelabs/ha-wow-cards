import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openCard, checkSheet } from "./helpers.js";

/* Room WOW Card: a whole room from its area, drawn alive, and a word only when something is off. */
const NOW = new Date(2026, 11, 16, 21, 0, 0).getTime(); // a Wednesday evening

/*
 * A living room. lights: [[name, on, extra attributes]]; pres: minutes since the presence sensor
 * changed, positive when someone is there and negative when it emptied; motion: the same with a
 * motion sensor; win: minutes since the window opened; clim: "heat", "cool" or "off".
 */
const room = (page, { lights = [], pres, motion, win, clim, temp, hum, power, media, other = {}, config = {} } = {}) => page.evaluate(({ lights, pres, motion, win, clim, temp, hum, power, media, other, config, NOW }) => {
  const base = window.__hass, iso = (t) => new Date(t).toISOString();
  const states = { "sun.sun": { entity_id: "sun.sun", state: "below_horizon", attributes: {}, last_changed: iso(NOW), last_updated: iso(NOW) } }, entities = {};
  const add = (id, state, attributes, ago = 60, area = "living", extra = {}) => {
    states[id] = { entity_id: id, state: String(state), attributes, last_changed: iso(NOW - ago * 60e3), last_updated: iso(NOW - ago * 60e3) };
    entities[id] = { entity_id: id, area_id: area, ...extra };
  };
  lights.forEach(([name, on, at = {}], i) => add(`light.l${i}`, on ? "on" : "off", { friendly_name: name, brightness: on ? 200 : null, ...at }));
  if (pres != null) add("binary_sensor.living_presence", pres > 0 ? "on" : "off", { device_class: "occupancy", friendly_name: "Living room presence" }, Math.abs(pres));
  if (motion != null) add("binary_sensor.living_motion", motion > 0 ? "on" : "off", { device_class: "motion", friendly_name: "Living room motion" }, Math.abs(motion));
  if (win != null) add("binary_sensor.living_window", "on", { device_class: "window", friendly_name: "Living room window" }, win);
  if (clim) add("climate.living", clim, { current_temperature: temp ?? 21, temperature: 22, hvac_action: clim === "heat" ? "heating" : clim === "cool" ? "cooling" : "off", friendly_name: "Living room thermostat" });
  if (temp != null && !clim) add("sensor.living_temperature", temp, { device_class: "temperature", unit_of_measurement: "°C", friendly_name: "Living room temperature" });
  if (hum != null) add("sensor.living_humidity", hum, { device_class: "humidity", unit_of_measurement: "%", friendly_name: "Living room humidity" });
  if (power != null) add("sensor.tv_power", power, { device_class: "power", unit_of_measurement: "W", friendly_name: "TV power" });
  if (media) add("media_player.tv", media, { friendly_name: "TV" });
  // Things the card must leave out: another room, a hidden entity and a configuration one.
  add("light.kitchen", "on", { friendly_name: "Kitchen light" }, 60, "kitchen");
  add("light.hidden", "on", { friendly_name: "Hidden light" }, 60, "living", { hidden: true });
  add("sensor.living_signal", -60, { device_class: "signal_strength", friendly_name: "Signal" }, 60, "living", { entity_category: "diagnostic" });
  for (const [id, [state, attributes, ago]] of Object.entries(other)) add(id, state, attributes, ago);
  window.__calls = [];
  window.__card.hass = { ...base, states, entities, devices: {},
    areas: { living: { area_id: "living", name: "Living room" }, kitchen: { area_id: "kitchen", name: "Kitchen" } },
    callService: async (d, s, data) => window.__calls.push([d, s, data]),
  };
  window.__card.setConfig({ area: "living", ...config });
}, { lights, pres, motion, win, clim, temp, hum, power, media, other, config, NOW });
const card = (page) => page.locator("room-wow-card");
const note = (page) => card(page).locator(".note b");

test.describe("room card", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(NOW);
    await openCard(page, { card: "room-wow-card", lang: "en" });
  });

  test("it finds everything in the area on its own, and names it without the room in front", async ({ page }) => {
    await room(page, { lights: [["Living room lamp", true, { rgb_color: [255, 120, 40] }], ["Living room ceiling", false]], pres: 30, temp: 21.4, hum: 48, power: 140 });
    await expect(card(page).locator(".tt")).toHaveText("Living room");
    await expect(card(page).locator(".big")).toHaveText("21.4°C");
    await expect(card(page).locator(".sm")).toHaveText("48 % humidity · 140 W in use");
    await expect(note(page)).toHaveText("Someone is here · 1 light on");
    // Only this room's lights, and neither the hidden one nor the kitchen's.
    await expect(card(page).locator(".sw")).toHaveText(["Lamp", "Ceiling"]);
    await expect(card(page).locator(".sw").first()).toHaveAttribute("aria-pressed", "true");
    await expect(card(page).locator(".sw").first()).toHaveAttribute("aria-label", "Lamp, on");
    // The drawing: someone on the sofa, one lamp glowing with its colour, the other off, the third gone.
    await expect(card(page).locator("ha-card")).toHaveClass(/\bocc\b/);
    await expect(card(page).locator("ha-card")).toHaveClass(/\blit\b/);
    const lamps = await card(page).locator(".lamp").evaluateAll((g) => g.map((x) => [x.classList.contains("on"), x.style.display, x.style.getPropertyValue("--c")]));
    expect(lamps).toEqual([[true, "", "255,120,40"], [false, "", "255,214,150"], [false, "none", ""]]);
  });

  test("a tap on a lamp switches it, and does not open the room", async ({ page }) => {
    await room(page, { lights: [["Living room lamp", false]], pres: 5 });
    await card(page).locator(".sw").click();
    expect(await page.evaluate(() => window.__calls)).toEqual([["light", "toggle", { entity_id: "light.l0" }]]);
    await expect(page.locator("wow-sheet")).toHaveCount(0);
  });

  test("lights on and nobody here: it says so after a quarter of an hour, not before", async ({ page }) => {
    await room(page, { lights: [["Lamp", true], ["Ceiling", true]], pres: -10 });
    await expect(note(page)).toHaveText("Empty for 10 min · 2 lights on");
    await room(page, { lights: [["Lamp", true], ["Ceiling", true]], pres: -25 });
    await expect(note(page)).toHaveText("2 lights on and nobody here");
    await expect(card(page).locator(".note span")).toHaveText("Nobody has been here for 25 min.");
    await expect(card(page).locator(".note")).toHaveClass(/warn/);
  });

  test("a motion sensor counts as someone for 10 minutes after it settles", async ({ page }) => {
    await room(page, { lights: [["Lamp", true]], motion: -6 });
    await expect(note(page)).toHaveText("Someone is here · 1 light on");
    await room(page, { lights: [["Lamp", true]], motion: -40 });
    await expect(note(page)).toHaveText("A light on and nobody here");
    await expect(card(page).locator(".note span")).toHaveText("Nobody has been here for 30 min.");
  });

  test("a presence sensor wins over motion: someone sitting still is still there", async ({ page }) => {
    await room(page, { lights: [["Lamp", true]], pres: 50, motion: -40 });
    await expect(note(page)).toHaveText("Someone is here · 1 light on");
  });

  test("the window open with the heating on: a warning, the panes open and the radiator warm", async ({ page }) => {
    await room(page, { lights: [["Lamp", false]], win: 12, clim: "heat", temp: 19.5 });
    await expect(note(page)).toHaveText("Window open with the heating on");
    await expect(card(page).locator(".note span")).toHaveText("Open for 12 min. Close it, or turn the climate down while you air the room.");
    await expect(card(page).locator(".chip")).toHaveText("Heating to 22°");
    await expect(card(page).locator(".big")).toHaveText("19.5°C");
    await expect(card(page).locator("ha-card")).toHaveClass(/\bopen\b.*\bheat\b|\bheat\b.*\bopen\b/);
    await expect(card(page).locator(".tag")).toHaveText(["Window"]);
  });

  test("the window open with the climate off: just how long it has been open", async ({ page }) => {
    await room(page, { lights: [["Lamp", false]], pres: 10, win: 45, clim: "off" });
    await expect(note(page)).toHaveText("Someone is here · Lights off");
    await expect(card(page).locator(".note span")).toHaveText("Window open for 45 min");
    await expect(card(page).locator(".chip")).toBeHidden();
  });

  test("a light group whose lamps are here too is left out", async ({ page }) => {
    await room(page, { lights: [["Lamp", true], ["Ceiling", true]], other: { "light.all": ["on", { friendly_name: "Living room lights", entity_id: ["light.l0", "light.l1"] }, 5] } });
    await expect(card(page).locator(".sw")).toHaveText(["Lamp", "Ceiling"]);
  });

  test("music playing and no temperature: the lights lead", async ({ page }) => {
    await room(page, { lights: [["Lamp", true], ["Ceiling", false], ["Reading lamp", false]], media: "playing" });
    await expect(card(page).locator(".big")).toHaveText("1/ 3");
    await expect(note(page)).toHaveText("1 light on · Playing");
  });

  test("no area, an unknown one and an empty one each say what to do", async ({ page }) => {
    await page.evaluate(() => window.__card.setConfig({}));
    await expect(card(page).locator(".tt")).toHaveText("Choose a room");
    await room(page, { config: { area: "attic" } });
    await expect(card(page).locator(".tt")).toHaveText("Area not found: attic");
    await page.evaluate(() => { const h = window.__card._hass; window.__card.hass = { ...h, areas: { ...h.areas, garage: { area_id: "garage", name: "Garage" } } }; window.__card.setConfig({ area: "garage" }); });
    await expect(card(page).locator(".tt")).toHaveText("Garage");
    await expect(card(page).locator(".big")).toHaveText("Nothing in this room yet");
  });

  test("the area can be given by its name", async ({ page }) => {
    await room(page, { lights: [["Lamp", true]], config: { area: "living room" } });
    await expect(card(page).locator(".sw")).toHaveText(["Lamp"]);
  });

  test("formats: a row keeps the temperature and the room's state in one line", async ({ page }) => {
    await room(page, { lights: [["Lamp", true]], pres: -25, temp: 21, config: { layout: "row" } });
    await expect(card(page).locator("ha-card")).toHaveClass(/f-row/);
    await expect(card(page).locator(".adv")).toHaveText("Lights on, nobody here");
    await expect(card(page).locator(".big")).toBeVisible();
    for (const x of [".note", ".ctl", ".sm"]) await expect(card(page).locator(x)).toBeHidden();
    expect(await page.evaluate(() => window.__card.getGridOptions())).toEqual({ columns: 6, rows: 1, min_columns: 3, min_rows: 1 });
  });

  test("formats: on automatic, the size given on the dashboard picks the format", async ({ page }) => {
    const fmt = async (grid_options) => {
      await room(page, { lights: [["Lamp", true]], temp: 21, config: grid_options ? { grid_options } : {} });
      return (await card(page).locator("ha-card").getAttribute("class")).match(/f-(\w+)/)[1];
    };
    expect(await fmt(null)).toBe("full");
    expect(await fmt({ columns: 6, rows: 1 })).toBe("row");
    expect(await fmt({ columns: 6, rows: 2 })).toBe("compact");
    expect(await fmt({ columns: 12, rows: 2 })).toBe("wide");
    expect(await fmt({ columns: 6, rows: 3 })).toBe("tile");
  });

  for (const layout of ["row", "compact", "tile", "wide", "full"]) for (const theme of ["dark", "light"]) {
    test(`format ${layout} (${theme}): nothing overflows and it passes axe`, async ({ page }) => {
      await openCard(page, { card: "room-wow-card", lang: "en", theme });
      await room(page, { lights: [["Living room lamp", true, { rgb_color: [255, 150, 60] }], ["Living room ceiling", false], ["Reading lamp", true]], pres: -25, win: 50, temp: 21.4, hum: 48, power: 140, config: { layout } });
      const grid = await page.evaluate(() => window.__card.getGridOptions());
      if (typeof grid.rows === "number") await page.evaluate(({ rows, columns }) => { const s = document.getElementById("slot"); s.style.width = `${columns === 12 ? 560 : 300}px`; s.style.height = `${rows * 56 + (rows - 1) * 8}px`; window.__card.style.height = "100%"; }, grid);
      await page.waitForTimeout(300);
      const over = await card(page).evaluate((c) => {
        const box = c.shadowRoot.querySelector("ha-card").getBoundingClientRect();
        return [...c.shadowRoot.querySelectorAll(".tt,.big,.adv,.note,.sw")].filter((e) => e.offsetParent && e.getBoundingClientRect().bottom > box.bottom + 1).map((e) => e.className);
      });
      expect(over).toEqual([]);
      const r = await new AxeBuilder({ page }).include("room-wow-card").analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
    });
  }

  test("in Spanish", async ({ page }) => {
    await openCard(page, { card: "room-wow-card", lang: "es" });
    await room(page, { lights: [["Lámpara del salón", true], ["Techo", true]], pres: -25 }); // lang-allow: Spanish names on purpose
    await expect(note(page)).toHaveText("2 luces encendidas y no hay nadie");
    await expect(card(page).locator(".note span")).toHaveText("No hay nadie desde hace 25 min.");
  });
});

test.describe("room fullscreen view", () => {
  for (const theme of ["dark", "light"]) test(`a tap opens the day: presence, every light, the window and the temperature (${theme})`, async ({ page }) => {
    await page.clock.setFixedTime(NOW);
    await openCard(page, { card: "room-wow-card", lang: "en", theme });
    await room(page, { lights: [["Living room lamp", true, { rgb_color: [255, 150, 60] }], ["Living room ceiling", false]], pres: 40, win: 600, temp: 21.4, hum: 48, power: 140 });
    await page.evaluate((NOW) => {
      // Someone 18:00–21:00; the lamp 17:00–21:00 (an hour with nobody), the ceiling 19:00–20:00, the window 10:00–10:30.
      const d = new Date(NOW); d.setHours(0, 0, 0, 0);
      const at = (h, s) => ({ s, lu: (d.getTime() + h * 3600e3) / 1000 });
      const temp = [], hum = [];
      for (let h = 0; h <= 21; h += 0.5) { temp.push(at(h, String((19 + 2.4 * Math.sin((h / 24) * Math.PI)).toFixed(1)))); hum.push(at(h, String(46 + Math.round(4 * Math.cos(h / 4))))); }
      const by = {
        "binary_sensor.living_presence": [at(-3, "off"), at(18, "on")],
        "light.l0": [at(-3, "off"), at(17, "on")],
        "light.l1": [at(-3, "off"), at(19, "on"), at(20, "off")],
        "binary_sensor.living_window": [at(-3, "off"), at(10, "on"), at(10.5, "off")],
        "sensor.living_temperature": temp, "sensor.living_humidity": hum,
        "sensor.tv_power": [at(-3, "0"), at(18, "140")],
      };
      const h = window.__card._hass, base = h.callWS;
      window.__card.hass = { ...h, callWS: async (m) => (m.type === "history/history_during_period" ? Object.fromEntries(m.entity_ids.map((id) => [id, by[id] || []])) : base(m)) };
    }, NOW);
    const text = await checkSheet(page, "room-wow-card", { name: "room", theme, charts: 3 });
    expect(text).toContain("Someone was here for 3 h.");
    expect(text).toContain("The lights were on for 4 h, 1 h of it with nobody here.");
    expect(text).toContain("The windows were open for 30 min.");
    expect(text).toMatch(/0\.42 kWh/);
    expect(text).toMatch(/right now/i);
  });
});
