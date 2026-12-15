import { test, expect } from "@playwright/test";
import { ALL_CARDS, openCard, known } from "./helpers.js";

/* Every card renders in dark and light themes without errors. */

for (const { type } of ALL_CARDS) {
  for (const theme of ["dark", "light"]) {
    test(`${type} · ${theme} theme`, async ({ page }) => {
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
      expect(info.errors, "uncaught exceptions").toEqual([]);
      expect(consoleErrors, "console errors").toEqual([]);
      expect(info.content, "card has content").toBeGreaterThan(50);
      expect(info.h, "card has a visible height").toBeGreaterThan(20);

      // Screenshot attached to the report for visual review of every release (light and dark).
      await test.info().attach(`${type}-${theme}.png`, { body: await page.locator("#slot").screenshot(), contentType: "image/png" });
    });
  }
}
