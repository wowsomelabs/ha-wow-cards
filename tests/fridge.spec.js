import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openCard, checkSheet } from "./helpers.js";

/* Fridge WOW Card: a fridge found from one of its entities, drawn as the one at home. */
const NOW = new Date(2026, 11, 16, 21, 30, 0).getTime();

/*
 * A fridge like an LG in the SmartThinQ integration (climates, set temperatures, one door), a contact
 * sensor and a plug apart. s: states to change; ago: minutes since they changed; hist: { id: [[hours ago, value]] };
 * stat: kWh of each hour, given the day (0 is today) and the hour.
 */
const fridge = (page, { s = {}, ago = {}, hist = {}, config = {}, stat = null, model = "", platform = "smartthinq_sensors", fail = false } = {}) => page.evaluate(({ s, ago, hist, config, stat, model, platform, fail, NOW }) => {
  const base = window.__hass, iso = (t) => new Date(t).toISOString(), states = {}, entities = {};
  const add = (device_id, id, state, attributes = {}) => {
    const at = iso(NOW - (ago[id] ?? 180) * 6e4);
    states[id] = { entity_id: id, state: String(s[id] ?? state), attributes: { friendly_name: id, ...attributes }, last_changed: at, last_updated: at };
    entities[id] = { entity_id: id, device_id, platform: device_id ? platform : "zha" };
  };
  const C = { unit_of_measurement: "°C", device_class: "temperature" };
  add("fr", "sensor.kitchen_fridge", "on");
  add("fr", "climate.kitchen_fridge_fridge", "auto", { temperature: 4, min_temp: 1, max_temp: 7, target_temp_step: 1 });
  add("fr", "climate.kitchen_fridge_freezer", "auto", { temperature: -20, min_temp: -23, max_temp: -15, target_temp_step: 1 });
  add("fr", "sensor.kitchen_fridge_fridge_temp", 4, C);
  add("fr", "sensor.kitchen_fridge_freezer_temp", -20, C);
  add("fr", "binary_sensor.kitchen_fridge_door_open", "off", { device_class: "door" });
  add("fr", "switch.kitchen_fridge_express_mode", "off");
  add("fr", "switch.kitchen_fridge_express_fridge", "off");
  add("fr", "switch.kitchen_fridge_eco_friendly", "off");
  add(null, "binary_sensor.contact", "off", { device_class: "door" });
  add(null, "binary_sensor.contact_freezer", "off", { device_class: "door" });
  add(null, "sensor.probe", 5.2, C);
  add(null, "sensor.plug_power", 60, { unit_of_measurement: "W", device_class: "power" });
  add(null, "sensor.plug_energy", 120, { unit_of_measurement: "kWh", device_class: "energy" });
  window.__calls = [];
  const kwh = stat && new Function("d", "h", `return ${stat}`);
  window.__card.hass = window.__fr = { ...base, states, entities, devices: { fr: { id: "fr", name: "Kitchen fridge", model } },
    callService: async (d, sv, data) => { window.__calls.push([d, sv, data]); if (fail) throw new Error("no"); },
    callWS: async (m) => {
      if (m.type === "history/history_during_period") return Object.fromEntries(m.entity_ids.map((id) => [id, (hist[id] || []).map(([a, v]) => ({ s: String(v), lu: (NOW - a * 36e5) / 1000 }))]));
      if (m.type === "recorder/statistics_during_period" && kwh) {
        const out = [], d0 = new Date(NOW).setHours(0, 0, 0, 0);
        for (let t = Math.ceil(Date.parse(m.start_time) / 36e5) * 36e5; t + 36e5 <= Math.min(NOW, Date.parse(m.end_time)); t += 36e5) { const e = kwh(Math.round((new Date(t).setHours(0, 0, 0, 0) - d0) / -864e5), new Date(t).getHours()); out.push({ start: t, end: t + 36e5, change: e, mean: e * 1000 }); }
        return Object.fromEntries(m.statistic_ids.map((id) => [id, out]));
      }
      return base.callWS(m);
    },
  };
  window.__card.setConfig({ entity: "sensor.kitchen_fridge", ...config });
}, { s, ago, hist, config, stat, model, platform, fail, NOW });

const card = (page) => page.locator("fridge-wow-card");
const DOOR = "binary_sensor.kitchen_fridge_door_open";

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: NOW });
  await openCard(page, { card: "fridge-wow-card", lang: "en" });
});
const errors = (page) => page.evaluate(() => window.__errors);

test("one entity is enough: both temperatures, said to be set, and everything in order", async ({ page }) => {
  await fridge(page);
  await expect(card(page).locator(".tt")).toHaveText("Kitchen fridge");
  await expect(card(page).locator(".tf strong")).toHaveText("4°");
  await expect(card(page).locator(".tz strong")).toHaveText("−20°");
  await expect(card(page).locator(".sm")).toContainText("Temperature set");
  await expect(card(page).locator(".note")).toBeHidden();
  await expect(card(page).locator(".lcd")).toHaveText("4°−20°");
  expect(await errors(page)).toEqual([]);
});

test("the door: it opens, warns after a while, and the inside goes once closed", async ({ page }) => {
  await fridge(page);
  const host = card(page).locator("ha-card");
  await page.clock.runFor(1500);
  await expect(host).toHaveClass(/shut-f/);
  await fridge(page, { s: { [DOOR]: "on" }, ago: { [DOOR]: 1 } });
  await expect(host).toHaveClass(/\bof\b/);
  await expect(host).not.toHaveClass(/\boz\b|shut-f/); // one door for the whole combi: the fridge's
  await expect(card(page).locator(".chip")).toHaveText("Door open");
  await expect(card(page).locator(".note")).toBeHidden();
  await page.clock.runFor(3 * 60e3);
  await expect(card(page).locator(".note")).toContainText("Door open for 4 min");
  await fridge(page);
  await expect(host).not.toHaveClass(/\bof\b/);
  await page.clock.runFor(1500);
  await expect(host).toHaveClass(/shut-f/);
});

test("which door opens depends on the model and on the sensors", async ({ page }) => {
  const host = card(page).locator("ha-card"), both = { door_entity: "binary_sensor.contact", freezer_door_entity: "binary_sensor.contact_freezer" };
  await fridge(page, { s: { [DOOR]: "on" }, config: { model: "side" } });
  await expect(host).toHaveClass(/\bof\b/);
  await expect(host).toHaveClass(/\boz\b/);
  await fridge(page, { s: { "binary_sensor.contact_freezer": "on" }, config: { model: "side", ...both } });
  await expect(host).toHaveClass(/\boz\b/);
  await expect(host).not.toHaveClass(/\bof\b/);
  await fridge(page, { s: { "binary_sensor.contact": "on" }, config: { model: "side", ...both } });
  await expect(host).toHaveClass(/\bof\b/);
  await expect(host).not.toHaveClass(/\boz\b/);
});

test("fridge and freezer are told apart by whole words, whatever their names share", async ({ page }) => {
  for (const [f, z] of [["fridge", "freezer"], ["kitchen_fridge", "kitchen_freezer"], ["freezer_combo_fridge", "freezer_combo_freezer"]]) {
    await page.evaluate(([f, z]) => {
      const states = {}, entities = {}, C = { unit_of_measurement: "°C", device_class: "temperature" };
      const add = (id, state, attributes) => { states[id] = { entity_id: id, state, attributes, last_changed: new Date().toISOString() }; entities[id] = { entity_id: id, device_id: "fr", platform: "demo" }; };
      add(`binary_sensor.${f}_door`, "off", { device_class: "door" });
      add(`binary_sensor.${z}_door`, "on", { device_class: "door" });
      add(`sensor.${f}_temperature`, "4", C);
      add(`sensor.${z}_temperature`, "-19", C);
      window.__card.hass = { ...window.__hass, states, entities, devices: { fr: { id: "fr", name: "Fridge" } } };
      window.__card.setConfig({ entity: `sensor.${f}_temperature`, model: "side" });
    }, [f, z]);
    await expect(card(page).locator(".tf strong"), f).toHaveText("4°");
    await expect(card(page).locator(".tz strong"), z).toHaveText("−19°");
    await expect(card(page).locator("ha-card"), z).toHaveClass(/\boz\b/);
    await expect(card(page).locator("ha-card"), f).not.toHaveClass(/\bof\b/);
  }
  expect(await errors(page)).toEqual([]);
});

test("the model from the maker's code, unless one is chosen", async ({ page }) => {
  for (const [model, cls, config] of [["GSXV90", "side"], ["RB38", "combi"], ["RT35", "top"], ["", "combi"], ["GSXV90", "top", { model: "top" }]]) {
    await fridge(page, { model, config });
    await expect(card(page).locator(".fr"), model).toHaveClass(`fr ${cls}`);
  }
});

test("colour and dispenser", async ({ page }) => {
  const color = () => card(page).locator("ha-card").evaluate((e) => getComputedStyle(e).getPropertyValue("--paint").trim());
  await fridge(page, { config: { model: "side", color: "#1d1f24" } });
  expect(await color()).toBe("#1d1f24");
  await expect(card(page).locator(".dsp")).toHaveCount(1);
  await fridge(page, { config: { model: "side", color: [10, 20, 30], dispenser: false } });
  expect(await color()).toBe("rgb(10,20,30)");
  await expect(card(page).locator(".dsp")).toBeHidden();
  await fridge(page, { config: { model: "side", color: "red;background:url(//x)" } }); // not a colour: the default one
  expect(await color()).toBe("#b3b8be");
});

test("express freezing, offline and a missing entity", async ({ page }) => {
  await fridge(page, { s: { "switch.kitchen_fridge_express_mode": "on" } });
  await expect(card(page).locator("ha-card")).toHaveClass(/\bexp\b/);
  await expect(card(page).locator(".note")).toContainText("Express freezeRunning since 18:30.");
  const dead = Object.fromEntries(["sensor.kitchen_fridge", "sensor.kitchen_fridge_fridge_temp", "sensor.kitchen_fridge_freezer_temp", "climate.kitchen_fridge_fridge", "climate.kitchen_fridge_freezer", DOOR].map((x) => [x, "unavailable"]));
  await fridge(page, { s: dead });
  await expect(card(page).locator(".note")).toContainText("The fridge is not answering");
  await expect(card(page).locator(".tf strong")).toHaveText("—");
  await fridge(page, { config: { entity: "sensor.none" } });
  await expect(card(page).locator(".tt")).toHaveText("Entity not found: sensor.none");
  await fridge(page, { config: { entity: "" } });
  await expect(card(page).locator(".tt")).toHaveText("Choose your fridge");
  expect(await errors(page)).toEqual([]);
});

test("a thermometer inside is measured, and it warns only if it stays warm", async ({ page }) => {
  const config = { temperature_entity: "sensor.probe" };
  await fridge(page, { config });
  await expect(card(page).locator(".tf strong")).toHaveText("5.2°");
  await expect(card(page).locator(".sm")).toContainText("Fridge: temperature measured");
  await fridge(page, { config, s: { "sensor.probe": 11 }, hist: { "sensor.probe": [[2, 6], [0.2, 11]] } });
  await page.clock.runFor(1000);
  await expect(card(page).locator(".note")).toBeHidden(); // it has just been filled
  await fridge(page, { config, s: { "sensor.probe": 11 }, hist: { "sensor.probe": [[2, 9.5], [0.2, 11]] } });
  await expect(card(page).locator(".note")).toContainText("Fridge at 11°Above 8° for more than an hour.");
});

test("today's energy, and a word when it is clearly more than usual", async ({ page }) => {
  await fridge(page, { config: { energy_entity: "sensor.plug_energy", power_entity: "sensor.plug_power" }, stat: "0.04" });
  await expect(card(page).locator(".sm")).toContainText("60 W now · 0.9 kWh today");
  await expect(card(page).locator(".note")).toBeHidden();
  await fridge(page, { config: { power_entity: "sensor.plug_power" }, stat: "d ? 0.04 : 0.06" });
  await expect(card(page).locator(".note")).toContainText("Using 50 % more than usual today");
});

test("what today has cost, with the price of each hour, also when the price arrives later", async ({ page }) => {
  await fridge(page, { config: { energy_entity: "sensor.plug_energy" }, stat: "0.04" });
  await expect(card(page).locator(".sm")).toContainText("0.8 kWh today");
  await page.evaluate(() => window.__sysSet("wow_cards", { price: { tariff: "2.0td", price_peak: 0.3, price_flat: 0.2, price_valley: 0.1, currency: "EUR" } }));
  // 21 whole hours: 8 off-peak, 6 standard and 7 peak
  await expect(card(page).locator(".sm")).toContainText("0.8 kWh · €0.16 today");
});

test("the energy of 24 hours says its hours, whatever the time and the width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await fridge(page, { config: { energy_entity: "sensor.plug_energy" }, stat: "0.04" });
  await card(page).click({ position: { x: 20, y: 20 } });
  const hours = page.locator("wow-sheet .panel svg:has(.bar)").first().locator("text.xl");
  await expect.poll(async () => (await hours.allTextContents()).filter(Boolean)).toEqual(["0h", "6h", "12h", "18h"]);
});

test("controls: taps on a temperature go as one change, inside the range, and a failure is told", async ({ page }) => {
  await fridge(page);
  await card(page).click();
  const v = page.locator("wow-sheet"), calls = () => page.evaluate(() => window.__calls);
  await expect(v.locator(".stage .fr")).toBeVisible();
  const more = v.getByRole("button", { name: "Fridge: one degree warmer" });
  for (let i = 0; i < 3; i++) await more.click();
  await expect(v.locator("output").first()).toHaveText("7°");
  await expect(more).toBeDisabled(); // the warmest it allows
  await page.clock.runFor(1000);
  expect(await calls()).toEqual([["climate", "set_temperature", { entity_id: "climate.kitchen_fridge_fridge", temperature: 7 }]]);
  await v.getByRole("switch", { name: "Express freeze" }).click();
  expect((await calls()).at(-1)).toEqual(["switch", "turn_on", { entity_id: "switch.kitchen_fridge_express_mode" }]);
  await expect(v.getByRole("switch")).toHaveCount(3);
  await page.keyboard.press("Escape");
  await page.clock.runFor(1000);
  await fridge(page, { fail: true });
  await card(page).click();
  await v.getByRole("switch", { name: "Eco mode" }).click();
  await expect(v.locator(".frc p")).toHaveText("It could not be changed. Try again.");
  await expect(v.getByRole("switch", { name: "Eco mode" })).toHaveAttribute("aria-checked", "false");
});

test("the editor: model and colour by eye", async ({ page }) => {
  await fridge(page);
  await page.evaluate(() => {
    const e = document.createElement("fridge-wow-editor");
    window.__out = [];
    e.addEventListener("config-changed", (ev) => window.__out.push(ev.detail.config));
    e.style.cssText = "display:block;background:#1c1c1c;--primary-text-color:#e1e1e1;--card-background-color:#1c1c1c";
    document.querySelector("#slot").replaceChildren(e);
    e.setConfig({ type: "custom:fridge-wow-card", entity: "sensor.kitchen_fridge" });
    e.hass = window.__fr;
  });
  const look = page.locator("fridge-wow-look"), last = () => page.evaluate(() => window.__out.at(-1));
  await look.getByRole("button", { name: "Black" }).click();
  expect((await last()).color).toBe("#1d1f24");
  await look.getByRole("button", { name: /Side by side/ }).click();
  expect(await last()).toMatchObject({ model: "side", color: "#1d1f24" });
  await expect(look.getByRole("button", { name: /Side by side/ })).toHaveAttribute("aria-pressed", "true");
  if (process.env.LOOK) await look.screenshot({ path: `${process.env.LOOK}/fridge-editor.png` });
  await look.getByRole("button", { name: "Steel" }).click();
  await look.getByRole("button", { name: "Automatic" }).click();
  expect(Object.keys(await last()).sort()).toEqual(["entity", "type"]);
  const axe = await new AxeBuilder({ page }).include("fridge-wow-look").analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target} ${n.failureSummary}`).join()}`)).toEqual([]);
  expect(await errors(page)).toEqual([]);
});

test("a long name takes two lines on the full card, with a wide font too", async ({ page }) => {
  await page.evaluate(() => { document.querySelector("#slot").style.cssText = "width:300px;--primary-font-family:Verdana,'DejaVu Sans',sans-serif"; });
  for (const name of ["Kitchen fridge", "Kühlschrank Küche", "Downstairs side by side"]) for (const model of ["combi", "side"]) {
    await fridge(page, { config: { name, model, layout: "full" } });
    const m = await card(page).locator(".tt").evaluate((e) => ({ w: e.scrollWidth - e.clientWidth, h: e.scrollHeight - e.clientHeight, lines: Math.round(e.clientHeight / 20) }));
    expect(m, `${name} ${model}`).toMatchObject({ w: 0, h: 0 });
    expect(m.lines, name).toBeLessThanOrEqual(2);
  }
  if (process.env.LOOK) await card(page).screenshot({ path: `${process.env.LOOK}/fridge-long.png` });
});

const OPENED = [[20, "off"], [13, "on"], [12.98, "off"], [8.2, "on"], [8.15, "off"], [8.1, "on"], [8, "off"], [1, "on"], [0.99, "off"]];
for (const theme of ["dark", "light"]) {
  test(`the fullscreen view tells the story · ${theme}`, async ({ page }) => {
    await fridge(page, { config: { theme, model: "side", color: "#1d1f24", door_entity: "binary_sensor.contact", energy_entity: "sensor.plug_energy" }, stat: "0.04", hist: { "binary_sensor.contact": OPENED, "sensor.kitchen_fridge_fridge_temp": [[20, 4], [9, 3], [5, 4]], "sensor.kitchen_fridge_freezer_temp": [[20, -20]] } });
    const text = await checkSheet(page, "fridge-wow-card", { name: "fridge", theme, charts: 4 });
    expect(text).toMatch(/Opened 4 times, most often around 13/);
    expect(text).toContain("The fridge is at 4° and the freezer at −20°.");
    expect(text).toMatch(/longest openings/i);
  });

  test(`what it used, what it cost and in which tariff period · ${theme}`, async ({ page }) => {
    await page.evaluate(() => window.__sysSet("wow_cards", { price: { tariff: "2.0td", price_peak: 0.3, price_flat: 0.2, price_valley: 0.1, currency: "EUR" } }));
    await fridge(page, { config: { theme, door_entity: "binary_sensor.contact", temperature_entity: "sensor.probe", energy_entity: "sensor.plug_energy" }, stat: "0.04", hist: { "binary_sensor.contact": OPENED, "sensor.probe": [[23, 4], [12, 6]] } });
    const text = (await checkSheet(page, "fridge-wow-card", { name: "fridge-cost", theme, charts: 3 })).replace(/\s+/g, " ");
    // 23 whole hours of 0.04 kWh: 8 off-peak, 8 standard and 7 peak
    expect(text).toContain("It used 0.92 kWh, about €0.18");
    expect(text).toContain("Off-peak 35 % · €0.10/kWh €0.03 0.32 kWh");
    expect(text).toContain("Peak 30 % · €0.30/kWh €0.08 0.28 kWh");
    expect(text).toContain("Cost €0.18 €0.196/kWh on average");
    expect(text).toMatch(/Openings 4/);
    expect(text).toContain("0.92 kWh 0 % vs. before"); // hour by hour: the one still running does not count
    expect(text).toMatch(/Average · Fridge 5[.\d]*° 4° … 6°/i);
  });

  test(`a door that is polled is not counted · ${theme}`, async ({ page }) => {
    await fridge(page, { config: { theme }, hist: { [DOOR]: OPENED, "sensor.kitchen_fridge_fridge_temp": [[20, 4]] } });
    const text = await checkSheet(page, "fridge-wow-card", { name: "fridge-polled", theme });
    expect(text).toContain("openings are not counted");
    expect(text).toContain("it needs something that measures it, such as a smart plug");
    expect(text).not.toContain("Opened");
  });

  test(`every format fits, without axe problems · ${theme}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1180, height: 820 });
    for (const [state, over] of [["ok", {}], ["open", { s: { [DOOR]: "on" }, ago: { [DOOR]: 12 } }], ["exp", { s: { "switch.kitchen_fridge_express_mode": "on" } }]]) for (const [layout, w, rows] of [["row", 300, 1], ["compact", 300, 2], ["tile", 300, 3], ["wide", 560, 2], ["full", 300, 0], ["full", 440, 0], ["full", 760, 0]]) {
      await page.evaluate(([w, rows]) => {
        const slot = document.querySelector("#slot");
        slot.style.width = `${w}px`; slot.style.height = rows ? `${rows * 56 + (rows - 1) * 8}px` : "auto";
      }, [w, rows]);
      await fridge(page, { ...over, config: { theme, layout, model: w === 440 ? "top" : w === 300 ? "side" : "combi", color: "#1d1f24" } });
      await page.clock.runFor(100);
      const name = `${layout} ${w} ${state}`;
      if (process.env.LOOK) await card(page).screenshot({ path: `${process.env.LOOK}/fridge-${theme}-${state}-${layout}-${w}.png` });
      // No text is cut or under the drawing, and the note stays inside the card.
      const bad = await card(page).evaluate((c) => {
        const r = c.shadowRoot, box = r.querySelector("ha-card").getBoundingClientRect(), pic = r.querySelector(".pic").getBoundingClientRect(), out = [];
        for (const e of r.querySelectorAll(".tt,.chip,.adv,.temps strong,.temps span,.note b,.note span")) {
          const q = e.getBoundingClientRect();
          if (!q.width) continue;
          if (q.top < box.top || q.bottom > box.bottom + 0.5 || q.right > box.right + 0.5 || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline")) out.push(`${e.className || e.localName} cut`);
          if (!e.closest(".note") && q.left < pic.right - 4 && q.right > pic.left + 4 && q.top < pic.bottom && q.bottom > pic.top) out.push(`${e.className || e.localName} under the drawing`);
        }
        return out;
      });
      expect(bad, name).toEqual([]);
      const r = await new AxeBuilder({ page }).include("fridge-wow-card").analyze();
      expect(r.violations.map((v) => `${name}: ${v.id} ${v.nodes.map((n) => n.target).join()}`)).toEqual([]);
    }
    expect(await errors(page)).toEqual([]);
  });
}
