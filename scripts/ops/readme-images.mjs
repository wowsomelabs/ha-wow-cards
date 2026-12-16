#!/usr/bin/env node
/*
 * Records the README animations from the test harness: one GIF per card plus the hero.
 * Needs dist/ (npm run build), the harness server and ffmpeg. Usage: make images
 */
import { chromium } from "@playwright/test";
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = join(ROOT, "docs", "images");
const PORT = Number(process.env.PORT || 8799);
const WIDTH = 400; // shown at 200 px in the README table, so it stays sharp on high-density screens
const FPS = 10;
const SECONDS = 4;

/* README file name, and the entity name shown on the card. */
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
  "wow-migrator-card": ["migrator", "Home"],
};

/*
 * What happens during each recording: the cards only move when their data changes, so each one
 * gets a short story. Steps: [second, { entity_id: { state, ...attributes } }].
 */
const STORY = {
  "energy-wow-card": [[0.8, { "sensor.p": { state: 1800 } }], [2.4, { "sensor.p": { state: 3200 } }]],
  "battery-wow-card": [[0.8, { "sensor.batt_p": { state: 2400 }, "sensor.soc": { state: 63 } }], [2.6, { "sensor.soc": { state: 68 } }]],
  "energy-flow-wow-card": [[0.8, { "sensor.p": { state: 3100 }, "sensor.total": { state: 0 }, "sensor.grid_out": { state: 900 }, "sensor.batt_p": { state: 1200 } }]],
  "battery-health-wow-card": [[1, { "sensor.soc": { state: 85 } }]],
  "consumption-wow-card": [[1, { "sensor.total": { state: 2300 } }]],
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

  for (const [card, [file, name]] of Object.entries(CARDS)) {
    if (only.length && !only.includes(file) && !(only.includes("hero") && heroCards.has(card))) continue;
    const dir = join(tmp, file);
    mkdirSync(dir);
    await page.goto(`http://localhost:${PORT}/tests/harness/index.html?c=${card}&m=plain&theme=dark&lang=en`);
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 20_000 });
    // Same cell size Home Assistant gives the card, readable names, then a fresh start so the intro animation is recorded.
    await page.evaluate(([w, name]) => {
      const el = window.__card, slot = document.getElementById("slot");
      const rows = el.getGridOptions?.().rows;
      slot.style.width = `${w}px`;
      if (typeof rows === "number") { slot.style.height = `${rows * 56 + (rows - 1) * 8}px`; el.style.height = "100%"; }
      const now = new Date().toISOString();
      const states = {};
      const base = window.__hass;
      for (const [id, s] of Object.entries(base.states)) {
        states[id] = { ...s, last_changed: s.last_changed || now, attributes: { ...s.attributes, friendly_name: name } };
        if (id.startsWith("scene.")) states[id].state = new Date(Date.now() - 3 * 864e5).toISOString();
      }
      const hass = { ...base, states };
      slot.removeChild(el);
      el.hass = hass;
      slot.appendChild(el);
      window.__step = (changes) => {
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
    }, [WIDTH, name]);
    const steps = [...(STORY[card] || [])];
    const box = page.locator("#slot");
    const start = Date.now();
    for (let i = 0; i < FPS * SECONDS; i++) {
      while (steps.length && steps[0][0] * 1000 <= Date.now() - start) await page.evaluate((c) => window.__step(c), steps.shift()[1]);
      await box.screenshot({ path: join(dir, `${String(i).padStart(3, "0")}.png`), animations: "allow" });
      const wait = start + ((i + 1) * 1000) / FPS - Date.now();
      if (wait > 0) await page.waitForTimeout(wait);
    }
    clips[card] = dir;
    if (!only.length || only.includes(file)) {
      gif(join(dir, "%03d.png"), join(OUT, `${file}.gif`));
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
function gif(input, output, isVideo = false) {
  const src = isVideo ? ["-i", input] : ["-framerate", String(FPS), "-i", input];
  const palette = `${output}.palette.png`;
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...src, "-vf", "palettegen=max_colors=128:stats_mode=diff", palette]);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...src, "-i", palette, "-lavfi", "paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle", "-loop", "0", output]);
  rmSync(palette);
}
