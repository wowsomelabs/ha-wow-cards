/*
 * Alerts and actions against a real Home Assistant: the automations the cards create are saved, and
 * a leak, a stuck valve, smoke, gas and a door left open send what they should to two pretend phones
 * (wow_lab registers them). Minutes run as seconds and the three cards go at the same time, so it takes
 * about a minute.
 *
 * Usage: node tests/ha-smoke/alerts.mjs, with the instance of `make test-ha` running.
 */
/* global T, __wowAlerts, __wowLoader */
import { chromium } from "@playwright/test";

const BASE = process.env.HA_URL || "http://localhost:8123";
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1200, height: 900 }, serviceWorkers: "block" });
let failed = 0;
const check = (name, ok, got) => { if (!ok) failed++; console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    ${JSON.stringify(got)}`}`); };
/* A page of its own for each card, which only listens to that card's messages. */
async function open(tag) {
  const page = await context.newPage();
  await page.goto(`${BASE}/wow-test/wow`);
  await page.waitForFunction(() => document.querySelector("home-assistant")?.hass?.states?.["sun.sun"] && globalThis.__wowLoader, null, { timeout: 60000 });
  // The cards are loaded; a page without them keeps the clock of this test on time.
  await page.evaluate(() => { history.pushState(null, "", "/profile/general"); window.dispatchEvent(new CustomEvent("location-changed")); });
  await page.waitForTimeout(1500);
  await page.evaluate(async (mine) => {
    await Promise.all(["water", "safety", "door", "alerts"].map((x) => __wowLoader.load(x)));
    const hass = () => document.querySelector("home-assistant").hass, sleep = (s) => new Promise((r) => setTimeout(r, s * 1000)), log = [];
    await hass().connection.subscribeEvents((e) => e.data.data.tag.startsWith(mine) && log.push(e.data), "wow_lab_message");
    const PH = ["mobile_app_ana_phone", "mobile_app_kitchen_tablet"], made = [];
    window.T = {
      sleep, log, hass,
      // Waits for n messages, or for a state, instead of guessing how long a busy computer takes.
      until: async (n) => { for (let i = 0; i < 100 && T.ana().length < n; i++) await sleep(0.2); await sleep(0.4); return T.ana(); },
      is: async (id, v) => { for (let i = 0; i < 100 && T.state(id) !== v; i++) await sleep(0.2); return T.state(id); },
      flag: (id, on) => hass().callService("input_boolean", on ? "turn_on" : "turn_off", { entity_id: `input_boolean.${id}` }),
      press: (action) => hass().callApi("POST", "events/mobile_app_notification_action", { action }),
      state: (id) => hass().states[id]?.state,
      // The card's own automation, saved through the same endpoint, with its minutes as seconds.
      make: async (tag, config, set, edit = (x) => x) => {
        const c = document.createElement(tag);
        c.setConfig({ type: `custom:${tag}`, language: "en", ...config });
        c.hass = hass();
        document.body.append(c);
        const a = __wowAlerts.automation(c, { phones: PH, loud: true, act: "none", run: "", remind: 0, after: 3, ...set }), id = c._alertSpec().id || `wow_alert_${c._alertSpec().key}`;
        c.remove();
        const fast = JSON.parse(edit(JSON.stringify(a)).replace(/"minutes":/g, '"seconds":'));
        await hass().callApi("POST", `config/automation/config/${id}`, fast);
        made.push(id);
        await sleep(1.5);
        log.length = 0;
        return id.toUpperCase();
      },
      drop: async () => { for (const id of made.splice(0)) await hass().callApi("DELETE", `config/automation/config/${id}`); log.length = 0; await sleep(1); },
      ana: () => log.filter((x) => x.phone === PH[0]).map((x) => (x.message === "clear_notification" ? "clear" : `${x.title} | ${x.message} | ${(x.data.actions || []).map((y) => y.title).join(",")} | ${x.data.push?.sound?.critical ? "loud" : "soft"}`)),
      both: () => new Set(log.map((x) => x.phone)).size === 2,
    };
  }, tag);
  return (f) => page.evaluate(f);
}

async function water() {
  const run = await open("wow_alert_water");
  let got = await run(async () => {
    await T.flag("sim_auto_close", false); await T.flag("sim_main_valve_open", true); await T.flag("sim_bathroom_leak", false); await T.flag("sim_kitchen_leak", false);
    const K = await T.make("water-wow-card", {}, { ev: ["wet", "lost"], act: "valve", remind: 8 });
    await T.flag("sim_bathroom_leak", true);
    const first = await T.until(1), valve = await T.is("switch.main_water_valve", "off"), both = T.both(); T.log.length = 0;
    const reminder = await T.until(1); T.log.length = 0;
    await T.press(`${K}_OK`); await T.sleep(10); const quiet = T.ana();
    await T.flag("sim_kitchen_leak", true); const second = await T.until(1); T.log.length = 0;
    await T.flag("sim_kitchen_leak", false); await T.sleep(1); const one = T.ana(); T.log.length = 0;
    await T.flag("sim_bathroom_leak", false); const dry = await T.until(1); T.log.length = 0;
    await T.sleep(10); const after = T.ana(), still = T.state("switch.main_water_valve");
    await T.drop();
    return { first, valve, both, reminder, quiet, second, one, dry, after, still };
  });
  check("leak: the valve closes and both phones hear about it once", got.valve === "off" && got.both && got.first.length === 1 && /^Water in .+ \| The main valve is closed\. \| See the card,I'm on it \| loud$/.test(got.first[0]), got);
  check("leak: it reminds, and «I'm on it» stops it", got.reminder.length === 1 && got.quiet.length === 0, got);
  check("leak: a second one starts again with both places, and clears only when all are dry", /, /.test(got.second[0]) && !got.one.includes("clear") && got.dry.at(-1) === "clear" && got.after.length === 0, got);
  check("leak: the water stays closed afterwards", got.still === "off", got);

  got = await run(async () => {
    await T.flag("sim_main_valve_open", true);
    // The valve never answers, and one of the phones is gone.
    const K = await T.make("water-wow-card", {}, { ev: ["wet"], act: "valve" }, (s) => s.replace(/"switch\.turn_off"/g, '"homeassistant.update_entity"').replace(/"seconds":30/g, '"seconds":4').replace(/notify\.mobile_app_kitchen_tablet/g, "notify.mobile_app_gone"));
    await T.flag("sim_bathroom_leak", true);
    const stuck = await T.until(2); await T.flag("sim_bathroom_leak", false); await T.sleep(1); await T.drop();
    const K2 = await T.make("water-wow-card", {}, { ev: ["wet"] });
    await T.flag("sim_bathroom_leak", true); const open = await T.until(1), before = T.state("switch.main_water_valve"); T.log.length = 0;
    await T.press(`${K2}_VALVE`); const pressed = await T.until(1), valve = await T.is("switch.main_water_valve", "off");
    await T.flag("sim_bathroom_leak", false); await T.sleep(1); await T.drop(); await T.flag("sim_main_valve_open", true);
    return { K, stuck, open, before, pressed, valve };
  });
  check("stuck valve: says it is closing and then that it did not, even with another phone gone", got.stuck.length === 2 && /Closing/.test(got.stuck[0]) && /did not close.*Try again,I'm on it \| loud/.test(got.stuck[1]), got);
  check("no action chosen: the valve stays open until the button in the message", got.before === "on" && /still open.*Close the water/.test(got.open[0]) && got.valve === "off" && /is closed/.test(got.pressed[0]), got);

}

async function smoke() {
  const run = await open("wow_alert_safety");
  const got = await run(async () => {
    const ids = ["binary_sensor.kitchen_smoke_detector", "binary_sensor.bathroom_leak_sensor"], lights = () => Object.values(T.hass().states).filter((s) => s.entity_id.startsWith("light.") && s.state === "on").length;
    for (const x of ["kitchen_smoke", "kitchen_gas", "boiler_co"]) await T.flag(`sim_${x}`, false);
    await T.hass().callService("light", "turn_off", { entity_id: "all" }); await T.sleep(1);
    await T.make("safety-wow-card", {}, { ev: ["smoke", "lost"], act: "lights" });
    await T.flag("sim_kitchen_smoke", true); const smoke = await T.until(1); for (let i = 0; i < 50 && !lights(); i++) await T.sleep(0.2); const on = lights(); await T.flag("sim_kitchen_smoke", false); await T.sleep(1.5); await T.drop();
    await T.hass().callService("light", "turn_off", { entity_id: "all" });
    // The same detector taken as a gas one: a light must not come on.
    await T.make("safety-wow-card", { entities: ids.slice(0, 1) }, { ev: ["smoke"], act: "lights" }, (s) => s.replace("{{ [] | select", `{{ ${JSON.stringify(ids.slice(0, 1)).replace(/"/g, '\\"')} | select`).replaceAll("{{ [] | select", `{{ ${JSON.stringify(ids.slice(0, 1)).replace(/"/g, '\\"')} | select`));
    await T.sleep(1); await T.flag("sim_kitchen_smoke", true); const gas = await T.until(1); await T.sleep(2); const dark = lights(); await T.flag("sim_kitchen_smoke", false); await T.sleep(1.5); await T.drop();
    return { smoke, on, gas, dark };
  });
  check("smoke: the lights come on, and it says to get out and who to call", got.on > 0 && got.smoke.length === 1 && /^Smoke in .+The lights are coming on\. Get out and call \d+\. \| Call \d+,False alarm \| loud$/.test(got.smoke[0]), got);
  check("gas: no light comes on", got.dark === 0 && got.gas.length === 1 && !/lights/.test(got.gas[0]), got);

}

async function door() {
  const run = await open("wow_alert_door");
  const got = await run(async () => {
    const door = "input_boolean.sim_fan";
    await T.flag("sim_fan", false);
    const K = await T.make("door-wow-card", { entity: door, control_entity: door, name: "Garage" }, { ev: ["open"], after: 5, loud: false, remind: 0 }, (s) => s.replaceAll('"minutes":10', '"minutes":4').replace(">= 298", ">= 4"));
    await T.flag("sim_fan", true); await T.flag("sim_fan", false); await T.sleep(6); const brief = T.ana();
    await T.flag("sim_fan", true); const open = await T.until(1); T.log.length = 0;
    await T.press(`${K}_L10`); await T.sleep(1.5); const waiting = T.ana(), later = await T.until(1); T.log.length = 0;
    await T.press(`${K}_CLOSE`); const closed = await T.until(1), state = await T.is(door, "off"); await T.drop();
    return { brief, open, waiting, later, closed, state };
  });
  check("door: nothing for a short opening, and three buttons when it stays open", got.brief.length === 0 && got.open.length === 1 && /^Garage \| Not closed for \d+ min\. \| Close,In 10 min,In 1 hour \| soft$/.test(got.open[0]), got);
  check("door: later means later, and Close closes it and clears the message", got.waiting.length === 0 && got.later.length === 1 && got.state === "off" && got.closed.join() === "clear", got);
}

try {
  // Signing in reloads the page, so the tests start in new ones.
  const page = await context.newPage();
  await page.goto(`${BASE}/wow-test/wow`);
  await page.locator("input[name=username]").fill("wow");
  await page.locator("input[name=password]").fill(process.env.HA_PASSWORD || "wowcards");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector("home-assistant")?.hass?.states?.["sun.sun"], null, { timeout: 60000 });
  await page.waitForTimeout(3000);
  await page.close();
  await Promise.all([water(), smoke(), door()]);
} finally { await browser.close(); }
console.log(failed ? `${failed} failed` : "Alerts and actions work in Home Assistant");
process.exit(failed ? 1 : 0);
