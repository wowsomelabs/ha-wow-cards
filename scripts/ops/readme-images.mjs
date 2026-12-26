#!/usr/bin/env node
/*
 * Records the README animations from the test harness: one GIF per card plus the hero.
 * Needs dist/ (npm run build), the harness server and ffmpeg. Usage: make images
 */
import { chromium } from "@playwright/test";
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, statSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = join(ROOT, "docs", "images");
const PORT = Number(process.env.PORT || 8799);
const WIDTH = 400; // shown at 200 px in the README table, so it stays sharp on high-density screens
const FPS = 10;
const SECONDS = 4;

/* A real washing machine cycle (tests/fixtures), twice in the past days and `run` minutes into one now, as
 * [milliseconds before now, watts]. */
function washerHistory(run) {
  const cycle = JSON.parse(readFileSync(join(ROOT, "tests", "fixtures", "washer-cycle.json"), "utf8")), DAY = 864e5, out = [[30 * DAY, 0]];
  for (const d of [2, 1]) { for (const [o, v] of cycle) out.push([d * DAY - o * 1000, v]); out.push([d * DAY - 5200e3, 0]); }
  for (const [o, v] of cycle) if (o <= run * 60) out.push([run * 60e3 - o * 1000, v]);
  return out.sort((a, b) => b[0] - a[0]);
}

/* A bedroom's CO₂ over the last day, every 10 minutes: stuffy overnight, aired in the morning, rising in the evening. */
function bedroomCo2() {
  const out = [];
  for (let ago = 24 * 60; ago >= 0; ago -= 10) {
    const d = new Date(Date.now() - ago * 60e3), h = d.getHours() + d.getMinutes() / 60;
    out.push([ago * 60e3, Math.round(h >= 23 ? 650 + 110 * (h - 23) : h < 7.5 ? 760 + 100 * h : h < 8 ? 1510 - 2000 * (h - 7.5) : h < 19 ? 480 : 480 + 60 * (h - 19))]);
  }
  out.at(-1)[1] = 1340;
  return out;
}

/* A rainwater cistern over the last month, every hour: the garden takes 60 L a day; rain 12 days ago and last night. */
function cistern() {
  const out = [];
  for (let h = 30 * 24; h >= 1; h--) out.push([h * 36e5, Math.round(3200 + (60 * h) / 24 - (h >= 8 ? 340 : 0) - (h >= 288 ? 1500 : 0))]);
  return out;
}

/* README file name, and the entity name shown on the card. A "#variant" after the card records the
 * same card again with its own EXTRA and STORY (Radar's presets, for instance). */
const CARDS = {
  "energy-wow-card": ["energy", "Solar"],
  "battery-wow-card": ["battery", "Home battery"],
  "energy-flow-wow-card": ["flow", "Home"],
  "battery-health-wow-card": ["health", "Home battery"],
  "consumption-wow-card": ["consumption", "Dishwasher"],
  "weather-wow-card": ["weather", "Home"],
  "climate-wow-card": ["climate", "Living room"],
  "temperature-wow-card": ["temperature", "Bedroom"],
  "light-wow-card": ["light", "Reading lamp"],
  "scene-wow-card": ["scene", "Movie night"],
  "cover-wow-card": ["cover", "Office blind"],
  "cover-wow-group-card": ["cover-group", "Living room"],
  "door-wow-card": ["door", "Garden door"],
  "alarm-wow-card": ["alarm", "Home"],
  "control-wow-card": ["control", "Coffee machine"],
  "control-wow-button": ["control-button", "Coffee machine"],
  "person-wow-card": ["person", "Alex"],
  "radar-wow-card": ["radar", "Kitchen window"],
  "radar-wow-card#care": ["radar-care", "Sensor"],
  "radar-wow-card#safety": ["radar-safety", "Sensor"],
  "wow-migrator-card": ["migrator", "Home"],
  "safety-wow-card": ["safety", "Kitchen"],
  "water-wow-card": ["water", "Bathroom"],
  "meter-wow-card": ["meter", "Water meter"],
  "appliance-wow-card": ["appliance", "Washing machine plug power"],
  "air-wow-card": ["air", "Bedroom air"],
  "tank-wow-card": ["tank", "Rainwater cistern"],
  "room-wow-card": ["room", "Living room"],
  "ev-wow-card": ["ev", "Car"],
  "fridge-wow-card": ["fridge", "Fridge"],
  "vacuum-wow-card": ["vacuum", "Robot"],
  "wow-settings-card": ["settings", "Home"],
};

/*
 * What happens during each recording: the cards only move when their data changes, so each one
 * gets a short story. Steps: [second, { entity_id: { state, ...attributes } }].
 */
const STORY = {
  // The robot leaves the hall and cleans the kitchen.
  "vacuum-wow-card": [
    [0.30, { "camera.robot_map": { vacuum_position: { x: 1600, y: 1000, a: 270 } }, "sensor.robot_cleaning_progress": { state: 31 } }],
    [0.72, { "camera.robot_map": { vacuum_position: { x: 1700, y: -300, a: 250 } }, "sensor.robot_cleaning_progress": { state: 33 } }],
    [1.14, { "camera.robot_map": { vacuum_position: { x: 1700, y: -1500, a: 270 } }, "sensor.robot_cleaning_progress": { state: 35 } }],
    [1.56, { "camera.robot_map": { vacuum_position: { x: 2300, y: -1500, a: 0 } }, "sensor.robot_cleaning_progress": { state: 37 } }],
    [1.98, { "camera.robot_map": { vacuum_position: { x: 2300, y: 0, a: 90 } }, "sensor.robot_cleaning_progress": { state: 39 } }],
    [2.40, { "camera.robot_map": { vacuum_position: { x: 2900, y: 0, a: 0 } }, "sensor.robot_cleaning_progress": { state: 41 } }],
    [2.82, { "camera.robot_map": { vacuum_position: { x: 2900, y: -1500, a: 270 } }, "sensor.robot_cleaning_progress": { state: 43 } }],
    [3.24, { "camera.robot_map": { vacuum_position: { x: 3500, y: -1500, a: 0 } }, "sensor.robot_cleaning_progress": { state: 45 } }],
    [3.66, { "camera.robot_map": { vacuum_position: { x: 3500, y: -200, a: 90 } }, "sensor.robot_cleaning_progress": { state: 47 } }],
  ],
  // Someone opens the fridge for a moment.
  "fridge-wow-card": [[0.7, { "binary_sensor.fridge_door_open": { state: "on" } }], [2.7, { "binary_sensor.fridge_door_open": { state: "off" } }]],
  "energy-wow-card": [[0.8, { "sensor.p": { state: 1800 } }], [2.4, { "sensor.p": { state: 3200 } }]],
  "battery-wow-card": [[0.8, { "sensor.batt_p": { state: 2400 }, "sensor.soc": { state: 63 } }], [2.6, { "sensor.soc": { state: 68 } }]],
  "energy-flow-wow-card": [[0.8, { "sensor.p": { state: 3100 }, "sensor.total": { state: 0 }, "sensor.grid_out": { state: 900 }, "sensor.batt_p": { state: 1200 } }]],
  "battery-health-wow-card": [[0.8, { "sensor.bh_a": { state: 24.5 }, "sensor.soc": { state: 72 }, "sensor.bh_tmax": { state: 27.9 } }],
    [2, { "sensor.bh_cell_14": { state: 3.371 }, "sensor.bh_vmax": { state: 3.371 }, "sensor.soc": { state: 78 } }]],
  "consumption-wow-card": [[0.8, { "sensor.total": { state: 4200 } }], [1.6, { "sensor.c_oven": { state: 30 }, "sensor.c_wash": { state: 1900 }, "sensor.total": { state: 3600 } }]],
  "climate-wow-card": [[0.8, { "climate.c": { state: "heat", temperature: 23 } }], [2, { "climate.c": { state: "heat", temperature: 24 } }]],
  "weather-wow-card": [[1.2, { "weather.w": { state: "rainy" } }]],
  "temperature-wow-card": [[0.8, { "sensor.t": { state: 24.5 } }], [2.4, { "sensor.t": { state: 27 } }]],
  "light-wow-card": [[0.8, { "light.l": { state: "off" } }], [2, { "light.l": { state: "on", brightness: 255 } }]],
  "scene-wow-card": [[1, { "scene.s": { state: "now" }, "light.l": { state: "on", brightness: 120 } }]],
  "cover-wow-card": [[0.6, { "cover.v": { state: "closing", current_position: 20 } }]],
  "cover-wow-group-card": [[0.6, { "cover.w": { state: "opening", current_position: 100 } }]],
  "door-wow-card": [[1.2, { "binary_sensor.d": { state: "off" } }]],
  "alarm-wow-card": [[0.8, { "alarm_control_panel.a": { state: "arming" } }], [2.8, { "alarm_control_panel.a": { state: "armed_away" } }]],
  "control-wow-card": [[0.8, { "switch.s": { state: "off" } }], [1.6, { "script.x": { state: "on" } }], [3.2, { "script.x": { state: "off" } }]],
  "control-wow-button": [[0.8, { "switch.s": { state: "off" } }], [2.4, { "switch.s": { state: "on" } }]],
  "person-wow-card": [[1, { "person.p": { state: "not_home" }, "device_tracker.p": { state: "not_home" } }]],
  "radar-wow-card": [[1, { "binary_sensor.win": { state: "on" } }]],
  "radar-wow-card#care": [[1.2, { "sensor.hall_motion_battery": { state: 12 } }]],
  "radar-wow-card#safety": [[1.2, { "binary_sensor.k_smoke": { state: "on" } }]],
  "safety-wow-card": [[1.2, { "binary_sensor.k_smoke": { state: "on" } }]],
  "wow-settings-card": [[1, { __click: "By the hour" }], [2.6, { __click: "Italy F1·F2·F3" }]],
  // Water rises with the leak; then the main valve closes and opening it again takes a hold.
  // Water keeps running: the meter moves 0.1 L a second, 6 L/min, and the litres of today go up.
  // 44 minutes into a wash, then the spin starts: the drum goes from swaying to spinning fast.
  "appliance-wow-card": [[1.4, { "sensor.washer_power": { state: "1220" } }]],
  // A stuffy bedroom; the window opens, the haze clears as CO₂ falls, and it says the window can be closed.
  "air-wow-card": [[1.2, { "binary_sensor.bedroom_window": { state: "on" } }], [2.2, { "sensor.bedroom_co2": { state: "1010" } }], [3, { "sensor.bedroom_co2": { state: "780" } }], [3.8, { "sensor.bedroom_co2": { state: "640" } }]],
  // It starts raining: the cistern fills with ripples and bubbles, and the rain that came in shows at once.
  "tank-wow-card": [[1.2, { "sensor.rain_cistern": { state: "3260" } }], [2, { "sensor.rain_cistern": { state: "3340" } }], [2.8, { "sensor.rain_cistern": { state: "3430" } }], [3.6, { "sensor.rain_cistern": { state: "3520" } }]],
  "meter-wow-card": [[1, { "sensor.water_meter": { state: "312.5001" } }], [2, { "sensor.water_meter": { state: "312.5002" } }], [3, { "sensor.water_meter": { state: "312.5003" } }]],
  "water-wow-card": [[1, { "binary_sensor.bath_leak": { state: "on" } }], [3.2, { "valve.main": { state: "closed" } }]],
  // Evening in the living room: someone comes in, the lamps light up one by one, and the window opens.
  // Home at night: the car is plugged in, it starts charging, energy runs down the cable and the battery rises.
  "ev-wow-card": [[0.8, { "sensor.car_charging": { state: "charging" }, "binary_sensor.wallbox_charging": { state: "on" }, "sensor.wallbox_charge_power": { state: "7100" } }], [1.8, { "sensor.car_battery": { state: "68" }, "sensor.car_range": { state: "282" } }], [2.8, { "sensor.car_battery": { state: "72" }, "sensor.car_range": { state: "299" } }]],
  "room-wow-card": [[0.7, { "binary_sensor.living_presence": { state: "on" } }], [1.4, { "light.l": { state: "on", brightness: 220 } }], [2.2, { "light.reading": { state: "on", brightness: 200 } }], [3, { "binary_sensor.win": { state: "on" } }]],
};

/*
 * Richer setups than the test harness gives, for cards whose best side needs more entities.
 * states: { entity_id: [state, attributes] }; their names are kept.
 */
const W = { unit_of_measurement: "W", device_class: "power", state_class: "measurement" };
const V = { unit_of_measurement: "V", device_class: "voltage", state_class: "measurement" };
const C = { unit_of_measurement: "°C", device_class: "temperature", state_class: "measurement" };
const CELLS = [3.331, 3.334, 3.329, 3.336, 3.332, 3.338, 3.33, 3.335, 3.327, 3.333, 3.337, 3.331, 3.334, 3.342, 3.33, 3.332];
const SMOKE = (dc, friendly_name) => ["off", { device_class: dc, friendly_name }];
const BAT = (v, friendly_name) => [String(v), { device_class: "battery", unit_of_measurement: "%", friendly_name }];
const EXTRA = {
  // Half way through a clean: the study and the bathroom are done.
  "vacuum-wow-card": {
    config: { entity: "vacuum.robot", name: "Robot", layout: "full" },
    states: {
      "vacuum.robot": ["cleaning", { battery_level: 82, current_segment: 2, completed_segments: [6, 5, 3] }],
      "sensor.robot_cleaning_progress": ["30", { unit_of_measurement: "%" }],
      "camera.robot_map": ["idle", {
        rooms: {
          1: { room_id: 1, name: "Living room", type: 1, x0: -4000, y0: -2000, x1: 1000, y1: 2000, floor_material: "Wood" },
          2: { room_id: 2, name: "Kitchen", type: 4, x0: 1000, y0: -2000, x1: 4000, y1: 500, floor_material: "Tile" },
          3: { room_id: 3, name: "Hall", type: 8, x0: 1000, y0: 500, x1: 4000, y1: 2000, floor_material: "Wood" },
          4: { room_id: 4, name: "Bedroom", type: 2, x0: 4000, y0: -2000, x1: 7500, y1: 1200, floor_material: "Wood" },
          5: { room_id: 5, name: "Bathroom", type: 6, x0: 4000, y0: 1200, x1: 7500, y1: 3200, floor_material: "Tile" },
          6: { room_id: 6, name: "Study", type: 3, x0: -1000, y0: 2000, x1: 1000, y1: 4600, floor_material: "Wood" },
        },
        furnitures: [["Double bed", 5600, -1900, 1500, 1900], ["Sofa", -3900, -1500, 900, 2000], ["Coffee table", -2300, -400, 1000, 700], ["Toilet", 6800, 2500, 400, 600], ["Desk", -700, 3900, 1400, 600]].map(([type, x0, y0, width, height]) => ({ type, x0, y0, width, height })),
        carpets: [[-2800, -1000, -900, 900]], charger_position: { x: 1600, y: 1800, a: 270 }, vacuum_position: { x: 1600, y: 1500, a: 270 },
      }],
    },
    reg: { entities: Object.fromEntries(["vacuum.robot", "sensor.robot_cleaning_progress", "camera.robot_map"].map((id) => [id, { entity_id: id, device_id: "robot" }])) },
  },
  // A black side by side, closed: the story opens it.
  "fridge-wow-card": { config: { entity: "climate.fridge_fridge", name: "Fridge", model: "side", color: "#1d1f24" } },
  // Plugged in at night with no sun, waiting; the story starts the charge.
  "ev-wow-card": {
    config: { entity: "sensor.car_battery", name: "Titan" },
    states: {
      "sensor.car_charging": ["stopped", { device_class: "enum", options: ["charging", "complete", "disconnected", "stopped"] }],
      "binary_sensor.wallbox_charging": ["off", { device_class: "battery_charging" }],
      "sensor.wallbox_charge_power": ["0", W],
      "sensor.wallbox_photovoltaic_power": ["0", W],
      "sensor.wallbox_charge_energy": ["0", { device_class: "energy", unit_of_measurement: "kWh" }],
    },
  },
  // The living room at night, lights off and nobody in yet; the heating keeps it warm.
  "room-wow-card": {
    config: { area: "living_room" },
    reg: { entities: Object.fromEntries(["light.reading", "light.ceiling", "binary_sensor.living_presence", "sensor.living_t"].map((id) => [id, { entity_id: id, area_id: "living_room" }])) },
    states: {
      "light.l": ["off", { friendly_name: "Living room lamp", rgb_color: [255, 150, 70] }],
      "light.reading": ["off", { friendly_name: "Reading lamp", color_temp_kelvin: 4200 }],
      "light.ceiling": ["off", { friendly_name: "Living room ceiling" }],
      "binary_sensor.living_presence": ["off", { device_class: "occupancy", friendly_name: "Living room presence" }],
      "binary_sensor.win": ["off", { device_class: "window", friendly_name: "Living room window" }],
      "sensor.living_t": ["21.4", { device_class: "temperature", unit_of_measurement: "°C", friendly_name: "Living room temperature" }],
      "sensor.h": ["48", { device_class: "humidity", unit_of_measurement: "%", friendly_name: "Living room humidity" }],
      "sensor.p": ["140", { device_class: "power", unit_of_measurement: "W", friendly_name: "TV power" }],
      "sun.sun": ["below_horizon", {}],
    },
  },
  // Maintenance: a battery runs low during the recording, next to an update waiting to be installed.
  "radar-wow-card#care": {
    height: 250,
    config: { preset: "care" },
    states: {
      "sensor.soc": BAT(64, "Home battery"),
      "sensor.hall_motion_battery": BAT(23, "Hall thermometer battery"), "sensor.front_door_battery": BAT(8, "Mailbox battery"),
      "sensor.kitchen_window_battery": BAT(71, "Kitchen window battery"),
      "update.kitchen_plug_firmware": ["on", { friendly_name: "Kitchen plug firmware", installed_version: "1.2.0", latest_version: "1.3.0", supported_features: 1 }],
    },
  },
  // Safety: a window is tampered with, then smoke in the kitchen goes first.
  "radar-wow-card#safety": {
    height: 190,
    config: { preset: "safety" },
    states: {
      "binary_sensor.k_smoke": SMOKE("smoke", "Kitchen smoke"), "binary_sensor.b_co": SMOKE("carbon_monoxide", "Boiler room CO"),
      "binary_sensor.w_tamper": ["on", { device_class: "tamper", friendly_name: "Office window tamper" }],
    },
  },
  // Calm, then smoke in the kitchen: the card grows, so the frame is as tall as the alarm.
  "safety-wow-card": {
    height: 340,
    config: { entities: ["binary_sensor.k_smoke", "binary_sensor.l_smoke", "binary_sensor.b_co", "binary_sensor.k_gas"] },
    states: {
      "binary_sensor.k_smoke": SMOKE("smoke", "Kitchen smoke detector"), "binary_sensor.l_smoke": SMOKE("smoke", "Living room smoke detector"),
      "binary_sensor.b_co": SMOKE("carbon_monoxide", "Boiler room CO detector"), "binary_sensor.k_gas": SMOKE("gas", "Kitchen gas detector"),
    },
  },
  // The night warning shows when recorded after 6:00: every hour from 1:00 to 5:00 had water.
  // The home's price, from fixed to by the hour, then Italy's periods: the 24-hour strips change. Only the price section,
  // and a palette from every frame, or the periods' pink and green, which appear late, come out grey.
  "wow-settings-card": { height: 1300, crop: [186, 690], palette: "full" },
  // A real cycle, learnt from two past ones (yesterday and the day before), and the one running now.
  "appliance-wow-card": {
    config: { entity: "sensor.washer_power", price: 0.2 },
    states: { "sensor.washer_power": ["110", { device_class: "power", unit_of_measurement: "W" }] },
    history: { "sensor.washer_power": washerHistory(44) },
  },
  "air-wow-card": {
    config: { entity: "sensor.bedroom_co2", window_entity: "binary_sensor.bedroom_window" },
    states: {
      "sensor.bedroom_co2": ["1340", { device_class: "carbon_dioxide", unit_of_measurement: "ppm" }],
      "sensor.bedroom_pm25": ["14", { device_class: "pm25", unit_of_measurement: "µg/m³" }],
      "sensor.bedroom_humidity": ["52", { device_class: "humidity", unit_of_measurement: "%" }],
      "binary_sensor.bedroom_window": ["off", { device_class: "window" }],
    },
    reg: {
      entities: Object.fromEntries(["sensor.bedroom_co2", "sensor.bedroom_pm25", "sensor.bedroom_humidity"].map((id) => [id, { entity_id: id, device_id: "air", area_id: "bedroom" }])),
      devices: { air: { id: "air", name: "Air monitor", area_id: "bedroom" } },
      areas: { bedroom: { area_id: "bedroom", name: "Bedroom" } },
    },
    history: { "sensor.bedroom_co2": bedroomCo2() },
  },
  "tank-wow-card": {
    config: { entity: "sensor.rain_cistern", capacity: 5000 },
    states: { "sensor.rain_cistern": ["3200", { device_class: "volume_storage", unit_of_measurement: "L" }] },
    history: { "sensor.rain_cistern": cistern() },
  },
  "meter-wow-card": {
    config: { entity: "sensor.water_meter", price: 2.1 },
    states: { "sensor.water_meter": ["312.5", { device_class: "water", state_class: "total_increasing", unit_of_measurement: "m³" }] },
    stats: { "sensor.water_meter": {
      hours: { 1: 4, 2: 3, 3: 4, 4: 3, 5: 4, 6: 12, 7: 85, 8: 120, 9: 40, 10: 18, 11: 9, 12: 30, 13: 55, 14: 22, 15: 8, 16: 10, 17: 26, 18: 48, 19: 95, 20: 60, 21: 30, 22: 12 },
      five: [4, 0, 6, 0, 0, 0, 0, 0, 0, 0, 0, 30],
    } },
  },
  "water-wow-card": {
    height: 346,
    config: { entities: ["binary_sensor.bath_leak", "binary_sensor.sink_leak", "binary_sensor.washer_leak"], valve: "valve.main" },
    states: {
      "binary_sensor.bath_leak": ["off", { device_class: "moisture", friendly_name: "Bathroom leak sensor" }],
      "binary_sensor.sink_leak": ["off", { device_class: "moisture", friendly_name: "Kitchen sink leak sensor" }],
      "binary_sensor.washer_leak": ["off", { device_class: "moisture", friendly_name: "Washing machine leak sensor" }],
      "valve.main": ["open", { device_class: "water", friendly_name: "Main water valve" }],
    },
  },
  "battery-health-wow-card": {
    config: {
      soh_entity: "sensor.soh", soc_entity: "sensor.soc", chemistry: "lfp", cycles_entity: "sensor.bh_cycles",
      cell_voltage_min_entity: "sensor.bh_vmin", cell_voltage_max_entity: "sensor.bh_vmax",
      cell_temp_min_entity: "sensor.bh_tmin", cell_temp_max_entity: "sensor.bh_tmax",
      voltage_entity: "sensor.bh_v", current_entity: "sensor.bh_a",
      cell_entities: CELLS.map((_, i) => `sensor.bh_cell_${i + 1}`),
    },
    states: {
      "sensor.bh_cycles": ["412", { state_class: "total_increasing" }],
      "sensor.bh_vmin": [String(Math.min(...CELLS)), V], "sensor.bh_vmax": [String(Math.max(...CELLS)), V],
      "sensor.bh_tmin": ["22.4", C], "sensor.bh_tmax": ["25.8", C],
      "sensor.bh_v": ["53.3", V], "sensor.bh_a": ["-6.2", { unit_of_measurement: "A", device_class: "current", state_class: "measurement" }],
      ...Object.fromEntries(CELLS.map((v, i) => [`sensor.bh_cell_${i + 1}`, [String(v), { ...V, friendly_name: `Cell ${i + 1}` }]])),
    },
  },
  "consumption-wow-card": {
    config: { total_entity: "sensor.total", entities: ["sensor.c_oven", "sensor.c_dish", "sensor.c_wash", "sensor.c_fridge", "sensor.c_tv"] },
    states: {
      "sensor.c_oven": ["2100", { ...W, friendly_name: "Oven" }], "sensor.c_dish": ["780", { ...W, friendly_name: "Dishwasher" }],
      "sensor.c_wash": ["420", { ...W, friendly_name: "Washing machine" }], "sensor.c_fridge": ["95", { ...W, friendly_name: "Fridge" }],
      "sensor.c_tv": ["70", { ...W, friendly_name: "TV" }],
    },
  },
};

/* Hero: a dashboard-like collage, positions in px on an 840 px wide canvas. */
const HERO = { w: 840, h: 472, cards: [
  ["energy-flow-wow-card", 12, 12], ["battery-wow-card", 12, 336],
  ["weather-wow-card", 428, 12], ["light-wow-card", 428, 208], ["cover-wow-card", 428, 340],
] };

const only = process.argv.slice(2);
const tmp = mkdtempSync(join(tmpdir(), "wow-images-"));
const server = spawn(process.execPath, [join(ROOT, "scripts", "serve.mjs")], { env: { ...process.env, PORT: String(PORT) }, stdio: "ignore" });

try {
  execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
  await new Promise((r) => setTimeout(r, 500));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
  mkdirSync(OUT, { recursive: true });
  const heroCards = new Set(HERO.cards.map(([c]) => c));
  const clips = {};

  for (const [key, [file, name]] of Object.entries(CARDS)) {
    const card = key.split("#")[0];
    if (only.length && !only.includes(file) && !(only.includes("hero") && heroCards.has(key))) continue;
    const dir = join(tmp, file);
    mkdirSync(dir);
    await page.goto(`http://localhost:${PORT}/tests/harness/index.html?c=${card}&m=plain&theme=dark&lang=en`);
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 20_000 });
    // Same cell size Home Assistant gives the card, readable names, then a fresh start so the intro animation is recorded.
    await page.evaluate(([w, name, card, extra]) => {
      const el = window.__card, slot = document.getElementById("slot");
      if (extra?.config) el.setConfig({ type: `custom:${card}`, ...extra.config });
      const rows = el.getGridOptions?.().rows;
      slot.style.width = `${w}px`;
      if (typeof rows === "number") { slot.style.height = `${rows * 56 + (rows - 1) * 8}px`; el.style.height = "100%"; }
      if (extra?.height) slot.style.height = `${extra.height}px`;
      const now = new Date().toISOString();
      const states = {};
      const base = window.__hass;
      for (const [id, s] of Object.entries(base.states)) {
        states[id] = { ...s, last_changed: s.last_changed || now, attributes: { ...s.attributes, friendly_name: name } };
        if (id.startsWith("scene.")) states[id].state = new Date(Date.now() - 3 * 864e5).toISOString();
      }
      for (const [id, [state, attributes]] of Object.entries(extra?.states || {})) {
        states[id] = { entity_id: id, state, attributes: { friendly_name: name, ...attributes }, last_changed: now, last_updated: now, context: { id: "x" } };
      }
      // Registries (entities, devices, areas) for cards that find their siblings on a device or in a room.
      const hass = { ...base, states, ...(extra?.reg ? { entities: { ...base.entities, ...extra.reg.entities }, devices: { ...base.devices, ...extra.reg.devices }, areas: { ...base.areas, ...extra.reg.areas } } : {}) };
      // Recorder statistics for the meter: hours of today (only those already over) and this hour's 5 minutes.
      if (extra?.stats) {
        const day0 = new Date(); day0.setHours(0, 0, 0, 0);
        const h0 = Math.floor(Date.now() / 3600e3) * 3600e3;
        hass.callWS = async (m) => {
          if (m.type !== "recorder/statistics_during_period") return base.callWS(m);
          const o = {};
          for (const id of m.statistic_ids) {
            const st = extra.stats[id] || {};
            o[id] = m.period === "5minute"
              ? (st.five || []).map((change, i) => ({ start: h0 + i * 300e3, change }))
              : Object.entries(st.hours || {}).map(([h, change]) => ({ start: day0.getTime() + Number(h) * 3600e3, change })).filter((r) => r.start < h0);
          }
          return o;
        };
      }
      // The recorder's history, for cards that learn from the past (the appliance's cycles).
      if (extra?.history) {
        const prev = hass.callWS;
        hass.callWS = async (m) => m.type !== "history/history_during_period" ? prev(m)
          : Object.fromEntries(Object.entries(extra.history).map(([id, pts]) => [id, pts.map(([ago, v]) => ({ lu: (Date.now() - ago) / 1000, s: String(v) }))]));
        hass.states = { ...hass.states, ...Object.fromEntries(Object.keys(extra.history).map((id) => [id, { ...hass.states[id], last_updated: new Date(Date.now() - extra.history[id].at(-1)[0]).toISOString() }])) };
      }
      slot.removeChild(el);
      el.hass = hass;
      if (extra?.stats || extra?.history) el.setConfig({ type: `custom:${card}`, ...extra.config }); // ask again, now with the statistics
      slot.appendChild(el);
      window.__step = (changes) => {
        // { __click: "Text" } presses the card's button with that text, for cards that change by hand (settings).
        if (changes.__click) {
          const b = [...el.shadowRoot.querySelectorAll("button")].find((x) => x.textContent.trim() === changes.__click);
          if (!b) throw new Error(`no button «${changes.__click}»`);
          b.click();
          return;
        }
        const at = new Date().toISOString();
        const next = { ...window.__cur, states: { ...window.__cur.states } };
        for (const [id, { state, ...attrs }] of Object.entries(changes)) {
          const old = next.states[id];
          next.states[id] = { ...old, state: state === "now" ? at : String(state ?? old.state), attributes: { ...old.attributes, ...attrs }, last_changed: at, last_updated: at };
        }
        window.__cur = next;
        el.hass = next;
      };
      window.__cur = hass;
    }, [WIDTH, name, card, EXTRA[key]]);
    const steps = [...(STORY[key] || [])];
    // Every frame must have the same size for ffmpeg: cards without grid rows keep their first height.
    await page.waitForTimeout(400);
    await page.evaluate(() => { const slot = document.getElementById("slot"); if (!slot.style.height) slot.style.height = `${slot.offsetHeight}px`; });
    const box = page.locator("#slot");
    const start = Date.now();
    for (let i = 0; i < FPS * SECONDS; i++) {
      while (steps.length && steps[0][0] * 1000 <= Date.now() - start) await page.evaluate((c) => window.__step(c), steps.shift()[1]);
      const path = join(dir, `${String(i).padStart(3, "0")}.png`);
      const crop = EXTRA[key]?.crop; // [top, height]: only part of a tall card
      if (crop) { const bb = await box.boundingBox(); await page.screenshot({ path, animations: "allow", clip: { x: bb.x, y: bb.y + crop[0], width: bb.width, height: crop[1] } }); }
      else await box.screenshot({ path, animations: "allow" });
      const wait = start + ((i + 1) * 1000) / FPS - Date.now();
      if (wait > 0) await page.waitForTimeout(wait);
    }
    clips[key] = dir;
    if (!only.length || only.includes(file)) {
      gif(join(dir, "%03d.png"), join(OUT, `${file}.gif`), false, EXTRA[key]?.palette);
      console.log(`  ${file}.gif  ${(statSync(join(OUT, `${file}.gif`)).size / 1024).toFixed(0)} KB`);
    }
  }
  await browser.close();

  if (!only.length || only.includes("hero")) {
    const inputs = [], chain = [];
    let last = "0:v";
    HERO.cards.forEach(([card, x, y], i) => {
      inputs.push("-framerate", String(FPS), "-i", join(clips[card], "%03d.png"));
      const out = i === HERO.cards.length - 1 ? "v" : `o${i}`;
      chain.push(`[${last}][${i + 1}:v]overlay=${x}:${y}:shortest=1[${out}]`);
      last = out;
    });
    const mp4 = join(tmp, "hero.mp4");
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", `color=c=#0d1117:s=${HERO.w}x${HERO.h}:r=${FPS}`, ...inputs,
      "-filter_complex", chain.join(";"), "-map", "[v]", "-frames:v", String(FPS * SECONDS), "-pix_fmt", "yuv444p", "-crf", "8", mp4]);
    gif(mp4, join(OUT, "hero.gif"), true);
    console.log(`  hero.gif  ${(statSync(join(OUT, "hero.gif")).size / 1024).toFixed(0)} KB`);
  }
} finally {
  server.kill();
  rmSync(tmp, { recursive: true, force: true });
}

/* Two-pass palette: much smaller and cleaner than ffmpeg's default GIF palette. */
function gif(input, output, isVideo = false, stats = "diff") {
  const src = isVideo ? ["-i", input] : ["-framerate", String(FPS), "-i", input];
  const palette = `${output}.palette.png`;
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...src, "-vf", `palettegen=max_colors=128:stats_mode=${stats}`, palette]);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...src, "-i", palette, "-lavfi", "paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle", "-loop", "0", output]);
  rmSync(palette);
}
