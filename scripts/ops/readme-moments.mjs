#!/usr/bin/env node
/*
 * Records the README moments that need more than one card: wave.gif (arming seals a whole home, and the
 * open garage gets its warning) and rewind.gif (the car's fullscreen view goes back over two days).
 * Everything is made up here. Needs dist/ (npm run build) and ffmpeg. Usage: make moments [ONLY="wave"]
 */
import { chromium } from "@playwright/test";
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const PORT = Number(process.env.PORT || 8798);
const only = process.argv.slice(2), wanted = (n) => !only.length || only.includes(n);
const tmp = mkdtempSync(join(tmpdir(), "wow-moments-"));
const server = spawn(process.execPath, [join(ROOT, "scripts", "serve.mjs")], { env: { ...process.env, PORT: String(PORT) }, stdio: "ignore" });

/* A home in the evening, in the page: window.__home = { mount(tag, config, style), set({ id: state }) }. */
const home = async () => {
  const { makeHass } = await import("/tests/harness/hass-mock.js");
  const base = makeHass({ name: "Home", dark: true, lang: "en" }), H = 36e5, now = Date.now(), iso = (t) => new Date(t).toISOString();
  const states = { ...base.states }, entities = { ...base.entities }, cards = [];
  const put = (id, state, friendly_name, attributes = {}, ago = 5) => (states[id] = { entity_id: id, state: String(state), attributes: { friendly_name, ...attributes }, last_changed: iso(now - ago * H), last_updated: iso(now - 6e4), context: { id: "x" } });
  const W = { device_class: "power", unit_of_measurement: "W", state_class: "measurement" }, pct = { device_class: "battery", unit_of_measurement: "%", state_class: "measurement" }, deg = { device_class: "temperature", unit_of_measurement: "°C", state_class: "measurement" };
  put("alarm_control_panel.home", "disarmed", "Home", { supported_features: 7, code_arm_required: false });
  put("binary_sensor.garage", "on", "Garage door", { device_class: "garage_door" }, 0.4);
  put("binary_sensor.front", "off", "Front door", { device_class: "door" });
  put("sensor.sun", 3240, "Solar", W); put("sensor.export", 960, "Export", W); put("sensor.import", 0, "Grid", W);
  put("sensor.store_w", 1100, "Battery", W); put("sensor.store", 74, "Home battery", pct); put("sensor.bedroom", 19.4, "Bedroom", deg);
  put("climate.living", "heat", "Living room", { current_temperature: 20.6, temperature: 21.5, hvac_modes: ["off", "heat"], hvac_action: "heating", min_temp: 7, max_temp: 30, supported_features: 385 });
  put("light.reading", "on", "Reading lamp", { brightness: 210, color_mode: "rgb", rgb_color: [255, 178, 92], supported_color_modes: ["rgb"] });
  put("light.ceiling", "on", "Ceiling", { brightness: 150, color_mode: "rgb", rgb_color: [120, 160, 255], supported_color_modes: ["rgb"] });
  put("cover.blind", "open", "Living blind", { current_position: 70, supported_features: 15, device_class: "shutter" });
  put("weather.home", "partlycloudy", "Weather", { temperature: 14, humidity: 58, wind_speed: 12, pressure: 1018, temperature_unit: "°C", wind_speed_unit: "km/h", pressure_unit: "hPa" });
  const clock = (h, m) => { const d = new Date(now + 864e5); d.setHours(h, m, 0, 0); return d.toISOString(); };
  put("sun.sun", "above_horizon", "Sun", { next_rising: clock(8, 14), next_setting: clock(17, 32), elevation: 30, azimuth: 180 });
  for (const id of ["light.reading", "light.ceiling", "climate.living", "cover.blind"]) entities[id] = { entity_id: id, area_id: "living" };
  // The car: two trips and two charges in two days.
  const hist = {}, line = (id, pts) => { hist[id] = pts.map(([ago, s]) => ({ s: String(s), lu: (now - ago * H) / 1000 })); };
  const ramp = (from, to, a, b, step = 0.25) => Array.from({ length: Math.round((a - b) / step) + 1 }, (_, i) => [a - i * step, Math.round(from + ((to - from) * i * step) / (a - b))]);
  line("sensor.car_battery", [[200, 71], [52, 71], ...ramp(71, 48, 47, 45.5), ...ramp(48, 86, 40, 35), ...ramp(86, 52, 22, 20), ...ramp(52, 64, 2, 0)]);
  line("sensor.car_range", [[200, 298], [52, 298], ...ramp(298, 201, 47, 45.5), ...ramp(201, 361, 40, 35), ...ramp(361, 218, 22, 20), ...ramp(218, 268, 2, 0)]);
  line("sensor.car_odometer", [[200, 33060], ...ramp(33060, 33150, 47, 45.5), ...ramp(33150, 33276, 22, 20)]);
  const on = (y, n) => [[200, n], [40, y], [35, n], [2, y]];
  line("sensor.wallbox_charge_power", on(7100, 0)); line("sensor.wallbox_photovoltaic_power", [[200, 0], [40, 0], [2, 4000]]);
  line("sensor.car_charging", [[200, "disconnected"], [41, "stopped"], [40, "charging"], [35, "complete"], [23, "disconnected"], [2.2, "stopped"], [2, "charging"]]);
  line("binary_sensor.wallbox_charging", on("on", "off"));
  const callWS = async (m) => (m.type !== "history/history_during_period" ? base.callWS(m) : Object.fromEntries(m.entity_ids.map((id) => [id, hist[id] || [{ s: states[id]?.state ?? "0", lu: (now - 200 * H) / 1000 }]])));
  let hass = { ...base, states, entities, callWS, areas: { ...base.areas, living: { area_id: "living", name: "Living room" } } };
  globalThis.__home = {
    mount: async (tag, config, style, parent = document.body) => {
      await customElements.whenDefined(tag);
      const e = document.createElement(tag); e.setConfig({ type: `custom:${tag}`, ...config }); e.style.cssText = style; parent.append(e); e.hass = hass; cards.push(e); return e;
    },
    set: (changes) => { const next = { ...hass.states }; for (const [id, state] of Object.entries(changes)) next[id] = { ...next[id], state, last_changed: iso(Date.now()), last_updated: iso(Date.now()) }; hass = { ...hass, states: next }; cards.forEach((c) => (c.hass = hass)); },
  };
};

async function open(browser, width, height) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme: "dark" });
  page.on("pageerror", (e) => { throw e; });
  await page.goto(`http://localhost:${PORT}/tests/harness/index.html`);
  await page.waitForFunction(() => window.__ready === true);
  await page.addStyleTag({ content: "body{padding:0;background:#0d1117;overflow:hidden}#slot{display:none}" });
  await page.evaluate(home);
  return page;
}
const shooter = (page, name) => { const dir = join(tmp, name); mkdirSync(dir); let n = 0; return { dir, shot: async () => page.screenshot({ path: join(dir, `${String(n++).padStart(3, "0")}.png`), animations: "allow" }) }; };

async function wave(browser) {
  const page = await open(browser, 1140, 640), { dir, shot } = shooter(page, "wave"), FPS = 12;
  await page.evaluate(async () => {
    const at = (x, y, w, h) => `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px`, m = window.__home.mount;
    await m("alarm-wow-card", { entity: "alarm_control_panel.home", layout: "medium" }, at(12, 12, 364, 184));
    await m("door-wow-card", { entity: "binary_sensor.garage" }, at(12, 204, 178, 184));
    await m("cover-wow-card", { entity: "cover.blind" }, at(198, 204, 178, 184));
    await m("room-wow-card", { area: "living" }, at(12, 396, 364, 232));
    await m("energy-flow-wow-card", { solar_entity: "sensor.sun", grid_buy_entity: "sensor.import", grid_sell_entity: "sensor.export", battery_power_entity: "sensor.store_w", battery_soc_entity: "sensor.store" }, at(388, 12, 364, 320));
    await m("battery-wow-card", { entity: "sensor.store", power_entity: "sensor.store_w" }, at(388, 340, 178, 120));
    await m("temperature-wow-card", { entity: "sensor.bedroom" }, at(574, 340, 178, 120));
    await m("climate-wow-card", { entity: "climate.living" }, at(388, 468, 178, 160));
    await m("light-wow-card", { entity: "light.reading" }, at(574, 468, 178, 160));
    await m("ev-wow-card", { entity: "sensor.car_battery", name: "Titan", layout: "full" }, at(764, 12, 364, 420));
    await m("weather-wow-card", { entity: "weather.home" }, at(764, 440, 364, 188));
    // The wave is stepped frame by frame, so its own clean-up has to wait.
    const T = window.setTimeout; window.setTimeout = (f, ms, ...a) => T(f, ms > 5000 ? ms * 20 : ms, ...a);
  });
  await page.waitForTimeout(3500);
  for (let i = 0; i < 6; i++) await shot();
  await page.evaluate(() => { window.__home.set({ "alarm_control_panel.home": "armed_away" }); window.__w = document.querySelector(".wow-wave").getAnimations({ subtree: true }); window.__w.forEach((a) => a.pause()); });
  for (let i = 0; i < 5 * FPS; i++) { await page.evaluate((t) => window.__w.forEach((a) => (a.currentTime = t)), (i * 1000) / FPS); await shot(); }
  gif(dir, "wave", FPS, 860);
}

async function rewind(browser) {
  const page = await open(browser, 560, 620), { dir, shot } = shooter(page, "rewind"), FPS = 10;
  await page.evaluate(async () => { const e = await window.__home.mount("ev-wow-card", { entity: "sensor.car_battery", name: "Titan", layout: "full" }, "position:absolute;left:12px;top:12px;width:400px;height:420px"); window.__ev = e; });
  await page.waitForTimeout(1200);
  await page.mouse.click(212, 150); // the car
  await page.waitForFunction(() => document.querySelector("wow-sheet")?._rw?.H, null, { timeout: 20_000 });
  await page.waitForTimeout(1500);
  for (let i = 0; i < 8; i++) await shot();
  const FRAMES = 64;
  for (let i = 0; i < FRAMES; i++) { // from 50 hours ago up to now
    await page.evaluate((f) => { const u = document.querySelector("wow-sheet")._rw, i = document.querySelector("wow-sheet").shadowRoot.querySelector(".rw input"), ago = 50 * 36e5 * (1 - f); i.value = i.max * (1 - ago / (u.t1 - u.t0)); i.dispatchEvent(new Event("input")); }, i / (FRAMES - 1));
    await page.waitForTimeout(40);
    await shot();
  }
  for (let i = 0; i < 6; i++) await shot();
  gif(dir, "rewind", FPS, 480);
}

function gif(dir, name, fps, width) {
  const out = join(ROOT, "docs", "images", `${name}.gif`), pal = join(dir, "palette.png"), src = ["-framerate", String(fps), "-i", join(dir, "%03d.png")], scale = `scale=${width}:-1:flags=lanczos`;
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...src, "-vf", `${scale},palettegen=max_colors=128:stats_mode=full`, pal]);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...src, "-i", pal, "-lavfi", `${scale}[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`, "-loop", "0", out]);
  console.log(`  ${name}.gif  ${(statSync(out).size / 1024).toFixed(0)} KB`);
}

try {
  await new Promise((r) => setTimeout(r, 500));
  const browser = await chromium.launch();
  await Promise.all([wanted("wave") && wave(browser), wanted("rewind") && rewind(browser)]);
  await browser.close();
} finally {
  server.kill();
  rmSync(tmp, { recursive: true, force: true });
}
