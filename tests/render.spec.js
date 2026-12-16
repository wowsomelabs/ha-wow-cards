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

/*
 * Home Assistant builds cards in a hidden column and then moves them into place. A card must keep
 * adapting to its size after being moved, not keep the layout it measured while hidden.
 */
test("battery-health-wow-card · adapts after being moved between columns", async ({ page }) => {
  await openCard(page, { card: "battery-health-wow-card", lang: "en" });
  const size = await page.evaluate(async () => {
    const el = window.__card, slot = document.getElementById("slot");
    const hidden = document.createElement("div");
    hidden.style.display = "none";
    document.body.appendChild(hidden);
    slot.style.width = "420px";
    // First placement: a tall cell, so the card picks its large layout.
    el.style.height = "320px";
    await new Promise((r) => setTimeout(r, 300));
    hidden.appendChild(el);
    await new Promise((r) => setTimeout(r, 300));
    // Final placement: a short cell.
    el.style.height = "";
    slot.appendChild(el);
    await new Promise((r) => setTimeout(r, 500));
    const card = el.shadowRoot.querySelector("ha-card");
    return { h: card.clientHeight, cls: card.className };
  });
  expect(size.h).toBeLessThanOrEqual(150);
  expect(size.cls, "a short card uses the compact layout").toContain("sz-s");
});
