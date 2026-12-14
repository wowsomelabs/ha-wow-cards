import { test, expect } from "@playwright/test";
import { CARDS } from "../src/cards.config.mjs";

/* El cargador: lo único que descargan todos los paneles. */

const chunkRequests = (page) => {
  const seen = [];
  page.on("request", (r) => {
    const m = r.url().match(/\/dist\/wow-([a-z]+)\.[0-9a-f]+\.js/);
    if (m) seen.push(m[1]);
  });
  return seen;
};

test("sin tarjetas en el panel no descarga ninguna", async ({ page }) => {
  const seen = chunkRequests(page);
  await page.goto("/tests/harness/index.html");
  await page.waitForFunction(() => window.__ready === true);
  await page.waitForTimeout(500);
  expect(seen).toEqual([]);
});

test("el selector muestra todas las tarjetas desde el principio y sin duplicados", async ({ page }) => {
  await page.goto("/tests/harness/index.html");
  await page.waitForFunction(() => window.__ready === true);
  const types = await page.evaluate(() => window.customCards.map((c) => c.type));
  const expected = CARDS.flatMap((f) => f.cards.map((c) => c.type));
  expect(types.sort()).toEqual([...expected].sort());
  // Al cargarse todo, cada archivo vuelve a apuntarse: no debe duplicarse nada.
  await page.evaluate(() => window.__wowLoader.loadAll());
  const after = await page.evaluate(() => window.customCards.map((c) => c.type));
  expect(after.length).toBe(new Set(after).size);
  expect(after.length).toBe(expected.length);
});

for (const f of CARDS) {
  test(`${f.cards[0].type}: descarga solo su archivo y lo que necesita`, async ({ page }) => {
    const seen = chunkRequests(page);
    await page.goto(`/tests/harness/index.html?c=${f.cards[0].type}`);
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 20_000 });
    expect([...seen].sort()).toEqual([f.id, ...f.deps].sort());
    // Las dependencias, antes: así sus añadidos (tema claro, editor...) ya están cuando la tarjeta arranca.
    if (f.deps.length) expect(seen.indexOf(f.deps[0])).toBeLessThan(seen.indexOf(f.id));
  });
}

test("wow-cards-all.js carga todas las tarjetas", async ({ page }) => {
  await page.goto("/tests/harness/index.html");
  await page.waitForFunction(() => window.__ready === true);
  await page.evaluate(() => import("/dist/wow-cards-all.js"));
  const missing = await page.evaluate((types) => types.filter((t) => !customElements.get(t)), CARDS.flatMap((f) => f.cards.map((c) => c.type)));
  expect(missing).toEqual([]);
});

test("si un archivo no llega, la tarjeta lo explica en vez de quedarse en blanco", async ({ page }) => {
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
  expect(text).toContain("no ha podido cargarse");
});

test("cargar el cargador dos veces no rompe nada", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/tests/harness/index.html");
  await page.waitForFunction(() => window.__ready === true);
  await page.evaluate(() => import("/dist/wow-cards.js?again=1"));
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => window.customCards.length)).toBe(CARDS.flatMap((f) => f.cards).length);
});
