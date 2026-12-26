import { test, expect } from "@playwright/test";
import { openCard } from "./helpers.js";

/* A format per device: the standard of every card with several formats (src/cards/wow-device.js). */
const CARDS = [
  // card, the format for the phone, the one for the tablet, how to read the one drawn
  ...["air", "appliance", "meter", "room", "safety", "tank", "water", "ev", "fridge", "vacuum"].map((c) => [`${c}-wow-card`, "row", "tile"]),
  ["door-wow-card", "row", "wide"], ["cover-wow-card", "row", "tile"], ["cover-wow-group-card", "split", "stacked"], ["temperature-wow-card", "row", "big"],
  ["person-wow-card", "list", "bubbles"], ["alarm-wow-card", "compact", "full"], ["control-wow-button", "row", "wide"], ["battery-health-wow-card", "small", "large"],
];
const layout = (page) => page.evaluate(() => window.__card._config.layout);

for (const [card, phone, tablet] of CARDS) {
  test(`${card}: its own format on the phone and on the tablet, live and in the editor`, async ({ page }) => {
    await page.setViewportSize({ width: 400, height: 800 });
    await openCard(page, { card, lang: "en" });
    const errors = await page.evaluate(([phone, tablet]) => {
      const c = window.__card;
      window.__cfg = { ...(c.__raw || c._config), layout_phone: phone, layout_tablet: tablet };
      c.setConfig(window.__cfg);
      c.hass = window.__hass;
      return window.__errors.length;
    }, [phone, tablet]);
    expect(await layout(page)).toBe(phone);
    const rows = await page.evaluate(() => JSON.stringify(window.__card.getGridOptions?.()));
    await page.setViewportSize({ width: 900, height: 800 });
    await expect.poll(() => layout(page)).toBe(tablet);
    if (!["person-wow-card", "cover-wow-group-card", "battery-health-wow-card"].includes(card)) expect(await page.evaluate(() => JSON.stringify(window.__card.getGridOptions?.()))).not.toBe(rows);
    // wider than any setting: back to the general one
    await page.setViewportSize({ width: 1400, height: 800 });
    const general = await page.evaluate(() => { const c = document.createElement(window.__card.localName); const { layout_phone, layout_tablet, ...rest } = window.__cfg; c.setConfig(rest); return c._config.layout; }); // eslint-disable-line no-unused-vars
    await expect.poll(() => layout(page)).toBe(general);
    expect(await page.evaluate((n) => window.__errors.slice(n).filter((e) => !/ResizeObserver loop/.test(e)), errors)).toEqual([]);

    // The editor offers it, with every format of the card, and leaves nothing behind when it is not used
    const ed = await page.evaluate(async () => {
      const C = customElements.get(window.__card.localName), e = await C.getConfigElement();
      e.setConfig(window.__cfg); e.hass = window.__hass;
      document.body.append(e);
      await new Promise((r) => setTimeout(r, 100));
      const find = (n) => { for (const x of n.querySelectorAll("*")) { if (x.localName === "ha-form" && x.schema) return x; const y = x.shadowRoot && find(x.shadowRoot); if (y) return y; } return null; };
      const f = find(e) || (e.shadowRoot && find(e.shadowRoot)), names = (s) => s.flatMap((x) => [x.name, ...(x.schema ? names(x.schema) : [])]);
      const block = f.schema.find((x) => x.schema?.some((y) => y.name === "layout_phone"));
      let out = null;
      e.addEventListener("config-changed", (ev) => { out = ev.detail.config; });
      f.dispatchEvent(new CustomEvent("value-changed", { detail: { value: { ...f.data, layout_phone: "default" } } }));
      return { title: block.title, label: f.computeLabel({ name: "layout_phone" }), help: f.computeHelper({ name: "layout_phone" }), opts: block.schema[0].selector.select.options.map((o) => o.value), twice: names(f.schema).filter((n) => n === "layout_phone").length, desktop: f.data.layout_desktop, out };
    });
    expect(ed.title).toBe("Layout per device");
    expect(ed.label).toBe("Phone");
    expect(ed.help).toContain("Right now you are on: Desktop");
    expect(ed.opts).toEqual(expect.arrayContaining(["default", phone, tablet]));
    expect(ed.twice).toBe(1);
    expect(ed.desktop).toBe("default");
    expect(ed.out.layout_phone).toBeUndefined();
    expect(ed.out.layout_desktop).toBeUndefined();
    expect(ed.out.layout_tablet).toBe(tablet);
  });
}
