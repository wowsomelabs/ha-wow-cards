import { test, expect } from "@playwright/test";
import { readFileSync, readdirSync } from "node:fs";
import { openCard } from "./helpers.js";

/*
 * Swipe down to close, as on an iPhone: every fullscreen view follows a finger pulling down from
 * its top, closes past a quarter of the screen or with a flick, and springs back otherwise.
 * Touches are dispatched in the page, as a finger on a phone would send them.
 */
test.use({ hasTouch: true, viewport: { width: 430, height: 900 } });

const pull = (page, sel, from, to, { step = 10, wait = 16, end = true, start = true } = {}) =>
  page.evaluate(async ([sel, from, to, step, wait, end, start]) => {
    const host = document.querySelector(sel), el = host.shadowRoot.querySelector(".ov") || host.shadowRoot.querySelector(".pan");
    const send = (type, y) => {
      const t = new Touch({ identifier: 1, target: el, clientX: 200, clientY: y });
      el.dispatchEvent(new TouchEvent(type, { bubbles: true, composed: true, cancelable: true, touches: type === "touchend" ? [] : [t], changedTouches: [t] }));
    };
    if (start) send("touchstart", from);
    for (let y = from + step; start && (step > 0 ? y <= to : y >= to); y += step) { send("touchmove", y); await new Promise((r) => setTimeout(r, wait)); }
    if (end) send("touchend", to);
    return el.style.transform;
  }, [sel, from, to, step, wait, end, start]);

const open = async (page, card) => {
  await openCard(page, { card, lang: "en" });
  await page.evaluate(() => window.__card.openFullscreen());
};

for (const [card, dialog] of [["door-wow-card", "door-wow-dialog"], ["light-wow-card", "light-wow-dialog"]]) {
  test(`swipe · ${card}: a long pull closes the view`, async ({ page }) => {
    await open(page, card);
    await expect(page.locator(dialog)).toHaveCount(1);
    const mid = await pull(page, dialog, 120, 420, { end: false });
    expect(mid).toMatch(/translateY\(\d+px\) scale\(0\.9\d*\)/); // it follows the finger and shrinks
    await pull(page, dialog, 420, 420, { start: false }); // and lets go
    await expect(page.locator(dialog)).toHaveCount(0);
  });

  test(`swipe · ${card}: a short pull springs back`, async ({ page }) => {
    await open(page, card);
    await pull(page, dialog, 120, 170, { wait: 80 });
    await page.waitForTimeout(500);
    await expect(page.locator(dialog)).toHaveCount(1);
    expect(await page.locator(dialog).evaluate((d) => d.shadowRoot.querySelector(".ov").style.transform)).toBe("");
  });
}

test("swipe · a quick flick closes it too", async ({ page }) => {
  await open(page, "door-wow-card");
  await pull(page, "door-wow-dialog", 120, 200, { step: 20, wait: 8 });
  await expect(page.locator("door-wow-dialog")).toHaveCount(0);
});

test("swipe · scrolled down, pulling scrolls back and does not close", async ({ page }) => {
  await page.setViewportSize({ width: 430, height: 560 });
  await open(page, "light-wow-card");
  const d = page.locator("light-wow-dialog");
  await page.waitForTimeout(600);
  expect(await d.evaluate((el) => { const s = el.shadowRoot.querySelector(".scroll"); s.scrollTop = 200; return s.scrollTop; })).toBeGreaterThan(0);
  await pull(page, "light-wow-dialog", 120, 520);
  await page.waitForTimeout(400);
  await expect(d).toHaveCount(1);
});

test("swipe · pulling up or sideways does nothing", async ({ page }) => {
  await open(page, "door-wow-card");
  await pull(page, "door-wow-dialog", 500, 200, { step: -10 });
  await page.evaluate(() => {
    const el = document.querySelector("door-wow-dialog").shadowRoot.querySelector(".ov");
    const send = (type, x, y) => { const t = new Touch({ identifier: 1, target: el, clientX: x, clientY: y }); el.dispatchEvent(new TouchEvent(type, { bubbles: true, composed: true, cancelable: true, touches: type === "touchend" ? [] : [t], changedTouches: [t] })); };
    send("touchstart", 50, 200);
    for (let x = 60; x < 350; x += 20) send("touchmove", x, 210);
    send("touchend", 350, 210);
  });
  await page.waitForTimeout(400);
  await expect(page.locator("door-wow-dialog")).toHaveCount(1);
});

// A control that is dragged keeps the finger: lowering a blind to 0 must not take the view along
for (const [card, dialog, part] of [["cover-wow-card", "cover-wow-dialog", ".hart"], ["climate-wow-card", "climate-wow-dialog", "svg.dial"]]) {
  test(`swipe · ${card}: dragging its drawing down does not move the view, pulling outside it closes`, async ({ page }) => {
    await openCard(page, { card, lang: "en" });
    await page.locator("#slot > *").evaluate((c) => c._onTap());
    const d = page.locator(dialog);
    await page.waitForTimeout(600);
    const drag = (sel) => d.evaluate(async (host, sel) => {
      const ov = host.shadowRoot.querySelector(".ov"), el = host.shadowRoot.querySelector(sel), b = el.getBoundingClientRect(), x = b.x + b.width / 2;
      const send = (type, y) => { const t = new Touch({ identifier: 1, target: el, clientX: x, clientY: y }); el.dispatchEvent(new TouchEvent(type, { bubbles: true, composed: true, cancelable: true, touches: type === "touchend" ? [] : [t], changedTouches: [t] })); };
      send("touchstart", b.y + 10);
      for (let i = 1; i <= 30; i++) { send("touchmove", b.y + 10 + i * 12); await new Promise((r) => setTimeout(r, 16)); }
      const mid = ov.style.transform;
      send("touchend", b.y + 370);
      return mid;
    }, sel);
    expect(await drag(part)).toBe("");
    await page.waitForTimeout(500);
    await expect(d).toHaveCount(1);
    expect(await drag(".top")).toContain("translateY");
    await expect(d).toHaveCount(0);
  });
}

test("swipe · on a phone the view shows a grab bar", async ({ browser }) => {
  const ctx = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await open(page, "door-wow-card");
  await expect(page.locator("door-wow-dialog").locator(".wgrab")).toHaveCount(1);
  await ctx.close();
});

// Every fullscreen view, the shared one included, has it: a new card cannot forget it
test("swipe · every fullscreen view can be swiped away", () => {
  const dir = new URL("../src/cards/", import.meta.url);
  const views = readdirSync(dir).filter((f) => /customElements\.define\("[a-z-]+-dialog"|customElements\.define\("wow-sheet"/.test(readFileSync(new URL(f, dir), "utf8")));
  expect(views.length).toBeGreaterThanOrEqual(12);
  for (const f of views) expect(readFileSync(new URL(f, dir), "utf8"), f).toContain("__wowSwipe");
});
