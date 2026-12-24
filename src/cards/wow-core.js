/*
 * WOW core · code shared by every WOW card, loaded before them through `deps: ["core"]`.
 *
 * globalThis.__wowI18n
 *   lang(hass, cfg)          UI language: the card's `language`, else Home Assistant's; English
 *                            when there are no strings for it.
 *   fmtLang(hass, cfg)       number and date locale: Home Assistant's, even without UI strings,
 *                            carrying its 12/24-hour setting (hass.locale.time_format).
 *   haLang()                 UI language outside a card (editors, card picker).
 *   t(dict, lang, key, vars) dict[lang][key] → COMMON[lang][key] → English → Spanish → key,
 *                            with {variables} and plural forms { one, other }.
 *   dur(ms, lang)            "less than 1 min", "12 min", "2 h 05 min", "3 days".
 *   ago(ms, lang)            "just now", "12 min ago", "yesterday", "3 days ago".
 *   time(ms, lang)           "14:05" or "2:05 PM", following the 12/24-hour setting.
 *   hour(x, lang)            chart axis hour, from a time or an hour of the day (0–24): "14h" or "2 PM".
 *   currency, money, minUnit, curSym   currency helpers (see below).
 *
 * globalThis.__wowSettings
 *   anim(card, cfg)          animations for a card: card > this device > home > default (see below).
 *   hass(h), setHome, setDevice, on(fn), animSel(), edIn(data)   levels, writing and editors.
 *   open(hass, section), edLink(editor)   the settings screen over any page, and the editors' link to it.
 *
 * globalThis.__wowA11y
 *   describe(el, text)       accessible name from the element's visible text (WCAG 2.5.3) and
 *                            `text` (keyboard hints, details that are not shown) as its description.
 *
 * globalThis.__wowSwipe(view, scroller, close, base)
 *                            swipe down to close a full-screen view, as on an iPhone.
 */
(() => {
  const LANGS = ["es", "en", "ca", "de", "nl", "zh-Hans"];
  const NAMES = { es: "Español", en: "English", ca: "Català", de: "Deutsch", nl: "Nederlands", "zh-Hans": "简体中文" };
  const MIN = 60e3;
  const PR = {}, NF = {};
  const SYM = { "€": "EUR", "$": "USD", "us$": "USD", "£": "GBP", "¥": "CNY", "元": "CNY", "rmb": "CNY", "chf": "CHF", "fr": "CHF", "kr": "SEK", "zł": "PLN", "r$": "BRL", "₹": "INR" };

  /* Strings shared by every card: durations, relative times and common editor options. */
  const COMMON = {
    en: {
      set_auto: "Automatic · {v}, {src}", set_on: "On", set_off: "Off", set_src_home: "home setting", set_src_device: "this device", set_src_default: "default",
      dur_lt1: "less than 1 min", dur_m: "{n} min", dur_h: "{h} h", dur_hm: "{h} h {m} min", dur_d: { one: "{n} day", other: "{n} days" },
      ago_now: "just now", ago_m: "{n} min ago", ago_h: "{h} h ago", ago_hm: "{h} h {m} min ago", ago_yday: "since yesterday", ago_d: "{n} days ago",
      now: "now", unavailable: "Offline", more_info: "More info",
      o_auto: "Automatic", o_auto_size: "Automatic (adapts to the size)", o_auto_theme: "Automatic (follows Home Assistant)", o_light: "Light", o_dark: "Dark",
      o_fullscreen: "Fullscreen", o_more_info: "Home Assistant more info", o_none: "Nothing",
      l_name: "Name", l_theme: "Theme", l_animations: "Animations", l_tap_action: "On tap", l_double_tap_action: "Double tap", l_default_range: "History when opened", l_layout: "Layout",
      l_language: "Language", o_auto_lang: "Automatic (Home Assistant's)", advanced: "Advanced", close: "Close", today: "Today",
      r_24h: "24 hours", r_7d: "7 days", r_24h_long: "the last 24 hours", r_7d_long: "the last 7 days",
      hist_error: "The history could not be loaded. The connection to Home Assistant may have dropped for a moment.", retry: "Try again",
      timeline: "Timeline", each_day: "Each day", not_yet: "not here yet",
    },
    es: {
      set_auto: "Automático · {v}, {src}", set_on: "Activadas", set_off: "Desactivadas", set_src_home: "ajuste de la casa", set_src_device: "este dispositivo", set_src_default: "por defecto",
      dur_lt1: "menos de 1 min", dur_m: "{n} min", dur_h: "{h} h", dur_hm: "{h} h {m} min", dur_d: { one: "{n} día", other: "{n} días" },
      ago_now: "ahora mismo", ago_m: "hace {n} min", ago_h: "hace {h} h", ago_hm: "hace {h} h {m} min", ago_yday: "desde ayer", ago_d: "hace {n} días",
      now: "ahora", unavailable: "Sin conexión", more_info: "Más información",
      o_auto: "Automático", o_auto_size: "Automático (se adapta al tamaño)", o_auto_theme: "Automático (como Home Assistant)", o_light: "Claro", o_dark: "Oscuro",
      o_fullscreen: "Pantalla completa", o_more_info: "Más información de HA", o_none: "Nada",
      l_name: "Nombre", l_theme: "Tema", l_animations: "Animaciones", l_tap_action: "Al tocar la tarjeta", l_double_tap_action: "Doble toque", l_default_range: "Historial al abrir", l_layout: "Formato",
      l_language: "Idioma", o_auto_lang: "Automático (el de Home Assistant)", advanced: "Avanzado", close: "Cerrar", today: "Hoy",
      r_24h: "24 horas", r_7d: "7 días", r_24h_long: "las últimas 24 horas", r_7d_long: "los últimos 7 días",
      hist_error: "No he podido cargar el historial. Puede que la conexión con Home Assistant se haya cortado un momento.", retry: "Reintentar",
      timeline: "Línea de tiempo", each_day: "Cada día", not_yet: "todavía no ha llegado",
    },
    ca: {
      set_auto: "Automàtic · {v}, {src}", set_on: "Activades", set_off: "Desactivades", set_src_home: "ajust de la casa", set_src_device: "aquest dispositiu", set_src_default: "per defecte",
      dur_lt1: "menys d'1 min", dur_m: "{n} min", dur_h: "{h} h", dur_hm: "{h} h {m} min", dur_d: { one: "{n} dia", other: "{n} dies" },
      ago_now: "ara mateix", ago_m: "fa {n} min", ago_h: "fa {h} h", ago_hm: "fa {h} h {m} min", ago_yday: "des d'ahir", ago_d: "fa {n} dies",
      now: "ara", unavailable: "Sense connexió", more_info: "Més informació",
      o_auto: "Automàtic", o_auto_size: "Automàtic (s'adapta a la mida)", o_auto_theme: "Automàtic (com Home Assistant)", o_light: "Clar", o_dark: "Fosc",
      o_fullscreen: "Pantalla completa", o_more_info: "Més informació d'HA", o_none: "Res",
      l_name: "Nom", l_theme: "Tema", l_animations: "Animacions", l_tap_action: "En tocar la targeta", l_double_tap_action: "Doble toc", l_default_range: "Historial en obrir", l_layout: "Format",
      l_language: "Idioma", o_auto_lang: "Automàtic (el de Home Assistant)", advanced: "Avançat", close: "Tanca", today: "Avui",
      r_24h: "24 hores", r_7d: "7 dies", r_24h_long: "les últimes 24 hores", r_7d_long: "els últims 7 dies",
      hist_error: "No he pogut carregar l'historial. Potser la connexió amb Home Assistant s'ha tallat un moment.", retry: "Torna-ho a provar",
      timeline: "Línia de temps", each_day: "Cada dia", not_yet: "encara no ha arribat",
    },
  };

  const lang = (hass, cfg) => {
    const raw = String((cfg?.language && cfg.language !== "auto" ? cfg.language : hass?.locale?.language || hass?.language || (typeof navigator !== "undefined" ? navigator.language : "")) || "en").toLowerCase();
    if (raw.startsWith("zh")) return "zh-Hans";
    const b = raw.split(/[-_]/)[0];
    return LANGS.includes(b) ? b : "en";
  };
  /* Home Assistant's 12/24-hour setting (profile → Time format) travels in the locale as a Unicode
     extension (en-u-hc-h23), so every Intl date format honours it; "system" takes the browser's. */
  const hcOf = (lg) => { try { return new Intl.DateTimeFormat(lg, { hour: "numeric" }).resolvedOptions().hourCycle; } catch (e) { return ""; } };
  const fmtLang = (hass, cfg) => {
    const lg = String((cfg?.language && cfg.language !== "auto" ? cfg.language : hass?.locale?.language || hass?.language) || "en");
    const tf = hass?.locale?.time_format, hc = tf === "system" ? hcOf() : { 12: "h12", 24: "h23" }[tf];
    try { return hc && !/-u-/i.test(lg) ? Intl.getCanonicalLocales(`${lg}-u-hc-${hc}`)[0] : lg; } catch (e) { return lg; }
  };
  const H12 = {};
  const is12 = (lg) => (H12[lg] ??= /h1[12]/.test(hcOf(lg)));
  /* Clock time as Home Assistant shows it: "14:05" or "2:05 PM". */
  const time = (ms, lg) => new Date(ms).toLocaleTimeString(lg, { hour: is12(lg) ? "numeric" : "2-digit", minute: "2-digit" });
  /* Hour on a chart axis, from a time or a fixed hour of the day (0–24): "14h" or "2 PM". */
  const hour = (x, lg) => {
    const fixed = typeof x === "number" && x <= 24, d = fixed ? new Date(2000, 0, 1, x) : new Date(x);
    return is12(lg) ? d.toLocaleTimeString(lg, { hour: "numeric" }) : `${fixed ? x : d.getHours()}h`;
  };
  const haLang = () => lang(typeof document !== "undefined" ? document.querySelector("home-assistant")?.hass : null);
  const t = (dict, lg, key, vars) => {
    let s = dict?.[lg]?.[key] ?? COMMON[lg]?.[key] ?? dict?.en?.[key] ?? COMMON.en[key] ?? dict?.es?.[key] ?? key;
    if (s && typeof s === "object") {
      const n = Number(vars?.n ?? 0);
      let cat;
      try { cat = (PR[lg] = PR[lg] || new Intl.PluralRules(lg)).select(n); } catch (e) { cat = n === 1 ? "one" : "other"; }
      s = s[cat] ?? s.other;
    }
    return vars ? String(s).replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m)) : s;
  };
  const dur = (ms, lg) => {
    const m = Math.max(0, Math.round(ms / MIN));
    if (m < 1) return t(null, lg, "dur_lt1");
    if (m < 60) return t(null, lg, "dur_m", { n: m });
    const h = Math.floor(m / 60);
    if (h < 48) return m % 60 ? t(null, lg, "dur_hm", { h, m: String(m % 60).padStart(2, "0") }) : t(null, lg, "dur_h", { h });
    return t(null, lg, "dur_d", { n: Math.round(h / 24) });
  };
  const ago = (ms, lg) => {
    const m = Math.floor(ms / MIN);
    if (m < 1) return t(null, lg, "ago_now");
    if (m < 60) return t(null, lg, "ago_m", { n: m });
    const h = Math.floor(m / 60);
    if (h < 24) return m % 60 && h < 2 ? t(null, lg, "ago_hm", { h, m: m % 60 }) : t(null, lg, "ago_h", { h });
    const d = Math.floor(h / 24);
    return d === 1 ? t(null, lg, "ago_yday") : t(null, lg, "ago_d", { n: d });
  };
  const currency = (hass, cfg) => {
    const c = String(cfg?.currency || "").trim();
    if (/^[A-Za-z]{3}$/.test(c)) return c.toUpperCase();
    if (c && SYM[c.toLowerCase()]) return SYM[c.toLowerCase()];
    return String(hass?.config?.currency || "EUR").toUpperCase();
  };
  /* Locale-aware amount (0,64 € · €0.64 · ¥64). extra = additional decimals (per-kWh prices) */
  const money = (v, lg, cur = "EUR", extra = 0) => {
    if (v === null || v === undefined || isNaN(v)) return "–";
    const k = `${lg}|${cur}|${extra}`;
    let f = NF[k];
    if (!f) {
      try {
        const base = new Intl.NumberFormat(lg, { style: "currency", currency: cur }).resolvedOptions().maximumFractionDigits;
        f = NF[k] = new Intl.NumberFormat(lg, { style: "currency", currency: cur, minimumFractionDigits: base + extra, maximumFractionDigits: base + extra });
      } catch (e) { f = NF[k] = { format: (x) => `${Number(x).toFixed(2 + extra)} ${cur}` }; }
    }
    return f.format(v);
  };
  /* Smallest displayable amount in the currency (0.01 EUR · 1 JPY) */
  const minUnit = (lg, cur) => { try { return Math.pow(10, -new Intl.NumberFormat(lg, { style: "currency", currency: cur }).resolvedOptions().maximumFractionDigits); } catch (e) { return 0.01; } };
  /* Currency symbol for editor units (€/kWh, $/kWh) */
  const curSym = (lg, cur) => { try { return new Intl.NumberFormat(lg, { style: "currency", currency: cur }).formatToParts(1).find((x) => x.type === "currency")?.value || cur; } catch (e) { return cur; } };

  globalThis.__wowI18n = { v: 3, LANGS, NAMES, COMMON, lang, fmtLang, haLang, t, dur, ago, time, hour, is12, currency, money, minUnit, curSym };

  /* A hand-written aria-label replaces the visible text, so speech-input users cannot name what
     they see and screen readers hear something else. The visible text stays the name; the rest
     goes in a hidden element referenced by aria-describedby, which is still read out. */
  let seq = 0;
  const describe = (el, text) => {
    if (!el) return;
    el.removeAttribute("aria-label");
    const txt = String(text || "").replace(/^[\s.·:,]+/, "").trim();
    let d = el.__wowDesc;
    if (!txt) {
      if (d) d.remove();
      el.__wowDesc = null;
      el.removeAttribute("aria-describedby");
      return;
    }
    if (!d) {
      d = el.__wowDesc = document.createElement("span");
      d.id = `wow-desc-${++seq}`;
      d.hidden = true;
    }
    if (!d.isConnected) {
      const root = el.getRootNode();
      (root instanceof ShadowRoot ? root : el.parentNode)?.appendChild(d);
    }
    if (d.textContent !== txt) d.textContent = txt;
    el.setAttribute("aria-describedby", d.id);
  };
  globalThis.__wowA11y = { v: 1, describe };

  /*
   * Swipe down to close a full-screen view, as on an iPhone. With the view at its top, a finger
   * pulling down takes it along: it follows the finger, shrinks a little and rounds its corners.
   * Let go past a quarter of the way, or with a flick, and it closes (its own close, which shrinks
   * it back into the card); otherwise it springs back. Pulling up, sideways or inside a chart
   * scrolls or scrubs as before, and a control that is dragged (touch-action: none, such as the
   * drawing of a blind, a dial or a slider) keeps the finger for itself. `base` is the view's own transform, kept underneath.
   */
  globalThis.__wowSwipe = (ov, sc, close, base = "") => {
    if (!ov || ov._sw) return;
    ov._sw = 1;
    globalThis.__wowView?.top(ov); // the gear, beside the close button
    const st = ov.style;
    if (matchMedia("(pointer:coarse)").matches) {
      const g = document.createElement("i");
      g.className = "wgrab";
      g.style.cssText = "position:absolute;top:6px;left:calc(50% - 19px);width:38px;height:5px;border-radius:3px;background:currentColor;opacity:.28;z-index:9;pointer-events:none";
      ov.append(g);
    }
    let y0 = null, x0, dy, on, v, lt, ly, H;
    const top = () => !sc || sc.scrollTop <= 0;
    const held = (n) => { for (; n && n !== ov; n = n.parentElement) if (n.matches(".chart,input,textarea") || getComputedStyle(n).touchAction === "none") return true; };
    const set = (d) => {
      st.transformOrigin = "50% 0";
      st.transform = d ? `${base} translateY(${d}px) scale(${1 - Math.min(d / H, 1) * 0.12})` : "";
      st.borderRadius = d ? `${Math.min(d / 3, 34)}px` : "";
    };
    const on2 = (n, f, o) => ov.addEventListener(n, f, o);
    on2("touchstart", (e) => {
      const p = e.touches[0];
      y0 = e.touches.length > 1 || !top() || held(e.target) ? null : (ly = p.clientY);
      x0 = p.clientX; dy = v = 0; on = false; lt = e.timeStamp; H = ov.clientHeight || innerHeight; st.transition = "";
    }, { passive: true });
    on2("touchmove", (e) => {
      if (y0 === null) return;
      const { clientX: x, clientY: y } = e.touches[0], d = y - y0, dx = Math.abs(x - x0);
      if (!on) {
        if (d > 8 && d > dx * 1.2 && top()) on = true;
        else { if (d < -4 || dx > 10) y0 = null; return; }
      }
      e.preventDefault();
      if (e.timeStamp > lt) { v = (y - ly) / (e.timeStamp - lt); lt = e.timeStamp; ly = y; }
      set((dy = Math.max(0, d - 8)));
    }, { passive: false });
    const end = () => {
      if (y0 === null || !on) return (y0 = null);
      y0 = null;
      if (dy > H / 4 || (v > 0.5 && dy > 30)) {
        const k = [{ transform: st.transform, borderRadius: st.borderRadius }, { transform: base || "none", borderRadius: "14px" }];
        set(0);
        ov.animate?.(k, { duration: 360, easing: "cubic-bezier(.4,0,.6,1)" });
        close();
      } else {
        st.transition = "transform .4s cubic-bezier(.2,.9,.3,1.15),border-radius .4s";
        set(0);
      }
    };
    on2("touchend", end);
    on2("touchcancel", end);
  };

  /*
   * Settings in three levels: card > this device > home > default.
   * - home: Home Assistant's system store (frontend/*_system_data, key "wow_cards"), shared by every
   *   user and device and updated live; only admins write it. Without that store (Home Assistant
   *   before 2025.12) it falls back to this browser's localStorage, and `status` says so.
   * - device: this browser's localStorage, for things like "no animations on the old kitchen tablet".
   * A card applies the result to its own config (see anim()), so every place that reads
   * `_config.animations` follows the levels, and is updated when a level changes.
   */
  const KEY = "wow_cards", LS_HOME = "wow-cards-home", LS_DEV = "wow-cards-device";
  const readLS = (k) => { try { const v = JSON.parse(localStorage.getItem(k) || "{}"); return v && typeof v === "object" ? v : {}; } catch (e) { return {}; } };
  const writeLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } };
  const S = { home: null, device: readLS(LS_DEV), status: "loading", conn: null, cards: new Set(), subs: new Set() };
  /* Cards are held weakly: Home Assistant drops and rebuilds them, and may reconnect one later. */
  const notify = () => {
    for (const ref of S.cards) {
      const card = ref.deref();
      if (!card) { S.cards.delete(ref); continue; }
      if (!card.isConnected || !card._config) continue;
      card._config.animations = resolve("animations", card.__wowAnim, true);
      card._card?.classList.toggle("noanim", card._config.animations === false);
      try { card.__wowOnSettings?.(); } catch (e) { console.warn("wow settings", e); } // other settings, such as the price
    }
    migrate();
    S.subs.forEach((f) => { try { f(); } catch (e) { console.warn("wow settings", e); } });
  };
  /* Card values: true/false as before, or "on" / "off"; anything else ("auto", unset) inherits. */
  const cardVal = (v) => (v === true || v === "on" ? true : v === false || v === "off" ? false : undefined);
  const levelOf = (key, raw) => {
    if (cardVal(raw) !== undefined) return "card";
    if (S.device[key] !== undefined) return "device";
    if (S.home?.[key] !== undefined) return "home";
    return "default";
  };
  const resolve = (key, raw, def) => {
    const lv = levelOf(key, raw);
    return lv === "card" ? cardVal(raw) : lv === "device" ? S.device[key] : lv === "home" ? S.home[key] : def;
  };
  /* Starts (once per connection) listening to the home settings. Cards call it from `set hass`. */
  const hass = (h) => {
    if (h) S.h = h;
    const conn = h?.connection;
    if (!conn || conn === S.conn) return;
    S.conn = conn;
    try {
      conn.subscribeMessage((ev) => { S.home = ev?.value && typeof ev.value === "object" ? ev.value : {}; S.status = "home"; notify(); }, { type: "frontend/subscribe_system_data", key: KEY })
        .catch(() => { S.home = readLS(LS_HOME); S.status = "local"; notify(); });
    } catch (e) { S.home = readLS(LS_HOME); S.status = "local"; notify(); }
  };
  /* Called from a card's setConfig: remembers the card's own value and returns the one to use. */
  const anim = (card, c) => {
    card.__wowAnim = c?.animations;
    if (!card.__wowRef) S.cards.add((card.__wowRef = new WeakRef(card)));
    return resolve("animations", c?.animations, true);
  };
  const setHome = async (h, patch) => {
    const next = { ...(S.home || {}), ...patch, version: 1 }; // version: lets a future release migrate what is stored
    Object.keys(next).forEach((k) => next[k] === undefined && delete next[k]);
    if (S.status === "home") await h.callWS({ type: "frontend/set_system_data", key: KEY, value: next });
    else { writeLS(LS_HOME, next); S.home = next; notify(); }
  };
  /*
   * Once: the electricity price older versions kept in each browser ("wow-energy-price", written by
   * the Energy Flow card) moves to the home, the first time an admin opens a page with WOW cards.
   */
  const migrate = () => {
    const h = S.h;
    if (S.status !== "home" || S.home?.price || S.mig || !h?.user?.is_admin) return;
    let p = null;
    try { p = JSON.parse(localStorage.getItem("wow-energy-price") || "null"); } catch (e) { /* unreadable */ }
    if (!p || typeof p !== "object" || !p.tariff) return;
    S.mig = 1;
    setHome(h, { price: p }).catch(() => { S.mig = 0; });
  };
  const setDevice = (patch) => {
    S.device = { ...S.device, ...patch };
    Object.keys(S.device).forEach((k) => S.device[k] === undefined && delete S.device[k]);
    writeLS(LS_DEV, S.device);
    notify();
  };
  if (typeof addEventListener === "function") addEventListener("storage", (e) => { if (e.key === LS_DEV) { S.device = readLS(LS_DEV); notify(); } else if (e.key === LS_HOME && S.status === "local") { S.home = readLS(LS_HOME); notify(); } });
  /* Editors: a select (automatic, on, off) whose automatic option says what it inherits, and from where. */
  const animSel = (lg = haLang()) => {
    const lv = levelOf("animations"), v = resolve("animations", undefined, true);
    const src = t(null, lg, `set_src_${lv}`), on = t(null, lg, v ? "set_on" : "set_off").toLowerCase();
    return { select: { mode: "dropdown", options: [
      { value: "auto", label: t(null, lg, "set_auto", { v: on, src }) },
      { value: "on", label: t(null, lg, "set_on") },
      { value: "off", label: t(null, lg, "set_off") },
    ] } };
  };
  /* Editors: the card's value as the select shows it */
  const edIn = (data) => { const v = cardVal(data?.animations); return { layout_phone: "default", layout_tablet: "default", layout_desktop: "default", ...data, animations: v === true ? "on" : v === false ? "off" : "auto" }; };
  /* Editors: back to the YAML older versions read (true / false), or nothing when automatic */
  const edOut = (cfg) => { const v = cardVal(cfg?.animations), o = { ...cfg }; if (v === undefined) delete o.animations; else o.animations = v; for (const k in o) if (o[k] === "default" && k.startsWith("layout_")) delete o[k]; return o; };
  /* The settings screen and the editors' link to it live in the settings bundle, loaded on first use. */
  const later = (fn) => (...a) => {
    globalThis.__wowLoader?.load?.("settings")?.catch?.(() => {}); // the loader ignores whenDefined from our own bundles
    return customElements.whenDefined("wow-settings-card").then((C) => C[fn]?.(...a));
  };
  globalThis.__wowSettings = {
    v: 1, KEY, hass, anim, resolve, levelOf, setHome, setDevice, animSel, edIn, edOut, migrate, open: later("open"), edLink: later("edLink"),
    get home() { return S.home; }, get device() { return S.device; }, get status() { return S.status; }, get h() { return S.h; },
    on: (f) => { S.subs.add(f); return () => S.subs.delete(f); },
  };
})();
