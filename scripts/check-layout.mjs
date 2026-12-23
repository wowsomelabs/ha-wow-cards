/*
 * Every card with several formats lets people choose one per device (phone, tablet, desktop):
 * src/cards/wow-device.js does it for all of them. Run by `npm run lint`.
 */
import { readFileSync } from "node:fs";
import { CARDS } from "../src/cards.config.mjs";

// Cards from before the shared module, with their own fields for the same thing.
const OWN = { climate: "layout_phone", weather: "layout_phone", light: "layout_mobile" };
const bad = [];
let n = 0;
for (const c of CARDS) {
  if (!c.cards.length) continue;
  const src = readFileSync(new URL(`../src/cards/${c.file}`, import.meta.url), "utf8");
  if (!/name: "layout"|l_layout\b/.test(src)) continue;
  n++;
  if (OWN[c.id]) { if (!src.includes(OWN[c.id])) bad.push(`${c.file}: its editor no longer offers ${OWN[c.id]}`); continue; }
  if (!c.deps.includes("device") && !c.deps.includes("layout")) bad.push(`${c.file}: add "device" to its deps in src/cards.config.mjs`);
  if (!/__wowDevice\.card\(/.test(src)) bad.push(`${c.file}: call __wowDevice.card(Card) before customElements.define`);
  if (!/__wowDevice\.form\(/.test(src)) bad.push(`${c.file}: set the editor's schema with __wowDevice.form(form, schema, lang)`);
}
if (bad.length) {
  console.error(`Formats without a choice per device (see src/cards/wow-device.js):\n  ${bad.join("\n  ")}`);
  process.exit(1);
}
console.log(`✓ Formats: the ${n} files with several let you choose one per device`);
