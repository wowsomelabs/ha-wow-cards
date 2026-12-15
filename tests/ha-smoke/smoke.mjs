/*
 * Prueba de humo en un Home Assistant REAL (contenedor Docker, versión estable o beta).
 *
 * 1. Completa el asistente de bienvenida por la API y consigue un token.
 * 2. Añade wow-cards.js como recurso y crea un panel con TODAS las tarjetas.
 * 3. Abre el panel en Chromium y comprueba que ninguna tarjeta sale como error y que
 *    no hay excepciones de las WOW Cards.
 *
 * Uso (lo hace la pipeline nocturna): HA en http://localhost:8123 con dist/ copiado en
 * config/www/, y luego `node tests/ha-smoke/smoke.mjs`.
 */
import { chromium } from "@playwright/test";
import { CARDS } from "../../src/cards.config.mjs";

const BASE = process.env.HA_URL || "http://localhost:8123";
const CLIENT = BASE + "/";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForHA() {
  for (let i = 0; i < 120; i++) {
    try { const r = await fetch(BASE + "/api/onboarding"); if (r.ok) return; } catch { /* arrancando */ }
    await sleep(2000);
  }
  throw new Error("Home Assistant no ha arrancado en 4 minutos");
}

async function onboard() {
  const u = await fetch(BASE + "/api/onboarding/users", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ client_id: CLIENT, name: "WOW", username: "wow", password: process.env.HA_PASSWORD || "wow-pruebas-" + Date.now(), language: "es" }),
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
  "energy-wow-card": { entity: "sensor.potencia_solar" },
  "battery-wow-card": { entity: "sensor.bateria_soc", power_entity: "sensor.bateria_potencia" },
  "energy-flow-wow-card": { solar_entity: "sensor.potencia_solar", home_entity: "sensor.consumo_casa", battery_power_entity: "sensor.bateria_potencia", battery_soc_entity: "sensor.bateria_soc" },
  "battery-health-wow-card": { soc_entity: "sensor.bateria_soc", soh_entity: "sensor.bateria_soc" },
  "consumption-wow-card": { total_entity: "sensor.consumo_casa" },
  "climate-wow-card": { entity: "climate.salon" },
  "weather-wow-card": { entity: "weather.demo_weather_south" },
  "temperature-wow-card": { entity: "sensor.temperatura_salon" },
  "light-wow-card": { entity: "light.lampara_salon" },
  "scene-wow-card": { entity: "scene.lectura" },
  "cover-wow-card": { entity: "cover.persiana_despacho" },
  "cover-wow-group-card": { entities: ["cover.persiana_despacho"] },
  "door-wow-card": { entity: "binary_sensor.puerta_garaje", control_entity: "input_boolean.rele_puerta" },
  "alarm-wow-card": { entity: "alarm_control_panel.casa" },
  "control-wow-card": { entities: ["input_boolean.lampara", "script.pulsar", "timer.horno"] },
  "control-wow-button": { entity: "input_boolean.lampara" },
  "person-wow-card": { entities: ["person.ana"] },
  "radar-wow-card": { preset: "doors" },
  "wow-migrator-card": {},
};

await waitForHA();
const tokens = await onboard();
const conn = ws(tokens.access_token);
await conn.ready;
const version = (await conn.call({ type: "get_config" })).version;
await conn.call({ type: "lovelace/resources/create", res_type: "module", url: "/local/wow-cards.js" });
const types = CARDS.flatMap((f) => f.cards.map((c) => c.type));
// Panel propio (desde 2026.x el panel principal es el «Resumen» automático de HA).
await conn.call({ type: "lovelace/dashboards/create", url_path: "wow-test", title: "WOW", mode: "storage", show_in_sidebar: true, require_admin: false });
await conn.call({ type: "lovelace/config/save", url_path: "wow-test", config: { title: "WOW", views: [{ title: "WOW", path: "wow", cards: types.map((t) => ({ type: "custom:" + t, ...(DASH[t] || {}) })) }] } });
conn.close();

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 3000 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error" && /wow/i.test(m.text())) errors.push(m.text());
  if (process.env.DEBUG) console.log("[consola]", m.type(), m.text().slice(0, 200));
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
const errCards = await page.locator("hui-error-card").count();
// Qué dice la primera tarjeta de error (en CI, para entender el fallo sin abrir nada).
if (errCards) report.push("Primera tarjeta de error: " + (await page.locator("hui-error-card").first().innerText()).replace(/\s+/g, " ").slice(0, 300));
await page.screenshot({ path: "ha-smoke.png", fullPage: true });
await browser.close();

console.log(`Home Assistant ${version}\n` + report.join("\n"));
console.log(`Tarjetas de error: ${errCards}`);
if (errors.length) console.log("Errores:\n  " + errors.join("\n  "));
if (fail || errCards || errors.length) {
  console.error("La prueba en Home Assistant real ha fallado.");
  process.exit(1);
}
console.log("Todas las WOW Cards cargan en Home Assistant " + version + ".");
