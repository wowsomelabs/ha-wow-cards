// The README must say how many cards there are, and document each one.
// Cards are what the loader registers, without the settings card; the website counts them the same way.
import { readFileSync } from "node:fs";
import { CARDS as config } from "../src/cards.config.mjs";

const types = config.flatMap((c) => c.cards || []).map((c) => c.type).filter((t) => t !== "wow-settings-card");
const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
const n = types.length, errors = [];

for (const [re, where] of [[/(\d+) animated dashboard cards/, "the header"], [/registers all (\d+) cards/, "Installation"], [/Every night all (\d+) cards/, "Quality you can check"]]) {
  const m = re.exec(readme);
  if (!m) errors.push(`${where}: the sentence with the number of cards is missing`);
  else if (Number(m[1]) !== n) errors.push(`${where} says ${m[1]} cards; there are ${n}`);
}
for (const t of types) if (!readme.includes(`### ${t}`)) errors.push(`no section «### ${t}»`);

if (errors.length) {
  console.error(`✗ README:\n  ${errors.join("\n  ")}`);
  process.exit(1);
}
console.log(`✓ README: ${n} cards, each with its section`);
