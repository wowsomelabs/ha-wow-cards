import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openCard } from "./helpers.js";

/* The migrator's report: what it does not recognise, and the anonymised summary for an issue. */
const scan = (page) => page.evaluate(() => {
  const base = window.__hass, now = new Date().toISOString();
  const add = (id, state, attributes, reg) => {
    base.states[id] = { entity_id: id, state, attributes, last_changed: now, last_updated: now };
    base.entities = { ...base.entities, [id]: { entity_id: id, device_id: "kitchen-device", area_id: "kitchen", ...reg } };
  };
  add("sensor.kitchen_lux", "612", { friendly_name: "Kitchen light level Smith family", device_class: "illuminance", unit_of_measurement: "lx" }, { platform: "esphome" });
  add("sensor.bedroom_lux", "540", { friendly_name: "Bedroom light level", device_class: "illuminance", unit_of_measurement: "lx" }, { platform: "esphome" });
  add("lock.front_door", "locked", { friendly_name: "Front door 221B" }, { platform: "nuki", translation_key: "lock" });
  const view = { title: "Home", cards: [
    { type: "light", entity: "light.l" },
    { type: "entities", title: "Light levels", entities: ["sensor.kitchen_lux", "sensor.bedroom_lux"] },
    { type: "tile", entity: "lock.front_door" },
    { type: "entities", entities: ["automation.wake_up"] },
  ] };
  window.__card.hass = { ...base, config: { version: "2026.12.2" }, callWS: async (m) => {
    if (m.type === "lovelace/dashboards/list") return [{ url_path: "home-dash", title: "My home", mode: "storage" }];
    if (m.type === "lovelace/config") return { views: [view] };
    return base.callWS(m);
  } };
});
const unk = (page) => page.locator("wow-migrator-card .unk");

test.describe("migrator · what it does not recognise", () => {
  test.beforeEach(async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await openCard(page, { card: "wow-migrator-card", lang: "en" });
    await scan(page);
    await page.locator("wow-migrator-card button[data-a='scan']").click();
    await page.locator("wow-migrator-card details.skips > summary").click();
  });

  test("it lists the kinds it does not recognise, never helpers", async ({ page }) => {
    await expect(page.locator("wow-migrator-card details.skips > summary")).toContainText("3 entities I don't recognise");
    await expect(unk(page).locator("li")).toHaveText(["sensor · illuminance · lx · esphome ×2", "lock · – · – · nuki · lock ×1"]);
  });

  test("the summary says what kind each one is, never names, ids, rooms or values", async ({ page }) => {
    await unk(page).locator("[data-a='unk-copy']").click();
    await expect(page.locator("wow-migrator-card .note.ok")).toContainText("Summary copied");
    await expect(unk(page)).toBeVisible(); // the list stays open
    const txt = await page.evaluate(() => navigator.clipboard.readText());
    expect(txt).toContain("WOW Migrator 1.9.0 · Home Assistant 2026.12.2");
    expect(txt).toContain("Converted: light-wow-card 1");
    expect(txt).toContain("- sensor · illuminance · lx · esphome ×2");
    for (const secret of ["Kitchen", "kitchen", "Smith", "221B", "Front door", "front_door", "612", "My home", "automation"]) expect(txt, secret).not.toContain(secret);
    // the issue link carries the same summary, and only that
    const href = await unk(page).locator("[data-a='unk-issue']").getAttribute("href");
    const u = new URL(href);
    expect(u.origin + u.pathname).toBe("https://github.com/wowsomelabs/ha-wow-cards/issues/new");
    expect(u.searchParams.get("template")).toBe("device.yml");
    expect(u.searchParams.get("summary")).toBe(txt);
  });

  test("the report passes axe", async ({ page }) => {
    await unk(page).locator("details > summary").click();
    await expect(unk(page).locator("pre")).toBeVisible();
    const r = await new AxeBuilder({ page }).include("wow-migrator-card").analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(" | ")}`)).toEqual([]);
  });
});

/* Smoke, CO, gas and heat detectors go to Safety WOW: one card per list, whatever the list is. */
test.describe("migrator · detectors", () => {
  test("a detector tile, a list of detectors and an auto-entities filter become Safety cards", async ({ page }) => {
    await openCard(page, { card: "wow-migrator-card", lang: "en" });
    await page.evaluate(() => {
      const base = window.__hass, now = new Date().toISOString();
      const add = (id, dc, fn) => { base.states[id] = { entity_id: id, state: "off", attributes: { friendly_name: fn, device_class: dc }, last_changed: now, last_updated: now }; };
      add("binary_sensor.kitchen_smoke", "smoke", "Kitchen smoke");
      add("binary_sensor.boiler_co", "carbon_monoxide", "Boiler CO");
      const view = { title: "Home", cards: [
        { type: "tile", entity: "binary_sensor.kitchen_smoke" },
        { type: "entities", title: "Detectors", entities: ["binary_sensor.kitchen_smoke", "binary_sensor.boiler_co"] },
        { type: "custom:auto-entities", card: { type: "entities", title: "Smoke" }, filter: { include: [{ domain: "binary_sensor", attributes: { device_class: "smoke" } }] } },
      ] };
      window.__card.hass = { ...base, config: { version: "2026.12.2" }, callWS: async (m) => {
        if (m.type === "lovelace/dashboards/list") return [{ url_path: "home-dash", title: "My home", mode: "storage" }];
        if (m.type === "lovelace/config") return { views: [view] };
        return base.callWS(m);
      } };
    });
    await page.locator("wow-migrator-card button[data-a='scan']").click();
    const items = () => page.locator("wow-migrator-card").evaluate((e) => e.s.dash.flatMap((d) => d.items.map((it) => ({ cat: it.cat, cards: it.cards }))));
    await expect.poll(async () => (await items()).length).toBe(3);
    expect(await items()).toEqual([
      { cat: "safety", cards: [{ type: "custom:safety-wow-card", entities: ["binary_sensor.kitchen_smoke"] }] },
      { cat: "safety", cards: [{ type: "custom:safety-wow-card", name: "Detectors", entities: ["binary_sensor.kitchen_smoke", "binary_sensor.boiler_co"] }] },
      { cat: "safety", cards: [{ type: "custom:safety-wow-card", name: "Smoke" }] },
    ]);
  });
});

/* Leak sensors go to Water WOW the same way. */
test.describe("migrator · leak sensors", () => {
  test("a leak sensor tile, a list of them and an auto-entities filter become Water cards", async ({ page }) => {
    await openCard(page, { card: "wow-migrator-card", lang: "en" });
    await page.evaluate(() => {
      const base = window.__hass, now = new Date().toISOString();
      const add = (id, fn) => { base.states[id] = { entity_id: id, state: "off", attributes: { friendly_name: fn, device_class: "moisture" }, last_changed: now, last_updated: now }; };
      add("binary_sensor.bathroom_leak", "Bathroom leak");
      add("binary_sensor.sink_leak", "Sink leak");
      const view = { title: "Home", cards: [
        { type: "tile", entity: "binary_sensor.bathroom_leak" },
        { type: "entities", title: "Leaks", entities: ["binary_sensor.bathroom_leak", "binary_sensor.sink_leak"] },
        { type: "custom:auto-entities", card: { type: "entities", title: "Water" }, filter: { include: [{ domain: "binary_sensor", attributes: { device_class: "moisture" } }] } },
      ] };
      window.__card.hass = { ...base, config: { version: "2026.12.2" }, callWS: async (m) => {
        if (m.type === "lovelace/dashboards/list") return [{ url_path: "home-dash", title: "My home", mode: "storage" }];
        if (m.type === "lovelace/config") return { views: [view] };
        return base.callWS(m);
      } };
    });
    await page.locator("wow-migrator-card button[data-a='scan']").click();
    const items = () => page.locator("wow-migrator-card").evaluate((e) => e.s.dash.flatMap((d) => d.items.map((it) => ({ cat: it.cat, cards: it.cards }))));
    await expect.poll(async () => (await items()).length).toBe(3);
    expect(await items()).toEqual([
      { cat: "water", cards: [{ type: "custom:water-wow-card", entities: ["binary_sensor.bathroom_leak"] }] },
      { cat: "water", cards: [{ type: "custom:water-wow-card", name: "Leaks", entities: ["binary_sensor.bathroom_leak", "binary_sensor.sink_leak"] }] },
      { cat: "water", cards: [{ type: "custom:water-wow-card", name: "Water" }] },
    ]);
  });
});

/* The Energy dashboard's water and gas graphs, and meter tiles, go to Meter WOW. */
test.describe("migrator · meters", () => {
  test("the water and gas graphs and a meter tile become Meter cards", async ({ page }) => {
    await openCard(page, { card: "wow-migrator-card", lang: "en" });
    await page.evaluate(() => {
      const base = window.__hass, now = new Date().toISOString();
      base.states["sensor.water_meter"] = { entity_id: "sensor.water_meter", state: "312.5", attributes: { friendly_name: "Water meter", device_class: "water", state_class: "total_increasing", unit_of_measurement: "m³" }, last_changed: now, last_updated: now };
      const view = { title: "Home", cards: [{ type: "energy-water-graph" }, { type: "energy-gas-graph", grid_options: { columns: 6 } }, { type: "tile", entity: "sensor.water_meter" }] };
      window.__card.hass = { ...base, config: { version: "2026.12.2" }, callWS: async (m) => {
        if (m.type === "lovelace/dashboards/list") return [{ url_path: "home-dash", title: "My home", mode: "storage" }];
        if (m.type === "lovelace/config") return { views: [view] };
        return base.callWS(m);
      } };
    });
    await page.locator("wow-migrator-card button[data-a='scan']").click();
    const items = () => page.locator("wow-migrator-card").evaluate((e) => e.s.dash.flatMap((d) => d.items.map((it) => ({ cat: it.cat, cards: it.cards }))));
    await expect.poll(async () => (await items()).length).toBe(3);
    const got = await items();
    expect(got.slice(0, 2)).toEqual([
      { cat: "meter", cards: [{ type: "custom:meter-wow-card", kind: "water" }] },
      { cat: "meter", cards: [{ type: "custom:meter-wow-card", kind: "gas", grid_options: { columns: 6 } }] },
    ]);
    expect(got[2].cat).toBe("meter");
    expect(got[2].cards[0]).toMatchObject({ type: "custom:meter-wow-card", entity: "sensor.water_meter" });
  });
});

/* Home Assistant's area card goes to Room WOW, which reads the same area. */
test.describe("migrator · rooms", () => {
  test("an area card becomes a Room card with its name and size; one without an area stays", async ({ page }) => {
    await openCard(page, { card: "wow-migrator-card", lang: "en" });
    await page.evaluate(() => {
      const base = window.__hass;
      const view = { title: "Home", cards: [
        { type: "area", area: "living_room", navigation_path: "/lovelace/living", grid_options: { columns: 12, rows: 3 } },
        { type: "area", area: "kitchen", name: "Cocina" },
        { type: "area" },
      ] };
      window.__card.hass = { ...base, config: { version: "2026.12.2" }, callWS: async (m) => {
        if (m.type === "lovelace/dashboards/list") return [{ url_path: "home-dash", title: "My home", mode: "storage" }];
        if (m.type === "lovelace/config") return { views: [view] };
        return base.callWS(m);
      } };
    });
    await page.locator("wow-migrator-card button[data-a='scan']").click();
    const items = () => page.locator("wow-migrator-card").evaluate((e) => e.s.dash.flatMap((d) => d.items.map((it) => ({ cat: it.cat, cards: it.cards, what: it.what }))));
    await expect.poll(async () => (await items()).length).toBe(2);
    expect(await items()).toEqual([
      { cat: "room", what: "Living room", cards: [{ type: "custom:room-wow-card", area: "living_room", grid_options: { columns: 12, rows: 3 } }] },
      { cat: "room", what: "Cocina", cards: [{ type: "custom:room-wow-card", area: "kitchen", name: "Cocina" }] },
    ]);
  });
});

/* View badges and heading badges go to WOW Badge, the older plain entity ids too. */
/* A target the loader has not brought yet reads «not installed» and cannot be ticked: the migrator's deps must bring them all. */
test("migrator · every card it can turn yours into is loaded with it", async ({ page }) => {
  const src = readFileSync(new URL("../src/cards/wow-migrator-card.js", import.meta.url), "utf8");
  const tags = [...src.matchAll(/^ {2}"([\w-]+)": \{ label: "[^"]+", file: "/gm)].map((m) => m[1]);
  expect(tags).toEqual(expect.arrayContaining(["energy-wow-card", "room-wow-card", "ev-wow-card", "wow-badge"]));
  await openCard(page, { card: "wow-migrator-card", lang: "en" });
  expect(await page.evaluate((t) => t.filter((x) => !customElements.get(x)), tags)).toEqual([]);
});

test.describe("migrator · electric car", () => {
  test("the car's battery becomes one EV card per view, a phone's stays a battery, and lists mix as before", async ({ page }) => {
    await openCard(page, { card: "wow-migrator-card", lang: "en" });
    await page.evaluate(() => {
      const base = window.__hass, now = new Date().toISOString(), entities = {};
      const add = (dev, id, state, attributes) => { base.states[id] = { entity_id: id, state, attributes, last_changed: now, last_updated: now }; entities[id] = { entity_id: id, device_id: dev }; };
      const PCT = { device_class: "battery", unit_of_measurement: "%" }, KM = { device_class: "distance", unit_of_measurement: "km" };
      add("car", "sensor.titan_battery_level", "65", { friendly_name: "Titan Battery level", ...PCT });
      add("car", "sensor.titan_battery_range", "270", { friendly_name: "Titan Range", ...KM });
      add("car", "sensor.titan_usable_battery_level", "64", { friendly_name: "Titan Usable battery", ...PCT });
      add("car", "lock.titan_lock", "locked", { friendly_name: "Titan Lock" });
      add("phone", "sensor.phone_battery_level", "80", { friendly_name: "Phone battery", ...PCT });
      add("phone", "sensor.phone_distance", "3", { friendly_name: "Phone distance", ...KM });
      const tile = (entity, x) => ({ type: "tile", entity, ...x });
      const cfg = { views: [
        { title: "Car", cards: [tile("sensor.titan_battery_level", { name: "Titan" }), { type: "gauge", entity: "sensor.titan_battery_level" },
          { type: "entities", title: "My car", entities: ["sensor.titan_battery_range", "lock.titan_lock"] }] },
        { title: "Batteries", cards: [{ type: "glance", title: "Both", entities: ["sensor.titan_battery_level", "sensor.titan_battery_range"] }, tile("sensor.phone_battery_level"),
          { type: "entities", entities: ["sensor.titan_battery_level", "sensor.phone_battery_level"] }] }] };
      window.__card.hass = { ...base, entities, devices: { car: { id: "car", name: "Titan" }, phone: { id: "phone", name: "Phone" } }, config: { version: "2026.12.2" }, callWS: async (m) => {
        if (m.type === "lovelace/dashboards/list") return [{ url_path: "home-dash", title: "My home", mode: "storage" }];
        if (m.type === "lovelace/config") { if (m.url_path) return structuredClone(cfg); throw { code: "config_not_found" }; }
        return base.callWS(m);
      } };
    });
    await page.locator("wow-migrator-card button[data-a='scan']").click();
    const items = () => page.locator("wow-migrator-card").evaluate((e) => e.s.dash.flatMap((d) => d.items.map((it) => [it.vi, it.sel, ...it.cards.map((c) => `${c.type.replace("custom:", "")} ${c.entity} ${c.name || ""}`.trim())])));
    await expect.poll(async () => (await items()).length).toBe(6);
    const CAR = "ev-wow-card sensor.titan_battery_level";
    expect(await items()).toEqual([
      [0, true, `${CAR} Titan`],
      [0, false, CAR], // the same car again in this view
      [0, false, `${CAR} My car`], // it has the lock, which the EV card does not control
      [1, true, `${CAR} Both`],
      [1, false, "battery-wow-card sensor.phone_battery_level"],
      [1, false, "battery-wow-card sensor.titan_battery_level", "battery-wow-card sensor.phone_battery_level"],
    ]);
    await page.locator("wow-migrator-card .row").first().click();
    await expect(page.locator("wow-migrator-card ev-wow-card").first()).toBeVisible(); // the preview, live
  });
});

test.describe("migrator · badges", () => {
  test("view and heading badges become WOW Badges with their name, icon and colour, and are saved in place", async ({ page }) => {
    await openCard(page, { card: "wow-migrator-card", lang: "en" });
    await page.evaluate(() => {
      const base = window.__hass, now = new Date().toISOString();
      const add = (id, state, attributes) => { base.states[id] = { entity_id: id, state, attributes, last_changed: now, last_updated: now }; };
      add("sensor.car_battery", "65", { friendly_name: "Car battery", device_class: "battery", unit_of_measurement: "%" });
      add("sensor.car_range", "269.9", { friendly_name: "Car range", device_class: "distance", unit_of_measurement: "km" });
      add("sensor.outside", "14.5", { friendly_name: "Outside", device_class: "temperature", unit_of_measurement: "°C" });
      add("input_select.mode", "home", { friendly_name: "Mode" });
      const cfg = { views: [{ title: "Home", type: "sections",
        badges: ["sensor.car_range", { type: "entity", entity: "sensor.car_battery", name: "Model 3", show_name: true, color: "green" }, { type: "entity", entity: "input_select.mode" }, { type: "custom:wow-badge", entity: "sensor.outside" }],
        sections: [{ cards: [{ type: "heading", heading: "Outside", badges: [{ type: "entity", entity: "sensor.outside", icon: "mdi:thermometer", show_name: true }] }] }] }] };
      window.__saved = null;
      window.__card.hass = { ...base, user: { ...(base.user || {}), is_admin: true }, config: { version: "2026.12.2" }, callWS: async (m) => {
        if (m.type === "lovelace/dashboards/list") return [{ url_path: "home-dash", title: "My home", mode: "storage" }];
        if (m.type === "lovelace/config") return structuredClone(cfg);
        if (m.type === "lovelace/config/save") { window.__saved = m.config; return null; }
        return base.callWS(m);
      } };
    });
    await page.locator("wow-migrator-card button[data-a='scan']").click();
    const items = () => page.locator("wow-migrator-card").evaluate((e) => e.s.dash.flatMap((d) => d.items.map((it) => ({ cat: it.cat, what: it.what, low: !!it.low, card: it.cards[0] }))));
    await expect.poll(async () => (await items()).length).toBe(4);
    expect(await items()).toEqual([
      { cat: "badge", what: "Car range", low: false, card: { type: "custom:wow-badge", entity: "sensor.car_range" } },
      { cat: "badge", what: "Model 3", low: false, card: { type: "custom:wow-badge", entity: "sensor.car_battery", name: "Model 3", color: "green", show_name: true } },
      { cat: "badge", what: "Mode", low: true, card: { type: "custom:wow-badge", entity: "input_select.mode" } },
      { cat: "badge", what: "Outside", low: false, card: { type: "custom:wow-badge", entity: "sensor.outside", icon: "mdi:thermometer" } },
    ]);
    await page.locator("wow-migrator-card").evaluate((e) => e.apply());
    await expect.poll(() => page.evaluate(() => !!window.__saved)).toBe(true);
    const saved = await page.evaluate(() => window.__saved.views[0]);
    expect(saved.badges.map((b) => b.type || b)).toEqual(["custom:wow-badge", "custom:wow-badge", "entity", "custom:wow-badge"]); // the unticked one stays
    expect(saved.sections[0].cards[0].badges[0]).toEqual({ type: "custom:wow-badge", entity: "sensor.outside", icon: "mdi:thermometer" });
  });
});

/* A washing machine's plug goes to Appliance WOW; any other power sensor stays on Energy WOW. */
test.describe("migrator · appliances", () => {
  test("the power of a washing machine plug becomes an Appliance card, a heater's stays Energy", async ({ page }) => {
    await openCard(page, { card: "wow-migrator-card", lang: "en" });
    await page.evaluate(() => {
      const base = window.__hass, now = new Date().toISOString();
      const add = (id, fn) => { base.states[id] = { entity_id: id, state: "0", attributes: { friendly_name: fn, device_class: "power", unit_of_measurement: "W" }, last_changed: now, last_updated: now }; };
      add("sensor.enchufe_lavadora_power", "Enchufe lavadora Potencia");
      add("sensor.heater_power", "Heater power");
      const view = { title: "Home", cards: [{ type: "tile", entity: "sensor.enchufe_lavadora_power" }, { type: "tile", entity: "sensor.heater_power" }] };
      window.__card.hass = { ...base, config: { version: "2026.12.2" }, callWS: async (m) => {
        if (m.type === "lovelace/dashboards/list") return [{ url_path: "home-dash", title: "My home", mode: "storage" }];
        if (m.type === "lovelace/config") return { views: [view] };
        return base.callWS(m);
      } };
    });
    await page.locator("wow-migrator-card button[data-a='scan']").click();
    const items = () => page.locator("wow-migrator-card").evaluate((e) => e.s.dash.flatMap((d) => d.items.map((it) => it.cards[0])));
    await expect.poll(async () => (await items()).length).toBe(2);
    const got = await items();
    expect(got[0]).toMatchObject({ type: "custom:appliance-wow-card", entity: "sensor.enchufe_lavadora_power" });
    expect(got[1]).toMatchObject({ type: "custom:energy-wow-card", entity: "sensor.heater_power" });
  });
});
