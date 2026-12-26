/*
 * Smoke test against a real Home Assistant instance (Docker container, stable or beta).
 *
 * 1. Completes onboarding through the API and obtains a token.
 * 2. Registers wow-cards.js as a resource and creates a dashboard with every card.
 * 3. Opens the dashboard in Chromium and checks that no card renders as an error card and
 *    that no WOW Cards exception is thrown.
 *
 * Usage (nightly CI and `make test-ha`): Home Assistant on http://localhost:8123 with dist/
 * copied to config/www/, then `node tests/ha-smoke/smoke.mjs`.
 */
import { chromium } from "@playwright/test";
import { CARDS } from "../../src/cards.config.mjs";

const BASE = process.env.HA_URL || "http://localhost:8123";
const CLIENT = BASE + "/";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForHA() {
  for (let i = 0; i < 120; i++) {
    try { const r = await fetch(BASE + "/api/onboarding"); if (r.ok) return; } catch { /* still starting */ }
    await sleep(2000);
  }
  throw new Error("Home Assistant did not start within 4 minutes");
}

async function onboard() {
  const u = await fetch(BASE + "/api/onboarding/users", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ client_id: CLIENT, name: "WOW", username: "wow", password: process.env.HA_PASSWORD || "wow-test-" + Date.now(), language: "es" }),
  });
  if (!u.ok) throw new Error("onboarding/users: " + u.status + " " + (await u.text()));
  const { auth_code } = await u.json();
  const t = await fetch(BASE + "/auth/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code: auth_code, client_id: CLIENT }),
  });
  if (!t.ok) throw new Error("auth/token: " + t.status);
  const tokens = await t.json();
  const auth = { "content-type": "application/json", authorization: "Bearer " + tokens.access_token };
  for (const [step, body] of [["core_config", {}], ["analytics", {}], ["integration", { client_id: CLIENT, redirect_uri: CLIENT + "?auth_callback=1" }]]) {
    const r = await fetch(`${BASE}/api/onboarding/${step}`, { method: "POST", headers: auth, body: JSON.stringify(body) });
    if (!r.ok) console.warn(`onboarding/${step}: ${r.status}`);
  }
  return tokens;
}

function ws(token) {
  const sock = new WebSocket(BASE.replace(/^http/, "ws") + "/api/websocket");
  let id = 0;
  const pending = new Map();
  const ready = new Promise((resolve, reject) => {
    sock.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.type === "auth_required") sock.send(JSON.stringify({ type: "auth", access_token: token }));
      else if (m.type === "auth_ok") resolve();
      else if (m.type === "auth_invalid") reject(new Error("token rechazado"));
      else if (m.type === "result" && pending.has(m.id)) {
        const { res, rej } = pending.get(m.id);
        pending.delete(m.id);
        m.success ? res(m.result) : rej(new Error(JSON.stringify(m.error)));
      }
    };
  });
  const call = (msg) => new Promise((res, rej) => { const n = ++id; pending.set(n, { res, rej }); sock.send(JSON.stringify({ id: n, ...msg })); });
  return { ready, call, close: () => sock.close() };
}

const DASH = {
  "energy-wow-card": { entity: "sensor.solar_power" },
  "battery-wow-card": { entity: "sensor.battery_soc", power_entity: "sensor.battery_power" },
  // with a price of its own, as before 1.1: it must move to the home settings when an admin opens the dashboard
  "energy-flow-wow-card": { solar_entity: "sensor.solar_power", home_entity: "sensor.house_consumption", battery_power_entity: "sensor.battery_power", battery_soc_entity: "sensor.battery_soc", tariff: "2.0td", price_peak: 0.18, price_flat: 0.12, price_valley: 0.07 },
  "battery-health-wow-card": { soc_entity: "sensor.battery_soc", soh_entity: "sensor.battery_soc" },
  "consumption-wow-card": { total_entity: "sensor.house_consumption" },
  "climate-wow-card": { entity: "climate.living_room" },
  "weather-wow-card": { entity: "weather.demo_weather_south" },
  "temperature-wow-card": { entity: "sensor.living_room_temperature" },
  "light-wow-card": { entity: "light.living_room_lamp" },
  "scene-wow-card": { entity: "scene.reading" },
  "cover-wow-card": { entity: "cover.office_blind" },
  "cover-wow-group-card": { entities: ["cover.office_blind"] },
  "door-wow-card": { entity: "binary_sensor.garage_door", control_entity: "input_boolean.door_relay" },
  "alarm-wow-card": { entity: "alarm_control_panel.home" },
  "control-wow-card": { entities: ["input_boolean.lamp", "fan.bedroom_fan", "script.press", "timer.oven"] },
  "control-wow-button": { entity: "input_boolean.lamp" },
  "person-wow-card": { entities: ["person.alex"] },
  "radar-wow-card": { preset: "doors" },
  "wow-migrator-card": {},
  "fridge-wow-card": { entity: "binary_sensor.fridge_door", name: "Fridge", temperature_entity: "sensor.fridge_temperature", freezer_temperature_entity: "sensor.freezer_temperature", door_entity: "binary_sensor.fridge_door", model: "side", color: "#1d1f24" },
  "vacuum-wow-card": { entity: "vacuum.demo_vacuum_0_ground_floor" },
  "room-wow-card": { area: "Living room" },
  "ev-wow-card": { entity: "sensor.car_battery" },
  "tank-wow-card": { entity: "sensor.heating_oil_level", capacity: 1000, price: 1.05 },
  "air-wow-card": { entity: "sensor.bedroom_co2", outdoor_entity: "sensor.city_air_pm2_5_outdoor", window_entity: "binary_sensor.bedroom_window" },
  "appliance-wow-card": { entity: "sensor.washing_machine_plug_power" },
  "safety-wow-card": {},
  "water-wow-card": {},
  "meter-wow-card": {},
};

await waitForHA();
const tokens = await onboard();
const conn = ws(tokens.access_token);
await conn.ready;
const version = (await conn.call({ type: "get_config" })).version;
// A new address on every run: Home Assistant serves /local with a month of cache, and a browser that
// opened the lab before would keep the old loader, which does not know the newest cards.
await conn.call({ type: "lovelace/resources/create", res_type: "module", url: `/local/wow-cards.js?v=${Date.now().toString(36)}` });
const types = CARDS.flatMap((f) => f.cards.map((c) => c.type));
// Dedicated dashboard: since 2026.x the default dashboard is the auto-generated Overview.
await conn.call({ type: "lovelace/dashboards/create", url_path: "wow-test", title: "WOW", mode: "storage", show_in_sidebar: true, require_admin: false });
// Door lab view: each simulated door next to what really happens (motor and position), for testing by hand.
const lab = (name, door, extra) => [
  { type: "custom:door-wow-card", name, entity: `binary_sensor.${door === "garage" ? "garage_door_lab" : door}`, control_entity: `input_button.${door}_pulse`, ...extra },
  { type: "entities", title: `${name} · real`, entities: [`input_select.${door}_motor`, `input_number.${door}_position`, { entity: `input_button.${door}_pulse`, name: "Remote control (outside the card)" }] },
];
const doors = { title: "Doors", path: "doors", type: "sections", sections: [
  { type: "grid", cards: lab("Sliding gate", "sliding_gate", { door_type: "sliding", travel_time: 20, pulse_mode: "reverse", confirm: "never" }) },
  { type: "grid", cards: lab("Garage door", "garage", { door_type: "tilt", travel_time: 15, pulse_mode: "stop_opening", confirm: "never" }) },
] };
// Safety lab: simulated smoke, CO and gas detectors next to the switches that set them off.
// Water WOW and Radar's leaks, safety and maintenance modes next to it, with leaks, a main valve and a battery to play with.
const safety = { title: "Safety", path: "safety", type: "sections", max_columns: 2, sections: [
  { type: "grid", cards: [
    { type: "custom:safety-wow-card" },
    { type: "custom:water-wow-card" },
    { type: "custom:radar-wow-card", preset: "leaks" },
    { type: "custom:radar-wow-card", preset: "safety" },
    { type: "custom:radar-wow-card", preset: "care" },
  ] },
  { type: "grid", cards: [{ type: "custom:meter-wow-card" }, { type: "entities", title: "Simulated devices", entities: [
    "input_boolean.sim_kitchen_smoke", "input_boolean.sim_kitchen_gas", "input_boolean.sim_boiler_co", "input_boolean.sim_hall_offline",
    "input_boolean.sim_bathroom_leak", "input_boolean.sim_kitchen_leak", "input_boolean.sim_auto_close", "input_number.sim_mailbox_battery",
    "input_boolean.sim_tap_open", "input_number.sim_water_meter", "input_number.sim_gas_meter",
  ] }] },
] };
// The appliance lab: the washing machine learns two past cycles from wow_lab; «Run a wash» plays one 10 times faster.
const appliances = { title: "Appliances", path: "appliances", type: "sections", max_columns: 2, sections: [
  { type: "grid", cards: [{ type: "custom:appliance-wow-card", entity: "sensor.washing_machine_plug_power" }, { type: "entities", title: "Simulated washing machine", entities: [
    "script.sim_washer_cycle", "input_number.sim_washer_power",
  ] }] },
  // The same cards in the small formats: rows, a compact card and a wide one.
  { type: "grid", cards: [
    { type: "custom:appliance-wow-card", entity: "sensor.washing_machine_plug_power", layout: "row" },
    { type: "custom:meter-wow-card", layout: "row" },
    { type: "custom:safety-wow-card", layout: "row" },
    { type: "custom:water-wow-card", layout: "row" },
    { type: "custom:appliance-wow-card", entity: "sensor.washing_machine_plug_power", layout: "compact" },
    // An appliance that tells its phase in words, with the plug next to it for the energy.
    { type: "custom:appliance-wow-card", entity: "sensor.washer_status", power_entity: "sensor.washing_machine_plug_power", color: "#1d1f24", layout: "full" },
    { type: "custom:safety-wow-card", layout: "compact" },
    { type: "custom:meter-wow-card", layout: "wide" },
    { type: "custom:water-wow-card", grid_options: { columns: 12, rows: 2 } },
  ] },
] };
// The air lab: a bedroom (CO₂ and particles in one room, its window) and the city's air outside.
const air = { title: "Air", path: "air", type: "sections", max_columns: 2, sections: [
  { type: "grid", cards: [
    { type: "custom:air-wow-card", entity: "sensor.bedroom_co2", outdoor_entity: "sensor.city_air_pm2_5_outdoor", window_entity: "binary_sensor.bedroom_window" },
    { type: "custom:air-wow-card", entity: "sensor.city_air_pm2_5_outdoor" },
  ] },
  // The formats: a row, a compact card and a wide one, from the size on the grid.
  { type: "grid", cards: [
    { type: "custom:air-wow-card", entity: "sensor.bedroom_co2", grid_options: { columns: 6, rows: 1 } },
    { type: "custom:air-wow-card", entity: "sensor.city_air_pm2_5_outdoor", grid_options: { columns: 6, rows: 1 } },
    { type: "custom:air-wow-card", entity: "sensor.bedroom_co2", layout: "compact" },
    { type: "custom:air-wow-card", entity: "sensor.city_air_pm2_5_outdoor", layout: "tile" },
    { type: "custom:air-wow-card", entity: "sensor.bedroom_co2", grid_options: { columns: 12, rows: 2 } },
  ] },
  { type: "grid", cards: [{ type: "entities", title: "Simulated air", entities: ["input_number.sim_bedroom_co2", "input_number.sim_bedroom_pm25", "input_boolean.sim_bedroom_window", "input_number.sim_city_pm25"] }] },
] };
// The tank lab: heating oil (%), a rainwater cistern (litres) and a pellet silo (kilos), with a month of history.
const tanks = { title: "Tanks", path: "tanks", type: "sections", max_columns: 2, sections: [
  { type: "grid", cards: [
    { type: "custom:tank-wow-card", entity: "sensor.heating_oil_level", capacity: 1000, price: 1.05 },
    { type: "custom:tank-wow-card", entity: "sensor.rainwater_cistern", capacity: 5000 },
    { type: "custom:tank-wow-card", entity: "sensor.pellet_silo", capacity: 1500, price: 0.32 },
  ] },
  // The formats: rows, a compact card and a wide one.
  { type: "grid", cards: [
    { type: "custom:tank-wow-card", entity: "sensor.heating_oil_level", capacity: 1000, layout: "row" },
    { type: "custom:tank-wow-card", entity: "sensor.rainwater_cistern", capacity: 5000, layout: "row" },
    { type: "custom:tank-wow-card", entity: "sensor.pellet_silo", capacity: 1500, layout: "compact" },
    { type: "custom:tank-wow-card", entity: "sensor.rainwater_cistern", capacity: 5000, layout: "tile" },
    { type: "custom:tank-wow-card", entity: "sensor.heating_oil_level", capacity: 1000, grid_options: { columns: 12, rows: 2 } },
  ] },
  { type: "grid", cards: [{ type: "entities", title: "Simulated tanks", entities: ["input_number.sim_oil_level", "input_number.sim_rain_volume", "input_number.sim_pellets"] }] },
] };
// A sections view, as Home Assistant creates today: cards keep their own size and can be resized and
// edited by hand. Two columns at most, so a half-width card has room on a laptop screen. A card missing from GROUPS still goes in, in the last section.
const GROUPS = [
  ["Energy", ["energy-wow-card", "energy-flow-wow-card", "consumption-wow-card", "battery-wow-card", "battery-health-wow-card", "ev-wow-card"]],
  ["Climate", ["weather-wow-card", "climate-wow-card", "temperature-wow-card"]],
  ["Home", ["light-wow-card", "cover-wow-card", "cover-wow-group-card", "door-wow-card", "alarm-wow-card", "safety-wow-card", "water-wow-card", "meter-wow-card", "appliance-wow-card", "fridge-wow-card", "vacuum-wow-card", "air-wow-card", "scene-wow-card", "control-wow-card", "control-wow-button"]],
  ["People", ["person-wow-card", "radar-wow-card"]],
  ["WOW Cards", []],
];
const placed = new Set(GROUPS.flatMap(([, g]) => g));
GROUPS.at(-1)[1].push(...types.filter((t) => !placed.has(t)));
const sections = GROUPS.map(([heading, g]) => ({
  type: "grid",
  // The first heading carries WOW badges, as Home Assistant's heading badges
  cards: [{ type: "heading", heading, ...(heading === GROUPS[0][0] ? { badges: [{ type: "custom:wow-badge", entity: "sensor.living_room_temperature" }, { type: "custom:wow-badge", entity: "sensor.battery_soc" }] } : {}) }, ...g.filter((t) => types.includes(t)).map((t) => ({ type: "custom:" + t, ...(DASH[t] || {}) }))],
}));
// The bedroom's sensors and window in one area, so the air card finds the particles next to the CO₂.
const areaList = await conn.call({ type: "config/area_registry/list" });
const bedroom = areaList.find((a) => a.name === "Bedroom") || (await conn.call({ type: "config/area_registry/create", name: "Bedroom" }));
for (const id of ["sensor.bedroom_co2", "sensor.bedroom_pm2_5", "binary_sensor.bedroom_window"]) await conn.call({ type: "config/entity_registry/update", entity_id: id, area_id: bedroom.area_id });
// The living room's lamp and temperature in their area, for the room card (which takes the area by its name).
const living = areaList.find((a) => a.name === "Living room") || (await conn.call({ type: "config/area_registry/create", name: "Living room" }));
for (const id of ["light.living_room_lamp", "sensor.living_room_temperature"]) await conn.call({ type: "config/entity_registry/update", entity_id: id, area_id: living.area_id });
await conn.call({ type: "lovelace/config/save", url_path: "wow-test", config: { title: "WOW", views: [{ title: "WOW", path: "wow", type: "sections", max_columns: 2, sections, badges: [{ type: "custom:wow-badge", entity: "sensor.battery_soc" }, { type: "custom:wow-badge", entity: "sensor.living_room_temperature", name: "Living room", show_name: true }, { type: "custom:wow-badge", entity: "sensor.solar_power" }] }, doors, safety, appliances, air, tanks] } });
conn.close();

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 3000 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error" && /wow/i.test(m.text())) errors.push(m.text());
  if (process.env.DEBUG) console.log("[console]", m.type(), m.text().slice(0, 200));
});
await page.addInitScript(([base, client, t]) => {
  localStorage.setItem("hassTokens", JSON.stringify({ hassUrl: base, clientId: client, expires: Date.now() + t.expires_in * 1000, refresh_token: t.refresh_token, access_token: t.access_token, token_type: "Bearer", expires_in: t.expires_in }));
}, [BASE, CLIENT, tokens]);
await page.goto(BASE + "/wow-test/wow");
await page.waitForTimeout(20000);

const report = [];
let fail = false;
for (const t of types) {
  const n = await page.locator(t).count();
  report.push(`${n ? "✓" : "✗"} ${t}`);
  if (!n) fail = true;
}
// Settings: the home level lives in Home Assistant's system store (frontend/*_system_data), an internal
// part of its frontend. A write must reach the cards at once; if a Home Assistant release drops or
// changes it, this fails here and in the nightly run against the Home Assistant beta.
const settings = await page.evaluate(async () => {
  const deep = (root, sel) => {
    const out = [...root.querySelectorAll(sel)];
    for (const el of root.querySelectorAll("*")) if (el.shadowRoot) out.push(...deep(el.shadowRoot, sel));
    return out;
  };
  const S = globalThis.__wowSettings, hass = document.querySelector("home-assistant")?.hass;
  const card = deep(document, "light-wow-card")[0];
  if (!S || !hass || !card) return { error: "settings, hass or a light card not found" };
  const status = S.status, before = card._config.animations;
  await S.setHome(hass, { animations: false });
  await new Promise((r) => setTimeout(r, 1500));
  const after = card._config.animations;
  const stored = await hass.callWS({ type: "frontend/get_system_data", key: "wow_cards" });
  await S.setHome(hass, { animations: undefined });
  await new Promise((r) => setTimeout(r, 1500));
  return { status, before, after, stored: stored?.value, restored: card._config.animations };
});
const settingsOk = settings.status === "home" && settings.before === true && settings.after === false && settings.stored?.animations === false && settings.restored === true
  && settings.stored?.price?.tariff === "2.0td" && settings.stored?.price?.price_peak === 0.18; // the Energy Flow price moved to the home
report.push(`${settingsOk ? "✓" : "✗"} settings in the system store ${JSON.stringify(settings)}`);
if (!settingsOk) fail = true;
// The fan: the Control card shows its speed, and the arrow keys change it through fan.set_percentage
const fan = await page.evaluate(async () => {
  const deep = (root, sel) => {
    const out = [...root.querySelectorAll(sel)];
    for (const el of root.querySelectorAll("*")) if (el.shadowRoot) out.push(...deep(el.shadowRoot, sel));
    return out;
  };
  const hass = () => document.querySelector("home-assistant")?.hass;
  const card = deep(document, "control-wow-card").find((c) => c._rows?.some((r) => r.entity === "fan.bedroom_fan"));
  const i = card?._rows.findIndex((r) => r.entity === "fan.bedroom_fan");
  const row = card?._rowEls?.[i];
  if (!row) return { error: "the fan row was not found" };
  const before = { sub: row.q.sb.textContent, level: row.classList.contains("lv"), spins: row.querySelector(".fi .bl") !== null };
  row.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
  for (let k = 0; k < 30 && hass()?.states["fan.bedroom_fan"]?.attributes.percentage !== 76; k++) await new Promise((r) => setTimeout(r, 200));
  const after = hass()?.states["fan.bedroom_fan"]?.attributes.percentage;
  await hass().callService("fan", "set_percentage", { entity_id: "fan.bedroom_fan", percentage: 66 });
  return { ...before, after };
});
const fanOk = fan.level && fan.spins && /66 %/.test(fan.sub || "") && fan.after === 76;
report.push(`${fanOk ? "✓" : "✗"} fan speed from the Control card ${JSON.stringify(fan)}`);
if (!fanOk) fail = true;
// WOW badges: drawn as pills in the view's badges and inline in the heading
const badgesSeen = await page.evaluate(() => {
  const deep = (root, sel) => {
    const out = [...root.querySelectorAll(sel)];
    for (const el of root.querySelectorAll("*")) if (el.shadowRoot) out.push(...deep(el.shadowRoot, sel));
    return out;
  };
  const all = deep(document, "wow-badge");
  return { pill: all.filter((b) => !b.classList.contains("inline") && b.shadowRoot?.querySelector(".v")?.textContent).length, inline: all.filter((b) => b.classList.contains("inline") && b.shadowRoot?.querySelector(".v")?.textContent).length, picker: (window.customBadges || []).some((b) => b.type === "wow-badge") };
});
const badgesOk = badgesSeen.pill === 3 && badgesSeen.inline === 2 && badgesSeen.picker;
report.push(`${badgesOk ? "✓" : "✗"} WOW badges in the view and the heading ${JSON.stringify(badgesSeen)}`);
if (!badgesOk) fail = true;
// The migrator draws a badge as it is now with Home Assistant's own helpers, inside the dashboard
// (the badge's value comes from the dashboard's context, so it is drawn where the migrator is)
const oldBadge = await page.evaluate(async () => {
  const deep = (root, sel) => root.querySelector(sel) || [...root.querySelectorAll("*")].reduce((f, el) => f || (el.shadowRoot && deep(el.shadowRoot, sel)), null);
  const h = await window.loadCardHelpers?.(), card = deep(document, "wow-migrator-card");
  if (typeof h?.createBadgeElement !== "function") return "no createBadgeElement";
  const el = h.createBadgeElement({ type: "entity", entity: "sensor.battery_soc" });
  el.hass = document.querySelector("home-assistant").hass;
  card.shadowRoot.append(el);
  await new Promise((r) => setTimeout(r, 1500));
  const text = (r) => (r ? r.textContent + [...r.querySelectorAll("*")].map((x) => text(x.shadowRoot)).join("") : "");
  const txt = text(el.shadowRoot);
  el.remove();
  return /\d/.test(txt) ? "ok" : `${el.tagName} without a value`;
});
report.push(`${oldBadge === "ok" ? "✓" : "✗"} the migrator's preview of a Home Assistant badge: ${oldBadge}`);
if (oldBadge !== "ok") fail = true;
const errCards = await page.locator("hui-error-card").count();
// Print the first error card so CI logs explain the failure without the screenshot.
if (errCards) report.push("First error card: " + (await page.locator("hui-error-card").first().innerText()).replace(/\s+/g, " ").slice(0, 300));
await page.screenshot({ path: "ha-smoke.png", fullPage: true });
await browser.close();

console.log(`Home Assistant ${version}\n` + report.join("\n"));
console.log(`Error cards: ${errCards}`);
if (errors.length) console.log("Errors:\n  " + errors.join("\n  "));
if (fail || errCards || errors.length) {
  console.error("Smoke test against real Home Assistant failed.");
  process.exit(1);
}
console.log("All WOW Cards load in Home Assistant " + version + ".");
