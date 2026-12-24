import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openCard } from "./helpers.js";

/* Alarm WOW Card: only the buttons that do something, and the mode it is armed in, marked. */
const ID = "alarm_control_panel.a";
const alarm = (page, state, config = {}) => page.evaluate(({ ID, state, config }) => {
  const base = window.__hass, c = window.__card;
  window.__calls = [];
  const put = (s) => { c.hass = { ...base, states: { ...base.states, [ID]: { ...base.states[ID], state: s, attributes: { friendly_name: "Alarm", supported_features: 7, code_arm_required: false }, last_changed: new Date().toISOString() } }, callService: async (d, sv) => { window.__calls.push(sv); put(sv === "alarm_disarm" ? "disarmed" : `armed_${sv.replace("alarm_arm_", "")}`); } }; };
  c.setConfig({ type: "custom:alarm-wow-card", entity: ID, ...config });
  put(state);
}, { ID, state, config });
const buttons = (page) => page.locator("alarm-wow-card .m");
const marked = (page) => page.locator('alarm-wow-card .m[aria-pressed="true"]');
const calls = (page) => page.evaluate(() => window.__calls);

test.describe("alarm card", () => {
  // The shield's clock draws today, so these tests live at three in the afternoon: right after midnight there is nothing to draw.
  test.beforeEach(async ({ page }) => { await page.clock.setSystemTime(new Date().setHours(15, 0, 0, 0)); });

  test.beforeEach(async ({ page }) => openCard(page, { card: "alarm-wow-card", lang: "en" }));

  for (const layout of ["small", "medium", "full"]) {
    test(`${layout}: no Disarm while it is disarmed; armed, its mode stays and is marked`, async ({ page }) => {
      await alarm(page, "disarmed", { layout });
      await expect(buttons(page)).toHaveText(["Away", "Home", "Night"]);
      await expect(marked(page)).toHaveCount(0);
      await alarm(page, "armed_away", { layout });
      await expect(buttons(page)).toHaveText(["Disarm", "Away", "Home", "Night"]);
      await expect(marked(page)).toHaveText("Away");
      if (process.env.LOOK) await page.locator("alarm-wow-card").screenshot({ path: `${process.env.LOOK}/alarm-${layout}.png` });
      await marked(page).click(); // already in that mode: nothing is sent
      expect(await calls(page)).toEqual([]);
    });
  }

  test("with one mode: a button to arm, then one to disarm, and a double tap never undoes the first", async ({ page }) => {
    await alarm(page, "disarmed", { modes: ["away"] });
    await expect(buttons(page)).toHaveText(["Arm · Away"]);
    const spot = await buttons(page).boundingBox(), tap = () => page.mouse.click(spot.x + spot.width / 4, spot.y + spot.height / 2);
    await tap();
    await expect(buttons(page)).toHaveText(["Disarm", "Away"]);
    await tap(); // Disarm is now under the finger
    expect(await calls(page)).toEqual(["alarm_arm_away"]);
    await page.waitForTimeout(1100);
    await tap();
    await expect(buttons(page)).toHaveText(["Arm · Away"]);
    expect(await calls(page)).toEqual(["alarm_arm_away", "alarm_disarm"]);
  });

  test("while it is triggered, Disarm answers at once", async ({ page }) => {
    await alarm(page, "triggered", { layout: "medium" });
    await page.evaluate(() => { window.__card._actAt = Date.now(); }); // acted on just now
    await page.locator("alarm-wow-card .cta").click();
    expect(await calls(page)).toEqual(["alarm_disarm"]);
  });

  /* A week: armed every night by an automation and every noon by Ana; it went off once; the window opened twice, once while armed. */
  const week = (page, config = {}) => page.evaluate(({ ID, config }) => {
    const base = window.__card._hass, c = window.__card, NOW = Date.now(), H = 36e5, W = "binary_sensor.kitchen_window", P = [], O = [], LOG = [];
    const day0 = new Date(NOW).setHours(0, 0, 0, 0);
    for (let d = 8; d >= 1; d--) {
      const at = (h) => day0 - d * 24 * H + h * H, ev = (h, s, ctx) => { P.push({ s, a: {}, lu: at(h) / 1000 }); if (ctx) LOG.push({ entity_id: ID, state: s, when: at(h) / 1000, ...ctx }); };
      ev(7, "disarmed", { context_user_id: "u1" }); ev(12, "armed_away", { context_user_id: "u1" });
      if (d === 3) { ev(13, "triggered"); O.push({ s: "on", lu: at(12.9) / 1000 }, { s: "off", lu: at(13.1) / 1000 }); }
      if (d === 2) O.push({ s: "on", lu: at(9) / 1000 }, { s: "off", lu: at(10) / 1000 });
      ev(14, "disarmed", { context_user_id: "u1" }); ev(23, "armed_night", { context_event_type: "automation_triggered", context_name: "Good night" });
    }
    P.push({ s: "disarmed", a: {}, lu: (day0 + 60e3) / 1000 });
    const by = { [ID]: P, [W]: O }, st = (id, state, attributes, lc = NOW - H) => ({ entity_id: id, state, attributes, last_changed: new Date(lc).toISOString(), last_updated: new Date(lc).toISOString() });
    window.__calls = [];
    const states = { [ID]: st(ID, "disarmed", { friendly_name: "Alarm", supported_features: 7, code_arm_required: false, ...(config.code ? { code_format: "number" } : {}) }, day0 + 60e3), [W]: st(W, "off", { device_class: "window", friendly_name: "Kitchen window" }), "sensor.w_batt": st("sensor.w_batt", "9", { device_class: "battery" }), "binary_sensor.car_door": st("binary_sensor.car_door", "on", { device_class: "door", friendly_name: "Car door" }), "device_tracker.car": st("device_tracker.car", "home", {}), "person.ana": st("person.ana", "home", { friendly_name: "Ana", user_id: "u1" }) };
    const e = (id, d) => ({ entity_id: id, device_id: d }), entities = { [W]: e(W, "w"), "sensor.w_batt": e("sensor.w_batt", "w"), "binary_sensor.car_door": e("binary_sensor.car_door", "car"), "device_tracker.car": e("device_tracker.car", "car") };
    const put = () => { c.hass = { ...base, states: { ...states }, entities, callService: async (d, s) => { window.__calls.push(s); states[ID] = st(ID, s === "alarm_disarm" ? "disarmed" : s.replace("alarm_arm_", "armed_"), states[ID].attributes, Date.now()); setTimeout(put, 20); },
      callWS: async (m) => (m.type === "history/history_during_period" ? Object.fromEntries(m.entity_ids.map((id) => [id, (by[id] || []).filter((x) => x.lu * 1000 >= Date.parse(m.start_time) && x.lu * 1000 <= Date.parse(m.end_time))])) : m.type === "logbook/get_events" ? LOG : base.callWS(m)) }; };
    c.setConfig({ type: "custom:alarm-wow-card", entity: ID, layout: "medium", ...config.card });
    put();
  }, { ID, config });
  const view = (page) => page.locator("wow-sheet");
  const tile = (page, label) => view(page).locator(".st", { hasText: label });

  test("its fullscreen view: the week told, the figures, the doors and who did it", async ({ page }) => {
    await week(page);
    await page.locator("alarm-wow-card .hd").click();
    const v = view(page);
    await expect(v.locator(".ins")).toContainText("It went off once");
    await expect(v.locator(".ins")).toContainText("nights protected");
    await expect(tile(page, "Alarms").locator(".v")).toHaveText("1");
    await expect(tile(page, "Protected nights").locator(".v")).toHaveText(/^[67] \/ [78]$/);
    await expect(tile(page, "Usual time")).toContainText(/Night|Away/);
    await expect(tile(page, "Openings")).toContainText("1 while armed");
    await expect(tile(page, "Who uses it most").locator(".v")).toHaveText("Ana");
    await expect(v.locator(".pill")).toHaveText(["The door is closed", "Low battery: Kitchen window 9 %"]); // the car's door is not the house's
    await expect(v.locator(".li").first()).toContainText("Disarmed");
    await expect(v.locator(".li", { hasText: "Good night" }).first()).toContainText("Armed · Night");
    await expect(v.locator("alarm-wow-card .dial path")).not.toHaveCount(0);
    for (const r of ["24h", "30d"]) { await v.locator(`.rg[data-r="${r}"]`).click(); await expect(v.locator(".ins")).toContainText(r === "24h" ? "the last 24 hours" : "the last 30 days"); await expect(v.locator(".empty")).toHaveCount(r === "24h" ? 1 : 0); }
    const axe = await new AxeBuilder({ page }).include("wow-sheet").analyze();
    expect(axe.violations.map((x) => `${x.id}: ${x.nodes[0].html.slice(0, 140)}`)).toEqual([]);
  });

  test("armed from the view, it says so at once and its activity follows", async ({ page }) => {
    await week(page);
    await page.locator("alarm-wow-card .hd").click();
    const v = view(page);
    await expect(v.locator(".li").first()).toContainText("Disarmed");
    await v.locator("alarm-wow-card .m", { hasText: "Home" }).click();
    await expect(v.locator("alarm-wow-card .lab")).toHaveText("Armed · Home");
    await expect(v.locator(".li").first()).toContainText("Armed · Home");
    expect(await calls(page)).toEqual(["alarm_arm_home"]);
  });

  test("with a code, the keypad opens inside the view and Escape closes only the keypad", async ({ page }) => {
    await week(page, { code: true, card: { layout: "full" } });
    await page.locator("#slot alarm-wow-card .hero, alarm-wow-card .hero").first().click();
    const v = view(page);
    await expect(v.locator(".ins")).toBeVisible();
    await page.evaluate(() => { const c = window.__card, h = c._hass, I = "alarm_control_panel.a"; c.hass = { ...h, states: { ...h.states, [I]: { ...h.states[I], state: "armed_away", last_changed: new Date().toISOString() } } }; });
    await v.locator("alarm-wow-card .m", { hasText: "Disarm" }).click();
    await expect(v.locator("alarm-wow-card .kp")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(v.locator("alarm-wow-card .kp")).toHaveCount(0);
    await expect(v.locator(".ins")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(v).toHaveCount(0);
  });

  test("tap_action: none leaves the card still", async ({ page }) => {
    await week(page, { card: { tap_action: "none" } });
    await page.locator("alarm-wow-card .hd").click();
    await expect(view(page)).toHaveCount(0);
  });

  const slide = (page, f) => view(page).locator(".rw input").evaluate((i, f) => { i.value = i.max * f; i.dispatchEvent(new Event("input")); }, f);
  const loaded = (page) => expect.poll(() => page.evaluate(() => !!document.querySelector("wow-sheet")?._rw?.H)).toBe(true);

  test("back in time: the shield as it was, with its buttons at rest; what happens now brings it back", async ({ page }) => {
    await week(page);
    await page.locator("alarm-wow-card .hd").click();
    await loaded(page);
    const v = view(page), lab = v.locator("alarm-wow-card .lab");
    const f = await page.evaluate(() => { const u = document.querySelector("wow-sheet")._rw, d = new Date(); d.setHours(2, 0, 0, 0); d.setDate(d.getDate() - 2); return (d.getTime() - u.t0) / (u.t1 - u.t0); });
    await slide(page, f); // 2 in the morning, two days ago
    await expect(lab).toHaveText("Armed · Night");
    await expect(v.locator("alarm-wow-card .dial.still")).toHaveCount(1);
    await expect(v.locator(".rw output")).toContainText(/0?[12]:\d\d/);
    await v.locator("alarm-wow-card .m").first().click({ force: true });
    expect(await calls(page)).toEqual([]);
    await expect(page.locator("#slot alarm-wow-card .lab, alarm-wow-card .med .lab").first()).toHaveText("Disarmed"); // the card behind stays in the present
    await page.evaluate(() => { const c = window.__card, h = c._hass, I = "alarm_control_panel.a"; c.hass = { ...h, states: { ...h.states, [I]: { ...h.states[I], state: "triggered", last_changed: new Date().toISOString() } } }; });
    await expect(lab).toHaveText("Alarm triggered!");
    await expect(v.locator(".ov")).not.toHaveClass(/past/);
  });

  test("the wave: on arming and disarming, over the cards in sight; not with wave: false, nor with reduced motion", async ({ page }) => {
    const waves = () => page.evaluate(() => window.__waves);
    const arm = async (s) => { await page.evaluate((s) => { const c = window.__card, h = c._hass, I = "alarm_control_panel.a"; c.hass = { ...h, states: { ...h.states, [I]: { ...h.states[I], state: s, last_changed: new Date().toISOString() } } }; }, s); await page.waitForTimeout(1600); };
    await page.evaluate(() => { window.__waves = []; new MutationObserver((l) => l.forEach((m) => m.addedNodes.forEach((n) => { if (n.className === "wow-wave") window.__waves.push(n.childElementCount); }))).observe(document.body, { childList: true }); });
    await alarm(page, "disarmed", { layout: "medium" });
    await arm("armed_away");
    await arm("armed_home"); // still armed: nothing new to tell
    await arm("disarmed");
    expect((await waves()).length).toBe(2);
    expect((await waves())[0]).toBeGreaterThanOrEqual(1);
    await page.waitForTimeout(600);
    await expect(page.locator(".wow-wave")).toHaveCount(0);
    await alarm(page, "disarmed", { layout: "medium", wave: false });
    await arm("armed_away");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await alarm(page, "disarmed", { layout: "medium" });
    await arm("armed_away");
    expect((await waves()).length).toBe(2);
  });

  test("the wave does not seal a door that is open: it warns", async ({ page }) => {
    await alarm(page, "disarmed", { layout: "medium" });
    const seen = await page.evaluate(async () => {
      const c = window.__card, h = c._hass, I = "alarm_control_panel.a", mk = (id, state) => ({ entity_id: id, state, attributes: { device_class: "door", friendly_name: id }, last_changed: new Date().toISOString(), last_updated: new Date().toISOString() });
      const states = { ...h.states, "binary_sensor.shut": mk("binary_sensor.shut", "off"), "binary_sensor.ajar": mk("binary_sensor.ajar", "on"), "cover.garage": { ...mk("cover.garage", "open"), attributes: { device_class: "garage", friendly_name: "Garage" } } };
      await customElements.whenDefined("door-wow-card");
      for (const id of ["binary_sensor.shut", "binary_sensor.ajar", "cover.garage"]) { const d = document.createElement("door-wow-card"); d.style.cssText = "display:block;height:184px"; d.setConfig({ type: "custom:door-wow-card", entity: id }); document.querySelector("#slot").append(d); d.hass = { ...h, states }; }
      await new Promise((r) => setTimeout(r, 300));
      c.hass = { ...h, states: { ...states, [I]: { ...states[I], state: "armed_away", last_changed: new Date().toISOString() } } };
      const w = document.querySelector(".wow-wave");
      return [...w.children].slice(-3).map((d) => d.style.color);
    });
    expect(seen).toEqual(["rgb(52, 211, 153)", "rgb(251, 191, 36)", "rgb(251, 191, 36)"]);
  });

  test("the warning on an open door stays about five seconds, and goes sooner if it is shut, tapped or disarmed", async ({ page }) => {
    const I = "alarm_control_panel.a", D = "binary_sensor.ajar";
    const set = (id, state) => page.evaluate(([id, state]) => { const h = window.__card._hass, at = new Date().toISOString(), n = { ...h, states: { ...h.states, [id]: { ...h.states[id], state, last_changed: at, last_updated: at } } }; document.querySelector("door-wow-card").hass = n; window.__card.hass = n; }, [id, state]);
    const warns = () => page.evaluate(() => [...document.querySelectorAll(".wow-wave > i")].filter((d) => d.style.color === "rgb(251, 191, 36)" && +getComputedStyle(d).opacity > 0.4).length);
    await alarm(page, "disarmed", { layout: "medium" });
    await page.evaluate(async (D) => {
      await customElements.whenDefined("door-wow-card");
      const h = window.__card._hass, at = new Date().toISOString(), n = { ...h, states: { ...h.states, [D]: { entity_id: D, state: "on", attributes: { device_class: "door", friendly_name: "Door" }, last_changed: at, last_updated: at } } };
      const d = document.createElement("door-wow-card"); d.style.cssText = "display:block;height:184px"; d.setConfig({ type: "custom:door-wow-card", entity: D }); document.querySelector("#slot").append(d); d.hass = n; window.__card.hass = n;
    }, D);
    const arm = async () => { await page.waitForTimeout(1600); await set(I, "armed_away"); await expect.poll(warns).toBe(1); };
    await arm();
    const t0 = Date.now();
    await page.waitForTimeout(3500);
    expect(await warns()).toBe(1); // the seals are long gone
    await expect(page.locator(".wow-wave")).toHaveCount(0, { timeout: 8000 });
    expect(Date.now() - t0).toBeGreaterThan(4000);
    await set(I, "disarmed");
    await arm();
    await set(D, "off");
    await expect.poll(warns, { timeout: 1500 }).toBe(0);
    await set(I, "disarmed"); await set(D, "on");
    await arm();
    await page.mouse.click(2, 2);
    expect(await warns()).toBe(0);
    await set(I, "disarmed");
    await arm();
    await set(I, "disarmed"); // at once, even right after arming
    expect(await warns()).toBe(0);
  });

  test("the soft wave lights the cards' edges only: no ring, no shields; off, nothing", async ({ page }) => {
    const parts = (wave) => page.evaluate((wave) => {
      document.querySelector(".wow-wave")?.remove();
      const c = window.__card, I = "alarm_control_panel.a", go = (state) => { const h = c._hass; c.hass = { ...h, states: { ...h.states, [I]: { ...h.states[I], state, last_changed: new Date().toISOString() } } }; };
      c.setConfig({ ...c._config, wave });
      go("armed_away");
      const w = document.querySelector(".wow-wave"), out = w && [w.querySelectorAll(":scope > i").length, w.querySelectorAll("span").length];
      return new Promise((r) => setTimeout(() => { const keep = c._config; c._config = { ...keep, wave: "off" }; go("disarmed"); r(out); }, 1600));
    }, wave);
    await alarm(page, "disarmed", { layout: "medium" });
    expect(await parts("full")).toEqual([2, 0]); // the ring and this card, which needs no shield of its own
    expect(await parts("soft")).toEqual([1, 0]);
    expect(await parts("off")).toBeNull();
  });
});
