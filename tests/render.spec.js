import { test, expect } from "@playwright/test";
import { ALL_CARDS, openCard, known } from "./helpers.js";

/* Cada tarjeta se pinta, en tema oscuro y claro, sin errores. */

for (const { type } of ALL_CARDS) {
  for (const theme of ["dark", "light"]) {
    test(`${type} · tema ${theme === "dark" ? "oscuro" : "claro"}`, async ({ page }) => {
      known(test, `render:${theme}:${type}`);
      const consoleErrors = [];
      page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
      page.on("pageerror", (e) => consoleErrors.push(e.message));
      await openCard(page, { card: type, theme });

      const info = await page.evaluate(() => {
        const el = window.__card;
        const r = el.getBoundingClientRect();
        return { w: r.width, h: r.height, content: (el.shadowRoot?.innerHTML || el.innerHTML || "").length, errors: window.__errors };
      });
      expect(info.errors, "excepciones sin capturar").toEqual([]);
      expect(consoleErrors, "errores en la consola").toEqual([]);
      expect(info.content, "la tarjeta tiene contenido").toBeGreaterThan(50);
      expect(info.h, "la tarjeta ocupa sitio").toBeGreaterThan(20);

      // Captura adjunta al informe: para revisar a ojo cada versión (claro y oscuro).
      await test.info().attach(`${type}-${theme}.png`, { body: await page.locator("#slot").screenshot(), contentType: "image/png" });
    });
  }
}
