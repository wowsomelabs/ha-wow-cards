// CSS.registerProperty is for the whole page, shadow roots included: once a card registers `--x` as a number,
// any other card that keeps a colour in its own `--x` loses it as soon as both are on one dashboard.
// So a registered name belongs to one file, and no other card may use it.
import { readdirSync, readFileSync } from "node:fs";

const dir = new URL("../src/cards/", import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith(".js")).map((f) => ({ f, src: readFileSync(new URL(f, dir), "utf8") }));
const owner = new Map(), errors = [];
for (const { f, src } of files) {
  for (const m of src.matchAll(/registerProperty/g)) {
    // The names are on the statement's line or, in a list, on the line before it.
    const from = src.lastIndexOf("\n", src.lastIndexOf("\n", m.index) - 1) + 1;
    const names = [...src.slice(from, src.indexOf("\n", m.index)).matchAll(/"(--[\w-]+)"/g)].map((x) => x[1]);
    if (!names.length) errors.push(`${f}: a registerProperty whose names this check cannot read`);
    for (const n of names) owner.set(n, f);
  }
}
for (const [n, f] of owner) for (const o of files) if (o.f !== f && new RegExp(`${n}(?![\\w-])`).test(o.src)) errors.push(`${o.f} uses ${n}, registered by ${f}: rename one of them`);

if (errors.length) {
  console.error(`✗ Registered CSS properties:\n  ${errors.join("\n  ")}`);
  process.exit(1);
}
console.log(`✓ ${owner.size} registered CSS properties, each used by its own card only`);
