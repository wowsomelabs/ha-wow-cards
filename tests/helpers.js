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
