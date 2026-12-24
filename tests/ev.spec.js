import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openCard, checkSheet } from "./helpers.js";

/* EV WOW Card: a car from its battery level, its charger found on its own, drawn alive. */
const NOW = new Date(2026, 11, 16, 21, 0, 0).getTime(); // a Wednesday evening

/*
 * A car like a Tesla in the Tesla Fleet integration (its entities on one device, with translation keys)
 * and a wallbox on another device. s: states to change, { id: state }; hist: { id: [[hours ago, value]] }.
 */
const car = (page, { s = {}, hist = {}, config = {} } = {}) => page.evaluate(({ s, hist, config, NOW }) => {
  const base = window.__hass, iso = (t) => new Date(t).toISOString();
  const states = {}, entities = {};
  const add = (dev, id, state, attributes, key) => {
    states[id] = { entity_id: id, state: String(s[id] ?? state), attributes, last_changed: iso(NOW - 3 * 36e5), last_updated: iso(NOW - 3 * 36e5) };
    entities[id] = { entity_id: id, device_id: dev, translation_key: key };
  };
  const C = (id, st, at, key) => add("car", `${id.split(".")[0]}.titan_${id.split(".")[1]}`, st, { friendly_name: `Titan ${at.n || id}`, ...at }, key);
  C("sensor.battery_level", 64, { device_class: "battery", unit_of_measurement: "%" }, "charge_state_battery_level");
  C("sensor.usable_battery_level", 63, { device_class: "battery", unit_of_measurement: "%" }, "charge_state_usable_battery_level");
  C("sensor.battery_range", 268, { device_class: "distance", unit_of_measurement: "km" }, "charge_state_battery_range");
  C("sensor.odometer", 33276, { device_class: "distance", unit_of_measurement: "km" }, "vehicle_state_odometer");
  C("sensor.charging", "charging", { device_class: "enum", options: ["starting", "charging", "stopped", "complete", "disconnected", "no_power"] }, "charge_state_charging_state");
  C("sensor.charger_power", 7, { device_class: "power", unit_of_measurement: "kW" }, "charge_state_charger_power");
  C("sensor.charge_rate", 49, { device_class: "speed", unit_of_measurement: "km/h" }, "charge_state_charge_rate");
  C("sensor.time_to_full", iso(NOW + 2 * 36e5), { device_class: "timestamp" }, "charge_state_minutes_to_full_charge");
  C("sensor.inside_temperature", 17.9, { device_class: "temperature", unit_of_measurement: "°C" }, "climate_state_inside_temp");
  C("sensor.outside_temperature", 15.5, { device_class: "temperature", unit_of_measurement: "°C" }, "climate_state_outside_temp");
  ["fl", "fr", "rl", "rr"].forEach((p) => C(`sensor.tyre_pressure_${p}`, 42.4, { device_class: "pressure", unit_of_measurement: "psi" }, `vehicle_state_tpms_pressure_${p}`));
  ["fl", "fr", "rl", "rr"].forEach((p) => C(`binary_sensor.tyre_warning_${p}`, "off", { device_class: "problem" }, `vehicle_state_tpms_soft_warning_${p}`));
  C("binary_sensor.front_driver_door", "off", { device_class: "door", n: "Front driver door" }, "vehicle_state_df");
  C("binary_sensor.rear_driver_door", "off", { device_class: "door", n: "Rear driver door" }, "vehicle_state_dr");
  C("binary_sensor.front_driver_window", "off", { device_class: "window", n: "Front driver window" }, "vehicle_state_fd_window");
  C("binary_sensor.user_present", "off", { device_class: "presence" }, "vehicle_state_is_user_present");
  C("cover.charge_port_door", "open", { device_class: "door" }, "charge_state_charge_port_door_open");
  C("cover.frunk", "closed", { device_class: "door", n: "Frunk" }, "vehicle_state_ft");
  C("cover.trunk", "closed", { device_class: "door", n: "Trunk" }, "vehicle_state_rt");
  C("lock.lock", "locked", {}, "vehicle_state_locked");
  C("lock.charge_cable_lock", "locked", {}, "charge_state_charge_port_latch");
  C("number.charge_limit", 90, { device_class: "battery", unit_of_measurement: "%", min: 50, max: 100 }, "charge_state_charge_limit_soc");
  C("number.charge_current", 16, { device_class: "current", unit_of_measurement: "A", min: 0, max: 16 }, "charge_state_charge_current_request");
  C("switch.charge", "on", {}, "charge_state_user_charge_enable_request");
  C("switch.sentry_mode", "off", {}, "vehicle_state_sentry_mode");
  C("switch.auto_seat_climate_left", "on", {}, "climate_state_auto_seat_climate_left");
  const W = (id, st, at) => add("wb", id, st, { friendly_name: `Wallbox ${id}`, ...at });
  W("sensor.wallbox_charge_power", 7100, { device_class: "power", unit_of_measurement: "W" });
  W("sensor.wallbox_house_power", 8000, { device_class: "power", unit_of_measurement: "W" });
  W("sensor.wallbox_photovoltaic_power", 4900, { device_class: "power", unit_of_measurement: "W" });
  W("sensor.wallbox_charge_energy", 4.2, { device_class: "energy", unit_of_measurement: "kWh" });
  W("binary_sensor.wallbox_charging", "on", { device_class: "battery_charging" });
  W("binary_sensor.wallbox_connected", "on", { device_class: "plug" });
  W("number.wallbox_intensity", 32, { device_class: "current", unit_of_measurement: "A", min: 6, max: 32 });
  W("number.wallbox_min_intensity", 6, { device_class: "current", unit_of_measurement: "A" });
  window.__calls = [];
  window.__card.hass = { ...base, states, entities, devices: { car: { id: "car", name: "Titan" }, wb: { id: "wb", name: "Wallbox" } },
    callService: async (d, sv, data) => window.__calls.push([d, sv, data]),
    callWS: async (m) => (m.type === "history/history_during_period" ? Object.fromEntries(m.entity_ids.map((id) => [id, (hist[id] || []).map(([ago, v]) => ({ s: String(v), lu: (NOW - ago * 36e5) / 1000 }))])) : base.callWS(m)),
  };
  window.__card.setConfig({ entity: "sensor.titan_battery_level", ...config });
}, { s, hist, config, NOW });
const card = (page) => page.locator("ev-wow-card");
const note = (page) => card(page).locator(".note");
const PARKED = { "sensor.titan_charging": "stopped", "binary_sensor.wallbox_charging": "off", "sensor.wallbox_charge_power": 0, "sensor.titan_charger_power": 0, "binary_sensor.wallbox_connected": "off", "cover.titan_charge_port_door": "closed" };

test.describe("ev card", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(NOW);
    await openCard(page, { card: "ev-wow-card", lang: "en" });
  });

  test("from the battery alone it finds the car and its charger: charging, how fast, when full, what it cost and the sun", async ({ page }) => {
    await page.evaluate(() => window.__sysSet("wow_cards", { price: { tariff: "fixed", buy_price: 0.2 } }));
    await car(page);
    await expect(card(page).locator(".tt")).toHaveText("Titan");
    await expect(card(page).locator(".big")).toHaveText("64%268 km");
    await expect(card(page).locator(".chip")).toHaveText("Charging");
    await expect(card(page).locator(".pw")).toHaveText("7.1 kW"); // the wallbox's power
    await expect(card(page).locator(".sm")).toHaveText("+49 km/h"); // the car's pace
    await expect(note(page).locator("b")).toHaveText("90 % at 23:00");
    await expect(note(page).locator("span")).toHaveText("€0.37 so far · 56 % from the sun · Grid €0.20/kWh"); // the sun left by the home (900 W), which is free
    await expect(card(page).locator(".tag")).toHaveText(["Inside 17.9°", "Outside 15.5°", "Locked", "Tyres 2.9 bar"]);
    // Drawn: the cable, energy flowing green (more than half from the sun), the battery at 64 % and the limit at 90 %.
    const ha = card(page).locator("ha-card");
    await expect(ha).toHaveClass(/chg/);
    await expect(ha).toHaveClass(/plug/);
    expect(await ha.evaluate((e) => [e.style.getPropertyValue("--flow"), e.style.getPropertyValue("--lvl"), e.style.getPropertyValue("--lim")])).toEqual(["74,222,128", "0.640", "0.900"]);
  });

  test("a door, the boot or a soft tyre is drawn open or orange, and said first", async ({ page }) => {
    await car(page, { s: { ...PARKED, "binary_sensor.titan_rear_driver_door": "on", "cover.titan_trunk": "open", "binary_sensor.titan_tyre_warning_rl": "on" } });
    await expect(card(page).locator(".chip")).toHaveText("Parked");
    await expect(note(page)).toHaveClass(/warn/);
    await expect(note(page).locator("b")).toHaveText("Rear driver door open");
    await expect(note(page).locator("span")).toHaveText("Trunk open · Check the tyre pressure");
    const svg = card(page).locator(".art svg");
    await expect(svg.locator(".door.dr")).toHaveClass(/\bo\b/);
    await expect(svg.locator(".door.df")).not.toHaveClass(/\bo\b/);
    await expect(svg.locator(".trunk")).toHaveClass(/\bo\b/);
    await expect(svg.locator(".wh.o")).toHaveCount(2);
    await expect(card(page).locator("ha-card")).not.toHaveClass(/plug/);
  });

  test("the charging power stands out in every format, and is gone when it does not charge", async ({ page }) => {
    const seen = (layout, w, rows) => page.evaluate(([layout, w, rows]) => {
      const slot = document.getElementById("slot");
      slot.style.width = `${w}px`; slot.style.height = rows ? `${rows * 56 + (rows - 1) * 8}px` : ""; window.__card.style.height = rows ? "100%" : "";
      window.__card.setConfig({ ...window.__card._config, layout });
      const r = window.__card.shadowRoot, p = r.querySelector(".pw"), b = p.getBoundingClientRect(), k = r.querySelector("ha-card").getBoundingClientRect(), g = r.querySelector(".big").getBoundingClientRect();
      return { shown: b.width > 0, size: parseFloat(getComputedStyle(p).fontSize), inside: b.left >= k.left && b.right <= k.right && b.top >= k.top && b.bottom <= k.bottom, over: b.left < g.right && g.left < b.right && b.top < g.bottom - 2 && g.top < b.bottom - 2 };
    }, [layout, w, rows]);
    const all = [["row", 300, 1, 13], ["compact", 300, 2, 14], ["tile", 300, 3, 14], ["wide", 560, 2, 14], ["wide", 642, 2, 14], ["wide", 760, 2, 14], ["full", 300, 0, 14], ["full", 380, 0, 14], ["full", 760, 0, 14]];
    await car(page, { s: { "sensor.wallbox_charge_power": 11480, "sensor.titan_battery_level": 100 } });
    for (const [layout, w, rows, min] of all) {
      const x = await seen(layout, w, rows);
      expect({ ...x, size: x.size >= min }, `${layout} ${w}`).toEqual({ shown: true, size: true, inside: true, over: false });
    }
    // On a wide card the box below keeps its distance, and nothing in it is cut in half
    for (const w of [562, 600, 642, 760]) {
      await seen("wide", w, 2);
      const gap = await page.evaluate(() => {
        const q = (s) => window.__card.shadowRoot.querySelector(s).getBoundingClientRect(), n = q(".note"), k = q("ha-card");
        return { air: n.top - q(".pw").bottom >= 10, inside: n.bottom <= k.bottom - 4 && q(".pw").top >= k.top + 4 };
      });
      expect(gap, `wide ${w}`).toEqual({ air: true, inside: true });
    }
    await car(page, { s: PARKED });
    for (const [layout, w, rows] of all) expect((await seen(layout, w, rows)).shown, `${layout} ${w}`).toBe(false);
  });

  test("parked below its limit, it says when it would be full if plugged in at off-peak hours", async ({ page }) => {
    await page.evaluate(() => window.__sysSet("wow_cards", { price: { tariff: "2.0td", price_peak: 0.3, price_flat: 0.2, price_valley: 0.1, currency: "EUR" } }));
    await car(page, { s: { ...PARKED, "sensor.titan_battery_level": 55 }, config: { battery_capacity: 60, charge_power: 7 } });
    await expect(card(page).locator(".chip")).toHaveText("Parked"); // said once: the note goes straight to the advice
    await expect(note(page).locator("b")).toHaveText("Plug it in: off-peak from 00:00, at 90 % by 03:00"); // 21 kWh at 7 kW
    // The car says it is done, a little under its limit: nothing to advise
    await car(page, { s: { ...PARKED, "sensor.titan_battery_level": 86, "sensor.titan_charging": "complete", "binary_sensor.wallbox_connected": "on" } });
    await expect(card(page).locator(".chip")).toHaveText("Charged");
    await expect(note(page)).toBeHidden();
    // With nothing to advise, the medium format shows the temperatures instead of a gap
    await car(page, { s: { ...PARKED, "sensor.titan_battery_level": 86, "sensor.titan_charging": "complete", "binary_sensor.wallbox_connected": "on" }, config: { layout: "tile" } });
    await expect(card(page).locator(".ctl")).toBeVisible();
    // Plugged in and waiting for the off-peak hours
    await car(page, { s: { ...PARKED, "sensor.titan_battery_level": 55, "binary_sensor.wallbox_connected": "on" }, config: { battery_capacity: 60, charge_power: 7 } });
    await expect(card(page).locator(".chip")).toHaveText("Plugged in, not charging");
    await expect(note(page).locator("b")).toHaveText("Waiting for off-peak at 00:00: at 90 % by 03:00");
  });

  test("the fullscreen view: every charge with its energy, sun and cost, and the cost per 100 km against petrol", async ({ page }) => {
    await page.evaluate(() => window.__sysSet("wow_cards", { price: { tariff: "fixed", buy_price: 0.2 } }));
    await car(page, {
      s: PARKED,
      hist: {
        // a night charge of 3 h at 7 kW, and 2 h at 3.5 kW from the sun
        "sensor.wallbox_charge_power": [[48, 0], [44, 7000], [41, 0], [12, 3500], [10, 0]],
        // the panels make 4 kW and the home, which includes the car, takes 5.75: 2.25 of its own leave half of the charge to the sun
        "sensor.wallbox_photovoltaic_power": [[48, 0], [13, 4000], [9, 0]],
        "sensor.wallbox_house_power": [[48, 0], [12, 5750], [10, 500]],
        "sensor.titan_battery_level": [[48, 50], [44, 50], [41, 85], [20, 60], [12, 60], [10, 72]],
        "sensor.titan_battery_range": [[48, 210], [41, 350], [12, 250], [10, 300]],
        "sensor.titan_odometer": [[48, 33076], [1, 33276]],
      },
    });
    const text = await checkSheet(page, "ev-wow-card", { name: "ev", charts: 2 });
    expect(text).toMatch(/200 km driven and 28 kWh charged in 2 charges, 12 % from the sun\. It cost about €4\.90, €2\.45 per 100 km; in petrol, €18\.60: €13\.70 saved\. It uses 14 kWh per 100 km\./);
    expect(text).toMatch(/21 kWh · 7 kW · 50 → 85 %/);
    expect(text).toMatch(/7 kWh · 3\.5 kW · 50 % from the sun · 60 → 72 %/);
    expect(text).toMatch(/\+140 km/);
    expect(text).toMatch(/Saved\s*€13\.70/);
    expect(text).toMatch(/Lock\s*Locked\s*Sentry mode\s*Off\s*Inside\s*17\.9 °C\s*Outside\s*15\.5 °C\s*Odometer\s*33,276 km/);
  });

  test("each charge says how much came from the home battery and from the grid, in which period and at what price", async ({ page }) => {
    await page.evaluate(() => window.__sysSet("wow_cards", { price: { tariff: "2.0td", price_peak: 0.18, price_flat: 0.12, price_valley: 0.07, currency: "EUR" } }));
    const night = {
      // from 23:00 to 01:00 at 7 kW: an hour in the flat period, another off-peak
      "sensor.wallbox_charge_power": [[23, 0], [22, 7000], [20, 0]],
      "sensor.wallbox_photovoltaic_power": [[23, 0]],
      "sensor.wallbox_house_power": [[23, 500], [22, 7500], [20, 500]],
      "sensor.titan_battery_level": [[23, 60], [20, 78]],
      // the battery gives 2 kW for the first hour: 0.5 are the home's, 1.5 go to the car
      "sensor.wallbox_battery": [[23, 0], [22, 2000], [21, 0]],
    };
    await car(page, { s: PARKED, hist: night, config: { battery_discharge_entity: "sensor.wallbox_battery" } });
    await page.evaluate(() => { const c = window.__card, h = c._hass; c.hass = { ...h, states: { ...h.states, "sensor.wallbox_battery": { ...h.states["sensor.wallbox_house_power"], entity_id: "sensor.wallbox_battery", state: "0" } } }; });
    const text = await checkSheet(page, "ev-wow-card", { name: "ev-sources" });
    expect(text).toMatch(/11 % from the battery/);
    expect(text).toMatch(/Battery · 1\.5 kWh at €0\.07\/kWh = €0\.1[01]/); // worth the off-peak price, when it is filled
    expect(text).toMatch(/Grid · Standard · 5\.5 kWh at €0\.12\/kWh = €0\.66/);
    expect(text).toMatch(/Grid · Off-peak · 7 kWh at €0\.07\/kWh = €0\.49/);
    // each line under its charge, on one line and over nothing else
    await card(page).click();
    await page.locator("wow-sheet .lx").waitFor();
    expect(await page.locator("wow-sheet .lx > div").first().evaluate((e) => e.offsetWidth - [...e.children].reduce((x, y) => x + y.offsetWidth, 0))).toBeLessThan(8); // the bar is full
    const box = await page.locator("wow-sheet .lx").evaluate((e) => [getComputedStyle(e).position, e.getBoundingClientRect().height, [...e.children].at(-1).getBoundingClientRect().height]);
    expect(box[0]).toBe("static");
    expect(box[1]).toBeGreaterThan(50);
    expect(box[2]).toBeLessThan(25);
    expect(text).toMatch(/Average price\s*€0\.090\/kWh/);
  });

  test("while it charges, the battery's part and the period's price are said; the sign of the battery can be turned", async ({ page }) => {
    await page.evaluate(() => window.__sysSet("wow_cards", { price: { tariff: "2.0td", price_peak: 0.18, price_flat: 0.12, price_valley: 0.07, currency: "EUR" } }));
    const now = async (config) => {
      await car(page, { s: { "sensor.wallbox_photovoltaic_power": 0 }, config });
      await page.evaluate(() => { const c = window.__card, h = c._hass; c.hass = { ...h, states: { ...h.states, "sensor.bat": { ...h.states["sensor.wallbox_house_power"], entity_id: "sensor.bat", state: "-4450" } } }; });
    };
    await now({ battery_power_entity: "sensor.bat" }); // it discharges 4.45 kW: 0.9 for the home, 3.55 for the car
    await expect(note(page)).toContainText("50 % from the battery · Peak €0.18/kWh");
    await now({ battery_power_entity: "sensor.bat", battery_power_invert: true, battery_price: 0.05 });
    await expect(note(page)).not.toContainText("battery");
  });

  test("its body: a Model Y is recognised, other makes are the compact, and the one chosen wins", async ({ page }) => {
    const as = async (device, config = {}) => {
      await car(page, { config });
      await page.evaluate((d) => { const c = window.__card, h = c._hass; c.hass = { ...h, devices: { ...h.devices, car: { ...h.devices.car, ...d } } }; }, device);
      await page.waitForTimeout(100);
      return (await card(page).locator(".art").getAttribute("class")).trim();
    };
    expect(await as({})).toBe("art b-saloon"); // nothing to go by
    expect(await as({ manufacturer: "Tesla", model: "Model Y" })).toBe("art b-suv");
    expect(await as({ manufacturer: "Tesla", serial_number: "XP7YGCEK0PB000000" })).toBe("art b-suv");
    expect(await as({ manufacturer: "Tesla", model: "Model 3" })).toBe("art b-saloon");
    expect(await as({ manufacturer: "Kia", model: "EV3" })).toBe("art b-compact");
    expect(await as({ manufacturer: "Kia", model: "EV3" }, { body: "suv" })).toBe("art b-suv");
    await expect(card(page).locator(".art")).toHaveCount(1);
  });

  test("the editor shows the cars in the chosen paint, and a tap picks one", async ({ page }) => {
    await car(page);
    await page.evaluate(() => {
      const e = document.createElement("ev-wow-editor");
      window.__out = [];
      e.addEventListener("config-changed", (x) => { window.__out.push(x.detail.config); });
      e.setConfig({ type: "custom:ev-wow-card", entity: "sensor.titan_battery_level" });
      e.style.cssText = "display:block;background:#1c1c1c;--primary-text-color:#e1e1e1;--card-background-color:#1c1c1c";
      document.querySelector("#slot").append(e);
      e.hass = window.__card._hass;
    });
    const look = page.locator("ev-wow-look"), last = () => page.evaluate(() => window.__out.at(-1));
    await expect(look.locator(".car")).toHaveText([/Saloon\s*like a Model 3/, /SUV\s*like a Model Y/, /Compact\s*any electric car/]);
    await expect(look.getByRole("button", { name: "Automatic" })).toHaveAttribute("aria-pressed", "true");
    await look.locator(".car").nth(1).click();
    expect((await last()).body).toBe("suv");
    await look.getByRole("button", { name: "Red" }).click();
    expect(await last()).toMatchObject({ body: "suv", color: "#b3202c" });
    await look.getByLabel("Another colour").fill("#123456");
    await expect.poll(async () => (await last()).color).toBe("#123456");
    await look.getByRole("button", { name: "Automatic" }).click();
    expect((await last()).body).toBeUndefined();
    const axe = await new AxeBuilder({ page }).include("ev-wow-look").analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 120)}`)).toEqual([]);
  });

  test("on top of its fullscreen view: the range, the power and both temperatures, each with its icon and colour", async ({ page }) => {
    await car(page);
    await card(page).click();
    const p = page.locator("wow-sheet .pill:has(svg)");
    await expect(p).toHaveText([/\d+ km$/, "7.1 kW", "Inside 17.9°", "Outside 15.5°"]);
    expect(new Set(await p.evaluateAll((x) => x.map((e) => getComputedStyle(e).color))).size).toBe(4);
  });

  test("back in time: the slider, play and a finger on a chart draw the car as it was; Now brings it back", async ({ page }) => {
    await car(page, { s: PARKED, hist: { "sensor.wallbox_charge_power": [[48, 0], [44, 7000], [41, 0]], "sensor.titan_battery_level": [[48, 50], [44, 50], [42.5, 60], [41, 85], [20, 40]] } });
    const now = await card(page).locator(".big").textContent();
    await card(page).click();
    const v = page.locator("wow-sheet"), big = v.locator(".big"), stage = v.locator(".stage");
    await expect.poll(() => page.evaluate(() => !!document.querySelector("wow-sheet")._rw.H)).toBe(true);
    const head = await big.textContent();
    await v.locator(".rw input").evaluate((i, f) => { i.value = i.max * f; i.dispatchEvent(new Event("input")); }, 1 - 42 / 168); // 42 hours ago, charging
    await expect(big).toHaveText("60%");
    await expect(stage).toHaveClass(/chg/);
    await expect(v.locator(".pill", { hasText: "kW" })).toHaveText("7 kW");
    expect(await card(page).locator(".big").textContent()).toBe(now); // the card behind stays in the present
    await v.getByRole("button", { name: "Now", exact: true }).click();
    await expect(big).toHaveText(head);
    await expect(stage).not.toHaveClass(/chg/);
    const c = v.locator(".chart").first();
    await c.scrollIntoViewIfNeeded();
    const b = await c.boundingBox();
    await page.mouse.move(b.x + b.width * 0.93, b.y + b.height / 2);
    await expect(big).toHaveText("40%");
    await page.mouse.move(5, 5);
    await expect(big).toHaveText(head);
    await v.getByRole("button", { name: "Play" }).click();
    await expect(v.locator(".ov")).toHaveClass(/past/);
    await v.getByRole("button", { name: "Pause" }).click();
    const axe = await new AxeBuilder({ page }).include("wow-sheet").analyze();
    expect(axe.violations.map((x) => `${x.id}: ${x.nodes[0].html.slice(0, 140)}`)).toEqual([]);
  });

  test("temperature and tyre pressure over time, only when the car has a history of them", async ({ page }) => {
    const tyre = (p, a, b) => [`sensor.titan_tyre_pressure_${p}`, [[100, a], [30, b]]];
    await car(page, { s: PARKED, hist: {
      "sensor.titan_inside_temperature": [[100, 21], [50, 9], [5, 18]], "sensor.titan_outside_temperature": [[100, 14], [5, 6]],
      ...Object.fromEntries([tyre("fl", 42, 43), tyre("fr", 42, 43), tyre("rl", 41, 40), tyre("rr", 42, 43)]),
    } });
    const text = await checkSheet(page, "ev-wow-card", { name: "ev-car", charts: 2 });
    expect(text).toMatch(/Temperature[\s\S]*Inside[\s\S]*Outside/i);
    expect(text).toMatch(/Front left[\s\S]*Front right[\s\S]*Rear left[\s\S]*Rear right/);
    expect(text).toMatch(/2\.\d+ bar/);
    // Without a history: no empty chart, the tyres still show their pressure now.
    await openCard(page, { card: "ev-wow-card", lang: "en" }); // a new page: the days already asked for are kept
    await car(page, { s: PARKED });
    await card(page).click();
    const sheet = page.locator("wow-sheet");
    await sheet.locator(".ins").first().waitFor();
    await expect(sheet.locator(".chart")).toHaveCount(0);
    await expect(sheet.getByRole("img", { name: /2\.9 bar/ })).toBeVisible();
  });

  test("controls in the view take a second tap: charge now, the charge limit and the charger's current", async ({ page }) => {
    await car(page, { s: PARKED });
    await card(page).click();
    const sheet = page.locator("wow-sheet");
    await sheet.locator(".ins").first().waitFor();
    const go = sheet.locator(".evc .go");
    await expect(go).toHaveText("Charge now");
    await go.click();
    await expect(go).toHaveText("Sure? Tap again");
    expect(await page.evaluate(() => window.__calls)).toEqual([]);
    await go.click();
    await sheet.getByRole("button", { name: "Raise charge limit" }).click();
    await sheet.getByRole("button", { name: "Raise charge limit" }).click();
    await sheet.getByRole("button", { name: "Lower charging current" }).click();
    await sheet.getByRole("button", { name: "Lower charging current" }).click();
    expect(await page.evaluate(() => window.__calls)).toEqual([
      ["switch", "turn_on", { entity_id: "switch.titan_charge" }],
      ["number", "set_value", { entity_id: "number.titan_charge_limit", value: 95 }],
      ["number", "set_value", { entity_id: "number.wallbox_intensity", value: 31 }], // the wallbox's, not the car's
    ]);
  });

  test("the charger's meter decides at once, however old the car's own report is", async ({ page }) => {
    const chip = card(page).locator(".chip"), at = (min) => new Date(NOW - min * 60e3).toISOString();
    // The car, asked ten minutes ago, says stopped; the meter already gives 7 kW.
    await car(page, { s: { "sensor.titan_charging": "stopped", "binary_sensor.wallbox_charging": "off", "sensor.titan_charger_power": 0 } });
    await expect(chip).toHaveText("Charging");
    await expect(card(page).locator("ha-card")).toHaveClass(/chg/);
    // The other way round: the car still says charging, and the meter stopped a moment ago.
    await car(page, { s: { "sensor.wallbox_charge_power": 0 } });
    const set = (id, changed, updated) => page.evaluate(([id, changed, updated]) => {
      const h = window.__card._hass;
      window.__card.hass = { ...h, states: { ...h.states, [id]: { ...h.states[id], last_changed: changed, last_updated: updated } } };
    }, [id, changed, updated]);
    await set("sensor.wallbox_charge_power", at(1), at(1));
    await expect(chip).toHaveText("Plugged in, not charging");
    await expect(card(page).locator("ha-card")).not.toHaveClass(/chg/);
    // At a charger elsewhere: the home's meter has been still for hours and the car, asked just now, says charging.
    await set("sensor.wallbox_charge_power", at(300), at(300));
    await set("sensor.titan_charging", at(60), at(2));
    await expect(chip).toHaveText("Charging");
    await expect(card(page).locator(".pw")).toHaveText("7 kW"); // the car's own power
  });

  test("any power sensor can be the charging meter, and without one the car's report counts", async ({ page }) => {
    const chip = card(page).locator(".chip");
    const off = { "sensor.titan_charging": "stopped", "binary_sensor.wallbox_charging": "off", "sensor.titan_charger_power": 0 };
    await car(page, { s: { ...off, "sensor.wallbox_charge_power": 0, "sensor.wallbox_house_power": 6900 }, config: { power_meter: "sensor.wallbox_house_power" } });
    await expect(chip).toHaveText("Charging");
    await expect(card(page).locator(".pw")).toHaveText("6.9 kW");
    for (const [state, says] of [["charging", "Charging"], ["stopped", "Plugged in, not charging"]]) {
      await car(page, { s: { "sensor.wallbox_charge_power": "unavailable", "binary_sensor.wallbox_charging": state === "charging" ? "on" : "off", "sensor.titan_charging": state } });
      await expect(chip).toHaveText(says);
    }
  });

  for (const theme of ["dark", "light"]) {
    test(`with room to spare the car takes it, and it is drawn on top of its view too · ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width: 1180, height: 820 });
      await car(page, { config: { theme } });
      for (const [layout, w, h] of [["full", 760, 0], ["full", 1040, 0], ["wide", 760, 120], ["full", 380, 0]]) {
        await page.evaluate(([layout, w, h]) => {
          const slot = document.querySelector("#slot");
          slot.style.width = `${w}px`; slot.style.height = h ? `${h}px` : "auto";
          window.__card.setConfig({ ...window.__card._config, layout });
        }, [layout, w, h]);
        await page.waitForTimeout(150);
        if (process.env.LOOK) await card(page).screenshot({ path: `${process.env.LOOK}/ev-${layout}-${w}-${theme}.png` });
        const m = await card(page).evaluate((c) => { const r = (q) => c.shadowRoot.querySelector(q).getBoundingClientRect(), k = c.shadowRoot.querySelector(".in"); return { art: r(".art"), row: r(".row"), all: r("ha-card"), spill: k.scrollHeight - k.clientHeight }; });
        expect(m.spill, `${layout} ${w}`).toBeLessThanOrEqual(1);
        if (layout === "full" && w > 700) {
          expect(m.art.width / m.all.width).toBeGreaterThan(0.5); // the car is the protagonist
          expect(m.row.left).toBeGreaterThan(m.art.right); // and what it says is beside it
        }
        const r = await new AxeBuilder({ page }).include("ev-wow-card").analyze();
        expect(r.violations.map((v) => `${layout} ${w}: ${v.id}`)).toEqual([]);
      }
      const pic = page.locator("wow-sheet .stage");
      await card(page).click();
      await expect(pic).toHaveClass(/chg/);
      await expect(pic.locator("svg #car")).toBeVisible();
      await page.waitForTimeout(900);
      if (process.env.LOOK) await page.screenshot({ path: `${process.env.LOOK}/ev-view-${theme}.png` });
    });

    test(`every format fits, without axe problems · ${theme}`, async ({ page }) => {
      await car(page, { config: { theme } });
      for (const [layout, rows] of [["row", 1], ["compact", 2], ["tile", 3], ["wide", 2], ["full", 0]]) {
        await page.evaluate(([layout, rows]) => {
          const slot = document.querySelector("#slot");
          slot.style.width = layout === "wide" ? "560px" : "300px";
          slot.style.height = rows ? `${rows * 56 + (rows - 1) * 8}px` : "auto";
          window.__card.setConfig({ ...window.__card._config, layout });
        }, [layout, rows]);
        await page.waitForTimeout(150);
        const spill = await card(page).evaluate((c) => { const k = c.shadowRoot.querySelector(".in"); return k.scrollHeight - k.clientHeight; });
        expect(spill, layout).toBeLessThanOrEqual(1);
        const r = await new AxeBuilder({ page }).include("ev-wow-card").analyze();
        expect(r.violations.map((v) => `${layout}: ${v.id}`)).toEqual([]);
      }
    });
  }
});
