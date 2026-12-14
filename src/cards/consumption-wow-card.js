/*
 * Consumption WOW Card para Home Assistant
 *   custom:consumption-wow-card  ¿Quién está gastando ahora? Lista viva de aparatos por encima de un umbral:
 *   se ordena sola, barra de reparto del total, cuánto lleva encendido cada uno y sus kWh de hoy.
 * Al tocar un aparato: el historial a pantalla completa de energy-wow-card (si está cargado; si no, «Más información»).
 *
 * type: custom:consumption-wow-card
 * threshold: 10          # W
 * # entities: [...]      # opcional: sin lista encuentra solos los sensores de potencia
 */
const CWC_VERSION = "1.6.1";

const C_HR = 3600e3, C_MIN = 60e3;
const cClamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cNum = (v) => (v === undefined || v === null || v === "" || isNaN(Number(v)) ? null : Number(v));
const cUnit = (u) => ({ w: 1, kw: 1e3, mw: 1e6 })[String(u || "").toLowerCase()] ?? null;
const cSod = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const cReduce = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
const cEsc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
const cFn = (v, d, lang) => Number(v).toLocaleString(lang, { minimumFractionDigits: d, maximumFractionDigits: d });
function cP(w, lang) {
  if (w === null || w === undefined || isNaN(w)) return { v: "–", u: "W" };
  const a = Math.abs(w);
  if (a < 1000) return { v: cFn(Math.round(w), 0, lang), u: "W" };
  return { v: cFn(w / 1000, a < 10000 ? 2 : 1, lang), u: "kW" };
}
const cPs = (w, lang) => { const p = cP(w, lang); return `${p.v} ${p.u}`; };
function cE(wh, lang) {
  if (wh === null || isNaN(wh)) return "–";
  if (Math.abs(wh) < 1000) return `${cFn(Math.round(wh), 0, lang)} Wh`;
  return `${cFn(wh / 1000, Math.abs(wh) < 10000 ? 2 : 1, lang)} kWh`;
}
function cDur(ms, T) {
  const m = Math.max(1, Math.round(ms / C_MIN));
  if (m < 60) return T("dur_m", { m });
  const h = Math.floor(m / 60);
  return m % 60 && h < 10 ? T("dur_hm", { h, m: String(m % 60).padStart(2, "0") }) : T("dur_h", { h });
}

/* =====================================================================
 * WOW i18n v1 · núcleo común a todas las WOW Cards
 *   Se copia igual en cada archivo. Se crea una sola vez (globalThis.__wowI18n), así que
 *   no choca al unir todas las tarjetas en wow-cards.js. Cada archivo lo usa con su propio alias.
 *   Idioma: el de Home Assistant (o `language` en la tarjeta); si no lo tenemos, inglés.
 *   Moneda: la de Home Assistant (Ajustes → Sistema → General) o `currency` (código ISO o símbolo).
 * ===================================================================== */
const CW_WI = (globalThis.__wowI18n = globalThis.__wowI18n || (() => {
  const LANGS = ["es", "en", "ca", "de", "nl", "zh-Hans"];
  const NAMES = { es: "Español", en: "English", ca: "Català", de: "Deutsch", nl: "Nederlands", "zh-Hans": "简体中文" };
  const PR = {}, NF = {};
  const SYM = { "€": "EUR", "$": "USD", "us$": "USD", "£": "GBP", "¥": "CNY", "元": "CNY", "rmb": "CNY", "chf": "CHF", "fr": "CHF", "kr": "SEK", "zł": "PLN", "r$": "BRL", "₹": "INR" };
  /* Idioma de los textos */
  const lang = (hass, cfg) => {
    const raw = String((cfg?.language && cfg.language !== "auto" ? cfg.language : hass?.locale?.language || hass?.language || (typeof navigator !== "undefined" ? navigator.language : "")) || "en").toLowerCase();
    if (raw.startsWith("zh")) return "zh-Hans";
    const b = raw.split(/[-_]/)[0];
    return LANGS.includes(b) ? b : "en";
  };
  /* Idioma de números y fechas: el de HA tal cual, aunque no tengamos textos en ese idioma */
  const fmtLang = (hass, cfg) => (cfg?.language && cfg.language !== "auto" ? cfg.language : hass?.locale?.language || hass?.language || "en");
  /* Traducir: dict[idioma][clave], con {variables} y plurales { one, other } (Intl.PluralRules) */
  const t = (dict, lg, key, vars) => {
    let s = dict[lg]?.[key] ?? dict.en?.[key] ?? dict.es?.[key] ?? key;
    if (s && typeof s === "object") {
      const n = Number(vars?.n ?? 0);
      let cat = "other";
      try { cat = (PR[lg] = PR[lg] || new Intl.PluralRules(lg)).select(n); } catch (e) { cat = n === 1 ? "one" : "other"; }
      s = s[cat] ?? s.other;
    }
    return vars ? String(s).replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m)) : s;
  };
  const currency = (hass, cfg) => {
    const c = String(cfg?.currency || "").trim();
    if (/^[A-Za-z]{3}$/.test(c)) return c.toUpperCase();
    if (c && SYM[c.toLowerCase()]) return SYM[c.toLowerCase()];
    return String(hass?.config?.currency || "EUR").toUpperCase();
  };
  /* Importe con el formato de cada país (0,64 € · €0.64 · ¥64). extra = decimales de más (precios por kWh) */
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
  /* Lo más pequeño que se escribe con esa moneda (0,01 € · ¥1) */
  const minUnit = (lg, cur) => { try { return Math.pow(10, -new Intl.NumberFormat(lg, { style: "currency", currency: cur }).resolvedOptions().maximumFractionDigits); } catch (e) { return 0.01; } };
  /* Símbolo para unidades del editor (€/kWh, $/kWh) */
  const curSym = (lg, cur) => { try { return new Intl.NumberFormat(lg, { style: "currency", currency: cur }).formatToParts(1).find((x) => x.type === "currency")?.value || cur; } catch (e) { return cur; } };
  return { v: 1, LANGS, NAMES, lang, fmtLang, t, currency, money, minUnit, curSym };
})());

/* ---------- Textos de la tarjeta de consumo (es · en · ca · de · nl · zh-Hans) ---------- */
const CW_I18N = {
  es: {
    default_name: "Consumo ahora",
    devices: { one: "{n} aparato", other: "{n} aparatos" },
    devices_on: { one: "{n} aparato encendido", other: "{n} aparatos encendidos" },
    share: "{devs} · {sum}, el {pct} % de la casa",
    nothing_above: "Nada por encima de {thr}",
    per_h: "{v}/h", per_kwh: "{v}/kWh",
    rate_title: "Lo que costaría ahora por hora comprado a la red ({p})",
    tier_peak: "punta", tier_flat: "llano", tier_valley: "valle",
    lvl_cheap: "barata", lvl_normal: "normal", lvl_dear: "cara", price_now: "Luz",
    next_cheaper: "Baja a <b>{tier}</b> {when}", tier_until: "{tier} {until}",
    w_in: "en {d}", w_at: "a las {t}", w_tom: "mañana a las {t}", w_day: "el {wd} a las {t}",
    u_today: "hasta las {t}", u_tom: "hasta mañana a las {t}", u_day: "hasta el {wd} a las {t}",
    dur_m: "{m} min", dur_h: "{h} h", dur_hm: "{h} h {m} min",
    on_yesterday: "Encendido desde ayer", on_more: "Encendido hace más de {d}", on_just: "Recién encendido", on_for: "Encendido hace {d}",
    today_e: "{e} hoy", today_ec: "{e} · ≈ {m} hoy",
    um_row: "Sin medir", um_sensor: "Consumo sin medir", um_sub: "Lo que no mide ningún enchufe · toca para darle historial",
    more_n: "Ver {n} más · {w}", less: "Ver menos", seg_more: "{n} más: {w}", seg_rest: "Resto de la casa: {w}", seg_below: "Otros por debajo de {thr}: {w}",
    no_sensors_t: "No encuentro sensores de potencia", no_sensors_s: "Añádelos en el editor de la tarjeta, o revisa que midan en W o kW.",
    offline_t: "Los sensores no responden", offline_s: "Ahora mismo ninguno está disponible. Revisa los enchufes o la integración.",
    calm_t: "Todo en calma", calm_s: "Nada pasa de {thr} ahora mismo.", calm_home: "La casa consume {w}.",
    ask_admin: "Para ver sus horas, totales e importe como cualquier aparato, guardo su historial en un sensor nuevo, <b>{name}</b>: el total de la casa menos tus {n} enchufes.",
    ask_user: "Para ver su historial hace falta el sensor «{name}». Pide a un administrador que toque aquí para crearlo.",
    btn_create: "Crear sensor", btn_update: "Actualizar sensor", btn_not_now: "Ahora no", btn_retry: "Reintentar", creating: "Creando…", updating: "Actualizando…",
    created: "Listo: desde ahora se guarda su historial. En unos segundos podrás tocarlo para ver su ficha.",
    create_fail: "No he podido crearlo ({e}). También puedes hacerlo en Ajustes → Dispositivos y servicios → Ayudantes → Plantilla → Sensor; el editor de la tarjeta te da la plantilla.",
    err_entities: "«entities» tiene que ser una lista de sensores de potencia", err_wizard: "Home Assistant no ofreció el asistente de plantillas", err_created: "no se creó", err_saved: "no se guardó",
    sec_price: "Precio de la luz", sec_hide: "Ocultar sensores", sec_adv: "Avanzado",
    l_name: "Nombre", l_entities: "Aparatos (sensores de potencia)", l_threshold: "Mostrar a partir de", l_max_items: "Filas visibles", l_total_entity: "Consumo total de la casa (opcional)",
    l_unmonitored: "Fila «Sin medir» (lo que no mide ningún enchufe)", l_exclude_ids: "Ocultar estos sensores", l_exclude_starts: "Ocultar los que empiecen por",
    l_clean_names: "Limpiar nombres", l_show_details: "Mostrar cuánto lleva encendido y lo de hoy", l_show_bar: "Barra de reparto", l_show_cost: "Mostrar el dinero en la tarjeta",
    l_tariff: "Tarifa", l_price_peak: "Punta", l_price_flat: "Llano", l_price_valley: "Valle", l_buy_price: "Precio fijo", l_buy_price_entity: "Sensor del precio", l_currency: "Moneda",
    l_tap_action: "Al tocar un aparato", l_default_range: "Rango del historial", l_theme: "Tema", l_animations: "Animaciones", l_language: "Idioma",
    h_entities: "Déjalo vacío y la tarjeta encuentra sola los sensores de potencia (W o kW), sin los de solar, red y batería.",
    h_total_entity: "Con él verás qué parte del consumo de la casa se llevan estos aparatos.",
    h_clean_names: "«enchufe tele comedor Potencia» se muestra como «Tele comedor».",
    h_max_items: "El resto queda en «Ver más».",
    h_threshold: "Solo se ven los que consumen más de este valor: con 10 W, los de 10 W o menos no aparecen.",
    h_tariff_td: "Horario 2.0TD (España): punta 10–14 h y 18–22 h, llano 8–10 h, 14–18 h y 22–24 h, valle 0–8 h. Fines de semana y festivos nacionales, todo valle.",
    h_currency: "Vacío: la moneda de Home Assistant ({cur}). Escribe un código como EUR, USD o CNY para cambiarla.",
    h_language: "Automático: el idioma de tu Home Assistant.",
    o_inherit: "La del Río de energía", o_fixed: "Precio fijo", o_td: "3 tramos (2.0TD España): punta, llano y valle", o_sensor: "Precio por horas (sensor, PVPC)",
    o_history: "Abrir historial", o_moreinfo: "Más información de HA", o_none: "Nada", o_days: { one: "{n} día", other: "{n} días" },
    o_auto_theme: "Automático (como Home Assistant)", o_light: "Claro", o_dark: "Oscuro", o_auto_lang: "Automático (como Home Assistant)",
    tf_td: "3 tramos (punta {a} · llano {b} · valle {c} por kWh)", tf_sensor: "precio por horas ({e})", tf_fixed: "precio fijo de {p} por kWh",
    cost_own: "Tarifa propia: {t}.", cost_fill: "Completa los precios de abajo.", cost_shared: "Tarifa de tu Río de energía: {t}.", cost_none: "Aún no hay tarifa: configúrala en tu tarjeta Río de energía (sirve para todas) o elige una aquí.",
    cost_hidden: "Ocultos en la tarjeta. Al tocar un aparato, su vista ampliada muestra siempre lo que cuesta.", cost_shown: "Se ven en la tarjeta y siempre en la vista ampliada de cada aparato.",
    ex_example: "Por ejemplo «sensor.victron_», «enchufe_tele» o «*_total*». Puedes añadir varios.", ex_none: "Ahora mismo no coincide ningún sensor de potencia.",
    ex_hides: { one: "Oculta {n} sensor: {names}", other: "Oculta {n} sensores: {names}" }, ex_and_more: " y {n} más",
    ch_title_auto: "Sensores de potencia encontrados", ch_title_list: "Sensores de tu lista", ch_visible: { one: "{n} visible", other: "{n} visibles" }, ch_hidden: { one: "{n} oculto", other: "{n} ocultos" },
    ch_tip: "Toca uno para ocultarlo o volver a mostrarlo. Con punto de color, los que ahora pasan del umbral.", ch_skipped: " Dejo fuera solos {n} de solar, red, batería o consumo total.",
    ch_by_pat: "«{name}» está oculto por «{p}». Cámbialo en «Ocultar los que empiecen por».", ch_back: "«{name}» vuelve a la tarjeta.", ch_gone: "«{name}» ya no se mostrará. Tócalo otra vez para recuperarlo.",
    ch_t_pat: "Oculto por «{p}»", ch_t_hidden: "Oculto. Toca para mostrarlo", ch_t_show: "{id}. Toca para ocultarlo", ch_empty: "No encuentro sensores de potencia en W o kW. Añádelos en «Aparatos».", no_data: "sin datos",
    um_no_total: "Elige el <b>consumo total de la casa</b> y verás también lo que no mide ningún enchufe, como una fila más: «{row}».",
    um_over: "<b>{row}</b> sale a 0 W: tus {n} sensores suman {sum}, más que el total de la casa ({tot}).", um_over_s: "Alguno se solapa con otros: un total, una fase o un subcontador. Ocúltalo tocándolo en la lista de sensores, abajo.",
    um_new: "<b>{row}</b> ya aparece en la tarjeta (total − {n} enchufes).", um_new_s: "Para que tenga ficha con horas, totales, importe e historial de 7 y 30 días, crea su sensor. Se guarda como ayudante de plantilla «{name}».",
    um_checking: "Comprobando el sensor <b>{e}</b>…", um_stale: "Tu lista de enchufes ha cambiado desde que se creó <b>{e}</b>", um_added: { one: " · {n} nuevo", other: " · {n} nuevos" }, um_removed: { one: " · {n} quitado", other: " · {n} quitados" },
    um_stale_s: "Actualízalo para que «{row}» reste exactamente los enchufes que tienes ahora.", um_ok: "<b>{e}</b> al día: total de la casa − {n} enchufes.",
    um_foreign: "Usando <b>{e}</b> para «{row}».", um_foreign_s: "No lo creó la tarjeta, así que no puedo comprobar si resta todos tus enchufes.", um_tpl: "Ver la plantilla",
    um_done_upd: "Actualizado: ya resta todos tus enchufes.", um_done_new: "Creado. Desde ahora se guarda su historial.", um_fail: "No he podido hacerlo ({e}). Usa la plantilla de abajo en Ajustes → Ayudantes → Plantilla → Sensor.",
    card_desc: "Quién está gastando ahora: aparatos ordenados en vivo, reparto del total, cuánto lleva encendido cada uno, lo de hoy y lo que cuesta.",
  },
  en: {
    default_name: "Power now",
    devices: { one: "{n} device", other: "{n} devices" },
    devices_on: { one: "{n} device on", other: "{n} devices on" },
    share: "{devs} · {sum}, {pct}% of the home",
    nothing_above: "Nothing above {thr}",
    per_h: "{v}/h", per_kwh: "{v}/kWh",
    rate_title: "What it would cost per hour right now, bought from the grid ({p})",
    tier_peak: "peak", tier_flat: "standard", tier_valley: "off-peak",
    lvl_cheap: "cheap", lvl_normal: "normal", lvl_dear: "expensive", price_now: "Price",
    next_cheaper: "Drops to <b>{tier}</b> {when}", tier_until: "{tier} {until}",
    w_in: "in {d}", w_at: "at {t}", w_tom: "tomorrow at {t}", w_day: "on {wd} at {t}",
    u_today: "until {t}", u_tom: "until tomorrow at {t}", u_day: "until {wd} at {t}",
    dur_m: "{m} min", dur_h: "{h} h", dur_hm: "{h} h {m} min",
    on_yesterday: "On since yesterday", on_more: "On for over {d}", on_just: "Just turned on", on_for: "On for {d}",
    today_e: "{e} today", today_ec: "{e} · ≈ {m} today",
    um_row: "Unmeasured", um_sensor: "Unmeasured consumption", um_sub: "What no plug measures · tap to keep its history",
    more_n: "Show {n} more · {w}", less: "Show less", seg_more: "{n} more: {w}", seg_rest: "Rest of the home: {w}", seg_below: "Others below {thr}: {w}",
    no_sensors_t: "No power sensors found", no_sensors_s: "Add them in the card editor, or check that they measure in W or kW.",
    offline_t: "The sensors aren't responding", offline_s: "None of them is available right now. Check the plugs or the integration.",
    calm_t: "All quiet", calm_s: "Nothing is above {thr} right now.", calm_home: "The home is using {w}.",
    ask_admin: "To see its hours, totals and cost like any other device, I'll keep its history in a new sensor, <b>{name}</b>: the home total minus your {n} plugs.",
    ask_user: "Its history needs the sensor “{name}”. Ask an administrator to tap here to create it.",
    btn_create: "Create sensor", btn_update: "Update sensor", btn_not_now: "Not now", btn_retry: "Try again", creating: "Creating…", updating: "Updating…",
    created: "Done: its history is being kept from now on. In a few seconds you can tap it to see its details.",
    create_fail: "I couldn't create it ({e}). You can also do it in Settings → Devices & services → Helpers → Template → Sensor; the card editor gives you the template.",
    err_entities: "“entities” must be a list of power sensors", err_wizard: "Home Assistant didn't offer the template wizard", err_created: "it wasn't created", err_saved: "it wasn't saved",
    sec_price: "Electricity price", sec_hide: "Hide sensors", sec_adv: "Advanced",
    l_name: "Name", l_entities: "Devices (power sensors)", l_threshold: "Show from", l_max_items: "Visible rows", l_total_entity: "Total home consumption (optional)",
    l_unmonitored: "“Unmeasured” row (what no plug measures)", l_exclude_ids: "Hide these sensors", l_exclude_starts: "Hide the ones starting with",
    l_clean_names: "Clean up names", l_show_details: "Show how long it's been on and today's figures", l_show_bar: "Share bar", l_show_cost: "Show money on the card",
    l_tariff: "Tariff", l_price_peak: "Peak", l_price_flat: "Standard", l_price_valley: "Off-peak", l_buy_price: "Fixed price", l_buy_price_entity: "Price sensor", l_currency: "Currency",
    l_tap_action: "When tapping a device", l_default_range: "History range", l_theme: "Theme", l_animations: "Animations", l_language: "Language",
    h_entities: "Leave it empty and the card finds the power sensors (W or kW) on its own, without solar, grid and battery.",
    h_total_entity: "With it you'll see how much of the home's consumption these devices take.",
    h_clean_names: "“smart plug living room TV Power” shows as “Living room TV”.",
    h_max_items: "The rest goes under “Show more”.",
    h_threshold: "Only devices using more than this are shown: with 10 W, those at 10 W or less don't appear.",
    h_tariff_td: "Spanish 2.0TD schedule: peak 10–14 and 18–22, standard 8–10, 14–18 and 22–24, off-peak 0–8. Weekends and national holidays are all off-peak.",
    h_currency: "Empty: your Home Assistant currency ({cur}). Type a code like EUR, USD or CNY to change it.",
    h_language: "Automatic: your Home Assistant language.",
    o_inherit: "The one from the Energy river", o_fixed: "Fixed price", o_td: "3 periods (Spanish 2.0TD): peak, standard, off-peak", o_sensor: "Hourly price (sensor)",
    o_history: "Open history", o_moreinfo: "HA more info", o_none: "Nothing", o_days: { one: "{n} day", other: "{n} days" },
    o_auto_theme: "Automatic (like Home Assistant)", o_light: "Light", o_dark: "Dark", o_auto_lang: "Automatic (like Home Assistant)",
    tf_td: "3 periods (peak {a} · standard {b} · off-peak {c} per kWh)", tf_sensor: "hourly price ({e})", tf_fixed: "fixed price of {p} per kWh",
    cost_own: "Own tariff: {t}.", cost_fill: "Fill in the prices below.", cost_shared: "Tariff from your Energy river: {t}.", cost_none: "No tariff yet: set it in your Energy river card (it works for all of them) or choose one here.",
    cost_hidden: "Hidden on the card. Tapping a device, its full view always shows what it costs.", cost_shown: "Shown on the card and always in each device's full view.",
    ex_example: "For example “sensor.victron_”, “plug_tv” or “*_total*”. You can add several.", ex_none: "No power sensor matches right now.",
    ex_hides: { one: "Hides {n} sensor: {names}", other: "Hides {n} sensors: {names}" }, ex_and_more: " and {n} more",
    ch_title_auto: "Power sensors found", ch_title_list: "Sensors in your list", ch_visible: { one: "{n} visible", other: "{n} visible" }, ch_hidden: { one: "{n} hidden", other: "{n} hidden" },
    ch_tip: "Tap one to hide it or show it again. A coloured dot means it's above the threshold right now.", ch_skipped: " I leave out {n} solar, grid, battery or total sensors on my own.",
    ch_by_pat: "“{name}” is hidden by “{p}”. Change it in “Hide the ones starting with”.", ch_back: "“{name}” is back on the card.", ch_gone: "“{name}” won't be shown. Tap it again to bring it back.",
    ch_t_pat: "Hidden by “{p}”", ch_t_hidden: "Hidden. Tap to show it", ch_t_show: "{id}. Tap to hide it", ch_empty: "No power sensors in W or kW found. Add them under “Devices”.", no_data: "no data",
    um_no_total: "Choose the <b>total home consumption</b> and you'll also see what no plug measures, as one more row: “{row}”.",
    um_over: "<b>{row}</b> comes out at 0 W: your {n} sensors add up to {sum}, more than the home total ({tot}).", um_over_s: "One of them overlaps with others: a total, a phase or a sub-meter. Hide it by tapping it in the sensor list below.",
    um_new: "<b>{row}</b> already shows on the card (total − {n} plugs).", um_new_s: "To give it full details with hours, totals, cost and 7 and 30-day history, create its sensor. It's saved as the template helper “{name}”.",
    um_checking: "Checking the sensor <b>{e}</b>…", um_stale: "Your list of plugs has changed since <b>{e}</b> was created", um_added: { one: " · {n} new", other: " · {n} new" }, um_removed: { one: " · {n} removed", other: " · {n} removed" },
    um_stale_s: "Update it so “{row}” subtracts exactly the plugs you have now.", um_ok: "<b>{e}</b> up to date: home total − {n} plugs.",
    um_foreign: "Using <b>{e}</b> for “{row}”.", um_foreign_s: "The card didn't create it, so I can't check that it subtracts all your plugs.", um_tpl: "Show the template",
    um_done_upd: "Updated: it now subtracts all your plugs.", um_done_new: "Created. Its history is kept from now on.", um_fail: "I couldn't do it ({e}). Use the template below in Settings → Helpers → Template → Sensor.",
    card_desc: "What's using power right now: devices sorted live, share of the total, how long each has been on, today's figures and what it costs.",
  },
  ca: {
    default_name: "Consum ara",
    devices: { one: "{n} aparell", other: "{n} aparells" },
    devices_on: { one: "{n} aparell encès", other: "{n} aparells encesos" },
    share: "{devs} · {sum}, el {pct} % de la casa",
    nothing_above: "Res per sobre de {thr}",
    per_h: "{v}/h", per_kwh: "{v}/kWh",
    rate_title: "El que costaria ara per hora comprat a la xarxa ({p})",
    tier_peak: "punta", tier_flat: "pla", tier_valley: "vall",
    lvl_cheap: "barata", lvl_normal: "normal", lvl_dear: "cara", price_now: "Llum",
    next_cheaper: "Baixa a <b>{tier}</b> {when}", tier_until: "{tier} {until}",
    w_in: "d'aquí a {d}", w_at: "a les {t}", w_tom: "demà a les {t}", w_day: "{wd} a les {t}",
    u_today: "fins a les {t}", u_tom: "fins demà a les {t}", u_day: "fins {wd} a les {t}",
    dur_m: "{m} min", dur_h: "{h} h", dur_hm: "{h} h {m} min",
    on_yesterday: "Encès des d'ahir", on_more: "Encès fa més de {d}", on_just: "Acabat d'encendre", on_for: "Encès fa {d}",
    today_e: "{e} avui", today_ec: "{e} · ≈ {m} avui",
    um_row: "Sense mesurar", um_sensor: "Consum sense mesurar", um_sub: "El que no mesura cap endoll · toca per guardar-ne l'historial",
    more_n: "Mostra'n {n} més · {w}", less: "Mostra'n menys", seg_more: "{n} més: {w}", seg_rest: "Resta de la casa: {w}", seg_below: "Altres per sota de {thr}: {w}",
    no_sensors_t: "No trobo sensors de potència", no_sensors_s: "Afegeix-los a l'editor de la targeta, o comprova que mesurin en W o kW.",
    offline_t: "Els sensors no responen", offline_s: "Ara mateix cap no està disponible. Revisa els endolls o la integració.",
    calm_t: "Tot en calma", calm_s: "Res no passa de {thr} ara mateix.", calm_home: "La casa consumeix {w}.",
    ask_admin: "Per veure'n les hores, els totals i l'import com qualsevol aparell, en guardo l'historial en un sensor nou, <b>{name}</b>: el total de la casa menys els teus {n} endolls.",
    ask_user: "Per veure'n l'historial cal el sensor «{name}». Demana a un administrador que toqui aquí per crear-lo.",
    btn_create: "Crea el sensor", btn_update: "Actualitza el sensor", btn_not_now: "Ara no", btn_retry: "Torna-ho a provar", creating: "Creant…", updating: "Actualitzant…",
    created: "Fet: a partir d'ara se'n guarda l'historial. D'aquí a uns segons podràs tocar-lo per veure'n la fitxa.",
    create_fail: "No l'he pogut crear ({e}). També ho pots fer a Configuració → Dispositius i serveis → Ajudants → Plantilla → Sensor; l'editor de la targeta et dona la plantilla.",
    err_entities: "«entities» ha de ser una llista de sensors de potència", err_wizard: "Home Assistant no ha ofert l'assistent de plantilles", err_created: "no s'ha creat", err_saved: "no s'ha desat",
    sec_price: "Preu de la llum", sec_hide: "Amaga sensors", sec_adv: "Avançat",
    l_name: "Nom", l_entities: "Aparells (sensors de potència)", l_threshold: "Mostra a partir de", l_max_items: "Files visibles", l_total_entity: "Consum total de la casa (opcional)",
    l_unmonitored: "Fila «Sense mesurar» (el que no mesura cap endoll)", l_exclude_ids: "Amaga aquests sensors", l_exclude_starts: "Amaga els que comencin per",
    l_clean_names: "Neteja els noms", l_show_details: "Mostra quant fa que està encès i el d'avui", l_show_bar: "Barra de repartiment", l_show_cost: "Mostra els diners a la targeta",
    l_tariff: "Tarifa", l_price_peak: "Punta", l_price_flat: "Pla", l_price_valley: "Vall", l_buy_price: "Preu fix", l_buy_price_entity: "Sensor del preu", l_currency: "Moneda",
    l_tap_action: "En tocar un aparell", l_default_range: "Interval de l'historial", l_theme: "Tema", l_animations: "Animacions", l_language: "Idioma",
    h_entities: "Deixa-ho buit i la targeta troba sola els sensors de potència (W o kW), sense els de solar, xarxa i bateria.",
    h_total_entity: "Amb ell veuràs quina part del consum de la casa s'emporten aquests aparells.",
    h_clean_names: "«endoll tele menjador Potència» es mostra com «Tele menjador».",
    h_max_items: "La resta queda a «Mostra'n més».",
    h_threshold: "Només es veuen els que consumeixen més d'aquest valor: amb 10 W, els de 10 W o menys no apareixen.",
    h_tariff_td: "Horari 2.0TD (Espanya): punta 10–14 h i 18–22 h, pla 8–10 h, 14–18 h i 22–24 h, vall 0–8 h. Caps de setmana i festius nacionals, tot vall.",
    h_currency: "Buit: la moneda de Home Assistant ({cur}). Escriu un codi com EUR, USD o CNY per canviar-la.",
    h_language: "Automàtic: l'idioma del teu Home Assistant.",
    o_inherit: "La del Riu d'energia", o_fixed: "Preu fix", o_td: "3 trams (2.0TD Espanya): punta, pla i vall", o_sensor: "Preu per hores (sensor, PVPC)",
    o_history: "Obre l'historial", o_moreinfo: "Més informació de HA", o_none: "Res", o_days: { one: "{n} dia", other: "{n} dies" },
    o_auto_theme: "Automàtic (com Home Assistant)", o_light: "Clar", o_dark: "Fosc", o_auto_lang: "Automàtic (com Home Assistant)",
    tf_td: "3 trams (punta {a} · pla {b} · vall {c} per kWh)", tf_sensor: "preu per hores ({e})", tf_fixed: "preu fix de {p} per kWh",
    cost_own: "Tarifa pròpia: {t}.", cost_fill: "Completa els preus de sota.", cost_shared: "Tarifa del teu Riu d'energia: {t}.", cost_none: "Encara no hi ha tarifa: configura-la a la targeta Riu d'energia (serveix per a totes) o tria'n una aquí.",
    cost_hidden: "Amagats a la targeta. En tocar un aparell, la seva vista ampliada sempre mostra el que costa.", cost_shown: "Es veuen a la targeta i sempre a la vista ampliada de cada aparell.",
    ex_example: "Per exemple «sensor.victron_», «endoll_tele» o «*_total*». En pots afegir diversos.", ex_none: "Ara mateix no hi coincideix cap sensor de potència.",
    ex_hides: { one: "Amaga {n} sensor: {names}", other: "Amaga {n} sensors: {names}" }, ex_and_more: " i {n} més",
    ch_title_auto: "Sensors de potència trobats", ch_title_list: "Sensors de la teva llista", ch_visible: { one: "{n} visible", other: "{n} visibles" }, ch_hidden: { one: "{n} amagat", other: "{n} amagats" },
    ch_tip: "Toca'n un per amagar-lo o tornar-lo a mostrar. Amb punt de color, els que ara passen del llindar.", ch_skipped: " Deixo fora sols {n} de solar, xarxa, bateria o consum total.",
    ch_by_pat: "«{name}» està amagat per «{p}». Canvia-ho a «Amaga els que comencin per».", ch_back: "«{name}» torna a la targeta.", ch_gone: "«{name}» ja no es mostrarà. Toca'l un altre cop per recuperar-lo.",
    ch_t_pat: "Amagat per «{p}»", ch_t_hidden: "Amagat. Toca per mostrar-lo", ch_t_show: "{id}. Toca per amagar-lo", ch_empty: "No trobo sensors de potència en W o kW. Afegeix-los a «Aparells».", no_data: "sense dades",
    um_no_total: "Tria el <b>consum total de la casa</b> i veuràs també el que no mesura cap endoll, com una fila més: «{row}».",
    um_over: "<b>{row}</b> surt a 0 W: els teus {n} sensors sumen {sum}, més que el total de la casa ({tot}).", um_over_s: "Algun se solapa amb altres: un total, una fase o un subcomptador. Amaga'l tocant-lo a la llista de sensors, a sota.",
    um_new: "<b>{row}</b> ja apareix a la targeta (total − {n} endolls).", um_new_s: "Perquè tingui fitxa amb hores, totals, import i historial de 7 i 30 dies, crea'n el sensor. Es desa com a ajudant de plantilla «{name}».",
    um_checking: "Comprovant el sensor <b>{e}</b>…", um_stale: "La teva llista d'endolls ha canviat des que es va crear <b>{e}</b>", um_added: { one: " · {n} de nou", other: " · {n} de nous" }, um_removed: { one: " · {n} tret", other: " · {n} trets" },
    um_stale_s: "Actualitza'l perquè «{row}» resti exactament els endolls que tens ara.", um_ok: "<b>{e}</b> al dia: total de la casa − {n} endolls.",
    um_foreign: "Fent servir <b>{e}</b> per a «{row}».", um_foreign_s: "No l'ha creat la targeta, així que no puc comprovar si resta tots els teus endolls.", um_tpl: "Mostra la plantilla",
    um_done_upd: "Actualitzat: ja resta tots els teus endolls.", um_done_new: "Creat. A partir d'ara se'n guarda l'historial.", um_fail: "No ho he pogut fer ({e}). Fes servir la plantilla de sota a Configuració → Ajudants → Plantilla → Sensor.",
    card_desc: "Què està gastant ara: aparells ordenats en directe, repartiment del total, quant fa que estan encesos, el d'avui i el que costa.",
  },
  de: {
    default_name: "Verbrauch jetzt",
    devices: { one: "{n} Gerät", other: "{n} Geräte" },
    devices_on: { one: "{n} Gerät an", other: "{n} Geräte an" },
    share: "{devs} · {sum}, {pct} % des Hauses",
    nothing_above: "Nichts über {thr}",
    per_h: "{v}/h", per_kwh: "{v}/kWh",
    rate_title: "Was es jetzt pro Stunde aus dem Netz kosten würde ({p})",
    tier_peak: "Hochtarif", tier_flat: "Mitteltarif", tier_valley: "Niedertarif",
    lvl_cheap: "günstig", lvl_normal: "normal", lvl_dear: "teuer", price_now: "Strom",
    next_cheaper: "Wechselt zu <b>{tier}</b> {when}", tier_until: "{tier} {until}",
    w_in: "in {d}", w_at: "um {t}", w_tom: "morgen um {t}", w_day: "am {wd} um {t}",
    u_today: "bis {t}", u_tom: "bis morgen um {t}", u_day: "bis {wd} um {t}",
    dur_m: "{m} Min.", dur_h: "{h} Std.", dur_hm: "{h} Std. {m} Min.",
    on_yesterday: "An seit gestern", on_more: "Seit über {d} an", on_just: "Gerade eingeschaltet", on_for: "Seit {d} an",
    today_e: "heute {e}", today_ec: "heute {e} · ≈ {m}",
    um_row: "Nicht gemessen", um_sensor: "Nicht gemessener Verbrauch", um_sub: "Was keine Steckdose misst · tippen, um den Verlauf zu speichern",
    more_n: "{n} weitere zeigen · {w}", less: "Weniger zeigen", seg_more: "{n} weitere: {w}", seg_rest: "Rest des Hauses: {w}", seg_below: "Andere unter {thr}: {w}",
    no_sensors_t: "Keine Leistungssensoren gefunden", no_sensors_s: "Füge sie im Karteneditor hinzu oder prüfe, ob sie in W oder kW messen.",
    offline_t: "Die Sensoren antworten nicht", offline_s: "Gerade ist keiner verfügbar. Prüfe die Steckdosen oder die Integration.",
    calm_t: "Alles ruhig", calm_s: "Gerade liegt nichts über {thr}.", calm_home: "Das Haus verbraucht {w}.",
    ask_admin: "Um Stunden, Summen und Kosten wie bei jedem Gerät zu sehen, speichere ich den Verlauf in einem neuen Sensor, <b>{name}</b>: der Gesamtverbrauch minus deine {n} Steckdosen.",
    ask_user: "Für den Verlauf braucht es den Sensor „{name}“. Bitte eine Person mit Administratorrechten, hier zu tippen, um ihn anzulegen.",
    btn_create: "Sensor anlegen", btn_update: "Sensor aktualisieren", btn_not_now: "Jetzt nicht", btn_retry: "Erneut versuchen", creating: "Wird angelegt…", updating: "Wird aktualisiert…",
    created: "Fertig: Ab jetzt wird der Verlauf gespeichert. In ein paar Sekunden kannst du ihn antippen und die Details sehen.",
    create_fail: "Ich konnte ihn nicht anlegen ({e}). Du kannst es auch unter Einstellungen → Geräte & Dienste → Helfer → Template → Sensor tun; die Vorlage findest du im Karteneditor.",
    err_entities: "„entities“ muss eine Liste von Leistungssensoren sein", err_wizard: "Home Assistant hat den Template-Assistenten nicht angeboten", err_created: "wurde nicht angelegt", err_saved: "wurde nicht gespeichert",
    sec_price: "Strompreis", sec_hide: "Sensoren ausblenden", sec_adv: "Erweitert",
    l_name: "Name", l_entities: "Geräte (Leistungssensoren)", l_threshold: "Anzeigen ab", l_max_items: "Sichtbare Zeilen", l_total_entity: "Gesamtverbrauch des Hauses (optional)",
    l_unmonitored: "Zeile „Nicht gemessen“ (was keine Steckdose misst)", l_exclude_ids: "Diese Sensoren ausblenden", l_exclude_starts: "Ausblenden, was beginnt mit",
    l_clean_names: "Namen aufräumen", l_show_details: "Zeigen, wie lange es an ist, und die Werte von heute", l_show_bar: "Verteilungsleiste", l_show_cost: "Geld auf der Karte zeigen",
    l_tariff: "Tarif", l_price_peak: "Hochtarif", l_price_flat: "Mitteltarif", l_price_valley: "Niedertarif", l_buy_price: "Festpreis", l_buy_price_entity: "Preissensor", l_currency: "Währung",
    l_tap_action: "Beim Antippen eines Geräts", l_default_range: "Verlaufszeitraum", l_theme: "Design", l_animations: "Animationen", l_language: "Sprache",
    h_entities: "Leer lassen, dann findet die Karte die Leistungssensoren (W oder kW) selbst, ohne Solar, Netz und Batterie.",
    h_total_entity: "Damit siehst du, welchen Anteil am Hausverbrauch diese Geräte haben.",
    h_clean_names: "„Steckdose Fernseher Wohnzimmer Leistung“ wird zu „Fernseher Wohnzimmer“.",
    h_max_items: "Der Rest kommt unter „Weitere zeigen“.",
    h_threshold: "Nur Geräte über diesem Wert werden gezeigt: bei 10 W erscheinen die mit 10 W oder weniger nicht.",
    h_tariff_td: "Spanischer 2.0TD-Zeitplan: Hochtarif 10–14 und 18–22 Uhr, Mitteltarif 8–10, 14–18 und 22–24 Uhr, Niedertarif 0–8 Uhr. Wochenenden und nationale Feiertage ganz im Niedertarif.",
    h_currency: "Leer: die Währung von Home Assistant ({cur}). Gib einen Code wie EUR, USD oder CNY ein, um sie zu ändern.",
    h_language: "Automatisch: die Sprache deines Home Assistant.",
    o_inherit: "Die vom Energiefluss", o_fixed: "Festpreis", o_td: "3 Zeitfenster (spanischer 2.0TD-Tarif)", o_sensor: "Stündlicher Preis (Sensor)",
    o_history: "Verlauf öffnen", o_moreinfo: "HA-Details", o_none: "Nichts", o_days: { one: "{n} Tag", other: "{n} Tage" },
    o_auto_theme: "Automatisch (wie Home Assistant)", o_light: "Hell", o_dark: "Dunkel", o_auto_lang: "Automatisch (wie Home Assistant)",
    tf_td: "3 Zeitfenster (Hoch {a} · Mittel {b} · Nieder {c} pro kWh)", tf_sensor: "stündlicher Preis ({e})", tf_fixed: "Festpreis von {p} pro kWh",
    cost_own: "Eigener Tarif: {t}.", cost_fill: "Trage unten die Preise ein.", cost_shared: "Tarif aus deinem Energiefluss: {t}.", cost_none: "Noch kein Tarif: Lege ihn in deiner Energiefluss-Karte fest (gilt für alle) oder wähle hier einen.",
    cost_hidden: "Auf der Karte ausgeblendet. Beim Antippen eines Geräts zeigt die Vollansicht immer, was es kostet.", cost_shown: "Auf der Karte sichtbar und immer in der Vollansicht jedes Geräts.",
    ex_example: "Zum Beispiel „sensor.victron_“, „steckdose_tv“ oder „*_total*“. Du kannst mehrere angeben.", ex_none: "Gerade passt kein Leistungssensor.",
    ex_hides: { one: "Blendet {n} Sensor aus: {names}", other: "Blendet {n} Sensoren aus: {names}" }, ex_and_more: " und {n} weitere",
    ch_title_auto: "Gefundene Leistungssensoren", ch_title_list: "Sensoren deiner Liste", ch_visible: { one: "{n} sichtbar", other: "{n} sichtbar" }, ch_hidden: { one: "{n} ausgeblendet", other: "{n} ausgeblendet" },
    ch_tip: "Tippe einen an, um ihn aus- oder wieder einzublenden. Mit Farbpunkt: gerade über dem Schwellenwert.", ch_skipped: " {n} Solar-, Netz-, Batterie- oder Gesamtsensoren lasse ich selbst weg.",
    ch_by_pat: "„{name}“ ist durch „{p}“ ausgeblendet. Ändere das unter „Ausblenden, was beginnt mit“.", ch_back: "„{name}“ ist wieder auf der Karte.", ch_gone: "„{name}“ wird nicht mehr gezeigt. Tippe erneut, um ihn zurückzuholen.",
    ch_t_pat: "Ausgeblendet durch „{p}“", ch_t_hidden: "Ausgeblendet. Tippen zum Zeigen", ch_t_show: "{id}. Tippen zum Ausblenden", ch_empty: "Keine Leistungssensoren in W oder kW gefunden. Füge sie unter „Geräte“ hinzu.", no_data: "keine Daten",
    um_no_total: "Wähle den <b>Gesamtverbrauch des Hauses</b> und du siehst auch, was keine Steckdose misst, als weitere Zeile: „{row}“.",
    um_over: "<b>{row}</b> ergibt 0 W: deine {n} Sensoren summieren sich auf {sum}, mehr als der Gesamtverbrauch ({tot}).", um_over_s: "Einer überschneidet sich mit anderen: eine Summe, eine Phase oder ein Unterzähler. Blende ihn unten in der Sensorliste aus.",
    um_new: "<b>{row}</b> ist schon auf der Karte (gesamt − {n} Steckdosen).", um_new_s: "Damit er Details mit Stunden, Summen, Kosten und 7- und 30-Tage-Verlauf bekommt, lege seinen Sensor an. Er wird als Template-Helfer „{name}“ gespeichert.",
    um_checking: "Sensor <b>{e}</b> wird geprüft…", um_stale: "Deine Steckdosenliste hat sich geändert, seit <b>{e}</b> angelegt wurde", um_added: { one: " · {n} neu", other: " · {n} neu" }, um_removed: { one: " · {n} entfernt", other: " · {n} entfernt" },
    um_stale_s: "Aktualisiere ihn, damit „{row}“ genau deine jetzigen Steckdosen abzieht.", um_ok: "<b>{e}</b> ist aktuell: gesamt − {n} Steckdosen.",
    um_foreign: "<b>{e}</b> wird für „{row}“ verwendet.", um_foreign_s: "Die Karte hat ihn nicht angelegt, daher kann ich nicht prüfen, ob er alle Steckdosen abzieht.", um_tpl: "Vorlage anzeigen",
    um_done_upd: "Aktualisiert: zieht jetzt alle deine Steckdosen ab.", um_done_new: "Angelegt. Ab jetzt wird der Verlauf gespeichert.", um_fail: "Das hat nicht geklappt ({e}). Nutze die Vorlage unten unter Einstellungen → Helfer → Template → Sensor.",
    card_desc: "Was gerade Strom verbraucht: Geräte live sortiert, Anteil am Gesamtverbrauch, wie lange sie an sind, die Werte von heute und was es kostet.",
  },
  nl: {
    default_name: "Verbruik nu",
    devices: { one: "{n} apparaat", other: "{n} apparaten" },
    devices_on: { one: "{n} apparaat aan", other: "{n} apparaten aan" },
    share: "{devs} · {sum}, {pct}% van het huis",
    nothing_above: "Niets boven {thr}",
    per_h: "{v}/u", per_kwh: "{v}/kWh",
    rate_title: "Wat het nu per uur zou kosten van het net ({p})",
    tier_peak: "piek", tier_flat: "normaal", tier_valley: "dal",
    lvl_cheap: "goedkoop", lvl_normal: "normaal", lvl_dear: "duur", price_now: "Stroom",
    next_cheaper: "Daalt naar <b>{tier}</b> {when}", tier_until: "{tier} {until}",
    w_in: "over {d}", w_at: "om {t}", w_tom: "morgen om {t}", w_day: "op {wd} om {t}",
    u_today: "tot {t}", u_tom: "tot morgen om {t}", u_day: "tot {wd} om {t}",
    dur_m: "{m} min", dur_h: "{h} u", dur_hm: "{h} u {m} min",
    on_yesterday: "Aan sinds gisteren", on_more: "Al meer dan {d} aan", on_just: "Net aangezet", on_for: "{d} aan",
    today_e: "{e} vandaag", today_ec: "{e} · ≈ {m} vandaag",
    um_row: "Niet gemeten", um_sensor: "Niet-gemeten verbruik", um_sub: "Wat geen stekker meet · tik om de geschiedenis te bewaren",
    more_n: "Nog {n} tonen · {w}", less: "Minder tonen", seg_more: "Nog {n}: {w}", seg_rest: "Rest van het huis: {w}", seg_below: "Overige onder {thr}: {w}",
    no_sensors_t: "Geen vermogenssensoren gevonden", no_sensors_s: "Voeg ze toe in de kaarteditor, of controleer of ze in W of kW meten.",
    offline_t: "De sensoren reageren niet", offline_s: "Er is er nu geen enkele beschikbaar. Controleer de stekkers of de integratie.",
    calm_t: "Alles rustig", calm_s: "Niets zit nu boven {thr}.", calm_home: "Het huis verbruikt {w}.",
    ask_admin: "Om uren, totalen en kosten te zien zoals bij elk apparaat, bewaar ik de geschiedenis in een nieuwe sensor, <b>{name}</b>: het totaal van het huis min je {n} stekkers.",
    ask_user: "Voor de geschiedenis is de sensor ‘{name}’ nodig. Vraag een beheerder om hier te tikken om hem aan te maken.",
    btn_create: "Sensor aanmaken", btn_update: "Sensor bijwerken", btn_not_now: "Nu niet", btn_retry: "Opnieuw proberen", creating: "Aanmaken…", updating: "Bijwerken…",
    created: "Klaar: vanaf nu wordt de geschiedenis bewaard. Over een paar seconden kun je erop tikken voor de details.",
    create_fail: "Het aanmaken is niet gelukt ({e}). Je kunt het ook doen via Instellingen → Apparaten & diensten → Helpers → Template → Sensor; de sjabloon staat in de kaarteditor.",
    err_entities: "‘entities’ moet een lijst van vermogenssensoren zijn", err_wizard: "Home Assistant bood de sjabloonassistent niet aan", err_created: "niet aangemaakt", err_saved: "niet opgeslagen",
    sec_price: "Stroomprijs", sec_hide: "Sensoren verbergen", sec_adv: "Geavanceerd",
    l_name: "Naam", l_entities: "Apparaten (vermogenssensoren)", l_threshold: "Tonen vanaf", l_max_items: "Zichtbare rijen", l_total_entity: "Totaal verbruik van het huis (optioneel)",
    l_unmonitored: "Rij ‘Niet gemeten’ (wat geen stekker meet)", l_exclude_ids: "Deze sensoren verbergen", l_exclude_starts: "Verbergen wat begint met",
    l_clean_names: "Namen opschonen", l_show_details: "Tonen hoe lang het aan staat en de cijfers van vandaag", l_show_bar: "Verdelingsbalk", l_show_cost: "Geld op de kaart tonen",
    l_tariff: "Tarief", l_price_peak: "Piek", l_price_flat: "Normaal", l_price_valley: "Dal", l_buy_price: "Vaste prijs", l_buy_price_entity: "Prijssensor", l_currency: "Valuta",
    l_tap_action: "Bij tikken op een apparaat", l_default_range: "Periode van de geschiedenis", l_theme: "Thema", l_animations: "Animaties", l_language: "Taal",
    h_entities: "Laat leeg en de kaart vindt zelf de vermogenssensoren (W of kW), zonder zon, net en batterij.",
    h_total_entity: "Daarmee zie je welk deel van het huisverbruik deze apparaten nemen.",
    h_clean_names: "‘stekker tv woonkamer Vermogen’ wordt ‘Tv woonkamer’.",
    h_max_items: "De rest komt onder ‘Nog tonen’.",
    h_threshold: "Alleen apparaten boven deze waarde worden getoond: bij 10 W verschijnen die van 10 W of minder niet.",
    h_tariff_td: "Spaans 2.0TD-schema: piek 10–14 en 18–22 uur, normaal 8–10, 14–18 en 22–24 uur, dal 0–8 uur. Weekenden en nationale feestdagen volledig dal.",
    h_currency: "Leeg: de valuta van Home Assistant ({cur}). Typ een code zoals EUR, USD of CNY om die te wijzigen.",
    h_language: "Automatisch: de taal van je Home Assistant.",
    o_inherit: "Die van de Energiestroom", o_fixed: "Vaste prijs", o_td: "3 periodes (Spaans 2.0TD-tarief)", o_sensor: "Uurprijs (sensor)",
    o_history: "Geschiedenis openen", o_moreinfo: "Meer info van HA", o_none: "Niets", o_days: { one: "{n} dag", other: "{n} dagen" },
    o_auto_theme: "Automatisch (zoals Home Assistant)", o_light: "Licht", o_dark: "Donker", o_auto_lang: "Automatisch (zoals Home Assistant)",
    tf_td: "3 periodes (piek {a} · normaal {b} · dal {c} per kWh)", tf_sensor: "uurprijs ({e})", tf_fixed: "vaste prijs van {p} per kWh",
    cost_own: "Eigen tarief: {t}.", cost_fill: "Vul hieronder de prijzen in.", cost_shared: "Tarief van je Energiestroom: {t}.", cost_none: "Nog geen tarief: stel het in op je Energiestroom-kaart (geldt voor alle) of kies er hier een.",
    cost_hidden: "Verborgen op de kaart. Bij tikken op een apparaat toont de volledige weergave altijd wat het kost.", cost_shown: "Zichtbaar op de kaart en altijd in de volledige weergave van elk apparaat.",
    ex_example: "Bijvoorbeeld ‘sensor.victron_’, ‘stekker_tv’ of ‘*_total*’. Je kunt er meerdere toevoegen.", ex_none: "Er past nu geen enkele vermogenssensor.",
    ex_hides: { one: "Verbergt {n} sensor: {names}", other: "Verbergt {n} sensoren: {names}" }, ex_and_more: " en nog {n}",
    ch_title_auto: "Gevonden vermogenssensoren", ch_title_list: "Sensoren in je lijst", ch_visible: { one: "{n} zichtbaar", other: "{n} zichtbaar" }, ch_hidden: { one: "{n} verborgen", other: "{n} verborgen" },
    ch_tip: "Tik er een aan om hem te verbergen of weer te tonen. Met gekleurde stip: nu boven de drempel.", ch_skipped: " {n} sensoren van zon, net, batterij of totaal laat ik zelf weg.",
    ch_by_pat: "‘{name}’ is verborgen door ‘{p}’. Wijzig dat bij ‘Verbergen wat begint met’.", ch_back: "‘{name}’ staat weer op de kaart.", ch_gone: "‘{name}’ wordt niet meer getoond. Tik opnieuw om hem terug te halen.",
    ch_t_pat: "Verborgen door ‘{p}’", ch_t_hidden: "Verborgen. Tik om te tonen", ch_t_show: "{id}. Tik om te verbergen", ch_empty: "Geen vermogenssensoren in W of kW gevonden. Voeg ze toe bij ‘Apparaten’.", no_data: "geen gegevens",
    um_no_total: "Kies het <b>totale verbruik van het huis</b> en je ziet ook wat geen stekker meet, als extra rij: ‘{row}’.",
    um_over: "<b>{row}</b> komt uit op 0 W: je {n} sensoren tellen op tot {sum}, meer dan het totaal van het huis ({tot}).", um_over_s: "Eén overlapt met andere: een totaal, een fase of een tussenmeter. Verberg hem door erop te tikken in de sensorlijst hieronder.",
    um_new: "<b>{row}</b> staat al op de kaart (totaal − {n} stekkers).", um_new_s: "Maak de sensor aan voor details met uren, totalen, kosten en geschiedenis van 7 en 30 dagen. Hij wordt opgeslagen als sjabloonhelper ‘{name}’.",
    um_checking: "Sensor <b>{e}</b> controleren…", um_stale: "Je lijst met stekkers is veranderd sinds <b>{e}</b> is aangemaakt", um_added: { one: " · {n} nieuw", other: " · {n} nieuw" }, um_removed: { one: " · {n} verwijderd", other: " · {n} verwijderd" },
    um_stale_s: "Werk hem bij zodat ‘{row}’ precies je huidige stekkers aftrekt.", um_ok: "<b>{e}</b> is bijgewerkt: totaal − {n} stekkers.",
    um_foreign: "<b>{e}</b> wordt gebruikt voor ‘{row}’.", um_foreign_s: "De kaart heeft hem niet aangemaakt, dus ik kan niet controleren of hij al je stekkers aftrekt.", um_tpl: "Sjabloon tonen",
    um_done_upd: "Bijgewerkt: trekt nu al je stekkers af.", um_done_new: "Aangemaakt. Vanaf nu wordt de geschiedenis bewaard.", um_fail: "Dat is niet gelukt ({e}). Gebruik de sjabloon hieronder via Instellingen → Helpers → Template → Sensor.",
    card_desc: "Wat er nu stroom verbruikt: apparaten live gesorteerd, aandeel in het totaal, hoe lang ze aan staan, de cijfers van vandaag en wat het kost.",
  },
  "zh-Hans": {
    default_name: "当前用电",
    devices: { other: "{n} 个电器" },
    devices_on: { other: "{n} 个电器在用" },
    share: "{devs} · {sum}，占全屋 {pct}%",
    nothing_above: "没有超过 {thr} 的电器",
    per_h: "{v}/小时", per_kwh: "{v}/kWh",
    rate_title: "按电网价格计算，现在每小时的费用（{p}）",
    tier_peak: "峰时", tier_flat: "平时", tier_valley: "谷时",
    lvl_cheap: "便宜", lvl_normal: "一般", lvl_dear: "贵", price_now: "电价",
    next_cheaper: "{when}降至<b>{tier}</b>", tier_until: "{tier}{until}",
    w_in: "{d}后", w_at: "{t}", w_tom: "明天 {t}", w_day: "{wd} {t}",
    u_today: "至 {t}", u_tom: "至明天 {t}", u_day: "至{wd} {t}",
    dur_m: "{m} 分钟", dur_h: "{h} 小时", dur_hm: "{h} 小时 {m} 分钟",
    on_yesterday: "自昨天起开启", on_more: "已开启超过 {d}", on_just: "刚刚开启", on_for: "已开启 {d}",
    today_e: "今天 {e}", today_ec: "今天 {e} · ≈ {m}",
    um_row: "未计量", um_sensor: "未计量用电", um_sub: "没有插座计量的部分 · 点按以保存历史",
    more_n: "再显示 {n} 个 · {w}", less: "收起", seg_more: "另外 {n} 个：{w}", seg_rest: "家中其他：{w}", seg_below: "低于 {thr} 的其他电器：{w}",
    no_sensors_t: "未找到功率传感器", no_sensors_s: "请在卡片编辑器中添加，或检查它们的单位是否为 W 或 kW。",
    offline_t: "传感器没有响应", offline_s: "目前没有可用的传感器。请检查插座或集成。",
    calm_t: "一切安静", calm_s: "目前没有超过 {thr} 的电器。", calm_home: "全屋用电 {w}。",
    ask_admin: "为了像其他电器一样查看它的时长、总量和费用，我会把它的历史保存到一个新传感器 <b>{name}</b> 中：全屋总量减去你的 {n} 个插座。",
    ask_user: "查看它的历史需要传感器“{name}”。请管理员点按这里来创建。",
    btn_create: "创建传感器", btn_update: "更新传感器", btn_not_now: "以后再说", btn_retry: "重试", creating: "正在创建…", updating: "正在更新…",
    created: "完成：从现在起会保存它的历史。几秒后即可点按查看详情。",
    create_fail: "无法创建（{e}）。你也可以在“设置 → 设备与服务 → 辅助元素 → 模板 → 传感器”中手动创建；卡片编辑器中提供模板。",
    err_entities: "“entities”必须是功率传感器列表", err_wizard: "Home Assistant 没有提供模板向导", err_created: "未创建", err_saved: "未保存",
    sec_price: "电价", sec_hide: "隐藏传感器", sec_adv: "高级",
    l_name: "名称", l_entities: "电器（功率传感器）", l_threshold: "显示阈值", l_max_items: "可见行数", l_total_entity: "全屋总用电（可选）",
    l_unmonitored: "“未计量”行（没有插座计量的部分）", l_exclude_ids: "隐藏这些传感器", l_exclude_starts: "隐藏以此开头的",
    l_clean_names: "简化名称", l_show_details: "显示已开启时长和今天的数据", l_show_bar: "占比条", l_show_cost: "在卡片上显示费用",
    l_tariff: "电价方案", l_price_peak: "峰时", l_price_flat: "平时", l_price_valley: "谷时", l_buy_price: "固定电价", l_buy_price_entity: "电价传感器", l_currency: "货币",
    l_tap_action: "点按电器时", l_default_range: "历史范围", l_theme: "主题", l_animations: "动画", l_language: "语言",
    h_entities: "留空时，卡片会自动查找功率传感器（W 或 kW），并排除太阳能、电网和电池。",
    h_total_entity: "设置后可以看到这些电器占全屋用电的比例。",
    h_clean_names: "“插座 客厅电视 功率”会显示为“客厅电视”。",
    h_max_items: "其余的放在“再显示”中。",
    h_threshold: "只显示功率高于此值的电器：设为 10 W 时，10 W 及以下的不显示。",
    h_tariff_td: "西班牙 2.0TD 时段：峰时 10–14 点和 18–22 点，平时 8–10、14–18 和 22–24 点，谷时 0–8 点。周末和全国节假日全天为谷时。",
    h_currency: "留空：使用 Home Assistant 的货币（{cur}）。输入 EUR、USD 或 CNY 等代码即可更改。",
    h_language: "自动：使用你的 Home Assistant 语言。",
    o_inherit: "使用能量流卡片的设置", o_fixed: "固定电价", o_td: "三个时段（西班牙 2.0TD）", o_sensor: "分时电价（传感器）",
    o_history: "打开历史", o_moreinfo: "HA 详细信息", o_none: "无", o_days: { other: "{n} 天" },
    o_auto_theme: "自动（跟随 Home Assistant）", o_light: "浅色", o_dark: "深色", o_auto_lang: "自动（跟随 Home Assistant）",
    tf_td: "三个时段（峰时 {a} · 平时 {b} · 谷时 {c} 每 kWh）", tf_sensor: "分时电价（{e}）", tf_fixed: "固定电价 {p} 每 kWh",
    cost_own: "本卡片电价：{t}。", cost_fill: "请填写下面的价格。", cost_shared: "能量流卡片的电价：{t}。", cost_none: "还没有电价：请在能量流卡片中设置（所有卡片通用），或在这里选择。",
    cost_hidden: "卡片上已隐藏。点按电器时，详情页始终显示费用。", cost_shown: "卡片上显示，并且在每个电器的详情页中始终显示。",
    ex_example: "例如“sensor.victron_”、“plug_tv”或“*_total*”。可以添加多个。", ex_none: "目前没有匹配的功率传感器。",
    ex_hides: { other: "隐藏 {n} 个传感器：{names}" }, ex_and_more: " 等另外 {n} 个",
    ch_title_auto: "找到的功率传感器", ch_title_list: "你列表中的传感器", ch_visible: { other: "{n} 个可见" }, ch_hidden: { other: "{n} 个已隐藏" },
    ch_tip: "点按一个即可隐藏或重新显示。带彩色圆点的表示当前高于阈值。", ch_skipped: " 已自动排除 {n} 个太阳能、电网、电池或总量传感器。",
    ch_by_pat: "“{name}”被“{p}”隐藏。请在“隐藏以此开头的”中修改。", ch_back: "“{name}”已回到卡片上。", ch_gone: "“{name}”将不再显示。再点一次即可恢复。",
    ch_t_pat: "被“{p}”隐藏", ch_t_hidden: "已隐藏。点按显示", ch_t_show: "{id}。点按隐藏", ch_empty: "未找到单位为 W 或 kW 的功率传感器。请在“电器”中添加。", no_data: "无数据",
    um_no_total: "选择<b>全屋总用电</b>后，还会多出一行显示没有插座计量的部分：“{row}”。",
    um_over: "<b>{row}</b> 为 0 W：你的 {n} 个传感器合计 {sum}，超过了全屋总量（{tot}）。", um_over_s: "其中有传感器与其他传感器重叠：总量、某一相或分表。请在下方传感器列表中点按将其隐藏。",
    um_new: "<b>{row}</b> 已显示在卡片上（总量 − {n} 个插座）。", um_new_s: "创建它的传感器后，即可查看时长、总量、费用以及 7 天和 30 天历史。它会保存为模板辅助元素“{name}”。",
    um_checking: "正在检查传感器 <b>{e}</b>…", um_stale: "自 <b>{e}</b> 创建以来，你的插座列表已变化", um_added: { other: " · 新增 {n} 个" }, um_removed: { other: " · 移除 {n} 个" },
    um_stale_s: "更新后，“{row}”会准确减去你现在的插座。", um_ok: "<b>{e}</b> 已是最新：总量 − {n} 个插座。",
    um_foreign: "“{row}”使用 <b>{e}</b>。", um_foreign_s: "它不是由卡片创建的，因此无法检查它是否减去了所有插座。", um_tpl: "查看模板",
    um_done_upd: "已更新：现在会减去你所有的插座。", um_done_new: "已创建。从现在起会保存它的历史。", um_fail: "操作失败（{e}）。请在“设置 → 辅助元素 → 模板 → 传感器”中使用下方模板。",
    card_desc: "正在用电的电器：实时排序、总量占比、各自已开启多久、今天的数据以及费用。",
  },
};
/* Nombres del sensor «sin medir» en todos los idiomas (para reconocerlo aunque se cambie de idioma) */
const CW_UM_NAMES = CW_WI.LANGS.map((l) => CW_I18N[l].um_sensor);
const CW_UM_IDS = ["sensor.consumo_sin_medir", "sensor.unmeasured_consumption", "sensor.consum_sense_mesurar", "sensor.nicht_gemessener_verbrauch", "sensor.niet_gemeten_verbruik", "sensor.wei_ji_liang_yong_dian"];


/* Colores fijos por aparato: la fila, su icono y su trozo de barra comparten color */
const CW_PAL = ["#FFB020", "#38BDF8", "#4ADE80", "#FB7185", "#2DD4BF", "#F97316", "#A78BFA", "#FACC15", "#60A5FA", "#F472B6"];
const cap = (x) => String(x).charAt(0).toUpperCase() + String(x).slice(1);
const cRgb = (hex) => { const h = hex.replace("#", ""); return [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16)).join(","); };

/* ---------- iconos (viewBox 24) ---------- */
const CW_ICONS = {
  plug: '<path d="M9 2.5v4.5M15 2.5v4.5"/><path d="M6.5 7h11v3.5a5.5 5.5 0 0 1-11 0z"/><path d="M12 16v5.5"/>',
  bulb: '<path d="M9.5 18h5M10.5 21h3"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.4 1.1 2.2h5c0-.8.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>',
  fridge: '<rect x="6" y="2.5" width="12" height="19" rx="2.2"/><path d="M6 10h12M9 5.5v2M9 13v3"/>',
  drop: '<path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>',
  tv: '<rect x="2.5" y="4.5" width="19" height="13" rx="2"/><path d="M8 21h8M12 17.5V21"/>',
  heatpump: '<rect x="2.5" y="5" width="19" height="14" rx="2.2"/><circle cx="9" cy="12" r="4"/><path d="M9 8.6v6.8M5.6 12h6.8"/><path d="M16 9.5h2.5M16 12h2.5M16 14.5h2.5"/>',
  ac: '<path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8 20.2 7.2"/><path d="M9.6 4.4 12 6.4l2.4-2M9.6 19.6 12 17.6l2.4 2"/>',
  washer: '<rect x="4" y="2.5" width="16" height="19" rx="2.2"/><circle cx="12" cy="13.2" r="4.8"/><path d="M7.5 6h.01M10.5 6h3"/>',
  oven: '<rect x="3" y="3" width="18" height="18" rx="2.2"/><path d="M3 8h18"/><rect x="7" y="11.5" width="10" height="6" rx="1"/><path d="M7 5.5h.01M10.5 5.5h.01"/>',
  server: '<rect x="4" y="3" width="16" height="7" rx="1.6"/><rect x="4" y="14" width="16" height="7" rx="1.6"/><path d="M8 6.5h.01M8 17.5h.01M12 10v4"/>',
  car: '<path d="M4 16.5v-4.5l2.2-5h11.6L20 12v4.5z"/><path d="M4 12h16"/><circle cx="7.5" cy="16.5" r="1.7"/><circle cx="16.5" cy="16.5" r="1.7"/>',
  flame: '<path d="M12 21a6 6 0 0 0 6-6c0-4-3-6-4-10-2 2-3 3.5-3 5.5-1-.5-2-1.5-2-3C7.5 9.5 6 12 6 15a6 6 0 0 0 6 6z"/>',
  unmon: '<path d="M3 11.2 12 4l9 7.2"/><path d="M5.6 9.4V20.5h12.8V9.4" stroke-dasharray="2.2 2.4"/><path d="M10.2 12.6a1.9 1.9 0 1 1 2.7 1.7c-.6.3-.9.7-.9 1.3M12 17.9h.01"/>',
  bolt: '<path d="M13 2 5 13.5h6L10 22l9-12h-6z"/>',
  leaf: '<path d="M5 19c0-8 5-13.5 14-14-.5 9-6 14-14 14z"/><path d="M5 19c3-4 6-6.5 9-8"/>',
};
const CW_RULES = [
  /* palabras en es · en · ca · de · nl · zh */
  [/aerotermia|bomba de calor|bomba de calor|heat ?pump|caldera|boiler|w[äa]rmepumpe|warmtepomp|heizung|cv.?ketel|热泵|锅炉/i, "heatpump"],
  [/\ba\/?c\b|aire|clima|split|aircon|acondicionado|condicionat|klima|airco|空调/i, "ac"],
  [/nevera|frigo|fridge|congelador|freezer|refrigerador|frigor[ií]fic|k[üu]hlschrank|gefrier|koelkast|vriezer|冰箱|冰柜/i, "fridge"],
  [/termo|calentador|water heater|\bacs\b|radiador|estufa|heater|escalfador|boiler|warmwasser|heizl[üu]fter|kachel|热水器|暖气|取暖/i, "flame"],
  [/bomba|pump|agua|water|piscina|pool|depuradora|riego|aigua|reg\b|pumpe|wasser|pomp|zwembad|水泵|泳池/i, "drop"],
  [/tele|\btv\b|televis|proyector|projector|monitor|consola|fernseher|beamer|电视|投影/i, "tv"],
  [/\bluz\b|luces|l[aá]mpara|light|lamp|\bled\b|iluminaci|\bllum|llums|licht|leuchte|verlichting|灯/i, "bulb"],
  [/lavadora|lavavajillas|secadora|washer|dryer|dishwasher|rentadora|rentaplats|assecadora|waschmaschine|trockner|sp[üu]lmaschine|wasmachine|droger|vaatwasser|洗衣机|烘干机|洗碗机/i, "washer"],
  [/horno|oven|vitro|placa|cocina|microondas|inducci|cafetera|kettle|hervidor|freidora|forn\b|cuina|microones|backofen|herd|mikrowelle|kaffee|wasserkocher|magnetron|koffie|waterkoker|kookplaat|烤箱|微波炉|电磁炉|咖啡|水壶/i, "oven"],
  [/ordenador|\bpc\b|servidor|server|\bnas\b|router|rack|computer|\bmac\b|switch de red|ordinador|rechner|电脑|服务器|路由器/i, "server"],
  [/coche|\bcar\b|\bev\b|wallbox|cargador|charger|cotxe|carregador|auto\b|ladestation|laadpaal|电动车|充电桩|汽车/i, "car"],
];
const cwIconKey = (txt) => (CW_RULES.find(([re]) => re.test(txt)) || [0, "plug"])[1];
const cwSvg = (k) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${CW_ICONS[k] || CW_ICONS.plug}</svg>`;

/* Nombres limpios: «enchufe acc dormitorio enchufe AC dormitorio Potencia» → «AC dormitorio» */
const CW_PREFIX = ["smart plug", "enchufe", "plug", "toma", "socket", "sonoff", "shelly", "tasmota", "endoll", "steckdose", "zwischenstecker", "stekker", "stopcontact"];
function cwClean(raw) {
  let s = String(raw || "").replace(/_+/g, " ").trim();
  s = s.replace(/\b(potencia|power|consumo|current power|watts?|energ[ií]a|pot[eè]ncia|consum|leistung|verbrauch|vermogen|verbruik)\b/gi, " ").replace(/功率|用电|耗电|能耗/g, " ").replace(/\s+/g, " ").trim();
  s = s.replace(/^(智能插座|插座)\s*/, "").trim();
  const t = s.split(" ");
  if (t.length >= 4) {
    const f = t[0].toLowerCase(), k = t.findIndex((w, i) => i > 0 && w.toLowerCase() === f);
    if (k > 0 && t.length - k >= 2) s = t.slice(k).join(" ");
  }
  const re = new RegExp(`^(${CW_PREFIX.join("|")})\\s+`, "i");
  if (re.test(s) && s.replace(re, "").length > 1) s = s.replace(re, "");
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : String(raw || "");
}

/* Exclusiones: entidad exacta, prefijo («sensor.victron_», «victron», «Enchufe tele») o comodín («*_total*»).
   cwWhy dice por qué se oculta una entidad: { by: "id" } o { by: "pat", p: "texto" }. */
const cwListOf = (v) => (Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : []).map((x) => String(typeof x === "object" && x ? x.entity || "" : x).trim()).filter(Boolean);
function cwWhy(hass, exclude, id) {
  const ex = cwListOf(exclude), lid = id.toLowerCase();
  const nm = String(hass?.states?.[id]?.attributes?.friendly_name || "").toLowerCase();
  for (const raw of ex) {
    const r = raw.toLowerCase();
    if (r.includes("*")) {
      const re = new RegExp(`^${r.split("*").map((t) => t.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*")}$`);
      if (re.test(lid) || re.test(nm)) return { by: "pat", p: raw };
    } else if (hass?.states?.[r] || r === lid) {
      if (r === lid) return { by: "id" };
    } else if (lid.startsWith(r) || lid.startsWith(`sensor.${r}`) || nm.startsWith(r)) return { by: "pat", p: raw };
  }
  return null;
}
function cwExcluder(list, hass) { return cwListOf(list).length ? (id) => !!cwWhy(hass, list, id) : () => false; }
const cwIsPower = (st) => { const u = String(st?.attributes?.unit_of_measurement || "").toLowerCase(); return (u === "w" || u === "kw") && (!st.attributes.device_class || st.attributes.device_class === "power"); };
/* Todo lo que la tarjeta vigilaría sin exclusiones (lo comparten tarjeta y editor) */
const CW_SKIP = /solar|\bsun\b|\bpv\b|fotov|grid|\bred\b|import|export|bater|battery|inver|total|\bcasa\b|house|\bhome\b|hogar|whole|\bmains?\b|victron|phase|\bfase|consumption|\bload\b|consumo (total|casa|general|vivienda)|sin.?medir|no.?monitoriz|unmonitored|unmeasured|sense.?mesurar|nicht.?gemessen|niet.?gemeten|wei_ji_liang|batter|zonne|photovolt|\bnetz|xarxa|\bhaus\b|\bhuis\b|gesamt|totaal|太阳能|光伏|电网|电池|总用电|未计量/i;
function cwAll(hass, c) {
  const s = hass?.states || {};
  if (Array.isArray(c.entities) && c.entities.length) return { ids: c.entities.map((e) => (typeof e === "string" ? e : e?.entity)).filter(Boolean), skipped: 0 };
  let skipped = 0;
  const ids = Object.keys(s).filter((id) => {
    if (!id.startsWith("sensor.") || id === c.total_entity || !cwIsPower(s[id])) return false;
    if (CW_SKIP.test(`${id} ${s[id].attributes?.friendly_name || ""}`)) { skipped++; return false; }
    return true;
  });
  return { ids, skipped };
}

/* ---------- Precio de la luz: el mismo que publica el Río de energía (energy-wow-card.js) ----------
   Formato compartido: { tariff: fixed | 2.0td | sensor, buy_price, buy_price_entity, price_peak, price_flat, price_valley, currency } */
const CW_HOLI = ["1-1", "1-6", "5-1", "8-15", "10-12", "11-1", "12-6", "12-8", "12-25"];
function cwTd(t) {
  const d = new Date(t), wd = d.getDay(), h = d.getHours();
  if (wd === 0 || wd === 6 || CW_HOLI.includes(`${d.getMonth() + 1}-${d.getDate()}`) || h < 8) return "valley";
  return (h >= 10 && h < 14) || (h >= 18 && h < 22) ? "peak" : "flat";
}
const CW_TD_NAME = { peak: "punta", flat: "llano", valley: "valle" };
const CW_TD_COL = { peak: "251,113,133", flat: "251,191,36", valley: "74,222,128" };
const CW_PRICE_KEYS = ["tariff", "buy_price", "buy_price_entity", "price_peak", "price_flat", "price_valley", "currency"];
const cOk = (x) => x !== undefined && x !== null && x !== "" && !isNaN(Number(x));
const cPriceF = (st) => { const u = String(st?.attributes?.unit_of_measurement || "").toLowerCase(); return /mwh/.test(u) ? 0.001 : /kwh/.test(u) ? 1 : /wh/.test(u) ? 1000 : 1; };
function cwOwnPrice(c) {
  if (!c || !c.tariff || c.tariff === "inherit") return null;
  const p = {};
  CW_PRICE_KEYS.forEach((k) => { if (c[k] !== undefined && c[k] !== "") p[k] = c[k]; });
  const has = p.tariff === "sensor" ? !!p.buy_price_entity || cOk(p.buy_price) : p.tariff === "2.0td" ? [p.price_peak, p.price_flat, p.price_valley].some(cOk) : cOk(p.buy_price);
  return has ? p : null;
}
function cwShared() { if (window.__wowPrice) return window.__wowPrice; try { return JSON.parse(localStorage.getItem("wow-energy-price") || "null"); } catch (e) { return null; } }
/* show_cost solo oculta los euros en la tarjeta: la vista ampliada de cada aparato los muestra siempre */
function cwPriceCfg(c) {
  const own = cwOwnPrice(c);
  if (own) return { ...own, src: "own" };
  const sh = cwShared();
  return sh && sh.tariff ? { ...sh, src: "shared" } : null;
}
const cwTariffTxt = (p, lang, T, cur) => {
  const f = (v) => (cOk(v) ? CW_WI.money(Number(v), lang, cur, 1) : "–");
  return p.tariff === "2.0td" ? T("tf_td", { a: f(p.price_peak), b: f(p.price_flat), c: f(p.price_valley) }) : p.tariff === "sensor" ? T("tf_sensor", { e: p.buy_price_entity || "–" }) : T("tf_fixed", { p: f(p.buy_price) });
};
/* Importe: con la moneda de HA y el formato de cada país; lo que no llega a la unidad mínima, «< 0,01 €» */
function cMoney(v, lang, cur = "EUR") {
  if (v === null || v === undefined || isNaN(v)) return "–";
  const u = CW_WI.minUnit(lang, cur);
  if (v > 0 && v < u / 2) return `< ${CW_WI.money(u, lang, cur)}`;
  return CW_WI.money(v, lang, cur);
}

/* ---------- «Sin medir»: consumo de la casa que no mide ningún enchufe ----------
   Se calcula en vivo (total − enchufes). Para tener historial se guarda en un ayudante de plantilla de HA. */
const CW_UM_HEX = "#94A3B8";
function cwUmFind(hass, c) {
  const s = hass?.states || {};
  if (c.unmonitored_entity) return s[c.unmonitored_entity] ? c.unmonitored_entity : null;
  const byId = CW_UM_IDS.find((id) => s[id]);
  if (byId) return byId;
  return Object.keys(s).find((id) => id.startsWith("sensor.") && CW_UM_NAMES.includes(s[id].attributes?.friendly_name)) || null;
}
function cwUmTemplate(hass, total, ids) {
  const f = (id) => { const u = String(hass?.states[id]?.attributes?.unit_of_measurement || "W").toLowerCase(); return u === "kw" ? " * 1000" : u === "mw" ? " * 1000000" : ""; };
  const list = ids.length ? ids.map((id) => `  states('${id}') | float(0)${f(id)}`).join(",\n") : "  0";
  return `{# WOW Cards · home consumption that no plug measures #}
{% if states('${total}') in ['unknown', 'unavailable'] %}{{ none }}{% else %}
{% set total = states('${total}') | float(0)${f(total)} %}
{% set medidos = [
${list}
] | sum %}
{{ [total - medidos, 0] | max | round(0) }}{% endif %}`;
}
const cwUmIds = (tpl) => [...String(tpl || "").matchAll(/states\('([^']+)'\)/g)].map((m) => m[1]);
const CW_UM_OPTS = { unit_of_measurement: "W", device_class: "power", state_class: "measurement" };
async function cwUmCreate(hass, tpl, name, T) {
  let r = await hass.callApi("POST", "config/config_entries/flow", { handler: "template", show_advanced_options: false });
  if (r.type === "menu") r = await hass.callApi("POST", `config/config_entries/flow/${r.flow_id}`, { next_step_id: "sensor" });
  if (r.type !== "form") throw new Error(T("err_wizard"));
  r = await hass.callApi("POST", `config/config_entries/flow/${r.flow_id}`, { name, state: tpl, ...CW_UM_OPTS });
  if (r.type !== "create_entry") throw new Error(r.errors ? Object.values(r.errors).join(", ") : T("err_created"));
  return r;
}
async function cwUmEntry(hass) {
  const r = await hass.callWS({ type: "config_entries/get", domain: "template" });
  return (r || []).find((e) => CW_UM_NAMES.includes(e.title)) || null;
}
/* Lee la plantilla guardada abriendo y cerrando su ventana de opciones */
async function cwUmRead(hass, entryId) {
  const r = await hass.callApi("POST", "config/config_entries/options/flow", { handler: entryId });
  try {
    const f = (r.data_schema || []).find((x) => x.name === "state");
    return f?.description?.suggested_value ?? f?.default ?? null;
  } finally { try { await hass.callApi("DELETE", `config/config_entries/options/flow/${r.flow_id}`); } catch (e) { /* ya cerrada */ } }
}
async function cwUmUpdate(hass, entryId, tpl, T) {
  const r = await hass.callApi("POST", "config/config_entries/options/flow", { handler: entryId });
  const d = await hass.callApi("POST", `config/config_entries/options/flow/${r.flow_id}`, { state: tpl, ...CW_UM_OPTS });
  if (d.type !== "create_entry") throw new Error(d.errors ? Object.values(d.errors).join(", ") : T("err_saved"));
}

async function cwHistory(hass, ids, t0, t1) {
  const r = await hass.callWS({
    type: "history/history_during_period", start_time: new Date(t0).toISOString(), end_time: new Date(t1).toISOString(),
    entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false,
  });
  const out = {};
  ids.forEach((id) => {
    const a = [];
    for (const e of r?.[id] || []) {
      const t = e.lu != null ? e.lu * 1000 : e.lc != null ? e.lc * 1000 : Date.parse(e.last_updated || e.last_changed);
      if (!isNaN(t)) a.push([t, cNum(e.s !== undefined ? e.s : e.state)]);
    }
    out[id] = a.sort((x, y) => x[0] - y[0]);
  });
  return out;
}

/* =====================================================================
 * Estilos
 * ===================================================================== */
const CWC_CSS = `
:host{display:block;height:100%;--fg:255,255,255}
:host([wow-light]){--fg:15,23,42}
ha-card{display:block;position:relative;height:100%;box-sizing:border-box;overflow:hidden;isolation:isolate;border-radius:var(--ha-card-border-radius,12px);background:linear-gradient(155deg,#1e212b 0%,#111318 100%);border:1px solid rgba(255,255,255,.07);box-shadow:var(--ha-card-box-shadow,none);color:#fff;font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased;container-type:inline-size;--rgb:148,163,184;--k:.1;transition:border-color 1s}
ha-card.on{border-color:rgba(var(--rgb),.22)}
:host([wow-light]) ha-card{background:linear-gradient(155deg,#ffffff 0%,#f1f4f9 100%);border-color:rgba(15,23,42,.08);color:#0f172a;box-shadow:var(--ha-card-box-shadow,0 1px 2px rgba(15,23,42,.05),0 12px 28px -18px rgba(var(--rgb),.55))}
:host([wow-light]) ha-card.on{border-color:rgba(var(--rgb),.32)}
.glow{position:absolute;right:-18%;top:-40%;width:75%;height:110%;background:radial-gradient(closest-side,rgba(var(--rgb),.6),transparent);opacity:var(--k);transition:opacity 1.2s,background 1.2s;z-index:-1;pointer-events:none}
:host([wow-light]) .glow{opacity:calc(var(--k) * .55)}
.wrap{padding:14px 16px 10px}
.ico{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;overflow:visible}
ha-icon{--mdc-icon-size:20px;display:flex}
/* cabecera */
.hd{display:flex;align-items:center;gap:12px;min-width:0}
.hb{width:38px;height:38px;flex:none;border-radius:50%;display:grid;place-items:center;background:rgba(var(--rgb),.16);color:rgb(var(--rgb));transition:background .8s,color .8s}
.on .hb .ico{animation:pulse 2.4s ease-in-out infinite;transform-origin:center}
.ht{flex:1;min-width:0}
.nm{font-size:15px;font-weight:500;opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sb{font-size:12.5px;opacity:.62;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tot{font-size:30px;font-weight:600;letter-spacing:-.025em;font-variant-numeric:tabular-nums;white-space:nowrap;line-height:1;text-align:right}
.tot small{font-size:.48em;font-weight:500;opacity:.6;margin-left:3px;letter-spacing:0}
.tw{flex:none;display:flex;flex-direction:column;align-items:flex-end;min-width:0}
.eh{font-size:12.5px;font-weight:600;margin-top:4px;white-space:nowrap;font-variant-numeric:tabular-nums;color:rgb(var(--ec,var(--rgb)));opacity:.95}
.eh:empty{display:none}
:host([wow-light]) .eh{color:color-mix(in srgb,rgb(var(--ec,var(--rgb))) 62%,#0f172a)}
.tl{display:flex;align-items:center;gap:8px;margin-top:12px;font-size:12.5px;min-width:0}
.tl:empty{display:none}
.tp{flex:none;display:inline-flex;align-items:center;gap:6px;padding:3px 10px 3px 8px;border-radius:999px;font-weight:600;color:rgb(var(--c));background:rgba(var(--c),.15);white-space:nowrap;font-variant-numeric:tabular-nums;transition:color .6s,background .6s}
.tp i{width:7px;height:7px;border-radius:50%;background:currentColor;flex:none}
.tp span{font-weight:500;opacity:.85}
.tn{opacity:.68;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.tn b{font-weight:600;opacity:1}
:host([wow-light]) .tp{color:color-mix(in srgb,rgb(var(--c)) 62%,#0f172a)}
.rvw{display:flex;flex-direction:column;align-items:flex-end}
.re{font-size:11.5px;opacity:.62;margin-top:2px;white-space:nowrap;font-variant-numeric:tabular-nums}
.re:empty{display:none}
/* barra de reparto */
.mix{display:flex;gap:2px;height:8px;margin:14px 0 4px;border-radius:5px;overflow:hidden;background:rgba(var(--fg),.06)}
.mix i{display:block;height:100%;flex:none;background:rgb(var(--c));transition:width .7s cubic-bezier(.3,1.1,.4,1),opacity .25s}
.mix i.rest{background:rgba(var(--fg),.16)}
.mix.hl i:not(.on){opacity:.22}
/* filas */
.rows{position:relative;margin-top:6px}
.row{position:relative;display:grid;grid-template-columns:36px minmax(0,1fr) auto;align-items:center;column-gap:12px;padding:8px 10px;margin:0 -10px;border-radius:14px;cursor:pointer;outline:none;-webkit-tap-highlight-color:transparent;transition:background .2s,transform .15s;overflow:hidden}
.row:hover{background:rgba(var(--fg),.05)}
.row:active{transform:scale(.985)}
.row:focus-visible{box-shadow:inset 0 0 0 2px rgba(var(--c),.8)}
.row.out{pointer-events:none}
.rb{width:36px;height:36px;border-radius:12px;display:grid;place-items:center;background:rgba(var(--c),.15);color:rgb(var(--c));transition:box-shadow .8s}
.row.top .rb{box-shadow:0 0 18px -2px rgba(var(--c),.55)}
:host([wow-light]) .rb,:host([wow-light]) .hb{color:color-mix(in srgb,rgb(var(--c,var(--rgb))) 66%,#0f172a)}
:host([wow-light]) .hb{color:color-mix(in srgb,rgb(var(--rgb)) 66%,#0f172a)}
:host([wow-light]) .row.top .rb{box-shadow:0 4px 14px -6px rgba(var(--c),.7)}
.rm{min-width:0}
.rn{font-size:14.5px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rs{font-size:12px;opacity:.6;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-height:15px}
.rt{height:3px;border-radius:2px;background:rgba(var(--fg),.06);margin-top:6px;overflow:hidden}
.rt i{display:block;height:100%;width:0;border-radius:2px;background:rgb(var(--c));transition:width .7s cubic-bezier(.3,1.1,.4,1)}
.rv{font-size:17px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap;text-align:right;letter-spacing:-.01em}
.rv small{font-size:.66em;opacity:.6;font-weight:500;margin-left:2px;letter-spacing:0}
.row.in .rb{animation:flash 1.1s ease-out}
.row.um .rb{background:rgba(var(--c),.1);box-shadow:inset 0 0 0 1.5px rgba(var(--c),.45)}
.ask{grid-column:1/-1;margin:10px 0 2px;padding:10px 12px;border-radius:12px;background:rgba(var(--fg),.05);font-size:13px;line-height:1.45;cursor:default;animation:askin .22s ease-out}
.ask p{margin:0;opacity:.85}
.ask b{font-weight:600}
.ask .okt{color:#4ADE80;opacity:1}
:host([wow-light]) .ask .okt{color:#15803d}
.ab{display:flex;gap:8px;margin-top:9px;flex-wrap:wrap}
.ab button{all:unset;cursor:pointer;padding:7px 14px;border-radius:999px;font-weight:600;font-size:13px;background:rgba(var(--fg),.08);transition:opacity .2s,transform .15s}
.ab button:active{transform:scale(.96)}
.ab button:focus-visible{box-shadow:0 0 0 2px rgba(var(--fg),.5)}
.ab .ok{background:rgb(var(--fg));color:#111318}
:host([wow-light]) .ab .ok{color:#fff}
.ab button[disabled]{opacity:.55;pointer-events:none}
@keyframes askin{from{opacity:0;transform:translateY(-4px)}}
.more{all:unset;box-sizing:border-box;display:none;cursor:pointer;width:calc(100% + 20px);margin:2px -10px 0;padding:9px 10px;border-radius:12px;font-size:13px;font-weight:500;opacity:.72;text-align:center;transition:background .2s,opacity .2s}
.more:hover{background:rgba(var(--fg),.05);opacity:1}
.more:focus-visible{box-shadow:inset 0 0 0 2px rgba(var(--fg),.35)}
/* vacío */
.emp{display:none;align-items:center;gap:12px;padding:16px 0 8px}
.emp .eb{width:36px;height:36px;flex:none;border-radius:12px;display:grid;place-items:center;background:rgba(74,222,128,.14);color:#4ADE80}
:host([wow-light]) .emp .eb{color:#15803d}
.emp.warn .eb{background:rgba(250,204,21,.14);color:#FACC15}
:host([wow-light]) .emp.warn .eb{color:#a16207}
.emp b{display:block;font-size:14.5px;font-weight:500}
.emp span{display:block;font-size:12.5px;opacity:.62;margin-top:1px;line-height:1.4}
@container (max-width:300px){.wrap{padding:12px 12px 8px}.tot{font-size:24px}.row{column-gap:10px;grid-template-columns:32px minmax(0,1fr) auto}.rb{width:32px;height:32px;border-radius:10px}.rv{font-size:15px}.hb{width:32px;height:32px}}
@keyframes pulse{50%{transform:scale(.86);opacity:.75}}
@keyframes flash{0%{box-shadow:0 0 0 0 rgba(var(--c),.75)}100%{box-shadow:0 0 0 12px rgba(var(--c),0)}}
@media (prefers-reduced-motion:reduce){*{animation:none !important;transition:none !important}}
`;

/* =====================================================================
 * Tarjeta
 * ===================================================================== */
class ConsumptionWowCard extends HTMLElement {
  constructor() {
    super();
    this._pts = {}; this._q = new Set(); this._ord = []; this._shown = new Set(); this._cmap = new Map(); this._rowsEl = new Map(); this._seg = new Map();
    this._exp = false; this._vis = true;
  }
  static getStubConfig() { return { threshold: 10 }; }
  static getConfigElement() { return cwEditor(); }
  setConfig(c) {
    if (c && c.entities && !Array.isArray(c.entities)) throw new Error(CW_WI.t(CW_I18N, CW_WI.lang(this._hass, c), "err_entities"));
    this._config = { threshold: 10, max_items: 8, clean_names: true, show_bar: true, show_details: true, tap_action: "history", animations: true, ...c };
    this._cands = null; this._candAt = 0;
    this._build();
    if (this._hass) { this._theme(); this._update(); }
  }
  getCardSize() { return 2 + Math.min(this._ord.length || 1, Number(this._config?.max_items) || 8); }
  getGridOptions() { return { columns: 12, min_columns: 4 }; }
  getLayoutOptions() { return { grid_columns: 4 }; }
  /* _lang: formato de números y fechas · _tl: idioma de los textos · _t(): traducir */
  get _lang() { return CW_WI.fmtLang(this._hass, this._config); }
  get _tl() { return CW_WI.lang(this._hass, this._config); }
  _t(k, v) { return CW_WI.t(CW_I18N, this._tl, k, v); }
  /* Moneda: la de la tarjeta, la de la tarifa compartida o la de Home Assistant */
  get _curCode() { return CW_WI.currency(this._hass, { currency: this._config.currency || this._pc?.currency }); }
  get _thr() { return Math.max(0, Number(this._config.threshold) || 0); }
  get _anim() { return this._config.animations !== false && !cReduce(); }

  connectedCallback() {
    this._io = new IntersectionObserver((en) => { this._vis = en[0].isIntersecting; });
    this._io.observe(this);
    this._tick = setInterval(() => { if (this._vis && !document.hidden) this._subs(); }, 30e3);
    this._refresh = setInterval(() => { if (!document.hidden) this._reload(); }, 15 * C_MIN);
    this._onPrice = () => { this._ppts = null; this._pullPrice(); this._update(); };
    window.addEventListener("wow-price", this._onPrice);
  }
  disconnectedCallback() {
    this._io?.disconnect(); clearInterval(this._tick); clearInterval(this._refresh);
    window.removeEventListener("wow-price", this._onPrice);
    if (this._dlg) this._dlg.close(true);
  }

  set hass(h) {
    const old = this._hass;
    this._hass = h;
    if (!this._card) this._build();
    this._theme();
    const pid = this._priceId();
    if (pid && this._ppts && old && old.states[pid] !== h.states[pid]) { const v = cNum(h.states[pid]?.state); if (v !== null) this._ppts.push([Date.now(), v * cPriceF(h.states[pid])]); }
    /* Home Assistant cambia de idioma o de moneda sin recargar: se redibuja al momento */
    const lk = `${this._tl}|${this._lang}|${this._curCode}`, relang = lk !== this._lk;
    this._lk = lk;
    if (!old || !this._done || relang || this._ids().some((id) => old.states[id] !== h.states[id])) this._update();
    if (this._dlg && this._proxy) this._proxy.hass = h;
  }

  _theme() {
    const t = this._config?.theme || "auto";
    let dark;
    if (t === "dark") dark = true;
    else if (t === "light") dark = false;
    else {
      const d = this._hass?.themes?.darkMode;
      if (typeof d === "boolean") dark = d;
      else { try { dark = window.matchMedia("(prefers-color-scheme: dark)").matches; } catch (e) { dark = true; } }
    }
    this.toggleAttribute("wow-light", !dark);
  }

  /* ---------- entidades ---------- */
  _list() {
    const c = this._config, s = this._hass?.states || {}, now = Date.now();
    if (this._cands && now - this._candAt < 60e3) return this._cands;
    const hide = cwExcluder(c.exclude, this._hass);
    const meta = new Map((Array.isArray(c.entities) ? c.entities : []).filter((e) => e && typeof e === "object").map((e) => [e.entity, e]));
    this._cands = cwAll(this._hass, c).ids.filter((id) => !hide(id)).map((id) => meta.get(id) || { entity: id });
    this._candAt = now;
    return this._cands;
  }
  /* Los enchufes que cuenta la tarjeta (sin los ocultos): «Sin medir» es exactamente el resto que se ve */
  _measured() { return this._list().map((e) => e.entity).filter((id) => id !== this._config.total_entity && id !== this._umId); }
  _ids() {
    const c = this._config, um = c.unmonitored !== false && c.total_entity ? cwUmFind(this._hass, c) || c.unmonitored_entity || "sensor.consumo_sin_medir" : null;
    return [...this._list().map((e) => e.entity), c.total_entity, this._priceId(), um].filter(Boolean);
  }

  /* ---------- precio ---------- */
  get _pc() { return cwPriceCfg(this._config); }
  get _showCost() { return this._config.show_cost !== false && !!this._pc; }
  _priceId() { const p = this._pc; return p && p.tariff === "sensor" && p.buy_price_entity ? p.buy_price_entity : null; }
  async _pullPrice() {
    const id = this._priceId();
    if (!id || !this._hass || this._ppLoading) return;
    if (this._ppts && this._ppId === id) return;
    this._ppLoading = true;
    try {
      const now = Date.now(), h = await cwHistory(this._hass, [id], Math.min(cSod(now), now - 6 * C_HR), now), f = cPriceF(this._hass.states[id]);
      this._ppts = h[id].map(([t, v]) => [t, v === null ? null : v * f]); this._ppId = id;
    } catch (e) { this._ppts = []; this._ppId = id; }
    this._ppLoading = false;
    this._subs(); this._update();
  }
  /* €/kWh en el instante t (como el Río de energía) */
  _pxAt(t) {
    const p = this._pc;
    if (!p) return null;
    if (p.tariff === "2.0td") { const v = p[`price_${cwTd(t)}`]; if (cOk(v)) return Number(v); const any = [p.price_flat, p.price_peak, p.price_valley].find(cOk); return any !== undefined ? Number(any) : null; }
    if (p.tariff === "sensor" && p.buy_price_entity) {
      if (t < Date.now() - C_MIN && this._ppts && this._ppts.length) { let v = null; for (const [pt, pv] of this._ppts) { if (pt > t) break; if (pv !== null) v = pv; } if (v !== null) return v; }
      const st = this._hass?.states[p.buy_price_entity], v = cNum(st?.state);
      if (v !== null) return v * cPriceF(st);
    }
    return cOk(p.buy_price) ? Number(p.buy_price) : null;
  }
  /* Precio por tramos entre a y ahora: [[desde, €/kWh], ...] */
  _steps(a, now) {
    const p = this._pc;
    if (!p) return [];
    if (p.tariff === "2.0td") { const out = []; let t = a; while (t < now) { const v = this._pxAt(t); if (!out.length || out[out.length - 1][1] !== v) out.push([t, v]); t = Math.floor(t / C_HR) * C_HR + C_HR; } return out; }
    if (p.tariff === "sensor" && this._ppts && this._ppts.length) {
      const out = [[a, this._pxAt(a)]];
      this._ppts.forEach(([t, v]) => { if (t > a && v !== null) out.push([t, v]); });
      return out;
    }
    return [[a, this._pxAt(now)]];
  }
  /* Lo que ha costado hoy un aparato: cada tramo de energía a su precio */
  _cost(id) {
    const pts = this._pts[id];
    if (!pts || !pts.length || !this._pc) return null;
    const now = Date.now(), a = cSod(now), st = this._steps(a, now);
    if (!st.length) return null;
    let eur = 0, j = 0, ok = false;
    for (let i = 0; i < pts.length; i++) {
      const v = pts[i][1];
      if (v === null) continue;
      let t = Math.max(pts[i][0], a);
      const t1 = Math.min(i + 1 < pts.length ? pts[i + 1][0] : now, now);
      while (j + 1 < st.length && st[j + 1][0] <= t) j++;
      while (t < t1) {
        const e = j + 1 < st.length ? Math.min(st[j + 1][0], t1) : t1, px = st[j][1];
        if (px !== null && st[j][0] <= t) { eur += ((v * (e - t)) / C_HR / 1000) * px; ok = true; }
        t = e;
        if (j + 1 < st.length && st[j + 1][0] <= t) j++;
      }
    }
    return ok ? eur : null;
  }
  /* Tramo de ahora y cuándo cambia */
  _tramo() {
    const p = this._pc, now = Date.now(), px = this._pxAt(now);
    if (!p || px === null || p.tariff === "fixed") return null;
    if (p.tariff === "2.0td") {
      const per = cwTd(now);
      let t = Math.floor(now / C_HR) * C_HR + C_HR, n = 0;
      while (cwTd(t) === per && n++ < 96) t += C_HR;
      const nx = cwTd(t), nxPx = this._pxAt(t);
      return { label: this._t(`tier_${per}`), col: CW_TD_COL[per], px, next: { t, label: this._t(`tier_${nx}`), cheaper: nxPx !== null && nxPx < px - 1e-6 } };
    }
    const vals = (this._ppts || []).filter(([t, v]) => t >= cSod(now) && v !== null).map(([, v]) => v);
    if (vals.length < 3) return { label: this._t("price_now"), plain: true, col: "148,163,184", px };
    const lo = Math.min(...vals), hi = Math.max(...vals), k = hi - lo < 1e-6 ? 0.5 : (px - lo) / (hi - lo);
    return k < 0.34 ? { label: this._t("lvl_cheap"), col: CW_TD_COL.valley, px } : k < 0.67 ? { label: this._t("lvl_normal"), col: CW_TD_COL.flat, px } : { label: this._t("lvl_dear"), col: CW_TD_COL.peak, px };
  }
  _val(id) {
    const st = this._hass?.states[id];
    const v = cNum(st?.state), f = cUnit(st?.attributes?.unit_of_measurement) ?? 1;
    return v === null ? null : Math.max(0, v * f);
  }
  _meta(id) { return (this._list().find((e) => e.entity === id)) || { entity: id }; }
  _rawName(id) { return this._hass?.states[id]?.attributes?.friendly_name || id.replace(/^sensor\./, ""); }
  _name(id) {
    if (id === this._umId) return this._config.unmonitored_name || this._t("um_row");
    const m = this._meta(id);
    if (m.name) return m.name;
    const raw = this._rawName(id);
    return this._config.clean_names === false ? raw : cwClean(raw);
  }
  _color(id) {
    if (id === this._umId) return CW_UM_HEX;
    if (this._meta(id).color) return this._meta(id).color;
    if (!this._cmap.has(id)) {
      const used = new Set(this._ord.filter((x) => x !== id).map((x) => this._cmap.get(x)));
      const free = CW_PAL.find((col) => !used.has(col)) || CW_PAL[this._cmap.size % CW_PAL.length];
      this._cmap.set(id, free);
    }
    return this._cmap.get(id);
  }

  /* ---------- historial (cuánto lleva encendido, kWh de hoy) ---------- */
  _need(ids) {
    ids.forEach((id) => { if (!this._pts[id] && !this._q.has(id) && !this._loading?.has(id)) this._q.add(id); });
    if (this._q.size && !this._qT) this._qT = setTimeout(() => this._pull([...this._q]), 350);
  }
  _reload() { const ids = Object.keys(this._pts).filter((id) => this._ord.includes(id)); Object.keys(this._pts).forEach((id) => { if (!this._ord.includes(id)) delete this._pts[id]; }); if (ids.length) this._pull(ids); }
  async _pull(ids) {
    this._qT = null; ids.forEach((id) => this._q.delete(id));
    if (!ids.length || !this._hass) return;
    this._loading = this._loading || new Set();
    ids.forEach((id) => this._loading.add(id));
    try {
      const now = Date.now(), h = await cwHistory(this._hass, ids, Math.min(cSod(now), now - 6 * C_HR), now);
      ids.forEach((id) => {
        const f = cUnit(this._hass.states[id]?.attributes?.unit_of_measurement) ?? 1;
        const pts = h[id].map(([t, v]) => [t, v === null ? null : Math.max(0, v * f)]);
        const live = this._pts[id] || [];
        live.forEach((p) => { if (!pts.length || p[0] > pts[pts.length - 1][0]) pts.push(p); });
        this._pts[id] = pts;
      });
    } catch (e) {
      console.warn("consumption-wow-card: historial no disponible", e);
      ids.forEach((id) => { if (!this._pts[id]) this._pts[id] = []; });
    }
    ids.forEach((id) => this._loading.delete(id));
    this._subs();
  }
  _live(id, v) {
    const p = this._pts[id];
    if (!p) return;
    const last = p[p.length - 1];
    if (!last || last[1] !== v) p.push([Date.now(), v]);
    const cut = Math.min(cSod(Date.now()), Date.now() - 6 * C_HR) - C_HR;
    while (p.length > 2 && p[1][0] < cut) p.shift();
  }
  _since(id) {
    const p = this._pts[id];
    if (!p || !p.length) return null;
    const thr = this._thr;
    for (let i = p.length - 1; i >= 0; i--) {
      const x = p[i][1];
      if (x !== null && x <= thr) return { t: p[i + 1] ? p[i + 1][0] : Date.now() };
    }
    return { t: p[0][0], more: true };
  }
  _wh(id) {
    const p = this._pts[id];
    if (!p || !p.length) return null;
    const now = Date.now(), a = cSod(now);
    let wh = 0;
    for (let i = 0; i < p.length; i++) {
      const v = p[i][1];
      if (v === null) continue;
      const t0 = Math.max(p[i][0], a), t1 = Math.min(i + 1 < p.length ? p[i + 1][0] : now, now);
      if (t1 > t0) wh += (v * (t1 - t0)) / C_HR;
    }
    return wh;
  }
  _subText(id) {
    const T = (k, v) => this._t(k, v);
    if (id === "__unmon") return T("um_sub");
    if (this._config.show_details === false) return "";
    const s = this._since(id);
    if (!s) return "";
    const lang = this._lang, ms = Date.now() - s.t, parts = [];
    const ayer = s.more && s.t < cSod(Date.now());
    parts.push(s.more ? (ayer ? T("on_yesterday") : T("on_more", { d: cDur(ms, T) })) : ms < 90e3 ? T("on_just") : T("on_for", { d: cDur(ms, T) }));
    const wh = this._wh(id), eur = wh !== null && wh >= 1 && this._showCost ? this._cost(id) : null;
    if (wh !== null && wh >= 1) parts.push(eur !== null && eur >= CW_WI.minUnit(lang, this._curCode) / 2 ? T("today_ec", { e: cE(wh, lang), m: cMoney(eur, lang, this._curCode) }) : T("today_e", { e: cE(wh, lang) }));
    return parts.join(" · ");
  }
  _subs() {
    this._rowsEl.forEach((el, id) => { if (!el.classList.contains("out")) { const t = this._subText(id); if (el._sub !== t) { el._sub = t; el.querySelector(".rs").textContent = t; } } });
  }

  /* ---------- orden estable: solo cambia de puesto si la diferencia es clara ---------- */
  _order(items) {
    const map = new Map(items.map((x) => [x.id, x]));
    const list = this._ord.filter((id) => map.has(id)).map((id) => map.get(id));
    items.filter((x) => !this._ord.includes(x.id)).sort((a, b) => b.v - a.v).forEach((x) => list.push(x));
    for (let i = 1; i < list.length; i++) {
      let j = i;
      while (j > 0 && list[j].v > list[j - 1].v * 1.06 + 2) { [list[j - 1], list[j]] = [list[j], list[j - 1]]; j--; }
    }
    return list;
  }

  /* ---------- construcción ---------- */
  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `<style>${CWC_CSS}</style>
<ha-card>
  <div class="glow"></div>
  <div class="wrap">
    <div class="hd"><div class="hb">${cwSvg("bolt")}</div><div class="ht"><div class="nm"></div><div class="sb"></div></div><div class="tw"><div class="tot" aria-live="polite"><span class="tnum">–</span><small class="tu">W</small></div><div class="eh"></div></div></div>
    <div class="tl"></div>
    <div class="mix" role="img"></div>
    <div class="rows" role="list"></div>
    <button class="more" type="button"></button>
    <div class="emp"><div class="eb"></div><div><b></b><span></span></div></div>
  </div>
</ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._card = $("ha-card");
    this._el = { nm: $(".nm"), sb: $(".sb"), tn: $(".tnum"), tu: $(".tu"), eh: $(".eh"), tl: $(".tl"), mix: $(".mix"), rows: $(".rows"), more: $(".more"), emp: $(".emp") };
    this._el.more.addEventListener("click", () => { this._exp = !this._exp; this._update(); });
    this._rowsEl = new Map(); this._seg = new Map(); this._done = false;
  }

  _tween(el, to, fmt) {
    const from = el._v;
    el._v = to;
    cancelAnimationFrame(el._r);
    if (from === undefined || from === null || to === null || !this._anim || Math.abs(to - from) < 0.5) { el.textContent = fmt(to); return; }
    const t0 = performance.now(), dur = 650;
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(from + (to - from) * e);
      if (k < 1) el._r = requestAnimationFrame(step);
    };
    el._r = requestAnimationFrame(step);
  }

  _update() {
    if (!this._hass || !this._card) return;
    this._done = true;
    const c = this._config, lang = this._lang, thr = this._thr, e = this._el;
    const cands = this._list();
    const items = [];
    let avail = 0;
    cands.forEach(({ entity: id }) => {
      const v = this._val(id);
      if (v === null) return;
      avail++;
      this._live(id, v);
      if (v > thr) items.push({ id, v });
    });
    // «Sin medir»: total de la casa − todos los enchufes (también los que están por debajo del umbral)
    let um = null;
    this._umId = null;
    if (c.unmonitored !== false && c.total_entity) {
      const tv = this._val(c.total_entity), real = cwUmFind(this._hass, c), rv = real ? this._val(real) : null;
      if (tv !== null || rv !== null) {
        let v = rv;
        if (v === null) { let s2 = 0; this._measured().forEach((id) => { const x = this._val(id); if (x !== null) s2 += x; }); v = Math.max(0, tv - s2); }
        um = { id: real && rv !== null ? real : "__unmon", v, um: true };
        this._umId = um.id;
        if (um.id !== "__unmon") this._live(um.id, v);
        if (v > thr) items.push(um);
      }
    }
    this._shown = new Set(items.map((x) => x.id));
    const list = this._order(items);
    this._ord = list.map((x) => x.id);
    this._need(this._ord.filter((id) => id !== "__unmon"));
    const max = Math.max(1, Number(c.max_items) || 8);
    const showAll = this._exp || list.length <= max + 1;
    const vis = showAll ? list : list.slice(0, max), hid = showAll ? [] : list.slice(max);
    const sum = list.reduce((a, x) => a + x.v, 0);
    const tot = c.total_entity ? this._val(c.total_entity) : null;

    // cabecera
    const top = list[0];
    const topRgb = top ? cRgb(this._color(top.id)) : "74,222,128";
    this._card.style.setProperty("--rgb", topRgb);
    this._card.style.setProperty("--k", top ? cClamp(0.18 + 0.4 * ((tot ?? sum) / 4000), 0.18, 0.6).toFixed(2) : "0.08");
    this._card.classList.toggle("on", !!top);
    e.nm.textContent = c.name ?? this._t("default_name");
    const big = tot ?? sum, bp = cP(big, lang);
    e.tu.textContent = bp.u;
    this._tween(e.tn, big, (x) => cP(x, lang).v);
    const devs = list.filter((x) => !x.um), sumDev = devs.reduce((a, x) => a + x.v, 0);
    const T = (k, v) => this._t(k, v), n = devs.length;
    let sb;
    if (!n) sb = cands.length ? T("nothing_above", { thr: cPs(thr, lang) }) : "";
    else if (tot !== null && tot > 0) sb = T("share", { devs: T("devices", { n }), sum: cPs(sumDev, lang), pct: cFn(cClamp((sumDev / tot) * 100, 0, 100), 0, lang) });
    else sb = T("devices_on", { n });
    e.sb.textContent = sb;
    // lo que cuesta ahora y tramo
    const pc = this._showCost ? this._pc : null, cur = this._curCode, pxNow = pc ? this._pxAt(Date.now()) : null;
    this._px = pxNow; this._cur = cur;
    const rate = pxNow !== null && big > 0 ? (big / 1000) * pxNow : null;
    const pkwh = (v) => T("per_kwh", { v: CW_WI.money(v, lang, cur, 1) });
    e.eh.textContent = rate !== null && list.length ? `≈ ${T("per_h", { v: cMoney(rate, lang, cur) })}` : "";
    e.eh.title = rate !== null ? T("rate_title", { p: pkwh(pxNow) }) : "";
    this._card.style.setProperty("--ec", topRgb);
    const tr = pc ? this._tramo() : null;
    let tl = "";
    if (tr) {
      let nx = "";
      if (tr.next) {
        const ms = tr.next.t - Date.now(), hh = new Date(tr.next.t).toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" });
        const dd = Math.round((cSod(tr.next.t) - cSod(Date.now())) / 864e5);
        const wd = new Date(tr.next.t).toLocaleDateString(lang, { weekday: "long" });
        const when = ms < 3 * C_HR ? T("w_in", { d: cDur(ms, T) }) : dd === 0 ? T("w_at", { t: hh }) : dd === 1 ? T("w_tom", { t: hh }) : T("w_day", { t: hh, wd });
        const until = dd === 0 ? T("u_today", { t: hh }) : dd === 1 ? T("u_tom", { t: hh }) : T("u_day", { t: hh, wd });
        nx = tr.next.cheaper ? T("next_cheaper", { tier: cEsc(tr.next.label), when: cEsc(when) }) : cEsc(T("tier_until", { tier: cap(tr.label), until }));
      }
      tl = `<span class="tp" style="--c:${tr.col}"><i></i>${cEsc(cap(tr.label))} <span>${cEsc(pkwh(tr.px))}</span></span>${nx ? `<span class="tn">${nx}</span>` : ""}`;
    }
    if (e.tl._h !== tl) { e.tl._h = tl; e.tl.innerHTML = tl; }
    if (this._priceId() && !this._ppts) this._pullPrice();

    // barra de reparto
    const base = Math.max(tot ?? 0, sum, 1);
    const segs = vis.map((x) => ({ id: x.id, w: x.v / base, c: cRgb(this._color(x.id)), t: `${this._name(x.id)}: ${cPs(x.v, lang)}` }));
    if (hid.length) { const hv = hid.reduce((a, x) => a + x.v, 0); segs.push({ id: "__more", w: hv / base, rest: true, t: T("seg_more", { n: hid.length, w: cPs(hv, lang) }) }); }
    if (tot !== null && tot > sum + 1) segs.push({ id: "__rest", w: (tot - sum) / base, rest: true, t: um ? T("seg_below", { thr: cPs(thr, lang), w: cPs(tot - sum, lang) }) : T("seg_rest", { w: cPs(tot - sum, lang) }) });
    e.mix.style.display = c.show_bar === false || !list.length ? "none" : "";
    e.mix.setAttribute("aria-label", segs.map((s) => s.t).join(", "));
    const live = new Set(segs.map((s) => s.id));
    this._seg.forEach((el, id) => { if (!live.has(id)) { el.remove(); this._seg.delete(id); } });
    segs.forEach((s) => {
      let el = this._seg.get(s.id);
      if (!el) { el = document.createElement("i"); el.style.width = "0%"; this._seg.set(s.id, el); if (s.rest) el.classList.add("rest"); }
      if (!s.rest) el.style.setProperty("--c", s.c);
      el.title = s.t;
      e.mix.appendChild(el);
      const w = `${(cClamp(s.w, 0, 1) * 100).toFixed(2)}%`;
      if (el.isConnected && el.style.width === "0%" && this._anim) requestAnimationFrame(() => requestAnimationFrame(() => { el.style.width = w; }));
      else el.style.width = w;
    });

    // filas
    this._rows(vis, list[0]?.v || 1);

    // ver más
    e.more.style.display = showAll && !this._exp ? "none" : "block";
    if (this._exp && list.length <= max + 1) e.more.style.display = "none";
    if (hid.length) e.more.textContent = T("more_n", { n: hid.length, w: cPs(hid.reduce((a, x) => a + x.v, 0), lang) });
    else if (this._exp) e.more.textContent = T("less");

    // vacío y errores
    const empt = !list.length;
    e.emp.style.display = empt ? "flex" : "none";
    if (empt) {
      let ico = "leaf", t1, t2, warn = false;
      if (!cands.length) { warn = true; ico = "plug"; t1 = T("no_sensors_t"); t2 = T("no_sensors_s"); }
      else if (!avail) { warn = true; ico = "plug"; t1 = T("offline_t"); t2 = T("offline_s"); }
      else { t1 = T("calm_t"); t2 = T("calm_s", { thr: cPs(thr, lang) }) + (tot !== null ? ` ${T("calm_home", { w: cPs(tot, lang) })}` : ""); }
      e.emp.classList.toggle("warn", warn);
      const k = `${ico}|${t1}|${t2}`;
      if (e.emp._k !== k) { e.emp._k = k; e.emp.querySelector(".eb").innerHTML = cwSvg(ico); e.emp.querySelector("b").textContent = t1; e.emp.querySelector("span").textContent = t2; }
    }
  }

  _rowEl(id) {
    const el = document.createElement("div");
    el.className = "row";
    el.setAttribute("role", "listitem");
    el.tabIndex = 0;
    el.dataset.id = id;
    el.innerHTML = `<div class="rb"></div><div class="rm"><div class="rn"></div><div class="rs"></div><div class="rt"><i></i></div></div><div class="rvw"><div class="rv"><span class="vn">–</span><small class="vu">W</small></div><div class="re"></div></div>`;
    el.addEventListener("click", () => this._openRow(id, el));
    el.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); this._openRow(id, el); } });
    el.addEventListener("pointerenter", () => { this._el.mix.classList.add("hl"); this._seg.get(id)?.classList.add("on"); });
    el.addEventListener("pointerleave", () => { this._el.mix.classList.remove("hl"); this._seg.get(id)?.classList.remove("on"); });
    return el;
  }

  _rows(vis, topV) {
    const host = this._el.rows, lang = this._lang, anim = this._anim && this._done2;
    const first = new Map();
    if (anim) host.querySelectorAll(".row").forEach((r) => first.set(r, r.getBoundingClientRect().top));
    const want = new Set(vis.map((x) => x.id));
    // salen
    this._rowsEl.forEach((el, id) => {
      if (want.has(id) || el.classList.contains("out")) return;
      el.classList.add("out");
      this._rowsEl.delete(id);
      if (!anim) { el.remove(); return; }
      const h = el.offsetHeight;
      el.animate([{ height: `${h}px`, opacity: 1 }, { height: "0px", opacity: 0, paddingTop: "0px", paddingBottom: "0px" }], { duration: 260, easing: "cubic-bezier(.4,0,.2,1)" }).onfinish = () => el.remove();
    });
    // entran y se actualizan
    const desired = vis.map((x, i) => {
      let el = this._rowsEl.get(x.id), fresh = false;
      if (!el) { el = this._rowEl(x.id); this._rowsEl.set(x.id, el); fresh = true; }
      const col = this._color(x.id), m = this._meta(x.id), name = this._name(x.id);
      el.style.setProperty("--c", cRgb(col));
      el.classList.toggle("top", i === 0 && vis.length > 1 && !x.um);
      el.classList.toggle("um", !!x.um);
      if (el._name !== name) { el._name = name; el.querySelector(".rn").textContent = name; }
      const ik = m.icon || this._hass.states[x.id]?.attributes?.icon || "";
      const key = x.um ? "unmon" : m.icon ? `mdi|${m.icon}` : cwIconKey(`${name} ${this._rawName(x.id)}`);
      if (el._ik !== key) { el._ik = key; el.querySelector(".rb").innerHTML = m.icon ? `<ha-icon icon="${cEsc(ik)}"></ha-icon>` : cwSvg(key); }
      const p = cP(x.v, lang);
      el.querySelector(".vu").textContent = p.u;
      this._tween(el.querySelector(".vn"), x.v, (v) => cP(v, lang).v);
      const re = this._px !== null && this._px !== undefined ? this._t("per_h", { v: cMoney((x.v / 1000) * this._px, lang, this._cur) }) : "";
      const reEl = el.querySelector(".re"); if (reEl.textContent !== re) reEl.textContent = re;
      el.querySelector(".rt i").style.width = `${(cClamp(x.v / topV, 0.02, 1) * 100).toFixed(1)}%`;
      el.setAttribute("aria-label", `${name}: ${p.v} ${p.u}`);
      const st = this._subText(x.id);
      if (el._sub !== st) { el._sub = st; el.querySelector(".rs").textContent = st; }
      el._fresh = fresh;
      return el;
    });
    let ref = host.firstChild;
    desired.forEach((el) => {
      while (ref && ref.classList?.contains("out")) ref = ref.nextSibling;
      if (el !== ref) host.insertBefore(el, ref || null);
      else ref = ref.nextSibling;
    });
    // FLIP: las filas que cambian de puesto se deslizan en vez de saltar
    if (anim) {
      host.querySelectorAll(".row").forEach((el) => {
        if (el._fresh) {
          el.classList.remove("in"); void el.offsetWidth; el.classList.add("in");
          el.animate([{ opacity: 0, transform: "translateX(-10px)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: "cubic-bezier(.2,.8,.2,1)" });
          return;
        }
        const f = first.get(el);
        if (f === undefined) return;
        const dy = f - el.getBoundingClientRect().top;
        if (Math.abs(dy) > 1) el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 320, easing: "cubic-bezier(.2,.8,.2,1)" });
      });
    }
    desired.forEach((el) => { el._fresh = false; });
    this._done2 = true;
  }

  /* ---------- al tocar ---------- */
  /* Fila «Sin medir» sin sensor: ofrece crearlo para tener ficha e historial */
  _askUm(el) {
    let a = el.querySelector(".ask");
    if (a) { a.remove(); return; }
    a = document.createElement("div");
    a.className = "ask";
    const admin = this._hass?.user?.is_admin !== false, T = (k, v) => this._t(k, v), nm = cEsc(T("um_sensor"));
    a.innerHTML = admin
      ? `<p>${T("ask_admin", { name: nm, n: this._measured().length })}</p><div class="ab"><button class="ok" type="button">${T("btn_create")}</button><button class="no" type="button">${T("btn_not_now")}</button></div>`
      : `<p>${T("ask_user", { name: nm })}</p>`;
    a.addEventListener("click", (ev) => ev.stopPropagation());
    a.addEventListener("keydown", (ev) => ev.stopPropagation());
    a.querySelector(".no")?.addEventListener("click", () => a.remove());
    a.querySelector(".ok")?.addEventListener("click", async (ev) => {
      const b = ev.currentTarget;
      b.disabled = true; b.textContent = T("creating");
      try {
        await cwUmCreate(this._hass, cwUmTemplate(this._hass, this._config.total_entity, this._measured()), T("um_sensor"), T);
        a.innerHTML = `<p class="okt">${T("created")}</p>`;
        this._cands = null;
        setTimeout(() => a.remove(), 6000);
      } catch (err) {
        b.disabled = false; b.textContent = T("btn_retry");
        a.querySelector("p").innerHTML = T("create_fail", { e: cEsc(err?.body?.message || err?.message || err) });
      }
    });
    el.appendChild(a);
    a.querySelector(".ok")?.focus();
  }
  _moreInfo(id) { this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: id } })); }
  _openRow(id, el) {
    const c = this._config, ta = c.tap_action || "history";
    if (ta === "none") return;
    if (id === "__unmon") { this._askUm(el); return; }
    if (ta === "more-info" || !customElements.get("energy-wow-card") || !customElements.get("energy-wow-dialog")) { this._moreInfo(id); return; }
    if (this._dlg) return;
    try {
      const proxy = document.createElement("energy-wow-card");
      const own = cwOwnPrice(c) || {};
      proxy.setConfig({ entity: id, name: this._name(id), kind: "consumption", color: this._color(id), idle_threshold: this._thr, theme: c.theme, ...own, ...(c.default_range ? { default_range: c.default_range } : {}) });
      if (this._pts[id]) proxy._pts = { [id]: this._pts[id].slice() };
      proxy.hass = this._hass;
      proxy._card.getBoundingClientRect = () => el.getBoundingClientRect();
      proxy.dispatchEvent = (ev) => this.dispatchEvent(ev);
      const d = document.createElement("energy-wow-dialog");
      this._dlg = d; proxy._dlg = d; this._proxy = proxy;
      d.addEventListener("ewc-closed", () => { this._dlg = null; this._proxy = null; proxy._dlg = null; });
      document.body.appendChild(d);
      d.open(proxy, el.getBoundingClientRect());
    } catch (err) {
      console.warn("consumption-wow-card: sin historial a pantalla completa", err);
      this._dlg = null; this._proxy = null;
      this._moreInfo(id);
    }
  }
}

/* =====================================================================
 * Editor visual
 * ===================================================================== */
const CW_DEF = { threshold: 10, max_items: 8, clean_names: true, show_bar: true, show_details: true, tap_action: "history", animations: true, theme: "auto", show_cost: true, tariff: "inherit", unmonitored: true, language: "auto" };
const CW_SEL = (opts) => ({ select: { mode: "dropdown", options: opts.map(([value, label]) => ({ value, label })) } });
/* Formulario del editor, en el idioma de la tarjeta */
function CW_SCHEMA_F(c, T, sym) {
  const P = (n) => ({ name: n, selector: { number: { min: 0, max: 1000, step: 0.001, mode: "box", unit_of_measurement: `${sym}/kWh` } } });
  const tf = c.tariff || "inherit", days = (n) => T("o_days", { n });
  return [
    { name: "name", selector: { text: {} } },
    { name: "entities", selector: { entity: { multiple: true, filter: { domain: "sensor", device_class: "power" } } } },
    { type: "grid", name: "", flatten: true, schema: [
      { name: "threshold", selector: { number: { min: 0, max: 5000, step: 1, mode: "box", unit_of_measurement: "W" } } },
      { name: "max_items", selector: { number: { min: 1, max: 40, step: 1, mode: "box" } } },
    ] },
    { name: "total_entity", selector: { entity: { filter: { domain: "sensor", device_class: "power" } } } },
    { name: "unmonitored", selector: { boolean: {} } },
    { type: "expandable", name: "", flatten: true, title: T("sec_price"), schema: [
      { name: "show_cost", selector: { boolean: {} } },
      { name: "tariff", selector: CW_SEL([["inherit", T("o_inherit")], ["fixed", T("o_fixed")], ["2.0td", T("o_td")], ["sensor", T("o_sensor")]]) },
      ...(tf === "2.0td" ? [{ type: "grid", name: "", flatten: true, schema: [P("price_peak"), P("price_flat"), P("price_valley")] }]
        : tf === "sensor" ? [{ name: "buy_price_entity", selector: { entity: { filter: { domain: "sensor" } } } }] : tf === "fixed" ? [P("buy_price")] : []),
      { name: "currency", selector: { text: {} } },
    ] },
    { type: "expandable", name: "", flatten: true, title: T("sec_hide"), schema: [
      { name: "exclude_starts", selector: { text: { multiple: true } } },
      { name: "exclude_ids", selector: { entity: { multiple: true, filter: { domain: "sensor" } } } },
    ] },
    { type: "expandable", name: "", flatten: true, title: T("sec_adv"), schema: [
      { name: "language", selector: CW_SEL([["auto", T("o_auto_lang")], ...CW_WI.LANGS.map((l) => [l, CW_WI.NAMES[l]])]) },
      { name: "clean_names", selector: { boolean: {} } },
      { name: "show_details", selector: { boolean: {} } },
      { name: "show_bar", selector: { boolean: {} } },
      { name: "tap_action", selector: CW_SEL([["history", T("o_history")], ["more-info", T("o_moreinfo")], ["none", T("o_none")]]) },
      { name: "default_range", selector: CW_SEL([["6h", "6 h"], ["24h", "24 h"], ["7d", days(7)], ["30d", days(30)]]) },
      { name: "theme", selector: CW_SEL([["auto", T("o_auto_theme")], ["light", T("o_light")], ["dark", T("o_dark")]]) },
      { name: "animations", selector: { boolean: {} } },
    ] },
  ];
}
const CW_HELP_KEYS = ["entities", "total_entity", "clean_names", "max_items", "threshold"];

/* Fichas del editor: las mismas que la tarjeta de radar */
const CW_ED_CSS = `
:host{display:block}
.wl{margin-top:18px}
.wt{font-size:13.5px;font-weight:500;color:var(--primary-text-color)}
.wt small{display:block;font-size:12px;font-weight:400;color:var(--secondary-text-color);margin-top:2px;line-height:1.4;min-height:17px}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;max-height:212px;overflow:auto;padding:2px}
.ch{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;gap:6px;max-width:100%;height:30px;padding:0 11px 0 9px;border-radius:15px;border:1px solid var(--divider-color,rgba(127,127,127,.3));font-size:12.5px;color:var(--primary-text-color);transition:border-color .2s,opacity .2s,background .2s,transform .15s;-webkit-tap-highlight-color:transparent}
.ch:hover{border-color:var(--primary-color)}
.ch:active{transform:scale(.95)}
.ch:focus-visible{box-shadow:0 0 0 2px var(--primary-color)}
.ch i{width:8px;height:8px;border-radius:50%;flex:none;background:var(--secondary-text-color);opacity:.45}
.ch.on i{background:rgb(var(--c));opacity:1;box-shadow:0 0 0 3px rgba(var(--c),.22)}
.ch span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ch small{color:var(--secondary-text-color);white-space:nowrap;font-variant-numeric:tabular-nums}
.ch.x{opacity:.5;border-style:dashed}
.ch.x span{text-decoration:line-through}
.ch.pat{cursor:help}
.ch.flash{animation:fl .5s}
.um{margin-top:16px;padding:12px 14px;border-radius:12px;border:1px solid var(--divider-color,rgba(127,127,127,.3));font-size:13px;line-height:1.45;color:var(--primary-text-color)}
.um:empty{display:none}
.um b{font-weight:600}
.um small{display:block;color:var(--secondary-text-color);font-size:12px;margin-top:3px}
.um .st{display:flex;align-items:center;gap:8px}
.um .st i{width:8px;height:8px;border-radius:50%;flex:none;background:var(--c,#94A3B8)}
.um button{all:unset;cursor:pointer;margin-top:9px;padding:7px 14px;border-radius:999px;background:var(--primary-color);color:var(--text-primary-color,#fff);font-weight:600;font-size:13px}
.um button[disabled]{opacity:.55;pointer-events:none}
.um button:focus-visible{box-shadow:0 0 0 2px var(--primary-text-color)}
.um details{margin-top:8px}.um summary{cursor:pointer;color:var(--secondary-text-color);font-size:12px}
.um pre{white-space:pre-wrap;font-size:11.5px;background:var(--secondary-background-color,rgba(127,127,127,.1));padding:8px;border-radius:8px;margin:6px 0 0;user-select:all}
.emp{font-size:12.5px;color:var(--secondary-text-color);padding:4px 0}
@keyframes fl{30%{background:color-mix(in srgb,var(--primary-color) 18%,transparent)}}
@media (prefers-reduced-motion:reduce){*{animation:none !important;transition:none !important}}
`;

class ConsumptionWowEditor extends HTMLElement {
  get _lang() { return CW_WI.fmtLang(this._hass, this._config); }
  _t(k, v) { return CW_WI.t(CW_I18N, CW_WI.lang(this._hass, this._config), k, v); }
  get _cur() { return CW_WI.currency(this._hass, { currency: this._config?.currency || cwPriceCfg(this._config || {})?.currency }); }
  _emit(v) {
    this._config = v;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: v }, bubbles: true, composed: true }));
    this._render();
  }
  _hint(t) { this._hintT = t; clearTimeout(this._hintTO); this._hintTO = setTimeout(() => { this._hintT = null; this._chipsRender(true); }, 5000); this._chipsRender(true); }
  _chipsInit() {
    this._pick = document.createElement("div");
    const sr = this._pick.attachShadow({ mode: "open" });
    sr.innerHTML = `<style>${CW_ED_CSS}</style><div class="wl"><div class="wt"></div><div class="chips" role="group"></div></div>`;
    this._wt = sr.querySelector(".wt"); this._chips = sr.querySelector(".chips");
    const uh = document.createElement("div");
    const ur = uh.attachShadow({ mode: "open" });
    ur.innerHTML = `<style>${CW_ED_CSS}.um{margin:0 0 16px}</style><div class="um"></div>`;
    this._um = ur.querySelector(".um");
    this._um.addEventListener("click", (ev) => { const b = ev.target.closest("button"); if (b) this._umAct(b); });
    this.insertBefore(uh, this._form);
    this._chips.addEventListener("click", (ev) => {
      const b = ev.target.closest(".ch");
      if (!b) return;
      const id = b.dataset.id, w = cwWhy(this._hass, this._config.exclude, id), name = b.dataset.name;
      if (w && w.by === "pat") {
        b.classList.remove("flash"); void b.offsetWidth; b.classList.add("flash");
        this._hint(this._t("ch_by_pat", { name, p: w.p }));
        return;
      }
      const ex = cwListOf(this._config.exclude);
      const next = { ...this._config, exclude: w ? ex.filter((x) => x.toLowerCase() !== id) : [...ex, id] };
      if (!next.exclude.length) delete next.exclude;
      this._hint(this._t(w ? "ch_back" : "ch_gone", { name }));
      this._emit(next);
    });
    this.appendChild(this._pick);
  }
  /* Estado del sensor «sin medir» */
  _umOver() {
    const c = this._config, s = this._hass.states, val = (id) => { const v = cNum(s[id]?.state), f = cUnit(s[id]?.attributes?.unit_of_measurement) ?? 1; return v === null ? null : Math.max(0, v * f); };
    const tot = val(c.total_entity);
    if (tot === null) return null;
    const sum = this._umIds().reduce((a, id) => a + (val(id) ?? 0), 0);
    return sum > tot + Math.max(10, Number(c.threshold ?? 10)) ? { sum, tot } : null;
  }
  _umIds() { const c = this._config, hide = cwExcluder(c.exclude, this._hass); return cwAll(this._hass, c).ids.filter((id) => id !== c.total_entity && !hide(id)); }
  async _umCheck() {
    const c = this._config, key = `${c.total_entity}|${this._umIds().join(",")}|${cwUmFind(this._hass, c)}`;
    if (key === this._umKey) return;
    this._umKey = key; this._umSt = { busy: true };
    this._umRender();
    try {
      const entry = await cwUmEntry(this._hass);
      if (!entry) { this._umSt = { entry: null }; }
      else {
        const tpl = await cwUmRead(this._hass, entry.entry_id), have = new Set(cwUmIds(tpl)), want = new Set([...this._umIds(), c.total_entity]);
        const add = [...want].filter((x) => !have.has(x)), del = [...have].filter((x) => !want.has(x));
        this._umSt = { entry, add, del, totalOk: have.has(c.total_entity) };
      }
    } catch (e) { this._umSt = { err: true }; }
    this._umRender();
  }
  async _umAct(b) {
    const c = this._config, tpl = cwUmTemplate(this._hass, c.total_entity, this._umIds()), T = (k, v) => this._t(k, v);
    b.disabled = true; const t0 = b.textContent; b.textContent = T(b.dataset.a === "upd" ? "updating" : "creating");
    try {
      if (b.dataset.a === "upd") await cwUmUpdate(this._hass, this._umSt.entry.entry_id, tpl, T); else await cwUmCreate(this._hass, tpl, T("um_sensor"), T);
      this._umMsg = T(b.dataset.a === "upd" ? "um_done_upd" : "um_done_new");
      this._umKey = null; setTimeout(() => this._umCheck(), 1500);
    } catch (e) { this._umMsg = T("um_fail", { e: e?.body?.message || e?.message || e }); b.disabled = false; b.textContent = t0; }
    this._umRender();
  }
  _umRender() {
    if (!this._um) return;
    const c = this._config, st = this._umSt || {}, real = c.total_entity ? cwUmFind(this._hass, c) : null, n = this._umIds().length;
    const T = (k, v) => this._t(k, v), row = cEsc(c.unmonitored_name || T("um_row")), e = cEsc(real || ""), lang = this._lang;
    const tpl = c.total_entity ? cwUmTemplate(this._hass, c.total_entity, this._umIds()) : "";
    const raw = `<details><summary>${T("um_tpl")}</summary><pre>${cEsc(tpl)}</pre></details>`;
    const msg = this._umMsg ? `<small>${cEsc(this._umMsg)}</small>` : "";
    let h = "";
    if (c.unmonitored === false) h = "";
    else if (!c.total_entity) h = `<div class="st"><i></i><span>${T("um_no_total", { row })}</span></div>`;
    else if (!real && this._umOver()) { const o = this._umOver(); h = `<div class="st" style="--c:#FBBF24"><i></i><span>${T("um_over", { row, n, sum: cPs(o.sum, lang), tot: cPs(o.tot, lang) })}</span></div><small>${T("um_over_s")}</small>`; }
    else if (!real) h = `<div class="st"><i></i><span>${T("um_new", { row, n })}</span></div><small>${T("um_new_s", { name: cEsc(T("um_sensor")) })}</small>${msg}<button data-a="new">${T("btn_create")}</button>${raw}`;
    else if (st.busy) h = `<div class="st"><i></i><span>${T("um_checking", { e })}</span></div>`;
    else if (st.entry && (st.add.length || st.del.length || !st.totalOk)) h = `<div class="st" style="--c:#FBBF24"><i></i><span>${T("um_stale", { e })}${st.add.length ? T("um_added", { n: st.add.length }) : ""}${st.del.length ? T("um_removed", { n: st.del.length }) : ""}.</span></div><small>${T("um_stale_s", { row })}</small>${msg}<button data-a="upd">${T("btn_update")}</button>${raw}`;
    else if (st.entry) h = `<div class="st" style="--c:#4ADE80"><i></i><span>${T("um_ok", { e, n })}</span></div>${msg}`;
    else h = `<div class="st" style="--c:#4ADE80"><i></i><span>${T("um_foreign", { e, row })}</span></div><small>${T("um_foreign_s")}</small>${raw}`;
    if (this._um._h !== h) { this._um._h = h; this._um.innerHTML = h; }
    if (c.total_entity && real && c.unmonitored !== false) this._umCheck();
  }
  _chipsRender(force) {
    if (!this._pick || !this._hass) return;
    this._umRender();
    const c = this._config, s = this._hass.states, thr = Math.max(0, Number(c.threshold ?? 10) || 0), T = (k, v) => this._t(k, v), lang = this._lang;
    const { ids, skipped } = cwAll(this._hass, c);
    const val = (id) => { const v = cNum(s[id]?.state), f = cUnit(s[id]?.attributes?.unit_of_measurement) ?? 1; return v === null ? null : Math.max(0, v * f); };
    const key = `${ids.join(",")}|${cwListOf(c.exclude).join(",")}|${thr}|${this._hintT || ""}|${c.clean_names}|${CW_WI.lang(this._hass, c)}`;
    if (!force && key === this._ck) {
      this._chips.querySelectorAll(".ch").forEach((b) => { const v = val(b.dataset.id); b.querySelector("small").textContent = v === null ? T("no_data") : cPs(v, lang); b.classList.toggle("on", !b.classList.contains("x") && v !== null && v > thr); });
      return;
    }
    this._ck = key;
    const rows = ids.map((id) => ({ id, v: val(id), w: cwWhy(this._hass, c.exclude, id) })).sort((a, b) => (b.v ?? -1) - (a.v ?? -1));
    const hidden = rows.filter((r) => r.w).length, shown = rows.length - hidden;
    const manual = Array.isArray(c.entities) && c.entities.length;
    const tip = this._hintT || (rows.length ? T("ch_tip") : "");
    const auto = !manual && skipped ? T("ch_skipped", { n: skipped }) : "";
    this._chips.setAttribute("aria-label", T(manual ? "ch_title_list" : "ch_title_auto"));
    this._wt.innerHTML = `${T(manual ? "ch_title_list" : "ch_title_auto")} · ${T("ch_visible", { n: shown })}${hidden ? `, ${T("ch_hidden", { n: hidden })}` : ""}<small>${cEsc(tip)}${this._hintT ? "" : cEsc(auto)}</small>`;
    this._chips.innerHTML = rows.length ? rows.map((r, i) => {
      const raw = s[r.id]?.attributes?.friendly_name || r.id;
      const name = c.clean_names === false ? raw : cwClean(raw);
      const cls = `ch${r.w ? " x" : ""}${r.w?.by === "pat" ? " pat" : ""}${!r.w && r.v !== null && r.v > thr ? " on" : ""}`;
      const title = r.w?.by === "pat" ? T("ch_t_pat", { p: r.w.p }) : r.w ? T("ch_t_hidden") : T("ch_t_show", { id: r.id });
      return `<button class="${cls}" style="--c:${cRgb(CW_PAL[i % CW_PAL.length])}" data-id="${cEsc(r.id)}" data-name="${cEsc(name)}" title="${cEsc(title)}" aria-pressed="${!r.w}"><i></i><span>${cEsc(name)}</span><small>${r.v === null ? T("no_data") : cPs(r.v, lang)}</small></button>`;
    }).join("") : `<div class="emp">${T("ch_empty")}</div>`;
  }
  _costHelp() {
    const c = this._config, lang = this._lang, T = (k, v) => this._t(k, v), cur = this._cur;
    const own = cwOwnPrice(c), sh = cwShared();
    const which = own ? T("cost_own", { t: cwTariffTxt(own, lang, T, cur) }) : c.tariff && c.tariff !== "inherit" ? T("cost_fill") : sh && sh.tariff ? T("cost_shared", { t: cwTariffTxt(sh, lang, T, cur) }) : T("cost_none");
    return `${T(c.show_cost === false ? "cost_hidden" : "cost_shown")} ${which}`;
  }
  /* Ayuda en vivo: qué sensores quedan ocultos con los prefijos escritos */
  _exHelp() {
    const T = (k, v) => this._t(k, v);
    const pats = (this._config?.exclude || []).filter((x) => !this._hass.states[x]);
    if (!pats.length) return T("ex_example");
    const hide = cwExcluder(pats, this._hass), s = this._hass.states;
    const ids = Object.keys(s).filter((id) => id.startsWith("sensor.") && cwIsPower(s[id]) && hide(id));
    if (!ids.length) return T("ex_none");
    const names = ids.slice(0, 3).map((id) => s[id].attributes?.friendly_name || id).join(", ");
    return T("ex_hides", { n: ids.length, names: names + (ids.length > 3 ? T("ex_and_more", { n: ids.length - 3 }) : "") }) + (CW_WI.lang(this._hass, this._config) === "zh-Hans" ? "。" : ".");
  }
  _help(name) {
    const T = (k, v) => this._t(k, v);
    if (name === "exclude_starts") return this._exHelp();
    if (name === "show_cost") return this._costHelp();
    if (name === "tariff" && this._config.tariff === "2.0td") return T("h_tariff_td");
    if (name === "currency") return T("h_currency", { cur: String(this._hass?.config?.currency || "EUR").toUpperCase() });
    if (name === "language") return T("h_language");
    return CW_HELP_KEYS.includes(name) ? T(`h_${name}`) : undefined;
  }
  setConfig(c) { this._config = { ...c }; this._render(); }
  set hass(h) { this._hass = h; this._render(); }
  _render() {
    if (!this._hass || !this._config) return;
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => (s.name ? this._t(`l_${s.name}`) : "");
      this._form.computeHelper = (s) => this._help(s.name);
      this._form.addEventListener("value-changed", (ev) => {
        ev.stopPropagation();
        const v = { ...ev.detail.value };
        const ex = [...(v.exclude_ids || []), ...(v.exclude_starts || []).map((x) => String(x).trim()).filter(Boolean)];
        delete v.exclude_ids; delete v.exclude_starts;
        if (ex.length) v.exclude = [...new Set(ex)]; else delete v.exclude;
        Object.keys(v).forEach((k) => {
          if (v[k] === "" || v[k] === undefined || v[k] === null || (Array.isArray(v[k]) && !v[k].length) || (k in CW_DEF && v[k] === CW_DEF[k])) delete v[k];
        });
        if (Array.isArray(this._config.entities) && this._config.entities.some((x) => typeof x === "object") && Array.isArray(v.entities)) {
          const named = new Map(this._config.entities.filter((x) => typeof x === "object").map((x) => [x.entity, x]));
          v.entities = v.entities.map((id) => named.get(id) || id);
        }
        const relang = (v.language || "auto") !== (this._config.language || "auto");
        this._config = v;
        if (relang) { this._sk = null; this._ck = null; this._umKey = null; if (this._um) this._um._h = null; this._render(); }
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: v }, bubbles: true, composed: true }));
      });
      this.appendChild(this._form);
      this._chipsInit();
    }
    this._chipsRender();
    const data = { ...CW_DEF, ...this._config };
    if (Array.isArray(data.entities)) data.entities = data.entities.map((x) => (typeof x === "string" ? x : x.entity));
    const ex = (data.exclude || []).map(String);
    data.exclude_ids = ex.filter((x) => this._hass.states[x]);
    data.exclude_starts = ex.filter((x) => !this._hass.states[x]);
    delete data.exclude;
    this._form.hass = this._hass;
    const sch = CW_SCHEMA_F(this._config, (k, v) => this._t(k, v), CW_WI.curSym(this._lang, this._cur)), sk = JSON.stringify(sch) + CW_WI.lang(this._hass, this._config);
    if (sk !== this._sk) { this._sk = sk; this._form.schema = sch; }
    this._form.data = data;
  }
}
async function cwEditor() {
  if (!customElements.get("ha-form")) {
    try { const h = await window.loadCardHelpers?.(); const e = await h?.createCardElement({ type: "entities", entities: [] }); await e?.constructor?.getConfigElement?.(); } catch (e) { /* sin ayuda */ }
  }
  return document.createElement("consumption-wow-editor");
}

if (!customElements.get("consumption-wow-editor")) customElements.define("consumption-wow-editor", ConsumptionWowEditor);
if (!customElements.get("consumption-wow-card")) {
  customElements.define("consumption-wow-card", ConsumptionWowCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "consumption-wow-card", name: "Consumption WOW Card", description: CW_WI.t(CW_I18N, CW_WI.lang(document.querySelector("home-assistant")?.hass, {}), "card_desc"), preview: true });
  console.info(`%c CONSUMPTION-WOW-CARD %c v${CWC_VERSION} `, "background:#FFB020;color:#111;border-radius:3px 0 0 3px;padding:2px 4px", "background:#38BDF8;color:#0b0d12;border-radius:0 3px 3px 0;padding:2px 4px");
}