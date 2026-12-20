import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openCard, checkSheet } from "./helpers.js";

/* Safety WOW Card: smoke, CO, gas and heat detectors, found by themselves. */
const H = 3600e3;

/* Replaces the page's states with a house of detectors: [id, state, device_class, area, msAgo, battery]. */
const house = (page, dets, country = "ES") => page.evaluate(({ dets, country }) => {
  const base = window.__hass, now = Date.now(), iso = (t) => new Date(t).toISOString();
  const states = {}, entities = {}, devices = {}, areas = { kitchen: { area_id: "kitchen", name: "Kitchen" }, hall: { area_id: "hall", name: "Hall" }, boiler: { area_id: "boiler", name: "Boiler room" } };
  const add = (id, state, attributes, reg, ago) => {
    states[id] = { entity_id: id, state, attributes, last_changed: iso(now - ago), last_updated: iso(now - ago) };
    entities[id] = { entity_id: id, ...reg };
  };
  add("binary_sensor.front_door", "on", { friendly_name: "Front door", device_class: "door" }, {}, 60e3);
  dets.forEach(([id, state, dc, area, ago = 3600e3, bat], i) => {
    const dev = `dev${i}`;
    devices[dev] = { id: dev, name: id, area_id: area };
    add(id, state, { friendly_name: id.split(".")[1].replace(/_/g, " "), device_class: dc }, { device_id: dev }, ago);
    if (bat != null) add(`sensor.${id.split(".")[1]}_battery`, String(bat), { device_class: "battery", unit_of_measurement: "%" }, { device_id: dev, entity_category: "diagnostic" }, ago);
  });
  window.__card.hass = { ...base, states, entities, devices, areas, config: { ...(base.config || {}), country } };
}, { dets, country });
const card = (page) => page.locator("safety-wow-card");
const chips = (page) => card(page).locator(".chip");

test.describe("safety card", () => {
  test.beforeEach(async ({ page }) => {
    await openCard(page, { card: "safety-wow-card", lang: "en" });
  });

  test("calm: a shield, how many detectors are watching and where they are", async ({ page }) => {
    await house(page, [["binary_sensor.kitchen_smoke_detector", "off", "smoke", "kitchen"], ["binary_sensor.boiler_co", "off", "carbon_monoxide", "boiler"]]);
    await expect(card(page).locator(".tt")).toHaveText("Smoke & gas");
    await expect(card(page).locator(".sm")).toHaveText("All safe · 2 detectors watching");
    await expect(card(page).locator("ha-card")).toHaveClass(/calm/);
    await expect(chips(page).locator("b")).toHaveText(["Boiler room", "Kitchen"]);
    await expect(chips(page).locator("span")).toHaveText(["CO", "Smoke"]);
    await expect(card(page).locator(".call")).toBeHidden();
  });

  test("an alarm says what and where, since when, what to do, and calls 112", async ({ page }) => {
    await house(page, [
      ["binary_sensor.hall_smoke", "off", "smoke", "hall"],
      ["binary_sensor.kitchen_smoke", "on", "smoke", "kitchen", 2 * 60e3],
      ["binary_sensor.boiler_co", "on", "carbon_monoxide", "boiler", 60e3],
    ]);
    await expect(card(page).locator("ha-card")).toHaveClass(/alarm/);
    await expect(card(page).locator(".tt")).toHaveText("Smoke in Kitchen!");
    await expect(card(page).locator(".sm")).toHaveText(/^Since .+ · 2 min · and 1 more$/);
    await expect(card(page).locator(".tip")).toHaveText("Get everyone out and close the doors behind you.");
    await expect(card(page).locator(".call")).toHaveAttribute("href", "tel:112");
    await expect(card(page).locator(".call")).toHaveText("Call 112");
    // the most serious kind first, the calm ones last
    await expect(chips(page).locator("b")).toHaveText(["Kitchen", "Boiler room", "Hall"]);
  });

  test("two rooms with smoke are both named; the number follows the country", async ({ page }) => {
    await house(page, [["binary_sensor.kitchen_smoke", "on", "smoke", "kitchen"], ["binary_sensor.hall_smoke", "on", "smoke", "hall", 2 * H]], "US");
    await expect(card(page).locator(".tt")).toHaveText("Smoke in Hall and Kitchen!");
    await expect(card(page).locator(".call")).toHaveText("Call 911");
  });

  test("a low battery or a detector offline asks for attention, without an alarm", async ({ page }) => {
    await house(page, [["binary_sensor.kitchen_smoke", "off", "smoke", "kitchen", H, 9], ["binary_sensor.hall_smoke", "unavailable", "smoke", "hall"], ["binary_sensor.boiler_co", "off", "carbon_monoxide", "boiler", H, 80]]);
    await expect(card(page).locator("ha-card")).toHaveClass(/attn/);
    await expect(card(page).locator(".sm")).toHaveText("2 detectors need attention");
    await expect(chips(page).locator("span")).toHaveText(["Offline", "Battery 9 %", "CO"]);
  });

  test("no detectors: it explains they appear by themselves", async ({ page }) => {
    await house(page, []);
    await expect(card(page).locator(".tt")).toHaveText("No detectors yet");
    await expect(chips(page)).toHaveCount(0);
  });

  test("the button can be hidden, and tapping a detector opens its details", async ({ page }) => {
    await page.evaluate(() => window.__card.setConfig({ emergency_number: "none" }));
    await house(page, [["binary_sensor.kitchen_smoke", "on", "smoke", "kitchen"]]);
    await expect(card(page).locator(".tt")).toHaveText("Smoke in Kitchen!");
    await expect(card(page).locator(".call")).toBeHidden();
    const id = await page.evaluate(() => new Promise((r) => { window.__card.addEventListener("hass-more-info", (e) => r(e.detail.entityId), { once: true }); window.__card.shadowRoot.querySelector(".chip").click(); }));
    expect(id).toBe("binary_sensor.kitchen_smoke");
  });

  test("renaming a room updates the card without any state change", async ({ page }) => {
    await house(page, [["binary_sensor.kitchen_smoke", "off", "smoke", "kitchen"]]);
    await expect(chips(page).locator("b")).toHaveText(["Kitchen"]);
    await page.evaluate(() => { const h = window.__card._hass; window.__card.hass = { ...h, areas: { ...h.areas, kitchen: { area_id: "kitchen", name: "Cooking" } } }; });
    await expect(chips(page).locator("b")).toHaveText(["Cooking"]);
  });

  for (const theme of ["dark", "light"]) {
    test(`it passes axe in an alarm and calm, ${theme}`, async ({ page }) => {
      await openCard(page, { card: "safety-wow-card", lang: "en", theme });
      await house(page, [["binary_sensor.kitchen_smoke", "on", "smoke", "kitchen"], ["binary_sensor.hall_smoke", "off", "smoke", "hall", H, 10]]);
      await expect(chips(page)).toHaveCount(2);
      let r = await new AxeBuilder({ page }).include("safety-wow-card").analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(" | ")}`)).toEqual([]);
      await house(page, [["binary_sensor.kitchen_smoke", "off", "smoke", "kitchen"], ["binary_sensor.hall_smoke", "off", "smoke", "hall", H, 10]]);
      await expect(card(page).locator("ha-card")).toHaveClass(/attn/);
      r = await new AxeBuilder({ page }).include("safety-wow-card").analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(" | ")}`)).toEqual([]);
    });
  }

test.describe("safety card · formats", () => {
  test.beforeEach(async ({ page }) => { await openCard(page, { card: "safety-wow-card", lang: "en" }); });

  test("a row in an alarm: what and where, and the call in one tap", async ({ page }) => {
    await house(page, [["binary_sensor.kitchen_smoke", "on", "smoke", "kitchen"], ["binary_sensor.hall_smoke", "off", "smoke", "hall"]]);
    await page.evaluate(() => window.__card.setConfig({ layout: "row" }));
    await expect(card(page).locator("ha-card")).toHaveClass(/f-row/);
    await expect(card(page).locator(".tt")).toHaveText("Smoke in Kitchen!");
    await expect(card(page).locator(".call")).toBeVisible();
    for (const x of [".grid", ".tip"]) await expect(card(page).locator(x)).toBeHidden();
    expect(await page.evaluate(() => window.__card.getGridOptions())).toEqual({ columns: 6, rows: 1, min_columns: 3, min_rows: 1 });
  });

  test("calm in a compact card: one row of detectors; medium adds the advice in an alarm", async ({ page }) => {
    await house(page, [["binary_sensor.kitchen_smoke", "off", "smoke", "kitchen"], ["binary_sensor.boiler_co", "off", "carbon_monoxide", "boiler"]]);
    await page.evaluate(() => window.__card.setConfig({ layout: "compact" }));
    await expect(chips(page).first()).toBeVisible();
    await house(page, [["binary_sensor.kitchen_smoke", "on", "smoke", "kitchen"]]);
    await page.evaluate(() => window.__card.setConfig({ layout: "tile" }));
    await expect(card(page).locator(".tip")).toBeVisible();
    await expect(card(page).locator(".call")).toBeVisible();
  });
});
});

test.describe("safety fullscreen view", () => {
  const hist = (page, rows) => page.evaluate((rows) => {
    const now = Date.now(), h = window.__card._hass, base = h.callWS;
    window.__card.hass = { ...h, callWS: async (m) => (m.type === "history/history_during_period" ? Object.fromEntries(m.entity_ids.map((id) => [id, (rows[id] || [["off", 40 * 864e5]]).map(([s, ago]) => ({ s, lu: (now - ago) / 1000 }))])) : base(m)) };
  }, rows);
  const dets = [["binary_sensor.kitchen_smoke", "off", "smoke", "kitchen"], ["binary_sensor.boiler_co", "off", "carbon_monoxide", "boiler"], ["binary_sensor.hall_smoke", "off", "smoke", "hall"]];

  for (const theme of ["dark", "light"]) test(`a tap opens the month: each detector and its alarms (${theme})`, async ({ page }) => {
    await openCard(page, { card: "safety-wow-card", lang: "en", theme });
    await house(page, dets);
    await hist(page, { "binary_sensor.kitchen_smoke": [["off", 40 * 864e5], ["on", 5 * 864e5], ["off", 5 * 864e5 - 4 * 60e3], ["on", 2 * 864e5], ["off", 2 * 864e5 - 90e3]] });
    const text = await checkSheet(page, "safety-wow-card", { name: "safety", theme });
    expect(text).toContain("2 alarms in the last 30 days");
    expect(text).toContain("The last one: Kitchen");
    // Smoke and gas in one kitchen: each row says which one it is.
    await house(page, [...dets, ["binary_sensor.kitchen_gas", "off", "gas", "kitchen"]]);
    await hist(page, {});
    expect(await checkSheet(page, "safety-wow-card", { name: "safety-two", theme })).toMatch(/Kitchen · Smoke[\s\S]*Kitchen · Gas|Kitchen · Gas[\s\S]*Kitchen · Smoke/);
  });

  test("a quiet month says so", async ({ page }) => {
    await openCard(page, { card: "safety-wow-card", lang: "en" });
    await house(page, dets);
    await hist(page, {});
    expect(await checkSheet(page, "safety-wow-card", { name: "safety-calm" })).toContain("No detector went off in the last 30 days: all 3 kept watch");
  });
});
