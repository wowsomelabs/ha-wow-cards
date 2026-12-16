import { test, expect } from "@playwright/test";
import fc from "fast-check";
import { ALL_CARDS, openCard, tapCard, known } from "./helpers.js";

/*
 * Property-based injection test. security.spec.js tries three fixed payloads; here fast-check
 * builds entity names from random text around HTML, attribute and URL breakers, and every name
 * must render without running code. A failure prints the seed and the shrunk name, and
 * FUZZ_SEED=<seed> replays it. FUZZ_RUNS raises the number of names per card (default 20).
 */
const RUNS = Number(process.env.FUZZ_RUNS) || 20;
const SEED = process.env.FUZZ_SEED ? Number(process.env.FUZZ_SEED) : undefined;

/* Each payload calls hit(card) if the browser ever parses it as markup or code. */
const PAYLOADS = [
  (c) => `<img src=x onerror="hit('${c}')">`,
  (c) => `<svg onload="hit('${c}')">`,
  (c) => `" autofocus tabindex="0" onfocus="hit('${c}')" x="`,
  (c) => `' autofocus tabindex='0' onfocus='hit("${c}")' x='`,
  (c) => `</style><img src=x onerror="hit('${c}')">`,
  (c) => `</textarea><img src=x onerror="hit('${c}')">`,
  (c) => `--><img src=x onerror="hit('${c}')"><!--`,
  (c) => `\`><img src=x onerror="hit('${c}')">`,
  (c) => `<details open ontoggle="hit('${c}')">`,
  (c) => `javascript:hit('${c}')`,
];

/* Text that often breaks naive escaping or layout: quotes, entities, template syntax, RTL, emoji. */
const NOISE = fc.oneof(
  fc.string({ maxLength: 12 }),
  fc.constantFrom("&", "&amp;", "&lt;", "<", ">", '"', "'", "`", "${", "}", "\\", "/", "=", "\u202e", "\u2028", "\u00a0", "🏠", "Salón", "", " "), // lang-allow
);

const nameArb = fc
  .tuple(fc.array(NOISE, { maxLength: 3 }), fc.nat({ max: PAYLOADS.length - 1 }), fc.array(NOISE, { maxLength: 3 }))
  .map(([pre, i, post]) => ({ pre: pre.join(""), i, post: post.join("") }));

/* Applies the name to every entity, as a renamed device in Home Assistant would. */
const RENAME = (name) => {
  const base = window.__hass;
  const states = Object.fromEntries(
    Object.entries(base.states).map(([id, s]) => [id, { ...s, attributes: { ...s.attributes, friendly_name: name } }]),
  );
  window.__card.hass = { ...base, states };
};

for (const { type } of ALL_CARDS) {
  test(`${type} · fuzzed entity names`, async ({ page }) => {
    known(test, `security:fuzz:${type}`);
    test.setTimeout(60_000 + RUNS * 1_500);
    await openCard(page, { card: type });
    await tapCard(page);
    await fc.assert(
      fc.asyncProperty(nameArb, async ({ pre, i, post }) => {
        const name = `${pre}${PAYLOADS[i](type)}${post}`;
        await page.evaluate(RENAME, name);
        await page.waitForTimeout(120);
        for (let k = 0; k < 3; k++) await page.keyboard.press("Tab");
        const hits = await page.evaluate(() => window.__x.splice(0));
        expect(hits, `the name ${JSON.stringify(name)} executed code`).toEqual([]);
      }),
      { numRuns: RUNS, seed: SEED },
    );
    const errors = await page.evaluate(() => window.__errors);
    expect(errors, "a fuzzed name made the card throw").toEqual([]);
  });
}
