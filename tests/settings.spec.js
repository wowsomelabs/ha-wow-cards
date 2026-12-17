import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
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

  for (const { type } of ALL_CARDS.filter((c) => !["wow-migrator-card", "wow-settings-card"].includes(c.type))) {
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
    expect(await page.evaluate((KEY) => window.__sysStore.data[KEY], KEY)).toEqual({ other: 1, animations: false, version: 1 });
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
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("wow-cards-home")))).toEqual({ animations: false, version: 1 });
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

  for (const { type } of ALL_CARDS.filter((c) => !["wow-migrator-card", "wow-settings-card"].includes(c.type))) {
    test(`${type} · the editor says where the animations setting comes from`, async ({ page }) => {
      await seed(page, { home: { animations: false } });
      await openCard(page, { card: type, lang: "en" });
      const r = await EDIT(page, { animations: false });
      test.skip(r === null || r.none, "no editor with an animations field");
      expect(r.value).toBe("off");
      expect(r.auto).toBe("Automatic · off, home setting");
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

test.describe("settings · wow-settings-card", () => {
  const card = "wow-settings-card";
  const seg = (page, n) => page.locator(`${card} [role=radiogroup]`).nth(n);
  const msg = (page) => page.locator(`${card} .msg`);
  /* Records the websocket calls the card makes, answering the dashboard ones. */
  const spy = (page, dashboards = []) => page.evaluate((dashboards) => {
    window.__calls = [];
    const base = window.__hass, callWS = async (m) => {
      window.__calls.push(m);
      if (m.type === "lovelace/dashboards/list") return dashboards;
      if (m.type === "lovelace/dashboards/create" || m.type === "lovelace/config/save") return null;
      return base.callWS(m);
    };
    window.__hass = { ...base, callWS };
    window.__card.hass = window.__hass;
  }, dashboards);

  test("turning the home animations off saves them for every device, and the cards follow", async ({ page }) => {
    await openCard(page, { card, lang: "en" });
    await expect(seg(page, 0).locator("[aria-checked=true]")).toHaveText("On");
    await seg(page, 0).getByRole("radio", { name: "Off" }).click();
    await expect(msg(page)).toHaveText("Saved. It is already on all your devices.");
    expect(await page.evaluate((KEY) => window.__sysStore.data[KEY], KEY)).toEqual({ animations: false, version: 1 });
    await expect(seg(page, 0).locator("[aria-checked=true]")).toHaveText("Off");
    // this device follows the home, and says so
    await expect(page.locator(`${card} .row small`).nth(2)).toHaveText("Now off, as the home.");
  });

  test("this device can go its own way, with the arrow keys too", async ({ page }) => {
    await openCard(page, { card, lang: "en" });
    const dev = seg(page, 1);
    await expect(dev.locator("[aria-checked=true]")).toHaveText("As the home");
    await dev.locator("[aria-checked=true]").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect(dev.locator("[aria-checked=true]")).toHaveText("Off");
    await expect(dev.locator("[aria-checked=true]")).toBeFocused();
    await expect(msg(page)).toHaveText("Saved on this device.");
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("wow-cards-device")))).toEqual({ animations: false });
    expect(await page.evaluate((KEY) => window.__sysStore.data[KEY] ?? null, KEY)).toBeNull();
  });

  test("a user who is not an admin sees the home settings but cannot change them", async ({ page }) => {
    await openCard(page, { card, lang: "en" });
    await page.evaluate(() => { window.__hass.user.is_admin = false; window.__card.hass = { ...window.__hass }; });
    await expect(seg(page, 0)).toHaveAttribute("aria-disabled", "true");
    await expect(page.locator(`${card} .note.info`).first()).toBeVisible();
    await expect(seg(page, 1)).not.toHaveAttribute("aria-disabled", "true");
    await expect(page.locator(`${card} .dash`)).toBeHidden();
  });

  test("without the system store it says so, and home settings are kept in this browser", async ({ page }) => {
    await seed(page, { noStore: true });
    await openCard(page, { card, lang: "en" });
    await expect(page.locator(`${card} .note[role=status]`)).toBeVisible();
    await seg(page, 0).getByRole("radio", { name: "Off" }).click();
    await expect(msg(page)).toHaveText("Saved in this browser.");
  });

  test("it creates the WOW Cards dashboard with the settings and the migrator", async ({ page }) => {
    await openCard(page, { card, lang: "en" });
    await spy(page);
    await page.evaluate(() => window.__card._checkDash());
    const btn = page.locator(`${card} .dash button`);
    await expect(btn).toHaveText("Create the dashboard");
    await btn.click();
    await expect(page.locator(`${card} .dash a`)).toBeVisible();
    await expect(page.locator(`${card} .dash small`)).toHaveText("It is in the sidebar.");
    const calls = await page.evaluate(() => window.__calls);
    const create = calls.find((c) => c.type === "lovelace/dashboards/create");
    expect(create).toMatchObject({ url_path: "wow-cards", show_in_sidebar: true, require_admin: false });
    const saved = calls.find((c) => c.type === "lovelace/config/save");
    expect(saved.config.views[0].sections.flatMap((s) => s.cards.map((c) => c.type))).toEqual(["custom:wow-settings-card", "custom:wow-migrator-card"]);
  });

  test("when the dashboard exists it offers to open it", async ({ page }) => {
    await openCard(page, { card, lang: "en" });
    await spy(page, [{ url_path: "wow-cards", title: "WOW Cards" }]);
    await page.evaluate(() => window.__card._checkDash());
    await expect(page.locator(`${card} .dash a`)).toHaveText("Open");
    await expect(page.locator(`${card} .dash button`)).toBeHidden();
  });
});

test.describe("settings · from anywhere", () => {
  const EDITORS = ALL_CARDS.filter((c) => !["wow-migrator-card", "wow-settings-card"].includes(c.type));
  /* Opens the card's editor on the page, as Home Assistant does when editing a card. */
  const openEditor = (page) => page.evaluate(async () => {
    const C = customElements.get(window.__card.localName), ed = await C.getConfigElement();
    ed.hass = window.__hass;
    ed.setConfig(window.__card._config);
    document.body.prepend(ed);
  });
  const link = (page) => page.locator(".wow-set-link button");

  for (const { type } of EDITORS) {
    test(`${type} · its editor links to the settings`, async ({ page }) => {
      await openCard(page, { card: type, lang: "en" });
      await openEditor(page);
      await expect(link(page)).toHaveCount(1);
      await expect(link(page)).toHaveText("WOW Cards settings");
    });
  }

  test("the link opens the settings over the page; Esc closes them and focus goes back", async ({ page }) => {
    await openCard(page, { card: "energy-flow-wow-card", lang: "en" });
    await openEditor(page);
    await link(page).click();
    const dlg = page.locator("dialog.wow-settings-dlg");
    await expect(dlg).toBeVisible();
    await expect(dlg).toHaveAttribute("aria-label", "WOW Cards settings");
    await expect(dlg.locator("wow-settings-card [role=radiogroup]")).toHaveCount(2);
    await expect(dlg.locator("wow-settings-card .x")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dlg).toHaveCount(0);
    await expect(link(page)).toBeFocused();
  });

  test("the close button and the backdrop close them too", async ({ page }) => {
    await openCard(page, { card: "light-wow-card", lang: "en" });
    await page.evaluate(() => globalThis.__wowSettings.open(window.__hass));
    const dlg = page.locator("dialog.wow-settings-dlg");
    await dlg.locator("wow-settings-card .x").click();
    await expect(dlg).toHaveCount(0);
    await page.evaluate(() => globalThis.__wowSettings.open(window.__hass));
    await page.mouse.click(5, 5);
    await expect(dlg).toHaveCount(0);
  });

  for (const theme of ["dark", "light"]) {
    test(`the settings dialog has no accessibility issues (${theme})`, async ({ page }) => {
      await openCard(page, { card: "light-wow-card", lang: "en", theme });
      await page.evaluate(() => globalThis.__wowSettings.open(window.__hass));
      await expect(page.locator("dialog.wow-settings-dlg wow-settings-card [role=radiogroup]")).toHaveCount(2);
      await page.waitForTimeout(400);
      const r = await new AxeBuilder({ page }).include("dialog.wow-settings-dlg").analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    });
  }
});
