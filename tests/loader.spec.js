import { test, expect } from "@playwright/test";
import { CARDS } from "../src/cards.config.mjs";

/* The loader: the only file every dashboard downloads. */

const chunkRequests = (page) => {
  const seen = [];
  page.on("request", (r) => {
    const m = r.url().match(/\/dist\/wow-([a-z]+)\.[0-9a-f]+\.js/);
    if (m) seen.push(m[1]);
  });
  return seen;
};

test("downloads no bundle when the dashboard has no WOW cards", async ({ page }) => {
  const seen = chunkRequests(page);
  await page.goto("/tests/harness/index.html");
  await page.waitForFunction(() => window.__ready === true);
  await page.waitForTimeout(500);
  expect(seen).toEqual([]);
});

test("card picker lists every card up front, without duplicates", async ({ page }) => {
  await page.goto("/tests/harness/index.html");
  await page.waitForFunction(() => window.__ready === true);
  const types = await page.evaluate(() => window.customCards.map((c) => c.type));
  const expected = CARDS.flatMap((f) => f.cards.map((c) => c.type));
  expect(types.sort()).toEqual([...expected].sort());
  // Each bundle registers its cards again when loaded; nothing may be duplicated.
  await page.evaluate(() => window.__wowLoader.loadAll());
  const after = await page.evaluate(() => window.customCards.map((c) => c.type));
  expect(after.length).toBe(new Set(after).size);
  expect(after.length).toBe(expected.length);
});

/* A chunk and everything it needs, dependencies of dependencies included. */
const withDeps = (id, out = new Set()) => {
  if (out.has(id)) return out;
  out.add(id);
  for (const d of CARDS.find((c) => c.id === id).deps) withDeps(d, out);
  return out;
};

// Chunks without cards (the shared core) are covered through the cards that depend on them.
for (const f of CARDS.filter((c) => c.cards.length)) {
  test(`${f.cards[0].type}: downloads only its bundle and its dependencies`, async ({ page }) => {
    const seen = chunkRequests(page);
    await page.goto(`/tests/harness/index.html?c=${f.cards[0].type}`);
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 20_000 });
    expect([...seen].sort()).toEqual([...withDeps(f.id)].sort());
    // Dependencies load first, so whatever they provide (light theme, editor…) is ready when the card starts.
    if (f.deps.length) expect(seen.indexOf(f.deps[0])).toBeLessThan(seen.indexOf(f.id));
  });
}

test("wow-cards-all.js loads every card", async ({ page }) => {
  await page.goto("/tests/harness/index.html");
  await page.waitForFunction(() => window.__ready === true);
  await page.evaluate(() => import("/dist/wow-cards-all.js"));
  const missing = await page.evaluate((types) => types.filter((t) => !customElements.get(t)), CARDS.flatMap((f) => f.cards.map((c) => c.type)));
  expect(missing).toEqual([]);
});

test("a bundle that fails to load shows an explanation instead of a blank card", async ({ page }) => {
  await page.route(/\/dist\/wow-door\.[0-9a-f]+\.js/, (r) => r.abort());
  await page.goto("/tests/harness/index.html");
  await page.waitForFunction(() => window.__ready === true);
  const text = await page.evaluate(async () => {
    customElements.whenDefined("door-wow-card");
    await customElements.whenDefined("door-wow-card");
    const el = document.createElement("door-wow-card");
    el.setConfig({});
    document.body.append(el);
    return el.shadowRoot?.textContent || "";
  });
  // No Home Assistant here, so the browser language (en-US in the test browser) is used.
  expect(text).toContain("This card could not be loaded");
});

test("loading the loader twice is harmless", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/tests/harness/index.html");
  await page.waitForFunction(() => window.__ready === true);
  await page.evaluate(() => import("/dist/wow-cards.js?again=1"));
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => window.customCards.length)).toBe(CARDS.flatMap((f) => f.cards).length);
});
