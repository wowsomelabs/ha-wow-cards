/*
 * Security ratchet for dynamic HTML sinks.
 *
 * Every innerHTML / insertAdjacentHTML assignment built from data is a place where a missing
 * escape would let an entity name execute code. They cannot all be removed at once, so this
 * script prevents new ones and locks in every reduction:
 *
 *   - More sinks in a file than recorded in security-baseline.json → fail.
 *   - Fewer → fail as well, until the baseline is lowered (`--update` does it), so gains stick.
 *   - New files start at 0.
 *
 * Usage: node scripts/security-ratchet.mjs [--update]
 */
import { ESLint } from "eslint";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = join(ROOT, "security-baseline.json");
const update = process.argv.includes("--update");

const eslint = new ESLint({ cwd: ROOT });
const results = await eslint.lintFiles(["src/cards/*.js", "src/loader/*.js"]);
const now = {};
for (const r of results) {
  now[basename(r.filePath)] = r.messages.filter((m) => m.ruleId?.startsWith("no-unsanitized/")).length;
}
const base = existsSync(BASE) ? JSON.parse(readFileSync(BASE, "utf8")) : {};
const rows = [];
let fail = false;
for (const [f, n] of Object.entries(now).sort()) {
  const b = base[f] ?? 0;
  let status = "=";
  if (n > b) { status = `▲ +${n - b} new`; fail = true; }
  else if (n < b) { status = `▼ -${b - n} fewer`; if (!update) fail = true; }
  rows.push(`${String(n).padStart(4)} / ${String(b).padEnd(4)} ${status.padEnd(14)} ${f}`);
}
console.log(" now / max   status         file\n" + rows.join("\n"));
const total = Object.values(now).reduce((a, b) => a + b, 0);
console.log(`Total: ${total} dynamic HTML sinks.`);

if (update) {
  writeFileSync(BASE, JSON.stringify(Object.fromEntries(Object.entries(now).sort()), null, 2) + "\n");
  console.log("security-baseline.json updated.");
} else if (fail) {
  console.error(
    "\nThe number of dynamic HTML sinks changed.\n" +
    "  ▲ Increased: use textContent, or escape with the shared helper and annotate the line with\n" +
    "    // eslint-disable-next-line no-unsanitized/property -- escaped with wowEsc\n" +
    "  ▼ Decreased: run `node scripts/security-ratchet.mjs --update` and commit the new baseline.",
  );
  process.exit(1);
}
