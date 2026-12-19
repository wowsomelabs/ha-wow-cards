import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { ALL_CARDS, openCard, tapCard, known } from "./helpers.js";

/*
 * Accessibility of every card with axe-core, in both themes and in the view a tap opens.
 *
 * A card is a component inside the Home Assistant page, so the rules about the page itself
 * (landmarks, title, document language, skip links) do not apply to it and are left out.
 * Serious and critical violations fail the test; moderate and minor ones are attached to the
 * report. axe finds roughly a third of accessibility problems: keyboard and screen-reader
 * checks by hand still matter.
 */
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const PAGE_RULES = ["region", "landmark-one-main", "page-has-heading-one", "document-title", "html-has-lang", "bypass"];
const BLOCKING = ["serious", "critical"];

async function scan(page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(TAGS)
    .disableRules(PAGE_RULES)
    // Experimental in axe, but it is WCAG 2.5.3: the accessible name must contain the visible text.
    .options({ rules: { "label-content-name-mismatch": { enabled: true } } })
    .analyze();
  return violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    help: v.help,
    nodes: v.nodes.map((n) => n.target.flat().join(" >>> ")).slice(0, 5),
  }));
}

function check(found, where) {
  const blocking = found.filter((v) => BLOCKING.includes(v.impact));
  const rest = found.filter((v) => !BLOCKING.includes(v.impact));
  if (rest.length) test.info().annotations.push({ type: "a11y (moderate/minor)", description: `${where}: ${rest.map((v) => v.id).join(", ")}` });
  expect(blocking, `${where}: serious or critical axe violations`).toEqual([]);
}

for (const { type } of ALL_CARDS) {
  for (const theme of ["dark", "light"]) {
    test(`${type} · accessibility · ${theme} theme`, async ({ page }) => {
      known(test, `a11y:${theme}:${type}`);
      await openCard(page, { card: type, theme, lang: "en" });
      check(await scan(page), "card");
    });
  }

  test(`${type} · accessibility · view opened by a tap`, async ({ page }) => {
    known(test, `a11y:tap:${type}`);
    await openCard(page, { card: type, lang: "en" });
    await tapCard(page);
    check(await scan(page), "after a tap");
  });
}

/*
 * The accessible name is the visible text (WCAG 2.5.3); keyboard hints and details that are not
 * shown move to the description instead of being lost.
 */
const DESCRIBED = [
  ["light-wow-card", ".name", /Living room/, /Enter/],
  ["cover-wow-card", ".name", /Living room/, /Enter/],
  ["control-wow-card", ".k-script", /Living room/, /Enter/],
  // without a price (as in the harness) the money strip invites to set it
  ["energy-flow-wow-card", ".money", /Bought today/, /Set the electricity price/],
  ["alarm-wow-card", ".hd", /Living room/, /Open/],
];
for (const [type, sel, name, desc] of DESCRIBED) {
  test(`${type} · accessible name is the visible text and the hints are its description`, async ({ page }) => {
    await openCard(page, { card: type, lang: "en" });
    const el = page.locator(`${type} ${sel}`).first();
    await expect(el).not.toHaveAttribute("aria-label", /./);
    await expect(el).toHaveAccessibleName(name);
    await expect(el).toHaveAccessibleDescription(desc);
  });
}

/* The weather pages scroll sideways: the keyboard must reach them, change page and open the details. */
test("weather-wow-card · pages work with the keyboard", async ({ page }) => {
  await openCard(page, { card: "weather-wow-card", lang: "en" });
  const pages = page.locator("weather-wow-card .pages");
  await expect(pages).toHaveAccessibleName("Weather");
  await expect(pages).toHaveAccessibleDescription(/Arrows/);
  await pages.focus();
  const tab = (i) => page.locator(`weather-wow-card .tabs button[data-p="${i}"]`);
  await expect(tab(0)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowRight");
  await expect(tab(1)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("End");
  await expect(tab(2)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Home");
  await expect(tab(0)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await expect(page.locator("weather-wow-card .ov, .ov[role=dialog]").first()).toBeVisible();
});

/*
 * Climate, cover and door hold their own buttons, so the card itself is not a button: the keyboard
 * reaches the card action through the name.
 */
for (const type of ["climate-wow-card", "cover-wow-card", "door-wow-card"]) {
  test(`${type} · the name opens the card from the keyboard, without nesting controls`, async ({ page }) => {
    await openCard(page, { card: type, lang: "en" });
    const card = page.locator(`${type} ha-card`).first();
    await expect(card).not.toHaveAttribute("role", /./);
    await expect(card).not.toHaveAttribute("tabindex", /./);
    const name = page.locator(`${type} ha-card .name`).first();
    await expect(name).toHaveAttribute("role", "button");
    await expect(name).toHaveAccessibleName(/Living room/);
    await name.focus();
    // Door's default tap toggles the door; from the keyboard, Space opens the details instead.
    await page.keyboard.press(type === "door-wow-card" ? " " : "Enter");
    await expect(page.locator(".ov[role=dialog]").first()).toBeVisible();
  });
}

/*
 * Layouts and setups the default harness card does not reach, taken from the demo at
 * wowsomelabs.com/wow-cards, where they showed nested controls and names that did not match the
 * visible text: big and wide layouts, Alarmo areas, the radar's "Turn all off", running timers.
 */
const now = () => new Date().toISOString();
const SETUPS = [
  ["light-wow-card", "tile layout", { entity: "light.l", layout: "tile" }, {}, 250],
  ["light-wow-card", "wide layout", { entity: "light.l", layout: "wide" }, {}, 120],
  ["temperature-wow-card", "big layout", { entity: "sensor.t", humidity_entity: "sensor.h" }, {}, 260],
  ["alarm-wow-card", "Alarmo areas", { entity: "alarm_control_panel.a", areas: ["alarm_control_panel.ground", "alarm_control_panel.garage"] }, {
    "alarm_control_panel.ground": { state: "disarmed", attributes: { friendly_name: "Ground floor" } },
    "alarm_control_panel.garage": { state: "disarmed", attributes: { friendly_name: "Garage" } },
  }],
  ["radar-wow-card", "lights on, with Turn all off", { preset: "lights" }, {
    "light.k1": { state: "on", attributes: { friendly_name: "Kitchen" } },
    "light.k2": { state: "on", attributes: { friendly_name: "Hall" } },
    "light.k3": { state: "on", attributes: { friendly_name: "Desk" } },
  }],
  ["control-wow-card", "running timer", { entities: ["switch.s", { entity: "timer.run", duration: "0:20:00" }] }, {
    "timer.run": { state: "active", attributes: { friendly_name: "Oven", duration: "0:20:00", remaining: "0:12:00", finishes_at: new Date(Date.now() + 12 * 60e3).toISOString() } },
  }],
  ["control-wow-button", "running timer", { entity: "timer.run" }, {
    "timer.run": { state: "active", attributes: { friendly_name: "Washing machine", duration: "1:00:00", remaining: "0:40:00", finishes_at: new Date(Date.now() + 40 * 60e3).toISOString() } },
  }],
];
async function mount(page, type, config, extra, height) {
  await openCard(page, { card: type, lang: "en" });
  await page.evaluate(([type, config, extra, height, at]) => {
    const c = window.__card, h = window.__hass;
    for (const [id, s] of Object.entries(extra)) h.states[id] = { entity_id: id, last_changed: at, last_updated: at, ...s };
    const slot = document.getElementById("slot");
    if (height) { slot.style.height = `${height}px`; c.style.height = "100%"; }
    c.setConfig({ type: `custom:${type}`, ...config });
    c.hass = { ...h, states: { ...h.states } };
  }, [type, config, extra, height, now()]);
  await page.waitForTimeout(900);
}
for (const [type, what, config, extra, height] of SETUPS) {
  test(`${type} · accessibility · ${what}`, async ({ page }) => {
    await mount(page, type, config, extra, height);
    check(await scan(page), what);
  });
}

test("control-wow-card · Delete cancels a running timer from the keyboard", async ({ page }) => {
  const [type, , config, extra] = SETUPS.find(([t, w]) => t === "control-wow-card" && w === "running timer");
  await mount(page, type, config, extra);
  await page.evaluate(() => { window.__calls = []; window.__card._hass.callService = async (d, s, data) => { window.__calls.push(`${d}.${s} ${data.entity_id}`); }; });
  const row = page.locator("control-wow-card .row.k-timer").first();
  await expect(row).toHaveAccessibleDescription(/Delete/);
  await row.focus();
  await page.keyboard.press("Delete");
  expect(await page.evaluate(() => window.__calls)).toContain("timer.cancel timer.run");
});
