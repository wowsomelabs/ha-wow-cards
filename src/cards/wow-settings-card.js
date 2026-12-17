/*
 * WOW Cards settings for Home Assistant
 *   custom:wow-settings-card
 *
 * One place for the settings every card shares, in two levels: the home (Home Assistant's
 * system store, the same on every device; only admins change it) and this device (this
 * browser). A card's own option still wins over both. The levels live in wow-core.js
 * (globalThis.__wowSettings); this card only shows and changes them.
 *
 * It also offers to create the «WOW Cards» dashboard in the sidebar, with this card and the
 * migrator, so the settings are always one tap away.
 *
 * type: custom:wow-settings-card
 */
(() => {
const WI = globalThis.__wowI18n, WS = globalThis.__wowSettings; // from wow-core.js (deps: ["core"])
const VERSION = "1.0.0";
const DASH = "wow-cards";
const SECTIONS = ["home", "device"];

const I18N = {
  en: {
    title: "WOW Cards settings", card_desc: "Settings for every WOW card: for the whole home and for this device.",
    st_load: "Loading the settings…", st_home: "Home settings reach every device at once.",
    st_local: "This Home Assistant is older than 2025.12, so home settings are kept in this browser only. Update it to share them.",
    h_home: "Home", h_device: "This device", anim: "Animations",
    anim_home_d: "For every card, except those with their own setting.",
    anim_dev_d: "In this browser only. Handy on an old or slow tablet.",
    anim_dev_now: "Now {v}, as the home.",
    on: "On", off: "Off", inherit: "As the home",
    not_admin: "Only an administrator can change the home settings. Those of this device are yours.",
    reduce: "This device asks to reduce motion, and the cards always respect it.",
    saved_home: "Saved. It is already on all your devices.", saved_local: "Saved in this browser.", saved_dev: "Saved on this device.",
    err_save: "It could not be saved. Try again.",
    dash_t: "Keep it at hand", dash_d: "Create the WOW Cards dashboard in the sidebar, with these settings and the migrator.",
    dash_btn: "Create the dashboard", dash_busy: "Creating…", dash_ok: "It is in the sidebar.", dash_open: "Open", dash_err: "The dashboard could not be created. Try again.",
    dash_view: "Settings", close: "Close",
    link: "Settings for every card at once: animations and more.", link_btn: "WOW Cards settings",
  },
  es: {
    title: "Ajustes de WOW Cards", card_desc: "Ajustes para todas las tarjetas WOW: de toda la casa y de este dispositivo.",
    st_load: "Cargando los ajustes…", st_home: "Los ajustes de la casa llegan al momento a todos tus dispositivos.",
    st_local: "Este Home Assistant es anterior a la 2025.12, así que los ajustes de la casa solo se guardan en este navegador. Actualízalo para compartirlos.",
    h_home: "Casa", h_device: "Este dispositivo", anim: "Animaciones",
    anim_home_d: "Para todas las tarjetas, salvo las que tengan su propio ajuste.",
    anim_dev_d: "Solo en este navegador. Útil en una tablet antigua o lenta.",
    anim_dev_now: "Ahora {v}, como la casa.",
    on: "Activadas", off: "Desactivadas", inherit: "Como la casa",
    not_admin: "Solo un administrador puede cambiar los ajustes de la casa. Los de este dispositivo son tuyos.",
    reduce: "Este dispositivo pide reducir el movimiento, y las tarjetas lo respetan siempre.",
    saved_home: "Guardado. Ya está en todos tus dispositivos.", saved_local: "Guardado en este navegador.", saved_dev: "Guardado en este dispositivo.",
    err_save: "No se ha podido guardar. Inténtalo de nuevo.",
    dash_t: "Tenlo siempre a mano", dash_d: "Crea el panel WOW Cards en la barra lateral, con estos ajustes y el migrador.",
    dash_btn: "Crear el panel", dash_busy: "Creando…", dash_ok: "Ya está en la barra lateral.", dash_open: "Abrir", dash_err: "No se ha podido crear el panel. Inténtalo de nuevo.",
    dash_view: "Ajustes", close: "Cerrar",
    link: "Ajustes para todas las tarjetas a la vez: animaciones y más.", link_btn: "Ajustes de WOW Cards",
  },
  ca: {
    title: "Ajustos de WOW Cards", card_desc: "Ajustos per a totes les targetes WOW: de tota la casa i d'aquest dispositiu.",
    st_load: "Carregant els ajustos…", st_home: "Els ajustos de la casa arriben a l'instant a tots els teus dispositius.",
    st_local: "Aquest Home Assistant és anterior a la 2025.12, així que els ajustos de la casa només es desen en aquest navegador. Actualitza'l i es compartiran entre tots els dispositius.",
    h_home: "Casa", h_device: "Aquest dispositiu", anim: "Animacions",
    anim_home_d: "Per a totes les targetes, excepte les que tinguin el seu propi ajust.",
    anim_dev_d: "Només en aquest navegador. Útil en una tauleta antiga o lenta.",
    anim_dev_now: "Ara {v}, com la casa.",
    on: "Activades", off: "Desactivades", inherit: "Com la casa",
    not_admin: "Només un administrador pot canviar els ajustos de la casa. Els d'aquest dispositiu són teus.",
    reduce: "Aquest dispositiu demana reduir el moviment, i les targetes ho respecten sempre.",
    saved_home: "Desat. Ja és a tots els teus dispositius.", saved_local: "Desat en aquest navegador.", saved_dev: "Desat en aquest dispositiu.",
    err_save: "No s'ha pogut desar. Torna-ho a provar.",
    dash_t: "Tingues-ho sempre a mà", dash_d: "Crea el tauler WOW Cards a la barra lateral, amb aquests ajustos i el migrador.",
    dash_btn: "Crear el tauler", dash_busy: "Creant…", dash_ok: "Ja és a la barra lateral.", dash_open: "Obre", dash_err: "No s'ha pogut crear el tauler. Torna-ho a provar.",
    dash_view: "Ajustos", close: "Tanca",
    link: "Ajustos per a totes les targetes alhora: animacions i més.", link_btn: "Ajustos de WOW Cards",
  },
};
const T = (lg, k, v) => WI.t(I18N, lg, k, v);

const CSS = `
:host{display:block}
ha-card{display:block;position:relative;overflow:hidden;isolation:isolate;padding:16px;border-radius:var(--ha-card-border-radius,12px);background:#14161c;border:1px solid rgba(255,255,255,.07);color:#fff;font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased;--rgb:255,194,61;--ink:255,255,255;--bg2:rgba(255,255,255,.045);--ln:rgba(255,255,255,.08);--mut:rgba(255,255,255,.66);--ok:74,222,128;--warn:251,146,60}
ha-card.lt{background:#fff;border-color:rgba(15,23,42,.08);color:#1b1f2a;--ink:15,23,42;--bg2:rgba(15,23,42,.035);--ln:rgba(15,23,42,.1);--mut:rgba(15,23,42,.66);--ok:21,128,61;--warn:180,83,9;box-shadow:var(--ha-card-box-shadow,0 1px 3px rgba(15,23,42,.06))}
.glow{position:absolute;inset:-30% -10% auto auto;width:70%;height:90%;background:radial-gradient(closest-side,rgba(var(--rgb),.32),transparent);opacity:.5;z-index:-1;pointer-events:none}
.lt .glow{opacity:.3}
svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;flex:none}
.hd{display:flex;align-items:center;gap:12px}
.bdg{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:rgba(var(--rgb),.16);color:rgb(var(--rgb));flex:none}
.lt .bdg{color:#a86b00}
.bdg svg{width:22px;height:22px}
h2{font-size:17px;font-weight:600;letter-spacing:-.01em;margin:0}
.st{font-size:13px;color:var(--mut);margin:2px 0 0;line-height:1.4}
.note{display:flex;gap:10px;align-items:flex-start;margin-top:14px;padding:10px 12px;border-radius:12px;font-size:13px;line-height:1.45;background:rgba(var(--warn),.12);color:rgb(var(--ink))}
.note svg{color:rgb(var(--warn));margin-top:1px}
.note.info{background:var(--bg2)}
.note.info svg{color:var(--mut)}
section{margin-top:18px}
h3{font-size:11.5px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;color:var(--mut);margin:0 0 8px}
.row{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px;border-radius:14px;background:var(--bg2);border:1px solid var(--ln)}
.lbl{flex:1 1 180px;min-width:0}
.lbl b{display:block;font-size:14.5px;font-weight:600}
.lbl small{display:block;font-size:12.5px;color:var(--mut);margin-top:2px;line-height:1.4}
.seg{display:inline-flex;padding:3px;border-radius:12px;background:rgba(var(--ink),.06);flex:none;max-width:100%;flex-wrap:wrap}
.seg button{all:unset;box-sizing:border-box;cursor:pointer;padding:7px 12px;min-height:32px;border-radius:9px;font-size:13px;font-weight:500;color:var(--mut);transition:background .2s,color .2s,transform .15s;-webkit-tap-highlight-color:transparent}
.seg button:hover{color:rgb(var(--ink))}
.seg button:active{transform:scale(.96)}
.seg button[aria-checked="true"]{background:rgb(var(--rgb));color:#16130a;font-weight:600}
.seg button:focus-visible,.btn:focus-visible,a.btn:focus-visible{outline:2px solid rgb(var(--rgb));outline-offset:2px}
.seg[aria-disabled="true"] button{cursor:default;pointer-events:none}
.seg[aria-disabled="true"] button[aria-checked="true"]{background:rgba(var(--ink),.16);color:rgb(var(--ink))}
.msg{min-height:20px;margin-top:12px;font-size:13px;display:flex;align-items:center;gap:6px;color:rgb(var(--ok));opacity:0;transition:opacity .25s}
.msg.on{opacity:1}
.msg.err{color:rgb(var(--warn))}
.dash{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:18px;padding:12px;border-radius:14px;border:1px dashed var(--ln)}
.dash .lbl b{font-size:14px}
.btn{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:9px 14px;border-radius:12px;font-size:14px;font-weight:600;background:rgb(var(--rgb));color:#16130a;transition:transform .15s,opacity .2s;-webkit-tap-highlight-color:transparent;white-space:nowrap}
.btn:active{transform:scale(.96)}
.btn.sec{background:rgba(var(--ink),.08);color:rgb(var(--ink))}
.btn[aria-disabled="true"]{opacity:.55;pointer-events:none}
.x{all:unset;box-sizing:border-box;cursor:pointer;margin-left:auto;align-self:flex-start;width:36px;height:36px;border-radius:10px;display:grid;place-items:center;color:var(--mut);transition:background .2s,color .2s}
.x:hover{background:rgba(var(--ink),.08);color:rgb(var(--ink))}
.x:focus-visible{outline:2px solid rgb(var(--rgb));outline-offset:2px}
@media (max-width:600px){:host([dialog]) ha-card{min-height:100dvh;border-radius:0;border:none}}
[hidden]{display:none!important}
.noanim *{transition:none!important}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
`;

/* Icons as path data, drawn with DOM calls so no markup is parsed. */
const ICONS = {
  gear: ["M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"],
  check: ["M20 6 9 17l-5-5"],
  info: ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", "M12 16v-4", "M12 8h.01"],
  alert: ["M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z", "M12 9v4", "M12 17h.01"],
  side: ["M3 3h18v18H3z", "M9 3v18"],
  x: ["M18 6 6 18", "M6 6l12 12"],
};
const NS = "http://www.w3.org/2000/svg";
const icon = (n) => {
  const s = document.createElementNS(NS, "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("aria-hidden", "true");
  for (const d of ICONS[n]) { const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); s.appendChild(p); }
  return s;
};
/* h("div.cls", { attr }, ...children): small DOM builder; text children become text nodes. */
const h = (tag, attrs, ...kids) => {
  const [name, ...cls] = tag.split(".");
  const el = document.createElement(name);
  if (cls.length) el.className = cls.join(" ");
  for (const [k, v] of Object.entries(attrs || {})) if (v !== undefined && v !== null && v !== false) el.setAttribute(k, v === true ? "" : v);
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) el.append(k);
  return el;
};

function isDark(hass, cfg) {
  if (cfg?.theme === "dark") return true;
  if (cfg?.theme === "light") return false;
  const d = hass?.themes?.darkMode;
  if (typeof d === "boolean") return d;
  try { return window.matchMedia("(prefers-color-scheme: dark)").matches; } catch (e) { return true; }
}
const reduceMotion = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
let seq = 0;

/* The settings over any page: a modal dialog (top layer, so it also covers an open card editor). */
const DLG_CSS = `
dialog.wow-settings-dlg{border:none;padding:0;margin:auto;background:transparent;width:min(560px,calc(100vw - 32px));max-width:none;max-height:calc(100dvh - 32px);overflow:auto;border-radius:var(--ha-card-border-radius,12px);overscroll-behavior:contain}
dialog.wow-settings-dlg:focus{outline:none}
dialog.wow-settings-dlg::backdrop{background:rgba(0,0,0,.55)}
dialog.wow-settings-dlg[open]{animation:wow-settings-in .22s cubic-bezier(.2,.8,.2,1)}
@keyframes wow-settings-in{from{opacity:0;transform:translateY(12px) scale(.98)}}
@media (max-width:600px){dialog.wow-settings-dlg{width:100vw;height:100dvh;max-height:100dvh;margin:0;border-radius:0}}
@media (prefers-reduced-motion:reduce){dialog.wow-settings-dlg[open]{animation:none}}
`;
const deepActive = () => { let a = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement; return a; };
const haHass = () => document.querySelector("home-assistant")?.hass;

class WowSettingsCard extends HTMLElement {
  static getStubConfig() { return {}; }
  /* Opens the settings over the current page; `section` scrolls to one of them ("home", "device"). */
  static open(hass, section) {
    hass = hass || haHass();
    if (!hass) return null;
    if (!document.getElementById("wow-settings-css")) {
      const st = document.createElement("style");
      st.id = "wow-settings-css";
      st.textContent = DLG_CSS;
      document.head.append(st);
    }
    document.querySelector("dialog.wow-settings-dlg")?.close();
    const back = deepActive(), d = document.createElement("dialog"), card = document.createElement("wow-settings-card");
    d.className = "wow-settings-dlg";
    d.setAttribute("aria-label", T(WI.lang(hass, {}), "title"));
    card.setConfig({ dialog: true, section });
    card._close = () => d.close();
    card.hass = hass;
    d.append(card);
    d.addEventListener("click", (e) => { if (e.target === d) d.close(); }); // the backdrop
    // Esc closes ours, not a Home Assistant dialog underneath (which may also be listening).
    d.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); d.close(); } });
    d.addEventListener("close", () => { d.remove(); back?.focus?.(); });
    document.body.append(d);
    d.showModal();
    // After the frame: a Home Assistant dialog underneath may pull the focus back to itself first.
    const focusX = () => card.shadowRoot?.querySelector(".x")?.focus();
    focusX();
    requestAnimationFrame(focusX);
    return d;
  }
  /* A line at the top of a card editor that opens the settings: where people already are. */
  static edLink(ed) {
    const root = ed?.shadowRoot || ed;
    if (!root) return;
    const hass = ed._hass || ed.hass, lg = WI.lang(hass, ed._config);
    let box = [...root.children].find((c) => c.classList?.contains("wow-set-link"));
    if (box?.dataset.lg === lg) return;
    box?.remove();
    const btn = h("button", { type: "button", style: "background:none;border:none;padding:6px 4px;font:inherit;font-weight:600;color:var(--primary-color);cursor:pointer;white-space:nowrap;border-radius:8px" }, T(lg, "link_btn"));
    btn.addEventListener("click", () => WowSettingsCard.open(ed._hass || ed.hass));
    box = h("div.wow-set-link", { "data-lg": lg, style: "display:flex;align-items:center;flex-wrap:wrap;gap:4px 12px;padding:8px 12px;margin:0 0 16px;border-radius:12px;font-size:13px;line-height:1.4;color:var(--secondary-text-color);background:rgba(var(--rgb-primary-color,3,169,244),.08)" },
      h("span", { style: "flex:1 1 200px" }, T(lg, "link")), btn);
    root.prepend(box);
  }
  setConfig(c) {
    this._config = { ...(c || {}) };
    if (this._built) this._build();
  }
  getCardSize() { return 6; }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }
  set hass(hs) {
    WS.hass(hs);
    const first = !this._hass, lg = this._hass && this._tl;
    this._hass = hs;
    if (first || lg !== this._tl) this._build();
    else this._update(); // cheap when nothing it shows has changed
    if (first) this._checkDash();
  }
  get hass() { return this._hass; }
  get _tl() { return WI.lang(this._hass, this._config); }
  _t(k, v) { return T(this._tl, k, v); }
  get _admin() { return !!this._hass?.user?.is_admin; }

  connectedCallback() {
    this._off = WS.on(() => this._update(true));
    if (this._hass && !this._built) this._build();
  }
  disconnectedCallback() {
    this._off?.();
    this._off = null;
    clearTimeout(this._msgT);
  }

  /* A radio group: one tab stop, arrows move and choose, as in native radios. */
  _seg(label, opts, onPick) {
    const g = h("div.seg", { role: "radiogroup", "aria-labelledby": label });
    const btns = opts.map(([v, txt]) => {
      const b = h("button", { type: "button", role: "radio", "data-v": v, "aria-checked": "false", tabindex: "-1" }, txt);
      b.addEventListener("click", () => { if (g.getAttribute("aria-disabled") !== "true" && b.getAttribute("aria-checked") !== "true") onPick(v); });
      return b;
    });
    g.addEventListener("keydown", (e) => {
      const i = btns.indexOf(e.target);
      if (i < 0) return;
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      const n = btns[(i + d + btns.length) % btns.length];
      n.focus();
      n.click();
    });
    g.append(...btns);
    return g;
  }
  _setSeg(g, v, disabled) {
    if (!g) return;
    if (disabled) g.setAttribute("aria-disabled", "true");
    else g.removeAttribute("aria-disabled");
    for (const b of g.children) {
      const on = b.dataset.v === v;
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on && !disabled ? 0 : -1;
    }
  }

  _build() {
    if (!this._hass || !this._config) return;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const id = `ws${++seq}`, t = (k, v) => this._t(k, v);
    const e = (this._el = {});
    e.st = h("p.st", { id: `${id}-st` });
    e.x = h("button.x", { type: "button", "aria-label": t("close"), title: t("close") }, icon("x"));
    e.x.addEventListener("click", () => this._close?.());
    e.local = h("div.note", { role: "status", hidden: true }, icon("alert"), h("span", null, t("st_local")));
    e.admin = h("div.note.info", { hidden: true }, icon("info"), h("span", null, t("not_admin")));
    e.home = this._seg(`${id}-ha`, [["on", t("on")], ["off", t("off")]], (v) => this._save("home", v === "on"));
    e.dev = this._seg(`${id}-da`, [["auto", t("inherit")], ["on", t("on")], ["off", t("off")]], (v) => this._save("device", v === "auto" ? undefined : v === "on"));
    e.devNow = h("small", { id: `${id}-dn` });
    e.reduce = h("div.note.info", { hidden: !reduceMotion() }, icon("info"), h("span", null, t("reduce")));
    e.msg = h("div.msg", { role: "status", "aria-live": "polite" });
    e.dashBtn = h("button.btn", { type: "button" }, t("dash_btn"));
    e.dashBtn.addEventListener("click", () => this._createDash());
    e.dashOpen = h("a.btn.sec", { href: `/${DASH}/settings`, hidden: true }, t("dash_open"));
    e.dashOpen.addEventListener("click", (ev) => {
      // Navigate inside the Home Assistant app instead of reloading the page.
      ev.preventDefault();
      this._close?.();
      history.pushState(null, "", e.dashOpen.getAttribute("href"));
      window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
    });
    e.dashD = h("small", null, t("dash_d"));
    e.dash = h("div.dash", { hidden: true }, h("span.bdg", null, icon("side")), h("div.lbl", null, h("b", null, t("dash_t")), e.dashD), e.dashBtn, e.dashOpen);
    e.card = h("ha-card", { lang: this._tl, "aria-labelledby": `${id}-t` },
      h("div.glow", { "aria-hidden": "true" }),
      h("div.hd", null, h("span.bdg", null, icon("gear")), h("div", null, h("h2", { id: `${id}-t` }, t("title")), e.st), this._config.dialog && e.x),
      e.local,
      h("section", { "aria-labelledby": `${id}-hh`, "data-sec": "home" },
        h("h3", { id: `${id}-hh` }, t("h_home")),
        h("div.row", null, h("div.lbl", null, h("b", { id: `${id}-ha` }, t("anim")), h("small", null, t("anim_home_d"))), e.home),
        e.admin),
      h("section", { "aria-labelledby": `${id}-dh`, "data-sec": "device" },
        h("h3", { id: `${id}-dh` }, t("h_device")),
        h("div.row", null, h("div.lbl", null, h("b", { id: `${id}-da` }, t("anim")), h("small", null, t("anim_dev_d")), e.devNow), e.dev),
        e.reduce),
      e.msg,
      e.dash);
    const style = document.createElement("style");
    style.textContent = CSS;
    this.shadowRoot.replaceChildren(style, e.card);
    this._built = true;
    this._update(true);
    this.toggleAttribute("dialog", !!this._config.dialog);
    const sec = SECTIONS.includes(this._config.section) && this.shadowRoot.querySelector(`[data-sec="${this._config.section}"]`);
    if (sec) requestAnimationFrame(() => sec.scrollIntoView({ block: "start", behavior: reduceMotion() ? "auto" : "smooth" }));
    this._paintDash();
  }

  _update(force) {
    const e = this._el;
    if (!e || !this._hass) return;
    // Home Assistant sends a new hass on every state change in the house: repaint only for what this card shows.
    const key = [isDark(this._hass, this._config), this._admin, WS.status, JSON.stringify(WS.home), JSON.stringify(WS.device), this._dash].join("|");
    if (!force && key === this._key) return;
    this._key = key;
    e.card.classList.toggle("lt", !isDark(this._hass, this._config));
    e.card.classList.toggle("noanim", WS.resolve("animations", undefined, true) === false);
    const st = WS.status;
    e.st.textContent = this._t(st === "loading" ? "st_load" : "st_home");
    e.local.hidden = st !== "local";
    e.admin.hidden = this._admin || st === "local";
    const homeOn = WS.home?.animations !== false;
    // Without the system store the home level is this browser's, so anyone may change it.
    this._setSeg(e.home, homeOn ? "on" : "off", st === "loading" || (!this._admin && st !== "local"));
    const dv = WS.device.animations;
    this._setSeg(e.dev, dv === true ? "on" : dv === false ? "off" : "auto", false);
    e.devNow.textContent = dv === undefined ? this._t("anim_dev_now", { v: this._t(homeOn ? "on" : "off").toLowerCase() }) : "";
    e.devNow.hidden = dv !== undefined;
    this._paintDash();
  }

  async _save(level, value) {
    try {
      if (level === "home") await WS.setHome(this._hass, { animations: value });
      else WS.setDevice({ animations: value });
      this._msg(level === "device" ? "saved_dev" : WS.status === "local" ? "saved_local" : "saved_home");
    } catch (err) {
      this._msg("err_save", true);
      this._update();
    }
  }
  _msg(k, err) {
    const m = this._el?.msg;
    if (!m) return;
    m.replaceChildren(icon(err ? "alert" : "check"), h("span", null, this._t(k)));
    m.classList.toggle("err", !!err);
    m.classList.add("on");
    clearTimeout(this._msgT);
    if (!err) this._msgT = setTimeout(() => m.classList.remove("on"), 4000);
  }

  /* ---------- the «WOW Cards» dashboard ---------- */
  get _inDash() { return location.pathname.split("/")[1] === DASH; }
  async _checkDash() {
    if (!this._admin || this._inDash) { this._dash = "hide"; this._paintDash(); return; }
    try {
      const list = await this._hass.callWS({ type: "lovelace/dashboards/list" });
      this._dash = (list || []).some((d) => d.url_path === DASH) ? "ok" : "none";
    } catch (e) { this._dash = "hide"; }
    this._paintDash();
  }
  _paintDash() {
    const e = this._el;
    if (!e) return;
    const s = this._dash || "hide";
    e.dash.hidden = s === "hide" || !this._admin;
    e.dashBtn.hidden = s === "ok";
    e.dashOpen.hidden = s !== "ok";
    e.dashD.textContent = this._t(s === "ok" ? "dash_ok" : s === "err" ? "dash_err" : "dash_d");
    e.dashBtn.textContent = this._t(s === "busy" ? "dash_busy" : "dash_btn");
    if (s === "busy") e.dashBtn.setAttribute("aria-disabled", "true");
    else e.dashBtn.removeAttribute("aria-disabled");
  }
  async _createDash() {
    if (this._dash === "busy") return;
    this._dash = "busy";
    this._paintDash();
    const hs = this._hass;
    try {
      try {
        await hs.callWS({ type: "lovelace/dashboards/create", url_path: DASH, title: "WOW Cards", icon: "mdi:creation", mode: "storage", show_in_sidebar: true, require_admin: false });
      } catch (err) {
        // Already there (created from another device): fill it only if it is still empty.
        const cur = await hs.callWS({ type: "lovelace/config", url_path: DASH, force: false }).catch(() => null);
        if (cur?.views?.length) { this._dash = "ok"; this._paintDash(); return; }
      }
      await hs.callWS({ type: "lovelace/config/save", url_path: DASH, config: { title: "WOW Cards", views: [{
        title: this._t("dash_view"), path: "settings", icon: "mdi:cog", type: "sections", max_columns: 2,
        sections: [
          { type: "grid", cards: [{ type: "custom:wow-settings-card", grid_options: { columns: 12 } }] },
          { type: "grid", cards: [{ type: "custom:wow-migrator-card", grid_options: { columns: 12 } }] },
        ],
      }] } });
      this._dash = "ok";
    } catch (err) {
      this._dash = "err";
    }
    this._paintDash();
  }
}

if (!customElements.get("wow-settings-card")) {
  customElements.define("wow-settings-card", WowSettingsCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "wow-settings-card", name: "WOW Cards settings", description: T(WI.haLang(), "card_desc"), preview: false });
  console.info(`%c WOW-SETTINGS %c v${VERSION} `, "background:#FFC23D;color:#16130a;border-radius:3px 0 0 3px;padding:2px 4px", "background:#4ADE80;color:#0b0d12;border-radius:0 3px 3px 0;padding:2px 4px");
}
})();
