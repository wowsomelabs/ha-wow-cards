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
const seed = (page, { home, device, noStore, legacy, notAdmin } = {}) =>
  page.addInitScript(({ home, device, noStore, legacy, notAdmin, KEY }) => {
    if (noStore) globalThis.__noSystemStore = true;
    if (notAdmin) globalThis.__notAdmin = true;
    if (legacy) localStorage.setItem("wow-energy-price", JSON.stringify(legacy));
    if (home) globalThis.__sysStore = { data: { [KEY]: home }, subs: new Map() };
    if (device) localStorage.setItem("wow-cards-device", JSON.stringify(device));
  }, { home, device, noStore, legacy, notAdmin, KEY });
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
  /* 0: home animations, 1: this device's animations */
  const seg = (page, n) => page.locator(`${card} [data-sec=${n ? "device" : "home"}] [role=radiogroup]`);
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
    await expect(page.locator(`${card} [data-sec=device] .row small`).nth(1)).toHaveText("Now off, as the home.");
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
      // energy cards say what the home price is, and offer to set it
      await expect(link(page)).toHaveText(/energy|battery-wow|consumption/.test(type) && type !== "battery-health-wow-card" ? "Set the price" : "WOW Cards settings");
    });
  }

  test("the link opens the settings over the page; Esc closes them and focus goes back", async ({ page }) => {
    await openCard(page, { card: "energy-flow-wow-card", lang: "en" });
    await openEditor(page);
    await link(page).click();
    const dlg = page.locator("dialog.wow-settings-dlg");
    await expect(dlg).toBeVisible();
    await expect(dlg).toHaveAttribute("aria-label", "WOW Cards settings");
    await expect(dlg.locator("wow-settings-card [role=radiogroup]")).toHaveCount(6); // animations ×2, tariff, template, periods, paint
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
      await expect(page.locator("dialog.wow-settings-dlg wow-settings-card [role=radiogroup]")).toHaveCount(6); // animations ×2, tariff, template, periods, paint
      await page.waitForTimeout(400);
      const r = await new AxeBuilder({ page }).include("dialog.wow-settings-dlg").analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    });
  }
});

test.describe("settings · electricity price at home level", () => {
  const PRICE = { tariff: "fixed", buy_price: 0.2 };
  const stored = (page) => page.evaluate((KEY) => window.__sysStore.data[KEY]?.price ?? null, KEY);
  const setOwn = (page, extra) => page.evaluate((extra) => window.__card.setConfig({ ...window.__card.__wowCfg, ...extra }), extra);

  test("Energy Flow uses the home price, and follows a change at once", async ({ page }) => {
    await seed(page, { home: { price: PRICE } });
    await openCard(page, { card: "energy-flow-wow-card", lang: "en" });
    expect(await page.evaluate(() => [window.__card._hasPrice, window.__card._config.buy_price])).toEqual([true, 0.2]);
    await page.evaluate((KEY) => window.__sysSet(KEY, { price: { tariff: "fixed", buy_price: 0.3 } }), KEY);
    expect(await page.evaluate(() => window.__card._config.buy_price)).toBe(0.3);
  });

  test("Energy Flow: the home price wins over the price it had of its own", async ({ page }) => {
    await seed(page, { home: { price: PRICE } });
    await openCard(page, { card: "energy-flow-wow-card", lang: "en" });
    await setOwn(page, { tariff: "fixed", buy_price: 0.1 });
    expect(await page.evaluate(() => window.__card._config.buy_price)).toBe(0.2);
  });

  test("an Energy Flow price of its own moves to the home when an admin opens it", async ({ page }) => {
    await openCard(page, { card: "energy-flow-wow-card", lang: "en" });
    expect(await stored(page)).toBeNull();
    await setOwn(page, { tariff: "2.0td", price_peak: 0.18, price_flat: 0.12, price_valley: 0.07 });
    await expect.poll(() => stored(page)).toMatchObject({ tariff: "2.0td", price_peak: 0.18, price_flat: 0.12, price_valley: 0.07 });
  });

  test("the price an older version left in this browser moves to the home, once", async ({ page }) => {
    await seed(page, { legacy: { tariff: "fixed", buy_price: 0.15 } });
    await openCard(page, { card: "consumption-wow-card", lang: "en" });
    await expect.poll(() => stored(page)).toEqual({ tariff: "fixed", buy_price: 0.15 });
  });

  test("a user who is not an admin does not move it, and still sees costs with it", async ({ page }) => {
    await seed(page, { legacy: { tariff: "fixed", buy_price: 0.15 }, notAdmin: true });
    await openCard(page, { card: "consumption-wow-card", lang: "en" });
    await page.waitForTimeout(300);
    expect(await stored(page)).toBeNull();
    expect(await page.evaluate(() => window.__card._pc?.buy_price)).toBe(0.15);
  });

  test("Energy and Consumption use the home price unless they have their own", async ({ page }) => {
    await seed(page, { home: { price: PRICE } });
    await openCard(page, { card: "energy-wow-card", lang: "en" });
    expect(await page.evaluate(() => [window.__card._pc.src, window.__card._pc.buy_price])).toEqual(["home", 0.2]);
    await setOwn(page, { tariff: "fixed", buy_price: 0.5 });
    expect(await page.evaluate(() => [window.__card._pc.src, window.__card._pc.buy_price])).toEqual(["own", 0.5]);
    await openCard(page, { card: "consumption-wow-card", lang: "en" });
    expect(await page.evaluate(() => window.__card._pc.buy_price)).toBe(0.2);
  });

  test("the home price beats an older one left in this browser", async ({ page }) => {
    await seed(page, { home: { price: PRICE }, legacy: { tariff: "fixed", buy_price: 0.9 } });
    await openCard(page, { card: "consumption-wow-card", lang: "en" });
    expect(await page.evaluate(() => window.__card._pc.buy_price)).toBe(0.2);
  });

  test("Energy Flow without a price invites to set it, and opens the settings there", async ({ page }) => {
    await openCard(page, { card: "energy-flow-wow-card", lang: "en" });
    await expect(page.locator("energy-flow-wow-card .money .mgo span")).toHaveText("Set the price");
    await page.locator("energy-flow-wow-card .money").click();
    await expect(page.locator("dialog.wow-settings-dlg [data-sec=price]")).toBeVisible();
  });

  test("the Energy Flow editor has no price of its own, and says what the home price is", async ({ page }) => {
    await seed(page, { home: { price: PRICE } });
    await openCard(page, { card: "energy-flow-wow-card", lang: "en" });
    const r = await page.evaluate(async () => {
      const C = customElements.get("energy-flow-wow-card"), ed = await C.getConfigElement();
      ed.hass = window.__hass;
      ed.setConfig({ ...window.__card.__wowCfg, type: "custom:energy-flow-wow-card", tariff: "fixed", buy_price: 0.1 });
      document.body.prepend(ed);
      await new Promise((r) => setTimeout(r, 300));
      const names = [], walk = (sch) => (sch || []).forEach((x) => { if (x.name) names.push(x.name); walk(x.schema); });
      const form = ed.querySelector("ha-form") || ed.shadowRoot?.querySelector("ha-form");
      walk(form.schema);
      const out = new Promise((res) => ed.addEventListener("config-changed", (e) => res(e.detail.config), { once: true }));
      form.dispatchEvent(new CustomEvent("value-changed", { detail: { value: { ...form.data, name: "Home" } } }));
      const cfg = await out;
      return { names, emitted: ["tariff", "buy_price"].filter((k) => k in cfg) };
    });
    expect(r.names).not.toContain("tariff");
    expect(r.names).not.toContain("buy_price");
    expect(r.emitted).toEqual([]);
    await expect(page.locator(".wow-set-link span")).toHaveText(/^Electricity price for the whole home: 0\.2 .\/kWh\.$/);
    await page.locator(".wow-set-link button").click();
    await expect(page.locator("dialog.wow-settings-dlg [data-sec=price]")).toBeVisible();
  });

  test.describe("in the settings", () => {
    const card = "wow-settings-card";
    const sec = (page) => page.locator(`${card} [data-sec=price]`);

    test("a wrong number is not saved and says why", async ({ page }) => {
      await openCard(page, { card, lang: "en" });
      await sec(page).getByRole("textbox", { name: /^Buying price €\/kWh$/ }).fill("cheap");
      await sec(page).getByRole("textbox", { name: /^Buying price €\/kWh$/ }).press("Tab");
      await expect(sec(page).getByRole("textbox", { name: /^Buying price €\/kWh$/ })).toHaveAttribute("aria-invalid", "true");
      await expect(sec(page).locator("[role=alert]")).toHaveText("Write a number, like 0.15.");
      expect(await stored(page)).toBeNull();
    });

    test("the sensor search suggests price sensors and works with the keyboard", async ({ page }) => {
      await openCard(page, { card, lang: "en" });
      await sec(page).getByRole("radio", { name: "Sensor" }).click();
      const box = sec(page).getByRole("combobox", { name: "Price sensor", exact: true });
      await box.focus();
      const opts = sec(page).getByRole("listbox", { name: "Price sensor", exact: true }).getByRole("option");
      await expect(opts.first()).toContainText("PVPC"); // a selling sensor goes last for the buying price
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowUp");
      await page.keyboard.press("Enter");
      await expect.poll(() => stored(page)).toEqual({ tariff: "sensor", buy_price_entity: "sensor.pvpc" });
      await expect(sec(page).locator(".chosen").first()).toContainText("PVPC");
      await sec(page).getByRole("button", { name: "Remove" }).first().click();
      await expect.poll(() => stored(page)).toEqual({ tariff: "sensor" });
    });

    test("typing searches every sensor", async ({ page }) => {
      await openCard(page, { card, lang: "en" });
      const box = sec(page).getByRole("combobox", { name: "Selling price sensor" });
      await box.fill("octo");
      await expect(sec(page).getByRole("listbox", { name: "Selling price sensor" }).getByRole("option")).toHaveText([/Octopus export/]);
      await box.fill("zzz");
      await expect(sec(page).getByRole("listbox", { name: "Selling price sensor" }).getByRole("option")).toHaveText(["No sensor matches. Try another name."]);
      await page.keyboard.press("Escape");
      await expect(sec(page).getByRole("listbox", { name: "Selling price sensor" })).toBeHidden();
    });

    test("a user who is not an admin sees the home price but cannot change it", async ({ page }) => {
      await seed(page, { home: { price: PRICE }, notAdmin: true });
      await openCard(page, { card, lang: "en" });
      await expect(sec(page).getByRole("textbox", { name: /^Buying price €\/kWh$/ })).toHaveValue("0.2");
      await expect(sec(page).getByRole("textbox", { name: /^Buying price €\/kWh$/ })).toBeDisabled();
      await expect(sec(page).locator("[role=radiogroup]").first()).toHaveAttribute("aria-disabled", "true");
    });

    test("the price section has no accessibility issues, with the sensor list open", async ({ page }) => {
      await openCard(page, { card, lang: "en" });
      await sec(page).getByRole("radio", { name: "Sensor" }).click();
      await sec(page).getByRole("combobox", { name: "Price sensor", exact: true }).focus();
      await page.waitForTimeout(400); // let the colour transitions of the tariff choice end
      const r = await new AxeBuilder({ page }).include(card).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    });
  });
});

test.describe("settings · price by the hour (time-of-use)", () => {
  test.use({ timezoneId: "Europe/Madrid" });
  const card = "wow-settings-card";
  const sec = (page) => page.locator(`${card} [data-sec=price]`);
  const stored = (page) => page.evaluate((KEY) => window.__sysStore.data[KEY]?.price ?? null, KEY);
  const at = (iso) => new Date(iso).getTime();
  // Wednesday 16 December 2026, 9:15 in Madrid: standard (llano) in the 2.0TD, until peak at 10:00
  const WED = "2026-12-16T09:15:00+01:00";
  const IT = { tariff: "tou", tou: { tpl: "it", prices: [0.31, 0.27, 0.22] } };
  const FR = { tariff: "tou", tou: { tpl: "fr", prices: [0.25, 0.18] } };

  test("the 2.0TD of before gives exactly the same periods, every half hour of a year", async ({ page }) => {
    await openCard(page, { card: "energy-wow-card", lang: "en" });
    const diff = await page.evaluate(() => {
      const HOLI = ["1-1", "1-6", "5-1", "8-15", "10-12", "11-1", "12-6", "12-8", "12-25"];
      const old = (t) => { const d = new Date(t), wd = d.getDay(), h = d.getHours(); if (wd === 0 || wd === 6 || HOLI.includes(`${d.getMonth() + 1}-${d.getDate()}`) || h < 8) return "valley"; return (h >= 10 && h < 14) || (h >= 18 && h < 22) ? "peak" : "flat"; };
      const T = globalThis.__wowTariff, u = T.of({ tariff: "2.0td", price_peak: 0.2, price_flat: 0.12, price_valley: 0.07 }), out = [];
      for (let t = new Date(2027, 0, 1).getTime(); t < new Date(2028, 0, 1).getTime(); t += 30 * 60e3) if (T.key(u, T.at(u, t)) !== old(t)) out.push(new Date(t).toString());
      return out;
    });
    expect(diff).toEqual([]);
  });

  test("By the hour starts from the home's country template and keeps prices typed with a comma", async ({ page }) => {
    await page.clock.setFixedTime(at(WED));
    await openCard(page, { card, lang: "en" });
    await sec(page).getByRole("radio", { name: "By the hour" }).click();
    await expect(sec(page).getByRole("radio", { name: "Spain 2.0TD" })).toHaveAttribute("aria-checked", "true");
    for (const [n, v] of [["Peak", "0,182"], ["Standard", "0.118"], ["Off-peak", "0,071"]]) {
      const f = sec(page).getByRole("textbox", { name: new RegExp(`^${n} `) });
      await f.fill(v);
      await f.press("Tab");
    }
    await expect.poll(() => stored(page)).toEqual({ tariff: "tou", tou: { tpl: "es", prices: [0.182, 0.118, 0.071], hol: "es" } });
    await expect(sec(page).locator(".nowl")).toHaveText("Now: Standard · rises to peak at 10:00");
    await expect(sec(page).locator("[role=grid]").first().locator("[role=gridcell]").nth(20)).toHaveAccessibleName("10:00 to 10:30: Peak");
  });

  test("an older 2.0TD price shows as the Spanish template, with its prices", async ({ page }) => {
    await seed(page, { home: { price: { tariff: "2.0td", price_peak: 0.2, price_flat: 0.12, price_valley: 0.07 } } });
    await openCard(page, { card, lang: "en" });
    await expect(sec(page).getByRole("radio", { name: "By the hour" })).toHaveAttribute("aria-checked", "true");
    await expect(sec(page).getByRole("radio", { name: "Spain 2.0TD" })).toHaveAttribute("aria-checked", "true");
    await expect(sec(page).getByRole("textbox", { name: /^Peak / })).toHaveValue("0.2");
  });

  test("Italy: F1, F2 and F3, with the prices kept from the template before", async ({ page }) => {
    await page.clock.setFixedTime(at(WED));
    await seed(page, { home: { price: { tariff: "tou", tou: { tpl: "es", prices: [0.2, 0.12, 0.07] } } } });
    await openCard(page, { card, lang: "en" });
    await sec(page).getByRole("radio", { name: "Italy F1·F2·F3" }).click();
    await expect.poll(() => stored(page)).toEqual({ tariff: "tou", tou: { tpl: "it", prices: [0.2, 0.12, 0.07], hol: "" } });
    await expect(sec(page).getByRole("textbox", { name: /^F1 / })).toHaveValue("0.2");
    await expect(sec(page).locator(".nowl")).toHaveText("Now: F1 · drops to F2 at 19:00");
    await expect(sec(page).locator(".hint").filter({ hasText: "Workday" })).toHaveText(/^No holidays/);
  });

  test("dragging over the hours paints them and makes the schedule your own", async ({ page }) => {
    await seed(page, { home: { price: { tariff: "tou", tou: { tpl: "es", prices: [0.2, 0.12, 0.07] } } } });
    await openCard(page, { card, lang: "en" });
    await sec(page).getByRole("radio", { name: "Off-peak", exact: true }).click();
    const row = sec(page).locator("[role=row]").first(), b = await row.boundingBox();
    await page.mouse.move(b.x + (b.width * 28.3) / 48, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + (b.width * 31.7) / 48, b.y + b.height / 2, { steps: 8 });
    await page.mouse.up();
    // 14:00 to 16:00 on weekdays, now off-peak
    await expect.poll(() => stored(page).then((p) => p?.tou?.wk)).toBe("222222222222222211110000000022221111000000001111");
    expect((await stored(page)).tou).toMatchObject({ tpl: "mine", n: 3, prices: [0.2, 0.12, 0.07], sat: "2".repeat(48) });
    await expect(sec(page).getByRole("radio", { name: "My own" })).toHaveAttribute("aria-checked", "true");
  });

  test("with the keyboard: arrows move, a number paints with that period", async ({ page }) => {
    await page.clock.setFixedTime(at(WED));
    await seed(page, { home: { price: { tariff: "tou", tou: { tpl: "es", prices: [0.2, 0.12, 0.07] } } } });
    await openCard(page, { card, lang: "en" });
    const cells = sec(page).locator("[role=grid]").first().locator("[role=gridcell]");
    await cells.nth(18).focus(); // 9:00, the current half hour's row and slot
    await page.keyboard.press("ArrowRight");
    await expect(cells.nth(19)).toBeFocused();
    await page.keyboard.press("1");
    await expect.poll(() => stored(page).then((p) => p?.tou?.wk?.[19])).toBe("0");
    await page.keyboard.press("ArrowDown");
    await expect(sec(page).locator("[role=grid]").nth(1).locator("[role=gridcell]").nth(19)).toBeFocused();
  });

  test("My own with 2 periods: the dearest and the cheapest keep their price", async ({ page }) => {
    await seed(page, { home: { price: { tariff: "tou", tou: { tpl: "es", prices: [0.2, 0.12, 0.07] } } } });
    await openCard(page, { card, lang: "en" });
    await sec(page).getByRole("radio", { name: "My own" }).click();
    await sec(page).getByRole("radio", { name: "2 periods" }).click();
    await expect.poll(() => stored(page).then((p) => p?.tou)).toMatchObject({ tpl: "mine", n: 2, prices: [0.2, 0.07] });
    expect((await stored(page)).tou.wk).toBe("111111111111111100000000000000000000000000000000");
    await expect(sec(page).getByRole("textbox", { name: /^Standard / })).toBeHidden();
  });

  test("a user who is not an admin sees the hours but cannot paint them", async ({ page }) => {
    await seed(page, { home: { price: IT }, notAdmin: true });
    await openCard(page, { card, lang: "en" });
    await expect(sec(page).locator("[role=grid]").first()).toHaveAttribute("aria-readonly", "true");
    const row = sec(page).locator("[role=row]").first(), b = await row.boundingBox();
    await page.mouse.click(b.x + 5, b.y + b.height / 2);
    await page.waitForTimeout(300);
    expect(await stored(page)).toEqual(IT);
  });

  test("France HP/HC: Consumption knows the cheap hours start at 22:00", async ({ page }) => {
    await page.clock.setFixedTime(at("2026-12-16T21:10:00+01:00"));
    await seed(page, { home: { price: FR } });
    await openCard(page, { card: "consumption-wow-card", lang: "en" });
    const r = await page.evaluate(() => { const x = window.__card._tramo(); return { label: x.label, px: x.px, next: x.next && { label: x.next.label, at: new Date(x.next.t).toTimeString().slice(0, 5), cheaper: x.next.cheaper } }; });
    expect(r).toEqual({ label: "peak", px: 0.25, next: { label: "off-peak", at: "22:00", cheaper: true } });
  });

  test("Italy: the energy cards name the period F1", async ({ page }) => {
    await page.clock.setFixedTime(at(WED.replace("09:15", "11:00")));
    await seed(page, { home: { price: IT } });
    await openCard(page, { card: "energy-wow-card", lang: "en" });
    expect(await page.evaluate(() => { const x = window.__card._tramo(); return [x.label, x.px]; })).toEqual(["F1", 0.31]);
  });

  test("Energy Flow adds up what is bought in each of 2 periods", async ({ page }) => {
    await seed(page, { home: { price: FR } });
    await openCard(page, { card: "energy-flow-wow-card", lang: "en" });
    const r = await page.evaluate(() => {
      const c = window.__card, S = { n: 2, hrs: () => 1, t: (i) => new Date(2026, 11, 16, i ? 23 : 12).getTime(), a: (i) => new Date(2026, 11, 16, i ? 23 : 12).getTime(), get: () => null };
      c._inputs = () => ({ s: 0, gb: 1000, gs: 0, bc: 0, bd: 0, home: 1000 });
      const T = c._accum(S).T;
      return Object.fromEntries(Object.entries(T.per).map(([k, v]) => [k, [v.wh, Math.round(v.cost * 100) / 100]]));
    });
    expect(r).toEqual({ peak: [1000, 0.25], valley: [1000, 0.18] });
  });

  test("the editor of an energy card says the home price by the hour", async ({ page }) => {
    await seed(page, { home: { price: IT } });
    await openCard(page, { card: "energy-flow-wow-card", lang: "en" });
    await page.evaluate(async () => {
      const ed = await customElements.get("energy-flow-wow-card").getConfigElement();
      ed.hass = window.__hass;
      ed.setConfig({ ...window.__card.__wowCfg, type: "custom:energy-flow-wow-card" });
      document.body.prepend(ed);
    });
    await expect(page.locator(".wow-set-link span")).toHaveText(/^Electricity price for the whole home: F1 0\.31 · F2 0\.27 · F3 0\.22 .\/kWh\.$/);
  });

  for (const theme of ["dark", "light"]) {
    test(`the hours editor has no accessibility issues (${theme})`, async ({ page }) => {
      await seed(page, { home: { price: { tariff: "tou", tou: { tpl: "mine", n: 3, prices: [0.2, 0.12, 0.07], wk: "2".repeat(16) + "1".repeat(32), sat: "2".repeat(48), sun: "2".repeat(48) } } } });
      await openCard(page, { card, lang: "en", theme });
      await page.waitForTimeout(400);
      const r = await new AxeBuilder({ page }).include(card).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    });
  }
});
