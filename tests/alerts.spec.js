import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openCard } from "./helpers.js";

/* Alerts and actions (wow-alerts.js): the block of the fullscreen view and the automation it saves.
 * What the automation does once running is checked in a real Home Assistant: tests/ha-smoke/alerts.mjs. */
const HOME = {
  water: { config: {}, states: { "binary_sensor.bath": ["off", "moisture", "Bathroom leak"], "binary_sensor.sink": ["off", "moisture", "Kitchen leak"], "valve.main_water": ["open", "water", "Main water valve"] } },
  safety: { config: {}, states: { "binary_sensor.smoke": ["off", "smoke", "Kitchen smoke"], "binary_sensor.gas": ["off", "gas", "Boiler gas"] } },
  door: { config: { entity: "cover.garage" }, states: { "cover.garage": ["open", "garage", "Garage"] } },
};
const setup = async (page, kind, { lang = "en", theme = "dark", phones = ["ana_phone"], admin = true, saved = null, state = "on", fail = false, config = {}, more = {} } = {}) => {
  await openCard(page, { card: `${kind}-wow-card`, lang, theme });
  await page.evaluate(({ kind, H, phones, admin, saved, state, fail, config, more }) => {
    const base = window.__hass, at = new Date(Date.now() - 6e5).toISOString(), states = {};
    for (const [id, [s, device_class, friendly_name]] of Object.entries({ ...H.states, "script.night": ["off", null, "Good <b>night</b>"], ...more })) states[id] = { entity_id: id, state: s, attributes: { friendly_name, ...(device_class ? { device_class } : {}), supported_features: 15 }, last_changed: at, last_updated: at };
    window.__api = []; window.__calls = [];
    const id = { water: "wow_alert_water", safety: "wow_alert_safety", door: "wow_alert_door_cover_garage" }[kind];
    if (saved) states["automation.a"] = { entity_id: "automation.a", state, attributes: { id }, last_changed: at, last_updated: at };
    const card = document.querySelector(`${kind}-wow-card`) || window.__card;
    card.setConfig({ type: `custom:${kind}-wow-card`, ...H.config, ...config });
    card.hass = window.__h = {
      ...base, states, entities: {}, devices: {}, areas: {}, user: { ...base.user, is_admin: admin }, services: { notify: Object.fromEntries(phones.map((p) => [`mobile_app_${p}`, {}])) },
      callApi: async (m, p, b) => { window.__api.push([m, p, b && JSON.parse(JSON.stringify(b))]); if (m !== "GET" && fail) throw new Error("no"); return m === "GET" ? saved : {}; },
      callService: async (...a) => { window.__calls.push(a); },
    };
    if (kind === "door") card.openFullscreen(); else globalThis.__wowSheet.open(card);
  }, { kind, H: HOME[kind], phones, admin, saved, state, fail, config, more });
  const al = page.locator(".card.al");
  await expect(al.locator("h2")).toBeVisible();
  return al;
};
const last = async (page, n = 1) => { await expect.poll(() => page.evaluate(() => window.__api.filter((x) => x[0] !== "GET").length)).toBeGreaterThanOrEqual(n); return page.evaluate(() => window.__api.filter((x) => x[0] !== "GET").at(-1)); };
const main = (al) => al.locator("#al-on");

test("off until someone turns it on, and one switch is enough to get messages", async ({ page }) => {
  const al = await setup(page, "water");
  await expect(main(al)).toHaveAttribute("aria-checked", "false");
  await expect(al.locator("#al-test")).toHaveCount(0);
  await main(al).click();
  const [m, path, a] = await last(page);
  expect([m, path, a.mode]).toEqual(["POST", "config/automation/config/wow_alert_water", "restart"]);
  expect(a.variables.wow).toMatchObject({ phones: ["mobile_app_ana_phone"], ev: ["wet", "lost"], act: "none", loud: true, remind: 5 });
  expect(a.triggers[0]).toMatchObject({ entity_id: ["binary_sensor.bath", "binary_sensor.sink"], to: "on" });
  // Nothing touches the valve unless it is chosen; the message offers it.
  expect(JSON.stringify(a.actions[0].default)).not.toContain("close_valve");
  await expect(al.locator(".say")).toHaveText("If there is water on the floor, message Ana phone.");
  await expect(al.getByRole("status")).toHaveText("Saved");
});

test("closing the valve is chosen, never opening it", async ({ page }) => {
  const al = await setup(page, "water");
  await main(al).click();
  await al.locator("#al-act-valve").click();
  await expect(al.locator(".say")).toHaveText("If there is water on the floor, message Ana phone and close the main valve.");
  const [, , a] = await last(page, 2), text = JSON.stringify(a);
  expect(text).toContain('"valve.close_valve"');
  expect(text).not.toContain("open_valve");
  // The valve and each phone go their own way, so one that fails does not hold the others.
  expect(a.actions[0].default[0].parallel).toHaveLength(2);
});

test("a switch as the valve closes the way the card knows", async ({ page }) => {
  const more = { "switch.llave_de_paso": ["off", null, "Llave de paso"] };
  const al = await setup(page, "water", { config: { valve: "switch.llave_de_paso", invert_valve: true }, more });
  await main(al).click();
  await al.locator("#al-act-valve").click();
  const text = JSON.stringify((await last(page, 2))[2]);
  expect(text).toContain('"switch.turn_on"');
  expect(text).toContain("is_state('switch.llave_de_paso', 'on')");
});

test("messages carry the icon, sound on silent only when asked, and replace each other", async ({ page }) => {
  const al = await setup(page, "water");
  await main(al).click();
  await al.locator("#al-test").click();
  await expect(al.getByRole("status")).toHaveText(/^Sent\./, { timeout: 8000 });
  let [d, s, x] = await page.evaluate(() => window.__calls.at(-1));
  expect([d, s]).toEqual(["notify", "mobile_app_ana_phone"]);
  expect(x.data.icon_url).toMatch(/\/wow-icon\.png$/);
  expect(x.data.push.sound.critical).toBe(1);
  expect((await page.request.get(new URL(x.data.icon_url, page.url()).href)).headers()["content-type"]).toBe("image/png");
  await al.locator("#al-loud").click();
  await al.locator("#al-test").click();
  await expect.poll(() => page.evaluate(() => window.__calls.at(-1)[2].data.push ?? null)).toBeNull();
});

test("a long entity id never makes a tag Apple refuses", async ({ page }) => {
  const id = "cover.the_garage_door_at_the_back_of_the_house_next_to_the_garden_shed";
  const al = await setup(page, "door", { config: { entity: id }, more: { [id]: ["open", "garage", "Back garage"] } });
  await main(al).click();
  const tags = JSON.stringify((await last(page))[2]).match(/"tag":"[^"]*"/g);
  await al.locator("#al-test").click();
  tags.push(await page.evaluate(() => `"tag":"${window.__calls.at(-1)[2].data.tag}"`));
  expect(tags.length).toBeGreaterThan(2);
  for (const t of tags) expect(t.length - 8).toBeLessThanOrEqual(64);
  expect(new Set(tags).size).toBe(2); // the test never replaces a real message
});

test("a message Home Assistant could not deliver is not shown as sent", async ({ page }) => {
  const al = await setup(page, "water");
  await main(al).click();
  await page.evaluate(() => { const ws = window.__h.callWS; window.__h.callWS = async (m) => (m.type === "system_log/list" ? [{ name: "homeassistant.components.mobile_app.notify", message: ["Error sending notification to Ana phone"], timestamp: Date.now() / 1000 }] : ws(m)); });
  await al.locator("#al-test").click();
  await expect(al.getByRole("status")).toHaveText("Home Assistant could not send it: Error sending notification to Ana phone");
});

test("what beta.8 saved is made again on its own", async ({ page }) => {
  const saved = { variables: { wow: { v: 1, phones: ["mobile_app_ana_phone"], ev: ["wet"], act: "valve", run: "", loud: false, remind: 30, after: 10, src: "x" } }, actions: [] };
  await setup(page, "water", { saved });
  const [, , a] = await last(page);
  expect(a.variables.wow).toMatchObject({ v: 2, act: "valve", ev: ["wet"], remind: 30, loud: false });
});

test("smoke and gas: the lights, but never with gas", async ({ page }) => {
  const al = await setup(page, "safety");
  await main(al).click();
  await al.locator("#al-act-lights").click();
  await expect(al).toContainText("With gas it never turns a light on");
  const a = (await last(page, 2))[2], act = a.actions[0].default[0].parallel[0].sequence[0];
  expect(act.if[0].value_template).toContain("binary_sensor.gas");
  expect(act.then[0]).toMatchObject({ action: "light.turn_on", target: { entity_id: "all" } });
  await al.locator("#al-ev-gas").click();
  const b = (await last(page, 3))[2];
  expect(b.triggers[0].entity_id).toEqual(["binary_sensor.smoke"]);
  // A gas detector nobody asked to hear about still keeps the lights off.
  expect(b.actions[0].default[0].parallel[0].sequence[0].if[0].value_template).toContain("binary_sensor.gas");
});

test("a garage door: minutes, closing only from an unlocked phone, and later", async ({ page }) => {
  const al = await setup(page, "door");
  await main(al).click();
  await al.locator("#al-more").click();
  await expect(al.locator(".say")).toHaveText("If Garage is still not closed after 15 min, message Ana phone.");
  await expect(al.locator("#al-act-valve, #al-act-lights")).toHaveCount(0);
  const a = (await last(page, 2))[2], say = a.actions[0].default[0];
  expect(a.triggers[0]).toMatchObject({ entity_id: "cover.garage", to: "open", for: { minutes: 15 } });
  expect(say.data.data.actions.map((x) => [x.title, !!x.authenticationRequired])).toEqual([["Close", true], ["In 10 min", false], ["In 1 hour", false]]);
  // It closes only when the button is pressed.
  expect(JSON.stringify(a.actions[0].default)).not.toContain("cover.close_cover");
  expect(a.actions[0].choose.find((x) => x.conditions[0].id === "close").sequence[1].action).toBe("cover.close_cover");
});

test("a script: picked from a list, with its name shown as text", async ({ page }) => {
  const al = await setup(page, "water");
  await main(al).click();
  await al.locator("#al-act-run").click();
  await al.locator("#al-run").selectOption("script.night");
  await expect(al.locator(".say")).toContainText("run Good <b>night</b>");
  await expect.poll(async () => JSON.stringify((await last(page))[2].actions)).toContain('"script.turn_on"');
});

test("shows what is saved, on any device, and says when the sensors have changed", async ({ page }) => {
  const saved = { variables: { wow: { v: 2, phones: ["mobile_app_ana_phone"], ev: ["wet"], act: "valve", run: "", loud: false, remind: 30, after: 10, src: "old" } }, actions: [] };
  const al = await setup(page, "water", { saved });
  await expect(main(al)).toHaveAttribute("aria-checked", "true");
  await expect(al.locator("#al-act-valve")).toHaveAttribute("aria-pressed", "true");
  await expect(al.locator("#al-ev-lost")).toHaveAttribute("aria-pressed", "false");
  await expect(al).toContainText("Your sensors have changed");
  await al.locator("#al-up").click();
  await last(page);
  await expect(al.locator("#al-up")).toHaveCount(0);
  await main(al).click();
  await expect.poll(() => page.evaluate(() => window.__calls.at(-1))).toEqual(["automation", "turn_off", { entity_id: "automation.a" }]);
});

test("if it cannot be saved, it says so and goes back to what is really on", async ({ page }) => {
  const al = await setup(page, "water", { fail: true });
  await main(al).click();
  await expect(al.getByRole("status")).toHaveText(/^It could not be saved/);
  await expect(main(al)).toHaveAttribute("aria-checked", "false");
});

test("without a phone it explains how, and only an administrator changes it", async ({ page }) => {
  let al = await setup(page, "water", { phones: [] });
  await expect(al).toContainText("No phone with the Home Assistant app was found");
  al = await setup(page, "safety", { admin: false });
  await expect(al).toContainText("Only an administrator");
  await expect(al.getByRole("switch")).toHaveCount(0);
});

for (const [kind, theme, lang] of [["water", "dark", "es"], ["safety", "light", "de"], ["door", "light", "es"], ["door", "dark", "zh-Hans"]]) {
  test(`accessible and it fits a phone (${kind}, ${theme}, ${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const al = await setup(page, kind, { theme, lang, phones: ["ana_phone", "kitchen_tablet"] });
    await main(al).click();
    await al.locator("#al-act-run").click();
    await expect(al).not.toContainText(/undefined|\{\w+\}|\b[a-z]_[a-z]+\b/);
    expect(await al.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
    // The range buttons stay with the charts instead of floating over these settings.
    await al.locator("#al-act-run").scrollIntoViewIfNeeded();
    expect(await al.evaluate((e) => { const n = e.getRootNode().querySelector(".rgs").getBoundingClientRect(); return n.bottom <= e.getBoundingClientRect().top; })).toBe(true);
    await page.waitForTimeout(700);
    const { violations } = await new AxeBuilder({ page }).include(kind === "door" ? "door-wow-dialog" : "wow-sheet").analyze();
    expect(violations.map((v) => [v.id, v.nodes[0].html.slice(0, 120)])).toEqual([]);
    await al.scrollIntoViewIfNeeded();
    if (process.env.SHOTS) await al.screenshot({ path: `${process.env.SHOTS}/al-${kind}-${theme}.png` });
  });
}
