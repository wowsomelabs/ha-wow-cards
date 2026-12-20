import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openCard, checkSheet } from "./helpers.js";

/* Water WOW Card: leak sensors found by themselves, the main valve and the last leak. */
const H = 3600e3, D = 864e5;

/* Replaces the page's states with a house: sensors [id, state, area, msAgo, battery], extra entities
 * [id, state, attributes, msAgo, context, device name], and history rows. Records every service call. */
const house = (page, { sensors = [], extra = [], history = {} } = {}) => page.evaluate(({ sensors, extra, history }) => {
  const base = window.__hass, now = Date.now(), iso = (t) => new Date(t).toISOString();
  const states = {}, entities = {}, devices = {}, areas = { bath: { area_id: "bath", name: "Bathroom" }, kitchen: { area_id: "kitchen", name: "Kitchen" }, laundry: { area_id: "laundry", name: "Laundry" } };
  const add = (id, state, attributes, reg, ago, context) => {
    states[id] = { entity_id: id, state, attributes, last_changed: iso(now - ago), last_updated: iso(now - ago), ...(context ? { context } : {}) };
    entities[id] = { entity_id: id, ...reg };
  };
  sensors.forEach(([id, state, area, ago = 3600e3, bat], i) => {
    const dev = `dev${i}`;
    devices[dev] = { id: dev, name: id, area_id: area };
    add(id, state, { friendly_name: `${id.split(".")[1].replace(/_/g, " ")} leak`, device_class: "moisture" }, { device_id: dev }, ago);
    if (bat != null) add(`sensor.${id.split(".")[1]}_battery`, String(bat), { device_class: "battery", unit_of_measurement: "%" }, { device_id: dev }, ago);
  });
  extra.forEach(([id, state, attributes, ago = 3600e3, context, devName], i) => {
    const dev = `x${i}`;
    if (devName) devices[dev] = { id: dev, name: devName };
    add(id, state, attributes, devName ? { device_id: dev } : {}, ago, context);
  });
  window.__calls = [];
  window.__card.hass = { ...base, states, entities, devices, areas,
    callService: async (d, s, data) => { window.__calls.push([d, s, data.entity_id]); },
    callWS: async (m) => (m.type === "history/history_during_period" ? Object.fromEntries(Object.entries(history).map(([id, rows]) => [id, rows.map(([s, ago]) => ({ s, lu: (now - ago) / 1000 }))])) : base.callWS(m)),
  };
}, { sensors, extra, history });
const card = (page) => page.locator("water-wow-card");
const chips = (page) => card(page).locator(".chip");
const act = (page) => card(page).locator(".act");
const calls = (page) => page.evaluate(() => window.__calls);
const MAIN = ["valve.main_water", "open", { friendly_name: "Main water valve", device_class: "water" }];

test.describe("water card", () => {
  test.beforeEach(async ({ page }) => {
    await openCard(page, { card: "water-wow-card", lang: "en" });
  });

  test("calm: a drop, how many sensors watch, where they are, and the open valve", async ({ page }) => {
    await house(page, { sensors: [["binary_sensor.bathroom", "off", "bath"], ["binary_sensor.sink", "off", "kitchen"]], extra: [MAIN] });
    await expect(card(page).locator(".tt")).toHaveText("Water leaks");
    await expect(card(page).locator(".sm")).toHaveText("All dry · 2 sensors watching");
    await expect(card(page).locator("ha-card")).toHaveClass(/calm/);
    await expect(chips(page).locator("b")).toHaveText(["Bathroom", "Kitchen"]);
    await expect(chips(page).locator("span")).toHaveText(["Dry", "Dry"]);
    await expect(card(page).locator(".vn")).toHaveText("Main water valveOpen");
    await expect(act(page)).toHaveText("Close");
  });

  test("a leak says where, since when, and one tap closes the water", async ({ page }) => {
    await house(page, { sensors: [["binary_sensor.sink", "off", "kitchen"], ["binary_sensor.bathroom", "on", "bath", 3 * 60e3]], extra: [MAIN] });
    await expect(card(page).locator("ha-card")).toHaveClass(/alarm/);
    await expect(card(page).locator(".tt")).toHaveText("Water in Bathroom!");
    await expect(card(page).locator(".sm")).toHaveText(/^Since .+ · 3 min$/);
    await expect(card(page).locator(".tip")).toHaveText("Close the water and unplug anything near it.");
    await expect(chips(page).locator("span")).toHaveText(["Wet", "Dry"]);
    await expect(act(page)).toHaveText("Close the water");
    await act(page).click();
    expect(await calls(page)).toEqual([["valve", "close_valve", "valve.main_water"]]);
    await expect(card(page).locator(".vn span")).toHaveText("Closing…");
  });

  test("closed by an automation during the leak: it says so, and opening needs a hold", async ({ page }) => {
    await house(page, {
      sensors: [["binary_sensor.bathroom", "on", "bath", 5 * 60e3]],
      extra: [["valve.main_water", "closed", { friendly_name: "Main water valve", device_class: "water" }, 4 * 60e3, { id: "c1", user_id: null, parent_id: "a1" }]],
    });
    await expect(card(page).locator(".tip")).toHaveText("The water is off. Dry the area and find where it comes from.");
    await expect(card(page).locator(".vn span")).toHaveText(/^Closed by itself at .+, on detecting water$/);
    await expect(act(page)).toHaveText("Hold to open");
    // a quick tap does nothing
    await act(page).click();
    expect(await calls(page)).toEqual([]);
    // holding it opens the water
    const box = await act(page).boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(900);
    await page.mouse.up();
    expect(await calls(page)).toEqual([["valve", "open_valve", "valve.main_water"]]);
  });

  test("from the keyboard, Enter opens the closed valve at once", async ({ page }) => {
    await house(page, { sensors: [["binary_sensor.bathroom", "off", "bath"]], extra: [["valve.main_water", "closed", { friendly_name: "Main water valve", device_class: "water" }, H, { id: "c1", user_id: "u1" }]] });
    await expect(card(page).locator(".vn span")).toHaveText(/^Closed since /);
    await act(page).focus();
    await page.keyboard.press("Enter");
    expect(await calls(page)).toEqual([["valve", "open_valve", "valve.main_water"]]);
  });

  test("a switch valve, inverted when asked", async ({ page }) => {
    await page.evaluate(() => window.__card.setConfig({ valve: "switch.shutoff", invert_valve: true }));
    await house(page, { sensors: [["binary_sensor.bathroom", "on", "bath"]], extra: [["switch.shutoff", "off", { friendly_name: "Shutoff" }]] });
    await expect(act(page)).toHaveText("Close the water");
    await act(page).click();
    expect(await calls(page)).toEqual([["switch", "turn_on", "switch.shutoff"]]);
  });

  test("an irrigation valve is never taken for the main one; with no valve the tip says to close it by hand", async ({ page }) => {
    await house(page, {
      sensors: [["binary_sensor.bathroom", "on", "bath"]],
      extra: [["valve.front_garden", "open", { friendly_name: "Front garden", device_class: "water" }], ["valve.zone_2", "open", { friendly_name: "Zone 2", device_class: "water" }, H, null, "Irrigation controller"]],
    });
    await expect(card(page).locator(".vl")).toBeHidden();
    await expect(card(page).locator(".tip")).toHaveText("Close the main water valve and unplug anything near the water.");
  });

  test("a valve switch named like one is found by itself", async ({ page }) => {
    await house(page, { sensors: [["binary_sensor.bathroom", "off", "bath"]], extra: [["switch.relay_1", "on", { friendly_name: "Relay 1" }, H, null, "Water valve controller"], ["switch.lamp", "on", { friendly_name: "Lamp" }]] });
    await expect(card(page).locator(".vn b")).toHaveText("Relay 1");
    await act(page).click();
    expect(await calls(page)).toEqual([["switch", "turn_off", "switch.relay_1"]]);
  });

  test("the last leak in the history shows under the sensors", async ({ page }) => {
    await house(page, { sensors: [["binary_sensor.bathroom", "off", "bath"], ["binary_sensor.washer", "off", "laundry"]], history: { "binary_sensor.washer": [["off", 9 * D], ["on", 3 * D], ["off", 3 * D - H]] } });
    await expect(card(page).locator(".ft")).toHaveText("Last leak: Laundry · 3 days ago");
  });

  test("a low battery or a sensor offline asks for attention", async ({ page }) => {
    await house(page, { sensors: [["binary_sensor.bathroom", "off", "bath", H, 7], ["binary_sensor.sink", "unavailable", "kitchen"]] });
    await expect(card(page).locator("ha-card")).toHaveClass(/attn/);
    await expect(card(page).locator(".sm")).toHaveText("2 sensors need attention");
    await expect(chips(page).locator("span")).toHaveText(["Battery 7 %", "Offline"]);
  });

  test("no sensors: it explains they appear by themselves", async ({ page }) => {
    await house(page, {});
    await expect(card(page).locator(".tt")).toHaveText("No water sensors yet");
    await expect(chips(page)).toHaveCount(0);
  });

  test("tapping a sensor or the valve opens its details", async ({ page }) => {
    await house(page, { sensors: [["binary_sensor.bathroom", "off", "bath"]], extra: [MAIN] });
    const ids = await page.evaluate(() => { const got = []; window.__card.addEventListener("hass-more-info", (e) => got.push(e.detail.entityId)); window.__got = got; return got; });
    expect(ids).toEqual([]);
    await chips(page).first().click();
    await card(page).locator(".vn").click();
    expect(await page.evaluate(() => window.__got)).toEqual(["binary_sensor.bathroom", "valve.main_water"]);
  });

  for (const theme of ["dark", "light"]) {
    test(`passes axe during a leak and with the valve closed (${theme})`, async ({ page }) => {
      await page.evaluate((theme) => window.__card.setConfig({ theme, animations: false }), theme);
      await house(page, { sensors: [["binary_sensor.bathroom", "on", "bath"], ["binary_sensor.sink", "off", "kitchen", H, 9]], extra: [MAIN] });
      let r = await new AxeBuilder({ page }).include("water-wow-card").analyze();
      expect(r.violations.map((v) => v.id)).toEqual([]);
      await house(page, { sensors: [["binary_sensor.bathroom", "off", "bath"]], extra: [["valve.main_water", "closed", { friendly_name: "Main water valve", device_class: "water" }]] });
      r = await new AxeBuilder({ page }).include("water-wow-card").analyze();
      expect(r.violations.map((v) => v.id)).toEqual([]);
    });
  }

test.describe("water card · formats", () => {
  test.beforeEach(async ({ page }) => { await openCard(page, { card: "water-wow-card", lang: "en" }); });

  test("a row: the state and the valve button; a leak keeps the button and the place", async ({ page }) => {
    await house(page, { sensors: [["binary_sensor.bathroom", "off", "bath"]], extra: [MAIN] });
    await page.evaluate(() => window.__card.setConfig({ layout: "row" }));
    await expect(card(page).locator("ha-card")).toHaveClass(/f-row/);
    await expect(act(page)).toBeVisible();
    for (const x of [".grid", ".vn", ".ft"]) await expect(card(page).locator(x)).toBeHidden();
    await house(page, { sensors: [["binary_sensor.bathroom", "on", "bath", 3 * 60e3]], extra: [MAIN] });
    await expect(card(page).locator(".tt")).toHaveText("Water in Bathroom!");
    await expect(act(page)).toBeVisible();
  });

  test("compact on the grid: the valve without the sensors; wide: the sensors beside it", async ({ page }) => {
    await house(page, { sensors: [["binary_sensor.bathroom", "off", "bath"], ["binary_sensor.sink", "off", "kitchen"]], extra: [MAIN] });
    await page.evaluate(() => window.__card.setConfig({ grid_options: { columns: 6, rows: 2 } }));
    await expect(card(page).locator("ha-card")).toHaveClass(/f-compact/);
    await expect(card(page).locator(".grid")).toBeHidden();
    await expect(act(page)).toBeVisible();
    await page.evaluate(() => window.__card.setConfig({ grid_options: { columns: 12, rows: 2 } }));
    await expect(card(page).locator("ha-card")).toHaveClass(/f-wide/);
    await expect(chips(page)).toHaveCount(2);
    await expect(chips(page).first()).toBeVisible();
  });
});
});

test.describe("water fullscreen view", () => {
  for (const theme of ["dark", "light"]) test(`a tap opens the month: when each sensor got wet and the valve closed (${theme})`, async ({ page }) => {
    await openCard(page, { card: "water-wow-card", lang: "en", theme });
    await house(page, {
      sensors: [["binary_sensor.kitchen_leak", "off", "kitchen"], ["binary_sensor.bath_leak", "off", "bath"], ["binary_sensor.laundry_leak", "off", "laundry"]],
      extra: [MAIN],
      history: {
        "binary_sensor.kitchen_leak": [["off", 30 * D], ["on", 3 * D], ["off", 3 * D - 20 * 60e3]],
        "binary_sensor.bath_leak": [["off", 30 * D], ["unavailable", 12 * D], ["off", 11 * D]],
        "binary_sensor.laundry_leak": [["off", 30 * D]],
        "valve.main_water": [["open", 30 * D], ["closed", 3 * D - 60e3], ["open", 3 * D - H]],
      },
    });
    const text = await checkSheet(page, "water-wow-card", { name: "water", theme });
    expect(text).toContain("One leak in the last 30 days");
    expect(text).toContain("The main valve closed once");
    expect(text).toContain("One sensor was offline for a while");
  });
});
