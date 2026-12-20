import { readFileSync } from "node:fs";
import { CARDS } from "../src/cards.config.mjs";

/* Every public card in the collection, with the bundle that defines it. */
export const ALL_CARDS = CARDS.flatMap((f) => f.cards.map((c) => ({ type: c.type, file: f.file, id: f.id })));

/*
 * Known issues (tests/known-issues.json): tests that currently fail for a tracked reason.
 * They are marked as expected failures:
 *   - they do not block the pipeline while they keep failing;
 *   - once fixed, the test passes, Playwright reports the unexpected pass and the entry must
 *     be removed, so a fixed issue cannot silently regress.
 */
const KNOWN = JSON.parse(readFileSync(new URL("./known-issues.json", import.meta.url), "utf8"));
export function known(test, key) {
  const why = KNOWN[key];
  if (why) test.fail(true, `Known issue: ${why}`);
}

export async function openCard(page, { card, mode = "plain", theme = "dark", lang = "es", tf = "24" }) {
  await page.goto(`/tests/harness/index.html?c=${card}&m=${mode}&theme=${theme}&lang=${lang}&tf=${tf}`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 20_000 });
  await page.waitForTimeout(600);
}

/* Taps the centre of the card, which opens the fullscreen view on most cards. */
export async function tapCard(page) {
  const box = await page.locator("#slot > *").boundingBox();
  if (box && box.width > 0 && box.height > 0) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(900);
}

/*
 * The fullscreen view every card opens on a tap: it opens over the page, tells the story of the
 * range in a sentence, draws its charts, passes axe and closes with Escape. Returns its text.
 * With LOOK=<folder> it also saves screenshots of the whole view, to look at it.
 */
export async function checkSheet(page, card, { tap = null, name = card, theme = "dark", charts = 1 } = {}) {
  const AxeBuilder = (await import("@axe-core/playwright")).default;
  // Checked at rest: axe in the middle of the fade-in would read blended colours.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await (tap ? page.locator(card).locator(tap) : page.locator(card)).click();
  const sheet = page.locator("wow-sheet");
  await sheet.locator(".ins").first().waitFor();
  await sheet.locator(".chart svg").nth(charts - 1).waitFor();
  const text = await sheet.locator(".panel").innerText();
  if (process.env.LOOK) {
    const tall = await sheet.evaluate((el) => el.shadowRoot.querySelector(".scroll").scrollHeight);
    for (let y = 0, i = 1; y < tall && i <= 4; y += 800, i++) {
      await sheet.evaluate((el, y) => el.shadowRoot.querySelector(".scroll").scrollTo(0, y), y);
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${process.env.LOOK}/${name}-${theme}-${i}.png` });
    }
  }
  const r = await new AxeBuilder({ page }).include("wow-sheet").analyze();
  if (r.violations.length) throw new Error(`axe in the ${name} view: ${r.violations.map((x) => `${x.id} (${x.nodes.map((n) => `${n.target}: ${n.failureSummary}`).join(", ")})`).join("; ")}`);
  await page.keyboard.press("Escape");
  await sheet.waitFor({ state: "detached" });
  return text;
}
