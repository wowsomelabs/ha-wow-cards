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
  ["light-wow-card", "ha-card", /Living room/, /Enter/],
  ["cover-wow-card", ".name", /Living room/, /Enter/],
  ["control-wow-card", ".k-script", /Living room/, /Enter/],
  ["energy-flow-wow-card", ".money", /Bought today/, /statistics/],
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
