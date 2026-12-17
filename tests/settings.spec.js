import { test, expect } from "@playwright/test";
import { ALL_CARDS, openCard } from "./helpers.js";

/*
 * Settings in three levels (card > this device > home > default), starting with animations.
 * The harness's Home Assistant mock has a system store shared by every hass object on the page
 * (window.__sysStore, written with window.__sysSet), so a write reaches the cards as it would on
 * another device. window.__noSystemStore = true makes it behave like Home Assistant before 2025.12.
 */
const KEY = "wow_cards";
const seed = (page, { home, device, noStore } = {}) =>
  page.addInitScript(({ home, device, noStore, KEY }) => {
    if (noStore) globalThis.__noSystemStore = true;
    if (home) globalThis.__sysStore = { data: { [KEY]: home }, subs: new Map() };
    if (device) localStorage.setItem("wow-cards-device", JSON.stringify(device));
  }, { home, device, noStore, KEY });
const anim = (page) => page.evaluate(() => window.__card._config.animations);
const level = (page) => page.evaluate(() => globalThis.__wowSettings.levelOf("animations", window.__card.__wowAnim));

test.describe("settings · animations follow the levels", () => {
  test("default: on, and nothing is written", async ({ page }) => {
    await openCard(page, { card: "light-wow-card" });
    expect(await anim(page)).toBe(true);
    expect(await level(page)).toBe("default");
    expect(await page.evaluate(() => globalThis.__wowSettings.status)).toBe("home");
    expect(await page.evaluate(() => [localStorage.getItem("wow-cards-device"), localStorage.getItem("wow-cards-home")])).toEqual([null, null]);
  });

  for (const { type } of ALL_CARDS.filter((c) => c.type !== "wow-migrator-card")) {
    test(`${type} · the home setting turns its animations off`, async ({ page }) => {
      await seed(page, { home: { animations: false } });
      await openCard(page, { card: type });
      expect(await anim(page)).toBe(false);
      expect(await level(page)).toBe("home");
    });
  }

  test("a change at home reaches the card at once, without reloading", async ({ page }) => {
    await openCard(page, { card: "light-wow-card" });
    const noanim = () => page.evaluate(() => window.__card._card.classList.contains("noanim"));
    expect(await noanim()).toBe(false);
    await page.evaluate((KEY) => window.__sysSet(KEY, { animations: false }), KEY);
    expect(await anim(page)).toBe(false);
    expect(await noanim()).toBe(true);
    await page.evaluate((KEY) => window.__sysSet(KEY, {}), KEY);
    expect(await anim(page)).toBe(true);
    expect(await noanim()).toBe(false);
  });

  test("this device wins over home", async ({ page }) => {
    await seed(page, { home: { animations: false }, device: { animations: true } });
    await openCard(page, { card: "light-wow-card" });
    expect(await anim(page)).toBe(true);
    expect(await level(page)).toBe("device");
  });

  test("the card wins over this device and home", async ({ page }) => {
    await seed(page, { home: { animations: true }, device: { animations: true } });
    await openCard(page, { card: "light-wow-card" });
    await page.evaluate(() => window.__card.setConfig({ ...window.__card._config, animations: false }));
    expect(await anim(page)).toBe(false);
    expect(await level(page)).toBe("card");
    // a home change does not override the card
    await page.evaluate((KEY) => window.__sysSet(KEY, { animations: true }), KEY);
    expect(await anim(page)).toBe(false);
  });

  test("setDevice changes only this device, and is kept for the next visit", async ({ page }) => {
    await openCard(page, { card: "light-wow-card" });
    await page.evaluate(() => globalThis.__wowSettings.setDevice({ animations: false }));
    expect(await anim(page)).toBe(false);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("wow-cards-device")))).toEqual({ animations: false });
    expect(await page.evaluate((KEY) => window.__sysStore.data[KEY] ?? null, KEY)).toBeNull();
    await page.evaluate(() => globalThis.__wowSettings.setDevice({ animations: undefined }));
    expect(await anim(page)).toBe(true);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("wow-cards-device")))).toEqual({});
  });

  test("setHome writes Home Assistant's system store, and keeps the other home settings", async ({ page }) => {
    await seed(page, { home: { other: 1 } });
    await openCard(page, { card: "light-wow-card" });
    await page.evaluate(() => globalThis.__wowSettings.setHome(window.__hass, { animations: false }));
    expect(await page.evaluate((KEY) => window.__sysStore.data[KEY], KEY)).toEqual({ other: 1, animations: false });
    expect(await anim(page)).toBe(false);
  });

  test("a user who is not an admin cannot write the home settings", async ({ page }) => {
    await openCard(page, { card: "light-wow-card" });
    const err = await page.evaluate(async () => {
      window.__hass.user.is_admin = false;
      try { await globalThis.__wowSettings.setHome(window.__hass, { animations: false }); return null; } catch (e) { return e.code; }
    });
    expect(err).toBe("unauthorized");
    expect(await anim(page)).toBe(true);
  });

  test("without the system store (Home Assistant before 2025.12) home falls back to this browser", async ({ page }) => {
    await seed(page, { noStore: true });
    await openCard(page, { card: "light-wow-card" });
    expect(await page.evaluate(() => globalThis.__wowSettings.status)).toBe("local");
    expect(await anim(page)).toBe(true);
    await page.evaluate(() => globalThis.__wowSettings.setHome(window.__hass, { animations: false }));
    expect(await anim(page)).toBe(false);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("wow-cards-home")))).toEqual({ animations: false });
    expect(await page.evaluate(() => window.__errors)).toEqual([]);
  });
});

test.describe("settings · editors", () => {
  /* Opens the card's editor and returns, for the form with the animations field, what it shows. */
  const EDIT = async (page, cfg) => page.evaluate(async (cfg) => {
    const el = window.__card, C = customElements.get(el.localName);
    const ed = C.getConfigElement ? await C.getConfigElement() : null;
    if (!ed) return null;
    document.body.appendChild(ed);
    ed.hass = el._hass;
    ed.setConfig({ ...el._config, ...cfg, animations: cfg.animations });
    if (cfg.animations === undefined) ed.setConfig(Object.fromEntries(Object.entries({ ...el._config, ...cfg }).filter(([k]) => k !== "animations")));
    await new Promise((r) => setTimeout(r, 300));
    const find = (schema) => (schema || []).flatMap((s) => (s.name === "animations" ? [s] : find(s.schema)));
    const forms = [ed, ed.shadowRoot].filter(Boolean).flatMap((r) => [...r.querySelectorAll("ha-form")]);
    const form = forms.find((f) => find(f.schema).length);
    if (!form) return { none: true };
    const field = find(form.schema)[0], value = form.data.animations;
    const out = new Promise((r) => ed.addEventListener("config-changed", (e) => r(e.detail.config), { once: true }));
    form.dispatchEvent(new CustomEvent("value-changed", { detail: { value: { ...form.data, animations: "auto" } } }));
    const emitted = await Promise.race([out, new Promise((r) => setTimeout(() => r("none"), 500))]);
    ed.remove();
    return { value, auto: field.selector.select?.options?.[0]?.label, emitted: emitted === "none" ? null : "animations" in emitted ? emitted.animations : "unset" };
  }, cfg);

  for (const { type } of ALL_CARDS.filter((c) => c.type !== "wow-migrator-card")) {
    test(`${type} · the editor says where the animations setting comes from`, async ({ page }) => {
      await seed(page, { home: { animations: false } });
      await openCard(page, { card: type });
      const r = await EDIT(page, { animations: false });
      test.skip(r === null || r.none, "no editor with an animations field");
      expect(r.value).toBe("off");
      expect(r.auto).toBe("Automático · desactivadas, ajuste de la casa");
      // choosing automatic removes the option from the YAML, so the card follows the levels again
      expect(r.emitted).toBe("unset");
    });
  }

  test("a card set to on keeps writing true, as older versions read it", async ({ page }) => {
    await openCard(page, { card: "light-wow-card" });
    const out = await page.evaluate(() => globalThis.__wowSettings.edOut({ animations: "on", layout: "tile" }));
    expect(out).toEqual({ animations: true, layout: "tile" });
    expect(await page.evaluate(() => globalThis.__wowSettings.edIn({ animations: true }).animations)).toBe("on");
    expect(await page.evaluate(() => globalThis.__wowSettings.edIn({}).animations)).toBe("auto");
  });
});
