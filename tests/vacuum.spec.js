import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openCard, checkSheet } from "./helpers.js";
import { robot, WORKING } from "./harness/robot.js";

/* Vacuum WOW Card: the home from the robot's map, what the robot is doing, and what it needs. */
const card = (page) => page.locator("vacuum-wow-card");
const note = (page) => card(page).locator(".note b");
const T = (page) => card(page).locator(".tt");

test.beforeEach(async ({ page }) => { await openCard(page, { card: "vacuum-wow-card", lang: "en" }); });
test.afterEach(async ({ page }) => { expect(await page.evaluate(() => window.__errors)).toEqual([]); });

test("the home comes from the robot's map, with the true shape of each room, and a copy is kept", async ({ page }) => {
  await robot(page);
  await expect.poll(() => page.evaluate(() => window.__card._home?.q)).toBe(2);
  await expect(card(page).locator(".wp button")).toHaveText(["Living room", "Kitchen", "Hall", "Bedroom", "Bathroom", "Study"]);
  const at = (x, y) => page.evaluate(([x, y]) => { const H = window.__card._home; return H.g[Math.floor((H.oy - y) / H.cell) * H.w + Math.floor((x - H.ox) / H.cell)]; }, [x, y]);
  expect(await at(-3500, -1500)).toBe(1);
  expect(await at(-3500, 1500)).toBe(0); // the living room is an L: its box is not
  expect(await at(2500, -1000)).toBe(2);
  await expect.poll(() => page.evaluate(() => Object.keys(window.__store))).toHaveLength(1);
  await expect(card(page).locator(".src")).toBeHidden();
});

test("a map all in grey gives the shape of the home, with the rooms from their boxes", async ({ page }) => {
  await robot(page, { img: "grey" });
  await expect.poll(() => page.evaluate(() => window.__card._home?.q)).toBe(2);
  const at = (x, y) => page.evaluate(([x, y]) => { const H = window.__card._home; return H.g[Math.floor((H.oy - y) / H.cell) * H.w + Math.floor((x - H.ox) / H.cell)]; }, [x, y]);
  expect([await at(-3500, 1500), await at(-3000, -1500), await at(2500, -1000), await at(5500, 2300)]).toEqual([0, 1, 2, 5]);
});

test("without the map, the saved copy; an empty map never replaces it", async ({ page }) => {
  await robot(page);
  await expect.poll(() => page.evaluate(() => Object.values(window.__store)[0]?.q)).toBe(2);
  const kept = await page.evaluate(() => JSON.stringify(window.__store));
  await page.evaluate(() => { window.__card._home = null; window.__card._homeKey = null; });
  await robot(page, { at: { "camera.robo_map": { rooms: {}, is_empty: true }, "camera.robo_map_1": { rooms: {}, is_empty: true } } });
  await expect(card(page).locator(".src span")).toHaveText(/^Saved plan/);
  expect(await page.evaluate(() => window.__card._home.q)).toBe(2);
  expect(await page.evaluate(() => JSON.stringify(window.__store))).toBe(kept);
  await card(page).getByRole("button", { name: "Refresh" }).click();
  expect(await page.evaluate(() => window.__calls.at(-1).slice(0, 2))).toEqual(["homeassistant", "update_entity"]);
});

test("with no map at all, a home with its rooms; with no rooms, a floor; and it says so", async ({ page }) => {
  await robot(page, { map: false });
  await expect(card(page).locator(".src span")).toHaveText("Drawn with your rooms");
  await expect(card(page).locator(".wp button")).toHaveCount(6);
  await robot(page, { plain: true });
  await expect(card(page).locator(".src span")).toHaveText("The robot gives no plan");
  await expect(card(page).locator(".nu strong")).toHaveText("64 %");
});

test("the image cannot be read: the boxes of the rooms are enough", async ({ page }) => {
  await robot(page, { img: false });
  await expect(card(page).locator(".wp button")).toHaveCount(6);
  expect(await page.evaluate(() => [window.__card._home.q, window.__card._src])).toEqual([1, "live"]);
});

test("at work: the room, the progress and the robot where it is", async ({ page }) => {
  await robot(page, WORKING);
  await expect(card(page).locator(".st")).toHaveText("Vacuuming · Kitchen");
  await expect(card(page).locator(".nu strong")).toHaveText("46 %");
  await expect(card(page).locator(".wp .on")).toHaveText("Kitchen");
  await expect(card(page).locator(".go")).toHaveText("Pause");
  const a = await card(page).locator(".bot").evaluate((e) => e.style.transform);
  await robot(page, { ...WORKING, at: { ...WORKING.at, "camera.robo_map": { vacuum_position: { x: 3400, y: -1200, a: 90 } } } });
  expect(await card(page).locator(".bot").evaluate((e) => e.style.transform)).not.toBe(a);
  await card(page).locator(".go").click();
  expect(await page.evaluate(() => window.__calls)).toEqual([["vacuum", "pause", { entity_id: "vacuum.robo" }]]);
});

for (const [what, o, text] of [
  ["stuck", { "sensor.robo_error": "robot_stuck_on_threshold", "vacuum.robo": "error" }, "The robot is stuck"],
  ["out of water", { "sensor.robo_low_water_warning": "no_water_left" }, "Fill the clean water tank"],
  ["dirty water", { "sensor.robo_dirty_water_tank_status": "not_installed_or_full" }, "Empty the dirty water tank"],
  ["dirty water, as an error", { "sensor.robo_error": "dirty_water_tank_full" }, "Empty the dirty water tank"],
  ["dust bag", { "sensor.robo_dust_bag_status": "check" }, "The dust bag is full"],
  ["brush", { "sensor.robo_error": "brush" }, "Something is caught in the brush"],
  ["an unknown error, in its own words", { "sensor.robo_error": "p3v3" }, "The robot needs help"],
  ["not answering", { "vacuum.robo": "unavailable" }, "The robot does not answer"],
]) test(`it says what to do: ${what}, in every format`, async ({ page }) => {
  await robot(page, { s: o });
  await expect(note(page)).toHaveText(text);
  for (const layout of ["mini", "row", "compact", "tile", "wide", "panel"]) {
    await robot(page, { s: o, config: { layout } });
    await expect(card(page).locator("ha-card")).toHaveClass(new RegExp(`f-${layout}.* al`));
    await expect(card(page).getByText(text).filter({ visible: true }).first()).toBeVisible();
  }
});

test("the most urgent goes first, and what was dismissed or is fine does not warn", async ({ page }) => {
  await robot(page, { s: { "sensor.robo_error": "robot_stuck", "sensor.robo_dust_bag_status": "check", "sensor.robo_filter_left": 0 } });
  await expect(note(page)).toHaveText("The robot is stuck");
  await expect(card(page).locator(".note em")).toHaveText("+2");
  await robot(page, { s: { "sensor.robo_low_water_warning": "no_water_left_dismiss" } });
  await expect(card(page).locator(".note")).toBeHidden();
  await robot(page, { s: { "sensor.robo_filter_left": 0 } });
  await expect(note(page)).toHaveText("Filter: clean or change it");
  await expect(card(page).locator("ha-card")).not.toHaveClass(/\bal\b/); // it can wait: no alarm
});

test("touching rooms on the plan cleans only those", async ({ page }) => {
  await robot(page);
  for (const r of ["Kitchen", "Hall"]) await card(page).locator(".wp").getByRole("button", { name: r }).dispatchEvent("click");
  await expect(card(page).locator(".go")).toHaveText("Clean 2 rooms");
  await card(page).locator(".go").click();
  expect(await page.evaluate(() => window.__calls)).toEqual([["dreame_vacuum", "vacuum_clean_segment", { entity_id: "vacuum.robo", segments: [2, 3] }]]);
  await expect(card(page).locator(".go")).toHaveText("Clean it all");
  await robot(page, { fail: true });
  await card(page).locator(".go").click();
  await expect(card(page).locator(".er")).toHaveText("That could not be done. Try again.");
});

test("messages on the phone: an automation of Home Assistant, turned on and off from the view", async ({ page }) => {
  await robot(page, { phones: ["ana_phone", "tablet"] });
  await T(page).first().click();
  const sw = page.locator("wow-sheet").getByRole("switch", { name: "Ana phone" });
  await sw.click();
  await expect(sw).toHaveAttribute("aria-checked", "true");
  const [m, path, a] = await page.evaluate(() => window.__api.at(-1));
  expect([m, path]).toEqual(["POST", "config/automation/config/wow_vacuum_robo"]);
  expect(a.triggers[0].entity_id).toEqual(["vacuum.robo", "sensor.robo_error", "sensor.robo_low_water_warning", "sensor.robo_clean_water_tank_status", "sensor.robo_dirty_water_tank_status", "sensor.robo_dust_bag_status"]);
  expect(a.actions.map((x) => x.action)).toEqual(["notify.mobile_app_ana_phone"]);
  for (const t of ["The robot is stuck", "Empty the dirty water tank", "Fill the clean water tank", "The dust bag is full"]) expect(a.variables.message).toContain(t);
  await sw.click();
  await expect(sw).toHaveAttribute("aria-checked", "false");
  expect(await page.evaluate(() => window.__api.at(-1).slice(0, 2))).toEqual(["DELETE", "config/automation/config/wow_vacuum_robo"]);
});

test("a regular user cannot turn the messages on, and the card says why", async ({ page }) => {
  await robot(page, { phones: ["ana_phone"], admin: false });
  await T(page).first().click();
  await expect(page.locator("wow-sheet").getByText("Only an administrator can turn it on.")).toBeVisible();
  await expect(page.locator("wow-sheet").getByRole("switch")).toHaveCount(0);
});

test("a worn part goes back to 100 % only after asking", async ({ page }) => {
  await robot(page, { s: { "sensor.robo_filter_left": 0 } });
  await T(page).first().click();
  const b = page.locator("wow-sheet").getByRole("button", { name: /Done · Filter/ });
  await b.click();
  expect(await page.evaluate(() => window.__calls)).toEqual([]);
  await expect(b).toHaveText("Set to 100 %?");
  await b.click();
  expect(await page.evaluate(() => window.__calls)).toEqual([["button", "press", { entity_id: "button.robo_reset_filter" }]]);
});

for (const theme of ["dark", "light"]) {
  test(`the view tells the story of the week (${theme})`, async ({ page }) => {
    await openCard(page, { card: "vacuum-wow-card", lang: "en", theme });
    await robot(page, { s: { "sensor.robo_dirty_water_tank_status": "not_installed_or_full", "sensor.robo_filter_left": 0 }, phones: ["ana_phone"] });
    const text = await checkSheet(page, "vacuum-wow-card", { tap: ".hd", theme });
    expect(text).toMatch(/It has cleaned 6 times: 334 m²/);
    expect(text).toMatch(/It could not finish once/);
    expect(text).toContain("Empty the dirty water tank");
  });
  test(`every format is accessible (${theme})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openCard(page, { card: "vacuum-wow-card", lang: "en", theme });
    for (const layout of ["mini", "row", "compact", "tile", "wide", "panel", "full"]) for (const s of [{}, { "sensor.robo_error": "robot_stuck" }]) {
      await robot(page, { s, config: { layout } });
      await page.waitForTimeout(60);
      const r = await new AxeBuilder({ page }).include("vacuum-wow-card").analyze();
      expect(r.violations.map((v) => `${layout}: ${v.id} ${v.nodes.map((n) => n.failureSummary)}`)).toEqual([]);
    }
  });
}

test("each size of the grid has its own format", async ({ page }) => {
  for (const [columns, rows, f] of [[3, 2, "mini"], [6, 1, "row"], [6, 2, "compact"], [6, 4, "tile"], [12, 2, "wide"], [12, 5, "panel"], [6, 7, "full"], [12, "auto", "full"]]) {
    await robot(page, { config: { grid_options: { columns, rows } } });
    await expect(card(page).locator("ha-card")).toHaveClass(new RegExp(`f-${f}\\b`));
  }
});

test("a home that goes on without a change is not drawn again", async ({ page }) => {
  await robot(page);
  await expect.poll(() => page.evaluate(() => window.__card._home?.q)).toBe(2);
  await page.waitForTimeout(200);
  const n = await page.evaluate(async () => { let n = 0; const c = window.__card, r = c._render; c._render = function (m) { n++; r.call(this, m); }; for (let i = 0; i < 20; i++) { c.hass = { ...window.__rb, states: { ...window.__rb.states } }; await new Promise((k) => setTimeout(k, 5)); } c._render = r; return n; });
  expect(n).toBe(0);
});
