/*
 * WOW Cards · cargador
 *
 * Este es el único archivo que Home Assistant carga al abrir un panel. Pesa unos
 * pocos KB: apunta las tarjetas en el selector y, cuando un panel pide una tarjeta
 * WOW, descarga solo el archivo que la contiene (y lo que ese archivo necesita).
 * Un panel con una tarjeta del tiempo no descarga la alarma ni las persianas.
 *
 * Cómo se entera: Home Assistant, cuando una tarjeta aún no existe, espera a que
 * se defina con customElements.whenDefined(). Ese es el aviso que usamos. Es el
 * mismo camino que siguen las tarjetas que meten otras tarjetas dentro
 * (pilas, card-mod, ventanas emergentes de browser_mod...).
 *
 * Si alguna configuración rara no pasa por ahí, usa wow-cards-all.js como
 * recurso en lugar de este archivo: carga todas las tarjetas de golpe.
 *
 * Generado por scripts/build.mjs: no lo edites en dist/, edita src/loader/.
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

  /* Selector de tarjetas: todas visibles desde el principio, sin duplicados
     cuando cada archivo vuelve a apuntarse al cargarse. */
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

  const load = (id) => {
    if (state.loaded.has(id)) return Promise.resolve();
    if (state.loading.has(id)) return state.loading.get(id);
    const chunk = MANIFEST.chunks[id];
    const p = (async () => {
      for (const dep of chunk.deps) await load(dep);
      const url = new URL(chunk.file, base).href;
      try {
        // eslint-disable-next-line no-unsanitized/method -- la URL sale del manifiesto del build, no de datos de usuario
        await import(url);
      } catch (err) {
        // Un segundo intento salta la caché: suele bastar tras una actualización a medias.
        try {
          // eslint-disable-next-line no-unsanitized/method -- misma URL del manifiesto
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

  /* Las propias tarjetas también esperan a otras (energy espera a climate y weather
     para añadirles el tema claro). Esas esperas no son «el panel necesita esta
     tarjeta», así que se ignoran: se reconocen porque vienen de uno de nuestros archivos. */
  const OURS = /\/wow-[a-z]+\.[0-9a-f]{10}\.js/;
  const wd = customElements.whenDefined.bind(customElements);
  customElements.whenDefined = function (name) {
    const id = typeof name === "string" && !customElements.get(name) ? TAG_TO_ID.get(name) : undefined;
    if (id && !OURS.test(new Error().stack || "")) load(id);
    return wd(name);
  };

  /* Si un archivo no llega (sin conexión, actualización a medias), la tarjeta lo
     dice en lenguaje humano en lugar de quedarse en blanco. */
  function showLoadError(chunk, err) {
    console.warn(`WOW Cards: no se pudo cargar ${chunk.file}`, err);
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
          t.textContent = "Esta tarjeta no ha podido cargarse";
          const p = document.createElement("div");
          p.style.cssText = "opacity:.75;margin-top:4px";
          p.textContent = "Suele pasar justo después de actualizar. Recarga la página; en la app: Ajustes de la app → Depuración → Restablecer caché del frontend.";
          box.append(t, p);
          r.append(box);
        }
      });
    }
  }

  /* Home Assistant empieza a pintar el panel ANTES de que este archivo termine de
     llegar, así que sus primeras peticiones de tarjetas no las vemos. Por eso, al
     arrancar y cada vez que se cambia de panel, leemos la configuración del panel
     abierto y cargamos las tarjetas WOW que usa. Las que se quedaron esperando se
     montan solas en cuanto llegan. */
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
      // Panel generado automáticamente o sin permiso: no pasa nada, quedan las otras vías.
    }
  };
  prefetch();
  window.addEventListener("location-changed", () => setTimeout(prefetch, 0));

  console.info(`%c WOW CARDS %c v${VERSION} · ${MANIFEST.cards.length} tarjetas `, "background:#FF7A00;color:#fff;border-radius:3px 0 0 3px;padding:2px 4px", "background:#0f172a;color:#fff;border-radius:0 3px 3px 0;padding:2px 4px");
}
