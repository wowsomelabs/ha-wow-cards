/*
 * Size budget, measured gzipped (what actually goes over the network).
 *
 * - The loader (wow-cards.js) is downloaded by every dashboard: it has a small fixed limit.
 * - Each card bundle has its own limit in size-budget.json. Raising one for a new feature is
 *   fine, but it must happen deliberately in the same change so that review sees it.
 *
 * Usage: node scripts/check-size.mjs [--update]   (--update sets each limit to current size + 8 %)
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "dist");
const BUDGET = join(ROOT, "size-budget.json");
const LOADER_MAX_KB = 6;

if (!existsSync(join(DIST, "manifest.json"))) {
  console.error("dist/ not found: run `npm run build` first.");
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(join(DIST, "manifest.json"), "utf8"));
const gz = (f) => gzipSync(readFileSync(join(DIST, f)), { level: 9 }).length / 1024;
const budget = existsSync(BUDGET) ? JSON.parse(readFileSync(BUDGET, "utf8")) : {};
const update = process.argv.includes("--update");

let fail = false;
const loader = gz("wow-cards.js");
const lines = [`${loader.toFixed(1).padStart(7)} KB  max ${String(LOADER_MAX_KB).padStart(5)} KB  ${loader > LOADER_MAX_KB ? "✗" : "✓"}  wow-cards.js (loaded by every dashboard)`];
if (loader > LOADER_MAX_KB) fail = true;
let total = 0;
const next = {};
for (const [id, c] of Object.entries(manifest.chunks)) {
  const kb = gz(c.file);
  total += kb;
  next[id] = Math.ceil(kb * 1.08);
  const max = budget[id];
  const ok = max === undefined ? !update && false : kb <= max;
  if (!update && !ok) fail = true;
  lines.push(`${kb.toFixed(1).padStart(7)} KB  max ${String(max ?? "—").padStart(5)} KB  ${ok || update ? "✓" : "✗"}  ${c.file}`);
}
console.log(lines.join("\n"));
console.log(`Total: ${total.toFixed(0)} KB gzipped. A typical dashboard downloads the loader and 2–4 bundles.`);

if (update) {
  writeFileSync(BUDGET, JSON.stringify(next, null, 2) + "\n");
  console.log("size-budget.json updated.");
} else if (fail) {
  console.error("\nA file exceeds its size budget. If the increase is justified, run\n`node scripts/check-size.mjs --update` and explain why in the pull request.");
  process.exit(1);
}
