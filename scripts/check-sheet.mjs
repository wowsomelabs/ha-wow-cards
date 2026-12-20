/*
 * Every card opens something bigger on a tap: its history, stats and comparisons in a fullscreen
 * view. Cards made with the shared layout (deps "layout") use the shared view (deps "sheet"): they
 * bind it, describe it in _sheet() and offer tap_action in the editor. The older cards have their own.
 * Run by `npm run lint`, so a card without it cannot reach a pull request.
 */
import { readFileSync } from "node:fs";
import { CARDS } from "../src/cards.config.mjs";

// Cards whose tap does something else on purpose, with the reason.
const OWN_TAP = { alarm: "its tap opens the keypad" };
const NOT_CARDS = new Set(["settings", "migrator"]);

const bad = [];
for (const c of CARDS) {
  if (!c.cards.length || NOT_CARDS.has(c.id) || OWN_TAP[c.id]) continue;
  const src = readFileSync(new URL(`../src/cards/${c.file}`, import.meta.url), "utf8");
  if (!/tap_action/.test(src)) bad.push(`${c.file}: no tap_action, so a tap opens nothing`);
  if (!c.deps.includes("layout")) continue;
  if (!c.deps.includes("sheet")) bad.push(`${c.file}: add "sheet" to its deps in src/cards.config.mjs`);
  if (!/SHV\.bind\(this,/.test(src)) bad.push(`${c.file}: call SHV.bind(this, card) when the card is built`);
  if (!/\n\s+_sheet\(\)\s*\{/.test(src)) bad.push(`${c.file}: describe its fullscreen view in _sheet()`);
  if (!/_sheetView\?\.refresh\(\)/.test(src)) bad.push(`${c.file}: call this._sheetView?.refresh() after each render, so an open view stays live`);
  if (!/SHV\.tapSel\(/.test(src)) bad.push(`${c.file}: offer { name: "tap_action", selector: SHV.tapSel(lg) } in the editor`);
}
if (bad.length) {
  console.error(`Fullscreen view missing (see src/cards/wow-sheet.js):\n  ${bad.join("\n  ")}`);
  process.exit(1);
}
console.log(`✓ Fullscreen view: every card opens one on a tap`);
