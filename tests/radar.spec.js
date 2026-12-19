import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openCard } from "./helpers.js";

/* Radar · maintenance (preset: care): low batteries, devices offline, updates and problems, found by itself. */
const H = 3600e3;

/* Replaces the page's states with a house: `bats` battery levels, plus what each test adds. */
const house = (page, opts) => page.evaluate(({ bats, extra, history }) => {
  const base = window.__hass, now = Date.now(), iso = (t) => new Date(t).toISOString(), H = 3600e3;
  const states = {}, entities = {}, devices = {}, areas = { bath: { area_id: "bath", name: "Bathroom" }, kitchen: { area_id: "kitchen", name: "Kitchen" }, hall: { area_id: "hall", name: "Hall" } };
  const add = (id, state, attributes, reg = {}, ago = H) => {
    states[id] = { entity_id: id, state, attributes, last_changed: iso(now - ago), last_updated: iso(now - ago) };
    entities[id] = { entity_id: id, ...reg };
  };
  bats.forEach((v, i) => add(`sensor.sensor_${i}_battery`, String(v), { friendly_name: `Sensor ${i} Battery`, device_class: "battery", unit_of_measurement: "%" }, { entity_category: "diagnostic", device_id: `d${i}`, area_id: i === 0 ? "bath" : null }));
  (extra || []).forEach(([id, state, attributes, reg, ago]) => add(id, state, attributes, reg, ago));
  for (const r of Object.values(entities)) if (r.device_id && !devices[r.device_id]) devices[r.device_id] = { id: r.device_id, name: `Device ${r.device_id}` };
  window.__calls = [];
  window.__card.hass = { ...base, states, entities, devices, areas,
    callService: async (d, s, data) => { window.__calls.push([d, s, data]); },
    callWS: async (m) => {
      if (m.type === "history/history_during_period") {
        const o = {};
        // a battery losing `history` points a day over the last week
        m.entity_ids.forEach((id) => { const v = Number(states[id].state); o[id] = Array.from({ length: 8 }, (_, d) => ({ s: String(v + (7 - d) * (history || 0)), lu: (now - (7 - d) * 864e5) / 1000 })); });
        return o;
      }
      return base.callWS(m);
    } };
}, { bats: [], extra: [], history: 0, ...opts });
const card = (page) => page.locator("radar-wow-card");
const rows = (page) => card(page).locator(".row");

test.describe("radar · maintenance", () => {
  test.beforeEach(async ({ page }) => {
    await openCard(page, { card: "radar-wow-card", lang: "en" });
    await page.evaluate(() => window.__card.setConfig({ preset: "care" }));
  });

  test("all good: it says how many batteries it watches and the lowest, diagnostic ones included", async ({ page }) => {
    await house(page, { bats: [88, 41, 67] });
    await expect(card(page).locator(".tt")).toHaveText("Maintenance");
    await expect(card(page).locator(".sm")).toHaveText("All good · 3 batteries watched, the lowest at 41 %");
    await expect(rows(page)).toHaveCount(0);
  });

  test("the most urgent first: problem, device offline, low battery, update", async ({ page }) => {
    await house(page, { bats: [12, 80], extra: [
      ["update.zigbee2mqtt", "on", { friendly_name: "Zigbee2MQTT update", title: "Zigbee2MQTT", installed_version: "2.6.0", latest_version: "2.7.1", supported_features: 1 }],
      ["binary_sensor.boiler_problem", "on", { friendly_name: "Boiler Problem", device_class: "problem" }],
      ["sensor.hall_temperature", "unavailable", { friendly_name: "Hall temperature" }, { device_id: "hall" }, 3 * H],
      ["sensor.porch_temperature", "unavailable", { friendly_name: "Porch temperature" }, { device_id: "porch" }, 5 * 60e3],
    ] });
    await expect(card(page).locator(".sm")).toHaveText("1 problem · 1 device offline · 1 low battery · 1 update");
    await expect(rows(page).locator(".rn")).toHaveText(["Boiler Problem", "Device hall", "Sensor 0", "Zigbee2MQTT"]);
    // a device offline for only a few minutes is not listed yet
    await expect(rows(page).filter({ hasText: "porch" })).toHaveCount(0);
    await expect(rows(page).nth(2).locator(".rv")).toHaveText("12%");
    await expect(rows(page).nth(3).locator(".rs")).toHaveText("2.6.0 → 2.7.1");
    await expect(card(page).locator(".big")).toHaveText("4");
  });

  test("it says when a low battery runs out, from its last week", async ({ page }) => {
    await house(page, { bats: [12], history: 1 });
    await expect(rows(page).first().locator(".rs")).toHaveText("Bathroom · runs out in ~12 days");
  });

  test("the install button installs the update", async ({ page }) => {
    await house(page, { extra: [["update.zigbee2mqtt", "on", { friendly_name: "Zigbee2MQTT update", title: "Zigbee2MQTT", installed_version: "2.6.0", latest_version: "2.7.1", supported_features: 1 }]] });
    const b = rows(page).first().locator("button.ro");
    await expect(b).toHaveAccessibleName("Install the update for Zigbee2MQTT");
    await b.click();
    expect(await page.evaluate(() => window.__calls)).toEqual([["update", "install", { entity_id: "update.zigbee2mqtt" }]]);
  });

  test("the threshold is set in the card", async ({ page }) => {
    await page.evaluate(() => window.__card.setConfig({ preset: "care", battery_low: 50 }));
    await house(page, { bats: [45, 80] });
    await expect(card(page).locator(".sm")).toHaveText("1 low battery");
  });

  test("it passes axe", async ({ page }) => {
    await house(page, { bats: [8], extra: [["update.core", "on", { friendly_name: "Core update", title: "Home Assistant Core", installed_version: "2026.12.2", latest_version: "2026.12.3", supported_features: 1 }]] });
    await expect(rows(page)).toHaveCount(2);
    const r = await new AxeBuilder({ page }).include("radar-wow-card").analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(" | ")}`)).toEqual([]);
  });
});

/* Radar · safety (preset: safety): smoke, CO, gas, heat, glass break and tampering. */
test.describe("radar · safety", () => {
  const det = (id, dc, state, area, ago) => [id, state, { friendly_name: id.split(".")[1].replace(/_/g, " "), device_class: dc }, area ? { area_id: area } : {}, ago];
  test.beforeEach(async ({ page }) => {
    await openCard(page, { card: "radar-wow-card", lang: "en" });
    await page.evaluate(() => window.__card.setConfig({ preset: "safety" }));
  });

  test("all safe: it says how many detectors are watching", async ({ page }) => {
    await house(page, { extra: [det("binary_sensor.kitchen_smoke", "smoke", "off"), det("binary_sensor.boiler_co", "carbon_monoxide", "off"), det("binary_sensor.door_contact", "door", "on")] });
    await expect(card(page).locator(".tt")).toHaveText("Safety");
    await expect(card(page).locator(".sm")).toHaveText("All safe · 2 detectors watching");
    await expect(rows(page)).toHaveCount(0);
  });

  test("the most serious first, as an alarm, and where", async ({ page }) => {
    await house(page, { extra: [
      det("binary_sensor.window_tamper", "tamper", "on", "hall", 5 * 3600e3),
      det("binary_sensor.kitchen_smoke", "smoke", "on", "kitchen", 60e3),
      det("binary_sensor.boiler_co", "carbon_monoxide", "on", null, 120e3),
    ] });
    await expect(card(page).locator(".sm")).toHaveText("Smoke! Kitchen");
    await expect(rows(page).locator(".rv")).toHaveText(["Smoke", "CO", "Tampered"]);
    await expect(card(page).locator("ha-card")).toHaveClass(/alarm/);
    // tampering is a warning, not an alarm
    await expect(rows(page).nth(2)).not.toHaveClass(/\bal\b/);
  });

  test("tampering alone is a warning", async ({ page }) => {
    await house(page, { extra: [det("binary_sensor.window_tamper", "tamper", "on", "hall")] });
    await expect(card(page).locator(".sm")).toHaveText("Tampered! Hall");
    await expect(card(page).locator("ha-card")).not.toHaveClass(/alarm/);
  });

  test("a detector that stops answering is listed", async ({ page }) => {
    await house(page, { extra: [det("binary_sensor.kitchen_smoke", "smoke", "unavailable")] });
    await expect(rows(page).locator(".rv")).toHaveText(["Offline"]);
  });

  test("it passes axe with an alarm", async ({ page }) => {
    await house(page, { extra: [det("binary_sensor.kitchen_smoke", "smoke", "on"), det("binary_sensor.window_tamper", "tamper", "on")] });
    await expect(rows(page)).toHaveCount(2);
    const r = await new AxeBuilder({ page }).include("radar-wow-card").analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(" | ")}`)).toEqual([]);
  });
});
