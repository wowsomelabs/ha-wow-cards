import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { openCard, checkSheet } from "./helpers.js";

/* Appliance WOW Card: cycles learnt from a smart plug's power, how long is left, done, and the laundry waiting. */
// A real washer-dryer cycle (85 minutes, 0.65 kWh), as [seconds from the start, watts]: it heats at
// 8-13 min, spins at ~300 W at 47-52, dries at ~1.2 kW at 55-73 and turns slowly until the end.
const CYCLE = JSON.parse(readFileSync(new URL("./fixtures/washer-cycle.json", import.meta.url), "utf8"));
// The same machine without the drying: a plain washing machine.
const WASH_ONLY = CYCLE.map(([o, v]) => [o, o >= 54 * 60 && o < 75 * 60 ? 40 : v]);
const NOW = new Date(2026, 11, 16, 12, 0, 0).getTime(); // a Wednesday at noon, a peak hour in Spain
const MIN = 60e3, DAY = 864e5;

/*
 * A home with a washing machine plug. past: start times of finished cycles; run: minutes into a
 * cycle running now; after: watts once the last cycle ended (8 = on standby with the laundry inside).
 */
const house = (page, { past = [], run = null, after = 0, plug = "on", price, status, cycle = CYCLE } = {}) => page.evaluate(({ past, run, after, plug, price, status, CYCLE, NOW }) => {
  const base = window.__hass, iso = (t) => new Date(t).toISOString();
  const pts = [{ lu: (NOW - 30 * 864e5) / 1000, s: "0" }];
  for (const s of past) { for (const [o, v] of CYCLE) pts.push({ lu: (s + o * 1000) / 1000, s: String(v) }); pts.push({ lu: (s + 5200e3) / 1000, s: String(after) }); }
  if (run != null) for (const [o, v] of CYCLE) if (o <= run * 60) pts.push({ lu: (NOW - run * 60e3 + o * 1000) / 1000, s: String(v) });
  pts.sort((a, b) => a.lu - b.lu);
  const last = pts.at(-1);
  const states = {}, entities = {};
  const add = (id, state, attributes, t = NOW) => { states[id] = { entity_id: id, state: String(state), attributes, last_changed: iso(t), last_updated: iso(t) }; entities[id] = { entity_id: id, device_id: "plug" }; };
  add("sensor.washer_plug_power", last.s, { device_class: "power", unit_of_measurement: "W", friendly_name: "Washer plug power" }, last.lu * 1000);
  add("switch.washer_plug", plug, { friendly_name: "Washer plug" });
  if (status) {
    add("sensor.washer_status", status, { friendly_name: "Washer status" });
    add("sensor.washer_end", iso(NOW + 25 * 60e3), { device_class: "timestamp" });
    entities["sensor.washer_status"].device_id = entities["sensor.washer_end"].device_id = "lg";
  }
  window.__services = [];
  window.__card.hass = { ...base, states, entities, devices: { plug: { id: "plug", name: "Washer plug" } },
    callService: async (d, s, data) => window.__services.push([d, s, data]),
    callWS: async (m) => (m.type === "history/history_during_period" ? { "sensor.washer_plug_power": pts } : base.callWS(m)),
  };
  window.__card.setConfig({ entity: "sensor.washer_plug_power", ...(price ? { price } : {}) });
}, { past, run, after, plug, price, status, CYCLE: cycle, NOW });
const card = (page) => page.locator("appliance-wow-card");
const two = [NOW - 2 * DAY, NOW - DAY]; // two cycles learnt, yesterday and the day before

test.describe("appliance card", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(NOW);
    await openCard(page, { card: "appliance-wow-card", lang: "en" });
  });

  test("40 minutes into a wash: what it is doing, how long is left and when it finishes", async ({ page }) => {
    await house(page, { past: two, run: 40, price: 0.2 });
    await expect(card(page).locator(".tt")).toHaveText("Washing machine");
    await expect(card(page).locator(".chip")).toHaveText("Washing");
    await expect(card(page).locator(".big")).toHaveText("45 min");
    await expect(card(page).locator(".sm")).toHaveText("Done at about 12:45");
    await expect(card(page).locator(".bar")).toBeVisible();
    await expect(card(page).locator(".ft")).toContainText("so far");
    await expect(card(page).locator(".ft")).toContainText("€");
    await expect(card(page).locator("ha-card")).toHaveClass(/s-run/);
  });

  test("the heating at the start shows as heating the water", async ({ page }) => {
    await house(page, { past: two, run: 10 });
    await expect(card(page).locator(".chip")).toHaveText("Heating the water");
    await expect(card(page).locator("ha-card")).toHaveClass(/ph-heat/);
  });

  test("the spin after the wash", async ({ page }) => {
    await house(page, { past: two, run: 50 });
    await expect(card(page).locator(".chip")).toHaveText("Spinning");
    await expect(card(page).locator("ha-card")).toHaveClass(/ph-spin/);
  });

  test("a washer-dryer drying: the last heavy block tells how long is left, whatever the clock says", async ({ page }) => {
    await house(page, { past: two, run: 60 });
    await expect(card(page).locator(".chip")).toHaveText("Drying");
    await expect(card(page).locator("ha-card")).toHaveClass(/ph-dry/);
    await expect(card(page).locator(".big")).toHaveText(/^2\d min$/);
  });

  test("after the drying, the slow turns that keep the laundry from creasing", async ({ page }) => {
    await house(page, { past: two, run: 79 });
    await expect(card(page).locator(".chip")).toHaveText("Cooling down");
  });

  test("a plain washing machine spins at the end", async ({ page }) => {
    await house(page, { past: two, run: 50, cycle: WASH_ONLY });
    await expect(card(page).locator(".chip")).toHaveText("Spinning");
  });

  test("without past cycles it says how long it has been on, and that it is learning", async ({ page }) => {
    await house(page, { run: 30 });
    await expect(card(page).locator(".big")).toHaveText("28 min");
    await expect(card(page).locator(".sm")).toHaveText("It learns how long it takes after its first full cycle");
    await expect(card(page).locator(".bar")).toBeHidden();
  });

  test("done: the tick, when it finished and how long it took", async ({ page }) => {
    await house(page, { past: [NOW - 95 * MIN], after: 8 });
    await expect(card(page).locator(".big")).toHaveText("Done!");
    await expect(card(page).locator(".sm")).toHaveText(/^Finished at 1[01]:\d\d · took 1 h 2\d min$/);
    await expect(card(page).locator("ha-card")).toHaveClass(/s-done/);
  });

  test("on standby long after the end, the laundry is still inside: a nudge", async ({ page }) => {
    await house(page, { past: [NOW - 150 * MIN], after: 8, cycle: WASH_ONLY });
    await expect(card(page).locator(".note")).toBeVisible();
    await expect(card(page).locator(".note b")).toHaveText(/^The laundry has been waiting for 1 h \d\d min$/);
    await expect(card(page).locator(".note")).toContainText("smell damp");
    await expect(card(page).locator("ha-card")).toHaveClass(/s-wait/);
  });

  test("a washer-dryer that dried: the nudge is about creases, not damp", async ({ page }) => {
    await house(page, { past: [NOW - 150 * MIN], after: 8 });
    await expect(card(page).locator(".note b")).toHaveText(/^The dry laundry has been waiting for 1 h \d\d min$/);
    await expect(card(page).locator(".note")).toContainText("crease less");
  });

  test("switched off after the end: no nudge, the last time and this month", async ({ page }) => {
    await house(page, { past: [NOW - 150 * MIN], after: 0, price: 0.2 });
    await expect(card(page).locator(".big")).toHaveText("Off");
    await expect(card(page).locator(".sm")).toHaveText(/^Last time: today 1[01]:\d\d · 1 h 2\d min$/);
    await expect(card(page).locator(".ft")).toContainText("This month: 1 time");
    await expect(card(page).locator(".note")).toBeHidden();
  });

  test("the plug switched off: it says so, and turns it on in one tap", async ({ page }) => {
    await house(page, { past: two, plug: "off" });
    await expect(card(page).locator(".big")).toHaveText("The plug is off");
    await card(page).locator(".btn").click();
    expect(await page.evaluate(() => window.__services)).toEqual([["switch", "turn_on", { entity_id: "switch.washer_plug" }]]);
  });

  test("with a time-of-use tariff it says when its usual wash is cheaper", async ({ page }) => {
    await page.evaluate(() => window.__sysSet("wow_cards", { price: { tariff: "2.0td", price_peak: 0.3, price_flat: 0.2, price_valley: 0.1, currency: "EUR" } }));
    await house(page, { past: two });
    await expect(card(page).locator(".note b")).toHaveText(/^Cheaper from 00:00: €0\.\d\d instead of €0\.\d\d$/);
  });

  test("an appliance with its own integration: its state and its end time", async ({ page }) => {
    await house(page, { status: "run" });
    await page.evaluate(() => window.__card.setConfig({ entity: "sensor.washer_status" }));
    await expect(card(page).locator(".big")).toHaveText("25 min");
    await expect(card(page).locator(".sm")).toHaveText("Done at about 12:25");
  });

  test("formats: a row keeps what it is doing, when it ends and how long is left", async ({ page }) => {
    await house(page, { past: two, run: 40 });
    await page.evaluate(() => window.__card.setConfig({ entity: "sensor.washer_plug_power", layout: "row" }));
    await expect(card(page).locator("ha-card")).toHaveClass(/f-row/);
    await expect(card(page).locator(".adv")).toHaveText("Washing · 12:45");
    await expect(card(page).locator(".big")).toHaveText("45 min");
    for (const x of [".chip", ".bar", ".ft", ".sm"]) await expect(card(page).locator(x)).toBeHidden();
    expect(await page.evaluate(() => window.__card.getGridOptions())).toEqual({ columns: 6, rows: 1, min_columns: 3, min_rows: 1 });
  });

  test("formats: the laundry waiting fits a compact card; wide puts the nudge beside it", async ({ page }) => {
    await house(page, { past: [NOW - 150 * MIN], after: 8 });
    await page.evaluate(() => window.__card.setConfig({ entity: "sensor.washer_plug_power", grid_options: { columns: 6, rows: 2 } }));
    await expect(card(page).locator("ha-card")).toHaveClass(/f-compact/);
    await expect(card(page).locator(".adv")).toHaveText(/^Laundry waiting 1 h \d\d min$/);
    await expect(card(page).locator(".note")).toBeHidden();
    await page.evaluate(() => window.__card.setConfig({ entity: "sensor.washer_plug_power", grid_options: { columns: 12, rows: 2 } }));
    await expect(card(page).locator("ha-card")).toHaveClass(/f-wide/);
    await expect(card(page).locator(".note")).toBeVisible();
  });

  test("no entity: it says what to pick, and the card passes axe", async ({ page }) => {
    await page.evaluate(() => window.__card.setConfig({}));
    await expect(card(page).locator(".tt")).toHaveText("Choose the appliance");
    await house(page, { past: two, run: 40 });
    const r = await new AxeBuilder({ page }).include("appliance-wow-card").analyze();
    expect(r.violations).toEqual([]);
  });
});

test.describe("appliance fullscreen view", () => {
  const month = () => { const past = []; for (let d = 29; d >= 1; d--) if (d % 3 !== 1) past.push(NOW - d * DAY - (d % 2 ? 2 : 0) * 3600e3); return past; };
  test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(NOW); });

  for (const theme of ["dark", "light"]) test(`a tap opens the month: runs, energy, the last cycle and every cycle (${theme})`, async ({ page }) => {
    await openCard(page, { card: "appliance-wow-card", lang: "en", theme });
    await house(page, { past: month(), price: 0.15 });
    const text = await checkSheet(page, "appliance-wow-card", { name: "appliance", theme, charts: 3 });
    expect(text).toContain("it ran 19 times");
    expect(text).toContain("1 h 23 min");
  });

  test("each cycle and the month, by tariff period, and what waiting for off-peak would have spared", async ({ page }) => {
    await openCard(page, { card: "appliance-wow-card", lang: "en" });
    await page.evaluate(() => window.__sysSet("wow_cards", { price: { tariff: "2.0td", price_peak: 0.3, price_flat: 0.2, price_valley: 0.1, currency: "EUR" } }));
    await house(page, { past: [NOW - 2 * DAY, NOW - DAY - 6 * 3600e3] }); // Monday at noon, Tuesday at six
    const text = (await checkSheet(page, "appliance-wow-card", { name: "appliance-cost", charts: 3 })).replace(/\s+/g, " ");
    expect(text).toMatch(/When it used it Off-peak 50 % · €0\.10\/kWh .* Peak 50 % · €0\.30\/kWh/i);
    expect(text).toMatch(/All of it off-peak would have cost €0\.13: €0\.13 less/);
    expect(text).toMatch(/Tue, Dec 15 · \S+ 1 h 23 min · with drying · Off-peak/);
    expect(text).toMatch(/Mon, Dec 14 · \S+ 1 h 23 min · with drying · Peak/);
  });

  test("the plug's standby between cycles is not the cycle's: the total is the sum of its periods", async ({ page }) => {
    await openCard(page, { card: "appliance-wow-card", lang: "en" });
    await page.evaluate(() => window.__sysSet("wow_cards", { price: { tariff: "2.0td", price_peak: 0.3, price_flat: 0.2, price_valley: 0.1, currency: "EUR" } }));
    await house(page, { past: [NOW - 6 * DAY, NOW - 2 * DAY - 6 * 3600e3], after: 2 }); // 2 W for four days is 0.18 kWh
    await expect(card(page).locator(".ft")).toContainText("1.3 kWh");
    const text = (await checkSheet(page, "appliance-wow-card", { name: "appliance-standby", charts: 3 })).replace(/\s+/g, " ");
    expect(text).toMatch(/ran 2 times: 1\.3 kWh/);
    expect(text).toMatch(/Energy 1\.3 kWh/);
  });

  test("with animations it grows from the card and ends fully open; the close button takes the focus", async ({ page }) => {
    await openCard(page, { card: "appliance-wow-card", lang: "en" });
    await house(page, { past: month() });
    await card(page).click();
    const sheet = page.locator("wow-sheet");
    await expect.poll(() => sheet.evaluate((el) => getComputedStyle(el.shadowRoot.querySelector(".ov")).clipPath), { timeout: 3000 }).toBe("none");
    expect(await sheet.evaluate((el) => el.shadowRoot.activeElement?.classList.contains("x"))).toBe(true);
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
  });

  test("tap_action: more-info opens Home Assistant's dialog, none does nothing", async ({ page }) => {
    await openCard(page, { card: "appliance-wow-card", lang: "en" });
    await house(page, { past: month() });
    await page.evaluate(() => { window.__mi = []; window.addEventListener("hass-more-info", (e) => window.__mi.push(e.detail.entityId)); window.__card.setConfig({ entity: "sensor.washer_plug_power", tap_action: "more-info" }); });
    await card(page).click();
    expect(await page.evaluate(() => window.__mi)).toEqual(["sensor.washer_plug_power"]);
    await page.evaluate(() => window.__card.setConfig({ entity: "sensor.washer_plug_power", tap_action: "none" }));
    await card(page).click();
    await page.waitForTimeout(300);
    await expect(page.locator("wow-sheet")).toHaveCount(0);
  });
});

/*
 * An appliance with its own integration and no plug. The names are the ones SmartThinQ gives; the words
 * come in the language of the account. e: { suffix: [state, minutes since it changed, class, unit] }, "b_" for binary sensors.
 */
const own = (page, dev, e, { config = {}, plug = null, past = [], hist = {} } = {}) => page.evaluate(({ dev, e, config, plug, past, hist, NOW }) => {
  const base = window.__hass, iso = (t) => new Date(t).toISOString(), states = {}, entities = {};
  const add = (id, [state, ago = 0, device_class, unit_of_measurement], device_id) => {
    states[id] = { entity_id: id, state, attributes: { friendly_name: id, ...(device_class ? { device_class } : {}), ...(unit_of_measurement ? { unit_of_measurement } : {}) }, last_changed: iso(NOW - ago * 60e3), last_updated: iso(NOW - ago * 60e3) };
    entities[id] = { entity_id: id, device_id };
  };
  for (const [k, v] of Object.entries(e)) add(k.startsWith("b_") ? `binary_sensor.${dev}${k.slice(1)}` : `sensor.${dev}${k}`, v, "own");
  if (plug) add("sensor.plug_power", [plug, 0, "power", "W"], "plug");
  // Finished cycles, as the words the appliance said: [[minutes ago, word], …]
  const h = { ...hist, [`sensor.${dev}_run_state`]: past.map(([ago, s]) => ({ lu: (NOW - ago * 60e3) / 1000, s })) };
  window.__card.hass = { ...base, states, entities, devices: { own: { id: "own", name: dev } }, callWS: async (m) => (m.type === "history/history_during_period" ? h : base.callWS(m)) };
  window.__card.setConfig({ entity: `sensor.${dev}`, ...(plug ? { power_entity: "sensor.plug_power" } : {}), ...config });
}, { dev, e, config, plug, past, hist, NOW });
const LAUNDRY = { "": ["on"], _current_course: ["Mixed"], _run_state: ["-"], _spin_speed: ["1200"], _water_temp: ["40"], _dry_level: ["-"], _error_message: ["-"], _remaining_time: ["0:00:00"], b_wash_completed: ["off"], b_error_state: ["off", 0, "problem"], b_door_lock: ["off", 0, "lock"], b_detergent_low: ["off"] };
const DISHES = { "": ["on"], _current_course: ["Eco"], _run_state: ["-"], _process_state: ["-"], _remaining_time: ["0:00:00"], b_wash_completed: ["off"], b_door_open: ["off", 600, "opening"], b_rinse_refill: ["off"], b_salt_refill: ["off"] };
const OVEN = { "": ["on", 20], _oven_lower_mode: ["Convection"], _oven_lower_target_temperature: ["200", 0, "temperature", "°C"], _oven_lower_current_temperature: ["140", 0, "temperature", "°C"], b_oven_state: ["on", 20], b_cooktop_state: ["off"] };

test.describe("appliance with its own integration", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(NOW);
    await openCard(page, { card: "appliance-wow-card", lang: "en" });
  });
  const has = (page, cls) => expect(card(page).locator("ha-card")).toHaveClass(new RegExp(`(^| )${cls}( |$)`));

  test("switched on is not washing: it waits until the appliance names a phase", async ({ page }) => {
    await own(page, "washer", LAUNDRY);
    await has(page, "s-idle");
    await expect(card(page).locator(".big")).toHaveText("On, ready");
  });

  test("the time left counts on from the moment it was said", async ({ page }) => {
    await own(page, "washer", { ...LAUNDRY, _run_state: ["Washing"], _remaining_time: ["1:25:00", 4] });
    await expect(card(page).locator(".big")).toHaveText("1 h 21 min");
    await expect(card(page).locator(".sm")).toHaveText("Done at about 13:21");
    await expect(card(page).locator(".prog")).toHaveText("Mixed · 40° · 1200 rpm");
    await expect(card(page).locator(".lab .now")).toHaveText("Wash");
    await expect(card(page).locator(".lcd span")).toHaveText("1:21");
  });

  for (const [word, ph, chip] of [["Centrifugando", "spin", "Spinning"], ["Aclarado", "rinse", "Rinsing"], ["Trocknen", "dry", "Drying"], ["Spülen", "rinse", "Rinsing"], ["漂洗", "rinse", "Rinsing"], ["Verwarmen", "heat", "Heating the water"], ["Running", "wash", "Washing"]]) {
    test(`it understands «${word}»`, async ({ page }) => {
      await own(page, "washer", { ...LAUNDRY, _run_state: [word], _remaining_time: ["0:30:00"] });
      await expect(card(page).locator(".chip")).toHaveText(chip);
      await has(page, `ph-${ph}`);
    });
  }

  test("a phase it has no word for is shown as the appliance says it", async ({ page }) => {
    await own(page, "washer", { ...LAUNDRY, _run_state: ["Detecting"], _remaining_time: ["0:30:00"] });
    await expect(card(page).locator(".chip")).toHaveText("Detecting");
    await has(page, "s-run");
  });

  test("an error stops it and says which one", async ({ page }) => {
    await own(page, "washer", { ...LAUNDRY, _run_state: ["Error"], _error_message: ["Water supply"], b_error_state: ["on", 0, "problem"] });
    await has(page, "s-err");
    await expect(card(page).locator(".note b")).toHaveText("Error: Water supply");
  });

  test("the laundry waits since the end; switching the machine off ends the wait", async ({ page }) => {
    await own(page, "washer", { ...LAUNDRY, b_wash_completed: ["on", 95] });
    await has(page, "s-wait");
    await expect(card(page).locator(".note b")).toHaveText("The laundry has been waiting for 1 h 35 min");
    await own(page, "washer", { ...LAUNDRY, "": ["off"], b_wash_completed: ["on", 95] });
    await has(page, "s-idle");
    await expect(card(page).locator(".note")).toBeHidden();
  });

  test("it only says the laundry is dry when it dried it", async ({ page }) => {
    await own(page, "washer", { ...LAUNDRY, b_wash_completed: ["on", 95] }, { past: [[240, "Washing"], [140, "Drying"], [95, "-"]] });
    await expect(card(page).locator(".note b")).toHaveText("The dry laundry has been waiting for 1 h 35 min");
    await expect(card(page).locator(".sm")).toHaveText("Finished at 10:25 · took 2 h 25 min");
  });

  test("the dishwasher opens with its door, and asks for salt and rinse aid once it is not washing", async ({ page }) => {
    await own(page, "dishwasher", { ...DISHES, b_door_open: ["on", 1, "opening"] });
    await has(page, "dopen");
    await own(page, "dishwasher", { ...DISHES, b_salt_refill: ["on"], b_rinse_refill: ["on"] });
    await expect(card(page).locator(".note b")).toHaveText("Running low: rinse aid, salt");
    await has(page, "low");
    await own(page, "dishwasher", { ...DISHES, _run_state: ["Washing"], _remaining_time: ["1:00:00"], b_salt_refill: ["on"] });
    await expect(card(page).locator(".note")).toBeHidden();
  });

  // The integration asks LG every few minutes: a load put right after another never says the first one ended.
  const LOADS = [[400, "Washing"], [330, "Rinsing"], [310, "Spinning"], [300, "Drying"], [270, "Cooling"], [262, "Washing"], [200, "Spinning"], [190, "Drying"], [160, "-"]];
  const plugOf = (pts) => ({ "sensor.plug_power": pts.map(([ago, w]) => ({ lu: (NOW - ago * 60e3) / 1000, s: String(w) })) });

  test("two loads one right after the other are two", async ({ page }) => {
    await own(page, "washer", { ...LAUNDRY, _run_state: ["-", 160] }, { past: LOADS, plug: "0", hist: plugOf([[1000, 0], [400, 300], [160, 0]]) });
    await expect(card(page).locator(".ft")).toContainText("This month: 2 times");
    await expect(card(page).locator(".sm")).toContainText("1 h 42 min");
    const text = (await checkSheet(page, "appliance-wow-card", { name: "appliance-loads", charts: 3 })).replace(/\s+/g, " ");
    expect(text).toMatch(/ran 2 times: 1\.2 kWh/);
  });

  test("the second load, while it runs, starts from its own washing", async ({ page }) => {
    await own(page, "washer", { ...LAUNDRY, _run_state: ["Washing", 60], _remaining_time: ["0:30:00"] }, { past: [[200, "Washing"], [90, "Drying"], [60, "Washing"]], plug: "300", hist: plugOf([[1000, 0], [200, 300]]) });
    await expect(card(page).locator(".ft")).toContainText("0.3 kWh so far");
  });

  test("switched on without using anything is not a cycle, unless the plug was away", async ({ page }) => {
    const past = [[400, "Washing"], [300, "-"], [200, "Washing"], [185, "-"]], idle = { ...LAUNDRY, _run_state: ["-", 185] };
    await own(page, "washer", idle, { past, plug: "0", hist: plugOf([[1000, 0], [400, 300], [300, 1]]) });
    await expect(card(page).locator(".ft")).toContainText("This month: 1 time");
    expect(await checkSheet(page, "appliance-wow-card", { name: "appliance-idle", charts: 3 })).toMatch(/ran (1 time|once)/);
    await own(page, "washer", idle, { past, plug: "0", hist: plugOf([[1000, 0], [400, 300], [300, 1], [250, "unavailable"], [100, 0]]) });
    await expect(card(page).locator(".ft")).toContainText("This month: 2 times");
  });

  test("the oven: on its way to the temperature, at it, and on for too long", async ({ page }) => {
    await own(page, "oven", OVEN);
    await expect(card(page).locator(".big")).toHaveText("140°");
    await expect(card(page).locator(".sm")).toHaveText("On its way to 200°");
    await has(page, "ph-oheat");
    await own(page, "oven", { ...OVEN, _oven_lower_current_temperature: ["198", 0, "temperature", "°C"], b_oven_state: ["on", 200] });
    await has(page, "ph-hold");
    await expect(card(page).locator(".note b")).toHaveText("It has been on for 3 h 20 min");
    await own(page, "oven", { ...OVEN, "": ["off"], b_oven_state: ["off"], _oven_lower_current_temperature: ["unknown"], _oven_lower_target_temperature: ["unknown"] });
    await expect(card(page).locator(".big")).toHaveText("Off");
  });

  // SmartThinQ's oven names no phase: only whether it is on.
  for (const [what, id] of [["its oven sensor", "binary_sensor.oven_oven_state"], ["its main sensor alone", "sensor.oven"]]) test(`an oven that only says on or off tells its uses too, from ${what}`, async ({ page }) => {
    const D = 1440, hist = { [id]: [[30 * D, "off"], ...[5, 3, 1].flatMap((d) => [[d * D + 45, "on"], [d * D, "off"]])].map(([ago, s]) => ({ lu: (NOW - ago * 60e3) / 1000, s })) };
    const { b_oven_state, ...rest } = OVEN, off = { ...rest, "": ["off"], ...(id === "sensor.oven" ? {} : { b_oven_state: ["off", ...b_oven_state.slice(2)] }) };
    await own(page, "oven", off, { hist });
    await expect(card(page).locator(".sm")).toHaveText("Last time: yesterday 12:00 · 45 min");
    await expect(card(page).locator(".ft")).toHaveText("This month: 3 times");
    expect(await checkSheet(page, "appliance-wow-card", { name: "appliance-oven", charts: 2 })).toContain("it ran 3 times");
  });

  test("a plug next to it adds the watts; when the integration goes away, the plug carries on alone", async ({ page }) => {
    await own(page, "washer", { ...LAUNDRY, _run_state: ["Washing"], _remaining_time: ["0:30:00"] }, { plug: "1240" });
    await expect(card(page).locator(".ft")).toContainText("1,240 W now");
    const away = Object.fromEntries(Object.entries(LAUNDRY).map(([k, v]) => [k, ["unavailable", ...v.slice(1)]]));
    await own(page, "washer", away, { plug: "1240" });
    await has(page, "s-run");
    await expect(card(page).locator(".ft")).toContainText("1,240 W now");
  });

  test("the plug goes away: the appliance's own words are enough", async ({ page }) => {
    await own(page, "washer", { ...LAUNDRY, _run_state: ["Washing"], _remaining_time: ["0:30:00"] }, { plug: "unavailable" });
    await expect(card(page).locator(".big")).toHaveText("30 min");
    await expect(card(page).locator(".ft")).not.toContainText("W now");
  });

  test("the colour chosen paints it; one that is not a colour is ignored", async ({ page }) => {
    const ink = () => card(page).locator("ha-card").evaluate((x) => x.style.getPropertyValue("--paint"));
    await own(page, "washer", LAUNDRY, { config: { color: "#1d1f24" } });
    expect(await ink()).toBe("#1d1f24");
    await own(page, "washer", LAUNDRY, { config: { color: "red;} *{display:none" } });
    expect(await ink()).toBe("#eceef0");
  });

  for (const theme of ["dark", "light"]) test(`without a plug the view tells its cycles, with no energy (${theme})`, async ({ page }) => {
    await openCard(page, { card: "appliance-wow-card", lang: "en", theme });
    const D = 1440, past = [9, 6, 4, 2, 1].flatMap((d) => [[d * D + 90, "Washing"], [d * D + 60, "unavailable"], [d * D + 55, "Washing"], [d * D + 20, "Spinning"], [d * D, "-"]]);
    await own(page, "washer", LAUNDRY, { past });
    const text = await checkSheet(page, "appliance-wow-card", { name: "appliance-own", theme, charts: 2 });
    expect(text).toContain("it ran 5 times."); // the short loss of connection does not split a cycle
    expect(text).toContain("1 h 30 min");
    expect(text).not.toContain("kWh");
  });

  test("the editor picks the appliance and its colour by eye", async ({ page }) => {
    await page.evaluate(() => {
      const e = document.createElement("appliance-wow-editor");
      window.__cfg = [];
      e.addEventListener("config-changed", (x) => window.__cfg.push(x.detail.config));
      e.setConfig({ type: "custom:appliance-wow-card", entity: "sensor.washer" });
      e.hass = window.__hass;
      document.body.append(e);
    });
    const look = page.locator("appliance-wow-look");
    await look.locator(".kind").nth(3).click();
    await look.getByRole("button", { name: "Black" }).click(); // the usual colour of an oven: nothing to save
    await look.getByRole("button", { name: "Red" }).click();
    const cfg = await page.evaluate(() => window.__cfg);
    expect(cfg[0]).toMatchObject({ kind: "oven" });
    expect(cfg[1].color).toBeUndefined();
    expect(cfg.at(-1)).toMatchObject({ kind: "oven", color: "#9f1f2a" });
  });
});
