import { test, expect } from "@playwright/test";
import { ALL_CARDS, openCard, tapCard, known } from "./helpers.js";

/*
 * Injection: every entity is named with an attack payload. If any part of the card, including
 * the fullscreen view opened by tapping it, renders the name unescaped, the payload runs and
 * records the card in window.__x.
 */
for (const { type } of ALL_CARDS) {
  for (const mode of ["tag", "attr", "attr1"]) {
    test(`${type} · injection ${mode}`, async ({ page }) => {
      known(test, `security:${mode}:${type}`);
      await openCard(page, { card: type, mode });
      await tapCard(page);
      // Move focus through the page so that onfocus/autofocus payloads fire.
      for (let i = 0; i < 6; i++) await page.keyboard.press("Tab");
      await page.waitForTimeout(300);
      const hits = await page.evaluate(() => window.__x);
      expect(hits, "an entity name executed code").toEqual([]);
    });
  }
}
