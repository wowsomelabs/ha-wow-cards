import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openCard, checkSheet } from "./helpers.js";

/* WOW Badge: a badge that draws what it shows, for a view's badges and a heading's badges. */
const NOW = new Date(2026, 11, 16, 21, 0, 0).getTime();

/* One badge per config, side by side as in a view, each with its own entity.
 * states: { id: [state, attributes] }; hist: { id: [[minutes ago, value]] } for the line behind. */
const badges = (page, { states = {}, hist = {}, configs = [], heading = false, theme = "dark", lang = "en" }) => page.evaluate(({ states, hist, configs, heading, theme, lang, NOW }) => {
  const base = window.__hass, iso = new Date(NOW - 30 * 60e3).toISOString();
  const S = { ...base.states };
  for (const [id, [state, attributes]] of Object.entries(states)) S[id] = { entity_id: id, state: String(state), attributes, last_changed: iso, last_updated: iso };
  window.__calls = [];
  const hass = { ...base, language: lang, locale: { ...(base.locale || {}), language: lang }, states: S, themes: { ...base.themes, darkMode: theme === "dark" },
    callService: async (...a) => window.__calls.push(a),
    callWS: async (m) => {
      if (m.type === "history/history_during_period") return Object.fromEntries(m.entity_ids.map((id) => [id, (hist[id] || []).map(([ago, v]) => ({ s: String(v), lu: (NOW - ago * 60e3) / 1000 }))]));
      return base.callWS(m);
    } };
  const slot = document.querySelector("#slot");
  slot.replaceChildren();
  slot.style.cssText = "width:auto;display:flex;flex-wrap:wrap;gap:8px;align-items:center";
  configs.forEach((c) => {
    const b = document.createElement("wow-badge");
    // Home Assistant puts a heading's badge inside hui-heading-badge
    const holder = heading ? document.createElement("hui-heading-badge") : document.createElement("div");
    holder.append(b);
    slot.append(holder);
    b.setConfig({ type: "custom:wow-badge", ...c });
    b.hass = hass;
  });
  window.__badgeHass = hass;
}, { states, hist, configs, heading, theme, lang, NOW });
const badge = (page, i = 0) => page.locator("wow-badge").nth(i);
const rgb = (page, i = 0) => badge(page, i).locator(".b").evaluate((e) => e.style.getPropertyValue("--rgb"));

test.describe("wow badge", () => {
  if (process.env.LOOK) test.use({ deviceScaleFactor: 3 });
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(NOW);
    await openCard(page, { card: "wow-badge", lang: "en" });
  });

  test("a battery fills in its colour, turns red when low and shows a bolt while charging", async ({ page }) => {
    await badges(page, {
      states: { "sensor.car_battery": [65, { device_class: "battery", unit_of_measurement: "%", friendly_name: "Car battery" }], "sensor.phone_battery": [9, { device_class: "battery", unit_of_measurement: "%" }], "binary_sensor.car_charging": ["on", { device_class: "battery_charging" }] },
      configs: [{ entity: "sensor.car_battery", charging_entity: "binary_sensor.car_charging" }, { entity: "sensor.phone_battery" }],
    });
    await expect(badge(page, 0).locator(".v")).toHaveText("65 %");
    expect(await rgb(page, 0)).toBe("74,222,128");
    // 65 % of the 16-unit body
    expect(await badge(page, 0).locator(".lq").getAttribute("height")).toBe("10.40");
    await expect(badge(page, 0).locator(".b")).toHaveClass(/\bchg\b/);
    expect(await rgb(page, 1)).toBe("248,113,113");
    await expect(badge(page, 1).locator(".b")).not.toHaveClass(/\bchg\b/);
  });

  test("a temperature takes the colour of its scale: a room and the outdoors read differently", async ({ page }) => {
    await badges(page, {
      states: { "sensor.living_t": [22, { device_class: "temperature", unit_of_measurement: "°C", friendly_name: "Living room" }], "sensor.exterior_t": [22, { device_class: "temperature", unit_of_measurement: "°C", friendly_name: "Exterior" }], "sensor.acs": [55, { device_class: "temperature", unit_of_measurement: "°C", friendly_name: "ACS" }] },
      configs: [{ entity: "sensor.living_t" }, { entity: "sensor.exterior_t" }, { entity: "sensor.acs" }],
    });
    await expect(badge(page, 0).locator(".v")).toHaveText("22 °C");
    expect(await rgb(page, 0)).toBe("163,230,53"); // comfortable indoors
    expect(await rgb(page, 1)).toBe("163,230,53"); // mild outdoors: the outdoor scale
    expect(await rgb(page, 2)).not.toBe("163,230,53"); // hot water: its own scale
  });

  test("power flows faster the more it draws, reads kW from a kilowatt, and goes green when exported", async ({ page }) => {
    await badges(page, {
      states: { "sensor.home_p": [2540, { device_class: "power", unit_of_measurement: "W" }], "sensor.grid_p": [-800, { device_class: "power", unit_of_measurement: "W" }], "sensor.idle_p": [1, { device_class: "power", unit_of_measurement: "W" }] },
      configs: [{ entity: "sensor.home_p" }, { entity: "sensor.grid_p" }, { entity: "sensor.idle_p" }],
    });
    await expect(badge(page, 0).locator(".v")).toHaveText("2.54 kW");
    await expect(badge(page, 0).locator(".b")).toHaveClass(/\bon\b/);
    expect(await rgb(page, 0)).toBe("251,191,36");
    const spd = (i) => badge(page, i).locator(".b").evaluate((e) => parseFloat(e.style.getPropertyValue("--spd")));
    expect(await spd(0)).toBeLessThan(await spd(1));
    expect(await rgb(page, 1)).toBe("74,222,128");
    await expect(badge(page, 1).locator(".b")).toHaveClass(/\brev\b/);
    await expect(badge(page, 2).locator(".b")).not.toHaveClass(/\bon\b/);
  });

  test("a range drives a car, a door glows while open, and any other value just shows", async ({ page }) => {
    await badges(page, {
      states: { "sensor.tesla_range": [269.9, { device_class: "distance", unit_of_measurement: "km", friendly_name: "Range" }], "binary_sensor.garden_door": ["on", { device_class: "door", friendly_name: "Garden door" }], "sensor.mode": ["BULK", { friendly_name: "Inverter mode" }] },
      configs: [{ entity: "sensor.tesla_range" }, { entity: "binary_sensor.garden_door" }, { entity: "sensor.mode" }],
    });
    await expect(badge(page, 0).locator(".v")).toHaveText("270 km");
    await expect(badge(page, 0).locator(".car")).toHaveCount(1);
    await expect(badge(page, 1).locator(".b")).toHaveClass(/\bon\b/);
    expect(await rgb(page, 1)).toBe("251,146,60");
    await expect(badge(page, 2).locator(".v")).toHaveText("BULK");
  });

  test("the last 24 hours are drawn behind, with an arrow when it moved in the last hour", async ({ page }) => {
    await badges(page, {
      states: { "sensor.living_t": [21.4, { device_class: "temperature", unit_of_measurement: "°C" }] },
      hist: { "sensor.living_t": [[1440, 19], [600, 20], [120, 20.6], [50, 21.4]] },
      configs: [{ entity: "sensor.living_t", name: "Living room", show_name: true }],
    });
    await expect.poll(() => badge(page).locator(".sp .l").getAttribute("d")).toMatch(/^M0.00 /);
    await expect(badge(page).locator(".tr")).toHaveText("↑");
    await expect(badge(page).locator(".nm")).toHaveText("Living room");
    // No line when asked not to
    await badges(page, { states: { "sensor.living_t": [21.4, { device_class: "temperature", unit_of_measurement: "°C" }] }, hist: { "sensor.living_t": [[600, 20]] }, configs: [{ entity: "sensor.living_t", graph: false }] });
    await page.waitForTimeout(300);
    expect(await badge(page).locator(".sp .l").getAttribute("d")).toBeFalsy();
  });

  test("in a section heading it is drawn inline, without the pill or the line", async ({ page }) => {
    await badges(page, { heading: true, states: { "sensor.living_t": [37.8, { device_class: "temperature", unit_of_measurement: "°C" }] }, hist: { "sensor.living_t": [[600, 30]] }, configs: [{ entity: "sensor.living_t" }] });
    await expect(badge(page)).toHaveClass(/\binline\b/);
    expect(await badge(page).locator(".b").evaluate((e) => getComputedStyle(e).borderTopStyle)).toBe("none");
    await expect(badge(page).locator(".sp")).toBeHidden();
  });

  test("a missing entity says so, and Spanish is Spanish", async ({ page }) => {
    await badges(page, { lang: "es", states: { "sensor.car_battery": [65, { device_class: "battery", unit_of_measurement: "%" }] }, configs: [{ entity: "sensor.nope" }, { entity: "" }, { entity: "sensor.car_battery" }] });
    await expect(badge(page, 0).locator(".v")).toHaveText("No encontrada"); // lang-allow: the Spanish text on purpose
    await expect(badge(page, 1).locator(".v")).toHaveText("Elige una entidad"); // lang-allow: the Spanish text on purpose
    await expect(badge(page, 2).locator(".v")).toHaveText("65 %");
  });

  test("a tap opens the fullscreen view with its history, lowest, highest and average", async ({ page }) => {
    await badges(page, {
      states: { "sensor.car_battery": [65, { device_class: "battery", unit_of_measurement: "%", friendly_name: "Car battery" }] },
      hist: { "sensor.car_battery": [[1400, 80], [900, 40], [300, 90], [60, 65]] },
      configs: [{ entity: "sensor.car_battery" }],
    });
    const text = await checkSheet(page, "wow-badge", { name: "badge" });
    expect(text).toMatch(/Between 40 % and 90 %/);
    expect(text).toMatch(/Lowest\s*40 %/);
  });

  test("the view compares with yesterday and tells how long a battery takes to fill", async ({ page }) => {
    await badges(page, {
      states: { "sensor.car_battery": [65, { device_class: "battery", unit_of_measurement: "%", friendly_name: "Car battery" }] },
      hist: { "sensor.car_battery": [[2000, 48], [1500, 50], [1200, 52], [120, 45], [60, 55]] },
      configs: [{ entity: "sensor.car_battery" }],
    });
    const text = await checkSheet(page, "wow-badge", { name: "badge-battery" });
    expect(text).toMatch(/Now 65 %, 15 % more than this time yesterday/);
    expect(text).toMatch(/Highest 65 % \(21:00\); lowest 45 % \(19:00\)/);
    expect(text).toMatch(/full in 3 h 30 min/); // 10 % an hour, 35 % to go
    expect(text).toMatch(/Yesterday/); // the dashed line of the period before
    expect(text).toMatch(/Cycles\s*0[.,]2/);
  });

  test("power becomes energy in the view: what it used and when it peaked", async ({ page }) => {
    await badges(page, {
      states: { "sensor.home_power": [1000, { device_class: "power", unit_of_measurement: "W", friendly_name: "Home" }] },
      hist: { "sensor.home_power": [[1440, 1000], [600, 3000], [540, 1000]] },
      configs: [{ entity: "sensor.home_power" }],
    });
    const text = await checkSheet(page, "wow-badge", { name: "badge-power" });
    expect(text).toMatch(/It used 26 kWh/); // 24 h at 1 kW, and one hour 2 kW more
    expect(text).toMatch(/Peak\s*3 kW/);
  });

  test("power says how much was peak or off-peak; what the sun gives has no cost", async ({ page }) => {
    await page.evaluate(() => window.__sysSet("wow_cards", { price: { tariff: "2.0td", price_peak: 0.3, price_flat: 0.2, price_valley: 0.1, currency: "EUR" } }));
    const power = { device_class: "power", unit_of_measurement: "W" }, hist = [[1440, 1000]];
    await badges(page, { states: { "sensor.home_power": [1000, { ...power, friendly_name: "Home" }] }, hist: { "sensor.home_power": hist }, configs: [{ entity: "sensor.home_power" }] });
    const text = (await checkSheet(page, "wow-badge", { name: "badge-cost" })).replace(/\s+/g, " ");
    expect(text).toMatch(/Off-peak 33 % · €0\.10\/kWh €0\.80 8 kWh Standard 33 % · €0\.20\/kWh €1\.60 8 kWh Peak 33 % · €0\.30\/kWh €2\.40 8 kWh/);
    await badges(page, { states: { "sensor.solar_power": [1000, { ...power, friendly_name: "Solar" }] }, hist: { "sensor.solar_power": hist }, configs: [{ entity: "sensor.solar_power" }] });
    expect(await checkSheet(page, "wow-badge", { name: "badge-solar" })).not.toMatch(/€|Off-peak/);
  });

  for (const theme of ["dark", "light"]) test(`a tank's temperature: time at each value, warm-ups, how fast it cools and yesterday's average (${theme})`, async ({ page }) => {
    const day = [[1440, 40], [1080, 34], [1020, 40], [660, 34], [600, 40], [240, 34], [180, 40]]; // it loses 6° in six hours, three times
    const line = day.flatMap(([ago, v], i) => { const [b, w] = day[i + 1] || [0, 38]; return Array.from({ length: (ago - b) / 30 }, (_, j) => [ago - j * 30, +(v + ((w - v) * j * 30) / (ago - b)).toFixed(2)]); });
    await badges(page, { theme, states: { "sensor.buffer": [38, { device_class: "temperature", unit_of_measurement: "°C", friendly_name: "Buffer tank" }] }, hist: { "sensor.buffer": [...line.map(([ago, v]) => [ago + 1440, v - 1]), ...line] }, configs: [{ entity: "sensor.buffer" }] });
    const text = (await checkSheet(page, "wow-badge", { name: "badge-tank", theme, charts: 2 })).replace(/\s+/g, " ");
    expect(text).toMatch(/It warmed up 3 times\. When it cools, it loses about 1 °C\/h\./);
    expect(text).toMatch(/How long at each value/i);
    expect(text).toMatch(/Average 37[.\d]* °C Yesterday: 36[.\d]* °C/);
    expect(text).toMatch(/Swing 6 °C/);
  });

  test("a power limit you set is not consumption: no energy and no cost", async ({ page }) => {
    await badges(page, {
      states: { "number.inverter": [1000, { device_class: "power", unit_of_measurement: "W", friendly_name: "Inverter limit" }] },
      hist: { "number.inverter": [[1440, 1000], [600, 3000], [540, 1000]] },
      configs: [{ entity: "number.inverter" }],
    });
    const text = await checkSheet(page, "wow-badge", { name: "badge-limit" });
    expect(text).not.toMatch(/kWh|Cost|Peak/);
  });

  test("a room's temperature counts its comfortable hours; a door, when it opens and when it last did", async ({ page }) => {
    await badges(page, {
      states: { "sensor.living": [21, { device_class: "temperature", unit_of_measurement: "°C", friendly_name: "Living room" }] },
      hist: { "sensor.living": [[1440, 18], [720, 21]] },
      configs: [{ entity: "sensor.living" }],
    });
    let text = await checkSheet(page, "wow-badge", { name: "badge-room" });
    expect(text).toMatch(/Comfortable \(20–24\.5°\) for 12 h/);
    await badges(page, {
      states: { "binary_sensor.door": ["off", { device_class: "door", friendly_name: "Door" }] },
      hist: { "binary_sensor.door": [[1400, "off"], [600, "on"], [590, "off"], [300, "on"], [270, "off"]] },
      configs: [{ entity: "binary_sensor.door" }],
    });
    text = await checkSheet(page, "wow-badge", { name: "badge-door" });
    expect(text).toMatch(/On 2 times, 40 min in total/);
    expect(text).toMatch(/Last time, 4 h 30 min ago, for 30 min/);
  });

  test("Home Assistant's badge picker lists it", async ({ page }) => {
    expect(await page.evaluate(() => (window.customBadges || []).filter((b) => b.type === "wow-badge").length)).toBe(1);
  });

  for (const theme of ["dark", "light"]) {
    test(`no axe problems, and nothing spills · ${theme}`, async ({ page }) => {
      await openCard(page, { card: "wow-badge", lang: "en", theme });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await badges(page, {
        theme,
        states: { "sensor.car_battery": [65, { device_class: "battery", unit_of_measurement: "%" }], "sensor.tesla_range": [269.9, { device_class: "distance", unit_of_measurement: "km" }], "sensor.living_t": [20.9, { device_class: "temperature", unit_of_measurement: "°C" }], "sensor.exterior_t": [14.5, { device_class: "temperature", unit_of_measurement: "°C", friendly_name: "Exterior" }], "sensor.home_p": [446, { device_class: "power", unit_of_measurement: "W" }], "binary_sensor.door": ["on", { device_class: "door" }] },
        hist: { "sensor.car_battery": [[1400, 80], [600, 50], [30, 65]], "sensor.living_t": [[1400, 19], [60, 20.9]], "sensor.exterior_t": [[1400, 8], [600, 15], [60, 14.5]] },
        configs: [{ entity: "sensor.car_battery" }, { entity: "sensor.tesla_range" }, { entity: "sensor.living_t" }, { entity: "sensor.exterior_t" }, { entity: "sensor.home_p", name: "Home", show_name: true }, { entity: "binary_sensor.door" }],
      });
      await page.waitForTimeout(500);
      if (process.env.LOOK) await page.locator("#slot").screenshot({ path: `${process.env.LOOK}/badges-${theme}.png` });
      const over = await page.locator("wow-badge").evaluateAll((bs) => bs.filter((b) => { const e = b.shadowRoot.querySelector(".b"); return e.scrollWidth > e.clientWidth + 1; }).length);
      expect(over).toBe(0);
      const r = await new AxeBuilder({ page }).include("#slot").analyze();
      expect(r.violations.filter((v) => ["serious", "critical"].includes(v.impact)).map((v) => `${v.id}: ${v.nodes.map((n) => n.failureSummary).join(" ")}`)).toEqual([]);
    });
  }

  test("in a heading they sit as close as Home Assistant's, and the space on the right can be changed", async ({ page }) => {
    const T = { device_class: "temperature", unit_of_measurement: "°C" };
    await badges(page, { heading: true, states: { "sensor.a": [32.3, T], "sensor.b": [10.3, T], "sensor.c": [44, { device_class: "power", unit_of_measurement: "W" }] },
      configs: [{ entity: "sensor.a" }, { entity: "sensor.b", spacing: 12 }, { entity: "sensor.c", spacing: "x" }] });
    const [a, b, c] = await page.evaluate(() => [...document.querySelectorAll("wow-badge")].map((e) => ["ic", "v"].map((k) => { const r = e.shadowRoot.querySelector(`.${k}`).getBoundingClientRect(); return { l: r.left, r: r.right }; })));
    expect(b[0].l - a[1].r).toBeCloseTo(8, 0); // only the heading's own gap
    expect(c[0].l - b[1].r).toBeCloseTo(20, 0);
    expect(await page.evaluate(() => [...document.querySelectorAll("wow-badge")].every((e) => { const v = e.shadowRoot.querySelector(".v"); return v.scrollWidth <= v.clientWidth; })), "nothing cut").toBe(true);
    for (const x of [a, b, c]) expect(x[1].l - x[0].r).toBeLessThanOrEqual(3.5);
  });

  test("in a heading every badge sits on the same line, drawn by the badge or with Home Assistant's icon", async ({ page }) => {
    // As Home Assistant's: an inline icon inside an inline element, so its baseline is the text's
    await page.evaluate(() => {
      if (!customElements.get("ha-state-icon")) customElements.define("ha-state-icon", class extends HTMLElement { connectedCallback() { if (!this.shadowRoot) this.attachShadow({ mode: "open" }).innerHTML = '<span style="display:inline-flex;vertical-align:middle;width:var(--mdc-icon-size,24px);height:var(--mdc-icon-size,24px);background:currentColor;border-radius:50%"></span>'; } });
      document.body.style.cssText += ";font-size:14px;line-height:20px";
    });
    await badges(page, { heading: true,
      states: { "sensor.t": [36.7, { device_class: "temperature", unit_of_measurement: "°C" }], "number.soc": [40, { unit_of_measurement: "%", friendly_name: "Battery SOC minimum" }], "sensor.p": [1320, { device_class: "power", unit_of_measurement: "W" }], "sensor.a": [617, { device_class: "current", unit_of_measurement: "A" }], "number.w": [4000, { friendly_name: "x" }] },
      configs: [{ entity: "sensor.t" }, { entity: "number.soc" }, { entity: "sensor.p" }, { entity: "sensor.a", icon: "mdi:current-dc" }, { entity: "number.w" }] });
    for (const align of ["center", "baseline", "normal"]) {
      const y = await page.evaluate((align) => {
        document.querySelector("#slot").style.alignItems = align;
        return [...document.querySelectorAll("wow-badge")].map((b) => ["ic", "v"].map((c) => { const r = b.shadowRoot.querySelector(`.${c}`).getBoundingClientRect(); return Math.round((r.top + r.bottom) / 2 * 2) / 2; }));
      }, align);
      for (const k of [0, 1]) expect(Math.max(...y.map((p) => p[k])) - Math.min(...y.map((p) => p[k])), `${align} ${JSON.stringify(y)}`).toBeLessThanOrEqual(0.5);
    }
    if (process.env.LOOK) await page.locator("#slot").screenshot({ path: `${process.env.LOOK}/badge-heading.png` });
  });
});
