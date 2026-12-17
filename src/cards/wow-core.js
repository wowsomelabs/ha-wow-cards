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
 * globalThis.__wowA11y
 *   describe(el, text)       accessible name from the element's visible text (WCAG 2.5.3) and
 *                            `text` (keyboard hints, details that are not shown) as its description.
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
})();
