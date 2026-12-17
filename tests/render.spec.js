import { test, expect } from "@playwright/test";
import { ALL_CARDS, openCard, tapCard, known } from "./helpers.js";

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

/*
 * A door moved by a momentary control (button, relay, script) must stay stoppable while it moves:
 * the card follows the travel itself, since a contact sensor only knows closed or open. Time is
 * moved forward through Date.now(), and the sensor and the pulses are driven by hand.
 */
const DOOR = async (page, pulse_mode) => {
  await openCard(page, { card: "door-wow-card", lang: "en" });
  await page.evaluate((pulse_mode) => {
    const real = Date.now.bind(Date);
    window.__dt = 0;
    Date.now = () => real() + window.__dt;
    const c = window.__card, base = window.__hass;
    window.__calls = [];
    window.__sensor = (state) => {
      const old = base.states["binary_sensor.d"];
      base.states = { ...base.states, "binary_sensor.d": { ...old, state, last_changed: new Date(Date.now()).toISOString() } };
      c.hass = { ...base, callService: async (d, s) => { window.__calls.push(`${d}.${s}`); } };
    };
    window.__after = (s) => { window.__dt += s * 1000; };
    window.__view = () => { const S = c.state(); return { dir: S.dir, next: S.next, label: S.label, stopped: !!S.stopped }; };
    window.__press = () => { c.act(c.state().next); return window.__view(); };
    c.setConfig({ type: "custom:door-wow-card", entity: "binary_sensor.d", control_entity: "switch.s", travel_time: 20, confirm: "never", ...(pulse_mode ? { pulse_mode } : {}) });
    window.__sensor("off");
  }, pulse_mode);
};
const view = (page) => page.evaluate(() => window.__view());
const press = (page) => page.evaluate(() => window.__press());
const sensor = (page, s) => page.evaluate((s) => window.__sensor(s), s);
const after = (page, s) => page.evaluate((s) => window.__after(s), s);

test("door-wow-card · up-and-over door: a press stops it opening, and the next one closes it", async ({ page }) => {
  await DOOR(page); // default pulse_mode: stop_opening
  expect(await press(page)).toMatchObject({ dir: "opening", next: "stop" });
  await after(page, 2);
  await sensor(page, "on"); // the contact opens as soon as the door moves: it is still opening
  expect(await view(page)).toMatchObject({ dir: "opening", next: "stop" });
  await after(page, 4);
  expect(await press(page)).toMatchObject({ dir: null, stopped: true, label: "Stopped part-way", next: "close" });
  expect(await press(page)).toMatchObject({ dir: "closing", next: "open" });
  expect(await press(page)).toMatchObject({ dir: "opening", next: "stop" }); // reversed while closing
  await after(page, 25);
  expect(await view(page)).toMatchObject({ dir: null, label: "Open", next: "close" });
  expect(await page.evaluate(() => window.__calls)).toEqual(Array(4).fill("homeassistant.toggle"));
});

test("door-wow-card · sliding gate: every press reverses it, with no false 'no reply' warning", async ({ page }) => {
  await DOOR(page, "reverse");
  await sensor(page, "on");
  expect(await press(page)).toMatchObject({ dir: "closing", next: "open" });
  await after(page, 5);
  expect(await press(page)).toMatchObject({ dir: "opening", next: "close" });
  // The sensor never left "open", so nothing confirms the end: the card ends the travel by itself.
  await after(page, 60);
  expect(await view(page)).toMatchObject({ dir: null, label: "Open", next: "close" });
  const since = await page.evaluate(() => window.__card.shadowRoot.querySelector(".since").textContent);
  expect(since).not.toMatch(/response|respond/i);
});

test("door-wow-card · the closing door ends when the sensor closes", async ({ page }) => {
  await DOOR(page, "reverse");
  await sensor(page, "on");
  expect(await press(page)).toMatchObject({ dir: "closing" });
  await after(page, 18);
  await sensor(page, "off");
  expect(await view(page)).toMatchObject({ dir: null, label: "Closed", next: "open" });
});

test("door-wow-card · step-by-step controller: a press always stops it", async ({ page }) => {
  await DOOR(page, "stop");
  await sensor(page, "on");
  expect(await press(page)).toMatchObject({ dir: "closing", next: "stop" });
  expect(await press(page)).toMatchObject({ dir: null, stopped: true, next: "open" });
});

test("door-wow-card · a moving door is stopped with one tap, without holding or waiting for a double tap", async ({ page }) => {
  await DOOR(page);
  await page.evaluate(() => window.__card.setConfig({ ...window.__card._config, confirm: "always" }));
  await page.evaluate(() => window.__card.act("open"));
  // Let it travel: stopped a few milliseconds in, closing back takes as little and may already be over.
  await after(page, 4);
  const btn = page.locator("door-wow-card .act");
  await expect(btn).toHaveAttribute("aria-label", /^Stop/);
  await btn.click({ force: true }); // the button pulses while the door moves
  expect(await view(page)).toMatchObject({ stopped: true });
  await page.evaluate(() => window.__card.act("close"));
  expect(await view(page)).toMatchObject({ dir: "closing", next: "open" });
  await after(page, 1);
  await page.locator("door-wow-card ha-card").click({ position: { x: 20, y: 20 }, force: true }); // tap mode: acts at once
  expect(await view(page)).toMatchObject({ dir: "opening" });
});

test("door-wow-card · a door that never moves still warns that it did not respond", async ({ page }) => {
  await DOOR(page);
  expect(await press(page)).toMatchObject({ dir: "opening" });
  await after(page, 50); // the sensor stays closed
  expect(await view(page)).toMatchObject({ dir: null, label: "Closed" });
  await expect(page.locator("door-wow-card .since")).toHaveText(/response|respond/i);
});

test("door-wow-card · a button that was never pressed ('unknown') still moves the door", async ({ page }) => {
  await DOOR(page);
  const next = await page.evaluate(() => {
    const c = window.__card, h = c._hass;
    c.hass = { ...h, states: { ...h.states, "input_button.gate": { entity_id: "input_button.gate", state: "unknown", attributes: {}, last_changed: new Date().toISOString() } } };
    c.setConfig({ ...c._config, control_entity: "input_button.gate" });
    return c.state().next;
  });
  expect(next).toBe("open");
});

/* In the light theme the chart's white lines (grid, previous period) turn dark: none may stay white on white. */
test("energy-wow-card · light theme: chart lines and the previous period are visible", async ({ page }) => {
  await openCard(page, { card: "energy-wow-card", theme: "light" });
  await tapCard(page);
  const strokes = await page.evaluate(() => {
    const out = [];
    const walk = (r) => {
      r.querySelectorAll(".chart [stroke^='rgba(255,255,255']").forEach((el) => out.push(getComputedStyle(el).stroke));
      r.querySelectorAll("*").forEach((e) => e.shadowRoot && walk(e.shadowRoot));
    };
    walk(document);
    return out;
  });
  expect(strokes.length).toBeGreaterThan(0);
  expect(strokes.filter((s) => s.startsWith("rgba(255, 255, 255"))).toEqual([]);
});
