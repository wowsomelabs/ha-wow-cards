import { test, expect } from "@playwright/test";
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
});
