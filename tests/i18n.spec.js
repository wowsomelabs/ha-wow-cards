import { test, expect } from "@playwright/test";
import { ALL_CARDS, openCard, tapCard, known } from "./helpers.js";

/*
 * Every card speaks the user's language: rendered in English (or in I18N_LANG), neither the card,
 * its fullscreen views nor its editor may show Spanish text. Visible text, aria-label, title and placeholder are
 * collected through every shadow root, plus the labels, helpers and options of the editor form.
 */
const ES_WORDS = ["de", "del", "la", "las", "los", "el", "en", "con", "sin", "para", "por", "hace", "hoy", "ayer", "desde", "abierta", "cerrada", "toca", "mant[eé]n", "pulsado", "ninguna", "aperturas?", "veces"]; // lang-allow
/* Words that also exist in the language under test, and accents it uses itself, so neither proves Spanish. */
const SHARED = {
  ca: { words: ["de", "del", "la", "el", "en", "toca", "mant[eé]n"], accents: "éíóú" }, // lang-allow
  de: { words: ["los"], accents: "" }, // lang-allow
  nl: { words: ["de", "en"], accents: "é" }, // lang-allow
};
const LANG = process.env.I18N_LANG || "en";
const spanishIn = (lang) => {
  const sh = SHARED[lang] || { words: [], accents: "" };
  const accents = [..."áéíóúñ¿¡"].filter((c) => !sh.accents.includes(c)).join(""); // lang-allow
  const words = ES_WORDS.filter((w) => !sh.words.includes(w));
  // Letter-aware boundaries: \b treats ß, ä or ç as word breaks and would find "en" in "ausschließen".
  return new RegExp(`[${accents}]|(?<!\\p{L})(${words.join("|")})(?!\\p{L})`, "iu");
};
const SPANISH = spanishIn(LANG);

/* Text and accessible labels in a DOM tree, shadow roots included. */
const COLLECT = () => {
  const out = [];
  const walk = (root) => {
    for (const el of root.querySelectorAll("*")) {
      for (const a of ["aria-label", "title", "placeholder"]) if (el.getAttribute(a)) out.push(el.getAttribute(a));
      if (el.shadowRoot) walk(el.shadowRoot);
    }
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (tw.nextNode()) {
      const p = tw.currentNode.parentElement;
      if (p && ["STYLE", "SCRIPT"].includes(p.tagName)) continue;
      const t = tw.currentNode.textContent.trim();
      if (t) out.push(t);
    }
  };
  walk(document.body);
  return out;
};

/*
 * Views that neither a double tap nor a long press always reaches. `open` opens the view, `shown`
 * is an element that only exists once it is open, and its text is collected like the rest.
 */
const EXTRA_VIEWS = {
  // The statistics fullscreen view opens from its own button.
  "energy-flow-wow-card": {
    shown: "energy-wow-dialog",
    // with a home price; without one the strip opens the settings to set it
    open: async (page) => {
      await page.evaluate(() => window.__sysSet("wow_cards", { price: { tariff: "fixed", buy_price: 0.2 } }));
      await page.locator("energy-flow-wow-card button.money").click();
    },
  },
  // The alarm panel opens from the card header.
  "alarm-wow-card": {
    shown: "wow-sheet alarm-wow-card",
    open: (page) => page.locator("alarm-wow-card .hd[data-a='open']").first().click(),
  },
  // The review screen needs dashboards with cards to replace.
  "wow-migrator-card": {
    shown: "wow-migrator-card [data-a='apply']",
    open: async (page) => {
      await page.evaluate(() => {
        const view = { title: "Home", cards: [
          { type: "light", entity: "light.l" }, { type: "thermostat", entity: "climate.c" },
          { type: "entities", title: "Blinds", entities: ["cover.v", "cover.w"] }, { type: "alarm-panel", entity: "alarm_control_panel.a" },
        ] };
        const base = window.__hass;
        window.__card.hass = { ...base, callWS: async (m) => {
          if (m.type === "lovelace/dashboards/list") return [{ url_path: "home-dash", title: "My home", mode: "storage" }];
          if (m.type === "lovelace/config") return { views: [view] };
          return base.callWS(m);
        } };
      });
      await page.locator("wow-migrator-card button[data-a='scan']").click();
    },
  },
};

for (const { type } of ALL_CARDS) {
  test(`${type} · ${LANG === "en" ? "English" : LANG}`, async ({ page }) => {
    known(test, `i18n:en:${type}`);
    await openCard(page, { card: type, lang: LANG });
    const card = await page.evaluate(COLLECT);

    // Fullscreen view: a double tap opens it on most cards; the light cards use a long press.
    const box = await page.locator("#slot > *").boundingBox();
    const before = await page.evaluate(() => document.body.children.length);
    if (box) {
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      await page.mouse.dblclick(x, y);
      await page.waitForTimeout(600);
      if ((await page.evaluate(() => document.body.children.length)) === before) {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.waitForTimeout(900);
        await page.mouse.up();
      }
    }
    await page.waitForTimeout(1200);
    const dialog = await page.evaluate(COLLECT);

    let extra = [];
    if (EXTRA_VIEWS[type]) {
      await page.keyboard.press("Escape");
      await page.waitForTimeout(500);
      await EXTRA_VIEWS[type].open(page);
      await expect(page.locator(EXTRA_VIEWS[type].shown).first(), `${type}: the extra view did not open`).toBeAttached();
      await page.waitForTimeout(1000);
      extra = await page.evaluate(COLLECT);
    }

    // Editor: labels, helpers, option labels and section titles of its ha-form schema.
    const editor = await page.evaluate(async () => {
      const el = window.__card, C = el.constructor;
      const ed = C.getConfigElement ? await C.getConfigElement() : null;
      if (!ed) return [];
      document.body.appendChild(ed);
      ed.setConfig?.(el._config || {});
      ed.hass = el._hass;
      await new Promise((r) => setTimeout(r, 300));
      const out = [];
      const walk = (form, schema) => {
        for (const s of schema || []) {
          if (s.title) out.push(s.title);
          if (s.name) {
            const l = form.computeLabel?.(s), h = form.computeHelper?.(s);
            if (l && l !== s.name) out.push(l);
            if (h) out.push(h);
          }
          for (const o of s.selector?.select?.options || []) out.push(typeof o === "string" ? o : o.label);
          if (s.schema) walk(form, s.schema);
        }
      };
      for (const f of [ed, ed.shadowRoot].filter(Boolean).flatMap((r) => [...r.querySelectorAll("ha-form")])) walk(f, f.schema);
      return out;
    });
    const editorDom = await page.evaluate(COLLECT);

    const all = [...new Set([...card, ...dialog, ...extra, ...editor, ...editorDom])];
    // Language names in the language selector are written in their own language on purpose.
    const OWN_NAMES = ["Español", "Català"]; // lang-allow
    const spanish = all.filter((t) => !OWN_NAMES.includes(t) && SPANISH.test(t.replace(/Living room/g, "")));
    expect(spanish, `Spanish text in the ${LANG} card`).toEqual([]);
  });
}

/*
 * Clock times follow Home Assistant's 12/24-hour setting (profile → Time format), not only the
 * language: English with "24" shows 16:08, Spanish with "12" shows 4:08 p. m.
 */
const CLOCK = [
  { lang: "en", tf: "24", time: /^16:08$/, hour: /^16h$/ },
  { lang: "en", tf: "12", time: /^4:08\sPM$/, hour: /^4\sPM$/ },
  { lang: "en", tf: "language", time: /^4:08\sPM$/, hour: /^4\sPM$/ },
  { lang: "es", tf: "12", time: /^4:08\sp\.\sm\.$/, hour: /^4\sp\.\sm\.$/ },
  { lang: "es", tf: "language", time: /^16:08$/, hour: /^16h$/ },
];
for (const { lang, tf, time, hour } of CLOCK) {
  test(`clock · ${lang} with time format ${tf}`, async ({ page }) => {
    await openCard(page, { card: "weather-wow-card", lang, tf });
    const out = await page.evaluate(() => {
      const W = globalThis.__wowI18n, lg = W.fmtLang(window.__hass ?? document.querySelector("#slot > *").hass, {});
      const t = new Date(2026, 11, 17, 16, 8).getTime();
      return { time: W.time(t, lg), hour: W.hour(t, lg), fixed: W.hour(16, lg) };
    });
    expect(out.time).toMatch(time);
    expect(out.hour).toMatch(hour);
    expect(out.fixed).toMatch(hour);
  });
}

/* Hour labels and times in real cards follow the setting too: the history axes and "since" times.
   In 12-hour format "10:04 PM" is right; only a time without AM/PM gives the 24-hour clock away. */
for (const card of ["person-wow-card", "cover-wow-card"]) {
  for (const [tf, want, never] of [["12", /^\d{1,2}\s[AP]M$/, /^\d+h$|\b\d{2}:\d{2}\b(?!\s?[AP]M)/], ["24", /^\d{1,2}h$/, /\d\s?[AP]M/]]) {
    test(`clock · ${card} with time format ${tf}`, async ({ page }) => {
      await openCard(page, { card, lang: "en", tf });
      await tapCard(page);
      const texts = await page.evaluate(() => {
        const out = [];
        const walk = (r) => {
          const tw = document.createTreeWalker(r, NodeFilter.SHOW_TEXT);
          while (tw.nextNode()) if (!["SCRIPT", "STYLE"].includes(tw.currentNode.parentElement?.tagName)) out.push(tw.currentNode.textContent.trim());
          r.querySelectorAll("*").forEach((el) => el.shadowRoot && walk(el.shadowRoot));
        };
        walk(document.body);
        return out.filter(Boolean);
      });
      expect(texts.filter((s) => want.test(s)).length).toBeGreaterThan(2);
      expect(texts.filter((s) => never.test(s))).toEqual([]);
    });
  }
}
