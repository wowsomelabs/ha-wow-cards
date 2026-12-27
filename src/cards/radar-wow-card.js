/*
 * Radar WOW Card for Home Assistant
 *   custom:radar-wow-card   live list of what is currently active in the home
 *
 * Presets: open doors, open windows, presence, water leaks, safety (smoke, CO, gas, heat, glass break,
 * tampering), lights on, maintenance (care: low batteries,
 * devices offline, updates and problems) and custom.
 * Power consumption is covered by consumption-wow-card instead. Sensors are discovered
 * by device_class and can be picked or excluded in the editor. With nothing active, the
 * card collapses to a single summary line (e.g. "All closed since 17:31"). Rows animate
 * in and out, entity names are cleaned up and the area is shown.
 *
 * UI languages: Spanish, English, Catalan, German, Dutch and Chinese (Home Assistant's
 * language, or `language`).
 *
 * type: custom:radar-wow-card
 * preset: doors        # doors | windows | presence | leaks | safety | lights | care | custom
 */
(() => {
const RWC_VERSION = "1.6.0";

const MIN = 60e3, HR = 3600e3, DAY = 864e5, EASE = "cubic-bezier(.2,.8,.2,1)";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v) => (v === undefined || v === null || v === "" || isNaN(Number(v)) ? null : Number(v));
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fTime = (t, lang) => RW_WI.time(t, lang);
const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const vibrate = (ms) => { try { navigator.vibrate?.(ms); } catch (e) { /* vibration unsupported */ } };
/* Durations and dates: phrases come from the dictionary (T = translator bound to the language) */
function fDur(ms, T) {
  const m = Math.max(0, Math.round(ms / MIN));
  if (m < 1) return T("dur_now");
  if (m < 60) return T("dur_m", { m });
  const h = Math.floor(m / 60);
  if (h < 48) return m % 60 && h < 10 ? T("dur_hm", { h, m: String(m % 60).padStart(2, "0") }) : T("dur_h", { h });
  return T("dur_d", { n: Math.round(h / 24) });
}
function fAgo(ms, T) {
  const m = Math.floor(ms / MIN);
  if (m < 1) return T("ago_now");
  if (m < 60) return T("ago_m", { m });
  const h = Math.floor(m / 60);
  if (h < 24) return T("ago_h", { h });
  const d = Math.floor(h / 24);
  return d === 1 ? T("ago_yday") : T("ago_d", { n: d });
}
function fSince(t, lang, T) {
  const now = Date.now(), d0 = startOfDay(now);
  if (t >= d0) return T("since_t", { t: fTime(t, lang) });
  if (t >= d0 - DAY) return T("since_yday", { t: fTime(t, lang) });
  if (now - t < 6 * DAY) return T("since_wd", { d: new Date(t).toLocaleDateString(lang, { weekday: "long" }) });
  return T("since_date", { d: new Date(t).toLocaleDateString(lang, { day: "numeric", month: "short" }).replace(".", "") });
}
const joinY = (a, T) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(T("list_sep"))}${T("list_and")}${a[a.length - 1]}`);
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const withArea = (area, txt) => (area ? `${area} · ${txt}` : txt);

const RW_WI = globalThis.__wowI18n; // from wow-core.js (deps: ["core"])
const RW_WA = globalThis.__wowA11y; // from wow-core.js: accessible names and descriptions

/* =====================================================================
 * Radar WOW strings in 6 languages (same keys in every language)
 * ===================================================================== */
const RW_I18N = {
  es: {
    card_desc: "Lo que está pasando ahora en casa: puertas y ventanas abiertas, presencia, fugas o luces encendidas, en una lista viva.",
    p_doors: "Puertas", p_windows: "Ventanas", p_presence: "Presencia", p_leaks: "Fugas de agua", p_lights: "Luces", p_custom: "Personalizada",
    empty_doors: "Todo cerrado", empty_windows: "Todas cerradas", empty_presence: "Sin movimiento", empty_leaks: "Todo seco", empty_lights: "Todo apagado", empty_custom: "Nada activo",
    noun_doors: { one: "puerta", other: "puertas" }, noun_windows: { one: "ventana", other: "ventanas" }, noun_presence: { one: "sensor de presencia", other: "sensores de presencia" },
    noun_leaks: { one: "sensor de agua", other: "sensores de agua" }, noun_lights: { one: "luz", other: "luces" }, noun_custom: { one: "entidad", other: "entidades" },
    adj_doors: "abierta", adj_windows: "abierta", adj_presence: "detectada", adj_leaks: "con agua", adj_lights: "encendida", adj_custom: "activa",
    cnt_doors: { one: "{n} abierta", other: "{n} abiertas" }, cnt_windows: { one: "{n} abierta", other: "{n} abiertas" }, cnt_lights: { one: "{n} encendida", other: "{n} encendidas" }, cnt_custom: { one: "{n} activa", other: "{n} activas" },
    rsub_doors: "abierta {since}", rsub_windows: "abierta {since}", rsub_presence: "detectada {since}", rsub_leaks: "con agua {since}", rsub_lights: "encendida {ago}", rsub_custom: "{ago}",
    dur_now: "ahora", dur_lt1: "menos de 1 min", dur_m: "{m} min", dur_h: "{h} h", dur_hm: "{h} h {m}", dur_d: { one: "{n} día", other: "{n} días" },
    ago_now: "ahora mismo", ago_m: "hace {m} min", ago_h: "hace {h} h", ago_yday: "desde ayer", ago_d: { one: "hace {n} día", other: "hace {n} días" },
    since_t: "desde las {t}", since_yday: "desde ayer a las {t}", since_wd: "desde el {d}", since_date: "desde el {d}",
    list_sep: ", ", list_and: " y ",
    miss: "No encuentro {what}. Elige cuáles en el editor de la tarjeta.",
    ghost_one: "Apagada · puedes volver a encenderla unos segundos", ghost_many: "Todas apagadas · puedes deshacerlo unos segundos",
    unav_only: { one: "Un sensor no responde; el resto, bien", other: "{n} sensores no responden; el resto, bien" },
    pres_last: "{empty} · último en {where}, {ago}", leaks_watch: { one: "{empty} · {n} sensor vigilando", other: "{empty} · {n} sensores vigilando" }, calm_since: "{empty} {since}",
    pres_in: "Movimiento en {where}", where_more: { one: "{a} y {n} sitio más", other: "{a} y {n} sitios más" },
    leak_alert: "¡Agua detectada! Revisa {names}", cnt_names: "{cnt} · {names}",
    al_single: "Lleva {dur} abierta, más de lo normal", al_count: { one: "Una lleva más de {w} min abierta", other: "{n} llevan más de {w} min abiertas" },
    sum_one: "{name} · {adj} {ago}", sum_many: "{cnt} · la primera {since}", tail_unav: "{n} sin conexión",
    p_care: "Mantenimiento", empty_care: "Todo en orden",
    care_watch: { one: "{empty} · {n} pila vigilada, al {p} %", other: "{empty} · {n} pilas vigiladas, la más baja al {p} %" }, care_bat: { one: "{n} pila baja", other: "{n} pilas bajas" },
    care_off: { one: "{n} aparato sin conexión", other: "{n} aparatos sin conexión" }, care_upd: { one: "{n} actualización", other: "{n} actualizaciones" }, care_prob: { one: "{n} problema", other: "{n} problemas" },
    care_quiet: { one: "{n} pila no informa", other: "{n} pilas no informan" }, care_none: "Sin dato", care_days: { one: "se acaba en ~{n} día", other: "se acaba en ~{n} días" }, care_low: "Baja", care_problem: "Problema", care_upd_sub: "{a} → {b}", care_new: "Nueva",
    btn_install: "Instalar", aria_install: "Instalar la actualización de {name}", care_installing: "Instalando…", err_install: "No he podido instalarla. Inténtalo de nuevo.", l_battery_low: "Avisar con la pila por debajo de",
    p_safety: "Seguridad", empty_safety: "Todo en orden", noun_safety: { one: "detector", other: "detectores" }, adj_safety: "avisando", rsub_safety: "{since}", cnt_safety: { one: "{n} aviso", other: "{n} avisos" },
    on_safety: "¡Alarma!", off_safety: "En calma", count_safety: "Avisos", total_safety: "Avisando", ev_safety: "Avisos recientes", ins_safety: "En {range} ha avisado <b>{times}</b>, en total <b>{dur}</b>.", ins_none_safety: "En {range} no ha avisado. Todo en orden.", ins_now_safety: "Ahora lleva {dur} avisando.",
    k_smoke: "Humo", k_carbon_monoxide: "CO", k_gas: "Gas", k_heat: "Calor", k_safety: "Peligro", k_tamper: "Manipulado", k_glass_break: "Cristal roto", safe_alert: "¡{k}! {where}", safe_watch: { one: "{empty} · {n} detector vigilando", other: "{empty} · {n} detectores vigilando" },
    offline: "Sin conexión", aria_offline: "{name}: sin conexión",
    g_off: "Apagada", g_restoring: "Encendiendo…", g_sub: "¿Sin querer? Vuelve a encenderla aquí", g_sub_restoring: "Volviendo a como estaba", g_aria: "{name}: apagada. Usa el botón para volver a encenderla",
    undo: "Deshacer", aria_undo_all: { one: "Volver a encender la luz", other: "Volver a encender las {n} luces" },
    off_two: "Apagar las dos", off_all: "Apagar todas", aria_off_all: "Apagar las {n} luces encendidas", turning_off: "Apagando…",
    more_n: "Ver {n} más", less: "Ver menos",
    btn_off: "Apagar", btn_again: "Volver a encender", aria_off: "Apagar {name}", aria_again: "Volver a encender {name}", aria_on: "Encender {name}",
    err_off: "No he podido apagarla. Inténtalo de nuevo.", err_on: "No he podido encenderla. Inténtalo de nuevo.", err_toggle: "No he podido cambiarla. Inténtalo de nuevo.",
    err_empty: "Configuración vacía", err_power: "Los consumos ahora tienen su propia tarjeta: usa type: custom:consumption-wow-card",
    err_mode: "Modo desconocido: {p}. Usa doors, windows, presence, leaks, lights o custom", err_custom: "El modo personalizado necesita una lista de «entities»",
    not_found: "No encontrada", light_pct: "{on} · {pct} %",
    on_doors: "Abierta", off_doors: "Cerrada", on_windows: "Abierta", off_windows: "Cerrada", on_presence: "Movimiento", off_presence: "Sin movimiento",
    on_leaks: "¡Agua!", off_leaks: "Seco", on_lights: "Encendida", off_lights: "Apagada", on_custom: "Activa", off_custom: "Inactiva",
    count_doors: "Aperturas", count_windows: "Aperturas", count_presence: "Detecciones", count_leaks: "Avisos", count_lights: "Encendidos", count_custom: "Activaciones",
    total_doors: "Tiempo abierta", total_windows: "Tiempo abierta", total_presence: "Con movimiento", total_leaks: "Con agua", total_lights: "Tiempo encendida", total_custom: "Tiempo activa",
    ev_doors: "Aperturas recientes", ev_windows: "Aperturas recientes", ev_presence: "Detecciones recientes", ev_leaks: "Avisos recientes", ev_lights: "Encendidos recientes", ev_custom: "Activaciones recientes",
    close: "Cerrar", more_info: "Más información de HA", r_24h: "24 horas", r_7d: "7 días", range_24h: "las últimas 24 horas", range_7d: "los últimos 7 días",
    times: { one: "{n} vez", other: "{n} veces" },
    ins_doors: "En {range} se ha abierto <b>{times}</b> y ha estado abierta <b>{dur}</b> en total.", ins_windows: "En {range} se ha abierto <b>{times}</b> y ha estado abierta <b>{dur}</b> en total.",
    ins_presence: "En {range} ha detectado movimiento <b>{times}</b>, en total <b>{dur}</b>.", ins_leaks: "En {range} ha detectado agua <b>{times}</b>, en total <b>{dur}</b>.",
    ins_lights: "En {range} se ha encendido <b>{times}</b> y ha estado encendida <b>{dur}</b> en total.", ins_custom: "En {range} se ha activado <b>{times}</b> y ha estado activa <b>{dur}</b> en total.",
    ins_none_doors: "En {range} no se ha abierto ni una vez.", ins_none_windows: "En {range} no se ha abierto ni una vez.", ins_none_presence: "En {range} no ha detectado movimiento.",
    ins_none_leaks: "En {range} no ha detectado agua. Todo en orden.", ins_none_lights: "En {range} no se ha encendido.", ins_none_custom: "En {range} no se ha activado.",
    ins_now_doors: "Ahora lleva abierta {dur}.", ins_now_windows: "Ahora lleva abierta {dur}.", ins_now_presence: "Ahora lleva {dur} con movimiento.", ins_now_leaks: "Ahora lleva {dur} con agua.",
    ins_now_lights: "Ahora lleva encendida {dur}.", ins_now_custom: "Ahora lleva activa {dur}.",
    ins_longest: "La vez más larga fue {when} y duró {dur}.", ins_late: { one: "Una vez se quedó abierta más de {w} min.", other: "{n} veces se quedó abierta más de {w} min." }, ins_off: "Estuvo sin conexión {dur}.",
    w_at: "a las {t}", w_wd_at: "el {d} a las {t}",
    hs_missing: "No encuentro {id}", hs_nodata: "Sin datos {since}", hs_on: "{since} · {dur}", hs_over: "más de {w} min", last_change: "Último cambio {t}", act_off: "Apagar", act_on: "Encender",
    hist_err: "No he podido cargar el historial. Puede que la conexión con Home Assistant se haya cortado un momento.", retry: "Reintentar", hist_none: "Todavía no hay historial. En cuanto cambie, lo verás aquí.",
    today: "Hoy", over_w: "Más de {w} min", last_at: "la última, {t}", none: "ninguna", pct_time: "{p} % del tiempo", avg: "Media cada vez", longest: "La más larga", now_dur: "ahora · {dur}",
    b_day: "Cada día", b_tl: "Línea de tiempo", b_sum: "Resumen", tl_future: "todavía no ha llegado", now: "ahora",
    ed_title: "¿Qué quieres vigilar?", ed_desc_custom: "Elige las entidades y qué estados cuentan como activos.",
    ed_found: "Encuentro {n} {what} automáticamente. Solo elige entidades si quieres limitar la lista.", ed_none: "No encuentro {what}. Elígelas abajo en «Entidades».",
    ed_fixed: { one: "<b>Tiene un alto fijo de {n} fila</b>, así que la lista se desplaza dentro de la tarjeta. Para que crezca sola con lo que esté abierto, ve a la pestaña <b>Diseño</b> y activa «Utilizar el tamaño recomendado».", other: "<b>Tiene un alto fijo de {n} filas</b>, así que la lista se desplaza dentro de la tarjeta. Para que crezca sola con lo que esté abierto, ve a la pestaña <b>Diseño</b> y activa «Utilizar el tamaño recomendado»." },
    chips_title: "Vigilando {k} de {n}", chips_hint_out: "Toca una para volver a ponerla o quitar otra.", chips_hint: "Toca una para quitarla.",
    chip_tip_pat: "Excluida por «{p}»", chip_tip_ex: "Excluida · toca para volver a vigilarla", chip_tip: "{id} · toca para quitarla",
    chip_flash: "«{name}» se excluye por «{p}». Cámbialo en «Excluir lo que empiece por».", aria_pick: "Qué vigilar", aria_chips: "Entidades vigiladas",
    sec_adv: "Avanzado",
    l_name: "Título", l_entities: "Entidades (opcional)", l_active_states: "Estados que cuentan como activos", l_warn_after: "Avisar si sigue abierta más de", l_max_items: "Filas visibles",
    l_undo_seconds: "Poder deshacer durante", l_exclude: "Excluir estas entidades", l_exclude_prefix: "Excluir lo que empiece por", l_area: "Solo de esta estancia",
    l_hide_when_empty: "Ocultar cuando no haya nada", l_show_unavailable: "Mostrar sensores sin conexión", l_invert: "Invertir el estado", l_tap_action: "Al tocar una fila",
    l_theme: "Tema", l_animations: "Animaciones", l_language: "Idioma",
    h_entities: "Déjalo vacío y la tarjeta encontrará sola los sensores de este tipo.",
    h_exclude_prefix: "Separa con comas. Mira el nombre y el id, sin tildes ni mayúsculas: «lavavajillas, nevera» quita todas las que empiecen así. Usa * como comodín: «*garaje*».",
    h_active_states: "Separados por comas, por ejemplo: on, open, home", h_warn_after: "La fila se pone en rojo si se queda abierta más tiempo. 0 = no avisar.",
    h_undo_seconds: "Tras apagar una luz desde la tarjeta, sigue visible para volver a encenderla. 0 = no.", h_max_items: "El resto queda detrás de «Ver más».",
    h_hide_when_empty: "Si no hay nada activo, la tarjeta desaparece del panel.", h_invert: "Para sensores que marcan «encendido» en reposo.",
    h_language: "Automático: el idioma de tu Home Assistant.",
    o_fs: "Vista WOW a pantalla completa", o_mi: "Más información de HA", o_none: "Nada", o_theme_auto: "Automático (como Home Assistant)", o_light: "Claro", o_dark: "Oscuro", o_lang_auto: "Automático (el de Home Assistant)",
  },
  en: {
    card_desc: "What's happening at home right now: open doors and windows, presence, leaks or lights on, in a live list.",
    p_doors: "Doors", p_windows: "Windows", p_presence: "Presence", p_leaks: "Water leaks", p_lights: "Lights", p_custom: "Custom",
    empty_doors: "All closed", empty_windows: "All closed", empty_presence: "No motion", empty_leaks: "All dry", empty_lights: "All off", empty_custom: "Nothing active",
    noun_doors: { one: "door", other: "doors" }, noun_windows: { one: "window", other: "windows" }, noun_presence: { one: "presence sensor", other: "presence sensors" },
    noun_leaks: { one: "water sensor", other: "water sensors" }, noun_lights: { one: "light", other: "lights" }, noun_custom: { one: "entity", other: "entities" },
    adj_doors: "open", adj_windows: "open", adj_presence: "detected", adj_leaks: "wet", adj_lights: "on", adj_custom: "active",
    cnt_doors: { one: "{n} open", other: "{n} open" }, cnt_windows: { one: "{n} open", other: "{n} open" }, cnt_lights: { one: "{n} on", other: "{n} on" }, cnt_custom: { one: "{n} active", other: "{n} active" },
    rsub_doors: "open {since}", rsub_windows: "open {since}", rsub_presence: "detected {since}", rsub_leaks: "wet {since}", rsub_lights: "on, {ago}", rsub_custom: "{ago}",
    dur_now: "now", dur_lt1: "under 1 min", dur_m: "{m} min", dur_h: "{h} h", dur_hm: "{h} h {m}", dur_d: { one: "{n} day", other: "{n} days" },
    ago_now: "just now", ago_m: "{m} min ago", ago_h: "{h} h ago", ago_yday: "since yesterday", ago_d: { one: "{n} day ago", other: "{n} days ago" },
    since_t: "since {t}", since_yday: "since yesterday at {t}", since_wd: "since {d}", since_date: "since {d}",
    list_sep: ", ", list_and: " and ",
    miss: "I can't find any {what}. Choose them in the card editor.",
    ghost_one: "Off · you can turn it back on for a few seconds", ghost_many: "All off · you can undo it for a few seconds",
    unav_only: { one: "One sensor isn't responding; the rest are fine", other: "{n} sensors aren't responding; the rest are fine" },
    pres_last: "{empty} · last in {where}, {ago}", leaks_watch: { one: "{empty} · {n} sensor watching", other: "{empty} · {n} sensors watching" }, calm_since: "{empty} {since}",
    pres_in: "Motion in {where}", where_more: { one: "{a} and {n} more place", other: "{a} and {n} more places" },
    leak_alert: "Water detected! Check {names}", cnt_names: "{cnt} · {names}",
    al_single: "Open for {dur}, longer than usual", al_count: { one: "One has been open for over {w} min", other: "{n} have been open for over {w} min" },
    sum_one: "{name} · {adj} {ago}", sum_many: "{cnt} · first one {since}", tail_unav: "{n} offline",
    p_care: "Maintenance", empty_care: "All good",
    care_watch: { one: "{empty} · {n} battery watched, at {p} %", other: "{empty} · {n} batteries watched, the lowest at {p} %" }, care_bat: { one: "{n} low battery", other: "{n} low batteries" },
    care_off: { one: "{n} device offline", other: "{n} devices offline" }, care_upd: { one: "{n} update", other: "{n} updates" }, care_prob: { one: "{n} problem", other: "{n} problems" },
    care_quiet: { one: "{n} battery is not reporting", other: "{n} batteries are not reporting" }, care_none: "No reading", care_days: { one: "runs out in ~{n} day", other: "runs out in ~{n} days" }, care_low: "Low", care_problem: "Problem", care_upd_sub: "{a} → {b}", care_new: "New",
    btn_install: "Install", aria_install: "Install the update for {name}", care_installing: "Installing…", err_install: "I couldn't install it. Please try again.", l_battery_low: "Warn when a battery is below",
    p_safety: "Safety", empty_safety: "All safe", noun_safety: { one: "detector", other: "detectors" }, adj_safety: "alerting", rsub_safety: "{since}", cnt_safety: { one: "{n} alert", other: "{n} alerts" },
    on_safety: "Alarm!", off_safety: "Calm", count_safety: "Alerts", total_safety: "Alerting", ev_safety: "Recent alerts", ins_safety: "In {range} it alerted <b>{times}</b>, <b>{dur}</b> in total.", ins_none_safety: "In {range} it hasn't alerted. All safe.", ins_now_safety: "It has been alerting for {dur}.",
    k_smoke: "Smoke", k_carbon_monoxide: "CO", k_gas: "Gas", k_heat: "Heat", k_safety: "Unsafe", k_tamper: "Tampered", k_glass_break: "Glass break", safe_alert: "{k}! {where}", safe_watch: { one: "{empty} · {n} detector watching", other: "{empty} · {n} detectors watching" },
    offline: "Offline", aria_offline: "{name}: offline",
    g_off: "Off", g_restoring: "Turning on…", g_sub: "By mistake? Turn it back on here", g_sub_restoring: "Going back to how it was", g_aria: "{name}: off. Use the button to turn it back on",
    undo: "Undo", aria_undo_all: { one: "Turn the light back on", other: "Turn the {n} lights back on" },
    off_two: "Turn both off", off_all: "Turn all off", aria_off_all: "Turn off the {n} lights that are on", turning_off: "Turning off…",
    more_n: "Show {n} more", less: "Show less",
    btn_off: "Turn off", btn_again: "Turn back on", aria_off: "Turn off {name}", aria_again: "Turn {name} back on", aria_on: "Turn on {name}",
    err_off: "I couldn't turn it off. Please try again.", err_on: "I couldn't turn it on. Please try again.", err_toggle: "I couldn't change it. Please try again.",
    err_empty: "Empty configuration", err_power: "Power now has its own card: use type: custom:consumption-wow-card",
    err_mode: "Unknown mode: {p}. Use doors, windows, presence, leaks, lights or custom", err_custom: "Custom mode needs a list of “entities”",
    not_found: "Not found", light_pct: "{on} · {pct} %",
    on_doors: "Open", off_doors: "Closed", on_windows: "Open", off_windows: "Closed", on_presence: "Motion", off_presence: "No motion",
    on_leaks: "Water!", off_leaks: "Dry", on_lights: "On", off_lights: "Off", on_custom: "Active", off_custom: "Inactive",
    count_doors: "Openings", count_windows: "Openings", count_presence: "Detections", count_leaks: "Alerts", count_lights: "Times on", count_custom: "Activations",
    total_doors: "Time open", total_windows: "Time open", total_presence: "With motion", total_leaks: "Wet", total_lights: "Time on", total_custom: "Time active",
    ev_doors: "Recent openings", ev_windows: "Recent openings", ev_presence: "Recent detections", ev_leaks: "Recent alerts", ev_lights: "Recently on", ev_custom: "Recent activations",
    close: "Close", more_info: "HA more info", r_24h: "24 hours", r_7d: "7 days", range_24h: "the last 24 hours", range_7d: "the last 7 days",
    times: { one: "once", other: "{n} times" },
    ins_doors: "In {range} it opened <b>{times}</b> and was open for <b>{dur}</b> in total.", ins_windows: "In {range} it opened <b>{times}</b> and was open for <b>{dur}</b> in total.",
    ins_presence: "In {range} it detected motion <b>{times}</b>, <b>{dur}</b> in total.", ins_leaks: "In {range} it detected water <b>{times}</b>, <b>{dur}</b> in total.",
    ins_lights: "In {range} it was turned on <b>{times}</b> and stayed on for <b>{dur}</b> in total.", ins_custom: "In {range} it became active <b>{times}</b>, <b>{dur}</b> in total.",
    ins_none_doors: "In {range} it hasn't opened once.", ins_none_windows: "In {range} it hasn't opened once.", ins_none_presence: "In {range} it hasn't detected any motion.",
    ins_none_leaks: "In {range} it hasn't detected any water. All good.", ins_none_lights: "In {range} it hasn't been turned on.", ins_none_custom: "In {range} it hasn't become active.",
    ins_now_doors: "It's been open for {dur} now.", ins_now_windows: "It's been open for {dur} now.", ins_now_presence: "It's been detecting motion for {dur} now.", ins_now_leaks: "It's been wet for {dur} now.",
    ins_now_lights: "It's been on for {dur} now.", ins_now_custom: "It's been active for {dur} now.",
    ins_longest: "The longest was {when} and lasted {dur}.", ins_late: { one: "Once it stayed open for over {w} min.", other: "{n} times it stayed open for over {w} min." }, ins_off: "It was offline for {dur}.",
    w_at: "at {t}", w_wd_at: "on {d} at {t}",
    hs_missing: "I can't find {id}", hs_nodata: "No data {since}", hs_on: "{since} · {dur}", hs_over: "over {w} min", last_change: "Last change {t}", act_off: "Turn off", act_on: "Turn on",
    hist_err: "I couldn't load the history. The connection to Home Assistant may have dropped for a moment.", retry: "Try again", hist_none: "No history yet. As soon as it changes, you'll see it here.",
    today: "Today", over_w: "Over {w} min", last_at: "last one {t}", none: "none", pct_time: "{p} % of the time", avg: "Average each time", longest: "Longest", now_dur: "now · {dur}",
    b_day: "Each day", b_tl: "Timeline", b_sum: "Summary", tl_future: "not here yet", now: "now",
    ed_title: "What do you want to watch?", ed_desc_custom: "Choose the entities and which states count as active.",
    ed_found: "I found {n} {what} automatically. Only choose entities if you want to narrow the list.", ed_none: "I can't find any {what}. Choose them below in “Entities”.",
    ed_fixed: { one: "<b>It has a fixed height of {n} row</b>, so the list scrolls inside the card. To let it grow with what's open, go to the <b>Layout</b> tab and turn on “Use recommended size”.", other: "<b>It has a fixed height of {n} rows</b>, so the list scrolls inside the card. To let it grow with what's open, go to the <b>Layout</b> tab and turn on “Use recommended size”." },
    chips_title: "Watching {k} of {n}", chips_hint_out: "Tap one to add it back or remove another.", chips_hint: "Tap one to remove it.",
    chip_tip_pat: "Excluded by “{p}”", chip_tip_ex: "Excluded · tap to watch it again", chip_tip: "{id} · tap to remove it",
    chip_flash: "“{name}” is excluded by “{p}”. Change it in “Exclude what starts with”.", aria_pick: "What to watch", aria_chips: "Watched entities",
    sec_adv: "Advanced",
    l_name: "Title", l_entities: "Entities (optional)", l_active_states: "States that count as active", l_warn_after: "Warn if still open after", l_max_items: "Visible rows",
    l_undo_seconds: "Allow undo for", l_exclude: "Exclude these entities", l_exclude_prefix: "Exclude what starts with", l_area: "Only from this area",
    l_hide_when_empty: "Hide when there's nothing", l_show_unavailable: "Show offline sensors", l_invert: "Invert the state", l_tap_action: "When tapping a row",
    l_theme: "Theme", l_animations: "Animations", l_language: "Language",
    h_entities: "Leave it empty and the card will find sensors of this type on its own.",
    h_exclude_prefix: "Separate with commas. It checks the name and the id, ignoring accents and capitals: “dishwasher, fridge” removes every one starting like that. Use * as a wildcard: “*garage*”.",
    h_active_states: "Separated by commas, for example: on, open, home", h_warn_after: "The row turns red if it stays open longer. 0 = no warning.",
    h_undo_seconds: "After turning a light off from the card, it stays visible so you can turn it back on. 0 = no.", h_max_items: "The rest goes under “Show more”.",
    h_hide_when_empty: "If nothing is active, the card disappears from the dashboard.", h_invert: "For sensors that report “on” when idle.",
    h_language: "Automatic: your Home Assistant language.",
    o_fs: "WOW full view", o_mi: "HA more info", o_none: "Nothing", o_theme_auto: "Automatic (like Home Assistant)", o_light: "Light", o_dark: "Dark", o_lang_auto: "Automatic (Home Assistant's)",
  },
  ca: {
    card_desc: "El que passa ara a casa: portes i finestres obertes, presència, fuites o llums enceses, en una llista viva.",
    p_doors: "Portes", p_windows: "Finestres", p_presence: "Presència", p_leaks: "Fuites d'aigua", p_lights: "Llums", p_custom: "Personalitzada",
    empty_doors: "Tot tancat", empty_windows: "Totes tancades", empty_presence: "Sense moviment", empty_leaks: "Tot sec", empty_lights: "Tot apagat", empty_custom: "Res d'actiu",
    noun_doors: { one: "porta", other: "portes" }, noun_windows: { one: "finestra", other: "finestres" }, noun_presence: { one: "sensor de presència", other: "sensors de presència" },
    noun_leaks: { one: "sensor d'aigua", other: "sensors d'aigua" }, noun_lights: { one: "llum", other: "llums" }, noun_custom: { one: "entitat", other: "entitats" },
    adj_doors: "oberta", adj_windows: "oberta", adj_presence: "detectada", adj_leaks: "amb aigua", adj_lights: "encès", adj_custom: "activa",
    cnt_doors: { one: "{n} oberta", other: "{n} obertes" }, cnt_windows: { one: "{n} oberta", other: "{n} obertes" }, cnt_lights: { one: "{n} encès", other: "{n} encesos" }, cnt_custom: { one: "{n} activa", other: "{n} actives" },
    rsub_doors: "oberta {since}", rsub_windows: "oberta {since}", rsub_presence: "detectada {since}", rsub_leaks: "amb aigua {since}", rsub_lights: "encès {ago}", rsub_custom: "{ago}",
    dur_now: "ara", dur_lt1: "menys d'1 min", dur_m: "{m} min", dur_h: "{h} h", dur_hm: "{h} h {m}", dur_d: { one: "{n} dia", other: "{n} dies" },
    ago_now: "ara mateix", ago_m: "fa {m} min", ago_h: "fa {h} h", ago_yday: "des d'ahir", ago_d: { one: "fa {n} dia", other: "fa {n} dies" },
    since_t: "des de les {t}", since_yday: "des d'ahir a les {t}", since_wd: "des de {d}", since_date: "des del {d}",
    list_sep: ", ", list_and: " i ",
    miss: "No trobo {what}. Tria quines a l'editor de la targeta.",
    ghost_one: "Apagat · el pots tornar a encendre uns segons", ghost_many: "Tots apagats · ho pots desfer uns segons",
    unav_only: { one: "Un sensor no respon; la resta, bé", other: "{n} sensors no responen; la resta, bé" },
    pres_last: "{empty} · l'últim a {where}, {ago}", leaks_watch: { one: "{empty} · {n} sensor vigilant", other: "{empty} · {n} sensors vigilant" }, calm_since: "{empty} {since}",
    pres_in: "Moviment a {where}", where_more: { one: "{a} i {n} lloc més", other: "{a} i {n} llocs més" },
    leak_alert: "Aigua detectada! Revisa {names}", cnt_names: "{cnt} · {names}",
    al_single: "Fa {dur} que és oberta, més del normal", al_count: { one: "Una fa més de {w} min que és oberta", other: "{n} fan més de {w} min que són obertes" },
    sum_one: "{name} · {adj} {ago}", sum_many: "{cnt} · la primera {since}", tail_unav: "{n} sense connexió",
    p_care: "Manteniment", empty_care: "Tot en ordre",
    care_watch: { one: "{empty} · {n} pila vigilada, al {p} %", other: "{empty} · {n} piles vigilades, la més baixa al {p} %" }, care_bat: { one: "{n} pila baixa", other: "{n} piles baixes" },
    care_off: { one: "{n} aparell sense connexió", other: "{n} aparells sense connexió" }, care_upd: { one: "{n} actualització", other: "{n} actualitzacions" }, care_prob: { one: "{n} problema", other: "{n} problemes" },
    care_quiet: { one: "{n} pila no informa", other: "{n} piles no informen" }, care_none: "Sense dada", care_days: { one: "s'acaba en ~{n} dia", other: "s'acaba en ~{n} dies" }, care_low: "Baixa", care_problem: "Problema", care_upd_sub: "{a} → {b}", care_new: "Nova",
    btn_install: "Instal·la", aria_install: "Instal·la l'actualització de {name}", care_installing: "Instal·lant…", err_install: "No l'he pogut instal·lar. Torna-ho a provar.", l_battery_low: "Avisa amb la pila per sota de",
    p_safety: "Seguretat", empty_safety: "Tot en ordre", noun_safety: { one: "detector", other: "detectors" }, adj_safety: "avisant", rsub_safety: "{since}", cnt_safety: { one: "{n} avís", other: "{n} avisos" },
    on_safety: "Alarma!", off_safety: "En calma", count_safety: "Avisos", total_safety: "Avisant", ev_safety: "Avisos recents", ins_safety: "En {range} ha avisat <b>{times}</b>, en total <b>{dur}</b>.", ins_none_safety: "En {range} no ha avisat. Tot en ordre.", ins_now_safety: "Ara fa {dur} que avisa.",
    k_smoke: "Fum", k_carbon_monoxide: "CO", k_gas: "Gas", k_heat: "Calor", k_safety: "Perill", k_tamper: "Manipulat", k_glass_break: "Vidre trencat", safe_alert: "{k}! {where}", safe_watch: { one: "{empty} · {n} detector vigilant", other: "{empty} · {n} detectors vigilant" },
    offline: "Sense connexió", aria_offline: "{name}: sense connexió",
    g_off: "Apagat", g_restoring: "Encenent…", g_sub: "Sense voler? Torna'l a encendre aquí", g_sub_restoring: "Tornant a com estava", g_aria: "{name}: apagat. Fes servir el botó per tornar-lo a encendre",
    undo: "Desfés", aria_undo_all: { one: "Torna a encendre el llum", other: "Torna a encendre els {n} llums" },
    off_two: "Apaga'ls tots dos", off_all: "Apaga-ho tot", aria_off_all: "Apaga els {n} llums encesos", turning_off: "Apagant…",
    more_n: "Mostra'n {n} més", less: "Mostra'n menys",
    btn_off: "Apaga", btn_again: "Torna a encendre", aria_off: "Apaga {name}", aria_again: "Torna a encendre {name}", aria_on: "Encén {name}",
    err_off: "No l'he pogut apagar. Torna-ho a provar.", err_on: "No l'he pogut encendre. Torna-ho a provar.", err_toggle: "No l'he pogut canviar. Torna-ho a provar.",
    err_empty: "Configuració buida", err_power: "Els consums ara tenen la seva pròpia targeta: fes servir type: custom:consumption-wow-card",
    err_mode: "Mode desconegut: {p}. Fes servir doors, windows, presence, leaks, lights o custom", err_custom: "El mode personalitzat necessita una llista d'«entities»",
    not_found: "No trobada", light_pct: "{on} · {pct} %",
    on_doors: "Oberta", off_doors: "Tancada", on_windows: "Oberta", off_windows: "Tancada", on_presence: "Moviment", off_presence: "Sense moviment",
    on_leaks: "Aigua!", off_leaks: "Sec", on_lights: "Encès", off_lights: "Apagat", on_custom: "Activa", off_custom: "Inactiva",
    count_doors: "Obertures", count_windows: "Obertures", count_presence: "Deteccions", count_leaks: "Avisos", count_lights: "Encesos", count_custom: "Activacions",
    total_doors: "Temps oberta", total_windows: "Temps oberta", total_presence: "Amb moviment", total_leaks: "Amb aigua", total_lights: "Temps encès", total_custom: "Temps activa",
    ev_doors: "Obertures recents", ev_windows: "Obertures recents", ev_presence: "Deteccions recents", ev_leaks: "Avisos recents", ev_lights: "Encesos recents", ev_custom: "Activacions recents",
    close: "Tanca", more_info: "Més informació de HA", r_24h: "24 hores", r_7d: "7 dies", range_24h: "les últimes 24 hores", range_7d: "els últims 7 dies",
    times: { one: "{n} vegada", other: "{n} vegades" },
    ins_doors: "En {range} s'ha obert <b>{times}</b> i ha estat oberta <b>{dur}</b> en total.", ins_windows: "En {range} s'ha obert <b>{times}</b> i ha estat oberta <b>{dur}</b> en total.",
    ins_presence: "En {range} ha detectat moviment <b>{times}</b>, en total <b>{dur}</b>.", ins_leaks: "En {range} ha detectat aigua <b>{times}</b>, en total <b>{dur}</b>.",
    ins_lights: "En {range} s'ha encès <b>{times}</b> i ha estat encès <b>{dur}</b> en total.", ins_custom: "En {range} s'ha activat <b>{times}</b> i ha estat activa <b>{dur}</b> en total.",
    ins_none_doors: "En {range} no s'ha obert ni una vegada.", ins_none_windows: "En {range} no s'ha obert ni una vegada.", ins_none_presence: "En {range} no ha detectat moviment.",
    ins_none_leaks: "En {range} no ha detectat aigua. Tot en ordre.", ins_none_lights: "En {range} no s'ha encès.", ins_none_custom: "En {range} no s'ha activat.",
    ins_now_doors: "Ara fa {dur} que és oberta.", ins_now_windows: "Ara fa {dur} que és oberta.", ins_now_presence: "Ara fa {dur} que detecta moviment.", ins_now_leaks: "Ara fa {dur} que hi ha aigua.",
    ins_now_lights: "Ara fa {dur} que és encès.", ins_now_custom: "Ara fa {dur} que és activa.",
    ins_longest: "La vegada més llarga va ser {when} i va durar {dur}.", ins_late: { one: "Una vegada es va quedar oberta més de {w} min.", other: "{n} vegades es va quedar oberta més de {w} min." }, ins_off: "Va estar sense connexió {dur}.",
    w_at: "a les {t}", w_wd_at: "el {d} a les {t}",
    hs_missing: "No trobo {id}", hs_nodata: "Sense dades {since}", hs_on: "{since} · {dur}", hs_over: "més de {w} min", last_change: "Últim canvi {t}", act_off: "Apaga", act_on: "Encén",
    hist_err: "No he pogut carregar l'historial. Potser la connexió amb Home Assistant s'ha tallat un moment.", retry: "Torna-ho a provar", hist_none: "Encara no hi ha historial. Tan bon punt canviï, el veuràs aquí.",
    today: "Avui", over_w: "Més de {w} min", last_at: "l'última, {t}", none: "cap", pct_time: "{p} % del temps", avg: "Mitjana per vegada", longest: "La més llarga", now_dur: "ara · {dur}",
    b_day: "Cada dia", b_tl: "Línia de temps", b_sum: "Resum", tl_future: "encara no ha arribat", now: "ara",
    ed_title: "Què vols vigilar?", ed_desc_custom: "Tria les entitats i quins estats compten com a actius.",
    ed_found: "Trobo {n} {what} automàticament. Tria entitats només si vols limitar la llista.", ed_none: "No trobo {what}. Tria-les a sota, a «Entitats».",
    ed_fixed: { one: "<b>Té una alçada fixa d'{n} fila</b>, així que la llista es desplaça dins de la targeta. Perquè creixi sola amb el que estigui obert, ves a la pestanya <b>Disseny</b> i activa «Utilitza la mida recomanada».", other: "<b>Té una alçada fixa de {n} files</b>, així que la llista es desplaça dins de la targeta. Perquè creixi sola amb el que estigui obert, ves a la pestanya <b>Disseny</b> i activa «Utilitza la mida recomanada»." },
    chips_title: "Vigilant {k} de {n}", chips_hint_out: "Toca'n una per tornar-la a posar o treure'n una altra.", chips_hint: "Toca'n una per treure-la.",
    chip_tip_pat: "Exclosa per «{p}»", chip_tip_ex: "Exclosa · toca per tornar-la a vigilar", chip_tip: "{id} · toca per treure-la",
    chip_flash: "«{name}» queda exclosa per «{p}». Canvia-ho a «Exclou el que comenci per».", aria_pick: "Què vigilar", aria_chips: "Entitats vigilades",
    sec_adv: "Avançat",
    l_name: "Títol", l_entities: "Entitats (opcional)", l_active_states: "Estats que compten com a actius", l_warn_after: "Avisa si continua oberta més de", l_max_items: "Files visibles",
    l_undo_seconds: "Permet desfer durant", l_exclude: "Exclou aquestes entitats", l_exclude_prefix: "Exclou el que comenci per", l_area: "Només d'aquesta estança",
    l_hide_when_empty: "Amaga quan no hi hagi res", l_show_unavailable: "Mostra els sensors sense connexió", l_invert: "Inverteix l'estat", l_tap_action: "En tocar una fila",
    l_theme: "Tema", l_animations: "Animacions", l_language: "Idioma",
    h_entities: "Deixa-ho buit i la targeta trobarà sola els sensors d'aquest tipus.",
    h_exclude_prefix: "Separa amb comes. Mira el nom i l'id, sense accents ni majúscules: «rentaplats, nevera» treu totes les que comencin així. Fes servir * com a comodí: «*garatge*».",
    h_active_states: "Separats per comes, per exemple: on, open, home", h_warn_after: "La fila es posa vermella si queda oberta més temps. 0 = no avisis.",
    h_undo_seconds: "Després d'apagar un llum des de la targeta, continua visible per tornar-lo a encendre. 0 = no.", h_max_items: "La resta queda darrere de «Mostra'n més».",
    h_hide_when_empty: "Si no hi ha res d'actiu, la targeta desapareix del tauler.", h_invert: "Per a sensors que marquen «encès» en repòs.",
    h_language: "Automàtic: l'idioma del teu Home Assistant.",
    o_fs: "Vista WOW a pantalla completa", o_mi: "Més informació de HA", o_none: "Res", o_theme_auto: "Automàtic (com Home Assistant)", o_light: "Clar", o_dark: "Fosc", o_lang_auto: "Automàtic (el de Home Assistant)",
  },
  de: {
    card_desc: "Was gerade zu Hause los ist: offene Türen und Fenster, Anwesenheit, Lecks oder eingeschaltete Lichter, in einer Live-Liste.",
    p_doors: "Türen", p_windows: "Fenster", p_presence: "Anwesenheit", p_leaks: "Wasserlecks", p_lights: "Lichter", p_custom: "Eigene",
    empty_doors: "Alles zu", empty_windows: "Alle zu", empty_presence: "Keine Bewegung", empty_leaks: "Alles trocken", empty_lights: "Alles aus", empty_custom: "Nichts aktiv",
    noun_doors: { one: "Tür", other: "Türen" }, noun_windows: { one: "Fenster", other: "Fenster" }, noun_presence: { one: "Anwesenheitssensor", other: "Anwesenheitssensoren" },
    noun_leaks: { one: "Wassersensor", other: "Wassersensoren" }, noun_lights: { one: "Licht", other: "Lichter" }, noun_custom: { one: "Entität", other: "Entitäten" },
    adj_doors: "offen", adj_windows: "offen", adj_presence: "erkannt", adj_leaks: "nass", adj_lights: "an", adj_custom: "aktiv",
    cnt_doors: { one: "{n} offen", other: "{n} offen" }, cnt_windows: { one: "{n} offen", other: "{n} offen" }, cnt_lights: { one: "{n} an", other: "{n} an" }, cnt_custom: { one: "{n} aktiv", other: "{n} aktiv" },
    rsub_doors: "offen {since}", rsub_windows: "offen {since}", rsub_presence: "erkannt {since}", rsub_leaks: "nass {since}", rsub_lights: "an, {ago}", rsub_custom: "{ago}",
    dur_now: "jetzt", dur_lt1: "unter 1 Min.", dur_m: "{m} Min.", dur_h: "{h} Std.", dur_hm: "{h} Std. {m}", dur_d: { one: "{n} Tag", other: "{n} Tage" },
    ago_now: "gerade eben", ago_m: "vor {m} Min.", ago_h: "vor {h} Std.", ago_yday: "seit gestern", ago_d: { one: "vor {n} Tag", other: "vor {n} Tagen" },
    since_t: "seit {t} Uhr", since_yday: "seit gestern {t} Uhr", since_wd: "seit {d}", since_date: "seit {d}",
    list_sep: ", ", list_and: " und ",
    miss: "Ich finde keine {what}. Wähle sie im Karteneditor aus.",
    ghost_one: "Aus · du kannst es noch ein paar Sekunden wieder einschalten", ghost_many: "Alle aus · du kannst es noch ein paar Sekunden rückgängig machen",
    unav_only: { one: "Ein Sensor antwortet nicht; der Rest ist okay", other: "{n} Sensoren antworten nicht; der Rest ist okay" },
    pres_last: "{empty} · zuletzt in {where}, {ago}", leaks_watch: { one: "{empty} · {n} Sensor passt auf", other: "{empty} · {n} Sensoren passen auf" }, calm_since: "{empty} {since}",
    pres_in: "Bewegung in {where}", where_more: { one: "{a} und {n} weiterem Ort", other: "{a} und {n} weiteren Orten" },
    leak_alert: "Wasser erkannt! Prüfe {names}", cnt_names: "{cnt} · {names}",
    al_single: "Seit {dur} offen, länger als sonst", al_count: { one: "Eine ist seit über {w} Min. offen", other: "{n} sind seit über {w} Min. offen" },
    sum_one: "{name} · {adj}, {ago}", sum_many: "{cnt} · zuerst {since}", tail_unav: "{n} offline",
    p_care: "Wartung", empty_care: "Alles in Ordnung",
    care_watch: { one: "{empty} · {n} Batterie überwacht, bei {p} %", other: "{empty} · {n} Batterien überwacht, die schwächste bei {p} %" }, care_bat: { one: "{n} Batterie schwach", other: "{n} Batterien schwach" },
    care_off: { one: "{n} Gerät offline", other: "{n} Geräte offline" }, care_upd: { one: "{n} Aktualisierung", other: "{n} Aktualisierungen" }, care_prob: { one: "{n} Problem", other: "{n} Probleme" },
    care_quiet: { one: "{n} Batterie meldet nichts", other: "{n} Batterien melden nichts" }, care_none: "Kein Wert", care_days: { one: "leer in ~{n} Tag", other: "leer in ~{n} Tagen" }, care_low: "Schwach", care_problem: "Problem", care_upd_sub: "{a} → {b}", care_new: "Neu",
    btn_install: "Installieren", aria_install: "Aktualisierung für {name} installieren", care_installing: "Wird installiert…", err_install: "Installation fehlgeschlagen. Bitte erneut versuchen.", l_battery_low: "Warnen, wenn eine Batterie unter",
    p_safety: "Sicherheit", empty_safety: "Alles sicher", noun_safety: { one: "Melder", other: "Melder" }, adj_safety: "meldet", rsub_safety: "{since}", cnt_safety: { one: "{n} Meldung", other: "{n} Meldungen" },
    on_safety: "Alarm!", off_safety: "Ruhig", count_safety: "Meldungen", total_safety: "Meldend", ev_safety: "Letzte Meldungen", ins_safety: "In {range} hat er <b>{times}</b> gemeldet, insgesamt <b>{dur}</b>.", ins_none_safety: "In {range} keine Meldung. Alles sicher.", ins_now_safety: "Meldet seit {dur}.",
    k_smoke: "Rauch", k_carbon_monoxide: "CO", k_gas: "Gas", k_heat: "Hitze", k_safety: "Gefahr", k_tamper: "Manipuliert", k_glass_break: "Glasbruch", safe_alert: "{k}! {where}", safe_watch: { one: "{empty} · {n} Melder aktiv", other: "{empty} · {n} Melder aktiv" },
    offline: "Offline", aria_offline: "{name}: offline",
    g_off: "Aus", g_restoring: "Wird eingeschaltet…", g_sub: "Aus Versehen? Hier wieder einschalten", g_sub_restoring: "Wird wie vorher eingestellt", g_aria: "{name}: aus. Mit der Taste wieder einschalten",
    undo: "Rückgängig", aria_undo_all: { one: "Das Licht wieder einschalten", other: "Die {n} Lichter wieder einschalten" },
    off_two: "Beide aus", off_all: "Alle aus", aria_off_all: "Die {n} eingeschalteten Lichter ausschalten", turning_off: "Wird ausgeschaltet…",
    more_n: "{n} weitere zeigen", less: "Weniger zeigen",
    btn_off: "Ausschalten", btn_again: "Wieder einschalten", aria_off: "{name} ausschalten", aria_again: "{name} wieder einschalten", aria_on: "{name} einschalten",
    err_off: "Ich konnte es nicht ausschalten. Versuch es noch einmal.", err_on: "Ich konnte es nicht einschalten. Versuch es noch einmal.", err_toggle: "Ich konnte es nicht umschalten. Versuch es noch einmal.",
    err_empty: "Leere Konfiguration", err_power: "Verbrauch hat jetzt eine eigene Karte: nutze type: custom:consumption-wow-card",
    err_mode: "Unbekannter Modus: {p}. Nutze doors, windows, presence, leaks, lights oder custom", err_custom: "Der eigene Modus braucht eine Liste „entities“",
    not_found: "Nicht gefunden", light_pct: "{on} · {pct} %",
    on_doors: "Offen", off_doors: "Geschlossen", on_windows: "Offen", off_windows: "Geschlossen", on_presence: "Bewegung", off_presence: "Keine Bewegung",
    on_leaks: "Wasser!", off_leaks: "Trocken", on_lights: "An", off_lights: "Aus", on_custom: "Aktiv", off_custom: "Inaktiv",
    count_doors: "Öffnungen", count_windows: "Öffnungen", count_presence: "Erkennungen", count_leaks: "Warnungen", count_lights: "Einschaltungen", count_custom: "Aktivierungen",
    total_doors: "Zeit offen", total_windows: "Zeit offen", total_presence: "Mit Bewegung", total_leaks: "Nass", total_lights: "Zeit an", total_custom: "Zeit aktiv",
    ev_doors: "Letzte Öffnungen", ev_windows: "Letzte Öffnungen", ev_presence: "Letzte Erkennungen", ev_leaks: "Letzte Warnungen", ev_lights: "Zuletzt an", ev_custom: "Letzte Aktivierungen",
    close: "Schließen", more_info: "HA-Details", r_24h: "24 Stunden", r_7d: "7 Tage", range_24h: "den letzten 24 Stunden", range_7d: "den letzten 7 Tagen",
    times: { one: "einmal", other: "{n}-mal" },
    ins_doors: "In {range} wurde sie <b>{times}</b> geöffnet und war insgesamt <b>{dur}</b> offen.", ins_windows: "In {range} wurde es <b>{times}</b> geöffnet und war insgesamt <b>{dur}</b> offen.",
    ins_presence: "In {range} wurde <b>{times}</b> Bewegung erkannt, insgesamt <b>{dur}</b>.", ins_leaks: "In {range} wurde <b>{times}</b> Wasser erkannt, insgesamt <b>{dur}</b>.",
    ins_lights: "In {range} wurde es <b>{times}</b> eingeschaltet und war insgesamt <b>{dur}</b> an.", ins_custom: "In {range} war es <b>{times}</b> aktiv, insgesamt <b>{dur}</b>.",
    ins_none_doors: "In {range} wurde sie kein einziges Mal geöffnet.", ins_none_windows: "In {range} wurde es kein einziges Mal geöffnet.", ins_none_presence: "In {range} wurde keine Bewegung erkannt.",
    ins_none_leaks: "In {range} wurde kein Wasser erkannt. Alles in Ordnung.", ins_none_lights: "In {range} wurde es nicht eingeschaltet.", ins_none_custom: "In {range} war es nicht aktiv.",
    ins_now_doors: "Jetzt ist sie seit {dur} offen.", ins_now_windows: "Jetzt ist es seit {dur} offen.", ins_now_presence: "Seit {dur} wird jetzt Bewegung erkannt.", ins_now_leaks: "Seit {dur} ist es jetzt nass.",
    ins_now_lights: "Jetzt ist es seit {dur} an.", ins_now_custom: "Jetzt ist es seit {dur} aktiv.",
    ins_longest: "Am längsten war es {when}, für {dur}.", ins_late: { one: "Einmal blieb es über {w} Min. offen.", other: "{n}-mal blieb es über {w} Min. offen." }, ins_off: "Es war {dur} offline.",
    w_at: "um {t} Uhr", w_wd_at: "am {d} um {t} Uhr",
    hs_missing: "Ich finde {id} nicht", hs_nodata: "Keine Daten {since}", hs_on: "{since} · {dur}", hs_over: "über {w} Min.", last_change: "Letzte Änderung {t}", act_off: "Ausschalten", act_on: "Einschalten",
    hist_err: "Ich konnte den Verlauf nicht laden. Vielleicht war die Verbindung zu Home Assistant kurz weg.", retry: "Erneut versuchen", hist_none: "Noch kein Verlauf. Sobald sich etwas ändert, siehst du es hier.",
    today: "Heute", over_w: "Über {w} Min.", last_at: "zuletzt {t}", none: "keine", pct_time: "{p} % der Zeit", avg: "Schnitt pro Mal", longest: "Am längsten", now_dur: "jetzt · {dur}",
    b_day: "Jeden Tag", b_tl: "Zeitleiste", b_sum: "Übersicht", tl_future: "noch nicht erreicht", now: "jetzt",
    ed_title: "Was willst du im Blick behalten?", ed_desc_custom: "Wähle die Entitäten und welche Zustände als aktiv gelten.",
    ed_found: "Ich habe automatisch {n} {what} gefunden. Wähle Entitäten nur, wenn du die Liste eingrenzen willst.", ed_none: "Ich finde keine {what}. Wähle sie unten unter „Entitäten“ aus.",
    ed_fixed: { one: "<b>Sie hat eine feste Höhe von {n} Zeile</b>, deshalb scrollt die Liste in der Karte. Damit sie mit dem wächst, was offen ist, öffne den Tab <b>Layout</b> und aktiviere „Empfohlene Größe verwenden“.", other: "<b>Sie hat eine feste Höhe von {n} Zeilen</b>, deshalb scrollt die Liste in der Karte. Damit sie mit dem wächst, was offen ist, öffne den Tab <b>Layout</b> und aktiviere „Empfohlene Größe verwenden“." },
    chips_title: "{k} von {n} im Blick", chips_hint_out: "Tippe auf eine, um sie zurückzuholen oder eine andere zu entfernen.", chips_hint: "Tippe auf eine, um sie zu entfernen.",
    chip_tip_pat: "Ausgeschlossen durch „{p}“", chip_tip_ex: "Ausgeschlossen · tippen, um sie wieder zu beobachten", chip_tip: "{id} · tippen, um sie zu entfernen",
    chip_flash: "„{name}“ wird durch „{p}“ ausgeschlossen. Ändere das unter „Ausschließen, was beginnt mit“.", aria_pick: "Was beobachten", aria_chips: "Beobachtete Entitäten",
    sec_adv: "Erweitert",
    l_name: "Titel", l_entities: "Entitäten (optional)", l_active_states: "Zustände, die als aktiv gelten", l_warn_after: "Warnen, wenn länger offen als", l_max_items: "Sichtbare Zeilen",
    l_undo_seconds: "Rückgängig möglich für", l_exclude: "Diese Entitäten ausschließen", l_exclude_prefix: "Ausschließen, was beginnt mit", l_area: "Nur aus diesem Bereich",
    l_hide_when_empty: "Ausblenden, wenn nichts los ist", l_show_unavailable: "Offline-Sensoren anzeigen", l_invert: "Zustand umkehren", l_tap_action: "Beim Tippen auf eine Zeile",
    l_theme: "Design", l_animations: "Animationen", l_language: "Sprache",
    h_entities: "Leer lassen, dann findet die Karte die Sensoren dieser Art selbst.",
    h_exclude_prefix: "Mit Kommas trennen. Geprüft werden Name und ID, ohne Akzente und Großschreibung: „Spülmaschine, Kühlschrank“ entfernt alle, die so beginnen. Nutze * als Platzhalter: „*garage*“.",
    h_active_states: "Mit Kommas getrennt, zum Beispiel: on, open, home", h_warn_after: "Die Zeile wird rot, wenn sie länger offen bleibt. 0 = keine Warnung.",
    h_undo_seconds: "Nach dem Ausschalten über die Karte bleibt das Licht sichtbar, damit du es wieder einschalten kannst. 0 = nein.", h_max_items: "Der Rest steht hinter „Mehr zeigen“.",
    h_hide_when_empty: "Wenn nichts aktiv ist, verschwindet die Karte aus dem Dashboard.", h_invert: "Für Sensoren, die im Ruhezustand „an“ melden.",
    h_language: "Automatisch: die Sprache deines Home Assistant.",
    o_fs: "WOW-Vollansicht", o_mi: "HA-Details", o_none: "Nichts", o_theme_auto: "Automatisch (wie Home Assistant)", o_light: "Hell", o_dark: "Dunkel", o_lang_auto: "Automatisch (wie Home Assistant)",
  },
  nl: {
    card_desc: "Wat er nu thuis gebeurt: open deuren en ramen, aanwezigheid, lekken of lampen aan, in een live lijst.",
    p_doors: "Deuren", p_windows: "Ramen", p_presence: "Aanwezigheid", p_leaks: "Waterlekken", p_lights: "Lampen", p_custom: "Eigen",
    empty_doors: "Alles dicht", empty_windows: "Alle ramen dicht", empty_presence: "Geen beweging", empty_leaks: "Alles droog", empty_lights: "Alles uit", empty_custom: "Niets actief",
    noun_doors: { one: "deur", other: "deuren" }, noun_windows: { one: "raam", other: "ramen" }, noun_presence: { one: "aanwezigheidssensor", other: "aanwezigheidssensoren" },
    noun_leaks: { one: "watersensor", other: "watersensoren" }, noun_lights: { one: "lamp", other: "lampen" }, noun_custom: { one: "entiteit", other: "entiteiten" },
    adj_doors: "open", adj_windows: "open", adj_presence: "gedetecteerd", adj_leaks: "nat", adj_lights: "aan", adj_custom: "actief",
    cnt_doors: { one: "{n} open", other: "{n} open" }, cnt_windows: { one: "{n} open", other: "{n} open" }, cnt_lights: { one: "{n} aan", other: "{n} aan" }, cnt_custom: { one: "{n} actief", other: "{n} actief" },
    rsub_doors: "open {since}", rsub_windows: "open {since}", rsub_presence: "gedetecteerd {since}", rsub_leaks: "nat {since}", rsub_lights: "aan, {ago}", rsub_custom: "{ago}",
    dur_now: "nu", dur_lt1: "minder dan 1 min", dur_m: "{m} min", dur_h: "{h} u", dur_hm: "{h} u {m}", dur_d: { one: "{n} dag", other: "{n} dagen" },
    ago_now: "zojuist", ago_m: "{m} min geleden", ago_h: "{h} u geleden", ago_yday: "sinds gisteren", ago_d: { one: "{n} dag geleden", other: "{n} dagen geleden" },
    since_t: "sinds {t}", since_yday: "sinds gisteren {t}", since_wd: "sinds {d}", since_date: "sinds {d}",
    list_sep: ", ", list_and: " en ",
    miss: "Ik vind geen {what}. Kies ze in de kaarteditor.",
    ghost_one: "Uit · je kunt hem nog een paar seconden weer aanzetten", ghost_many: "Alles uit · je kunt het nog een paar seconden ongedaan maken",
    unav_only: { one: "Eén sensor reageert niet; de rest is in orde", other: "{n} sensoren reageren niet; de rest is in orde" },
    pres_last: "{empty} · laatst in {where}, {ago}", leaks_watch: { one: "{empty} · {n} sensor let op", other: "{empty} · {n} sensoren letten op" }, calm_since: "{empty} {since}",
    pres_in: "Beweging in {where}", where_more: { one: "{a} en nog {n} plek", other: "{a} en nog {n} plekken" },
    leak_alert: "Water gedetecteerd! Controleer {names}", cnt_names: "{cnt} · {names}",
    al_single: "Al {dur} open, langer dan normaal", al_count: { one: "Eén staat al meer dan {w} min open", other: "{n} staan al meer dan {w} min open" },
    sum_one: "{name} · {adj}, {ago}", sum_many: "{cnt} · eerste {since}", tail_unav: "{n} offline",
    p_care: "Onderhoud", empty_care: "Alles in orde",
    care_watch: { one: "{empty} · {n} batterij bewaakt, op {p} %", other: "{empty} · {n} batterijen bewaakt, de laagste op {p} %" }, care_bat: { one: "{n} batterij bijna leeg", other: "{n} batterijen bijna leeg" },
    care_off: { one: "{n} apparaat offline", other: "{n} apparaten offline" }, care_upd: { one: "{n} update", other: "{n} updates" }, care_prob: { one: "{n} probleem", other: "{n} problemen" },
    care_quiet: { one: "{n} batterij meldt niets", other: "{n} batterijen melden niets" }, care_none: "Geen waarde", care_days: { one: "leeg over ~{n} dag", other: "leeg over ~{n} dagen" }, care_low: "Laag", care_problem: "Probleem", care_upd_sub: "{a} → {b}", care_new: "Nieuw",
    btn_install: "Installeren", aria_install: "Update voor {name} installeren", care_installing: "Bezig met installeren…", err_install: "Installeren is mislukt. Probeer het opnieuw.", l_battery_low: "Waarschuwen als een batterij onder",
    p_safety: "Veiligheid", empty_safety: "Alles veilig", noun_safety: { one: "melder", other: "melders" }, adj_safety: "meldt", rsub_safety: "{since}", cnt_safety: { one: "{n} melding", other: "{n} meldingen" },
    on_safety: "Alarm!", off_safety: "Rustig", count_safety: "Meldingen", total_safety: "Meldend", ev_safety: "Recente meldingen", ins_safety: "In {range} heeft hij <b>{times}</b> gemeld, in totaal <b>{dur}</b>.", ins_none_safety: "In {range} geen melding. Alles veilig.", ins_now_safety: "Meldt al {dur}.",
    k_smoke: "Rook", k_carbon_monoxide: "CO", k_gas: "Gas", k_heat: "Hitte", k_safety: "Onveilig", k_tamper: "Gemanipuleerd", k_glass_break: "Glasbreuk", safe_alert: "{k}! {where}", safe_watch: { one: "{empty} · {n} melder actief", other: "{empty} · {n} melders actief" },
    offline: "Offline", aria_offline: "{name}: offline",
    g_off: "Uit", g_restoring: "Gaat aan…", g_sub: "Per ongeluk? Zet hem hier weer aan", g_sub_restoring: "Terug naar hoe het was", g_aria: "{name}: uit. Gebruik de knop om hem weer aan te zetten",
    undo: "Ongedaan maken", aria_undo_all: { one: "Zet de lamp weer aan", other: "Zet de {n} lampen weer aan" },
    off_two: "Beide uit", off_all: "Alles uit", aria_off_all: "Zet de {n} lampen die aan zijn uit", turning_off: "Gaat uit…",
    more_n: "Nog {n} tonen", less: "Minder tonen",
    btn_off: "Uitzetten", btn_again: "Weer aanzetten", aria_off: "{name} uitzetten", aria_again: "{name} weer aanzetten", aria_on: "{name} aanzetten",
    err_off: "Het uitzetten is niet gelukt. Probeer het opnieuw.", err_on: "Het aanzetten is niet gelukt. Probeer het opnieuw.", err_toggle: "Het wisselen is niet gelukt. Probeer het opnieuw.",
    err_empty: "Lege configuratie", err_power: "Verbruik heeft nu een eigen kaart: gebruik type: custom:consumption-wow-card",
    err_mode: "Onbekende modus: {p}. Gebruik doors, windows, presence, leaks, lights of custom", err_custom: "De eigen modus heeft een lijst ‘entities’ nodig",
    not_found: "Niet gevonden", light_pct: "{on} · {pct} %",
    on_doors: "Open", off_doors: "Dicht", on_windows: "Open", off_windows: "Dicht", on_presence: "Beweging", off_presence: "Geen beweging",
    on_leaks: "Water!", off_leaks: "Droog", on_lights: "Aan", off_lights: "Uit", on_custom: "Actief", off_custom: "Inactief",
    count_doors: "Keer open", count_windows: "Keer open", count_presence: "Detecties", count_leaks: "Meldingen", count_lights: "Keer aan", count_custom: "Activaties",
    total_doors: "Tijd open", total_windows: "Tijd open", total_presence: "Met beweging", total_leaks: "Nat", total_lights: "Tijd aan", total_custom: "Tijd actief",
    ev_doors: "Laatst geopend", ev_windows: "Laatst geopend", ev_presence: "Recente detecties", ev_leaks: "Recente meldingen", ev_lights: "Laatst aan", ev_custom: "Recente activaties",
    close: "Sluiten", more_info: "Meer info van HA", r_24h: "24 uur", r_7d: "7 dagen", range_24h: "de afgelopen 24 uur", range_7d: "de afgelopen 7 dagen",
    times: { one: "{n} keer", other: "{n} keer" },
    ins_doors: "In {range} ging hij <b>{times}</b> open en stond hij in totaal <b>{dur}</b> open.", ins_windows: "In {range} ging het <b>{times}</b> open en stond het in totaal <b>{dur}</b> open.",
    ins_presence: "In {range} werd <b>{times}</b> beweging gedetecteerd, in totaal <b>{dur}</b>.", ins_leaks: "In {range} werd <b>{times}</b> water gedetecteerd, in totaal <b>{dur}</b>.",
    ins_lights: "In {range} ging hij <b>{times}</b> aan en was hij in totaal <b>{dur}</b> aan.", ins_custom: "In {range} was het <b>{times}</b> actief, in totaal <b>{dur}</b>.",
    ins_none_doors: "In {range} is hij geen enkele keer opengegaan.", ins_none_windows: "In {range} is het geen enkele keer opengegaan.", ins_none_presence: "In {range} is geen beweging gedetecteerd.",
    ins_none_leaks: "In {range} is geen water gedetecteerd. Alles in orde.", ins_none_lights: "In {range} is hij niet aangezet.", ins_none_custom: "In {range} was het niet actief.",
    ins_now_doors: "Hij staat nu al {dur} open.", ins_now_windows: "Het staat nu al {dur} open.", ins_now_presence: "Er is nu al {dur} beweging.", ins_now_leaks: "Het is nu al {dur} nat.",
    ins_now_lights: "Hij is nu al {dur} aan.", ins_now_custom: "Het is nu al {dur} actief.",
    ins_longest: "De langste keer was {when} en duurde {dur}.", ins_late: { one: "Eén keer bleef het meer dan {w} min open.", other: "{n} keer bleef het meer dan {w} min open." }, ins_off: "Het was {dur} offline.",
    w_at: "om {t}", w_wd_at: "op {d} om {t}",
    hs_missing: "Ik vind {id} niet", hs_nodata: "Geen gegevens {since}", hs_on: "{since} · {dur}", hs_over: "meer dan {w} min", last_change: "Laatste wijziging {t}", act_off: "Uitzetten", act_on: "Aanzetten",
    hist_err: "Ik kon de geschiedenis niet laden. Misschien was de verbinding met Home Assistant even weg.", retry: "Opnieuw proberen", hist_none: "Nog geen geschiedenis. Zodra er iets verandert, zie je het hier.",
    today: "Vandaag", over_w: "Meer dan {w} min", last_at: "laatste {t}", none: "geen", pct_time: "{p} % van de tijd", avg: "Gemiddeld per keer", longest: "Langste", now_dur: "nu · {dur}",
    b_day: "Per dag", b_tl: "Tijdlijn", b_sum: "Overzicht", tl_future: "nog niet zover", now: "nu",
    ed_title: "Wat wil je in de gaten houden?", ed_desc_custom: "Kies de entiteiten en welke statussen als actief tellen.",
    ed_found: "Ik heb automatisch {n} {what} gevonden. Kies alleen entiteiten als je de lijst wilt beperken.", ed_none: "Ik vind geen {what}. Kies ze hieronder bij ‘Entiteiten’.",
    ed_fixed: { one: "<b>Hij heeft een vaste hoogte van {n} rij</b>, dus de lijst scrolt binnen de kaart. Wil je dat hij meegroeit met wat open is, ga dan naar het tabblad <b>Indeling</b> en zet ‘Aanbevolen grootte gebruiken’ aan.", other: "<b>Hij heeft een vaste hoogte van {n} rijen</b>, dus de lijst scrolt binnen de kaart. Wil je dat hij meegroeit met wat open is, ga dan naar het tabblad <b>Indeling</b> en zet ‘Aanbevolen grootte gebruiken’ aan." },
    chips_title: "{k} van {n} in de gaten", chips_hint_out: "Tik op een om hem terug te zetten of een andere weg te halen.", chips_hint: "Tik op een om hem weg te halen.",
    chip_tip_pat: "Uitgesloten door ‘{p}’", chip_tip_ex: "Uitgesloten · tik om weer te volgen", chip_tip: "{id} · tik om weg te halen",
    chip_flash: "‘{name}’ wordt uitgesloten door ‘{p}’. Pas dat aan bij ‘Uitsluiten wat begint met’.", aria_pick: "Wat volgen", aria_chips: "Gevolgde entiteiten",
    sec_adv: "Geavanceerd",
    l_name: "Titel", l_entities: "Entiteiten (optioneel)", l_active_states: "Statussen die als actief tellen", l_warn_after: "Waarschuwen als langer open dan", l_max_items: "Zichtbare rijen",
    l_undo_seconds: "Ongedaan maken mogelijk gedurende", l_exclude: "Deze entiteiten uitsluiten", l_exclude_prefix: "Uitsluiten wat begint met", l_area: "Alleen uit deze ruimte",
    l_hide_when_empty: "Verbergen als er niets is", l_show_unavailable: "Offline sensoren tonen", l_invert: "Status omkeren", l_tap_action: "Bij tikken op een rij",
    l_theme: "Thema", l_animations: "Animaties", l_language: "Taal",
    h_entities: "Laat leeg en de kaart vindt de sensoren van dit type zelf.",
    h_exclude_prefix: "Scheid met komma’s. Hij kijkt naar de naam en de id, zonder accenten of hoofdletters: ‘vaatwasser, koelkast’ haalt alle weg die zo beginnen. Gebruik * als jokerteken: ‘*garage*’.",
    h_active_states: "Gescheiden door komma’s, bijvoorbeeld: on, open, home", h_warn_after: "De rij wordt rood als hij langer open blijft. 0 = niet waarschuwen.",
    h_undo_seconds: "Na het uitzetten via de kaart blijft de lamp zichtbaar, zodat je hem weer aan kunt zetten. 0 = nee.", h_max_items: "De rest staat achter ‘Meer tonen’.",
    h_hide_when_empty: "Als er niets actief is, verdwijnt de kaart van het dashboard.", h_invert: "Voor sensoren die in rust ‘aan’ melden.",
    h_language: "Automatisch: de taal van je Home Assistant.",
    o_fs: "WOW volledige weergave", o_mi: "Meer info van HA", o_none: "Niets", o_theme_auto: "Automatisch (zoals Home Assistant)", o_light: "Licht", o_dark: "Donker", o_lang_auto: "Automatisch (die van Home Assistant)",
  },
  "zh-Hans": {
    card_desc: "家里此刻的动态：打开的门窗、有人活动、漏水或亮着的灯，一目了然的实时列表。",
    p_doors: "门", p_windows: "窗户", p_presence: "人体感应", p_leaks: "漏水", p_lights: "灯光", p_custom: "自定义",
    empty_doors: "全部关闭", empty_windows: "窗户全关", empty_presence: "无人活动", empty_leaks: "一切干燥", empty_lights: "全部关闭", empty_custom: "没有活动",
    noun_doors: { other: "门" }, noun_windows: { other: "窗户" }, noun_presence: { other: "人体传感器" },
    noun_leaks: { other: "水浸传感器" }, noun_lights: { other: "灯" }, noun_custom: { other: "实体" },
    adj_doors: "打开", adj_windows: "打开", adj_presence: "检测到", adj_leaks: "有水", adj_lights: "开启", adj_custom: "活动",
    cnt_doors: { other: "{n} 扇打开" }, cnt_windows: { other: "{n} 扇打开" }, cnt_lights: { other: "{n} 盏开启" }, cnt_custom: { other: "{n} 个活动" },
    rsub_doors: "{since}打开", rsub_windows: "{since}打开", rsub_presence: "{since}检测到", rsub_leaks: "{since}有水", rsub_lights: "{ago}开启", rsub_custom: "{ago}",
    dur_now: "现在", dur_lt1: "不到 1 分钟", dur_m: "{m} 分钟", dur_h: "{h} 小时", dur_hm: "{h} 小时 {m} 分", dur_d: { other: "{n} 天" },
    ago_now: "刚刚", ago_m: "{m} 分钟前", ago_h: "{h} 小时前", ago_yday: "昨天起", ago_d: { other: "{n} 天前" },
    since_t: "{t} 起", since_yday: "昨天 {t} 起", since_wd: "{d}起", since_date: "{d}起",
    list_sep: "、", list_and: "和",
    miss: "找不到{what}。请在卡片编辑器中选择。",
    ghost_one: "已关闭 · 几秒内可以重新打开", ghost_many: "全部关闭 · 几秒内可以撤销",
    unav_only: { other: "{n} 个传感器没有响应，其余正常" },
    pres_last: "{empty} · 最后在{where}，{ago}", leaks_watch: { other: "{empty} · {n} 个传感器在守护" }, calm_since: "{empty} · {since}",
    pres_in: "{where}有人活动", where_more: { other: "{a}等 {n} 处" },
    leak_alert: "检测到漏水！请检查{names}", cnt_names: "{cnt} · {names}",
    al_single: "已打开 {dur}，比平时久", al_count: { other: "{n} 扇已打开超过 {w} 分钟" },
    sum_one: "{name} · {ago}{adj}", sum_many: "{cnt} · 最早{since}", tail_unav: "{n} 个离线",
    p_care: "维护", empty_care: "一切正常",
    care_watch: { one: "{empty} · 监控 {n} 块电池，电量 {p}%", other: "{empty} · 监控 {n} 块电池，最低 {p}%" }, care_bat: { one: "{n} 块电池电量低", other: "{n} 块电池电量低" },
    care_off: { one: "{n} 台设备离线", other: "{n} 台设备离线" }, care_upd: { one: "{n} 个更新", other: "{n} 个更新" }, care_prob: { one: "{n} 个问题", other: "{n} 个问题" },
    care_quiet: { one: "{n} 块电池没有上报", other: "{n} 块电池没有上报" }, care_none: "无数据", care_days: { one: "约 {n} 天后耗尽", other: "约 {n} 天后耗尽" }, care_low: "电量低", care_problem: "问题", care_upd_sub: "{a} → {b}", care_new: "新版本",
    btn_install: "安装", aria_install: "安装 {name} 的更新", care_installing: "正在安装…", err_install: "安装失败，请重试。", l_battery_low: "电池低于此值时提醒",
    p_safety: "安全", empty_safety: "一切安全", noun_safety: { one: "探测器", other: "探测器" }, adj_safety: "报警中", rsub_safety: "{since}", cnt_safety: { one: "{n} 条警报", other: "{n} 条警报" },
    on_safety: "报警！", off_safety: "正常", count_safety: "警报", total_safety: "报警时长", ev_safety: "最近警报", ins_safety: "{range}内报警 <b>{times}</b>，共 <b>{dur}</b>。", ins_none_safety: "{range}内没有报警。一切安全。", ins_now_safety: "已报警 {dur}。",
    k_smoke: "烟雾", k_carbon_monoxide: "一氧化碳", k_gas: "燃气", k_heat: "高温", k_safety: "危险", k_tamper: "被拆动", k_glass_break: "玻璃破碎", safe_alert: "{k}！{where}", safe_watch: { one: "{empty} · {n} 个探测器监控中", other: "{empty} · {n} 个探测器监控中" },
    offline: "离线", aria_offline: "{name}：离线",
    g_off: "已关闭", g_restoring: "正在打开…", g_sub: "误关了？在这里重新打开", g_sub_restoring: "正在恢复原样", g_aria: "{name}：已关闭。用按钮可以重新打开",
    undo: "撤销", aria_undo_all: { other: "重新打开这 {n} 盏灯" },
    off_two: "两盏都关", off_all: "全部关闭", aria_off_all: "关闭开着的 {n} 盏灯", turning_off: "正在关闭…",
    more_n: "显示另外 {n} 项", less: "收起",
    btn_off: "关闭", btn_again: "重新打开", aria_off: "关闭{name}", aria_again: "重新打开{name}", aria_on: "打开{name}",
    err_off: "没能关闭，请再试一次。", err_on: "没能打开，请再试一次。", err_toggle: "没能切换，请再试一次。",
    err_empty: "配置为空", err_power: "用电现在有专门的卡片：请使用 type: custom:consumption-wow-card",
    err_mode: "未知模式：{p}。请使用 doors、windows、presence、leaks、lights 或 custom", err_custom: "自定义模式需要一个“entities”列表",
    not_found: "未找到", light_pct: "{on} · {pct}%",
    on_doors: "打开", off_doors: "关闭", on_windows: "打开", off_windows: "关闭", on_presence: "有人活动", off_presence: "无人活动",
    on_leaks: "有水！", off_leaks: "干燥", on_lights: "开启", off_lights: "关闭", on_custom: "活动", off_custom: "不活动",
    count_doors: "打开次数", count_windows: "打开次数", count_presence: "检测次数", count_leaks: "报警次数", count_lights: "开灯次数", count_custom: "活动次数",
    total_doors: "打开时长", total_windows: "打开时长", total_presence: "活动时长", total_leaks: "有水时长", total_lights: "开灯时长", total_custom: "活动时长",
    ev_doors: "最近打开", ev_windows: "最近打开", ev_presence: "最近检测", ev_leaks: "最近报警", ev_lights: "最近开灯", ev_custom: "最近活动",
    close: "关闭", more_info: "HA 详细信息", r_24h: "24 小时", r_7d: "7 天", range_24h: "过去 24 小时", range_7d: "过去 7 天",
    times: { other: "{n} 次" },
    ins_doors: "{range}内打开了 <b>{times}</b>，共打开 <b>{dur}</b>。", ins_windows: "{range}内打开了 <b>{times}</b>，共打开 <b>{dur}</b>。",
    ins_presence: "{range}内检测到活动 <b>{times}</b>，共 <b>{dur}</b>。", ins_leaks: "{range}内检测到漏水 <b>{times}</b>，共 <b>{dur}</b>。",
    ins_lights: "{range}内打开了 <b>{times}</b>，共亮了 <b>{dur}</b>。", ins_custom: "{range}内活动了 <b>{times}</b>，共 <b>{dur}</b>。",
    ins_none_doors: "{range}内一次也没有打开。", ins_none_windows: "{range}内一次也没有打开。", ins_none_presence: "{range}内没有检测到活动。",
    ins_none_leaks: "{range}内没有检测到漏水，一切正常。", ins_none_lights: "{range}内没有开过。", ins_none_custom: "{range}内没有活动。",
    ins_now_doors: "现在已打开 {dur}。", ins_now_windows: "现在已打开 {dur}。", ins_now_presence: "现在已持续活动 {dur}。", ins_now_leaks: "现在已有水 {dur}。",
    ins_now_lights: "现在已亮了 {dur}。", ins_now_custom: "现在已活动 {dur}。",
    ins_longest: "最长一次在 {when}，持续 {dur}。", ins_late: { other: "有 {n} 次打开超过 {w} 分钟。" }, ins_off: "离线了 {dur}。",
    w_at: "{t}", w_wd_at: "{d} {t}",
    hs_missing: "找不到 {id}", hs_nodata: "{since}没有数据", hs_on: "{since} · {dur}", hs_over: "超过 {w} 分钟", last_change: "最后变化 {t}", act_off: "关闭", act_on: "打开",
    hist_err: "没能加载历史记录，可能是与 Home Assistant 的连接短暂中断了。", retry: "重试", hist_none: "还没有历史记录，一有变化就会显示在这里。",
    today: "今天", over_w: "超过 {w} 分钟", last_at: "最近一次 {t}", none: "无", pct_time: "占 {p}% 的时间", avg: "平均每次", longest: "最长一次", now_dur: "现在 · {dur}",
    b_day: "每天", b_tl: "时间线", b_sum: "概览", tl_future: "还没到", now: "现在",
    ed_title: "想关注什么？", ed_desc_custom: "选择实体，以及哪些状态算作活动。",
    ed_found: "自动找到 {n} 个{what}。只有想缩小范围时才需要选择实体。", ed_none: "找不到{what}。请在下方“实体”中选择。",
    ed_fixed: { other: "<b>卡片高度固定为 {n} 行</b>，所以列表会在卡片内滚动。想让它随打开的项目自动变高，请到<b>布局</b>选项卡，开启“使用推荐尺寸”。" },
    chips_title: "正在关注 {k}/{n}", chips_hint_out: "点一下可以加回来，或移除另一个。", chips_hint: "点一下即可移除。",
    chip_tip_pat: "被“{p}”排除", chip_tip_ex: "已排除 · 点一下重新关注", chip_tip: "{id} · 点一下移除",
    chip_flash: "“{name}”被“{p}”排除。请在“排除以此开头的”中修改。", aria_pick: "关注什么", aria_chips: "关注的实体",
    sec_adv: "高级",
    l_name: "标题", l_entities: "实体（可选）", l_active_states: "算作活动的状态", l_warn_after: "打开超过多久提醒", l_max_items: "显示行数",
    l_undo_seconds: "可撤销时间", l_exclude: "排除这些实体", l_exclude_prefix: "排除以此开头的", l_area: "仅限此区域",
    l_hide_when_empty: "没有内容时隐藏", l_show_unavailable: "显示离线传感器", l_invert: "反转状态", l_tap_action: "点按某一行时",
    l_theme: "主题", l_animations: "动画", l_language: "语言",
    h_entities: "留空的话，卡片会自动找到这类传感器。",
    h_exclude_prefix: "用逗号分隔。会比对名称和 ID，不区分大小写和重音：“洗碗机, 冰箱”会移除所有以此开头的。用 * 作通配符：“*车库*”。",
    h_active_states: "用逗号分隔，例如：on, open, home", h_warn_after: "打开超过这个时间，该行会变红。0 = 不提醒。",
    h_undo_seconds: "在卡片上关灯后，它会保留一会儿，方便重新打开。0 = 不保留。", h_max_items: "其余的放在“显示更多”里。",
    h_hide_when_empty: "没有任何活动时，卡片会从仪表板上消失。", h_invert: "适用于空闲时显示“开启”的传感器。",
    h_language: "自动：使用 Home Assistant 的语言。",
    o_fs: "WOW 详情页", o_mi: "HA 详细信息", o_none: "无", o_theme_auto: "自动（跟随 Home Assistant）", o_light: "浅色", o_dark: "深色", o_lang_auto: "自动（跟随 Home Assistant）",
  },
};
/* Chinese: insert a space between CJK characters and Latin letters or digits (HA names, times) */
const zhSpace = (s) => String(s).replace(/([\u4e00-\u9fff])([A-Za-z0-9\u00c0-\u024f])/g, "$1 $2").replace(/([A-Za-z0-9\u00c0-\u024f%])([\u4e00-\u9fff])/g, "$1 $2");
const rwT = (lg, k, v) => { const s = RW_WI.t(RW_I18N, lg, k, v); return lg === "zh-Hans" && typeof s === "string" ? zhSpace(s) : s; };

/* ---------- colors ---------- */
const GREEN = "52,211,153", SLATE = "148,163,184", RED = "239,68,68";
const BAD = ["unavailable", "unknown"];

/* ---------- icons (viewBox 24) ---------- */
const IC = {
  door: '<path d="M6 21V4.6A1.6 1.6 0 0 1 7.6 3h8.8A1.6 1.6 0 0 1 18 4.6V21"/><path d="M3.5 21h17"/><circle class="f" cx="14.6" cy="12.4" r="1.1"/>',
  door_open: '<path d="M3.5 21h17"/><path d="M6 21V4h8.5"/><path d="M14.5 3 19 4.8v14.6L14.5 21z"/><circle class="f" cx="16.1" cy="12.3" r="1"/>',
  window: '<rect x="4.5" y="3.5" width="15" height="17" rx="1.6"/><path d="M12 3.5v17M4.5 12h15"/>',
  window_open: '<path d="M4.5 3.5h15v17h-15z" opacity=".35"/><path d="M4.5 3.5 11 6v16l-6.5-1.5z"/><path d="M19.5 3.5 13 6v16l6.5-1.5z"/>',
  person: '<circle cx="12" cy="7.4" r="3.6"/><path d="M5 20.6a7 7 0 0 1 14 0"/>',
  motion: '<circle cx="10" cy="7.4" r="3.2"/><path d="M3.8 20.4a6.2 6.2 0 0 1 12.4 0"/><path class="w1" d="M17.6 6.3a5 5 0 0 1 0 7.4"/><path class="w2" d="M20.2 3.8a8.6 8.6 0 0 1 0 12.4"/>',
  drop: '<path d="M12 3.4s6.2 6.5 6.2 10.9a6.2 6.2 0 0 1-12.4 0C5.8 9.9 12 3.4 12 3.4z"/>',
  drop_alert: '<path d="M12 3.4s6.2 6.5 6.2 10.9a6.2 6.2 0 0 1-12.4 0C5.8 9.9 12 3.4 12 3.4z"/><path d="M12 10v3.6"/><circle class="f" cx="12" cy="16.6" r="1"/>',
  bulb: '<path d="M9.3 18h5.4M10.3 21h3.4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.4 1.1 2.2h5c0-.8.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>',
  ceiling: '<path d="M12 2.5v4.2"/><path d="M4.8 13.4a7.2 7.2 0 0 1 14.4 0z"/><path d="M9.6 16.6a2.4 2.4 0 0 0 4.8 0"/>',
  floor: '<path d="M8.6 2.8h6.8l2.6 7.2H6z"/><path d="M12 10v10.6M8.4 20.6h7.2"/>',
  table: '<path d="M8 3.5h8l2.2 7H5.8z"/><path d="M12 10.5V17"/><path d="M8.2 20.6h7.6L14.2 17H9.8z"/>',
  desk: '<path d="M4.5 20.6h9"/><path d="M8 20.6 6.4 13.4l5.4-4.6"/><path d="m11.2 6.4 5-2.2 2.6 5.4-4.8 2.4z"/><path d="M16.4 13.4l1.4 2M19.6 11.6l2 .8"/><circle class="f" cx="6.4" cy="13.4" r="1.2"/>',
  spot: '<path d="M7.2 3.5h9.6L15.2 9H8.8z"/><path d="M9.2 12.6 7.6 18.6M12 13v6.6M14.8 12.6l1.6 6"/>',
  strip: '<path d="M2.8 13.5c2.3 0 2.3-4 4.6-4s2.3 4 4.6 4 2.3-4 4.6-4 2.3 4 4.6 4"/><circle class="f" cx="5.1" cy="10.6" r="1"/><circle class="f" cx="12" cy="13.4" r="1"/><circle class="f" cx="18.9" cy="10.6" r="1"/>',
  outdoor: '<path d="M12 2.5v2"/><path d="M7.6 7.2h8.8L15.2 4.5H8.8z"/><rect x="8.4" y="7.2" width="7.2" height="7.8" rx="1"/><path d="M12 9.6v2.8"/><path d="M12 15v6.5M8.8 21.5h6.4"/>',
  bolt: '<path d="M13 2.8 5.5 13.2H12l-1 8 7.5-10.4H12z"/>',
  plug: '<path d="M9 3v4.5M15 3v4.5"/><path d="M6.5 7.5h11v3.2a5.5 5.5 0 0 1-11 0z"/><path d="M12 16.2V21"/>',
  dot: '<circle cx="12" cy="12" r="7.5"/><circle class="f" cx="12" cy="12" r="3"/>',
  check: '<path d="M12 3.2 5 6v5.2c0 4.4 3 8.1 7 9.6 4-1.5 7-5.2 7-9.6V6z"/><path d="m9 12 2.1 2.1 4.1-4.2"/>',
  moon: '<path d="M19.6 14.6A7.6 7.6 0 1 1 9.4 4.4a6.1 6.1 0 0 0 10.2 10.2z"/>',
  off: '<path d="M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 5.2-2.7M19 12.9a10 10 0 0 0-2-1.5M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8a15 15 0 0 0-11.3-3.8M2 2l20 20"/><circle class="f" cx="12" cy="20" r="1.3"/>',
  undo: '<path d="M8.6 13.8 4.4 9.6l4.2-4.2"/><path d="M4.4 9.6h9.4a5.4 5.4 0 0 1 0 10.8H10"/>',
  power: '<path d="M12 3.5v7.5"/><path d="M6.6 7a7.5 7.5 0 1 0 10.8 0"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  wrench: '<path d="M15.5 3.8a4.6 4.6 0 0 0-4.9 6.1l-6.4 6.4a2 2 0 0 0 2.8 2.8l6.4-6.4a4.6 4.6 0 0 0 6.1-4.9l-2.9 2.9-2.4-.6-.6-2.4z"/>',
  battery: '<rect x="3" y="7" width="16" height="10" rx="2.2"/><path d="M21.2 10.5v3"/><rect class="f" x="5.2" y="9.2" width="4.2" height="5.6" rx=".9"/>',
  update: '<path d="M12 3.8v11"/><path d="m7.6 10.4 4.4 4.4 4.4-4.4"/><path d="M5 19.6h14"/>',
  smoke: '<path d="M7 17.5h9.6a3.6 3.6 0 0 0 .4-7.2 5 5 0 0 0-9.6-1A4.1 4.1 0 0 0 7 17.5z"/><path d="M8.5 20.6h7"/>',
  flame: '<path d="M12 21a6.2 6.2 0 0 0 6.2-6.2c0-3.6-2.6-5.6-3.6-8.8-1.9 1.4-2.9 3.4-2.8 5.6-1-.5-1.8-1.6-2-3C7.4 10 5.8 12.2 5.8 14.8A6.2 6.2 0 0 0 12 21z"/>',
  warn: '<path d="M12 4 2.8 19.6h18.4z"/><path d="M12 10v4.4"/><circle class="f" cx="12" cy="17.2" r="1"/>',
};
const ico = (k, cls = "ico") => (String(k).startsWith("mdi:") || String(k).includes(":") && !IC[k]
  ? `<ha-icon class="${cls} hai" icon="${String(k).replace(/"/g, "")}"></ha-icon>` // icon configured in Home Assistant
  : `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[k] || ""}</svg>`);

/* ---------- presets ---------- */
const dcOf = (st) => st?.attributes?.device_class || "";
const isBin = (id) => id.startsWith("binary_sensor.");
// the order is the severity: the first ones are alarms, tamper is a warning
const SAFE_DC = ["smoke", "carbon_monoxide", "gas", "heat", "safety", "glass_break", "tamper"];
const SAFE_IC = { smoke: "smoke", carbon_monoxide: "smoke", gas: "smoke", heat: "flame", safety: "warn", glass_break: "window_open", tamper: "warn" };
const isBatPct = (id, st) => id.startsWith("sensor.") && dcOf(st) === "battery" && st?.attributes?.unit_of_measurement === "%";
const PRESETS = {
  doors: {
    icon: "door", onIcon: "door_open", rgb: "251,146,60", emptyIcon: "check", emptyRgb: GREEN,
    warn: 10, unav: true, sort: "oldest", bin: true,
    filter: [{ domain: "binary_sensor", device_class: ["door", "garage_door", "opening"] }],
    match: (id, st) => isBin(id) && ["door", "garage_door", "opening"].includes(dcOf(st)),
  },
  windows: {
    icon: "window", onIcon: "window_open", rgb: "56,189,248", emptyIcon: "check", emptyRgb: GREEN,
    warn: 30, unav: true, sort: "oldest", bin: true,
    filter: [{ domain: "binary_sensor", device_class: "window" }],
    match: (id, st) => isBin(id) && dcOf(st) === "window",
  },
  presence: {
    icon: "person", onIcon: "motion", rgb: "45,212,191", emptyIcon: "moon", emptyRgb: SLATE,
    warn: 0, unav: false, sort: "recent", bin: true,
    filter: [{ domain: "binary_sensor", device_class: ["occupancy", "presence", "motion"] }],
    match: (id, st) => isBin(id) && ["occupancy", "presence", "motion"].includes(dcOf(st)),
  },
  leaks: {
    icon: "drop", onIcon: "drop_alert", rgb: RED, emptyIcon: "check", emptyRgb: GREEN,
    warn: 0, unav: true, sort: "oldest", bin: true, alarm: true,
    filter: [{ domain: "binary_sensor", device_class: "moisture" }],
    match: (id, st) => isBin(id) && dcOf(st) === "moisture",
  },
  // smoke, CO, gas and heat first, as alarms; tampering after, as a warning
  safety: {
    icon: "check", onIcon: "smoke", rgb: RED, emptyIcon: "check", emptyRgb: GREEN,
    warn: 0, unav: true, sort: "oldest", bin: true, safe: true,
    filter: [{ domain: "binary_sensor", device_class: SAFE_DC }],
    match: (id, st) => isBin(id) && SAFE_DC.includes(dcOf(st)),
  },
  lights: {
    icon: "bulb", onIcon: "bulb", rgb: "250,204,21", emptyIcon: "moon", emptyRgb: SLATE,
    warn: 0, unav: false, sort: "recent",
    filter: [{ domain: "light" }],
    match: (id, st) => id.startsWith("light.") && !Array.isArray(st?.attributes?.entity_id), // skip light groups to avoid double counting
  },
  // what needs attention: low batteries, devices offline, updates and problems. Finds everything by itself.
  care: {
    icon: "wrench", onIcon: "wrench", rgb: "251,191,36", emptyIcon: "check", emptyRgb: GREEN,
    warn: 0, unav: true, sort: "oldest", care: true,
    filter: null, match: (id, st) => isBatPct(id, st) || (isBin(id) && ["battery", "problem"].includes(dcOf(st))) || id.startsWith("update."),
  },
  custom: {
    icon: "dot", onIcon: "dot", rgb: "251,146,60", emptyIcon: "check", emptyRgb: GREEN,
    warn: 0, unav: true, sort: "oldest",
    filter: null, match: () => false,
  },
};
const DEF_ACTIVE = ["on", "open", "opening", "detected", "home", "playing", "unlocked", "wet", "problem"];

/* ---------- lights: type from the name, and actual color ---------- */
const LIGHT_RULES = [ // es · en · ca · de · nl · zh (input is lowercased and accent-stripped)
  [/\btira|strip|\bled\b|ambilight|retroilumin|zocalo|neon|leiste|lichtband|streifen|ledstrip|灯带|灯条/, "strip"],
  [/\bfoco|spot|downlight|ojo de buey|empotrad|halogen|carril|\bfocus|encastat|einbau|strahler|inbouw|射灯|筒灯/, "spot"],
  [/de pie|\bpie\b|floor|lampadario|pedestal|de peu|stehlampe|stehleuchte|staande|vloerlamp|落地灯/, "floor"],
  [/flexo|escritorio|\bdesk|estudio|escriptori|schreibtisch|bureaulamp|\bbureau|台灯/, "desk"],
  [/mesita|\bmesa\b|de noche|bedside|table|sobremesa|tauleta|de nit|nachttisch|tischlampe|nachtkast|tafellamp|床头/, "table"],
  [/techo|plafon|ceiling|colgante|pendant|arana|lampara principal|sostre|penjant|decke|hangelampe|hanglamp|吸顶|吊灯/, "ceiling"],
  [/jardin|exterior|terraza|porche|fachada|farol|garden|outdoor|patio|piscina|balcon|barbacoa|terrassa|garten|aussen|terrasse|balkon|tuin|buiten|veranda|花园|户外|阳台|庭院/, "outdoor"],
];
const lightType = (txt) => (LIGHT_RULES.find(([re]) => re.test(txt)) || [0, "bulb"])[1];
function k2rgb(k) { // color temperature (K) to approximate RGB
  const t = clamp(k, 1000, 12000) / 100;
  const r = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -0.1332);
  const g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -0.0755);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
  return [r, g, b].map((v) => Math.round(clamp(v, 0, 255)));
}
function hs2rgb(h, s) {
  const f = (n) => { const k = (n + h / 60) % 6; return 1 - (s / 100) * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [f(5), f(3), f(1)].map((v) => Math.round(v * 255));
}
/* Current light color. Very pale whites get a slight tint so warm and cool white are distinguishable */
function lightRgb(a) {
  let c = Array.isArray(a?.rgb_color) ? a.rgb_color : null;
  if (!c && Array.isArray(a?.hs_color)) c = hs2rgb(a.hs_color[0], a.hs_color[1]);
  if (!c && num(a?.color_temp_kelvin)) c = k2rgb(num(a.color_temp_kelvin));
  if (!c && num(a?.color_temp)) c = k2rgb(1e6 / num(a.color_temp));
  if (!c) return null;
  const mx = Math.max(...c), mn = Math.min(...c);
  if (mx - mn < 40) { // white: warm below 4500 K, cool above
    const k = num(a?.color_temp_kelvin) || (num(a?.color_temp) ? 1e6 / num(a.color_temp) : null);
    const warm = k ? k < 4500 : c[0] - c[2] > 25;
    c = warm ? [255, 206, 140] : [170, 210, 255];
  }
  else if (mx < 255) c = c.map((v) => Math.round((v / mx) * 255));
  return c.join(",");
}

/* ---------- name cleanup ---------- */
const TAIL = new RegExp("\\s+(" + [
  "puerta|ventana|contacto|apertura|ocupaci[oó]n|presencia|movimiento|potencia|consumo|fuga|agua|humedad|sensor|estado|bater[ií]a|nivel de bater[ií]a|humo|detector|detector de humo", // es
  "door|window|contact|opening|occupancy|presence|motion|power|leak|water|moisture|state|status|battery|battery level|smoke|detector|smoke detector|tamper", // en
  "porta|finestra|contacte|obertura|ocupaci[oó]|pres[eè]ncia|moviment|pot[eè]ncia|fuita|aigua|humitat|estat|bateria|fum|detector", // ca
  "t[üu]r|tuer|fenster|kontakt|[öo]ffnung|belegung|anwesenheit|bewegung|leistung|leck|wasser|feuchtigkeit|zustand|batterie|akku|rauch|rauchmelder|melder", // de
  "deur|raam|contact|bezetting|aanwezigheid|beweging|vermogen|lek|vocht|toestand|batterij|rook|rookmelder|melder", // nl
].join("|") + ")$", "iu");
const TAIL_ZH = /(门磁|窗磁|门窗传感器|传感器|人体感应|人体存在|存在感应|移动侦测|漏水|水浸|状态|功率|电池|电量|烟雾|烟感|探测器)$/u; // zh: no leading space
function cleanName(raw, preset) {
  let s = String(raw || "").replace(/\s+/g, " ").trim();
  for (let i = 0; i < 2; i++) { const t = s.replace(TAIL, "").replace(TAIL_ZH, "").trim(); if (t && t !== s) s = t; }
  const w = s.split(" "); // "plug ac bedroom plug AC bedroom" -> "plug AC bedroom"
  if (w.length >= 4 && w.length % 2 === 0) {
    const a = w.slice(0, w.length / 2).join(" "), b = w.slice(w.length / 2).join(" ");
    const A = a.toLowerCase().split(" "), B = b.toLowerCase().split(" ");
    if (a.toLowerCase() === b.toLowerCase() || (A[0] === B[0] && A[A.length - 1] === B[B.length - 1])) s = b;
  }
  if (s.length > 3 && s === s.toUpperCase() && /\p{Lu}{4}/u.test(s)) s = s.toLowerCase(); // "DISHWASHER" -> "Dishwasher"
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/* ---------- tracked entities (shared by card and editor) ---------- */
const norm = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/_/g, " ").replace(/\s+/g, " ").trim();
const listOf = (v) => (Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : []).map((x) => String(x).trim()).filter(Boolean);
const hiddenEnt = (h, id) => { const r = h.entities?.[id]; return !!(r && (r.hidden || r.hidden_by || r.entity_category)); };
function areaIdOf(h, id) {
  const e = h.entities?.[id];
  return e?.area_id || (e?.device_id ? h.devices?.[e.device_id]?.area_id : null) || null;
}
/* An entity is excluded if its id is in `exclude`, or if its name or id starts with an entry in
   `exclude_prefix`. Matching ignores case and accents; * is a wildcard: "wash*", "*fridge*". */
function whyExcluded(h, c, id) {
  const ex = listOf(c.exclude);
  if (ex.includes(id)) return { by: "id" };
  const pats = [...listOf(c.exclude_prefix), ...ex.filter((x) => x.includes("*"))];
  if (!pats.length) return null;
  const fn = h.states[id]?.attributes?.friendly_name || "";
  const texts = [norm(id), norm(id.split(".").slice(1).join(".")), norm(fn), norm(cleanName(fn, c.preset))];
  for (const raw of pats) {
    const q = norm(raw);
    if (!q) continue;
    if (q.includes("*")) {
      const re = new RegExp(`^${q.split("*").map((x) => x.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*")}$`);
      if (texts.some((t) => re.test(t))) return { by: "pat", p: raw };
    } else if (texts.some((t) => t.startsWith(q))) return { by: "pat", p: raw };
  }
  return null;
}
function pickIds(h, c) {
  const P = PRESETS[c.preset] || PRESETS.doors, st = h.states;
  const given = (c.entities || []).map((e) => (typeof e === "string" ? e : e?.entity)).filter(Boolean);
  // batteries and updates are usually diagnostic entities: the care preset keeps them, the others leave them out
  const hid = P.care ? (i) => { const r = h.entities?.[i]; return !!(r && (r.hidden || r.hidden_by)); } : (i) => hiddenEnt(h, i);
  let all = given.length ? given.filter((id) => st[id]) : Object.keys(st).filter((id) => P.match(id, st[id]) && !hid(id));
  if (c.area) all = all.filter((id) => areaIdOf(h, id) === c.area);
  const why = {};
  all.forEach((id) => { const w = whyExcluded(h, c, id); if (w) why[id] = w; });
  return { all, kept: all.filter((id) => !why[id]), why };
}

/* Care: devices whose every entity has been unavailable for a while (a device, not each of its entities). */
const OFF_AFTER = 30 * MIN;
function offlineDevices(h, c) {
  const by = new Map(), now = Date.now();
  for (const [id, r] of Object.entries(h.entities || {})) {
    if (!r?.device_id || r.entity_category || r.hidden || r.hidden_by || !h.states[id]) continue;
    if (!by.has(r.device_id)) by.set(r.device_id, []);
    by.get(r.device_id).push(id);
  }
  const out = [];
  for (const [dev, ids] of by) {
    const sts = ids.map((i) => h.states[i]);
    if (!sts.every((x) => x.state === "unavailable")) continue;
    const since = Math.max(...sts.map((x) => Date.parse(x.last_changed) || now));
    if (now - since < OFF_AFTER) continue;
    const d = h.devices?.[dev] || {};
    if (c.area && (d.area_id || areaIdOf(h, ids[0])) !== c.area) continue;
    const name = d.name_by_user || d.name || h.states[ids[0]].attributes?.friendly_name || ids[0];
    if (whyExcluded(h, c, ids[0])) continue;
    out.push({ dev, id: ids[0], name, area: d.area_id || null, since });
  }
  return out.sort((a, b) => a.since - b.since);
}
/* Days until a battery runs out, from its last 7 days: a straight line through the readings since it was last
   replaced (a jump up of 5 points or more). Null when it barely moves or there are too few readings. */
function daysLeft(rows, now) {
  let pts = rows.map((r) => ({ t: r.t, v: num(r.s) })).filter((x) => x.v !== null);
  for (let i = pts.length - 1; i > 0; i--) if (pts[i].v - pts[i - 1].v >= 5) { pts = pts.slice(i); break; }
  if (pts.length < 3 || pts[pts.length - 1].t - pts[0].t < DAY) return null;
  const n = pts.length, mt = pts.reduce((a, x) => a + x.t, 0) / n, mv = pts.reduce((a, x) => a + x.v, 0) / n;
  const k = pts.reduce((a, x) => a + (x.t - mt) * (x.v - mv), 0) / pts.reduce((a, x) => a + (x.t - mt) ** 2, 0); // % per ms
  const perDay = -k * DAY, last = pts[n - 1];
  if (!(perDay > 0.05)) return null;
  const d = Math.round(last.v / perDay - (now - last.t) / DAY);
  return d >= 1 && d <= 60 ? d : null;
}

function isDark(hass, cfg) {
  const t = cfg?.theme;
  if (t === "dark") return true;
  if (t === "light") return false;
  const d = hass?.themes?.darkMode;
  if (typeof d === "boolean") return d;
  try { return window.matchMedia("(prefers-color-scheme: dark)").matches; } catch (e) { return true; }
}
const reduceMotion = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };

/* =====================================================================
 * Styles
 * ===================================================================== */
const CSS = `
:host{display:block}
:host(.fixed){height:100%}
ha-card.fixed{height:100%;display:flex;flex-direction:column}
.fixed .in{flex:1;min-height:0;display:flex;flex-direction:column}
.fixed .hd{flex:none}
.fixed .list{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin}
.fixed .list.more-below{-webkit-mask-image:linear-gradient(#000 calc(100% - 26px),transparent);mask-image:linear-gradient(#000 calc(100% - 26px),transparent)}
ha-card{display:block;position:relative;overflow:hidden;isolation:isolate;border-radius:var(--ha-card-border-radius,12px);background:#14161c;border:1px solid rgba(255,255,255,.07);box-shadow:var(--ha-card-box-shadow,none);color:#fff;container-type:inline-size;font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased;transition:border-color .6s;--rgb:${SLATE};--k:.1;--acc:rgb(var(--rgb))}
ha-card.hot{border-color:rgba(var(--rgb),.32)}
.bg{position:absolute;inset:0;background:linear-gradient(155deg,#1e212b 0%,#111318 100%);z-index:-3}
.glow{position:absolute;inset:-30% -10% auto -20%;height:180px;background:radial-gradient(55% 60% at 18% 40%,rgba(var(--rgb),.6),transparent 70%);opacity:var(--k);transition:opacity .8s,background .8s;z-index:-2;pointer-events:none}
.alarm .glow{animation:breathe 2.2s ease-in-out infinite}
.in{padding:12px 12px 8px}
.hd{display:flex;align-items:center;gap:12px;padding:2px 4px 8px 2px;min-height:44px}
.calm .in{padding-bottom:12px}
.calm .hd{padding-bottom:2px}
.hi{position:relative;width:42px;height:42px;border-radius:13px;display:grid;place-items:center;background:rgba(var(--rgb),.15);color:var(--acc);flex:none;transition:background .6s,color .6s}
.hi .ico{width:22px;height:22px;stroke-width:1.9}
.hi::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:0 0 0 0 rgba(var(--rgb),.55);opacity:0}
.cele .hi::after{animation:ripple .9s ease-out}
.cele .hi .ico{animation:pop .5s cubic-bezier(.2,.9,.3,1.4)}
.ht{flex:1;min-width:0}
.tt{font-size:15px;font-weight:600;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sm{font-size:12.5px;line-height:1.35;margin-top:2px;opacity:.68;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:color .5s,opacity .5s}
.sm.good{opacity:1;color:var(--acc);font-weight:500}
.sm.hot{opacity:1;color:var(--acc);font-weight:500}
.sm.err{opacity:.8;white-space:normal}
.big{font-size:28px;font-weight:600;letter-spacing:-.02em;line-height:1;color:var(--acc);font-variant-numeric:tabular-nums;white-space:nowrap;transition:color .6s}
.big small{font-size:14px;font-weight:500;opacity:.7;margin-left:3px;letter-spacing:0}
.big.bump{animation:bump .35s ease-out}
.hb{all:unset;box-sizing:border-box;cursor:pointer;flex:none;height:34px;padding:0 13px;border-radius:999px;display:inline-flex;align-items:center;gap:6px;background:rgba(var(--rgb),.16);color:var(--acc);font-size:13px;font-weight:600;transition:background .2s,transform .15s,opacity .2s;-webkit-tap-highlight-color:transparent}
.hb:hover{background:rgba(var(--rgb),.26)}.hb:active{transform:scale(.95)}
.hb:focus-visible{box-shadow:0 0 0 2px var(--acc)}
.hb .ico{width:16px;height:16px;stroke-width:2.2}
.hb.busy{opacity:.55;pointer-events:none}
.hb span{white-space:nowrap}
/* narrow card: header button collapses to an icon and light rows drop the % (the bar already shows it) */
@container (max-width:320px){
  .in{padding:10px 8px 6px}
  .hd{gap:10px}
  .hi{width:38px;height:38px}
  .hb{width:34px;padding:0;justify-content:center}
  .hb span{display:none}
  .big{font-size:24px}
  .row{gap:9px;padding:6px 4px}
  .ri{width:32px;height:32px}
  .row:has(.ro) .rv{display:none}
}
.hb[hidden],.big[hidden]{display:none}
.list{position:relative;display:flex;flex-direction:column}
.list.anim{overflow:hidden}
.row{all:unset;box-sizing:border-box;position:relative;display:flex;align-items:center;gap:12px;padding:7px 6px;border-radius:12px;cursor:pointer;--c:var(--rgb);transition:background .2s,opacity .25s;-webkit-tap-highlight-color:transparent}
.row:hover{background:rgba(255,255,255,.045)}
.row:focus-visible{box-shadow:inset 0 0 0 2px rgb(var(--c))}
.row:active{background:rgba(255,255,255,.07)}
.notap .row{cursor:default}
.row.pend{opacity:.45}
.ri{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:rgba(var(--c),.15);color:rgb(var(--c));flex:none;transition:background .5s,color .5s}
.ri .ico{width:19px;height:19px;stroke-width:2}
.row.al .ri{animation:alp 1.6s ease-in-out infinite}
.row.lit .ri{box-shadow:0 0 calc(4px + var(--lv,1) * 14px) rgba(var(--c),calc(.12 + var(--lv,1) * .38));background:rgba(var(--c),calc(.12 + var(--lv,1) * .14))}
.lt .row.lit .ri{box-shadow:0 0 calc(2px + var(--lv,1) * 10px) rgba(var(--c),calc(.1 + var(--lv,1) * .3))}
.row.ghost .ri{filter:grayscale(1);opacity:.55;box-shadow:none}
.row.ghost .rn{opacity:.7}
.row.ghost .bar i{background:rgba(var(--c),.6)}
.row.ghost .ro{background:rgba(var(--c),.2);color:rgb(var(--c))}
.lt .row.ghost .ro{color:color-mix(in srgb,rgb(var(--c)) 70%,#000)}
.ro:disabled{opacity:.5;cursor:default}
.hai{--mdc-icon-size:19px;display:inline-flex}
.ri .w1{animation:wave 1.8s ease-in-out infinite}
.ri .w2{animation:wave 1.8s .25s ease-in-out infinite}
.rt{flex:1;min-width:0}
.rn{font-size:14px;font-weight:500;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rs{font-size:12px;line-height:1.3;opacity:.6;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bar{height:3px;border-radius:2px;background:rgba(255,255,255,.08);margin-top:6px;overflow:hidden}
.bar[hidden]{display:none}
.bar i{display:block;height:100%;width:0;background:rgb(var(--c));border-radius:inherit;transition:width .6s ${EASE},background .5s}
.rv{flex:none;min-width:44px;text-align:right;font-size:14px;font-weight:500;font-variant-numeric:tabular-nums;white-space:nowrap}
.rv small{font-size:11.5px;opacity:.65;margin-left:2px;font-weight:500}
.rv.hot{color:rgb(var(--c));font-weight:600}
.rv.dim{opacity:.55;font-weight:400;font-size:12.5px}
.ro{all:unset;box-sizing:border-box;cursor:pointer;flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.07);color:inherit;transition:background .2s,transform .15s;-webkit-tap-highlight-color:transparent}
.ro:hover{background:rgba(var(--c),.22);color:rgb(var(--c))}
.ro:active{transform:scale(.88)}
.ro:focus-visible{box-shadow:0 0 0 2px rgb(var(--c))}
.ro .ico{width:17px;height:17px;stroke-width:2.2}
.more{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;width:100%;padding:8px 0 4px;font-size:12.5px;font-weight:500;opacity:.7;border-radius:10px;transition:opacity .2s}
.more:hover{opacity:1}.more:focus-visible{box-shadow:inset 0 0 0 2px var(--acc);opacity:1}
.more .ico{width:15px;height:15px;transition:transform .25s}
.more.up .ico{transform:rotate(180deg)}
.more[hidden]{display:none}.mute{min-height:44px;opacity:.8}
.ico{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;overflow:visible}
.ico .f{fill:currentColor;stroke:none}
/* light theme */
ha-card.lt{background:#fff;border-color:rgba(15,23,42,.08);color:#1b1f2a;box-shadow:var(--ha-card-box-shadow,0 1px 3px rgba(15,23,42,.06));--acc:color-mix(in srgb,rgb(var(--rgb)) 70%,#000)}
ha-card.lt.hot{border-color:rgba(var(--rgb),.42)}
.lt .bg{background:linear-gradient(155deg,#ffffff 0%,#f3f5f9 100%)}
.lt .glow{opacity:calc(var(--k) * .55)}
.lt .row:hover{background:rgba(15,23,42,.04)}
.lt .row:active{background:rgba(15,23,42,.07)}
.lt .ri{background:rgba(var(--c),.16);color:color-mix(in srgb,rgb(var(--c)) 70%,#000)}
.lt .rv.hot{color:color-mix(in srgb,rgb(var(--c)) 70%,#000)}
.lt .bar{background:rgba(15,23,42,.07)}
.lt .row.lit .bar i{background:color-mix(in srgb,rgb(var(--c)) 82%,#000)}
.lt .ro{background:rgba(15,23,42,.06)}
.lt .ro:hover{color:color-mix(in srgb,rgb(var(--c)) 70%,#000)}
.paused,.paused *{animation-play-state:paused !important}
.noanim,.noanim *{animation:none !important;transition:none !important}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none !important}}
@keyframes breathe{50%{opacity:calc(var(--k) * .5)}}
@keyframes ripple{0%{opacity:1;box-shadow:0 0 0 0 rgba(var(--rgb),.55)}100%{opacity:0;box-shadow:0 0 0 16px rgba(var(--rgb),0)}}
@keyframes pop{40%{transform:scale(1.2)}}
@keyframes bump{40%{transform:scale(1.12)}}
@keyframes alp{50%{background:rgba(var(--c),.32)}}
@keyframes wave{0%,100%{opacity:.25}50%{opacity:1}}
`;

/* =====================================================================
 * Card
 * ===================================================================== */
class RadarWowCard extends HTMLElement {
  constructor() { super(); this._rowsEl = new Map(); this._visible = true; this._first = true; this._T = (k, v) => this._t(k, v); }
  static getStubConfig() { return { preset: "doors" }; }
  static getConfigElement() { return document.createElement("radar-wow-editor"); }
  setConfig(c) {
    const E = (k, v) => new Error(rwT(RW_WI.lang(this._hass, c || {}), k, v));
    if (!c) throw E("err_empty");
    const preset = PRESETS[c.preset] ? c.preset : "doors";
    if (c.preset === "power") throw E("err_power");
    if (c.preset && !PRESETS[c.preset]) throw E("err_mode", { p: c.preset });
    if (preset === "custom" && !(c.entities && c.entities.length)) throw E("err_custom");
    const P = PRESETS[preset];
    this._config = { max_items: 6, undo_seconds: 5, battery_low: 20, warn_after: P.warn, show_unavailable: P.unav, tap_action: "fullscreen", animations: true, hide_when_empty: false, ...c, preset };
    this._config.animations = globalThis.__wowSettings.anim(this, c); // card > device > home > default
    this._P = P;
    this._ids = null; this._idsAt = 0; this._expanded = this._muteOpen = false; this._first = true; this._grace = new Map(); this._bulk = null;
    this._build();
    if (this._hass) this._update(true);
  }
  getCardSize() { return 1 + Math.ceil((this._shown || 0) * 0.9); }
  getGridOptions() { return { columns: 12, rows: "auto", min_columns: 3 }; }

  set hass(h) {
    globalThis.__wowSettings.hass(h);
    const old = this._hass;
    this._hass = h;
    if (!this._card) return;
    if (this._proxy) { try { this._proxy.hass = h; } catch (e) { /* borrowed card threw */ } }
    if (this._dlg && (!old || old.states[this._dlg._id] !== h.states[this._dlg._id])) this._dlg.refresh();
    this._theme();
    // Home Assistant can switch language without a reload: re-render even if no state changed
    const ik = `${this._tl}|${this._lang}`;
    if (ik !== this._ik) {
      const first = !this._ik;
      this._ik = ik;
      if (!first) { this._update(true); this._dlg?.relang(); return; }
    }
    const stale = !this._ids || Date.now() - this._idsAt > 60e3 || (old && old.states !== h.states && Object.keys(old.states).length !== Object.keys(h.states).length);
    if (stale) { this._update(true); return; }
    if (!old || this._ids.some((id) => old.states[id] !== h.states[id])) this._update();
  }
  set preview(v) { this._preview = v; this._applyHidden(); }

  connectedCallback() {
    this._io = new IntersectionObserver((en) => { this._visible = en[0].isIntersecting; this._pause(); });
    this._io.observe(this);
    this._onVis = () => { this._pause(); if (!document.hidden) this._update(); };
    document.addEventListener("visibilitychange", this._onVis);
    try { this._mq = window.matchMedia("(prefers-color-scheme: dark)"); this._onMq = () => this._theme(); this._mq.addEventListener("change", this._onMq); } catch (e) { /* matchMedia unavailable */ }
    this._tick = setInterval(() => { if (!document.hidden && this._visible) this._update(); }, 20e3);
  }
  disconnectedCallback() {
    this._io?.disconnect();
    document.removeEventListener("visibilitychange", this._onVis);
    try { this._mq?.removeEventListener("change", this._onMq); } catch (e) { /* matchMedia unavailable */ }
    clearInterval(this._tick); clearTimeout(this._graceT);
    this._dlg?.close(true);
  }
  _pause() { this._card?.classList.toggle("paused", !this._visible || document.hidden); }
  _theme() {
    if (!this._card) return;
    const dark = isDark(this._hass, this._config);
    if (dark === this._dark) return;
    this._dark = dark;
    this._card.classList.toggle("lt", !dark);
  }
  get _lang() { return RW_WI.fmtLang(this._hass, this._config); } // number/date locale
  get _tl() { return RW_WI.lang(this._hass, this._config); } // UI string language
  _t(k, v) { return rwT(this._tl, k, v); }
  get _anim() { return this._config.animations !== false && !this._first && !reduceMotion() && !!this._card?.animate; }

  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `<style>${CSS}</style>
<ha-card>
  <div class="bg"></div><div class="glow"></div>
  <div class="in">
    <div class="hd"><div class="hi"></div><div class="ht"><div class="tt"></div><div class="sm" aria-live="polite"></div></div><div class="big"></div><button class="hb" hidden></button></div>
    <div class="list" role="list"></div>
    <button class="more" hidden></button>
    <button class="more mute" hidden><span></span>${ico("chev")}</button>
  </div>
</ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._card = $("ha-card");
    this._el = { hi: $(".hi"), tt: $(".tt"), sm: $(".sm"), big: $(".big"), hb: $(".hb"), list: $(".list"), more: $(".more"), mute: $(".mute") };
    this._rowsEl = new Map();
    this._el.more.addEventListener("click", () => { this._expanded = !this._expanded; this._update(); });
    this._el.mute.addEventListener("click", () => { this._muteOpen = !this._muteOpen; this._update(); if (this._muteOpen) this._el.list.scrollTop = 1e5; });
    this._el.hb.addEventListener("click", () => (this._bulk && Date.now() < this._bulk.until ? this._undoAll() : this._allOff()));
    this._card.classList.toggle("noanim", this._config.animations === false);
    // Fixed grid height (grid_options.rows): the card fills its slot and the list scrolls inside it
    // instead of overflowing into the next card
    const fixed = typeof this._config.grid_options?.rows === "number";
    this._card.classList.toggle("fixed", fixed);
    this.classList.toggle("fixed", fixed);
    if (fixed && !this._scrollBound) {
      this._scrollBound = true;
      const l = this._el.list, fade = () => l.classList.toggle("more-below", l.scrollHeight - l.scrollTop - l.clientHeight > 4);
      l.addEventListener("scroll", fade, { passive: true });
      this._fade = fade;
    }
    this._dark = undefined; this._hiK = null; this._kind = null;
    this._theme();
  }

  /* ---------- tracked entities ---------- */
  _areaId(id) { return areaIdOf(this._hass, id); }
  _areaName(id) { const a = this._areaId(id); return a ? this._hass.areas?.[a]?.name || null : null; }
  _collect() {
    const c = this._config;
    this._names = {};
    (c.entities || []).forEach((e) => { if (e && typeof e === "object" && e.name) this._names[e.entity] = e.name; });
    this._ids = pickIds(this._hass, c).kept;
    this._idsAt = Date.now();
    if (this._P.care) this._off = offlineDevices(this._hass, c);
  }
  _isOn(st) {
    const c = this._config, p = c.preset;
    if (p === "custom") {
      const raw = c.active_states, list = Array.isArray(raw) ? raw : typeof raw === "string" && raw.trim() ? raw.split(",") : DEF_ACTIVE;
      const ok = list.map((s) => String(s).trim().toLowerCase()).includes(String(st.state).toLowerCase());
      return c.invert ? !ok : ok;
    }
    const on = st.state === "on";
    return c.invert ? !on : on;
  }
  /* Custom icon: from the entities list or as configured in Home Assistant */
  _iconOf(id) {
    const e = (this._config.entities || []).find((x) => x && typeof x === "object" && x.entity === id);
    return e?.icon || this._hass.entities?.[id]?.icon || null;
  }
  _name(id, st) { return this._names?.[id] || cleanName(st?.attributes?.friendly_name || id.split(".")[1].replace(/_/g, " "), this._config.preset); }

  /* ---------- state ---------- */
  /* ---------- care: what needs attention, most urgent first ---------- */
  _careModel() {
    const c = this._config, h = this._hass, T = this._T, lang = this._lang, now = Date.now(), lim = num(c.battery_low) ?? 20;
    const items = [], bats = [], quiet = [], ok = new Set(), C = { prob: 0, low: 0, upd: 0, off: c.show_unavailable ? (this._off || []).length : 0 };
    const admin = h.user?.is_admin !== false;
    for (const id of this._ids) {
      const st = h.states[id];
      if (!st) continue;
      const area = this._areaName(id), name = this._name(id, st), a = st.attributes || {}, dev = h.entities?.[id]?.device_id || id;
      let it = null;
      const bat = isBatPct(id, st) || (isBin(id) && dcOf(st) === "battery");
      if (bat && (BAD.includes(st.state) || (!isBin(id) && num(st.state) === null))) { quiet.push({ id, name, area, dev, since: Date.parse(st.last_changed) || now }); continue; }
      if (BAD.includes(st.state)) continue;
      if (bat) ok.add(`${dev}|${isBin(id)}`);
      if (isBatPct(id, st)) {
        const v = num(st.state);
        bats.push(v);
        if (v > lim) continue;
        C.low++;
        const d = this._eta?.get(id)?.d;
        it = { k: 2, o: v, icon: "battery", c: v <= lim / 2 ? RED : "251,146,60", val: String(Math.round(v)), unit: "%", bar: clamp(v / 100, 0.03, 1), hot: v <= lim / 2, sub: withArea(area, d ? T("care_days", { n: d }) : T("care_low")), bat: true };
      } else if (isBin(id)) {
        if (st.state !== "on") continue;
        const prob = dcOf(st) === "problem";
        C[prob ? "prob" : "low"]++;
        it = { k: prob ? 0 : 2, o: 0, icon: prob ? "warn" : "battery", c: RED, val: T(prob ? "care_problem" : "care_low"), alert: prob, hot: true };
        it.sub = withArea(area, fSince(Date.parse(st.last_changed) || now, lang, T));
      } else if (id.startsWith("update.")) {
        if (st.state !== "on") continue;
        C.upd++;
        // install (feature 1) needs an administrator; the progress comes from Home Assistant
        it = { k: 3, o: 0, icon: "update", c: "96,165,250", val: a.latest_version || T("care_new"), sub: a.in_progress ? T("care_installing") : T("care_upd_sub", { a: a.installed_version || "?", b: a.latest_version || "?" }), inst: admin && (a.supported_features & 1) === 1, busy: !!a.in_progress };
        it.name = a.title || name;
      }
      if (!it) continue;
      items.push({ key: id, id, name, bar: null, ...it });
    }
    if (C.off) for (const d of this._off) items.push({ k: 1, o: d.since, key: `dev:${d.dev}`, id: d.id, name: d.name, icon: "off", c: SLATE, val: T("offline"), bar: null, dim: true, sub: withArea(d.area ? h.areas?.[d.area]?.name : this._areaName(d.id), fSince(d.since, lang, T)) });
    items.sort((x, y) => x.k - y.k || x.o - y.o);
    items.forEach((it) => { it.aria = `${it.name}: ${it.val}${it.unit ? ` ${it.unit}` : ""}, ${it.sub}`; });
    this._careEta(items.filter((i) => i.bat).map((i) => i.id));
    // Batteries that say nothing. Not when the whole device is offline, nor when the same
    // device tells its battery the other way (a level and a «low» sensor), nor right after a restart.
    const off = new Set((this._off || []).map((d) => d.dev)), seen = new Set();
    const mute = quiet.filter((q) => now - q.since >= OFF_AFTER && !off.has(q.dev) && !ok.has(`${q.dev}|${!isBin(q.id)}`))
      .sort((x, y) => isBin(x.id) - isBin(y.id) || x.since - y.since)
      .filter((q) => { const twin = isBin(q.id) && seen.has(q.dev); seen.add(q.dev); return !twin; })
      .map((q) => { const sub = withArea(q.area, fSince(q.since, lang, T)); return { key: q.id, id: q.id, name: q.name, icon: "battery", c: SLATE, val: T("care_none"), bar: null, dim: true, sub, aria: `${q.name}: ${T("care_none")}, ${sub}` }; });
    return { act: items, unav: [], items, ghosts: 0, lastIdle: null, warn: 0, now, alerts: C.prob, care: { ...C, bats }, mute };
  }
  /* Asks for the last week of each low battery, at most every 6 hours, to say when it runs out. */
  _careEta(ids) {
    const h = this._hass, now = Date.now(), E = (this._eta ||= new Map());
    const need = ids.filter((id) => !(E.get(id)?.at > now - 6 * HR));
    if (!need.length || this._etaBusy || !h.callWS) return;
    this._etaBusy = true;
    need.forEach((id) => E.set(id, { at: now, d: E.get(id)?.d ?? null }));
    Promise.all(need.map((id) => fetchRows(h, id, now - 7 * DAY, now).then((r) => { E.set(id, { at: now, d: daysLeft(r, now) }); }).catch(() => {})))
      .finally(() => { this._etaBusy = false; if (need.some((id) => E.get(id)?.d)) this._update(); });
  }
  _model() {
    if (this._P.care) return this._careModel();
    const c = this._config, P = this._P, h = this._hass, now = Date.now(), lang = this._lang, p = c.preset, T = this._T;
    const warn = num(c.warn_after) ?? 0, act = [], unav = [];
    let lastIdle = null;
    for (const id of this._ids) {
      const st = h.states[id];
      if (!st) continue;
      const since = Date.parse(st.last_changed) || now;
      if (BAD.includes(st.state)) { if (c.show_unavailable) unav.push({ id, st, since }); continue; }
      if (this._isOn(st)) act.push({ id, st, since, dur: now - since });
      else if (!lastIdle || since > lastIdle.since) lastIdle = { id, st, since };
    }
    if (P.sort === "recent") act.sort((a, b) => b.since - a.since);
    else act.sort((a, b) => a.since - b.since);
    const items = act.map((x) => {
      const area = this._areaName(x.id), it = { key: x.id, id: x.id, name: this._name(x.id, x.st), c: P.rgb, icon: P.onIcon, bar: null, val: "", unit: "", hot: false, alert: false, off: false };
      if (p === "lights") {
        const a = x.st.attributes || {}, b = num(a.brightness);
        it.val = b !== null ? `${Math.round((b / 255) * 100)}` : ""; it.unit = b !== null ? "%" : "";
        it.c = lightRgb(a) || P.rgb;
        it.icon = this._iconOf(x.id) || lightType(norm(`${a.friendly_name || ""} ${x.id} ${area || ""}`));
        it.bar = b !== null ? clamp(b / 255, 0.03, 1) : null;
        it.lit = b !== null ? b / 255 : 1;
        it.sub = withArea(area, T("rsub_lights", { ago: fAgo(x.dur, T) }));
        it.off = true;
      } else if (p === "custom") {
        it.val = h.formatEntityState ? h.formatEntityState(x.st) : x.st.state;
        it.sub = withArea(area, T("rsub_custom", { ago: fAgo(x.dur, T) }));
      } else {
        it.val = fDur(x.dur, T);
        it.sub = withArea(area, T(`rsub_${p}`, { since: fSince(x.since, lang, T) }));
        if (warn > 0) { it.bar = clamp(x.dur / (warn * MIN), 0.02, 1); it.alert = x.dur >= warn * MIN; }
        if (P.alarm) it.alert = true;
        if (P.safe) {
          const dc = dcOf(x.st);
          it.icon = SAFE_IC[dc] || "warn"; it.val = T(`k_${dc}`); it.sev = SAFE_DC.indexOf(dc);
          it.alert = dc !== "tamper";
          if (!it.alert) it.c = "251,146,60";
        }
        it.hot = it.alert;
        if (it.alert) it.c = RED;
      }
      it.aria = `${it.name}${area ? `, ${area}` : ""}: ${it.val}${it.unit ? ` ${it.unit}` : ""}`;
      return it;
    });
    let ghosts = 0;
    if (p === "lights" && this._grace.size) {
      for (const [id, g] of this._grace) {
        const st = h.states[id];
        if (!st || now >= g.until || BAD.includes(st.state)) { this._grace.delete(id); continue; }
        if (this._isOn(st)) { if (g.seenOff) this._grace.delete(id); continue; } // not turned off yet, or already back on
        g.seenOff = true;
        ghosts++;
        items.splice(Math.min(g.idx, items.length), 0, {
          key: id, id, name: g.name, c: g.c, icon: g.icon, ghost: true, restoring: !!g.restoring, until: g.until, ms: g.ms, bar: null,
          val: T(g.restoring ? "g_restoring" : "g_off"), unit: "", dim: true, off: true, lit: 0,
          sub: T(g.restoring ? "g_sub_restoring" : "g_sub"),
          aria: T("g_aria", { name: g.name }),
        });
      }
      if (this._bulk && (now >= this._bulk.until || !ghosts)) this._bulk = null;
    }
    if (P.safe) items.sort((a, b) => a.sev - b.sev); // stable: the oldest first within each kind
    unav.sort((a, b) => a.since - b.since).forEach((x) => {
      const area = this._areaName(x.id);
      items.push({ key: x.id, id: x.id, name: this._name(x.id, x.st), c: SLATE, icon: "off", bar: null, val: T("offline"), unit: "", dim: true, sub: withArea(area, fSince(x.since, lang, T)), aria: T("aria_offline", { name: this._name(x.id, x.st) }) });
    });
    return { act, unav, items, ghosts, lastIdle, warn, now, alerts: items.filter((i) => i.alert).length };
  }

  _summary(M) {
    const c = this._config, P = this._P, p = c.preset, lang = this._lang, T = this._T, n = M.act.length, u = M.unav.length;
    const tail = (x) => (u ? `${x} · ${T("tail_unav", { n: u })}` : x);
    const empty = T(`empty_${p}`);
    if (M.care) {
      const C = M.care;
      if (!n) return { t: C.bats.length ? T("care_watch", { empty, n: C.bats.length, p: Math.round(Math.min(...C.bats)) }) : empty, cls: "good" };
      return { t: [C.prob && T("care_prob", { n: C.prob }), C.off && T("care_off", { n: C.off }), C.low && T("care_bat", { n: C.low }), C.upd && T("care_upd", { n: C.upd })].filter(Boolean).join(" · "), cls: C.prob ? "hot" : "" };
    }
    if (!this._ids.length) return { t: T("miss", { what: T(`noun_${p}`, { n: 2 }) }), cls: "err" };
    if (!n && M.ghosts) return { t: T(M.ghosts === 1 ? "ghost_one" : "ghost_many"), cls: "" };
    if (!n) {
      if (u && P.unav && p !== "presence") return { t: T("unav_only", { n: u }), cls: "" };
      if (p === "presence") {
        if (!M.lastIdle) return { t: empty, cls: "" };
        const where = this._areaName(M.lastIdle.id) || this._name(M.lastIdle.id, M.lastIdle.st);
        return { t: T("pres_last", { empty, where, ago: fAgo(Date.now() - M.lastIdle.since, T) }), cls: "" };
      }
      if (p === "leaks") return { t: T("leaks_watch", { empty, n: this._ids.length }), cls: "good" };
      if (p === "safety") return { t: T("safe_watch", { empty, n: this._ids.length }), cls: "good" };
      return { t: M.lastIdle ? T("calm_since", { empty, since: fSince(M.lastIdle.since, lang, T) }) : empty, cls: P.emptyRgb === GREEN ? "good" : "" };
    }
    const names = M.items.filter((i) => !i.dim).map((i) => i.name);
    if (p === "presence") {
      const where = [...new Set(M.act.map((x) => this._areaName(x.id) || this._name(x.id, x.st)))];
      const w = where.length > 3 ? T("where_more", { a: where.slice(0, 2).join(T("list_sep")), n: where.length - 2 }) : joinY(where, T);
      return { t: tail(T("pres_in", { where: w })), cls: "" };
    }
    if (p === "leaks") return { t: T("leak_alert", { names: joinY(names.slice(0, 2), T) }), cls: "hot" };
    if (p === "safety") {
      // the most serious kind, and where: the rooms, or the detectors' names
      const top = M.items[0], same = M.act.filter((x) => dcOf(x.st) === dcOf(this._hass.states[top.id]));
      const where = [...new Set(same.map((x) => this._areaName(x.id) || this._name(x.id, x.st)))];
      return { t: tail(T("safe_alert", { k: top.val, where: joinY(where.slice(0, 2), T) })), cls: top.alert ? "hot" : "" };
    }
    if (p === "lights") { const cnt = T("cnt_lights", { n }); return { t: tail(n <= 2 ? T("cnt_names", { cnt, names: joinY(names, T) }) : cnt), cls: "" }; }
    if (M.alerts) return { t: M.alerts === 1 && n === 1 ? T("al_single", { dur: fDur(M.act[0].dur, T) }) : T("al_count", { n: M.alerts, w: M.warn }), cls: "hot" };
    if (n === 1) return { t: tail(T("sum_one", { name: names[0], adj: T(`adj_${p}`), ago: fAgo(M.act[0].dur, T) })), cls: "" };
    return { t: tail(T("sum_many", { cnt: T(`cnt_${p}`, { n }), since: fSince(M.act[0].since, lang, T) })), cls: "" };
  }

  _update(recollect) {
    if (!this._hass || !this._card) return;
    if (recollect || !this._ids) this._collect();
    const c = this._config, P = this._P, e = this._el, card = this._card, T = this._T;
    const M = this._model(), n = M.act.length, S = this._summary(M);
    const missing = !this._ids.length && !P.care;
    const kind = missing ? "missing" : M.alerts ? "alert" : n || M.ghosts ? "on" : M.unav.length && P.unav ? "unav" : "calm";
    const rgb = kind === "alert" ? RED : kind === "on" ? P.rgb : kind === "calm" ? P.emptyRgb : SLATE;
    card.style.setProperty("--rgb", rgb);
    card.style.setProperty("--k", { alert: ".85", on: ".5", calm: P.emptyRgb === GREEN ? ".22" : ".08", unav: ".1", missing: ".05" }[kind]);
    card.classList.toggle("hot", kind === "alert" || kind === "on");
    card.classList.toggle("alarm", kind === "alert");
    card.classList.toggle("calm", !M.items.length && !M.mute?.length);
    card.classList.toggle("notap", c.tap_action === "none");
    // celebration: the last active item has just turned off or closed
    if (this._kind && (this._kind === "on" || this._kind === "alert") && kind === "calm" && this._anim) {
      card.classList.remove("cele"); void card.offsetWidth; card.classList.add("cele");
      clearTimeout(this._celeT); this._celeT = setTimeout(() => card.classList.remove("cele"), 1000);
    }
    this._kind = kind;
    // header
    const hiK = kind === "calm" ? P.emptyIcon : kind === "missing" ? "search" : kind === "unav" ? "off" : n ? (P.safe ? M.items[0].icon : P.onIcon) : P.icon;
    if (hiK !== this._hiK) { this._hiK = hiK; e.hi.innerHTML = ico(hiK); }
    const title = c.name || T(`p_${c.preset}`);
    e.tt.textContent = title;
    e.sm.textContent = S.t;
    e.sm.className = `sm ${S.cls}`;
    let big = "";
    if (n) big = String(n);
    if (big !== this._bigH) {
      const bump = this._bigH && big && !this._first;
      this._bigH = big; e.big.innerHTML = big; e.big.hidden = !big;
      if (bump && this._anim) { e.big.classList.remove("bump"); void e.big.offsetWidth; e.big.classList.add("bump"); }
    }
    const undo = c.preset === "lights" && this._bulk && Date.now() < this._bulk.until;
    const showAll = c.preset === "lights" && (n >= 2 || undo);
    e.hb.hidden = !showAll;
    if (undo) { e.hb.classList.remove("busy"); e.hb.innerHTML = `${ico("undo")}<span>${esc(T("undo"))}</span>`; e.hb.title = T("undo"); RW_WA.describe(e.hb, T("aria_undo_all", { n: this._bulk.ids.length })); }
    else if (showAll && !e.hb.classList.contains("busy")) { e.hb.innerHTML = `${ico("power")}<span>${esc(T(n === 2 ? "off_two" : "off_all"))}</span>`; e.hb.title = T(n === 2 ? "off_two" : "off_all"); RW_WA.describe(e.hb, T("aria_off_all", { n })); }
    if (!showAll) e.hb.classList.remove("busy");
    // list
    const max = Math.max(1, num(c.max_items) ?? 6);
    // The batteries that do not report are one quiet line under the list, which opens them.
    const mute = M.mute || [], open = !!mute.length && !!this._muteOpen;
    const over = M.items.length - max, show = (this._expanded || over <= 1 ? M.items : M.items.slice(0, max)).concat(open ? mute : []);
    this._shown = show.length;
    this._list(show);
    if (this._fade) requestAnimationFrame(this._fade);
    e.more.hidden = over <= 1;
    e.mute.hidden = !mute.length;
    if (mute.length) {
      e.mute.classList.toggle("up", open);
      e.mute.firstChild.textContent = T("care_quiet", { n: mute.length });
      e.mute.setAttribute("aria-expanded", String(open));
    }
    if (over > 1) {
      e.more.classList.toggle("up", this._expanded);
      e.more.innerHTML = `${esc(this._expanded ? T("less") : T("more_n", { n: over }))}${ico("chev")}`;
      e.more.setAttribute("aria-expanded", String(this._expanded));
    }
    card.setAttribute("aria-label", `${title}. ${S.t}`);
    this._applyHidden(!M.items.length && !mute.length && !missing);
    this._first = false;
  }
  _applyHidden(empty) {
    if (empty !== undefined) this._empty = empty;
    const hide = this._config?.hide_when_empty && this._empty && !this._preview;
    if (hide === this._hidden) return;
    this._hidden = hide;
    this.style.display = hide ? "none" : "";
    this.dispatchEvent(new Event("card-visibility-changed", { bubbles: true, composed: true }));
  }

  /* ---------- rows: animated enter, exit and reordering ---------- */
  _list(items) {
    const list = this._el.list, anim = this._anim, map = this._rowsEl;
    const h0 = list.offsetHeight, tops = new Map();
    if (anim) map.forEach((el, k) => tops.set(k, el.offsetTop));
    const want = new Set(items.map((i) => i.key));
    map.forEach((el, k) => {
      if (want.has(k)) return;
      map.delete(k);
      if (!anim) { el.remove(); return; }
      el.style.cssText += `;position:absolute;left:0;right:0;top:${tops.get(k)}px;pointer-events:none`;
      el.classList.add("out");
      el.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateX(14px)" }], { duration: 200, easing: "ease-in", fill: "forwards" }).onfinish = () => el.remove();
    });
    items.forEach((it) => { let el = map.get(it.key); if (!el) { el = this._mkRow(it); map.set(it.key, el); } this._fill(el, it); });
    const cur = [...list.children].filter((x) => !x.classList.contains("out"));
    if (items.some((it, i) => cur[i] !== map.get(it.key)) || cur.length !== items.length) items.forEach((it) => list.appendChild(map.get(it.key)));
    if (!anim) return;
    const h1 = list.offsetHeight;
    items.forEach((it, i) => {
      const el = map.get(it.key), t0 = tops.get(it.key);
      if (t0 === undefined) el.animate([{ opacity: 0, transform: "translateY(-8px) scale(.97)" }, { opacity: 1, transform: "none" }], { duration: 280, delay: Math.min(i, 4) * 25, easing: EASE, fill: "backwards" });
      else { const d = t0 - el.offsetTop; if (Math.abs(d) > 1) el.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: 280, easing: EASE }); }
    });
    if (Math.abs(h1 - h0) > 1 && !this._card.classList.contains("fixed")) {
      list.classList.add("anim");
      const a = list.animate([{ height: `${h0}px` }, { height: `${h1}px` }], { duration: 280, easing: EASE });
      a.onfinish = a.oncancel = () => list.classList.remove("anim");
    }
  }
  _mkRow(it) {
    const el = document.createElement("div");
    el.className = "row";
    el.setAttribute("role", "listitem");
    el.tabIndex = 0;
    el.innerHTML = `<span class="ri"></span><span class="rt"><div class="rn"></div><div class="rs"></div><div class="bar" hidden><i></i></div></span><span class="rv"></span>`;
    const open = () => this._openDetail(it.id, el);
    el.addEventListener("click", (ev) => { if (ev.target.closest(".ro")) return; open(); });
    el.addEventListener("keydown", (ev) => { if ((ev.key === "Enter" || ev.key === " ") && ev.target === el) { ev.preventDefault(); open(); } });
    el._p = { ri: el.querySelector(".ri"), rn: el.querySelector(".rn"), rs: el.querySelector(".rs"), bar: el.querySelector(".bar"), bi: el.querySelector(".bar i"), rv: el.querySelector(".rv") };
    if (it.inst) {
      const b = document.createElement("button");
      b.className = "ro";
      b.addEventListener("click", (ev) => {
        ev.stopPropagation(); vibrate(8);
        if (el._it?.busy) return;
        el.classList.add("pend");
        this._call("update", "install", it.id, () => el.classList.remove("pend"), this._t("err_install"));
      });
      el.appendChild(b);
    }
    if (it.off) {
      const b = document.createElement("button");
      b.className = "ro";
      b.innerHTML = ico("power");
      b.addEventListener("click", (ev) => {
        ev.stopPropagation(); vibrate(8);
        if (el._it?.ghost) { if (!el._it.restoring) this._restore([it.id]); return; }
        el.classList.add("pend");
        this._startGrace([el]);
        this._call("light", "turn_off", it.id, () => { el.classList.remove("pend"); this._grace.delete(it.id); this._update(); });
      });
      el.appendChild(b);
    }
    return el;
  }
  _fill(el, it) {
    const p = el._p;
    el.style.setProperty("--c", it.c);
    el.classList.toggle("al", !!it.alert);
    el._it = it;
    el.classList.toggle("ghost", !!it.ghost);
    const ro = el.querySelector(".ro");
    if (ro) {
      // the row's button: install an update (care), or turn a light off and back on
      const inst = it.inst !== undefined, ic = inst ? "update" : it.ghost ? "undo" : "power", k = `${ic}|${this._tl}|${it.name}`;
      if (ro._k !== k) {
        ro._k = k; ro.innerHTML = ico(ic);
        ro.title = this._t(inst ? "btn_install" : it.ghost ? "btn_again" : "btn_off");
        ro.setAttribute("aria-label", this._t(inst ? "aria_install" : it.ghost ? "aria_again" : "aria_off", { name: it.name }));
      }
      ro.disabled = inst ? !!it.busy : !!it.restoring;
      if (inst) ro.hidden = !it.inst;
    }
    if (it.ghost && !it.restoring && el._cd !== it.until) { // the bar acts as a countdown
      el._cd = it.until;
      const left = Math.max(0, it.until - Date.now());
      p.bar.hidden = false;
      el._cdA?.cancel(); // a Web Animation rather than a transition, so it survives the row moving within the list
      el._cdA = p.bi.animate([{ width: `${(left / it.ms) * 100}%` }, { width: "0%" }], { duration: left, easing: "linear", fill: "forwards" });
    }
    if (!it.ghost && el._cd) { el._cd = null; el._cdA?.cancel(); el._cdA = null; }
    el.classList.toggle("lit", it.lit !== undefined && !it.ghost);
    if (it.lit !== undefined) el.style.setProperty("--lv", it.lit.toFixed(2));
    if (p._ic !== it.icon) { p._ic = it.icon; p.ri.innerHTML = ico(it.icon); }
    if (p.rn.textContent !== it.name) p.rn.textContent = it.name;
    if (p.rs.textContent !== it.sub) p.rs.textContent = it.sub || "";
    const v = `${esc(it.val)}${it.unit ? `<small>${it.unit}</small>` : ""}`;
    if (p._v !== v) { p._v = v; p.rv.innerHTML = v; }
    p.rv.className = `rv${it.hot ? " hot" : ""}${it.dim ? " dim" : ""}`;
    if (!it.ghost) p.bar.hidden = it.bar === null;
    if (it.bar !== null && !it.ghost) {
      const w = `${(it.bar * 100).toFixed(1)}%`;
      if (p.bi.style.width !== w) {
        if (!p._barOn && this._anim) { p.bi.style.width = "0"; requestAnimationFrame(() => requestAnimationFrame(() => { p.bi.style.width = w; })); }
        else p.bi.style.width = w;
      }
      p._barOn = true;
    }
    el.setAttribute("aria-label", it.aria);
    el.classList.remove("pend");
  }
  /* Entity state for the detail view */
  _detail(id) {
    const c = this._config, p = c.preset, P = this._P, h = this._hass, st = h.states[id], now = Date.now(), T = this._T;
    const W = { on: T(`on_${p}`), off: T(`off_${p}`), count: T(`count_${p}`), total: T(`total_${p}`), ev: T(`ev_${p}`), p };
    const area = this._areaName(id), name = this._name(id, st);
    const onIcon = p === "lights" ? this._iconOf(id) || lightType(norm(`${st?.attributes?.friendly_name || ""} ${id} ${area || ""}`)) : P.onIcon;
    const onRgb = p === "lights" ? lightRgb(st?.attributes) || P.rgb : P.rgb;
    const idleRgb = P.emptyRgb;
    if (!st) return { missing: true, unav: true, k: "off", W, name, area, rgb: SLATE, icon: "search", label: T("not_found"), since: now, dur: 0, onRgb, idleRgb, onIcon };
    const unav = BAD.includes(st.state), on = !unav && this._isOn(st), since = Date.parse(st.last_changed) || now, dur = now - since;
    const warn = ["doors", "windows"].includes(p) ? num(c.warn_after) ?? 0 : 0;
    const alert = on && (P.alarm || (warn > 0 && dur >= warn * MIN));
    let label = unav ? T("offline") : on ? W.on : W.off;
    if (p === "custom" && !unav) label = h.formatEntityState ? h.formatEntityState(st) : st.state;
    if (p === "lights" && on && num(st.attributes?.brightness) !== null) label = T("light_pct", { on: W.on, pct: Math.round((num(st.attributes.brightness) / 255) * 100) });
    return {
      st, W, name, area, unav, since, dur, warn: alert && warn ? warn : 0, alert, onRgb, idleRgb, onIcon,
      k: unav ? "off" : on ? "on" : "idle", label,
      rgb: unav ? SLATE : on ? (alert ? RED : onRgb) : idleRgb,
      icon: unav ? "off" : on ? onIcon : p === "lights" ? onIcon : P.icon,
    };
  }
  /* Row tap: opens the most suitable WOW view. Doors -> Door WOW, lights -> Light WOW (if loaded) */
  _openDetail(id, row) {
    const c = this._config, ta = c.tap_action;
    if (ta === "none") return;
    const st = this._hass?.states[id];
    // care rows open Home Assistant's own details: the battery's history, the device, the release notes
    if (ta === "more-info" || !st || c.preset === "care") { this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: id } })); return; }
    if (this._dlg || this._proxy) return;
    vibrate(8);
    const name = this._name(id, st);
    if (c.preset === "doors" && this._borrow("door-wow-card", { entity: id, name, tap_action: "fullscreen", invert: !!c.invert, warn_after: num(c.warn_after) ?? 10 }, row)) return;
    if (c.preset === "lights" && id.startsWith("light.") && this._borrow("light-wow-card", { entity: id, name, tap_action: "fullscreen" }, row)) return;
    const d = document.createElement("radar-wow-dialog");
    this._dlg = d;
    d.addEventListener("rwc-closed", () => { this._dlg = null; row?.focus?.({ preventScroll: true }); });
    document.body.appendChild(d);
    d.open(this, id, row);
  }
  /* Opens another WOW card's fullscreen view through a hidden instance of that card and its public openFullscreen() */
  _borrow(tag, cfg, row) {
    if (!customElements.get(tag)) return false;
    let el;
    try {
      if (!this._box) {
        this._box = document.createElement("div");
        this._box.setAttribute("aria-hidden", "true");
        this._box.style.cssText = "position:fixed;left:-10000px;top:0;width:360px;height:180px;overflow:hidden;opacity:0;pointer-events:none";
        this.shadowRoot.appendChild(this._box);
      }
      el = document.createElement(tag);
      el.setConfig({ theme: this._config.theme, animations: this.__wowAnim, ...(this._config.language ? { language: this._config.language } : {}), ...cfg });
      this._box.appendChild(el);
      el.hass = this._hass;
      if (typeof el.openFullscreen !== "function") throw new Error(`${tag} has no openFullscreen()`);
      const opened = el.openFullscreen({
        from: row,
        onClose: () => { setTimeout(() => { if (this._proxy === el) this._proxy = null; el.remove(); }, 0); row?.focus?.({ preventScroll: true }); },
      });
      if (!opened) throw new Error(`${tag} did not open its fullscreen view`);
      this._proxy = el;
      return true;
    } catch (err) {
      console.warn(`radar-wow-card: could not open ${tag}`, err);
      el?.remove();
      this._proxy = null;
      return false;
    }
  }

  _call(dom, svc, ids, after, msg = this._t("err_off")) {
    try {
      const r = this._hass.callService(dom, svc, { entity_id: ids });
      if (r && r.catch) r.catch((err) => { console.warn("radar-wow-card", err); after?.(); this._flash(msg); });
    } catch (err) { console.warn("radar-wow-card", err); after?.(); this._flash(msg); }
  }
  _flash(t) {
    const sm = this._el.sm;
    sm.textContent = t; sm.className = "sm hot";
    clearTimeout(this._flT); this._flT = setTimeout(() => this._update(), 4000);
  }
  _allOff() {
    const ids = (this._ids || []).filter((id) => { const st = this._hass.states[id]; return st && this._isOn(st); });
    if (!ids.length) return;
    vibrate(12);
    const b = this._el.hb;
    b.classList.add("busy"); b.innerHTML = `${ico("power")}<span>${esc(this._t("turning_off"))}</span>`;
    const rows = [...this._rowsEl.values()].filter((el) => el._it && !el._it.ghost);
    rows.forEach((el) => el.classList.add("pend"));
    const ms = this._startGrace(rows);
    if (ms) this._bulk = { ids, until: Date.now() + ms };
    this._call("light", "turn_off", ids, () => { b.classList.remove("busy"); this._bulk = null; ids.forEach((id) => this._grace.delete(id)); this._update(); });
    setTimeout(() => { b.classList.remove("busy"); this._update(); }, 6000);
  }
  /* Remembers each row's state and position so turning it off can be undone */
  _startGrace(rows) {
    const ms = Math.max(0, num(this._config.undo_seconds) ?? 5) * 1000;
    if (!ms) return 0;
    const order = [...this._el.list.children].filter((x) => !x.classList.contains("out"));
    const until = Date.now() + ms;
    rows.forEach((el) => { const it = el._it; if (it) this._grace.set(it.id, { until, ms, idx: Math.max(0, order.indexOf(el)), name: it.name, c: it.c, icon: it.icon }); });
    this._armGrace();
    return ms;
  }
  _armGrace() {
    clearTimeout(this._graceT);
    if (!this._grace.size) return;
    const next = Math.min(...[...this._grace.values()].map((g) => g.until));
    this._graceT = setTimeout(() => { this._update(); this._armGrace(); }, Math.max(60, next - Date.now() + 40));
  }
  _restore(ids) {
    vibrate([6, 30, 6]);
    const until = Date.now() + 8000;
    ids.forEach((id) => { const g = this._grace.get(id); if (g) Object.assign(g, { restoring: true, until }); });
    this._armGrace();
    this._update();
    this._call("light", "turn_on", ids, () => { ids.forEach((id) => this._grace.delete(id)); this._update(); }, this._t("err_on"));
  }
  _undoAll() { const ids = this._bulk.ids; this._bulk = null; this._restore(ids.filter((id) => this._grace.has(id))); }
}

/* =====================================================================
 * Fullscreen detail (windows, presence, leaks, custom, etc.)
 * ===================================================================== */
const R_RANGES = { "24h": { label: "r_24h", long: "range_24h" }, "7d": { label: "r_7d", long: "range_7d" } }; // dictionary keys
const fWd = (t, lang) => { const s = new Date(t).toLocaleDateString(lang, { weekday: "short" }).replace(".", ""); return s.charAt(0).toUpperCase() + s.slice(1); };
const fDay = (t, lang) => new Date(t).toLocaleDateString(lang, { day: "numeric", month: "short" }).replace(".", "");
const dDur = (ms, T) => (ms < MIN ? T("dur_lt1") : fDur(ms, T));
const f1 = (v) => (Math.round(v * 10) / 10).toString();
async function fetchRows(hass, id, t0, t1) {
  const r = await globalThis.__wowView.ws(hass, {
    type: "history/history_during_period", start_time: new Date(t0).toISOString(), end_time: new Date(t1).toISOString(),
    entity_ids: [id], minimal_response: true, no_attributes: true, significant_changes_only: false,
  });
  return (r?.[id] || []).map((e) => ({
    t: e.lc != null ? e.lc * 1000 : e.lu != null ? e.lu * 1000 : Date.parse(e.last_changed || e.last_updated),
    s: e.s !== undefined ? e.s : e.state,
  })).filter((x) => !isNaN(x.t)).sort((a, b) => a.t - b.t);
}
/* History rows -> spans {a, b, k} where k = on | idle | off */
function segsOf(rows, t0, t1, cls) {
  const out = [];
  (rows || []).forEach((r, i) => {
    const a = Math.max(r.t, t0), b = Math.min(i + 1 < rows.length ? rows[i + 1].t : t1, t1);
    if (b <= a) return;
    const k = cls(r.s), l = out[out.length - 1];
    if (l && l.k === k && a - l.b < 1500) l.b = b; else out.push({ a, b, k });
  });
  return out;
}
function statsOf(segs, t0) {
  const ons = segs.filter((s) => s.k === "on"), started = ons.filter((s) => s.a > t0 + 1000);
  const total = ons.reduce((x, s) => x + s.b - s.a, 0);
  const longest = ons.reduce((m, s) => (!m || s.b - s.a > m.b - m.a ? s : m), null);
  const off = segs.filter((s) => s.k === "off").reduce((x, s) => x + s.b - s.a, 0);
  return { ons, count: started.length, total, longest, off, last: started[started.length - 1] };
}

const DLG_CSS = `
:host{position:fixed;inset:0;z-index:10000;display:block}
.ov{position:absolute;inset:0;background:#0a0c11;color:#fff;font-family:var(--ha-font-family-body,var(--primary-font-family,Roboto,-apple-system,"Segoe UI",sans-serif));-webkit-font-smoothing:antialiased;overflow:hidden;--acc:rgb(var(--rgb))}
.ov.closing{pointer-events:none}
.aur{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.aur i{position:absolute;border-radius:50%;filter:blur(80px);opacity:.3;animation:float 18s ease-in-out infinite alternate;transition:background 1s,opacity 1s}
.aur i:nth-child(1){width:70vmax;height:70vmax;left:-25vmax;top:-38vmax;background:rgb(var(--rgb))}
.aur i:nth-child(2){width:50vmax;height:50vmax;right:-26vmax;top:20vh;background:rgb(var(--rgb));animation-duration:23s;opacity:.14}
.ov.idle .aur i{opacity:.12}.ov.off .aur i{opacity:.05}
.scroll{position:absolute;inset:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.in{max-width:720px;margin:0 auto;padding:calc(env(safe-area-inset-top,0px) + 14px) 16px calc(env(safe-area-inset-bottom,0px) + 30px);box-sizing:border-box;animation:fadein .45s .1s both}
.top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.nm{font-size:20px;font-weight:500;line-height:1.25}
.dt{font-size:13px;opacity:.65;margin-top:2px}
.x{all:unset;cursor:pointer;width:38px;height:38px;border-radius:50%;background:rgba(255,255,255,.1);display:grid;place-items:center;flex:none;transition:transform .2s,background .2s}
.x:hover{background:rgba(255,255,255,.18)}.x:active{transform:scale(.9)}.x:focus-visible{box-shadow:0 0 0 2px #fff}
.x svg{width:20px;height:20px}
.hero{display:flex;flex-direction:column;align-items:center;text-align:center;margin:22px 0 4px}
.orb{position:relative;width:112px;height:112px;border-radius:50%;display:grid;place-items:center;background:rgba(var(--rgb),.16);color:var(--acc);box-shadow:0 0 0 10px rgba(var(--rgb),.06),0 0 60px rgba(var(--rgb),.35);transition:background .6s,color .6s,box-shadow .6s}
.orb .ico{width:52px;height:52px;stroke-width:1.6}
.orb .hai{--mdc-icon-size:52px}
.idle .orb,.off .orb{box-shadow:0 0 0 10px rgba(var(--rgb),.05)}
.orb.flip{animation:pop .5s cubic-bezier(.2,.9,.3,1.4)}
.on .orb::after{content:"";position:absolute;inset:-10px;border-radius:50%;border:2px solid rgba(var(--rgb),.5);animation:ring 2.4s ease-out infinite}
.hst{display:inline-flex;align-items:center;gap:7px;margin-top:18px;padding:7px 15px;border-radius:999px;background:rgba(var(--rgb),.16);color:var(--acc);font-weight:600;font-size:15.5px;transition:background .6s,color .6s}
.hsince{font-size:14px;opacity:.72;margin-top:9px;font-variant-numeric:tabular-nums;min-height:19px}
.hsince.hot{opacity:1;color:var(--acc);font-weight:500}
.bigact{all:unset;box-sizing:border-box;cursor:pointer;margin-top:18px;min-width:210px;height:54px;padding:0 26px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;gap:10px;background:rgb(var(--rgb));color:#0b0d12;font-weight:600;font-size:16px;box-shadow:0 10px 30px rgba(var(--rgb),.3);transition:transform .15s,opacity .2s,background .4s;-webkit-tap-highlight-color:transparent}
.bigact:active{transform:scale(.97)}.bigact:focus-visible{box-shadow:0 0 0 3px #fff}
.bigact .ico{width:20px;height:20px;stroke-width:2.3}
.bigact.busy{opacity:.6;pointer-events:none}
.bigact[hidden]{display:none}
.rgs{position:sticky;top:0;z-index:3;display:flex;gap:6px;padding:10px 0;margin:16px 0 0}
.rgs::before{content:"";position:absolute;left:-16px;right:-16px;top:0;bottom:-16px;-webkit-mask-image:linear-gradient(#000 78%,transparent);mask-image:linear-gradient(#000 78%,transparent);background:rgba(10,12,17,.9);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);opacity:0;transition:opacity .2s;z-index:-1}
.rgs.stuck::before{opacity:1}
.rg{all:unset;cursor:pointer;flex:1;text-align:center;padding:8px 0;border-radius:999px;background:rgba(255,255,255,.07);font-size:13.5px;font-weight:500;transition:background .3s,color .3s,transform .2s;-webkit-tap-highlight-color:transparent}
.rg:active{transform:scale(.95)}.rg:focus-visible{box-shadow:0 0 0 2px #fff}
.rg.on{background:rgb(var(--rgb));color:#0b0d12}
.panel{margin-top:14px;min-height:40vh}
.card{background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.085);border-radius:20px;padding:14px 16px;margin-bottom:12px}
.card h3{margin:0 0 10px;font-size:11.5px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;opacity:.6;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.leg{margin-left:auto;display:flex;gap:10px;text-transform:none;letter-spacing:0;font-weight:500;font-size:11.5px;flex-wrap:wrap}
.leg span{display:flex;align-items:center;gap:4px}
.leg b{display:inline-block;width:10px;height:10px;border-radius:3px}
.enter .card{animation:upin .5s cubic-bezier(.2,.8,.2,1) both}
.enter .card:nth-child(2){animation-delay:.05s}.enter .card:nth-child(3){animation-delay:.1s}.enter .card:nth-child(4){animation-delay:.15s}
.enter .seg{animation:grow .6s cubic-bezier(.2,.8,.2,1) both;transform-box:fill-box;transform-origin:left}
.ins{font-size:15.5px;line-height:1.55}
.ins b{font-weight:600;color:var(--acc)}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}
.st{background:rgba(255,255,255,.06);border-radius:14px;padding:10px 12px;min-width:0;position:relative;overflow:hidden}
.st::after{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:rgb(var(--c));opacity:.75}
.st .l{font-size:12px;opacity:.65}
.st .v{font-size:20px;font-weight:500;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.st .s{font-size:12px;opacity:.65;margin-top:1px}
.chart{position:relative;touch-action:pan-y;user-select:none;-webkit-user-select:none;cursor:crosshair}
.chart svg{display:block;width:100%;overflow:visible}
.chart text{fill:#fff;font-family:inherit}
.ax{font-size:10.5px;opacity:.5}
.dl{font-size:11.5px;opacity:.75}
.cur{stroke:rgba(255,255,255,.6);stroke-width:1;stroke-dasharray:3 3}
.tip{position:absolute;top:0;left:0;transform:translate(-50%,-100%);background:rgba(16,19,27,.94);border-radius:10px;padding:5px 10px;font-size:12.5px;white-space:nowrap;pointer-events:none;border:1px solid rgba(255,255,255,.14);line-height:1.35;z-index:2}
.tip b{font-weight:600}
.tip i{display:inline-block;width:8px;height:8px;border-radius:50%;margin:0 5px 0 8px}
.e{display:flex;align-items:center;gap:12px;padding:10px 2px;border-top:1px solid rgba(255,255,255,.06);font-size:14px}
.e:first-child{border-top:0}
.e .d{width:30px;height:30px;border-radius:50%;flex:none;display:grid;place-items:center;background:rgba(var(--c),.15);color:rgb(var(--c))}
.e .d .ico{width:16px;height:16px;stroke-width:2.1}
.e .w{flex:1;min-width:0}
.e .w small{display:block;font-size:12px;opacity:.6;margin-top:1px}
.e .r{font-variant-numeric:tabular-nums;opacity:.85;white-space:nowrap}
.e .r.now{color:rgb(var(--c));opacity:1;font-weight:600}
.skel{height:110px;border-radius:14px;background:linear-gradient(90deg,rgba(255,255,255,.04),rgba(255,255,255,.1),rgba(255,255,255,.04));background-size:200% 100%;animation:sk 1.2s linear infinite}
.skel.s{height:52px}
.empty{font-size:14px;opacity:.78;line-height:1.55}
.foot{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:6px;font-size:12px;opacity:.75;flex-wrap:wrap}
.btn{all:unset;cursor:pointer;padding:8px 14px;border-radius:999px;background:rgba(255,255,255,.1);font-size:13px;font-weight:500;display:inline-flex;align-items:center;gap:6px}
.btn:hover{background:rgba(255,255,255,.16)}.btn:focus-visible{box-shadow:0 0 0 2px #fff}
.ico{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;overflow:visible}
.ico .f{fill:currentColor;stroke:none}
.hai{display:inline-flex}
/* light theme */
.ov.lt{background:#f3f5f9;color:#1b1f2a;--acc:color-mix(in srgb,rgb(var(--rgb)) 70%,#000)}
.ov.lt .aur i{opacity:.18}.ov.lt.idle .aur i{opacity:.1}.ov.lt.off .aur i{opacity:.05}
.lt .x{background:rgba(15,23,42,.06)}.lt .x:hover{background:rgba(15,23,42,.1)}.lt .x:focus-visible{box-shadow:0 0 0 2px #1b1f2a}
.lt .orb{box-shadow:0 0 0 10px rgba(var(--rgb),.07),0 0 50px rgba(var(--rgb),.25)}
.lt .rgs::before{background:rgba(243,245,249,.9)}
.lt .rg{background:rgba(15,23,42,.06)}
.lt .card{background:rgba(255,255,255,.8);border-color:rgba(15,23,42,.07);box-shadow:0 1px 3px rgba(15,23,42,.05)}
.lt .st{background:rgba(15,23,42,.04)}
.lt .chart text{fill:#1b1f2a}
.lt .cur{stroke:rgba(15,23,42,.45)}
.lt .tip{background:rgba(255,255,255,.97);border-color:rgba(15,23,42,.1);color:#1b1f2a;box-shadow:0 4px 14px rgba(15,23,42,.12)}
.lt .e{border-top-color:rgba(15,23,42,.07)}
.lt .e .d,.lt .e .r.now{color:color-mix(in srgb,rgb(var(--c)) 70%,#000)}
.lt .skel{background:linear-gradient(90deg,rgba(15,23,42,.04),rgba(15,23,42,.09),rgba(15,23,42,.04));background-size:200% 100%}
.lt .btn{background:rgba(15,23,42,.07)}.lt .btn:hover{background:rgba(15,23,42,.11)}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none !important}}
@keyframes float{to{transform:translate(8vmax,6vmax) scale(1.12)}}
@keyframes fadein{from{opacity:0}}
@keyframes upin{from{opacity:0;transform:translateY(14px)}}
@keyframes grow{from{transform:scaleX(0)}}
@keyframes sk{from{background-position:200% 0}to{background-position:-200% 0}}
@keyframes pop{40%{transform:scale(1.12)}}
@keyframes ring{0%{transform:scale(.92);opacity:.9}100%{transform:scale(1.25);opacity:0}}
`;

let RWC_UID = 0;
class RadarWowDialog extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: "open" }); this._tok = 0; this._uid = ++RWC_UID; }
  get lang() { return this._card._lang; }
  get T() { return this._card._T; }
  /* Static view strings (re-applied when the language changes) */
  _static() {
    const T = this.T, r = this.shadowRoot;
    r.querySelector(".x").setAttribute("aria-label", T("close"));
    r.querySelector(".mi").textContent = T("more_info");
    this._el.rgs.forEach((b) => { b.textContent = T(R_RANGES[b.dataset.r].label); });
    this._el.ov.setAttribute("lang", this._card._tl);
  }
  relang() { if (!this._el || this._closing) return; this._static(); this.refresh(); this._load(true); }
  open(card, id, row) {
    this._card = card; this._id = id; this._row = row; this._r = "24h";
    const r = this.shadowRoot;
    r.innerHTML = `<style>${DLG_CSS}</style>
<div class="ov" role="dialog" aria-modal="true">
  <div class="aur"><i></i><i></i></div>
  <div class="scroll"><div class="in">
    <div class="top"><div><div class="nm"></div><div class="dt"></div></div>
      <button class="x"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="hero"><div class="orb"></div><div class="hst"></div><div class="hsince"></div><button class="bigact" hidden></button></div>
    <nav class="rgs">${Object.entries(R_RANGES).map(([k, v]) => `<button class="rg" data-r="${k}"></button>`).join("")}</nav>
    <div class="panel"></div>
    <div class="foot"><span class="upd"></span><button class="btn mi"></button></div>
  </div></div>
</div>`;
    const $ = (s) => r.querySelector(s);
    this._el = { ov: $(".ov"), scroll: $(".scroll"), panel: $(".panel"), nm: $(".nm"), dt: $(".dt"), orb: $(".orb"), hst: $(".hst"), hsince: $(".hsince"), act: $(".bigact"), rgs: [...r.querySelectorAll(".rg")], nav: $(".rgs"), upd: $(".upd") };
    $(".x").addEventListener("click", () => this.close());
    globalThis.__wowSwipe?.($(".ov"), $(".scroll"), () => this.close());
    $(".mi").addEventListener("click", () => { card.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: id } })); this.close(); });
    this._el.act.addEventListener("click", () => this._toggle());
    this._el.rgs.forEach((b) => b.addEventListener("click", () => this.setRange(b.dataset.r)));
    let sx = null, sy = 0;
    this._el.panel.addEventListener("pointerdown", (e) => { if (e.target.closest(".chart")) { sx = null; return; } sx = e.clientX; sy = e.clientY; });
    this._el.panel.addEventListener("pointerup", (e) => {
      if (sx === null) return;
      const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
      if (Math.abs(dx) > 70 && Math.abs(dy) < 45) this.setRange(dx < 0 ? "7d" : "24h");
    });
    this._onKey = (e) => { if (e.key === "Escape") this.close(); };
    document.addEventListener("keydown", this._onKey);
    this._el.scroll.addEventListener("scroll", () => this._el.nav.classList.toggle("stuck", this._el.scroll.scrollTop > this._el.nav.offsetTop - 2), { passive: true });
    this._ro = new ResizeObserver(() => { const w = this._el.panel.clientWidth; if (w && w !== this._lw) { this._lw = w; this._mount(); } });
    this._ro.observe(this._el.panel);
    this._prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    this._el.ov.classList.toggle("lt", card._dark === false);
    this._static();
    this.refresh();
    this.setRange(this._r, true);
    this._tick = setInterval(() => this.refresh(), 15e3);
    $(".x").focus({ preventScroll: true, focusVisible: false });
    const rect = row?.getBoundingClientRect();
    if (rect && rect.width && card._config.animations !== false && this._el.ov.animate && !reduceMotion()) {
      this._from = this._clip(rect);
      this._el.ov.animate([{ clipPath: this._from }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }], { duration: 440, easing: "cubic-bezier(.2,.85,.25,1)" });
    }
  }
  _clip(rc) { const W = window.innerWidth, H = window.innerHeight; return `inset(${Math.max(0, rc.top)}px ${Math.max(0, W - rc.right)}px ${Math.max(0, H - rc.bottom)}px ${Math.max(0, rc.left)}px round 12px)`; }
  close(instant) {
    if (this._closing) return;
    this._closing = true;
    clearInterval(this._tick);
    const done = () => {
      this._ro?.disconnect();
      document.removeEventListener("keydown", this._onKey);
      document.documentElement.style.overflow = this._prevOverflow || "";
      this.remove();
      this.dispatchEvent(new CustomEvent("rwc-closed"));
    };
    if (instant || !this._from || !this._el.ov.animate) return done();
    this._el.ov.classList.add("closing");
    const rc = this._row?.isConnected ? this._row.getBoundingClientRect() : null;
    const a = this._el.ov.animate([{ clipPath: "inset(0px 0px 0px 0px round 0px)", opacity: 1 }, { clipPath: rc && rc.width ? this._clip(rc) : this._from, opacity: 0.3 }], { duration: 320, easing: "cubic-bezier(.4,0,.6,1)", fill: "forwards" });
    a.onfinish = done;
  }
  _toggle() {
    const S = this._card._detail(this._id);
    if (!S.st || S.unav) return;
    vibrate(10);
    this._el.act.classList.add("busy");
    this._busyLc = S.st.last_changed;
    this._card._call(this._id.split(".")[0], "toggle", this._id, () => { this._busyLc = null; this._el.act.classList.remove("busy"); }, this._card._t("err_toggle"));
    clearTimeout(this._busyT); this._busyT = setTimeout(() => { this._busyLc = null; this.refresh(); }, 8000);
  }
  refresh() {
    if (!this._card || this._closing || !this._el) return;
    const card = this._card, S = card._detail(this._id), e = this._el, lang = this.lang, T = this.T;
    e.ov.style.setProperty("--rgb", S.rgb);
    ["on", "idle", "off"].forEach((k) => e.ov.classList.toggle(k, k === S.k));
    e.ov.classList.toggle("lt", card._dark === false);
    e.nm.textContent = S.name;
    e.dt.textContent = `${S.area && norm(S.area) !== norm(S.name) ? `${S.area} · ` : ""}${new Date().toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" })}`;
    if (S.icon !== this._icK) {
      const had = this._icK !== undefined;
      this._icK = S.icon; e.orb.innerHTML = ico(S.icon);
      if (had) { e.orb.classList.remove("flip"); void e.orb.offsetWidth; e.orb.classList.add("flip"); }
    }
    e.hst.textContent = S.label;
    let t = "", hot = false;
    if (S.missing) t = T("hs_missing", { id: this._id });
    else if (S.unav) t = cap(T("hs_nodata", { since: fSince(S.since, lang, T) }));
    else if (S.k === "on") { t = cap(T("hs_on", { since: fSince(S.since, lang, T), dur: S.dur < MIN ? T("ago_now") : fDur(S.dur, T) })); if (S.alert && S.warn) { t += ` · ${T("hs_over", { w: S.warn })}`; hot = true; } else if (S.alert) hot = true; }
    else t = cap(fSince(S.since, lang, T));
    e.hsince.textContent = t;
    e.hsince.className = `hsince${hot ? " hot" : ""}`;
    e.upd.textContent = S.st ? T("last_change", { t: fTime(S.since, lang) }) : "";
    // large toggle only for lights (and other switchable entities)
    const canT = !S.unav && !!S.st && ["light", "switch", "input_boolean", "fan"].includes(this._id.split(".")[0]);
    e.act.hidden = !canT;
    if (canT) {
      if (this._busyLc && this._busyLc !== S.st.last_changed) { this._busyLc = null; e.act.classList.remove("busy"); }
      e.act.innerHTML = `${ico("power")}${esc(T(S.k === "on" ? "act_off" : "act_on"))}`;
      e.act.setAttribute("aria-label", T(S.k === "on" ? "aria_off" : "aria_on", { name: S.name }));
    }
    const sig = S.st ? `${S.st.state}|${S.st.last_changed}` : "";
    if (this._sig && sig !== this._sig) { clearTimeout(this._relT); this._relT = setTimeout(() => this._load(true), 1200); }
    this._sig = sig;
  }
  setRange(k, first) {
    if (!R_RANGES[k]) k = "24h";
    if (k === this._r && !first) return;
    this._r = k;
    this._el.rgs.forEach((b) => { b.classList.toggle("on", b.dataset.r === k); b.setAttribute("aria-pressed", String(b.dataset.r === k)); });
    if (!first) { const t = this._el.nav.offsetTop; if (this._el.scroll.scrollTop > t) this._el.scroll.scrollTo({ top: t, behavior: "smooth" }); }
    this._load();
  }
  async _load(quiet) {
    const tok = ++this._tok, card = this._card, p = this._el.panel;
    if (!quiet) { p.classList.remove("enter"); p.innerHTML = `<div class="card"><div class="skel s"></div></div><div class="card"><div class="skel"></div></div><div class="card"><div class="skel"></div></div>`; globalThis.__wowView.show(p, card._tl); }
    let out;
    try {
      const now = Date.now(), t0 = this._r === "7d" ? startOfDay(now) - 6 * DAY : now - 24 * HR;
      if (!card._hass.callWS) throw new Error("sin websocket");
      const rows = await fetchRows(card._hass, this._id, t0, now);
      if (tok !== this._tok || this._closing) return;
      out = this._build(rows, t0, now);
    } catch (err) {
      console.error("radar-wow-card", err);
      out = { html: `<div class="card"><div class="empty">${esc(this.T("hist_err"))}</div><div style="margin-top:12px"><button class="btn retry">${ico("undo")}${esc(this.T("retry"))}</button></div></div>`, chart: null };
    }
    if (tok !== this._tok || this._closing) return;
    p.innerHTML = out.html;
    p.querySelector(".retry")?.addEventListener("click", () => this._load());
    this._chart = out.chart;
    if (!quiet && card._config.animations !== false) { void p.offsetWidth; p.classList.add("enter"); }
    this._lw = p.clientWidth;
    this._mount();
  }
  _mount() { const h = this._el.panel.querySelector(".tl"); if (h && this._chart) this._timeline(h, this._chart); }
  _box(title, body, extra = "") { return `<div class="card">${title ? `<h3>${title}${extra}</h3>` : ""}${body}</div>`; }
  _build(rows, t0, t1) {
    const card = this._card, lang = this.lang, T = this.T, S = card._detail(this._id), W = S.W, c = card._config, p = c.preset;
    const range = T(R_RANGES[this._r].long), D = (ms) => dDur(ms, T);
    const cls = (s) => (BAD.includes(s) || s == null ? "off" : card._isOn({ state: s, attributes: S.st?.attributes || {} }) ? "on" : "idle");
    const segs = segsOf(rows, t0, t1, cls);
    if (!segs.length) return { html: this._box("", `<div class="empty">${esc(T("hist_none"))}</div>`), chart: null };
    const warn = ["doors", "windows"].includes(p) ? num(c.warn_after) ?? 0 : 0;
    const st = statsOf(segs, t0), span = t1 - Math.max(t0, rows[0]?.t ?? t0);
    const when = (t) => (this._r === "24h" ? T("w_at", { t: fTime(t, lang) }) : T("w_wd_at", { d: fWd(t, lang).toLowerCase(), t: fTime(t, lang) }));
    const onRgb = S.onRgb;
    let ins;
    if (!st.count && !st.total) ins = T(`ins_none_${p}`, { range });
    else {
      ins = cap(T(`ins_${p}`, { range, times: T("times", { n: st.count }), dur: D(st.total) }));
      if (st.longest && st.count > 1) ins += ` ${T("ins_longest", { when: when(st.longest.a), dur: D(st.longest.b - st.longest.a) })}`;
      const late = st.ons.filter((s) => warn > 0 && s.b - s.a > warn * MIN).length;
      if (late) ins += ` ${T("ins_late", { n: late, w: warn })}`;
    }
    if (st.off > MIN) ins += ` ${T("ins_off", { dur: D(st.off) })}`;
    if (S.k === "on" && !S.unav && S.dur >= MIN) ins += ` ${T(`ins_now_${p}`, { dur: D(S.dur) })}`;
    if (card._tl === "zh-Hans") ins = ins.replace(/([。，！？])\s+/g, "$1"); // Chinese: no spaces between sentences
    ins = ins.replace(/\.(<\/b>)?\./g, ".$1"); // "53 Min.." -> "53 Min." (abbreviation at sentence end)
    let days;
    if (this._r === "7d") { days = []; for (let i = 0; i < 7; i++) { const a = new Date(t0); a.setDate(a.getDate() + i); const b = new Date(a); b.setDate(b.getDate() + 1); days.push({ a: a.getTime(), b: b.getTime(), label: i === 6 ? T("today") : fWd(a, lang) }); } }
    else days = [{ a: t0, b: t1, label: "" }];
    const chart = { days, segs, warn, t1, week: this._r === "7d", onRgb, idleRgb: S.idleRgb, W };
    const leg = `<span class="leg"><span><b style="background:rgb(${onRgb})"></b>${esc(W.on)}</span>${warn > 0 ? `<span><b style="background:rgb(${RED})"></b>${esc(T("over_w", { w: warn }))}</span>` : ""}${st.off ? `<span><b style="background:rgba(${SLATE},.55)"></b>${esc(T("offline"))}</span>` : ""}</span>`;
    const stat = (l, v, s, col) => `<div class="st" style="--c:${col}"><div class="l">${esc(l)}</div><div class="v">${esc(v)}</div>${s ? `<div class="s">${esc(s)}</div>` : ""}</div>`;
    const at = (t) => (this._r === "24h" ? fTime(t, lang) : `${fWd(t, lang)} ${fTime(t, lang)}`);
    const stats = [
      stat(W.count, `${st.count}`, st.last ? T("last_at", { t: at(st.last.a) }) : T("none"), onRgb),
      stat(W.total, D(st.total), T("pct_time", { p: Math.round((st.total / Math.max(span, 1)) * 100) }), onRgb),
      st.count ? stat(T("avg"), D(st.total / Math.max(1, st.ons.length)), "", "56,189,248") : "",
      st.longest ? stat(T("longest"), D(st.longest.b - st.longest.a), at(st.longest.a), warn && st.longest.b - st.longest.a > warn * MIN ? RED : onRgb) : "",
      st.off > MIN ? stat(T("offline"), D(st.off), "", SLATE) : "",
    ].join("");
    const evs = segs.filter((s) => s.k === "on" || (s.k === "off" && s.b - s.a > MIN)).slice(-12).reverse();
    const evH = evs.map((s) => {
      const live = s.b >= t1 - 2000, d = s.b - s.a, isOff = s.k === "off", late = warn && d > warn * MIN;
      const col = isOff ? SLATE : late ? RED : onRgb;
      const day = this._r === "7d" || startOfDay(s.a) !== startOfDay(t1) ? `${fWd(s.a, lang)} ${fDay(s.a, lang)} · ` : "";
      return `<div class="e" style="--c:${col}"><span class="d">${ico(isOff ? "off" : S.onIcon)}</span><span class="w">${esc(isOff ? T("offline") : W.on)}<small>${day}${fTime(s.a, lang)}${live ? "" : ` – ${fTime(s.b, lang)}`}</small></span><span class="r${live ? " now" : ""}">${esc(live ? T("now_dur", { dur: D(d) }) : D(d))}</span></div>`;
    }).join("");
    const html = this._box("", `<div class="ins">${ins}</div>`)
      + this._box(esc(T(this._r === "7d" ? "b_day" : "b_tl")), `<div class="chart tl"></div>`, leg)
      + this._box(esc(T("b_sum")), `<div class="stats">${stats}</div>`)
      + (evH ? this._box(esc(W.ev), `<div>${evH}</div>`) : "");
    return { html, chart };
  }
  /* One row for 24 h, seven for the week. Scrubbing reveals the value at each point in time */
  _timeline(host, spec) {
    const W = host.clientWidth;
    if (W < 80) return;
    const lt = this._card._dark === false, INK = lt ? "15,23,42" : "255,255,255", lang = this.lang, week = spec.week;
    const padL = week ? 40 : 4, padR = 4, rowH = week ? 20 : 46, gap = week ? 9 : 0, top = 6, bottom = 22;
    const n = spec.days.length, H = top + n * rowH + (n - 1) * gap + bottom, plotW = W - padL - padR;
    const hatch = `rz${this._uid}`;
    let s = `<defs><pattern id="${hatch}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="rgba(${SLATE},.15)"/><line x1="0" y1="0" x2="0" y2="5" stroke="rgba(${SLATE},.7)" stroke-width="1.6"/></pattern></defs>`;
    const rows = spec.days.map((d, i) => ({ ...d, y: top + i * (rowH + gap), X: (t) => padL + ((t - d.a) / (d.b - d.a)) * plotW }));
    rows.forEach((r, i) => {
      s += `<rect x="${padL}" y="${r.y}" width="${f1(plotW)}" height="${rowH}" rx="${week ? 5 : 9}" fill="rgba(${spec.idleRgb},${lt ? 0.16 : 0.12})"/>`;
      if (r.b > spec.t1) { const x = r.X(spec.t1); s += `<rect x="${f1(x)}" y="${r.y}" width="${f1(padL + plotW - x)}" height="${rowH}" fill="${lt ? "#f3f5f9" : "#101218"}" opacity=".85"/><line x1="${f1(x)}" x2="${f1(x)}" y1="${r.y - 2}" y2="${r.y + rowH + 2}" stroke="rgba(${INK},.5)"/>`; }
      if (week) s += `<text class="dl" x="0" y="${f1(r.y + rowH / 2 + 4)}">${r.label}</text>`;
      spec.segs.forEach((g) => {
        if (g.k === "idle" || g.b <= r.a || g.a >= r.b) return;
        const a = Math.max(g.a, r.a), b = Math.min(g.b, r.b), x0 = r.X(a), x1 = r.X(b), w = Math.max(1.6, x1 - x0);
        const dl = `style="animation-delay:${(i * 0.05).toFixed(2)}s"`;
        if (g.k === "off") { s += `<rect class="seg" ${dl} x="${f1(x0)}" y="${r.y}" width="${f1(w)}" height="${rowH}" fill="url(#${hatch})"/>`; return; }
        s += `<rect class="seg" ${dl} x="${f1(x0)}" y="${r.y}" width="${f1(w)}" height="${rowH}" rx="1.5" fill="rgb(${spec.onRgb})"/>`;
        if (spec.warn > 0 && g.b - g.a > spec.warn * MIN) {
          const wa = Math.max(g.a + spec.warn * MIN, r.a);
          if (wa < b) s += `<rect class="seg" ${dl} x="${f1(r.X(wa))}" y="${r.y}" width="${f1(Math.max(1.6, x1 - r.X(wa)))}" height="${rowH}" rx="1.5" fill="rgb(${RED})"/>`;
        }
      });
    });
    const yb = H - 6, r0 = rows[0];
    if (week) [0, 6, 12, 18, 24].forEach((hh) => { const x = padL + (hh / 24) * plotW; s += `<text class="ax" x="${f1(x)}" y="${yb}" text-anchor="${hh === 0 ? "start" : hh === 24 ? "end" : "middle"}">${RW_WI.hour(hh, lang)}</text>`; });
    else {
      const d0 = new Date(r0.a); d0.setMinutes(0, 0, 0);
      let t = d0.getTime() + HR;
      while (new Date(t).getHours() % 3) t += HR;
      for (; t < r0.b - 30 * MIN; t += 3 * HR) { const hh = new Date(t).getHours(), x = r0.X(t); if (x < padL + 12 || x > W - 52) continue; s += `<line x1="${f1(x)}" x2="${f1(x)}" y1="${r0.y + rowH}" y2="${r0.y + rowH + 4}" stroke="rgba(${INK},.3)"/><text class="ax" x="${f1(x)}" y="${yb}" text-anchor="middle">${hh === 0 ? fWd(t, lang) : RW_WI.hour(t, lang)}</text>`; }
      s += `<text class="ax" x="${W - padR}" y="${yb}" text-anchor="end">${esc(this.T("now"))}</text>`;
    }
    s += `<line class="cur" x1="0" x2="0" y1="0" y2="0" style="display:none"/>`;
    host.innerHTML = `<svg viewBox="0 0 ${f1(W)} ${H}" height="${H}">${s}</svg><div class="tip" style="display:none"></div>`;
    const svg = host.querySelector("svg"), tip = host.querySelector(".tip"), cur = host.querySelector(".cur");
    const show = (e) => {
      const rc = svg.getBoundingClientRect(), x = clamp(e.clientX - rc.left, padL, W - padR), y = e.clientY - rc.top;
      const i = week ? clamp(Math.floor((y - top + gap / 2) / (rowH + gap)), 0, n - 1) : 0, r = rows[i];
      const t = r.a + ((x - padL) / plotW) * (r.b - r.a);
      cur.style.display = ""; cur.setAttribute("x1", f1(x)); cur.setAttribute("x2", f1(x)); cur.setAttribute("y1", r.y - 3); cur.setAttribute("y2", r.y + rowH + 3);
      let h;
      if (t > spec.t1) h = `<b>${fTime(t, lang)}</b> · ${esc(this.T("tl_future"))}`;
      else {
        const g = spec.segs.find((q) => t >= q.a && t < q.b), k = g ? g.k : "idle";
        const col = k === "off" ? SLATE : k === "on" ? (spec.warn && g.b - g.a > spec.warn * MIN ? RED : spec.onRgb) : spec.idleRgb;
        const lab = esc(k === "off" ? this.T("offline") : k === "on" ? spec.W.on : spec.W.off);
        h = `<b>${week ? `${fWd(t, lang)} ` : ""}${fTime(t, lang)}</b><i style="background:rgb(${col})"></i>${lab}${g ? ` · ${fTime(g.a, lang)}–${g.b >= spec.t1 - 2000 ? esc(this.T("now")) : fTime(g.b, lang)} (${esc(dDur(g.b - g.a, this.T))})` : ""}`;
      }
      tip.innerHTML = h; tip.style.display = "";
      tip.style.top = `${r.y - 4}px`;
      const tw = tip.offsetWidth; tip.style.left = `${clamp(x, tw / 2, W - tw / 2)}px`;
    };
    const hide = () => { cur.style.display = "none"; tip.style.display = "none"; };
    host.onpointermove = show; host.onpointerdown = show; host.onpointerleave = hide;
    host.onpointerup = (e) => { if (e.pointerType !== "mouse") setTimeout(hide, 1800); };
  }
}
if (!customElements.get("radar-wow-dialog")) customElements.define("radar-wow-dialog", RadarWowDialog);

/* =====================================================================
 * Visual editor
 * ===================================================================== */
const S_SEL = (opts) => ({ select: { mode: "dropdown", options: opts.map(([value, label]) => ({ value, label })) } });
/* The schema is built through the translator so the editor switches language immediately */
function edSchema(p, T, lg) {
  const P = PRESETS[p], ent = { multiple: true };
  if (P.filter) ent.filter = P.filter;
  return [
    { name: "name", selector: { text: {} } },
    { name: "entities", selector: { entity: ent } },
    { name: "exclude_prefix", selector: { text: {} } },
    p === "custom" ? { name: "active_states", selector: { text: {} } } : null,
    { type: "grid", name: "", flatten: true, schema: [
      p === "lights" ? { name: "undo_seconds", selector: { number: { min: 0, max: 30, step: 1, mode: "box", unit_of_measurement: "s" } } } : null,
      p === "care" ? { name: "battery_low", selector: { number: { min: 5, max: 80, step: 5, mode: "box", unit_of_measurement: "%" } } } : null,
      ["doors", "windows"].includes(p) ? { name: "warn_after", selector: { number: { min: 0, max: 600, step: 1, mode: "box", unit_of_measurement: "min" } } } : null,
      { name: "max_items", selector: { number: { min: 1, max: 30, step: 1, mode: "box" } } },
    ].filter(Boolean) },
    { type: "expandable", name: "", flatten: true, title: T("sec_adv"), schema: [
      { name: "exclude", selector: { entity: { multiple: true, ...(P.filter ? { filter: P.filter } : {}) } } },
      { name: "area", selector: { area: {} } },
      { name: "hide_when_empty", selector: { boolean: {} } },
      { name: "show_unavailable", selector: { boolean: {} } },
      P.bin || p === "custom" ? { name: "invert", selector: { boolean: {} } } : null,
      { name: "tap_action", selector: S_SEL([["fullscreen", T(P.care ? "o_mi" : "o_fs")], P.care ? null : ["more-info", T("o_mi")], ["none", T("o_none")]].filter(Boolean)) },
      { name: "theme", selector: S_SEL([["auto", T("o_theme_auto")], ["light", T("o_light")], ["dark", T("o_dark")]]) },
      { name: "animations", selector: globalThis.__wowSettings.animSel(lg) },
      { name: "language", selector: S_SEL([["auto", T("o_lang_auto")], ...RW_WI.LANGS.map((l) => [l, RW_WI.NAMES[l]])]) },
    ].filter(Boolean) },
  ].filter(Boolean);
}
const ED_HELP_KEYS = ["entities", "exclude_prefix", "active_states", "warn_after", "undo_seconds", "max_items", "hide_when_empty", "invert", "language"];
const ED_DEF = { max_items: 6, battery_low: 20, undo_seconds: 5, tap_action: "fullscreen", animations: "auto", hide_when_empty: false, theme: "auto", invert: false, language: "auto" };
const ED_CSS = `
:host{display:block;margin-bottom:14px}
.tl{font-size:14px;font-weight:500;color:var(--primary-text-color);margin:2px 0 10px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px}
.o{all:unset;box-sizing:border-box;cursor:pointer;position:relative;display:flex;flex-direction:column;align-items:center;gap:5px;padding:11px 4px 9px;border-radius:12px;border:1px solid var(--divider-color,rgba(127,127,127,.25));background:var(--card-background-color,transparent);color:var(--primary-text-color);font-size:12.5px;font-weight:500;text-align:center;transition:border-color .2s,background .2s,transform .15s;-webkit-tap-highlight-color:transparent}
.o:hover{border-color:var(--primary-color)}
.o:active{transform:scale(.96)}
.o:focus-visible{box-shadow:0 0 0 2px var(--primary-color)}
.o.on{border-color:var(--primary-color);background:color-mix(in srgb,var(--primary-color) 12%,transparent);box-shadow:inset 0 0 0 1px var(--primary-color)}
.o .ic{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;background:rgba(var(--c),.16);color:color-mix(in srgb,rgb(var(--c)) 75%,var(--primary-text-color))}
.o .ico{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
.o .ico .f{fill:currentColor;stroke:none}
.o b{position:absolute;top:5px;right:6px;min-width:18px;height:18px;padding:0 5px;box-sizing:border-box;border-radius:9px;background:var(--secondary-background-color,rgba(127,127,127,.15));color:var(--secondary-text-color);font-size:10.5px;font-weight:600;line-height:18px}
.desc{font-size:12.5px;color:var(--secondary-text-color);margin-top:9px;line-height:1.45;min-height:18px}
.warn{margin-top:10px;padding:10px 12px;border-radius:10px;font-size:12.5px;line-height:1.45;color:var(--primary-text-color);background:color-mix(in srgb,var(--warning-color,#f59e0b) 14%,transparent);border:1px solid color-mix(in srgb,var(--warning-color,#f59e0b) 40%,transparent)}
.warn[hidden]{display:none}
.warn b{font-weight:600}
.wl{margin-top:16px}
.wl[hidden]{display:none}
.wt{font-size:13.5px;font-weight:500;color:var(--primary-text-color)}
.wt small{font-size:12px;font-weight:400;color:var(--secondary-text-color);margin-left:4px}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;max-height:212px;overflow:auto;padding:2px}
.ch{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;gap:6px;max-width:100%;height:30px;padding:0 11px 0 9px;border-radius:15px;border:1px solid var(--divider-color,rgba(127,127,127,.3));font-size:12.5px;color:var(--primary-text-color);transition:border-color .2s,opacity .2s,background .2s,transform .15s;-webkit-tap-highlight-color:transparent}
.ch:hover{border-color:var(--primary-color)}
.ch:active{transform:scale(.95)}
.ch:focus-visible{box-shadow:0 0 0 2px var(--primary-color)}
.ch i{width:8px;height:8px;border-radius:50%;flex:none;background:var(--secondary-text-color);opacity:.45}
.ch.on i{background:rgb(var(--c));opacity:1;box-shadow:0 0 0 3px rgba(var(--c),.22)}
.ch.na i{background:none;border:1.5px dashed var(--secondary-text-color)}
.ch span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ch small{color:var(--secondary-text-color);white-space:nowrap}
.ch.x{opacity:.5;border-style:dashed}
.ch.x span{text-decoration:line-through}
.ch.pat{cursor:help}
.ch.flash{animation:fl .5s}
@keyframes fl{30%{background:color-mix(in srgb,var(--primary-color) 18%,transparent)}}
`;
class RadarWowEditor extends HTMLElement {
  get _tl() { return RW_WI.lang(this._hass, this._config); }
  _t(k, v) { return rwT(this._tl, k, v); }
  setConfig(c) { this._config = { ...c }; this._render(); }
  set hass(h) { this._hass = h; this._render(); }
  _emit(v) {
    Object.keys(v).forEach((k) => { const x = v[k]; if (x === "" || x === undefined || x === null || (Array.isArray(x) && !x.length) || ED_DEF[k] === x) delete v[k]; });
    this._config = v;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: globalThis.__wowSettings.edOut(v) }, bubbles: true, composed: true }));
    this._render();
  }
  _count(p) {
    const st = this._hass?.states || {}, ents = this._hass?.entities || {};
    return Object.keys(st).filter((id) => PRESETS[p].match(id, st[id]) && !(ents[id] && (ents[id].hidden || ents[id].hidden_by || (ents[id].entity_category && !PRESETS[p].care)))).length;
  }
  async _render() {
    if (!this._hass || !this._config) return;
    if (!customElements.get("ha-form") && !this._loading) {
      this._loading = true;
      try { const h = await window.loadCardHelpers?.(); const e = await h?.createCardElement({ type: "entities", entities: [] }); await e?.constructor?.getConfigElement?.(); } catch (e) { /* card helpers unavailable */ }
    }
    const p = PRESETS[this._config.preset] ? this._config.preset : "doors";
    if (!this._pick) {
      this._pick = document.createElement("div");
      const sr = this._pick.attachShadow({ mode: "open" });
      sr.innerHTML = `<style>${ED_CSS}</style><div class="tl"></div><div class="grid" role="radiogroup"></div><div class="desc"></div><div class="warn" hidden></div><div class="wl"><div class="wt"></div><div class="chips" role="group"></div></div>`;
      this._grid = sr.querySelector(".grid");
      this._desc = sr.querySelector(".desc");
      this._warn = sr.querySelector(".warn");
      this._wl = sr.querySelector(".wl"); this._wt = sr.querySelector(".wt"); this._chips = sr.querySelector(".chips");
      this._chips.addEventListener("click", (ev) => {
        const b = ev.target.closest(".ch");
        if (!b) return;
        const id = b.dataset.id, w = whyExcluded(this._hass, this._config, id);
        if (w && w.by === "pat") { b.classList.remove("flash"); void b.offsetWidth; b.classList.add("flash"); this._wt.querySelector("small").textContent = this._t("chip_flash", { name: b.dataset.name, p: w.p }); return; }
        const ex = listOf(this._config.exclude);
        this._emit({ ...this._config, exclude: w ? ex.filter((x) => x !== id) : [...ex, id] });
      });
      this._grid.addEventListener("click", (ev) => {
        const b = ev.target.closest(".o");
        if (!b || b.dataset.p === p) return;
        const next = { ...this._config, preset: b.dataset.p };
        delete next.entities; delete next.exclude; delete next.warn_after; delete next.threshold; delete next.active_states; delete next.show_unavailable;
        if (b.dataset.p === "custom") next.entities = [];
        this._emit(next);
      });
      this.appendChild(this._pick);
    }
    const counts = Object.keys(PRESETS).map((k) => (k === "custom" ? null : this._count(k)));
    const rowsFixed = typeof this._config.grid_options?.rows === "number" ? this._config.grid_options.rows : null;
    const tl = this._tl, T = (k, v) => this._t(k, v);
    const key = `${p}|${counts.join(",")}|${rowsFixed}|${tl}`;
    if (key !== this._pk) {
      this._pk = key;
      const sr = this._pick.shadowRoot;
      sr.querySelector(".tl").textContent = T("ed_title");
      this._grid.setAttribute("aria-label", T("aria_pick"));
      this._chips.setAttribute("aria-label", T("aria_chips"));
      this._grid.innerHTML = Object.entries(PRESETS).map(([k, v], i) => `<button class="o${k === p ? " on" : ""}" role="radio" aria-checked="${k === p}" data-p="${k}" style="--c:${v.rgb}"><span class="ic">${ico(v.icon)}</span>${esc(T(`p_${k}`))}${counts[i] ? `<b>${counts[i]}</b>` : ""}</button>`).join("");
      const n = counts[Object.keys(PRESETS).indexOf(p)];
      this._desc.textContent = p === "custom" ? T("ed_desc_custom") : n ? T("ed_found", { n, what: T(`noun_${p}`, { n }) }) : T("ed_none", { what: T(`noun_${p}`, { n: 2 }) });
      this._warn.hidden = rowsFixed === null;
      if (rowsFixed !== null) this._warn.innerHTML = T("ed_fixed", { n: rowsFixed });
    }
    this._renderChips(p);
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => (s.name ? this._t(`l_${s.name}`) : undefined);
      this._form.computeHelper = (s) => (ED_HELP_KEYS.includes(s.name) ? this._t(`h_${s.name}`) : undefined);
      this._form.addEventListener("value-changed", (ev) => { ev.stopPropagation(); this._emit({ ...ev.detail.value, preset: p }); });
      this.appendChild(this._form);
    }
    const P = PRESETS[p];
    this._form.hass = this._hass;
    if (this._schK !== `${p}|${tl}`) { this._schK = `${p}|${tl}`; this._form.schema = edSchema(p, T, tl); }
    this._form.data = globalThis.__wowSettings.edIn({ ...ED_DEF, warn_after: P.warn, show_unavailable: P.unav, ...this._config });
    globalThis.__wowSettings.edLink(this); // «WOW Cards settings» at the top of every editor
  }
  /* Every discovered entity as a chip; tapping one excludes or re-includes it */
  _renderChips(p) {
    const h = this._hass, c = { ...this._config, preset: p }, r = pickIds(h, c), P = PRESETS[p];
    const on = (id) => { const st = h.states[id]; return st && (st.state === "on" || (p === "custom" && DEF_ACTIVE.includes(String(st.state).toLowerCase()))) !== !!c.invert; };
    const T = (k, v) => this._t(k, v);
    const sig = `${p}|${this._tl}|${JSON.stringify([c.exclude, c.exclude_prefix, c.area, c.entities, c.invert])}|${r.all.map((id) => `${id}:${h.states[id]?.state}`).join(",")}`;
    if (sig === this._chSig) return;
    this._chSig = sig;
    this._wl.hidden = !r.all.length;
    if (!r.all.length) return;
    const out = r.all.length - r.kept.length;
    this._wt.innerHTML = `${esc(T("chips_title", { k: r.kept.length, n: r.all.length }))}<small>${esc(T(out ? "chips_hint_out" : "chips_hint"))}</small>`;
    const rows = r.all.map((id) => {
      const st = h.states[id], name = cleanName(st?.attributes?.friendly_name || id, p), a = areaIdOf(h, id), area = a ? h.areas?.[a]?.name : "", w = r.why[id];
      return { id, name, area, w, on: !BAD.includes(st?.state) && on(id), na: BAD.includes(st?.state), c: p === "lights" ? lightRgb(st?.attributes) : null };
    }).sort((x, y) => !!x.w - !!y.w || x.name.localeCompare(y.name));
    this._chips.style.setProperty("--c", P.rgb);
    this._chips.innerHTML = rows.map((x) => {
      const tip = x.w ? (x.w.by === "pat" ? T("chip_tip_pat", { p: x.w.p }) : T("chip_tip_ex")) : T("chip_tip", { id: x.id });
      return `<button ${x.c && x.on ? `style="--c:${x.c}" ` : ""}class="ch${x.on ? " on" : ""}${x.na ? " na" : ""}${x.w ? " x" : ""}${x.w?.by === "pat" ? " pat" : ""}" data-id="${esc(x.id)}" data-name="${esc(x.name)}" title="${esc(tip)}" aria-pressed="${!x.w}"><i></i><span>${esc(x.name)}</span>${x.area ? `<small>${esc(x.area)}</small>` : ""}</button>`;
    }).join("");
  }
}

if (!customElements.get("radar-wow-editor")) customElements.define("radar-wow-editor", RadarWowEditor);
if (!customElements.get("radar-wow-card")) {
  customElements.define("radar-wow-card", RadarWowCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "radar-wow-card", name: "Radar WOW Card", description: rwT(RW_WI.lang(document.querySelector("home-assistant")?.hass, {}), "card_desc"), preview: true });
  console.info(`%c RADAR-WOW-CARD %c v${RWC_VERSION} `, "background:#34D399;color:#0b0d12;border-radius:3px 0 0 3px;padding:2px 4px", "background:#FB923C;color:#0b0d12;border-radius:0 3px 3px 0;padding:2px 4px");
}
})();