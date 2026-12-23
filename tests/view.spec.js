import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openCard } from "./helpers.js";

/* What every fullscreen view shares (src/cards/wow-view.js): the history in pieces, the wait, the gear, the controls and a stuck door. */
test.describe("history in pieces", () => {
  test.beforeEach(async ({ page }) => {
    await openCard(page, { card: "wow-badge", lang: "en" });
    // A recorder with a reading every hour, that starts each answer with the state it finds, as Home Assistant does.
    await page.evaluate(() => {
      window.__asked = [];
      window.__rec = { callWS: async (m) => {
        const a = Date.parse(m.start_time), b = Date.parse(m.end_time), H = 36e5;
        window.__asked.push([a, b, m.entity_ids.join()]);
        await new Promise((r) => setTimeout(r, window.__wait || 0));
        return Object.fromEntries(m.entity_ids.map((id) => {
          const out = [{ s: String(Math.floor(a / H)), lu: a / 1e3 }];
          for (let t = (Math.floor(a / H) + 1) * H; t <= b; t += H) out.push({ s: String(t / H), lu: t / 1e3 });
          return [id, out];
        }));
      } };
      window.__msg = (days, ids = ["sensor.a"]) => { const t1 = Date.now(); return { type: "history/history_during_period", start_time: new Date(t1 - days * 864e5).toISOString(), end_time: new Date(t1).toISOString(), entity_ids: ids, minimal_response: true, no_attributes: true }; };
    });
  });

  test("the same as one single call, and only the missing days are asked for again", async ({ page }) => {
    const r = await page.evaluate(async () => {
      const V = window.__wowView, m7 = window.__msg(7), one = (await window.__rec.callWS(m7))["sensor.a"];
      window.__asked = [];
      const seven = (await V.ws(window.__rec, m7))["sensor.a"], n7 = window.__asked.length;
      window.__asked = [];
      const thirty = (await V.ws(window.__rec, window.__msg(30)))["sensor.a"], n30 = window.__asked.length;
      window.__asked = [];
      await V.ws(window.__rec, window.__msg(1));
      const f = (x) => x.map((p) => [p.s, Math.round(p.lu)]);
      return { one: f(one), seven: f(seven), n7, n30, last: window.__asked.length, len: thirty.length, sorted: thirty.every((p, i) => !i || p.lu > thirty[i - 1].lu) };
    });
    expect(r.seven).toEqual(r.one);
    expect(r.n7).toBeGreaterThanOrEqual(7);
    expect(r.n30).toBeLessThanOrEqual(25); // 23 or 24 new days, and today again
    expect(r.last).toBe(1); // a day is asked for in one go
    expect(r.len).toBe(721);
    expect(r.sorted).toBe(true);
  });

  test("while it loads it says so, with how much and how long is left; closing drops the rest", async ({ page }) => {
    const r = await page.evaluate(async () => {
      window.__wait = 150;
      const V = window.__wowView, p = document.createElement("div"), seen = [];
      document.body.append(p);
      V.show(p, "en");
      const box = p.firstChild, hidden = box.style.display;
      const job = V.ws(window.__rec, window.__msg(30));
      for (let i = 0; i < 4; i++) { await new Promise((s) => setTimeout(s, 220)); seen.push([Number(box.getAttribute("aria-valuenow")), box.style.display, box.innerText]); }
      p.replaceChildren(); // another range, or the view closed
      const at = window.__asked.length;
      await job;
      return { hidden, seen, at, end: window.__asked.length };
    });
    expect(r.hidden).toBe("none"); // it does not flash when it is quick
    const nums = r.seen.map((x) => x[0]);
    expect(nums.at(-1)).toBeGreaterThan(nums[0]);
    expect(nums.at(-1)).toBeLessThan(100);
    expect(r.seen.at(-1)[1]).toBe("");
    expect(r.seen.at(-1)[2]).toMatch(/Collecting data…\s*\d+ %/);
    expect(r.end - r.at).toBeLessThanOrEqual(4);
    expect(r.end).toBeLessThan(30);
  });
});

test("every view opens Home Assistant's dialog from its gear", async ({ page }) => {
  for (const card of ["temperature-wow-card", "door-wow-card", "energy-wow-card", "climate-wow-card", "tank-wow-card"]) {
    await openCard(page, { card, lang: "en" });
    await page.evaluate((card) => {
      window.__mi = [];
      addEventListener("hass-more-info", (e) => window.__mi.push(e.detail.entityId));
      window.__card.addEventListener("hass-more-info", (e) => window.__mi.push(e.detail.entityId));
      const c = window.__card;
      if (card === "door-wow-card") c.setConfig({ ...c._config, tap_action: "fullscreen" });
    }, card);
    const box = await page.locator("#slot > *").boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + Math.min(30, box.height / 2));
    const gear = page.locator(".gear");
    if (!(await gear.count())) { await page.waitForTimeout(900); }
    if (!(await gear.count())) await page.evaluate(() => (window.__card._openDialog || window.__card._open || window.__card.openDialog)?.call(window.__card));
    await expect(gear, card).toHaveCount(1);
    await page.waitForTimeout(600);
    await expect(gear, card).toHaveAttribute("aria-label", "More info");
    await gear.click();
    expect(await page.evaluate(() => window.__mi.length), card).toBeGreaterThan(0);
  }
});

test("the Door card's view closes a stuck sensor too", async ({ page }) => {
  await openCard(page, { card: "door-wow-card", lang: "en" });
  await page.evaluate(() => {
    const id = "binary_sensor.front", h = window.__hass, iso = new Date(Date.now() - 36e5).toISOString();
    window.__calls = [];
    window.__card.setConfig({ entity: id, tap_action: "fullscreen" });
    window.__card.hass = { ...h, states: { ...h.states, [id]: { entity_id: id, state: "on", attributes: { device_class: "door", friendly_name: "Front door" }, last_changed: iso, last_updated: iso } }, callApi: async (...a) => window.__calls.push(a) };
  });
  await page.locator("door-wow-card").click();
  const c = page.locator("door-wow-dialog .wctl");
  await expect(c).toContainText("Is it really closed?");
  await page.waitForTimeout(900);
  if (process.env.LOOK) await page.screenshot({ path: `${process.env.LOOK}/stuck-door.png` });
  await c.getByRole("button").click();
  await c.getByRole("button").click();
  expect(await calls(page)).toEqual([["POST", "states/binary_sensor.front", { state: "off", attributes: { device_class: "door", friendly_name: "Front door" } }]]);
  expect((await new AxeBuilder({ page }).include("door-wow-dialog").analyze()).violations.map((v) => v.id)).toEqual([]);
});

/* A badge over one entity, opened. */
const open = async (page, id, state, attributes, { admin = true } = {}) => {
  await openCard(page, { card: "wow-badge", lang: "en" });
  await page.evaluate(({ id, state, attributes, admin }) => {
    window.__calls = [];
    const iso = new Date().toISOString();
    window.__set = (s) => { window.__card.hass = window.__h = { ...window.__h, states: { ...window.__h.states, [id]: { ...window.__h.states[id], state: String(s) } } }; };
    window.__h = { ...window.__hass, user: { is_admin: admin }, states: { [id]: { entity_id: id, state: String(state), attributes, last_changed: iso, last_updated: iso } },
      callService: async (...a) => window.__calls.push(a), callApi: async (...a) => { window.__calls.push(a); window.__set("off"); } };
    window.__card.setConfig({ entity: id });
    window.__card.hass = window.__h;
    window.__card.shadowRoot.querySelector(".b").click();
  }, { id, state, attributes, admin });
  return page.locator("wow-sheet .wctl");
};
const calls = (page) => page.evaluate(() => window.__calls);

test.describe("changing it from the view", () => {
  test("a number: a slider for short ranges, a box for long ones", async ({ page }) => {
    let c = await open(page, "number.current_limit", 16, { friendly_name: "Current limit", min: 6, max: 32, step: 1, unit_of_measurement: "A" });
    await expect(c.locator("output")).toHaveText("16 A");
    await c.getByRole("slider", { name: "Current limit" }).fill("10");
    await c.getByRole("button", { name: "More: Current limit" }).click();
    expect(await calls(page)).toEqual([["number", "set_value", { entity_id: "number.current_limit", value: 10 }], ["number", "set_value", { entity_id: "number.current_limit", value: 11 }]]);
    await page.waitForTimeout(900);
    if (process.env.LOOK) await page.screenshot({ path: `${process.env.LOOK}/ctl-slider.png` });
    expect((await new AxeBuilder({ page }).include("wow-sheet").analyze()).violations.map((v) => v.id)).toEqual([]);
    c = await open(page, "input_number.inverter", 4000, { friendly_name: "Inverter power", min: 0, max: 10000, step: 10, mode: "box", unit_of_measurement: "W" });
    const box = c.getByRole("spinbutton", { name: "Inverter power" });
    await expect(box).toHaveValue("4000");
    await box.fill("99999");
    await box.press("Enter");
    expect(await calls(page)).toEqual([["input_number", "set_value", { entity_id: "input_number.inverter", value: 10000 }]]); // never past its limit
  });

  test("a select, a switch and a button", async ({ page }) => {
    let c = await open(page, "select.mode", "Eco", { friendly_name: "Mode", options: ["Eco", "Boost"] });
    await c.getByRole("combobox", { name: "Mode" }).selectOption("Boost");
    expect(await calls(page)).toEqual([["select", "select_option", { entity_id: "select.mode", option: "Boost" }]]);
    c = await open(page, "switch.pump", "off", { friendly_name: "Pump" });
    await c.getByRole("switch", { name: "Pump" }).click();
    expect(await calls(page)).toEqual([["homeassistant", "turn_on", { entity_id: "switch.pump" }]]);
    await page.evaluate(() => window.__set("on"));
    await expect(c.getByRole("switch", { name: "Pump" })).toHaveAttribute("aria-checked", "true");
    c = await open(page, "sensor.plain", 5, { friendly_name: "Plain" });
    await expect(c).toHaveCount(0);
  });

  test("a door the sensor left open is marked as closed on the second tap, by administrators only", async ({ page }) => {
    const door = { friendly_name: "Garage", device_class: "door" };
    const c = await open(page, "binary_sensor.garage", "on", door);
    await expect(c).toContainText("your automations and alarm will also see it closed");
    await page.waitForTimeout(900);
    if (process.env.LOOK) await page.screenshot({ path: `${process.env.LOOK}/stuck.png` });
    const b = c.getByRole("button");
    await b.click();
    await expect(b).toHaveText("Tap again to confirm");
    expect(await calls(page)).toEqual([]);
    await b.click();
    expect(await calls(page)).toEqual([["POST", "states/binary_sensor.garage", { state: "off", attributes: door }]]);
    await expect(c).toContainText("Marked as closed");
    await expect(await open(page, "binary_sensor.garage", "off", door)).toBeHidden(); // closed: nothing to say
    await expect(await open(page, "binary_sensor.garage", "on", door, { admin: false })).toHaveCount(0);
    await expect(await open(page, "binary_sensor.leak", "on", { device_class: "moisture" })).toHaveCount(0); // never for a leak or smoke
  });
});
