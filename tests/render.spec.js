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

/*
 * Cards talk to each other only through public methods: radar-wow-card opens the Door and Light
 * fullscreen views with openFullscreen(), never through their internals.
 */
test("radar-wow-card · opens the door fullscreen view through openFullscreen()", async ({ page }) => {
  await openCard(page, { card: "radar-wow-card", lang: "en" });
  const row = page.locator("radar-wow-card").locator(".row").first();
  await row.click();
  await expect(page.locator("door-wow-dialog")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.locator("door-wow-dialog")).toHaveCount(0);
  // The hidden door card that opened the view is removed after it closes.
  await expect.poll(() => page.evaluate(() => window.__card.shadowRoot.querySelectorAll("door-wow-card").length)).toBe(0);
});

for (const [card, dialog] of [["door-wow-card", "door-wow-dialog"], ["light-wow-card", "light-wow-dialog"]]) {
  test(`${card} · openFullscreen() opens from the given element and reports the close`, async ({ page }) => {
    await openCard(page, { card, lang: "en" });
    const opened = await page.evaluate(() => {
      const from = document.createElement("div");
      from.style.cssText = "position:fixed;left:20px;top:20px;width:200px;height:60px";
      document.body.appendChild(from);
      window.__closed = 0;
      return window.__card.openFullscreen({ from, onClose: () => window.__closed++ });
    });
    expect(opened).toBe(true);
    await expect(page.locator(dialog)).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(page.locator(dialog)).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => window.__closed)).toBe(1);
  });
}
