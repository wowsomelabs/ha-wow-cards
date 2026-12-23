/*
 * WOW device · a format per device, the standard of every card with several formats (loaded through
 * `deps: ["device"]`). `layout_phone`, `layout_tablet` and `layout_desktop` win over `layout` on
 * that kind of screen, so the same dashboard shows a row on the phone and the full card on the tablet.
 *
 * globalThis.__wowDevice
 *   kind()                  "phone" (under 600 px), "tablet" (up to 1200 px, or a touch screen) or "desktop".
 *   card(Card)              makes a card class follow it: its _config.layout is already the one for this
 *                           device, and it changes live when the window does. Call it once, before
 *                           customElements.define.
 *   form(form, schema, lang, opts)   puts the schema in an editor's ha-form with the «Layout per
 *                           device» block under its `layout` field, with labels and help. `opts`,
 *                           [value, label] pairs, only for the editors that draw their own picker.
 *   pop(el)                 the short fade of a format change.
 * `npm run lint` (scripts/check-layout.mjs) fails if a card with formats does not use it.
 */
(() => {
  const WI = globalThis.__wowI18n; // from wow-core.js
  const I18N = {
    en: { t: "Layout per device", same: "Same as “Layout”", phone: "Phone", tablet: "Tablet", desktop: "Desktop", h_phone: "Right now you are on: {d}. Phone < 600 px; tablet up to 1200 px or touch screen; desktop beyond that.", h_desktop: "For the height to change too, leave the card size untouched in the Layout tab." },
    es: { t: "Formato por dispositivo", same: "Igual que «Formato»", phone: "Teléfono", tablet: "Tablet", desktop: "Escritorio", h_phone: "Ahora mismo estás en: {d}. Teléfono < 600 px; tablet hasta 1200 px o pantalla táctil; escritorio a partir de ahí.", h_desktop: "Para que el alto cambie también, deja el tamaño de la tarjeta sin tocar en la pestaña Diseño." },
    ca: { t: "Format per dispositiu", same: "Igual que «Format»", phone: "Telèfon", tablet: "Tauleta", desktop: "Escriptori", h_phone: "Ara mateix ets a: {d}. Telèfon < 600 px; tauleta fins a 1200 px o pantalla tàctil; escriptori a partir d'aquí.", h_desktop: "Perquè l'alçada també canviï, deixa la mida de la targeta sense tocar a la pestanya Disseny." },
    de: { t: "Format pro Gerät", same: "Wie „Format“", phone: "Smartphone", tablet: "Tablet", desktop: "Desktop", h_phone: "Gerade bist du auf: {d}. Smartphone < 600 px; Tablet bis 1200 px oder Touchscreen; darüber Desktop.", h_desktop: "Damit sich auch die Höhe ändert, lass die Kartengröße im Tab „Layout“ unverändert." },
    nl: { t: "Indeling per apparaat", same: "Zelfde als ‘Indeling’", phone: "Telefoon", tablet: "Tablet", desktop: "Desktop", h_phone: "Je zit nu op: {d}. Telefoon < 600 px; tablet tot 1200 px of touchscreen; daarboven desktop.", h_desktop: "Laat de kaartgrootte op het tabblad Indeling ongemoeid als ook de hoogte moet meeveranderen." },
    "zh-Hans": { t: "按设备设置布局", same: "与“布局”相同", phone: "手机", tablet: "平板", desktop: "桌面", h_phone: "你当前使用的是：{d}。手机 < 600 px；平板最大 1200 px 或触摸屏；更宽为桌面。", h_desktop: "如需高度也随之变化，请不要在“布局”标签页中更改卡片大小。" },
  };
  const T = (lg, k, v) => WI.t(I18N, lg, k, v);
  const DEV = ["phone", "tablet", "desktop"], KEY = /^layout_(phone|tablet|desktop)$/;
  const media = (q) => { try { return window.matchMedia(q).matches; } catch (e) { return false; } };
  const kind = () => { const w = window.innerWidth || 1200; return w < 600 ? "phone" : w < 1200 || media("(pointer: coarse)") ? "tablet" : "desktop"; };
  const own = (c, d) => { const v = c?.[`layout_${d}`]; return v && v !== "default" ? v : null; };
  const resolve = (c) => { const v = own(c, kind()); return v ? { ...c, layout: v } : c; };

  /* A short fade when the format changes, so it is seen and not abrupt. */
  const pop = (el) => { if (!media("(prefers-reduced-motion: reduce)")) el?.animate?.([{ opacity: 0.35 }, { opacity: 1 }], { duration: 260 }); };

  function card(Card) {
    const P = Card.prototype, sc = P.setConfig, cc = P.connectedCallback, dc = P.disconnectedCallback;
    P.setConfig = function (c) { this.__raw = c; this.__dev = kind(); return sc.call(this, resolve(c)); };
    P.connectedCallback = function () {
      cc?.call(this);
      if (this.__onDev) return;
      const check = () => {
        const c = this.__raw, d = kind(), from = this.__dev;
        this.__dev = d;
        if (!c || d === from || (own(c, d) || c.layout) === (own(c, from) || c.layout)) return;
        this.setConfig(c);
        if (this._hass) this.hass = this._hass;
        pop(this);
      };
      this.__onDev = () => { clearTimeout(this.__devT); this.__devT = setTimeout(check, 150); };
      window.addEventListener("resize", this.__onDev);
      check(); // it may have moved to another screen while it was out of the page
    };
    P.disconnectedCallback = function () {
      window.removeEventListener("resize", this.__onDev);
      clearTimeout(this.__devT);
      this.__onDev = null;
      dc?.call(this);
    };
  }

  function form(f, schema, lg, opts) {
    f.__lg = lg;
    if (!f.__dev) {
      f.__dev = true;
      const label = f.computeLabel, help = f.computeHelper;
      f.computeLabel = (s) => (KEY.test(s.name) ? T(f.__lg, s.name.slice(7)) : label(s));
      f.computeHelper = (s) => (s.name === "layout_phone" ? T(f.__lg, "h_phone", { d: T(f.__lg, kind()) }) : s.name === "layout_desktop" ? T(f.__lg, "h_desktop") : KEY.test(s.name) ? undefined : help(s));
    }
    const has = (x) => x.name === "layout" || !!x.schema?.some(has);
    const at = schema.findIndex(has), find = (x) => (x.name === "layout" ? x : x.schema?.map(find).find(Boolean));
    const list = opts ? opts.map(([value, label]) => ({ value, label })) : at < 0 ? null : find(schema[at]).selector.select.options;
    if (!list) { f.schema = schema; return; }
    const options = [{ value: "default", label: T(lg, "same") }, ...list];
    const block = { type: "expandable", name: "", flatten: true, title: T(lg, "t"), schema: DEV.map((d) => ({ name: `layout_${d}`, selector: { select: { mode: "dropdown", options } } })) };
    f.schema = [...schema.slice(0, at + 1), block, ...schema.slice(at + 1)];
  }

  globalThis.__wowDevice = { v: 1, kind, card, form, pop };
})();
