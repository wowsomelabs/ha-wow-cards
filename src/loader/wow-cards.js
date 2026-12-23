/*
 * WOW Cards loader
 *
 * The only resource Home Assistant loads when a dashboard opens. It is a few KB:
 * it registers every card in the card picker and, when a dashboard requests a WOW
 * card, downloads only the chunk that defines it (plus that chunk's deps).
 *
 * Detection relies on customElements.whenDefined(): Home Assistant calls it for
 * card types that are not defined yet, as do nesting cards (stacks, card-mod,
 * browser_mod popups, etc.).
 *
 * For setups that bypass that path, use wow-cards-all.js as the resource instead;
 * it loads every card up front.
 *
 * Built by scripts/build.mjs: edit src/loader/, never dist/.
 */
/* global __WOW_MANIFEST__ */
const VERSION = "__WOW_VERSION__";
const MANIFEST = __WOW_MANIFEST__;

const g = globalThis;
if (!g.__wowLoader) {
  g.__wowLoader = { version: VERSION, loaded: new Set(), loading: new Map() };
  const state = g.__wowLoader;
  const base = new URL(".", import.meta.url);
  const TAG_TO_ID = new Map();
  for (const [id, chunk] of Object.entries(MANIFEST.chunks)) for (const t of chunk.tags) TAG_TO_ID.set(t, id);

  /* Card picker: list every card up front and merge, rather than duplicate,
     the entries each chunk re-registers when it loads. */
  const list = Array.isArray(window.customCards) ? window.customCards : [];
  const push = Array.prototype.push;
  Object.defineProperty(list, "push", {
    configurable: true,
    writable: true,
    value(...items) {
      for (const item of items) {
        const prev = item && this.find((c) => c && c.type === item.type);
        if (prev) Object.assign(prev, item);
        else push.call(this, item);
      }
      return this.length;
    },
  });
  window.customCards = list;
  list.push(...MANIFEST.cards.map((c) => ({ preview: true, documentationURL: MANIFEST.docs + c.type, ...c })));
  /* Badge picker: the same, for the badges of views and section headings */
  const blist = Array.isArray(window.customBadges) ? window.customBadges : [];
  Object.defineProperty(blist, "push", { configurable: true, writable: true, value: list.push });
  window.customBadges = blist;
  blist.push(...(MANIFEST.badges || []).map((c) => ({ preview: true, documentationURL: MANIFEST.docs + c.type, ...c })));

  const load = (id) => {
    if (state.loaded.has(id)) return Promise.resolve();
    if (state.loading.has(id)) return state.loading.get(id);
    const chunk = MANIFEST.chunks[id];
    const p = (async () => {
      for (const dep of chunk.deps) await load(dep);
      const url = new URL(chunk.file, base).href;
      try {
        // eslint-disable-next-line no-unsanitized/method -- URL comes from the build manifest, not from user data
        await import(url);
      } catch (err) {
        // Retry once with a cache-busting query; this usually recovers from a partial update.
        try {
          // eslint-disable-next-line no-unsanitized/method -- same manifest URL
          await import(url + "?retry=" + Date.now());
        } catch (err2) {
          state.loading.delete(id);
          showLoadError(chunk, err2);
          throw err2;
        }
      }
      state.loaded.add(id);
    })();
    state.loading.set(id, p);
    p.catch(() => {});
    return p;
  };
  state.load = load;
  state.loadAll = () => Promise.all(Object.keys(MANIFEST.chunks).map(load));

  /* Cards in this collection also wait on each other (energy waits for climate and
     weather to apply the light theme). Those calls do not mean the dashboard needs
     the card, so calls originating from one of our own chunks are ignored. */
  const OURS = /\/wow-[a-z]+\.[0-9a-f]{10}\.js/;
  const wd = customElements.whenDefined.bind(customElements);
  customElements.whenDefined = function (name) {
    const id = typeof name === "string" && !customElements.get(name) ? TAG_TO_ID.get(name) : undefined;
    if (id && !OURS.test(new Error().stack || "")) load(id);
    return wd(name);
  };

  /* If a chunk fails to load (offline, partial update), define placeholder cards
     that show a readable error instead of an empty slot, in the user's language. */
  const LOAD_ERR = {
    en: ["This card could not be loaded", "This usually happens right after an update. Reload the page; in the app: App settings → Debugging → Reset frontend cache."],
    es: ["Esta tarjeta no ha podido cargarse", "Suele pasar justo después de actualizar. Recarga la página; en la app: Ajustes de la app → Depuración → Restablecer caché del frontend."],
    ca: ["Aquesta targeta no s'ha pogut carregar", "Sol passar just després d'actualitzar. Torna a carregar la pàgina; a l'app: Configuració de l'app → Depuració → Restableix la memòria cau del frontend."],
  };
  function showLoadError(chunk, err) {
    console.warn(`WOW Cards: ${chunk.file} could not be loaded`, err);
    const hass = document.querySelector("home-assistant")?.hass;
    const lang = String(hass?.locale?.language || hass?.language || navigator.language || "en").slice(0, 2).toLowerCase();
    const [title, help] = LOAD_ERR[lang] || LOAD_ERR.en;
    for (const tag of chunk.tags) {
      if (customElements.get(tag) || !MANIFEST.cards.some((c) => c.type === tag)) continue;
      customElements.define(tag, class extends HTMLElement {
        setConfig() {}
        set hass(_) {}
        getCardSize() { return 2; }
        connectedCallback() {
          if (this.shadowRoot) return;
          const r = this.attachShadow({ mode: "open" });
          const box = document.createElement("ha-card");
          box.style.cssText = "display:block;padding:16px;line-height:1.45";
          const t = document.createElement("strong");
          t.textContent = title;
          const p = document.createElement("div");
          p.style.cssText = "opacity:.75;margin-top:4px";
          p.textContent = help;
          box.append(t, p);
          r.append(box);
        }
      });
    }
  }

  /* Home Assistant starts rendering the dashboard BEFORE this file finishes loading,
     so its first card requests are missed. To compensate, on startup and on every
     dashboard change, read the open dashboard's config and load the WOW cards it
     uses. Cards already waiting are upgraded as soon as their chunk arrives. */
  const TYPE_RE = /"type"\s*:\s*"custom:([a-z0-9-]+)"/g;
  const seenPanels = new Set();
  const prefetch = async () => {
    try {
      let ha = null;
      for (let i = 0; i < 40 && !(ha = document.querySelector("home-assistant"))?.hass; i++) await new Promise((r) => setTimeout(r, 250));
      const hass = ha?.hass;
      const panel = hass?.panelUrl;
      if (!hass || !panel || seenPanels.has(panel) || hass.panels?.[panel]?.component_name !== "lovelace") return;
      seenPanels.add(panel);
      const cfg = await hass.callWS({ type: "lovelace/config", url_path: panel === "lovelace" ? null : panel });
      for (const m of JSON.stringify(cfg).matchAll(TYPE_RE)) {
        const id = TAG_TO_ID.get(m[1]);
        if (id) load(id).catch(() => {});
      }
    } catch (e) {
      // Auto-generated dashboard or no permission: the other loading paths still apply.
    }
  };
  prefetch();
  window.addEventListener("location-changed", () => setTimeout(prefetch, 0));

  console.info(`%c WOW CARDS %c v${VERSION} · ${MANIFEST.cards.length} cards `, "background:#FF7A00;color:#fff;border-radius:3px 0 0 3px;padding:2px 4px", "background:#0f172a;color:#fff;border-radius:0 3px 3px 0;padding:2px 4px");
}
