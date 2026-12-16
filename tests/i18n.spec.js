import { test, expect } from "@playwright/test";
import { ALL_CARDS, openCard, known } from "./helpers.js";

/*
 * Every card speaks the user's language: rendered in English, neither the card, its fullscreen
 * view nor its editor may show Spanish text. Visible text, aria-label, title and placeholder are
 * collected through every shadow root, plus the labels, helpers and options of the editor form.
 */
const SPANISH = /[áéíóúñ¿¡]|\b(de|del|la|las|los|el|en|con|sin|para|por|hace|hoy|ayer|desde|abierta|cerrada|toca|mant[eé]n|pulsado|ninguna|aperturas?|veces)\b/i; // lang-allow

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

for (const { type } of ALL_CARDS) {
  test(`${type} · English`, async ({ page }) => {
    known(test, `i18n:en:${type}`);
    await openCard(page, { card: type, lang: process.env.I18N_LANG || "en" });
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

    const all = [...new Set([...card, ...dialog, ...editor, ...editorDom])];
    // Language names in the language selector are written in their own language on purpose.
    const OWN_NAMES = ["Español", "Català"]; // lang-allow
    const spanish = all.filter((t) => !OWN_NAMES.includes(t) && SPANISH.test(t.replace(/Living room/g, "")));
    expect(spanish, "Spanish text in the English card").toEqual([]);
  });
}
