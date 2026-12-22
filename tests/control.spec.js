import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openCard } from "./helpers.js";

/*
 * Control WOW Card with a fan and a humidifier: the blades spin at the real speed, the drop lets
 * out mist, and sliding the row sideways sets the speed or the target humidity.
 */
const NOW = new Date(2026, 11, 16, 21, 0, 0).getTime();

const setup = (page, { fan = {}, hum = {}, rows, config = {} } = {}) => page.evaluate(({ fan, hum, rows, config, NOW }) => {
  const base = window.__hass, iso = new Date(NOW - 30 * 60e3).toISOString();
  const st = (id, state, attributes) => ({ entity_id: id, state, attributes, last_changed: iso, last_updated: iso });
  const states = {
    ...base.states,
    "fan.bedroom": st("fan.bedroom", fan.state ?? "on", { friendly_name: "Bedroom fan", percentage: 66, percentage_step: 1, oscillating: true, supported_features: 3, ...fan.attributes }),
    "humidifier.office": st("humidifier.office", hum.state ?? "on", { friendly_name: "Office humidifier", humidity: 50, current_humidity: 43, min_humidity: 30, max_humidity: 80, action: "humidifying", device_class: "humidifier", ...hum.attributes }),
  };
  window.__calls = [];
  const hass = { ...base, states, callService: async (d, s, data) => window.__calls.push([d, s, data]) };
  window.__card.setConfig({ type: "custom:control-wow-card", entities: rows || ["fan.bedroom", "humidifier.office"], double_tap_action: "none", ...config });
  window.__card.hass = hass;
}, { fan, hum, rows, config, NOW });

const row = (page, i) => page.locator("control-wow-card .row").nth(i);
const calls = (page) => page.evaluate(() => window.__calls);
/* Drags across a row, from one fraction of its width to another */
async function slide(page, i, from, to) {
  const b = await row(page, i).boundingBox();
  const y = b.y + b.height / 2;
  await page.mouse.move(b.x + b.width * from, y);
  await page.mouse.down();
  for (let k = 1; k <= 8; k++) await page.mouse.move(b.x + b.width * (from + ((to - from) * k) / 8), y);
  await page.mouse.up();
}

test.describe("control card · fans and humidifiers", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(NOW);
    await openCard(page, { card: "control-wow-card", lang: "en" });
  });

  test("a fan spins at its speed, sways while it oscillates, and says both", async ({ page }) => {
    await setup(page);
    const fan = row(page, 0);
    await expect(fan.locator(".sb")).toContainText("On · 66 % · oscillating");
    await expect(fan).toHaveClass(/\bfan\b/);
    await expect(fan).toHaveClass(/\bosc\b/);
    await expect(fan).toHaveClass(/\blv\b/);
    // Its own drawn fan, not Home Assistant's icon, turning in 0.72 s at 66 %
    await expect(fan.locator(".fi .bl")).toHaveCount(1);
    expect(await fan.evaluate((e) => e.style.getPropertyValue("--spd"))).toBe("0.72s");
    expect(await fan.locator(".fl").evaluate((e) => e.style.transform)).toBe("scaleX(0.66)");
    const anim = await fan.locator(".fi .bl").evaluate((e) => getComputedStyle(e).animationName);
    expect(anim).toBe("spin");
    // Faster at full speed, and the other way round in reverse
    await setup(page, { fan: { attributes: { percentage: 100, oscillating: false, direction: "reverse" } } });
    expect(await fan.evaluate((e) => e.style.getPropertyValue("--spd"))).toBe("0.30s");
    await expect(fan).not.toHaveClass(/\bosc\b/);
    await expect(fan).toHaveClass(/\brev\b/);
    // Off: still blades, and no level
    await setup(page, { fan: { state: "off" } });
    await expect(fan.locator(".sb")).not.toContainText("%");
    expect(await fan.locator(".fl").evaluate((e) => getComputedStyle(e).opacity)).toBe("0");
  });

  test("sliding a fan sideways sets its speed, and a tap still switches it", async ({ page }) => {
    await setup(page, { fan: { attributes: { percentage_step: 25 } } });
    await slide(page, 0, 0.6, 0.27);
    const c = await calls(page);
    expect(c).toEqual([["fan", "set_percentage", { entity_id: "fan.bedroom", percentage: 25 }]]);
    // It shows the speed chosen until Home Assistant reports it
    await expect(row(page, 0).locator(".sb")).toContainText("25 %");
    // A plain tap is a toggle, and nothing else
    await page.evaluate(() => { window.__calls = []; });
    await row(page, 0).click();
    await expect.poll(() => calls(page)).toEqual([["fan", "turn_off", { entity_id: "fan.bedroom" }]]);
  });

  test("the arrows change the speed from the keyboard", async ({ page }) => {
    await setup(page, { fan: { attributes: { percentage: 40 } } });
    await row(page, 0).focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => calls(page)).toEqual([["fan", "set_percentage", { entity_id: "fan.bedroom", percentage: 60 }]]);
    const desc = await row(page, 0).evaluate((e) => e.getAttribute("aria-describedby") ? e.getRootNode().getElementById(e.getAttribute("aria-describedby"))?.textContent : e.getAttribute("aria-description"));
    expect(desc || "").toContain("Left and right arrows: speed");
  });

  test("a fan without speeds only switches: no level, and a slide does nothing", async ({ page }) => {
    await setup(page, { fan: { attributes: { percentage: null, percentage_step: null, supported_features: 0, oscillating: false } } });
    await expect(row(page, 0)).not.toHaveClass(/\blv\b/);
    await slide(page, 0, 0.3, 0.8);
    expect((await calls(page)).filter((x) => x[1] === "set_percentage")).toEqual([]);
  });

  test("a humidifier lets out mist, says its target and the room's humidity, and slides within its range", async ({ page }) => {
    await setup(page);
    const h = row(page, 1);
    await expect(h.locator(".sb")).toContainText("On · humidifying · target 50 % · now 43 %");
    await expect(h).toHaveClass(/\bhum\b/);
    await expect(h.locator(".fi .ms")).toHaveCount(3);
    // 50 % on a 30–80 % scale fills 40 % of the row
    expect(await h.locator(".fl").evaluate((e) => e.style.transform)).toBe("scaleX(0.4)");
    // Mist comes out slowly while it only keeps the level
    expect(await h.evaluate((e) => e.style.getPropertyValue("--mist"))).toBe("2.2s");
    await slide(page, 1, 0.4, 1.2);
    expect(await calls(page)).toEqual([["humidifier", "set_humidity", { entity_id: "humidifier.office", humidity: 80 }]]);
    await setup(page, { hum: { attributes: { action: "idle" } } });
    expect(await h.evaluate((e) => e.style.getPropertyValue("--mist"))).toBe("4.8s");
    await expect(h.locator(".sb")).not.toContainText("humidifying");
  });

  test("a dehumidifier says it is drying", async ({ page }) => {
    await setup(page, { hum: { attributes: { device_class: "dehumidifier", action: "drying" } } });
    await expect(row(page, 1)).toHaveClass(/\bdry\b/);
    await expect(row(page, 1).locator(".sb")).toContainText("drying");
  });

  test("a row with its own icon keeps it", async ({ page }) => {
    await setup(page, { rows: [{ entity: "fan.bedroom", icon: "mdi:fan-auto" }] });
    await expect(row(page, 0).locator(".fi .bl")).toHaveCount(0);
  });

  test("the standalone fan button spins too", async ({ page }) => {
    await page.evaluate(() => { document.querySelector("#slot").style.height = "160px"; window.__card.style.height = "100%"; });
    await setup(page, { rows: null, config: { entities: undefined, entity: "fan.bedroom" } });
    await expect(row(page, 0)).toHaveClass(/\bsolo\b/);
    await expect(row(page, 0).locator(".fi .bl")).toHaveCount(1);
  });

  for (const theme of ["dark", "light"]) {
    test(`no axe problems with a fan and a humidifier · ${theme}`, async ({ page }) => {
      await openCard(page, { card: "control-wow-card", lang: "en", theme });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await setup(page);
      await page.waitForTimeout(400);
      if (process.env.LOOK) await page.locator("#slot").screenshot({ path: `${process.env.LOOK}/control-fans-${theme}.png` });
      const r = await new AxeBuilder({ page }).include("control-wow-card").analyze();
      expect(r.violations.filter((v) => ["serious", "critical"].includes(v.impact)).map((v) => v.id)).toEqual([]);
    });
  }
});
