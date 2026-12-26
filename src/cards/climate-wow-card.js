/*
 * Climate WOW Card for Home Assistant
 *   custom:climate-wow-card   thermostats (climate.*) and water heaters (water_heater.*)
 *
 * Three layouts: compact (2 rows), mid (3 rows) and dial (4 rows); layout: auto picks
 * one from the card height. Tapping opens a fullscreen dialog with a draggable dial,
 * modes and history (6 h, 24 h, 3 days, 7 days).
 *
 * type: custom:climate-wow-card
 * entity: climate.living_room
 */
const CWC_VERSION = "1.3.1";

const HR = 3600e3, MIN = 60e3, DAY = 864e5;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v) => (v === undefined || v === null || v === "" || isNaN(Number(v)) ? null : Number(v));
const f1 = (v) => v.toFixed(1);
const fnum = (v, d, lang) => (v === null || v === undefined || isNaN(v) ? "–" : Number(v).toLocaleString(lang, { minimumFractionDigits: d, maximumFractionDigits: d }));
const fTime = (t, lang) => WI.time(t, lang);
const fWd = (t, lang) => { const s = new Date(t).toLocaleDateString(lang, { weekday: "short" }).replace(".", ""); return s.charAt(0).toUpperCase() + s.slice(1); };
const fDay = (t, lang) => new Date(t).toLocaleDateString(lang, { day: "numeric", month: "short" }).replace(".", "");
const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
function fDur(ms) {
  const m = Math.max(0, Math.round(ms / MIN));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h} h ${String(m % 60).padStart(2, "0")} min` : `${h} h`;
}
const pretty = (s) => { s = String(s ?? "").replace(/_/g, " ").trim(); return s.charAt(0).toUpperCase() + s.slice(1); };

/* ---------- colors ---------- */
const RGB = { heat: "255,122,61", cool: "56,189,248", dry: "167,139,250", fan: "94,234,212", auto: "52,211,153", off: "148,163,184", water: "251,146,60" };
const C2 = { heat: "#FF3D6E", cool: "#6366F1", dry: "#7C3AED", fan: "#14B8A6", auto: "#10B981", off: "#64748B", water: "#EF4444" };
const ROOM_STOPS = [[14, [96, 165, 250]], [18, [56, 189, 248]], [20, [52, 211, 153]], [22, [163, 230, 53]], [24, [250, 204, 21]], [26, [251, 146, 60]], [29, [239, 68, 68]]];
const WATER_STOPS = [[25, [56, 189, 248]], [38, [250, 204, 21]], [48, [251, 146, 60]], [60, [239, 68, 68]]];
function stopRgb(stops, v) {
  v = clamp(v ?? stops[0][0], stops[0][0], stops[stops.length - 1][0]);
  for (let i = 1; i < stops.length; i++) {
    if (v <= stops[i][0]) {
      const [a, ca] = stops[i - 1], [b, cb] = stops[i], k = (v - a) / (b - a || 1);
      return ca.map((c, j) => Math.round(c + (cb[j] - c) * k)).join(",");
    }
  }
  return stops[stops.length - 1][1].join(",");
}

/* ---------- strings ---------- */
const WI = globalThis.__wowI18n;
const WC = globalThis.__wowCost; // from wow-cost.js (deps: ["cost"])
/* Strings in English, Spanish and Catalan; anything missing falls back to COMMON (wow-core) and then English.
 * hv_/act_/fan_/sw_/pr_/wh_ are fallbacks for when Home Assistant cannot format a mode itself. */
const CW_I18N = {
  en: {
    hv_off: "Off", hv_heat: "Heat", hv_cool: "Cool", hv_heat_cool: "Heat/Cool", hv_auto: "Auto", hv_dry: "Dry", hv_fan_only: "Fan only",
    act_heating: "Heating", act_preheating: "Preheating", act_cooling: "Cooling", act_defrosting: "Defrosting", act_drying: "Drying", act_fan: "Fan on", act_idle: "Idle", act_off: "Off",
    fan_auto: "Auto", fan_low: "Low", fan_medium: "Medium", fan_middle: "Medium", fan_mid: "Medium", fan_high: "High", fan_top: "Top", fan_quiet: "Quiet", fan_silent: "Quiet", fan_turbo: "Turbo", fan_focus: "Focus", fan_diffuse: "Diffuse", fan_low_mid: "Medium low", fan_mid_high: "Medium high", fan_on: "On", fan_off: "Off",
    sw_on: "On", sw_off: "Off", sw_both: "Both", sw_vertical: "Vertical", sw_horizontal: "Horizontal", sw_top: "Top", sw_middletop1: "Middle top 1", sw_middletop2: "Middle top 2", sw_middlebottom1: "Middle bottom 1", sw_middlebottom2: "Middle bottom 2", sw_bottom: "Bottom", sw_swing: "Swing",
    pr_none: "None", pr_eco: "Eco", pr_away: "Away", pr_boost: "Boost", pr_comfort: "Comfort", pr_home: "Home", pr_sleep: "Sleep", pr_activity: "Activity",
    wh_off: "Off", wh_eco: "Eco", wh_electric: "Electric", wh_gas: "Gas", wh_heat_pump: "Heat pump", wh_high_demand: "High demand", wh_performance: "Performance",
    rg_3d: "3 days", rg_7d: "7 days", r_6h_long: "the last 6 hours", r_3d_long: "the last 3 days",
    st_unavail: "Unavailable", st_heating: "Heating", st_at_temp: "At temperature", st_idle: "Idle", not_found: "Not found: {id}",
    a_power: "Turn on or off", a_on: "Turn on", a_up: "Raise", a_down: "Lower", dial_now: "Now {v}°",
    updated: "Updated {t}", to_go: "{d}° to go", water_ready: "water ready",
    c_mode: "Mode", c_away: "Away", c_away_on: "On", c_away_off: "Off", c_fan: "Fan", c_swing: "Swing", c_preset: "Preset",
    ins_in: "Over {r} ", and: " and ",
    p_heat: "it was <span class=\"h\">heating</span> for <b>{d}</b> ({p} of the time{n}){e}", p_heat_w: "it was heating the water for <b>{d}</b> ({p} of the time{n}){e}",
    p_starts: ", in {n} starts", p_est: " judging by the temperature rise",
    p_cool: "<span class=\"c\">cooling</span> for <b>{d}</b> ({p})", p_cool_only: "it was <span class=\"c\">cooling</span> for <b>{d}</b> ({p})",
    p_off: "it was <b>off</b>", p_noheat: "it did not need to heat", p_none: "it needed neither heating nor cooling",
    ins_temp: " The temperature went from <b>{lo}°</b> to <b>{hi}°</b>{avg}.", ins_avg: ", averaging {a}°", ins_dev: " It stayed within <b>±{d}°</b> of the target.",
    k_heating: "Heating", k_heat: "Heat", k_cool: "Cool", k_dry: "Dry/fan",
    s_avg: "Average", s_min: "Minimum", s_max: "Maximum", s_heating: "Heating", s_heating_c: "Heating", s_starts: { one: "{n} start", other: "{n} starts" }, s_est: "estimated",
    s_cooling: "Cooling", s_acc: "Accuracy", s_acc_s: "average deviation from the target", s_off: "Off",
    temperature: "Temperature", real: "Actual", target: "Target", run_day: "Running time per day", run_every: "Running time every {p}", summary: "Summary",
    no_hist: "There is no history for this entity in {r}.", err_hist: "The history could not be loaded.", no_data: "No temperature data in this period.",
    tip_target: "target", tip_heat: "heating", tip_cool: "cooling", tip_run: "running", tip_stopped: "stopped",
    o_lay_auto: "Automatic (by height)", o_lay_compact: "Compact · 2 rows", o_lay_mid: "Medium · 3 rows", o_lay_dial: "Dial · 4 rows", o_same_layout: "Same as “Layout”",
    dev_title: "Layout per device", dev_phone: "Phone", dev_tablet: "Tablet", dev_desktop: "Desktop", this_dev: " (this device)",
    l_entity: "Entity (climate or water_heater)", l_humidity_entity: "Humidity sensor (optional)", l_heating_entity: "“Heating” sensor (hot water)",
    l_on_mode: "Mode when turned on (e.g. heat_cool)", l_min_temp: "Dial minimum", l_max_temp: "Dial maximum", l_step: "Step", l_dial_drag: "Drag the dial on the dashboard", l_show_power: "Power button", l_show_filter: "Filter warning", filter: "Filter {p} %", filter_t: "Time to clean the filter", filter_s: "{p} % of its life left. Clean or replace it, then reset its counter in the appliance's app.",
    l_tap_action: "On tap",
    l_power_entity: "Power, for example from its plug (optional)", l_energy_entity: "Energy meter, in kWh (optional)", h_power_entity: "To see in the fullscreen view what it uses and costs. Empty: the device's own, if it has one.",
    h_heating_entity: "Without it, heating is inferred when the water temperature rises.",
    h_layout_phone: "To also change the height per device, leave the card size on “default” in the Layout tab.",
    h_dial_drag: "When off, the dashboard scrolls better on phones; in fullscreen the dial can always be dragged.",
    err_entity: 'Set "entity" (climate.* or water_heater.*)', err_domain: "The entity must be climate.* or water_heater.*",
    desc: "Thermostat and hot water with a dial, modes and fullscreen history.",
  },
  es: {
    hv_off: "Apagado", hv_heat: "Calor", hv_cool: "Frío", hv_heat_cool: "Calor/Frío", hv_auto: "Auto", hv_dry: "Seco", hv_fan_only: "Ventilador",
    act_heating: "Calentando", act_preheating: "Precalentando", act_cooling: "Enfriando", act_defrosting: "Desescarchando", act_drying: "Deshumidificando", act_fan: "Ventilando", act_idle: "En espera", act_off: "Apagado",
    fan_auto: "Auto", fan_low: "Bajo", fan_medium: "Medio", fan_middle: "Medio", fan_mid: "Medio", fan_high: "Alto", fan_top: "Máximo", fan_quiet: "Silencio", fan_silent: "Silencio", fan_turbo: "Turbo", fan_focus: "Focal", fan_diffuse: "Difuso", fan_low_mid: "Medio bajo", fan_mid_high: "Medio alto", fan_on: "Encendido", fan_off: "Apagado",
    sw_on: "Oscilar", sw_off: "Fijo", sw_both: "Ambas", sw_vertical: "Vertical", sw_horizontal: "Horizontal", sw_top: "Arriba", sw_middletop1: "Centro arriba 1", sw_middletop2: "Centro arriba 2", sw_middlebottom1: "Centro abajo 1", sw_middlebottom2: "Centro abajo 2", sw_bottom: "Abajo", sw_swing: "Oscilar",
    pr_none: "Ninguno", pr_eco: "Eco", pr_away: "Fuera", pr_boost: "Turbo", pr_comfort: "Confort", pr_home: "Casa", pr_sleep: "Noche", pr_activity: "Actividad",
    wh_off: "Apagado", wh_eco: "Eco", wh_electric: "Eléctrico", wh_gas: "Gas", wh_heat_pump: "Bomba de calor", wh_high_demand: "Alta demanda", wh_performance: "Rendimiento",
    rg_3d: "3 días", rg_7d: "7 días", r_6h_long: "las últimas 6 horas", r_3d_long: "los últimos 3 días",
    st_unavail: "No disponible", st_heating: "Calentando", st_at_temp: "A temperatura", st_idle: "En espera", not_found: "No encontrada: {id}",
    a_power: "Encender o apagar", a_on: "Encender", a_up: "Subir", a_down: "Bajar", dial_now: "Ahora {v}°",
    updated: "Actualizado {t}", to_go: "faltan {d}°", water_ready: "agua lista",
    c_mode: "Modo", c_away: "Fuera de casa", c_away_on: "Activado", c_away_off: "Desactivado", c_fan: "Ventilador", c_swing: "Oscilación", c_preset: "Preestablecido",
    ins_in: "En {r} ", and: " y ",
    p_heat: "ha estado <span class=\"h\">calentando</span> <b>{d}</b> ({p} del tiempo{n}){e}", p_heat_w: "ha estado calentando el agua <b>{d}</b> ({p} del tiempo{n}){e}",
    p_starts: ", en {n} arranques", p_est: " según la subida de temperatura",
    p_cool: "<span class=\"c\">enfriando</span> <b>{d}</b> ({p})", p_cool_only: "ha estado <span class=\"c\">enfriando</span> <b>{d}</b> ({p})",
    p_off: "ha estado <b>apagado</b>", p_noheat: "no ha necesitado calentar", p_none: "no ha necesitado calentar ni enfriar",
    ins_temp: " La temperatura ha ido de <b>{lo}°</b> a <b>{hi}°</b>{avg}.", ins_avg: ", con una media de {a}°", ins_dev: " Se ha mantenido a <b>±{d}°</b> del objetivo.",
    k_heating: "Calentando", k_heat: "Calor", k_cool: "Frío", k_dry: "Seco/vent.",
    s_avg: "Media", s_min: "Mínima", s_max: "Máxima", s_heating: "Calentando", s_heating_c: "Calefacción", s_starts: { one: "{n} arranque", other: "{n} arranques" }, s_est: "estimado",
    s_cooling: "Refrigeración", s_acc: "Precisión", s_acc_s: "desviación media del objetivo", s_off: "Apagado",
    temperature: "Temperatura", real: "Real", target: "Objetivo", run_day: "Funcionamiento por día", run_every: "Funcionamiento cada {p}", summary: "Resumen",
    no_hist: "No hay historial de esta entidad en {r}.", err_hist: "No se pudo cargar el historial.", no_data: "Sin datos de temperatura en este periodo.",
    tip_target: "objetivo", tip_heat: "calentando", tip_cool: "enfriando", tip_run: "en marcha", tip_stopped: "parado",
    o_lay_auto: "Automático (según el alto)", o_lay_compact: "Compacto · 2 filas", o_lay_mid: "Medio · 3 filas", o_lay_dial: "Dial · 4 filas", o_same_layout: "Igual que «Formato»",
    dev_title: "Formato por dispositivo", dev_phone: "Teléfono", dev_tablet: "Tablet", dev_desktop: "Escritorio", this_dev: " (este dispositivo)",
    l_entity: "Entidad (climate o water_heater)", l_humidity_entity: "Sensor de humedad (opcional)", l_heating_entity: "Sensor de «calentando» (agua caliente)",
    l_on_mode: "Modo al encender (p. ej. heat_cool)", l_min_temp: "Mínimo del dial", l_max_temp: "Máximo del dial", l_step: "Paso", l_dial_drag: "Arrastrar el dial en el panel", l_show_power: "Botón de encendido", l_show_filter: "Aviso del filtro", filter: "Filtro {p} %", filter_t: "Toca limpiar el filtro", filter_s: "Le queda un {p} % de vida. Límpialo o cámbialo y reinicia su contador en la app del aparato.",
    l_default_range: "Rango al abrir", l_tap_action: "Al tocar",
    l_power_entity: "Potencia, por ejemplo de su enchufe (opcional)", l_energy_entity: "Contador de energía, en kWh (opcional)", h_power_entity: "Para ver en la vista completa lo que gasta y lo que cuesta. Vacío: el del propio aparato, si lo tiene.",
    h_heating_entity: "Sin él, se deduce que calienta cuando la temperatura del agua sube.",
    h_layout_phone: "Para que también cambie el alto según el dispositivo, deja el tamaño de la tarjeta en «predeterminado» en la pestaña Diseño.",
    h_dial_drag: "Desactivado, el panel se desplaza mejor en el móvil; en pantalla completa siempre se puede arrastrar.",
    err_entity: 'Indica "entity" (climate.* o water_heater.*)', err_domain: "La entidad tiene que ser climate.* o water_heater.*",
    desc: "Termostato y agua caliente con dial, modos y historial a pantalla completa.",
  },
  ca: {
    hv_off: "Apagat", hv_heat: "Calor", hv_cool: "Fred", hv_heat_cool: "Calor/Fred", hv_auto: "Auto", hv_dry: "Sec", hv_fan_only: "Ventilador",
    act_heating: "Escalfant", act_preheating: "Preescalfant", act_cooling: "Refredant", act_defrosting: "Desglaçant", act_drying: "Deshumidificant", act_fan: "Ventilant", act_idle: "En espera", act_off: "Apagat",
    fan_auto: "Auto", fan_low: "Baix", fan_medium: "Mitjà", fan_middle: "Mitjà", fan_mid: "Mitjà", fan_high: "Alt", fan_top: "Màxim", fan_quiet: "Silenci", fan_silent: "Silenci", fan_turbo: "Turbo", fan_focus: "Focal", fan_diffuse: "Difús", fan_low_mid: "Mitjà baix", fan_mid_high: "Mitjà alt", fan_on: "Encès", fan_off: "Apagat",
    sw_on: "Oscil·lar", sw_off: "Fix", sw_both: "Totes dues", sw_vertical: "Vertical", sw_horizontal: "Horitzontal", sw_top: "A dalt", sw_middletop1: "Centre a dalt 1", sw_middletop2: "Centre a dalt 2", sw_middlebottom1: "Centre a baix 1", sw_middlebottom2: "Centre a baix 2", sw_bottom: "A baix", sw_swing: "Oscil·lar",
    pr_none: "Cap", pr_eco: "Eco", pr_away: "Fora", pr_boost: "Turbo", pr_comfort: "Confort", pr_home: "Casa", pr_sleep: "Nit", pr_activity: "Activitat",
    wh_off: "Apagat", wh_eco: "Eco", wh_electric: "Elèctric", wh_gas: "Gas", wh_heat_pump: "Bomba de calor", wh_high_demand: "Alta demanda", wh_performance: "Rendiment",
    rg_3d: "3 dies", rg_7d: "7 dies", r_6h_long: "les últimes 6 hores", r_3d_long: "els últims 3 dies",
    st_unavail: "No disponible", st_heating: "Escalfant", st_at_temp: "A temperatura", st_idle: "En espera", not_found: "No trobada: {id}",
    a_power: "Encén o apaga", a_on: "Encén", a_up: "Puja", a_down: "Baixa", dial_now: "Ara {v}°",
    updated: "Actualitzat a les {t}", to_go: "falten {d}°", water_ready: "aigua a punt",
    c_mode: "Mode", c_away: "Fora de casa", c_away_on: "Activat", c_away_off: "Desactivat", c_fan: "Ventilador", c_swing: "Oscil·lació", c_preset: "Predefinit",
    ins_in: "En {r} ", and: " i ",
    p_heat: "ha estat <span class=\"h\">escalfant</span> <b>{d}</b> ({p} del temps{n}){e}", p_heat_w: "ha estat escalfant l'aigua <b>{d}</b> ({p} del temps{n}){e}",
    p_starts: ", en {n} arrencades", p_est: " segons la pujada de temperatura",
    p_cool: "<span class=\"c\">refredant</span> <b>{d}</b> ({p})", p_cool_only: "ha estat <span class=\"c\">refredant</span> <b>{d}</b> ({p})",
    p_off: "ha estat <b>apagat</b>", p_noheat: "no ha calgut escalfar", p_none: "no ha calgut ni escalfar ni refredar",
    ins_temp: " La temperatura ha anat de <b>{lo}°</b> a <b>{hi}°</b>{avg}.", ins_avg: ", amb una mitjana de {a}°", ins_dev: " S'ha mantingut a <b>±{d}°</b> de l'objectiu.",
    k_heating: "Escalfant", k_heat: "Calor", k_cool: "Fred", k_dry: "Sec/vent.",
    s_avg: "Mitjana", s_min: "Mínima", s_max: "Màxima", s_heating: "Escalfant", s_heating_c: "Calefacció", s_starts: { one: "{n} arrencada", other: "{n} arrencades" }, s_est: "estimat",
    s_cooling: "Refrigeració", s_acc: "Precisió", s_acc_s: "desviació mitjana de l'objectiu", s_off: "Apagat",
    temperature: "Temperatura", real: "Real", target: "Objectiu", run_day: "Funcionament per dia", run_every: "Funcionament cada {p}", summary: "Resum",
    no_hist: "No hi ha historial d'aquesta entitat en {r}.", err_hist: "No s'ha pogut carregar l'historial.", no_data: "Sense dades de temperatura en aquest període.",
    tip_target: "objectiu", tip_heat: "escalfant", tip_cool: "refredant", tip_run: "en marxa", tip_stopped: "aturat",
    o_lay_auto: "Automàtic (segons l'alçada)", o_lay_compact: "Compacte · 2 files", o_lay_mid: "Mitjà · 3 files", o_lay_dial: "Dial · 4 files", o_same_layout: "Igual que «Format»",
    dev_title: "Format per dispositiu", dev_phone: "Telèfon", dev_tablet: "Tauleta", dev_desktop: "Escriptori", this_dev: " (aquest dispositiu)",
    l_entity: "Entitat (climate o water_heater)", l_humidity_entity: "Sensor d'humitat (opcional)", l_heating_entity: "Sensor d'«escalfant» (aigua calenta)",
    l_on_mode: "Mode en encendre (p. ex. heat_cool)", l_min_temp: "Mínim del dial", l_max_temp: "Màxim del dial", l_step: "Pas", l_dial_drag: "Arrossegar el dial al tauler", l_show_power: "Botó d'encesa", l_show_filter: "Avís del filtre", filter: "Filtre {p} %", filter_t: "Toca netejar el filtre", filter_s: "Li queda un {p} % de vida. Neteja'l o canvia'l i reinicia el comptador a l'app de l'aparell.",
    l_default_range: "Interval en obrir", l_tap_action: "En tocar",
    l_power_entity: "Potència, per exemple del seu endoll (opcional)", l_energy_entity: "Comptador d'energia, en kWh (opcional)", h_power_entity: "Per veure a la vista completa què gasta i què costa. Buit: el del mateix aparell, si en té.",
    h_heating_entity: "Sense ell, es dedueix que escalfa quan la temperatura de l'aigua puja.",
    h_layout_phone: "Perquè també canviï l'alçada segons el dispositiu, deixa la mida de la targeta en «predeterminat» a la pestanya Disseny.",
    h_dial_drag: "Desactivat, el tauler es desplaça millor al mòbil; a pantalla completa sempre es pot arrossegar.",
    err_entity: 'Indica "entity" (climate.* o water_heater.*)', err_domain: "L'entitat ha de ser climate.* o water_heater.*",
    desc: "Termòstat i aigua calenta amb dial, modes i historial a pantalla completa.",
  },
};
const T = (lg, k, v) => WI.t(CW_I18N, lg, k, v);
/* Translated fallback label (prefix_value), or the raw value made readable. */
const plain = (v) => String(v).trim().toLowerCase().replace(/[\s-]+/g, "_"); // «LOW MID», «low_mid»
const TL = (lg, pre, v) => { const k = `${pre}_${plain(v)}`, r = T(lg, k); return r === k ? pretty(v) : r; };
const KIND_OF = (act) => (act === "heating" || act === "preheating" ? "heat" : act === "cooling" || act === "defrosting" ? "cool" : act === "drying" ? "dry" : act === "fan" ? "fan" : null);
const MODE_KIND = { heat: "heat", cool: "cool", heat_cool: "auto", auto: "auto", dry: "dry", fan_only: "fan", off: "off" };

/* ---------- icons (viewBox 24) ---------- */
const BLADE = "M12 10.3c-.4-3.4.6-6.6 3.1-6.8 2.6-.2 3 3.3-3.1 6.8z";
const IC = {
  filter: '<path d="M4 5h16v14H4zM8 5v14M12 5v14M16 5v14"/>',
  heat: '<path class="i-fl f" d="M12 2.6c.9 3.4 5 5.6 5 10.6a5 5 0 0 1-10 0c0-2.2 1.1-3.7 2.3-4.7.1 1.9 1.1 3 2.2 3.4-.4-3.2.1-6.3.5-9.3z"/>',
  cool: '<g class="i-spin"><path d="M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5"/><path d="M9.6 3.9 12 6.2l2.4-2.3M9.6 20.1 12 17.8l2.4 2.3M4 10.2l3.2-.9-.8-3.2M20 13.8l-3.2.9.8 3.2M4 13.8l3.2.9-.8 3.2M20 10.2l-3.2-.9.8-3.2"/></g>',
  auto: '<path d="M12 3.5v2M5.99 6l1.4 1.4M3.5 12h2"/><path class="f" d="M12 8a4 4 0 0 0 0 8z"/><path d="M12 8a4 4 0 0 1 0 8"/><path d="M18.5 7.5v9M14.6 9.75l7.8 4.5M14.6 14.25l7.8-4.5" stroke-width="1.4"/>',
  dry: '<path class="i-bob" d="M12 3.5c3.5 4.2 6 7.6 6 10.6a6 6 0 0 1-12 0c0-3 2.5-6.4 6-10.6z"/><path d="M9 14.5a3 3 0 0 0 3 3" class="i-bob"/>',
  fan: `<g class="i-spin2"><path class="f" d="${BLADE}"/><path class="f" d="${BLADE}" transform="rotate(120 12 12)"/><path class="f" d="${BLADE}" transform="rotate(240 12 12)"/></g><circle class="f" cx="12" cy="12" r="1.9"/>`,
  off: '<path d="M12 3.2v8.3M7 6.2a7.6 7.6 0 1 0 10 0"/>',
  water: '<rect x="6" y="2.8" width="12" height="18.4" rx="3.2"/><path class="i-bob" d="M8.6 14.2c1.2-1 2.2-1 3.4 0s2.2 1 3.4 0"/><path d="M12 21.2v1.3"/>',
  thermo: '<path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z"/><path class="f" d="M12 18.6a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6z"/>',
  hum: '<path d="M12 3.5c3.5 4.2 6 7.6 6 10.6a6 6 0 0 1-12 0c0-3 2.5-6.4 6-10.6z"/>',
  swing: '<path d="M4 12a8 8 0 0 1 16 0"/><path d="M12 12 7 6.5M12 12l5-5.5"/><circle class="f" cx="12" cy="12" r="1.6"/>',
  preset: '<path d="M12 3.5 14.5 9l5.9.5-4.5 3.9 1.4 5.8L12 16.1l-5.3 3.1 1.4-5.8-4.5-3.9 5.9-.5z"/>',
  eco: '<path d="M5 19c0-8 6-13 14-14-1 8-6 14-14 14z"/><path d="M5 19l7-7"/>',
  away: '<path d="M3 11.2 12 4l9 7.2"/><path d="M5.6 9.4V20.5h12.8V9.4"/><path d="M10 15h4M12 13v4" transform="rotate(45 12 15)"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
};
const ico = (k, cls = "ico") => `<svg class="${cls}" viewBox="0 0 24 24">${IC[k] || IC.thermo}</svg>`;
const HVAC_IC = { off: "off", heat: "heat", cool: "cool", heat_cool: "auto", auto: "auto", dry: "dry", fan_only: "fan" };
const WH_IC = (m) => (m === "off" ? "off" : /eco/.test(m) ? "eco" : /time|program|schedul/.test(m) ? "clock" : /pump|perf|high|boost/.test(m) ? "heat" : "water");
const PRESET_IC = (p) => (p === "eco" ? "eco" : p === "away" ? "away" : p === "boost" ? "heat" : p === "sleep" ? "clock" : "preset");

/* ---------- dial ---------- */
const DA0 = 135, DSW = 270, DR = 80;
const pol = (a, r) => { const t = (a * Math.PI) / 180; return [100 + r * Math.cos(t), 100 + r * Math.sin(t)]; };
function arcD(a0, a1, r) {
  if (a1 - a0 < 0.2) a1 = a0 + 0.2;
  const [x0, y0] = pol(a0, r), [x1, y1] = pol(a1, r);
  return `M${f1(x0)} ${f1(y0)} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${f1(x1)} ${f1(y1)}`;
}
let CWC_UID = 0;
/* Device class: phone (< 600 px), tablet (touch screen) or desktop (mouse) */
function deviceKind() {
  if (window.__cwcDevice) return window.__cwcDevice;
  const w = window.innerWidth || 1024;
  if (w < 600) return "phone";
  let coarse = false;
  try { coarse = window.matchMedia("(pointer: coarse)").matches && !window.matchMedia("(any-pointer: fine)").matches; } catch (e) { /* matchMedia unavailable */ }
  return coarse ? "tablet" : "desktop";
}
const LAYOUT_ROWS = { compact: 2, mid: 3, dial: 4 };
/* Theme: follows Home Assistant's dark/light mode unless forced with theme: light | dark */
function isDark(hass, cfg) {
  const t = cfg?.theme;
  if (t === "dark") return true;
  if (t === "light") return false;
  const d = hass?.themes?.darkMode;
  if (typeof d === "boolean") return d;
  try { return window.matchMedia("(prefers-color-scheme: dark)").matches; } catch (e) { return true; }
}

class CwcDial {
  constructor(host, opts) {
    this.o = opts;
    this.u = ++CWC_UID;
    this.v = null;
    host.innerHTML = `<svg class="dial" viewBox="0 0 200 200">
  <defs><linearGradient id="dg${this.u}" gradientUnits="userSpaceOnUse" x1="25" y1="170" x2="180" y2="40"><stop offset="0" style="stop-color:rgba(var(--rgb),.35)"/><stop offset="1" style="stop-color:rgb(var(--rgb))"/></linearGradient>
  <radialGradient id="dh${this.u}"><stop offset=".3" style="stop-color:rgba(var(--rgb),.5)"/><stop offset="1" style="stop-color:rgba(var(--rgb),0)"/></radialGradient></defs>
  <circle class="dglow" cx="100" cy="100" r="74" fill="url(#dh${this.u})"/>
  <g class="dtk"></g>
  <path class="dtr" d="${arcD(DA0, DA0 + DSW, DR)}"/>
  <path class="dar" stroke="url(#dg${this.u})"/>
  <path class="dfl"/>
  <circle class="dcm" r="3.6"/>
  <g class="dth dth2"><circle class="thh" r="16"/><circle class="thc" r="8.5"/></g>
  <g class="dth dth1"><circle class="thh" r="16"/><circle class="thc" r="8.5"/></g>
  <text class="dlb" x="100" y="${opts.big ? 74 : 72}" text-anchor="middle"></text>
  <text class="dvl" x="100" y="${opts.big ? 120 : 118}" text-anchor="middle"></text>
  <text class="dsb" x="100" y="${opts.big ? 143 : 141}" text-anchor="middle"></text>
</svg>`;
    const q = (s) => host.querySelector(s);
    this.el = { svg: q("svg"), tk: q(".dtk"), ar: q(".dar"), fl: q(".dfl"), cm: q(".dcm"), t1: q(".dth1"), t2: q(".dth2"), lb: q(".dlb"), vl: q(".dvl"), sb: q(".dsb") };
    const svg = this.el.svg;
    svg.addEventListener("pointerdown", (e) => this._down(e));
    svg.addEventListener("pointermove", (e) => { if (this.drag) { e.preventDefault(); this._move(this._pt(e)); } });
    const up = () => { if (!this.drag) return; this.drag = null; this._lastDrag = Date.now(); this.el.svg.classList.remove("dragging"); this.o.onCommit?.({ ...this.v }); };
    svg.addEventListener("pointerup", up);
    svg.addEventListener("pointercancel", up);
    svg.addEventListener("click", (e) => { if (Date.now() - (this._lastDrag || 0) < 400) e.stopPropagation(); });
  }
  get canDrag() { return this.o.draggable && this.D && !this.D.unavail && this.D.tgt !== null; }
  _pt(e) { const r = this.el.svg.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * 200, y: ((e.clientY - r.top) / r.height) * 200 }; }
  _down(e) {
    if (!this.canDrag) return;
    const p = this._pt(e), d = Math.hypot(p.x - 100, p.y - 100);
    if (d < 54 || d > 112) return;
    e.preventDefault(); e.stopPropagation();
    const val = this._valAt(p);
    this.drag = this.D.range ? (Math.abs(val - this.v.lo) <= Math.abs(val - this.v.hi) ? "lo" : "hi") : "t";
    this.el.svg.setPointerCapture?.(e.pointerId);
    this.el.svg.classList.add("dragging");
    cancelAnimationFrame(this._tw);
    this._move(p);
  }
  _valAt(p) {
    const D = this.D;
    let a = (Math.atan2(p.y - 100, p.x - 100) * 180) / Math.PI;
    let rel = (((a - DA0) % 360) + 360) % 360;
    if (rel > DSW) rel = rel > DSW + (360 - DSW) / 2 ? 0 : DSW;
    const raw = D.min + (rel / DSW) * (D.max - D.min);
    return clamp(Math.round(raw / D.step) * D.step, D.min, D.max);
  }
  _move(p) {
    const D = this.D, val = +this._valAt(p).toFixed(2), v = { ...this.v };
    if (this.drag === "t") v.t = val;
    else if (this.drag === "lo") v.lo = Math.min(val, +(v.hi - D.step).toFixed(2));
    else v.hi = Math.max(val, +(v.lo + D.step).toFixed(2));
    if (v.t === this.v.t && v.lo === this.v.lo && v.hi === this.v.hi) return;
    this.v = v;
    try { navigator.vibrate?.(4); } catch (e) { /* vibration unsupported */ }
    this._paint(v);
    this.o.onInput?.({ ...v });
  }
  set(D, animate = true) {
    const first = !this.D || this.D.min !== D.min || this.D.max !== D.max;
    this.D = D;
    if (first) this._ticks();
    this.el.svg.classList.toggle("off", !!D.off);
    this.el.svg.classList.toggle("act", !!D.active);
    this.el.svg.classList.toggle("nodrag", !this.canDrag);
    const to = { t: D.tgt, lo: D.lo, hi: D.hi };
    if (this.drag) { this._paintText(this.v); return; }
    const from = this.v;
    if (!from || !animate || this.o.animations === false) { this.v = to; this._paint(to); return; }
    cancelAnimationFrame(this._tw);
    const t0 = performance.now(), dur = 650, L = (a, b, k) => (a === null || b === null || a === undefined || b === undefined ? b : a + (b - a) * k);
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      this._paint({ t: L(from.t, to.t, e), lo: L(from.lo, to.lo, e), hi: L(from.hi, to.hi, e) }, to);
      if (k < 1) this._tw = requestAnimationFrame(step); else this.v = to;
    };
    this.v = to;
    this._tw = requestAnimationFrame(step);
  }
  _ticks() {
    const D = this.D, span = D.max - D.min, every = span > 40 ? 5 : span > 20 ? 1 : 0.5;
    let s = "";
    for (let v = Math.ceil(D.min / every) * every; v <= D.max + 1e-6; v += every) {
      const a = DA0 + ((v - D.min) / span) * DSW, big = Math.abs(v / (every * 5) - Math.round(v / (every * 5))) < 1e-6;
      const [x0, y0] = pol(a, big ? 92 : 93.5), [x1, y1] = pol(a, 97);
      s += `<line x1="${f1(x0)}" y1="${f1(y0)}" x2="${f1(x1)}" y2="${f1(y1)}"${big ? ' class="b"' : ""}/>`;
    }
    this.el.tk.innerHTML = s;
  }
  _ang(v) { const D = this.D; return DA0 + (clamp((v - D.min) / (D.max - D.min || 1), 0, 1)) * DSW; }
  _paint(v, final) {
    const D = this.D, e = this.el;
    if (!D) return;
    const has = D.range ? v.lo !== null && v.hi !== null : v.t !== null && v.t !== undefined;
    e.ar.style.display = has && !D.off ? "" : "none";
    if (has) {
      const a0 = D.range ? this._ang(v.lo) : D.cool ? this._ang(v.t) : DA0, a1 = D.range ? this._ang(v.hi) : D.cool ? DA0 + DSW : this._ang(v.t);
      e.ar.setAttribute("d", arcD(a0, a1, DR));
      const [x, y] = pol(D.cool && !D.range ? a0 : a1, DR);
      e.t1.setAttribute("transform", `translate(${f1(x)} ${f1(y)})`);
      e.t1.style.display = "";
      if (D.range) { const [x2, y2] = pol(a0, DR); e.t2.setAttribute("transform", `translate(${f1(x2)} ${f1(y2)})`); e.t2.style.display = ""; } else e.t2.style.display = "none";
    } else { e.t1.style.display = "none"; e.t2.style.display = "none"; }
    // flow: from the current temperature towards the target
    const cur = D.cur, tg = D.range ? (cur !== null && v.lo !== null && cur < v.lo ? v.lo : v.hi) : v.t;
    if (cur !== null && cur !== undefined) {
      const [cx, cy] = pol(this._ang(cur), DR);
      e.cm.setAttribute("cx", f1(cx)); e.cm.setAttribute("cy", f1(cy)); e.cm.style.display = "";
    } else e.cm.style.display = "none";
    if (D.active && cur !== null && tg !== null && tg !== undefined && Math.abs(this._ang(tg) - this._ang(cur)) > 3) {
      const a = this._ang(cur), b = this._ang(tg);
      e.fl.setAttribute("d", arcD(Math.min(a, b), Math.max(a, b), DR - 15));
      e.fl.classList.toggle("rev", b < a);
      e.fl.style.display = "";
    } else e.fl.style.display = "none";
    this._paintText(final || v);
  }
  _paintText(v) {
    const D = this.D, e = this.el, lang = D.lang, dec = D.step < 1 ? 1 : 0;
    e.lb.textContent = D.label;
    const split = (x) => { const s = fnum(x, dec, lang); const i = s.search(/[,.]\d+$/); return i < 0 ? [s, ""] : [s.slice(0, i), s.slice(i)]; };
    if (D.range && v.lo !== null) {
      e.vl.innerHTML = `<tspan class="vr">${fnum(v.lo, dec, lang)}–${fnum(v.hi, dec, lang)}</tspan><tspan class="vu" dy="-14">°</tspan>`;
    } else if (v.t !== null && v.t !== undefined) {
      const [a, b] = split(v.t);
      e.vl.innerHTML = `<tspan class="vi">${a}</tspan><tspan class="vd">${b}</tspan><tspan class="vu" dy="-20">°</tspan>`;
    } else e.vl.innerHTML = `<tspan class="vi">${fnum(D.cur, 1, lang)}</tspan><tspan class="vu" dy="-20">°</tspan>`;
    e.sb.innerHTML = D.sub || "";
  }
}

/* ---------- history ---------- */
function parseRows(arr) {
  const out = []; let last = {};
  for (const e of arr || []) {
    const t = e.lu != null ? e.lu * 1000 : e.lc != null ? e.lc * 1000 : Date.parse(e.last_updated || e.last_changed);
    if (isNaN(t)) continue;
    let a = e.a !== undefined ? e.a : e.attributes;
    if (a === undefined || a === null) a = last; else last = a;
    out.push({ t, s: e.s !== undefined ? e.s : e.state, a: a || {} });
  }
  return out.sort((x, y) => x.t - y.t);
}
async function fetchRows(hass, ids, t0, t1) {
  const r = await globalThis.__wowView.ws(hass, {
    type: "history/history_during_period", start_time: new Date(t0).toISOString(), end_time: new Date(t1).toISOString(),
    entity_ids: ids, minimal_response: false, no_attributes: false, significant_changes_only: false,
  });
  const out = {};
  ids.forEach((id) => { out[id] = parseRows(r?.[id]); });
  return out;
}
const BAD = ["unavailable", "unknown"];
function inferAct(mode, cur, tgt) {
  if (mode === "off") return "off";
  if (cur === null || tgt === null) return mode === "dry" ? "drying" : mode === "fan_only" ? "fan" : "idle";
  if (mode === "heat") return cur < tgt - 0.2 ? "heating" : "idle";
  if (mode === "cool") return cur > tgt + 0.2 ? "cooling" : "idle";
  if (mode === "dry") return "drying";
  if (mode === "fan_only") return "fan";
  return "idle";
}
const isOnState = (s) => ["on", "heating", "true", "1", "running", "active", "encendido"].includes(String(s).toLowerCase());
/* Converts history rows into spans [a, b) with temperature, target and action */
function segments(dom, rows, t0, t1, heatRows) {
  const seg = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i], a = Math.max(r.t, t0), b = Math.min(i + 1 < rows.length ? rows[i + 1].t : t1, t1);
    if (b <= a) continue;
    if (BAD.includes(r.s)) { seg.push({ a, b, cur: null, tgt: null, act: null, s: r.s }); continue; }
    const A = r.a || {}, cur = num(A.current_temperature);
    const tgt = num(A.temperature) ?? (num(A.target_temp_low) !== null && num(A.target_temp_high) !== null ? (num(A.target_temp_low) + num(A.target_temp_high)) / 2 : null);
    const act = dom === "climate" ? (A.hvac_action ? String(A.hvac_action) : inferAct(r.s, cur, tgt)) : r.s === "off" ? "off" : null;
    seg.push({ a, b, cur, tgt, act, s: r.s });
  }
  if (heatRows && heatRows.length) {
    // binary water-heating sensor: splits the spans
    const hs = heatRows.map((r, i) => ({ a: r.t, b: i + 1 < heatRows.length ? heatRows[i + 1].t : t1, on: isOnState(r.s) }));
    const out = [];
    seg.forEach((s) => {
      let a = s.a;
      hs.forEach((h) => { const x = Math.max(a, h.a), y = Math.min(s.b, h.b); if (y > x) { out.push({ ...s, a: x, b: y, act: s.act === "off" ? "off" : h.on ? "heating" : "idle" }); } });
      if (!out.length || out[out.length - 1].b < s.b) { /* gaps without data */ }
    });
    return out.length ? out : seg;
  }
  return seg;
}
function binsOf(seg, t0, t1, n, key = "cur") {
  const w = (t1 - t0) / n, out = [];
  for (let k = 0; k < n; k++) out.push({ a: t0 + k * w, b: t0 + (k + 1) * w, t: t0 + (k + 0.5) * w, s: 0, d: 0, min: null, max: null });
  seg.forEach((g) => {
    const v = g[key];
    if (v === null || v === undefined) return;
    let a = g.a, k = Math.floor((a - t0) / w);
    while (a < g.b && k < n) {
      if (k >= 0) { const e = Math.min(g.b, t0 + (k + 1) * w), o = out[k]; o.s += v * (e - a); o.d += e - a; if (o.min === null || v < o.min) o.min = v; if (o.max === null || v > o.max) o.max = v; a = e; }
      else a = t0;
      k++;
    }
  });
  return out.map((o) => ({ a: o.a, b: o.b, t: o.t, v: o.d > 0.25 * w ? o.s / o.d : null, min: o.min, max: o.max }));
}
/* Water heater without a heating sensor: heating is inferred from the temperature rise */
function inferWaterActs(seg, t0, t1) {
  const n = Math.max(12, Math.round((t1 - t0) / (10 * MIN))), bs = binsOf(seg, t0, t1, n), w = (t1 - t0) / n;
  const out = [];
  for (let i = 1; i < n; i++) {
    const p = bs[i - 1].v, c = bs[i].v;
    if (p === null || c === null) continue;
    const rate = (c - p) / (w / HR);
    if (rate > 1.5) out.push({ a: bs[i - 1].t, b: bs[i].t });
  }
  // merge adjacent spans
  const m = [];
  out.forEach((x) => { const l = m[m.length - 1]; if (l && x.a - l.b < w * 1.5) l.b = x.b; else m.push({ ...x }); });
  return m.map((x) => ({ a: x.a, b: x.b, kind: "heat" }));
}
function actIntervals(seg) {
  const out = [];
  seg.forEach((g) => {
    const k = KIND_OF(g.act);
    if (!k) return;
    const l = out[out.length - 1];
    if (l && l.kind === k && g.a - l.b < 2 * MIN) l.b = g.b; else out.push({ a: g.a, b: g.b, kind: k });
  });
  return out;
}
function niceTicks(min, max, count = 4) {
  if (min === max) { min -= 1; max += 1; }
  const raw = (max - min) / count, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
  const step = (m < 1.5 ? 1 : m < 2.25 ? 2 : m < 3.5 ? 2.5 : m < 7.5 ? 5 : 10) * p;
  const lo = Math.floor(min / step + 1e-9) * step, hi = Math.ceil(max / step - 1e-9) * step, ticks = [];
  for (let v = lo; v <= hi + step / 1e3; v += step) ticks.push(+v.toFixed(6));
  return { lo, hi, ticks, step };
}
function monoPath(p) {
  const n = p.length;
  if (n < 2) return "";
  if (n === 2) return `M${f1(p[0][0])} ${f1(p[0][1])} L${f1(p[1][0])} ${f1(p[1][1])}`;
  const dx = [], m = [], t = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = p[i + 1][0] - p[i][0] || 1e-6; m[i] = (p[i + 1][1] - p[i][1]) / dx[i]; }
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
  let d = `M${f1(p[0][0])} ${f1(p[0][1])}`;
  for (let i = 0; i < n - 1; i++) { const h = dx[i] / 3; d += ` C${f1(p[i][0] + h)} ${f1(p[i][1] + t[i] * h)},${f1(p[i + 1][0] - h)} ${f1(p[i + 1][1] - t[i + 1] * h)},${f1(p[i + 1][0])} ${f1(p[i + 1][1])}`; }
  return d;
}
function runs(pts) { const r = []; let c = []; pts.forEach((p) => { if (p[1] === null) { if (c.length) r.push(c); c = []; } else c.push(p); }); if (c.length) r.push(c); return r; }

/* =====================================================================
 * Card styles
 * ===================================================================== */
const CSS = `
:host{display:block;height:100%}
ha-card{display:block;position:relative;height:100%;min-height:108px;overflow:hidden;isolation:isolate;border-radius:var(--ha-card-border-radius,12px);background:#14161c;border:1px solid rgba(255,255,255,.07);box-shadow:var(--ha-card-box-shadow,none);color:#fff;cursor:pointer;container-type:size;font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased;transition:transform .25s cubic-bezier(.2,.8,.2,1),border-color 1s;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;--k:.15;--pk:0;--rgb:148,163,184;--acc:rgb(var(--rgb))}
ha-card.lt,.ov.lt{--acc:color-mix(in srgb,rgb(var(--rgb)) 78%,#000)}
ha-card:active:not(.btnpress){transform:scale(.97)}
ha-card.on{border-color:rgba(var(--rgb),.3)}
.bg{position:absolute;inset:0;background:linear-gradient(155deg,#1e212b 0%,#111318 100%);z-index:-4}
.glow{position:absolute;inset:-25%;background:radial-gradient(55% 60% at 88% 18%,rgba(var(--rgb),.6),transparent 70%),radial-gradient(45% 55% at 5% 105%,rgba(var(--rgb),.3),transparent 70%);opacity:var(--k);transition:opacity 1.4s,background 1s;z-index:-3}
.on .glow{animation:breathe 7s ease-in-out infinite}
.sheen{position:absolute;inset:0;background:linear-gradient(105deg,transparent 38%,rgba(255,255,255,.08) 50%,transparent 62%);transform:translateX(-130%);z-index:-1;pointer-events:none}
.on .sheen{animation:sheen 9s ease-in-out infinite}
.parts{position:absolute;inset:0;z-index:-2;opacity:var(--pk);transition:opacity 1.2s;pointer-events:none}
.parts i{position:absolute;bottom:-8px;width:3px;height:3px;border-radius:50%;background:rgb(var(--rgb));box-shadow:0 0 6px 1px rgba(var(--rgb),.85);animation:rise var(--spd,5s) linear infinite;opacity:0}
.k-cool .parts i{bottom:auto;top:-8px;animation-name:fall;background:#fff;box-shadow:0 0 6px 1px rgba(var(--rgb),.9)}
.k-fan .parts i{bottom:auto;left:-8px !important;top:var(--y);animation-name:drift;width:14px;height:1.5px;border-radius:2px}
.fg{position:absolute;inset:0;padding:10px 12px;display:flex;flex-direction:column;min-width:0}
.head{display:flex;align-items:center;gap:9px;min-width:0;flex:none}
.badge{position:relative;width:30px;height:30px;flex:none;display:grid;place-items:center;border-radius:50%;background:rgba(var(--rgb),.16);color:rgb(var(--rgb));transition:background 1s,color 1s}
.ico{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;overflow:visible}
.ico .f{fill:currentColor;stroke:none}
.on .i-fl{animation:flick 1.6s ease-in-out infinite;transform-origin:12px 20px}
.on .i-spin{animation:spin 9s linear infinite;transform-origin:12px 12px}
.on .i-spin2{animation:spin 1.6s linear infinite;transform-origin:12px 12px}
.on .i-bob{animation:bob 2.2s ease-in-out infinite}
.name:focus{outline:none}ha-card:has(.name:focus-visible){box-shadow:0 0 0 2px var(--acc)}
.flt{flex:none;display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:rgba(245,158,11,.18);color:#fbbf24}.flt[hidden]{display:none}.flt .ico{width:14px;height:14px}.lt .flt{color:#92400e}
/* Small card: on the corner of the round icon, so the name keeps its room. */
ha-card:not(.isdial) .head{position:relative}ha-card:not(.isdial) .flt{position:absolute;left:18px;top:15px;width:17px;height:17px;background:#f59e0b;color:#1c1206}ha-card:not(.isdial) .flt .ico{width:11px;height:11px}
.name{font-size:13px;font-weight:500;opacity:.82;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:1}
.pw{all:unset;cursor:pointer;flex:none;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.07);color:rgba(255,255,255,.55);transition:background .4s,color .4s,box-shadow .4s,transform .2s;-webkit-tap-highlight-color:transparent}
.pw .ico{width:15px;height:15px;stroke-width:2.1}
.pw.on{background:rgba(var(--rgb),.22);color:rgb(var(--rgb));box-shadow:0 0 14px rgba(var(--rgb),.35)}
.pw:active,.bt:active{transform:scale(.86)}
.pw.hide{display:none}
.bt{all:unset;cursor:pointer;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.11);color:#fff;transition:background .25s,transform .15s;-webkit-tap-highlight-color:transparent;flex:none}
.bt .ico{width:17px;height:17px;stroke-width:2.2}
.bt:hover{background:rgba(255,255,255,.14)}
.bt:active{background:rgba(var(--rgb),.35)}
/* compact */
.cmp{flex:1;display:flex;align-items:flex-end;gap:8px;min-height:0;padding-bottom:2px}
.cl{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:flex-end;min-height:0}
.val{display:flex;align-items:flex-start;font-size:clamp(24px,25cqh,46px);font-weight:600;letter-spacing:-.03em;line-height:1;font-variant-numeric:tabular-nums;white-space:nowrap;text-shadow:0 0 20px rgba(var(--rgb),calc(var(--k) * .9)),0 1px 2px rgba(0,0,0,.45)}
.val .vd{font-size:.55em;margin-top:.08em;font-weight:500;opacity:.85;letter-spacing:0}
.val .vu{font-size:.5em;margin-top:.06em;font-weight:400;opacity:.6;margin-left:1px}
.sub{display:flex;align-items:center;gap:5px;font-size:11.5px;margin-top:5px;white-space:nowrap;overflow:hidden;min-width:0;text-shadow:0 1px 3px #000,0 0 8px #111}
.sub .tg{font-weight:600;color:rgb(var(--rgb));display:inline-flex;align-items:center;gap:2px;transition:color 1s}
.sub .tg.pend{animation:pend .9s ease-in-out infinite}
.sub .st{opacity:.72;overflow:hidden;text-overflow:ellipsis}
.sub .dot{width:6px;height:6px;border-radius:50%;background:rgb(var(--rgb));flex:none}
.on .sub .dot{animation:dotp 1.8s ease-out infinite;color:rgb(var(--rgb))}.on .sub .dot{position:relative}.on .sub .dot::after{content:"";position:absolute;inset:0;border-radius:50%;background:currentColor;pointer-events:none;animation:dotr 1.8s ease-out infinite}
.btns{display:flex;flex-direction:column;gap:6px;position:absolute;right:10px;top:50%;transform:translateY(-50%)}
.cl{padding-right:40px}
ha-card:not(.isdial) .head{padding-right:38px}
ha-card:not(.isdial) .head .pw{display:none}
.cmp .bt{width:32px;height:32px}
.cmp .bon{display:none;width:36px;height:36px}
.isoff .cmp .bt,.nobtn .cmp .bt{display:none}
.isoff .cmp .bon{display:grid}
@container (max-width:200px){.sub .hum{display:none}}
.spark{position:absolute;left:0;bottom:0;width:100%;height:42%;overflow:visible;z-index:-2;pointer-events:none;opacity:.75}
.sl{fill:none;stroke:rgb(var(--rgb));stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 0 4px rgba(var(--rgb),.7))}
.stg{fill:none;stroke:rgba(255,255,255,.35);stroke-width:1;stroke-dasharray:3 3}
.draw .sl{stroke-dasharray:1;stroke-dashoffset:1;animation:draw 1.6s cubic-bezier(.4,0,.2,1) forwards}
.draw .sa{animation:fadein 1.4s .3s both}
.strip{position:absolute;left:0;right:0;bottom:0;height:3px;z-index:-1;pointer-events:none;display:flex}
.strip i{position:absolute;top:0;bottom:0;border-radius:2px}
.hum{display:inline-flex;align-items:center;gap:2px;opacity:.7}
.hum .ico{width:11px;height:11px}
/* dial layout */
.dl{display:none;flex:1;min-height:0;position:relative;align-items:center;justify-content:center;margin:2px -4px 0}
.isdial .cmp,.isdial .spark{display:none}
.isdial .dl{display:flex}
.dl .dw{position:relative;height:100%;max-height:100%;aspect-ratio:1;max-width:100%}
.dl .dh{width:100%;height:100%}
.dl .bts{position:absolute;left:0;right:0;bottom:4%;display:flex;justify-content:center;gap:clamp(14px,14cqw,46px)}
/* mid (3 rows): dial on the left, buttons beside it */
.isdial .badge{display:none}
.isdial .name{font-size:14px;opacity:.9}
.ismid .dl{gap:clamp(6px,5cqw,22px);margin:4px 0 0}
.ismid .dl .dw{max-width:calc(100% - 44px);flex:none}
.ismid .dl .bts{position:static;flex-direction:column-reverse;justify-content:center;gap:10px;flex:none}
.ismid .dl .bt{width:34px;height:34px}
.ismid .dtk{display:none}
.ismid .dlb{font-size:15px}
.ismid .dsb{font-size:14.5px}
.ismid .shum{display:none}
.ismid .dvl .vi{font-size:52px}
.ismid .dvl .vd{font-size:22px}
.ismid .dvl .vr{font-size:34px}
.dl .bt{width:clamp(30px,13cqw,40px);height:clamp(30px,13cqw,40px)}
svg.dial{display:block;width:100%;height:100%;overflow:visible;touch-action:none}
svg.dial.nodrag{touch-action:auto}
.dglow{opacity:calc(var(--k) * .55);transition:opacity 1s}
.act .dglow{animation:pulse2 4s ease-in-out infinite;transform-origin:100px 100px}
.dtk line{stroke:rgba(255,255,255,.18);stroke-width:1}
.dtk line.b{stroke:rgba(255,255,255,.4);stroke-width:1.4}
.dtr{fill:none;stroke:rgba(255,255,255,.08);stroke-width:13;stroke-linecap:round}
.dar{fill:none;stroke-width:13;stroke-linecap:round;filter:drop-shadow(0 0 6px rgba(var(--rgb),.55));transition:opacity .6s}
.dfl{fill:none;stroke:rgba(var(--rgb),.9);stroke-width:2.4;stroke-linecap:round;stroke-dasharray:2 6;animation:flow 1.1s linear infinite}
.dfl.rev{animation-direction:reverse}
.dcm{fill:#fff;stroke:rgba(0,0,0,.5);stroke-width:1.5}
.dth{transition:opacity .4s}
.dth .thh{fill:rgba(var(--rgb),.28);opacity:0;transition:opacity .3s}
.dth .thc{fill:#fff;stroke:rgb(var(--rgb));stroke-width:4;filter:drop-shadow(0 0 5px rgba(var(--rgb),.9))}
.dragging .thh{opacity:1;animation:pulse3 1s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.off .dth .thc{stroke:rgba(255,255,255,.4);filter:none}
.off .dfl{display:none}
.dlb{fill:rgb(var(--rgb));font-size:13px;font-weight:600;letter-spacing:.01em;transition:fill 1s}
.off .dlb{fill:rgba(255,255,255,.65)}
.dvl{fill:#fff;font-weight:300;font-variant-numeric:tabular-nums}
.dvl .vi{font-size:44px;letter-spacing:-2px}
.dvl .vd{font-size:19px;font-weight:400;opacity:.85}
.dvl .vu{font-size:15px;font-weight:400;opacity:.65}
.dvl .vr{font-size:30px;letter-spacing:-1px}
.dsb{fill:rgba(255,255,255,.7);font-size:11px;font-weight:500}
.isdial .strip{left:12px;right:12px;bottom:6px;height:3px;border-radius:2px;background:rgba(255,255,255,.05)}
.dead{opacity:.55}
/* ---------- light theme ---------- */
ha-card.lt{background:#fff;border-color:rgba(15,23,42,.08);color:#1b1f2a;box-shadow:var(--ha-card-box-shadow,0 1px 3px rgba(15,23,42,.06))}
ha-card.lt.on{border-color:rgba(var(--rgb),.35)}
.lt .bg{background:linear-gradient(155deg,#ffffff 0%,#f2f4f8 100%)}
.lt .glow{opacity:calc(var(--k) * .55)}
.lt .sheen{background:linear-gradient(105deg,transparent 38%,rgba(255,255,255,.75) 50%,transparent 62%)}
.lt.k-cool .parts i{background:rgb(var(--rgb))}
.lt .parts i{box-shadow:0 0 5px rgba(var(--rgb),.6)}
.lt .badge{background:rgba(var(--rgb),.14);color:var(--acc)}
.lt .name{opacity:.78}
.lt .pw{background:rgba(15,23,42,.05);color:rgba(15,23,42,.45)}
.lt .pw.on{background:rgba(var(--rgb),.16);color:var(--acc);box-shadow:0 0 12px rgba(var(--rgb),.25)}
.lt .bt{background:rgba(255,255,255,.75);border-color:rgba(15,23,42,.1);color:#1b1f2a;box-shadow:0 1px 3px rgba(15,23,42,.08)}
.lt .bt:hover{background:#fff}
.lt .bt:active{background:rgba(var(--rgb),.25)}
.lt .val{text-shadow:0 0 18px rgba(var(--rgb),calc(var(--k) * .45))}
.lt .sub{text-shadow:none}
.lt .sub .tg{color:var(--acc)}
.lt .stg{stroke:rgba(15,23,42,.3)}
.lt .spark{opacity:.85}
.lt.isdial .strip{background:rgba(15,23,42,.06)}
.lt .dglow{opacity:calc(var(--k) * .35)}
.lt .dtk line{stroke:rgba(15,23,42,.16)}
.lt .dtk line.b{stroke:rgba(15,23,42,.35)}
.lt .dtr{stroke:rgba(15,23,42,.07)}
.lt .dar{filter:drop-shadow(0 0 5px rgba(var(--rgb),.35))}
.lt .dcm{stroke:rgba(15,23,42,.55)}
.lt .dth .thc{filter:drop-shadow(0 1px 3px rgba(15,23,42,.25)) drop-shadow(0 0 4px rgba(var(--rgb),.5))}
.lt .off .dth .thc{stroke:rgba(15,23,42,.28);filter:drop-shadow(0 1px 2px rgba(15,23,42,.2))}
.lt .dlb{fill:var(--acc)}
.lt .off .dlb{fill:rgba(15,23,42,.55)}
.lt .dvl{fill:#1b1f2a}
.lt .dsb{fill:rgba(15,23,42,.6)}
@container (max-height:104px){.sub .st{display:none}}
@container (max-width:150px){.dl .bts{display:none}}
.paused *,.paused{animation-play-state:paused !important}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none !important}}
@keyframes rise{0%{transform:translateY(0);opacity:0}15%{opacity:1}85%{opacity:.7}100%{transform:translateY(-130cqh);opacity:0}}
@keyframes fall{0%{transform:translateY(0) translateX(0);opacity:0}15%{opacity:1}85%{opacity:.7}100%{transform:translateY(130cqh) translateX(12px);opacity:0}}
@keyframes drift{0%{transform:translateX(0);opacity:0}15%{opacity:.8}85%{opacity:.5}100%{transform:translateX(120cqw);opacity:0}}
@keyframes sheen{0%,62%{transform:translateX(-130%)}100%{transform:translateX(130%)}}
@keyframes breathe{50%{transform:scale(1.08) translate(-2%,2%)}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes flick{0%,100%{transform:scale(1,1)}30%{transform:scale(.94,1.06)}60%{transform:scale(1.05,.95)}}
@keyframes bob{50%{transform:translateY(1.4px)}}
@keyframes flow{to{stroke-dashoffset:-16}}
@keyframes pulse2{50%{opacity:calc(var(--k) * .9);transform:scale(1.06)}}
@keyframes pulse3{50%{transform:scale(1.25)}}
@keyframes pend{50%{opacity:.45}}
@keyframes draw{to{stroke-dashoffset:0}}
@keyframes fadein{from{opacity:0}}
/* Pulse: the dot dims slightly while a ring grows and fades. Only opacity and transform are
   animated (on a pseudo-element) so the compositor runs it without repainting the card. */
@keyframes dotp{0%{opacity:1}70%{opacity:.75}100%{opacity:1}}
@keyframes dotr{0%{transform:scale(1);opacity:.85}100%{transform:scale(2.6);opacity:0}}
`;

/* =====================================================================
 * Card
 * ===================================================================== */
class ClimateWowCard extends HTMLElement {
  constructor() { super(); this._uid = ++CWC_UID; this._visible = true; this._rows = null; }
  static getStubConfig(hass) {
    const e = Object.keys(hass?.states || {}).find((id) => id.startsWith("climate.")) || Object.keys(hass?.states || {}).find((id) => id.startsWith("water_heater."));
    return { entity: e || "climate.living_room" };
  }
  static getConfigElement() { return document.createElement("climate-wow-editor"); }
  setConfig(c) {
    if (!c || !c.entity) throw new Error(T(WI.lang(this._hass, c), "err_entity"));
    if (!/^(climate|water_heater)\./.test(c.entity)) throw new Error(T(WI.lang(this._hass, c), "err_domain"));
    const prev = this._config?.entity;
    this._config = { layout: "auto", animations: true, tap_action: "fullscreen", show_power: true, show_filter: true, default_range: "24h", ...c };
    this._config.animations = globalThis.__wowSettings.anim(this, c); // card > device > home > default
    if (prev && prev !== c.entity) { this._rows = null; this._fetchedAt = 0; this._pend = null; }
    this._build();
    if (this._hass) { this._update(); if (!this._fetchedAt) this._fetch(); }
  }
  get _dom() { return this._config.entity.split(".")[0]; }
  /* _lang: number and date locale · _tl: UI string language · _t(): translate */
  get _lang() { return WI.fmtLang(this._hass, this._config); }
  get _tl() { return WI.lang(this._hass, this._config); }
  _t(k, v) { return T(this._tl, k, v); }
  /* Layout for the current device: layout_phone / layout_tablet / layout_desktop, falling back to layout */
  get _layout() { const c = this._config || {}, d = c[`layout_${deviceKind()}`]; return d && d !== "default" ? d : c.layout || "auto"; }
  get _rowsDef() { return LAYOUT_ROWS[this._layout] || 2; }
  getCardSize() { return this._rowsDef; }
  getGridOptions() { return { columns: 6, rows: this._rowsDef, min_columns: 3, min_rows: 2 }; }
  getLayoutOptions() { return { grid_columns: 2, grid_rows: this._rowsDef }; }

  set hass(h) {
    globalThis.__wowSettings.hass(h);
    const old = this._hass;
    this._hass = h;
    // The button labels are part of the markup, so a new language rebuilds the card.
    const lc = !!this._card && this._bl !== this._tl;
    if (!this._card || lc) this._build();
    this._theme();
    const ids = [this._config.entity, this._config.humidity_entity, this._config.heating_entity, this._filterId()].filter(Boolean);
    if (!old || lc || ids.some((id) => old.states[id] !== h.states[id])) this._update();
    if (lc) this._renderSpark(false);
    if (!this._fetchedAt && this.isConnected) this._fetch();
    if (this._dlg) this._dlg.refresh();
  }

  connectedCallback() {
    this._io = new IntersectionObserver((en) => { this._visible = en[0].isIntersecting; this._pause(); });
    this._io.observe(this);
    this._onVis = () => { this._pause(); if (!document.hidden && Date.now() - (this._fetchedAt || 0) > 10 * MIN) this._fetch(); };
    document.addEventListener("visibilitychange", this._onVis);
    this._onWin = () => { clearTimeout(this._winT); this._winT = setTimeout(() => this._card && this._fit(), 150); };
    window.addEventListener("resize", this._onWin);
    try { this._mq = window.matchMedia("(prefers-color-scheme: dark)"); this._onMq = () => this._theme(); this._mq.addEventListener("change", this._onMq); } catch (e) { /* matchMedia unavailable */ }
    this._refT = setInterval(() => { if (!document.hidden) this._fetch(); }, 15 * MIN);
    if (this._card) this._observe();
    if (this._hass && !this._fetchedAt) this._fetch();
  }
  disconnectedCallback() {
    this._io?.disconnect(); this._ro?.disconnect();
    document.removeEventListener("visibilitychange", this._onVis);
    try { this._mq?.removeEventListener("change", this._onMq); } catch (e) { /* matchMedia unavailable */ }
    window.removeEventListener("resize", this._onWin);
    clearInterval(this._refT); clearTimeout(this._sendT);
    if (this._dlg) this._dlg.close(true);
  }
  _pause() { this._card?.classList.toggle("paused", !this._visible || document.hidden || !!this._dlg); }
  _theme() {
    if (!this._card) return;
    const dark = isDark(this._hass, this._config);
    if (dark === this._dark) return;
    this._dark = dark;
    this._card.classList.toggle("lt", !dark);
    this._dlg?.theme();
  }

  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._bl = this._tl;
    const t = (k) => this._t(k);
    const parts = Array.from({ length: 10 }, () => `<i style="left:${(6 + Math.random() * 88).toFixed(1)}%;--y:${(10 + Math.random() * 80).toFixed(0)}%;animation-delay:${(-Math.random() * 6).toFixed(2)}s;width:${(2 + Math.random() * 2).toFixed(1)}px;height:${(2 + Math.random() * 2).toFixed(1)}px"></i>`).join("");
    this.shadowRoot.innerHTML = `<style>${CSS}</style>
<ha-card>
  <div class="bg"></div><div class="glow"></div><div class="parts">${parts}</div><svg class="spark"></svg><div class="strip"></div><div class="sheen"></div>
  <div class="fg">
    <div class="head"><div class="badge"><span class="icw"></span></div><div class="name" role="button" tabindex="0"></div><span class="flt" role="img" hidden>${ico("filter")}</span><button class="pw" aria-label="${t("a_power")}">${ico("off")}</button></div>
    <div class="cmp">
      <div class="cl"><div class="val"><span class="vi">–</span><span class="vd"></span><span class="vu">°</span></div><div class="sub"></div></div>
      <div class="btns"><button class="bt up" aria-label="${t("a_up")}">${ico("plus")}</button><button class="bt dn" aria-label="${t("a_down")}">${ico("minus")}</button><button class="pw bon" aria-label="${t("a_on")}">${ico("off")}</button></div>
    </div>
    <div class="dl"><div class="dw"><div class="dh"></div></div><div class="bts"><button class="bt dn" aria-label="${t("a_down")}">${ico("minus")}</button><button class="bt up" aria-label="${t("a_up")}">${ico("plus")}</button></div></div>
  </div>
</ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._card = $("ha-card");
    this._el = { name: $(".name"), flt: $(".flt"), icw: $(".icw"), pw: $(".pw"), vi: $(".val .vi"), vd: $(".val .vd"), sub: $(".sub"), spark: $(".spark"), strip: $(".strip"), dl: $(".dl") };
    this._dial = new CwcDial($(".dh"), {
      draggable: this._config?.dial_drag === true, animations: this._config?.animations,
      onInput: (v) => this._setPend(v, false), onCommit: (v) => this._setPend(v, true),
    });
    this._card.addEventListener("click", () => this._onTap());
    /* The card holds its own buttons, so the keyboard reaches the card action through the name (no nested controls). */
    this._el.name.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); this._onTap(); } });
    if (this._config?.tap_action === "none") { this._el.name.removeAttribute("role"); this._el.name.removeAttribute("tabindex"); }
    this.shadowRoot.querySelectorAll(".bt").forEach((b) => {
      b.addEventListener("click", (e) => { e.stopPropagation(); this.nudge(b.classList.contains("up") ? 1 : -1); });
      b.addEventListener("pointerdown", () => this._card.classList.add("btnpress"));
      b.addEventListener("pointerup", () => setTimeout(() => this._card.classList.remove("btnpress"), 50));
    });
    this.shadowRoot.querySelectorAll(".pw").forEach((b) => {
      b.addEventListener("pointerdown", () => this._card.classList.add("btnpress"));
      b.addEventListener("click", (e) => { e.stopPropagation(); setTimeout(() => this._card.classList.remove("btnpress"), 50); this.togglePower(); });
    });
    this._iconKey = null; this._kindCls = null; this._drawn = false; this._dark = undefined;
    this._theme();
    this._observe();
  }
  _observe() {
    this._ro?.disconnect();
    this._ro = new ResizeObserver(() => this._fit());
    this._ro.observe(this._card);
  }
  _fit() {
    {
      const h = this._card.clientHeight, w = this._card.clientWidth;
      const L = this._layout;
      const f = L === "compact" ? "c" : L === "mid" ? "m" : L === "dial" ? "d" : h >= 230 ? "d" : h >= 150 ? "m" : "c";
      this._card.classList.toggle("isdial", f !== "c");
      this._card.classList.toggle("ismid", f === "m");
      if (w && w !== this._lw) { this._lw = w; this._renderSpark(false); }
      const dev = deviceKind();
      if (this._dev && dev !== this._dev) this.dispatchEvent(new CustomEvent("card-visibility-changed", { bubbles: true, composed: true, detail: { value: true } }));
      this._dev = dev;
    }
  }

  /* ---------- state ---------- */
  /* The sensor of the same device that says how much life its filter has left, in %. */
  _filterId() {
    const h = this._hass, id = this._config.entity, E = h.entities || {};
    if (this._config.show_filter === false) return null;
    if (this._flt?.E !== E || this._flt.id !== id) {
      const dev = E[id]?.device_id;
      this._flt = { E, id, f: (dev && Object.keys(E).find((x) => E[x].device_id === dev && x.startsWith("sensor.") && !E[x].hidden && /filt(er|r[oe])/.test(x) && !/used|usage|usad|dirt|clog/.test(x) && h.states[x]?.attributes?.unit_of_measurement === "%")) || null };
    }
    return this._flt.f;
  }
  /* Its life left when it is time to clean it (10 % or less), else null. */
  _filterLow() { const x = this._filterId(), v = x ? num(this._hass.states[x]?.state) : null; return v !== null && v >= 0 && v <= 10 ? Math.round(v) : null; }
  state() {
    const c = this._config, h = this._hass, st = h?.states[c.entity], dom = this._dom, lang = this._lang, tl = this._tl;
    if (!st) return { missing: true, dom, lang };
    const a = st.attributes || {}, unavail = BAD.includes(st.state);
    const off = st.state === "off";
    const cur = num(a.current_temperature);
    let tgt = num(a.temperature), lo = num(a.target_temp_low), hi = num(a.target_temp_high);
    const range = dom === "climate" && tgt === null && lo !== null && hi !== null;
    const isW = dom === "water_heater";
    const min = num(c.min_temp) ?? num(a.min_temp) ?? (isW ? 30 : 7), max = num(c.max_temp) ?? num(a.max_temp) ?? (isW ? 65 : 35);
    const step = num(c.step) ?? num(a.target_temp_step) ?? (isW ? 1 : (num(a.target_temp_step) || 0.5));
    // pending: values just requested that HA has not confirmed yet
    const p = this._pend;
    if (p) {
      const okT = p.t === undefined || (tgt !== null && Math.abs(tgt - p.t) < 1e-3), okR = p.lo === undefined || (lo !== null && Math.abs(lo - p.lo) < 1e-3 && Math.abs(hi - p.hi) < 1e-3);
      if ((okT && okR && p.sent) || Date.now() - p.at > 12e3) this._pend = null;
      else { if (p.t !== undefined) tgt = p.t; if (p.lo !== undefined) { lo = p.lo; hi = p.hi; } }
    }
    let act;
    const heatEnt = c.heating_entity && h.states[c.heating_entity];
    if (unavail) act = null;
    else if (off) act = "off";
    else if (dom === "climate") act = a.hvac_action ? String(a.hvac_action) : inferAct(st.state, cur, tgt ?? (range ? (cur !== null && cur < lo ? lo : hi) : null));
    else if (heatEnt) act = isOnState(heatEnt.state) ? "heating" : "idle";
    else act = this._waterHeating() ? "heating" : "idle";
    const kind = KIND_OF(act);
    const active = !!kind;
    let rk = off || unavail ? "off" : kind || (isW ? "water" : MODE_KIND[st.state] || "auto");
    let rgb = RGB[rk];
    if (isW && !off && !unavail && !active) rgb = stopRgb(WATER_STOPS, cur ?? tgt);
    const fmtState = (s) => { try { const r = h.formatEntityState?.(st, s); if (r && r !== s) return r; } catch (e) { /* formatter unavailable */ } return TL(tl, isW ? "wh" : "hv", s); };
    const fmtAttr = (k, v, pre) => { try { const r = h.formatEntityAttributeValue?.(st, k, v); if (r && plain(r) !== plain(v)) return r; /* else Home Assistant has no word for it */ } catch (e) { /* formatter unavailable */ } return TL(tl, pre, v); };
    let label;
    if (unavail) label = T(tl, "st_unavail");
    else if (off) label = T(tl, "act_off");
    else if (isW) label = T(tl, act === "heating" ? "st_heating" : cur !== null && tgt !== null && cur >= tgt - 2 ? "st_at_temp" : "st_idle");
    else label = TL(tl, "act", act);
    const hum = c.humidity_entity ? num(h.states[c.humidity_entity]?.state) : num(a.current_humidity);
    return {
      st, a, dom, isW, lang, tl, unavail, off, cur, tgt, lo, hi, range, min, max, step, act, kind, active, rk, rgb, label,
      mode: st.state, modeLabel: fmtState(st.state), fmtState, fmtAttr, hum,
      modes: isW ? a.operation_list || [] : a.hvac_modes || [],
      fan: a.fan_mode, fans: a.fan_modes || [], swing: a.swing_mode, swings: a.swing_modes || [], preset: a.preset_mode, presets: a.preset_modes || [],
      away: a.away_mode, pending: !!this._pend,
      name: c.name ?? a.friendly_name ?? c.entity,
    };
  }
  /* water heater: considered heating if it rose more than 1 degree in the last 20 min */
  _waterHeating() {
    const pts = this._live;
    if (!pts || pts.length < 2) return false;
    const now = Date.now(), recent = pts.filter((p) => now - p[0] < 25 * MIN && p[1] !== null);
    if (recent.length < 2) return false;
    const minV = Math.min(...recent.map((p) => p[1])), last = recent[recent.length - 1][1];
    return last - minV >= 1 && last >= recent[recent.length - 2][1];
  }

  _setPend(v, commit) {
    const S = this.state();
    if (S.missing || S.unavail) return;
    this._pend = S.range ? { lo: v.lo, hi: v.hi, at: Date.now() } : { t: v.t, at: Date.now() };
    clearTimeout(this._sendT);
    this._update(true);
    if (commit) this._send(); else this._sendT = setTimeout(() => this._send(), 1500);
  }
  nudge(dir) {
    const S = this.state();
    if (S.missing || S.unavail) return;
    const st = S.step, r = (x) => +clamp(Math.round((x + dir * st) / st) * st, S.min, S.max).toFixed(2);
    if (S.range) this._pend = { lo: r(S.lo), hi: r(S.hi), at: Date.now() };
    else this._pend = { t: r(S.tgt ?? S.cur ?? (S.min + S.max) / 2), at: Date.now() };
    try { navigator.vibrate?.(6); } catch (e) { /* vibration unsupported */ }
    this._update(true);
    if (this._dlg) this._dlg.refresh();
    clearTimeout(this._sendT);
    this._sendT = setTimeout(() => this._send(), 900);
  }
  _send() {
    const p = this._pend;
    if (!p || !this._hass) return;
    p.sent = true; p.at = Date.now();
    const ent = this._config.entity;
    if (this._dom === "water_heater") this._call("water_heater", "set_temperature", { temperature: p.t });
    else if (p.lo !== undefined) this._call("climate", "set_temperature", { target_temp_low: p.lo, target_temp_high: p.hi });
    else this._call("climate", "set_temperature", { temperature: p.t });
    return ent;
  }
  _call(domain, service, data) {
    try {
      const r = this._hass.callService(domain, service, { entity_id: this._config.entity, ...data });
      if (r && r.catch) r.catch((e) => { console.warn("climate-wow-card", e); this._pend = null; this._update(); });
      return r;
    } catch (e) { console.warn("climate-wow-card", e); return null; }
  }
  togglePower() {
    const S = this.state();
    if (S.missing || S.unavail) return;
    if (S.isW) {
      if (S.off) { const m = this._config.on_mode || S.modes.find((x) => x !== "off"); if (m) this.setMode(m); }
      else if (S.modes.includes("off")) this.setMode("off");
      return;
    }
    if (!S.off) { this.setMode("off"); return; }
    const want = this._config.on_mode;
    if (want) { this.setMode(want); return; }
    const r = this._call("climate", "turn_on", {});
    const fb = () => { const m = ["heat_cool", "auto", "heat", "cool"].find((x) => S.modes.includes(x)) || S.modes.find((x) => x !== "off"); if (m) this.setMode(m); };
    if (r && r.catch) r.catch(fb); else if (!r) fb();
  }
  setMode(m) {
    if (this._dom === "water_heater") this._call("water_heater", "set_operation_mode", { operation_mode: m });
    else this._call("climate", "set_hvac_mode", { hvac_mode: m });
  }

  _dialData(S) {
    const lang = S.lang;
    let sub = "";
    if (S.cur !== null) sub = this._t("dial_now", { v: fnum(S.cur, 1, lang) });
    if (S.hum !== null && S.hum !== undefined) sub += `<tspan class="shum"> · ${fnum(S.hum, 0, lang)} %</tspan>`;
    return { min: S.min, max: S.max, step: S.step, cur: S.cur, tgt: S.tgt, lo: S.lo, hi: S.hi, range: S.range, cool: S.mode === "cool", off: S.off || S.unavail, unavail: S.unavail, active: S.active, label: S.label, sub, lang };
  }

  _update(fromUser) {
    if (!this._hass || !this._card) return;
    const c = this._config, e = this._el, S = this.state();
    if (S.missing) { e.name.textContent = c.name ?? c.entity; e.sub.textContent = this._t("not_found", { id: c.entity }); return; }
    const lang = S.lang;
    if (S.cur !== null) this._liveAdd(S.cur);
    this._card.style.setProperty("--rgb", S.rgb);
    const kc = `k-${S.kind || "none"}`;
    if (kc !== this._kindCls) { if (this._kindCls) this._card.classList.remove(this._kindCls); this._card.classList.add(kc); this._kindCls = kc; }
    this._card.classList.toggle("on", S.active);
    this._card.classList.toggle("dead", S.unavail);
    const k = S.off || S.unavail ? 0.08 : S.active ? 0.75 : 0.3;
    this._card.style.setProperty("--k", k.toFixed(2));
    this._card.style.setProperty("--pk", S.active ? "0.9" : "0");
    this._card.style.setProperty("--spd", S.kind === "fan" ? "2.6s" : S.kind === "cool" ? "5.5s" : "4.2s");
    const icK = S.isW ? (S.off ? "off" : "water") : S.off ? "off" : S.kind || HVAC_IC[S.mode] || "thermo";
    if (icK !== this._iconKey) { this._iconKey = icK; e.icw.innerHTML = ico(icK); }
    e.name.textContent = S.name;
    const low = this._filterLow();
    e.flt.hidden = low === null;
    if (low !== null) { e.flt.title = `${this._t("filter_t")} · ${this._t("filter", { p: low })}`; e.flt.setAttribute("aria-label", e.flt.title); }
    const canPw = c.show_power !== false && !S.unavail && (!S.isW || S.modes.includes("off"));
    e.pw.classList.toggle("hide", !canPw);
    e.pw.classList.toggle("on", !S.off);
    this._card.classList.toggle("isoff", S.off && canPw);
    this._card.classList.toggle("nobtn", S.unavail || (S.off && !canPw));
    // compact
    const dec = 1, show = S.cur ?? S.tgt;
    const s = fnum(show, dec, lang), i = s.search(/[,.]\d+$/);
    e.vi.textContent = i < 0 ? s : s.slice(0, i);
    e.vd.textContent = i < 0 ? "" : s.slice(i);
    const tdec = S.step < 1 ? 1 : 0;
    const tgtTxt = S.range ? `${fnum(S.lo, tdec, lang)}–${fnum(S.hi, tdec, lang)}°` : S.tgt !== null ? `${fnum(S.tgt, tdec, lang)}°` : "";
    const hum = S.hum !== null && S.hum !== undefined ? `<span class="hum">${ico("hum")}${fnum(S.hum, 0, lang)}%</span>` : "";
    e.sub.innerHTML = S.off || S.unavail
      ? `<span class="dot"></span><span class="st">${S.label}${tgtTxt ? ` · ${tgtTxt}` : ""}</span>`
      : `${tgtTxt ? `<span class="tg${S.pending ? " pend" : ""}">→ ${tgtTxt}</span>` : ""}<span class="dot"></span><span class="st">${S.isW && !S.active ? S.modeLabel : S.label}</span>${hum}`;
    // dial layout
    this._dial.o.draggable = c.dial_drag === true;
    this._dial.set(this._dialData(S), !fromUser);
    if (Date.now() - (this._sparkAt || 0) > 60e3) this._renderSpark(false);
  }

  /* ---------- card history (24 h) ---------- */
  _liveAdd(v) {
    if (!this._live) this._live = [];
    const l = this._live[this._live.length - 1];
    if (!l || l[1] !== v) this._live.push([Date.now(), v]);
    while (this._live.length > 2 && this._live[0][0] < Date.now() - 26 * HR) this._live.shift();
  }
  async _fetch() {
    if (!this._hass || this._fetching || !this.isConnected || !this._hass.states[this._config.entity]) return;
    this._fetching = true;
    try {
      const now = Date.now(), t0 = now - 24 * HR, ids = [this._config.entity];
      if (this._config.heating_entity) ids.push(this._config.heating_entity);
      const r = await fetchRows(this._hass, ids, t0, now);
      this._rows = r;
      const seg = segments(this._dom, r[this._config.entity], t0, now, r[this._config.heating_entity]);
      this._live = [];
      seg.forEach((g) => { if (g.cur !== null) this._live.push([g.a, g.cur]); });
      this._fetchedAt = now;
      this._drawn = false;
      this._update();
      this._renderSpark(true);
    } catch (e) { console.warn("climate-wow-card: history not available", e); this._fetchedAt = Date.now(); }
    this._fetching = false;
  }
  _renderSpark(anim) {
    if (!this._rows || !this._el) return;
    const now = Date.now(), t0 = now - 24 * HR, id = this._config.entity;
    const rows = this._rows[id] || [];
    const S = this.state();
    if (S.missing) return;
    const seg = segments(this._dom, rows, t0, now, this._rows[this._config.heating_entity]);
    // live span from the last row until now
    const svg = this._el.spark, W = svg.clientWidth || svg.getBoundingClientRect().width, H = svg.clientHeight || svg.getBoundingClientRect().height;
    this._sparkAt = now;
    let acts = actIntervals(seg);
    if (this._dom === "water_heater" && !this._config.heating_entity) acts = inferWaterActs(seg, t0, now);
    this._el.strip.innerHTML = acts.map((x) => `<i style="left:${(((x.a - t0) / (now - t0)) * 100).toFixed(2)}%;width:${Math.max(0.6, ((x.b - x.a) / (now - t0)) * 100).toFixed(2)}%;background:rgb(${RGB[x.kind]});box-shadow:0 0 6px rgba(${RGB[x.kind]},.9)"></i>`).join("");
    if (W < 20 || H < 10) return;
    const n = clamp(Math.round(W / 5), 24, 96), bs = binsOf(seg, t0, now, n), tb = binsOf(seg, t0, now, n, "tgt");
    const vals = [...bs.map((b) => b.v), ...tb.map((b) => b.v)].filter((v) => v !== null);
    if (vals.length < 2) { svg.innerHTML = ""; return; }
    let lo = Math.min(...vals), hi = Math.max(...vals);
    if (hi - lo < 1.5) { const m = (hi + lo) / 2; lo = m - 0.75; hi = m + 0.75; }
    const top = 6, X = (i) => (i / (n - 1)) * W, Y = (v) => top + (1 - (v - lo) / (hi - lo)) * (H - top - 6);
    const pts = bs.map((b, i) => [X(i), b.v === null ? null : Y(b.v)]), gid = `c${this._uid}`;
    let s = `<defs><linearGradient id="${gid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" style="stop-color:rgba(var(--rgb),.4)"/><stop offset="1" style="stop-color:rgba(var(--rgb),0)"/></linearGradient></defs>`;
    const tp = tb.map((b, i) => [X(i), b.v === null ? null : Y(b.v)]);
    runs(tp).forEach((r) => { if (r.length > 1) s += `<path class="stg" d="M${r.map((p) => `${f1(p[0])} ${f1(p[1])}`).join(" L")}"/>`; });
    runs(pts).forEach((r) => {
      if (r.length < 2) return;
      const d = monoPath(r);
      s += `<path class="sa" d="${d} L${f1(r[r.length - 1][0])} ${H} L${f1(r[0][0])} ${H}Z" fill="url(#${gid})"/><path class="sl" d="${d}" pathLength="1"/>`;
    });
    svg.setAttribute("viewBox", `0 0 ${f1(W)} ${f1(H)}`);
    svg.innerHTML = s;
    if ((anim || !this._drawn) && this._config.animations !== false) { this._drawn = true; svg.classList.remove("draw"); void svg.getBoundingClientRect(); svg.classList.add("draw"); }
  }

  _onTap() {
    const ta = this._config.tap_action;
    if (ta === "none") return;
    if (ta === "more-info" || !this._hass?.states[this._config.entity]) {
      this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: this._config.entity } }));
      return;
    }
    if (this._dlg) return;
    const d = document.createElement("climate-wow-dialog");
    this._dlg = d;
    d.addEventListener("cwc-closed", () => { this._dlg = null; this._pause(); });
    document.body.appendChild(d);
    this._pause();
    d.open(this, this._card.getBoundingClientRect());
  }
}

/* =====================================================================
 * Fullscreen dialog
 * ===================================================================== */
/* Labels: rg_<key> in the table (the hour ranges read the same in every language); long names r_<key>_long. */
const RANGES = {
  "6h": { ms: 6 * HR, n: 72, bar: 30 * MIN },
  "24h": { ms: 24 * HR, n: 144, bar: HR },
  "3d": { ms: 3 * DAY, n: 144, bar: 3 * HR },
  "7d": { ms: 7 * DAY, n: 168, bar: "day" },
};
const rgLabel = (lg, k) => (k.endsWith("h") ? k.replace("h", " h") : T(lg, `rg_${k}`));

const DLG_CSS = `
:host{position:fixed;inset:0;z-index:10000;display:block}
.ov{position:absolute;inset:0;background:#0a0c11;color:#fff;font-family:var(--ha-font-family-body,var(--primary-font-family,Roboto,-apple-system,"Segoe UI",sans-serif));-webkit-font-smoothing:antialiased;overflow:hidden;--k:.6}
.ov.closing{pointer-events:none}
.aur{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.aur i{position:absolute;border-radius:50%;filter:blur(80px);opacity:.32;animation:float 18s ease-in-out infinite alternate;transition:background 1.2s}
.aur i:nth-child(1){width:70vmax;height:70vmax;left:-25vmax;top:-35vmax;background:rgb(var(--rgb))}
.aur i:nth-child(2){width:55vmax;height:55vmax;right:-28vmax;top:15vh;background:var(--c2);animation-duration:23s;opacity:.22}
.aur i:nth-child(3){width:45vmax;height:45vmax;left:15vw;bottom:-32vmax;background:rgb(var(--rgb));opacity:.14;animation-duration:27s}
.ov.isoff .aur i{opacity:.1}
.grid{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.025) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.025) 1px,transparent 1px);background-size:32px 32px;mask-image:linear-gradient(180deg,#000,transparent 70%);-webkit-mask-image:linear-gradient(180deg,#000,transparent 70%)}
.scroll{position:absolute;inset:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.in{max-width:820px;margin:0 auto;padding:calc(env(safe-area-inset-top,0px) + 14px) 16px calc(env(safe-area-inset-bottom,0px) + 30px);box-sizing:border-box;animation:fadein .5s .12s both}
.top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.nm{font-size:20px;font-weight:500}
.dt{font-size:13px;opacity:.65;margin-top:2px}
.x{all:unset;cursor:pointer;width:38px;height:38px;border-radius:50%;background:rgba(255,255,255,.1);display:grid;place-items:center;flex:none;transition:transform .2s,background .2s}
.x:hover{background:rgba(255,255,255,.18)}.x:active{transform:scale(.9)}
.x svg{width:20px;height:20px}
.hero{display:flex;flex-direction:column;align-items:center;margin:4px 0 6px}
.hdial{position:relative;width:min(330px,82vw);aspect-ratio:1}
.hdial .dlb{font-size:12px}
.hdial .dsb{font-size:10.5px}
.hbts{display:flex;align-items:center;justify-content:center;gap:18px;margin-top:-34px;position:relative}
.hbts .bt{width:52px;height:52px;background:rgba(255,255,255,.09);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
.hbts .bt .ico{width:22px;height:22px}
.hbts .pw{width:52px;height:52px}
.hbts .pw .ico{width:21px;height:21px}
.chipsx{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:14px}
.pill{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:999px;background:rgba(255,255,255,.08);font-size:13px;font-weight:500}
.pill.c{background:rgba(var(--rgb),.16);color:rgb(var(--rgb));font-weight:600}
.pill .d{width:7px;height:7px;border-radius:50%;background:currentColor}
.ov.isact .pill.c .d{animation:dotp 1.8s ease-out infinite}.ov.isact .pill.c .d{position:relative}.ov.isact .pill.c .d::after{content:"";position:absolute;inset:0;border-radius:50%;background:currentColor;pointer-events:none;animation:dotr 1.8s ease-out infinite}
.pill .ico{width:14px;height:14px}.pill.warn{background:rgba(245,158,11,.18);color:#fbbf24}.lt .pill.warn{background:rgba(245,158,11,.2);color:#78350f}
.ctl.warn{display:flex;gap:12px;align-items:flex-start;color:#fde68a;background:rgba(245,158,11,.14)}.ctl.warn .ico{flex:none;width:20px;height:20px;margin-top:1px}.ctl.warn b{display:block;font-size:14.5px}.ctl.warn span{display:block;font-size:13.5px;line-height:1.45;margin-top:2px}.lt .ctl.warn{color:#78350f;background:rgba(245,158,11,.16)}
.ctl{margin-top:8px}
.ctl h3,.card h3{margin:0 0 10px;font-size:11.5px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;opacity:.6;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.seg{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:2px 1px 4px;margin:0 -2px}
.seg::-webkit-scrollbar{display:none}
.seg{mask-image:linear-gradient(90deg,#000 88%,transparent);-webkit-mask-image:linear-gradient(90deg,#000 88%,transparent);padding-right:24px}
.sg{all:unset;cursor:pointer;flex:none;display:flex;align-items:center;gap:7px;padding:9px 14px;border-radius:14px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08);font-size:13.5px;font-weight:500;transition:background .35s,color .35s,border-color .35s,transform .2s,box-shadow .35s;-webkit-tap-highlight-color:transparent;white-space:nowrap}
.sg .ico{width:17px;height:17px}
.sg:active{transform:scale(.94)}
.sg.on{background:rgba(var(--c),.2);border-color:rgba(var(--c),.55);color:rgb(var(--c));box-shadow:0 0 18px rgba(var(--c),.25)}
.sg.wait{animation:pend .9s ease-in-out infinite}
.rgs{position:sticky;top:0;z-index:3;display:flex;gap:6px;padding:10px 16px;margin:14px -16px 0;-webkit-backdrop-filter:blur(18px) saturate(1.3);backdrop-filter:blur(18px) saturate(1.3);background:rgba(10,12,17,.82)}
.rg{all:unset;cursor:pointer;flex:1;text-align:center;padding:8px 0;border-radius:999px;background:rgba(255,255,255,.07);font-size:13.5px;font-weight:500;transition:background .3s,color .3s,transform .2s;-webkit-tap-highlight-color:transparent}
.rg:active{transform:scale(.95)}
.rg.on{background:rgb(var(--rgb));color:#0b0d12;box-shadow:0 0 20px rgba(var(--rgb),.45)}
.panel{margin-top:14px;min-height:60vh}
.card{background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.085);border-radius:20px;padding:14px 16px;margin-bottom:12px;-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px)}
.leg{margin-left:auto;display:flex;gap:10px;text-transform:none;letter-spacing:0;font-weight:500;opacity:1;font-size:11.5px;flex-wrap:wrap}
.leg span{display:flex;align-items:center;gap:4px;opacity:.85}
.leg b{display:inline-block;width:12px;height:3px;border-radius:2px}
.leg b.dash{background:repeating-linear-gradient(90deg,#fff 0 3px,transparent 3px 5px) !important;opacity:.7}
.leg b.blk{height:9px;width:9px;border-radius:3px;opacity:.6}
.enter .card{animation:upin .6s cubic-bezier(.2,.8,.2,1) both}
.enter .card:nth-child(2){animation-delay:.07s}.enter .card:nth-child(3){animation-delay:.14s}.enter .card:nth-child(4){animation-delay:.21s}
.ins{font-size:15.5px;line-height:1.55;opacity:.95}
.ins b{font-weight:600;color:rgb(var(--rgb))}
.ins .h{color:rgb(${RGB.heat})}.ins .c{color:rgb(${RGB.cool})}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}
.st{background:rgba(255,255,255,.06);border-radius:14px;padding:10px 12px;min-width:0;position:relative;overflow:hidden}
.st::after{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:rgb(var(--rgb));opacity:.7}
.st .l{font-size:12px;opacity:.65}
.st .v{font-size:20px;font-weight:500;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.st .s{font-size:12px;opacity:.65;margin-top:1px}
.chart{position:relative;touch-action:pan-y;user-select:none;-webkit-user-select:none;cursor:crosshair}
.chart svg{display:block;width:100%;overflow:visible}
.chart text{fill:#fff;font-family:inherit}
.ax{font-size:10.5px;opacity:.5}
.xl{font-size:11px;opacity:.65}
.cur{stroke:rgba(255,255,255,.55);stroke-width:1;stroke-dasharray:3 3}
.cd{stroke:#0a0c11;stroke-width:2}
.crv{stroke-dasharray:1;stroke-dashoffset:0}
.enter .crv{animation:drawc 1.5s cubic-bezier(.4,0,.2,1) both}
.enter .area,.enter .band{animation:fadein 1.2s .35s both}
.enter .bar{animation:growb .8s cubic-bezier(.2,.8,.2,1) both;transform-box:fill-box;transform-origin:bottom}
.bar{transition:opacity .2s}
.chart.hov .bar{opacity:.45}.chart.hov .bar.hl{opacity:1}
.tip{position:absolute;top:0;left:0;transform:translateX(-50%);background:rgba(16,19,27,.9);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);border-radius:10px;padding:5px 10px;font-size:12.5px;white-space:nowrap;pointer-events:none;border:1px solid rgba(255,255,255,.14);line-height:1.35}
.tip b{font-weight:600}
.tip i{display:inline-block;width:8px;height:8px;border-radius:50%;margin:0 4px 0 9px;vertical-align:0}
.skel{height:200px;border-radius:14px;background:linear-gradient(90deg,rgba(255,255,255,.04),rgba(255,255,255,.1),rgba(255,255,255,.04));background-size:200% 100%;animation:sk 1.2s linear infinite}
.skel.s{height:60px}
.empty{font-size:13.5px;opacity:.75;padding:6px 0;line-height:1.5}
.foot{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:6px;font-size:12px;opacity:.75;flex-wrap:wrap}
.btn{all:unset;cursor:pointer;padding:8px 14px;border-radius:999px;background:rgba(255,255,255,.1);font-size:13px;font-weight:500}
.btn:hover{background:rgba(255,255,255,.16)}
/* ---------- light theme ---------- */
.ov.lt{background:#f3f5f9;color:#1b1f2a}
.ov.lt .aur i{opacity:.2}
.ov.lt .aur i:nth-child(2){opacity:.14}
.ov.lt.isoff .aur i{opacity:.06}
.ov.lt .grid{background-image:linear-gradient(rgba(15,23,42,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(15,23,42,.035) 1px,transparent 1px)}
.lt .x{background:rgba(15,23,42,.06)}
.lt .x:hover{background:rgba(15,23,42,.1)}
.lt .hbts .bt{background:rgba(255,255,255,.8)}
.lt .pill{background:rgba(255,255,255,.75);box-shadow:0 1px 2px rgba(15,23,42,.06)}
.lt .pill.c{background:rgba(var(--rgb),.16);color:var(--acc);box-shadow:none}
.lt .sg{background:rgba(255,255,255,.75);border-color:rgba(15,23,42,.08)}
.lt .sg.on{background:rgba(var(--c),.16);border-color:rgba(var(--c),.55);color:color-mix(in srgb,rgb(var(--c)) 75%,#000);box-shadow:0 0 14px rgba(var(--c),.2)}
.lt .rgs{background:rgba(243,245,249,.85)}
.lt .rg{background:rgba(15,23,42,.06)}
.lt .rg.on{background:rgb(var(--rgb));color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.25);box-shadow:0 4px 16px rgba(var(--rgb),.35)}
.lt .card{background:rgba(255,255,255,.72);border-color:rgba(15,23,42,.07);box-shadow:0 1px 3px rgba(15,23,42,.05)}
.lt .ins b{color:var(--acc)}
.lt .ins .h{color:color-mix(in srgb,rgb(${RGB.heat}) 80%,#000)}
.lt .ins .c{color:color-mix(in srgb,rgb(${RGB.cool}) 70%,#000)}
.lt .st{background:rgba(15,23,42,.04)}
.lt .chart text{fill:#1b1f2a}
.lt .cur{stroke:rgba(15,23,42,.45)}
.lt .cd{stroke:#f3f5f9}
.lt .leg b.dash{background:repeating-linear-gradient(90deg,#1b1f2a 0 3px,transparent 3px 5px) !important;opacity:.55}
.lt .tip{background:rgba(255,255,255,.95);border-color:rgba(15,23,42,.1);color:#1b1f2a;box-shadow:0 4px 14px rgba(15,23,42,.12)}
.lt .skel{background:linear-gradient(90deg,rgba(15,23,42,.04),rgba(15,23,42,.09),rgba(15,23,42,.04));background-size:200% 100%}
.lt .btn{background:rgba(15,23,42,.07)}
.lt .btn:hover{background:rgba(15,23,42,.11)}
@keyframes float{to{transform:translate(8vmax,6vmax) scale(1.12)}}
@keyframes upin{from{opacity:0;transform:translateY(18px)}}
@keyframes drawc{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes growb{from{transform:scaleY(0)}}
@keyframes sk{from{background-position:200% 0}to{background-position:-200% 0}}
`;
let CWC_GID = 0;

class ClimateWowDialog extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: "open" }); this._tok = 0; }
  get lang() { return this.S.lang; }
  _t(k, v) { return this._card._t(k, v); }
  get ink() { return this._card?._dark === false ? "15,23,42" : "255,255,255"; }
  theme() {
    if (!this._el) return;
    const lt = this._card?._dark === false;
    if (lt === this._lt) return;
    this._lt = lt;
    this._el.ov.classList.toggle("lt", lt);
    this._mount();
  }

  open(card, rect) {
    this._card = card;
    this.S = card.state();
    const r = this.shadowRoot, c = card._config;
    this._r = RANGES[c.default_range] ? c.default_range : "24h";
    r.innerHTML = `<style>${CSS}${DLG_CSS}</style>
<div class="ov" role="dialog" aria-modal="true" aria-labelledby="dlg-name">
  <div class="aur"><i></i><i></i><i></i></div><div class="grid"></div>
  <div class="scroll"><div class="in">
    <div class="top"><div><div class="nm" id="dlg-name"></div><div class="dt"></div></div>
      <button class="x" aria-label="${this._t("close")}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="hero"><div class="hdial"></div>
      <div class="hbts"><button class="bt dn" aria-label="${this._t("a_down")}">${ico("minus")}</button><button class="pw" aria-label="${this._t("a_power")}">${ico("off")}</button><button class="bt up" aria-label="${this._t("a_up")}">${ico("plus")}</button></div>
      <div class="chipsx"></div></div>
    <div class="ctls"></div>
    <nav class="rgs">${Object.keys(RANGES).map((k) => `<button class="rg" data-r="${k}">${rgLabel(card._tl, k)}</button>`).join("")}</nav>
    <div class="panel"></div>
    <div class="foot"><span class="upd"></span><button class="btn mi">${this._t("more_info")}</button></div>
  </div></div>
</div>`;
    const $ = (s) => r.querySelector(s);
    this._el = { ov: $(".ov"), scroll: $(".scroll"), panel: $(".panel"), nm: $(".nm"), dt: $(".dt"), chips: $(".chipsx"), ctls: $(".ctls"), pw: $(".hbts .pw"), rgs: [...r.querySelectorAll(".rg")], nav: $(".rgs"), upd: $(".upd") };
    this._dial = new CwcDial($(".hdial"), { big: true, draggable: true, animations: c.animations,
      onInput: (v) => card._setPend(v, false), onCommit: (v) => card._setPend(v, true) });
    $(".x").addEventListener("click", () => this.close());
    globalThis.__wowSwipe?.($(".ov"), $(".scroll"), () => this.close());
    $(".mi").addEventListener("click", () => { card.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: c.entity } })); this.close(); });
    $(".hbts .up").addEventListener("click", () => card.nudge(1));
    $(".hbts .dn").addEventListener("click", () => card.nudge(-1));
    this._el.pw.addEventListener("click", () => card.togglePower());
    this._el.ctls.addEventListener("click", (e) => {
      const b = e.target.closest(".sg");
      if (!b || b.classList.contains("on")) return;
      const k = b.dataset.k, v = b.dataset.v;
      b.classList.add("wait");
      const C = (svc, data) => card._call(card._dom, svc, data);
      if (k === "mode") card.setMode(v);
      else if (k === "fan") C("set_fan_mode", { fan_mode: v });
      else if (k === "swing") C("set_swing_mode", { swing_mode: v });
      else if (k === "preset") C("set_preset_mode", { preset_mode: v });
      else if (k === "away") C("set_away_mode", { away_mode: v === "on" });
      setTimeout(() => b.classList.remove("wait"), 6000);
    });
    this._el.rgs.forEach((b) => b.addEventListener("click", () => this.setRange(b.dataset.r)));
    let sx = null, sy = 0;
    this._el.panel.addEventListener("pointerdown", (e) => { if (e.target.closest(".chart")) { sx = null; return; } sx = e.clientX; sy = e.clientY; });
    this._el.panel.addEventListener("pointerup", (e) => {
      if (sx === null) return;
      const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
      if (Math.abs(dx) > 70 && Math.abs(dy) < 45) { const keys = Object.keys(RANGES), i = keys.indexOf(this._r), j = clamp(i + (dx < 0 ? 1 : -1), 0, keys.length - 1); if (j !== i) this.setRange(keys[j]); }
    });
    this._onKey = (e) => { if (e.key === "Escape") this.close(); };
    document.addEventListener("keydown", this._onKey);
    this._ro = new ResizeObserver(() => { const w = this._el.panel.clientWidth; if (w && w !== this._lw) { this._lw = w; this._mount(); } });
    this._ro.observe(this._el.panel);
    this._prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    this._lt = undefined;
    this.theme();
    this._head(true);
    this.setRange(this._r, true);
    if (rect && c.animations !== false && this._el.ov.animate) {
      const W = window.innerWidth, H = window.innerHeight;
      this._from = `inset(${Math.max(0, rect.top)}px ${Math.max(0, W - rect.right)}px ${Math.max(0, H - rect.bottom)}px ${Math.max(0, rect.left)}px round 14px)`;
      this._el.ov.animate([{ clipPath: this._from }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }], { duration: 540, easing: "cubic-bezier(.2,.85,.25,1)" });
    }
  }

  close(instant) {
    if (this._closing) return;
    this._closing = true;
    const done = () => {
      this._ro?.disconnect();
      document.removeEventListener("keydown", this._onKey);
      document.documentElement.style.overflow = this._prevOverflow || "";
      this.remove();
      this.dispatchEvent(new CustomEvent("cwc-closed"));
    };
    if (instant || !this._from || !this._el.ov.animate) return done();
    this._el.ov.classList.add("closing");
    const rect = this._card?._card?.getBoundingClientRect();
    let to = this._from;
    if (rect && rect.width) { const W = window.innerWidth, H = window.innerHeight; to = `inset(${Math.max(0, rect.top)}px ${Math.max(0, W - rect.right)}px ${Math.max(0, H - rect.bottom)}px ${Math.max(0, rect.left)}px round 14px)`; }
    const a = this._el.ov.animate([{ clipPath: "inset(0px 0px 0px 0px round 0px)", opacity: 1 }, { clipPath: to, opacity: 0.4 }], { duration: 380, easing: "cubic-bezier(.4,0,.6,1)", fill: "forwards" });
    a.onfinish = done;
  }

  refresh() {
    if (!this._card || this._closing) return;
    this.S = this._card.state();
    this._head(false);
  }

  _head(first) {
    const S = this.S, c = this._card._config, lang = this.lang, e = this._el;
    if (S.missing) return;
    const ov = e.ov;
    ov.style.setProperty("--rgb", S.rgb);
    ov.style.setProperty("--c2", S.active ? C2[S.rk] : `rgba(${S.rgb},.6)`);
    ov.style.setProperty("--k", S.off ? "0.15" : S.active ? "0.9" : "0.45");
    ov.classList.toggle("isoff", S.off || S.unavail);
    ov.classList.toggle("isact", S.active);
    e.nm.textContent = S.name;
    e.dt.textContent = new Date().toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" });
    e.upd.textContent = this._t("updated", { t: fTime(S.st.last_updated || Date.now(), lang) });
    this._dial.set(this._card._dialData(S), !first);
    const canPw = c.show_power !== false && !S.unavail && (!S.isW || S.modes.includes("off"));
    e.pw.style.display = canPw ? "" : "none";
    e.pw.classList.toggle("on", !S.off);
    // state pills
    const chips = [`<span class="pill c"><span class="d"></span>${S.label}</span>`];
    if (S.cur !== null) chips.push(`<span class="pill">${ico("thermo")}${fnum(S.cur, 1, lang)} °C</span>`);
    if (S.hum !== null && S.hum !== undefined) chips.push(`<span class="pill">${ico("hum")}${fnum(S.hum, 0, lang)} %</span>`);
    if (S.isW && S.tgt !== null && S.cur !== null && !S.off) { const d = S.tgt - S.cur; chips.push(`<span class="pill">${d > 0.5 ? this._t("to_go", { d: fnum(d, 0, lang) }) : this._t("water_ready")}</span>`); }
    const low = this._card._filterLow();
    if (low !== null) chips.push(`<span class="pill warn">${ico("filter")}${this._t("filter", { p: low })}</span>`);
    const ch = chips.join("");
    if (ch !== this._chH) { this._chH = ch; e.chips.innerHTML = ch; }
    // controls
    const segs = low === null ? [] : [`<div class="card ctl warn" role="status">${ico("filter")}<div><b>${this._t("filter_t")}</b><span>${this._t("filter_s", { p: low })}</span></div></div>`];
    const segOf = (title, k, list, curV, lab, icf, colf) => {
      if (!list || list.length < 2) return;
      segs.push(`<div class="card ctl"><h3>${title}</h3><div class="seg">${list.map((v) => `<button class="sg${v === curV ? " on" : ""}" data-k="${k}" data-v="${v}" style="--c:${colf ? colf(v) : S.rgb}">${icf ? ico(icf(v)) : ""}${lab(v)}</button>`).join("")}</div></div>`);
    };
    if (S.isW) {
      segOf(this._t("c_mode"), "mode", S.modes, S.mode, (v) => S.fmtState(v), WH_IC, (v) => (v === "off" ? RGB.off : RGB.water));
      if (S.away !== undefined && S.away !== null) segOf(this._t("c_away"), "away", ["off", "on"], S.away === "on" || S.away === true ? "on" : "off", (v) => this._t(v === "on" ? "c_away_on" : "c_away_off"), (v) => (v === "on" ? "away" : "off"));
    } else {
      segOf(this._t("c_mode"), "mode", S.modes, S.mode, (v) => S.fmtState(v), (v) => HVAC_IC[v] || "thermo", (v) => RGB[MODE_KIND[v] || "auto"]);
      segOf(this._t("c_fan"), "fan", S.fans, S.fan, (v) => S.fmtAttr("fan_mode", v, "fan"), () => "fan");
      segOf(this._t("c_swing"), "swing", S.swings, S.swing, (v) => S.fmtAttr("swing_mode", v, "sw"), () => "swing");
      segOf(this._t("c_preset"), "preset", S.presets, S.preset, (v) => S.fmtAttr("preset_mode", v, "pr"), PRESET_IC);
    }
    const sh = segs.join("");
    if (sh !== this._ctH) { this._ctH = sh; e.ctls.innerHTML = sh; }
  }

  setRange(k, first) {
    if (!RANGES[k]) k = "24h";
    this._r = k;
    this._el.rgs.forEach((b) => b.classList.toggle("on", b.dataset.r === k));
    if (!first) { const t = this._el.nav.offsetTop; if (this._el.scroll.scrollTop > t) this._el.scroll.scrollTo({ top: t, behavior: "smooth" }); }
    this._load();
  }

  async _load() {
    const tok = ++this._tok, rg = RANGES[this._r], card = this._card, p = this._el.panel, id = card._config.entity, hid = card._config.heating_entity;
    p.classList.remove("enter");
    p.innerHTML = `<div class="card"><div class="skel s"></div></div><div class="card"><div class="skel"></div></div><div class="card"><div class="skel"></div></div>`; globalThis.__wowView.show(p, card._tl);
    let out;
    try {
      const now = Date.now(), t0 = now - rg.ms;
      const r = await fetchRows(card._hass, [id, hid].filter(Boolean), t0, now);
      if (tok !== this._tok || this._closing) return;
      const C = await this._spent(t0, now).catch((e) => { console.warn("climate-wow-card: no energy", e); return null; });
      if (tok !== this._tok || this._closing) return;
      out = this._build(r[id], hid ? r[hid] : null, t0, now, rg);
      if (C) out.html += C;
    } catch (e) { console.error("climate-wow-card", e); out = { html: `<div class="card"><div class="empty">${this._t("err_hist")}</div></div>`, charts: [] }; }
    if (tok !== this._tok || this._closing) return;
    p.innerHTML = out.html;
    this._charts = out.charts;
    if (card._config.animations !== false) { void p.offsetWidth; p.classList.add("enter"); }
    this._lw = p.clientWidth;
    this._mount();
  }
  _mount() { (this._charts || []).forEach((c) => { const h = this._el.panel.querySelector(c.sel); if (h) (c.bars ? this._bchart : this._tchart).call(this, h, c.spec); }); }

  _box(title, body, extra = "") { return `<div class="card">${title ? `<h3>${title}${extra}</h3>` : ""}${body}</div>`; }
  _stats(items) { return `<div class="stats">${items.filter(Boolean).map((s) => `<div class="st"${s.c ? ` style="--rgb:${s.c}"` : ""}><div class="l">${s.l}</div><div class="v">${s.v}</div>${s.s ? `<div class="s">${s.s}</div>` : ""}</div>`).join("")}</div>`; }
  _leg(items) { return `<span class="leg">${items.map(([c, t, cls]) => `<span><b class="${cls || ""}" style="background:${c}"></b>${t}</span>`).join("")}</span>`; }
  _tipT(t) { const lang = this.lang; return RANGES[this._r].ms <= DAY ? fTime(t, lang) : `${fWd(t, lang)} ${fDay(t, lang)} ${fTime(t, lang)}`; }

  /* What it used and cost, by tariff period: from the entities chosen or, without them, the device's own. */
  async _spent(t0, t1) {
    const card = this._card, h = card._hass, c = card._config, dev = h.entities?.[c.entity]?.device_id;
    const own = (cls) => (dev ? Object.keys(h.entities).find((x) => h.entities[x].device_id === dev && x.startsWith("sensor.") && h.states[x]?.attributes?.device_class === cls && !h.entities[x].hidden) : null);
    const picked = c.energy_entity || c.power_entity, energy = picked ? c.energy_entity : own("energy"), power = picked ? c.power_entity : own("power");
    const all = await WC.hours(h, energy, power, 2 * t0 - t1, t1), hrs = all.filter((x) => x.t >= t0), old = all.filter((x) => x.t < t0);
    if (!hrs.length) return "";
    const F = WC.fmt(h, c, card._tl), R = WC.sum(hrs, await WC.price(h, c, t0, t1)), rows = F.rows(R);
    return this._box(F.t("energy"), this._stats(F.stats(R, { days: hrs.length / 24, prev: old.length >= hrs.length * 0.95 ? (old.reduce((x, y) => x + y.e, 0) * hrs.length) / old.length : null })))
      + (rows.length ? this._box(F.t("when"), this._stats(rows)) : R.cost === null ? this._box("", `<div class="empty">${F.t("no_price")}</div>`) : "");
  }

  _build(rows, hrows, t0, t1, rg) {
    const S = this.S, lang = this.lang, card = this._card, isW = S.isW, t = (k, v) => this._t(k, v), rl = t(`r_${this._r}_long`);
    rows = rows || [];
    if (!rows.length) return { html: this._box("", `<div class="empty">${t("no_hist", { r: rl })}</div>`), charts: [] };
    const seg = segments(card._dom, rows, t0, t1, hrows);
    let acts = actIntervals(seg);
    const est = isW && !hrows;
    if (est) acts = inferWaterActs(seg, t0, t1);
    const bs = binsOf(seg, t0, t1, rg.n), tb = binsOf(seg, t0, t1, rg.n, "tgt");
    // stats
    let sum = 0, dur = 0, lo = null, hi = null, dev = 0, devD = 0;
    seg.forEach((g) => {
      if (g.cur === null) return;
      const d = g.b - g.a; sum += g.cur * d; dur += d;
      if (!lo || g.cur < lo.v) lo = { v: g.cur, t: g.a };
      if (!hi || g.cur > hi.v) hi = { v: g.cur, t: g.a };
      if (g.tgt !== null && g.act !== "off" && g.s !== "off") { dev += Math.abs(g.cur - g.tgt) * d; devD += d; }
    });
    const avg = dur ? sum / dur : null, mad = devD ? dev / devD : null;
    const tot = { heat: 0, cool: 0, dry: 0, fan: 0 };
    acts.forEach((x) => { tot[x.kind] += x.b - x.a; });
    const starts = { heat: acts.filter((x) => x.kind === "heat").length, cool: acts.filter((x) => x.kind === "cool").length };
    const span = t1 - Math.max(t0, rows[0].t);
    const offMs = seg.filter((g) => g.act === "off" || g.s === "off").reduce((s, g) => s + g.b - g.a, 0);
    // summary sentence
    const pct = (ms) => `${Math.round((ms / Math.max(span, 1)) * 100)} %`;
    let ins = t("ins_in", { r: rl });
    const parts = [];
    if (tot.heat > MIN) parts.push(t(isW ? "p_heat_w" : "p_heat", { d: fDur(tot.heat), p: pct(tot.heat), n: starts.heat > 1 ? t("p_starts", { n: starts.heat }) : "", e: est ? t("p_est") : "" }));
    if (tot.cool > MIN) parts.push(t(parts.length ? "p_cool" : "p_cool_only", { d: fDur(tot.cool), p: pct(tot.cool) }));
    if (!parts.length) parts.push(t(offMs > span * 0.9 ? "p_off" : isW ? "p_noheat" : "p_none"));
    ins += parts.join(t("and")) + ".";
    if (lo && hi) ins += t("ins_temp", { lo: fnum(lo.v, 1, lang), hi: fnum(hi.v, 1, lang), avg: avg !== null ? t("ins_avg", { a: fnum(avg, 1, lang) }) : "" });
    if (mad !== null && !isW && devD > span * 0.3) ins += t("ins_dev", { d: fnum(mad, 1, lang) });
    // temperature chart
    const stops = isW ? WATER_STOPS : ROOM_STOPS;
    const charts = [{ sel: ".c1", spec: { t0, t1, h: 250, bins: bs, tgt: tb, acts, stops, est } }];
    // activity bars
    let buckets = [];
    if (rg.bar === "day") {
      const first = startOfDay(t1) - 6 * DAY;
      for (let i = 0; i < 7; i++) { const a = new Date(first); a.setDate(a.getDate() + i); const b = new Date(a); b.setDate(b.getDate() + 1); buckets.push({ a: a.getTime(), b: b.getTime() }); }
    } else {
      const a0 = Math.ceil(t0 / rg.bar) * rg.bar;
      for (let a = a0; a < t1; a += rg.bar) buckets.push({ a, b: a + rg.bar });
    }
    buckets.forEach((k) => {
      k.heat = 0; k.cool = 0; k.oth = 0;
      acts.forEach((x) => { const o = Math.max(0, Math.min(k.b, x.b) - Math.max(k.a, x.a)); if (x.kind === "heat") k.heat += o; else if (x.kind === "cool") k.cool += o; else k.oth += o; });
      const L = Math.min(k.b, t1) - Math.max(k.a, t0);
      k.L = Math.max(L, 1);
    });
    const hasBars = acts.length > 0;
    if (hasBars) charts.push({ sel: ".c2", bars: true, spec: { h: 170, cats: buckets, rg } });
    const kinds = [];
    if (tot.heat) kinds.push([`rgba(${RGB.heat},.8)`, t(isW ? "k_heating" : "k_heat"), "blk"]);
    if (tot.cool) kinds.push([`rgba(${RGB.cool},.8)`, t("k_cool"), "blk"]);
    if (tot.dry + tot.fan) kinds.push([`rgba(${RGB.dry},.8)`, t("k_dry"), "blk"]);
    const stats = this._stats([
      { l: t("s_avg"), v: avg !== null ? `${fnum(avg, 1, lang)} °C` : "–", c: stopRgb(stops, avg) },
      { l: t("s_min"), v: lo ? `${fnum(lo.v, 1, lang)} °C` : "–", s: lo ? this._tipT(lo.t) : "", c: stopRgb(stops, lo?.v) },
      { l: t("s_max"), v: hi ? `${fnum(hi.v, 1, lang)} °C` : "–", s: hi ? this._tipT(hi.t) : "", c: stopRgb(stops, hi?.v) },
      tot.heat ? { l: t(isW ? "s_heating" : "s_heating_c"), v: fDur(tot.heat), s: `${pct(tot.heat)}${starts.heat ? ` · ${t("s_starts", { n: starts.heat })}` : ""}${est ? ` · ${t("s_est")}` : ""}`, c: RGB.heat } : null,
      tot.cool ? { l: t("s_cooling"), v: fDur(tot.cool), s: `${pct(tot.cool)} · ${t("s_starts", { n: starts.cool })}`, c: RGB.cool } : null,
      mad !== null && !isW && devD > span * 0.3 ? { l: t("s_acc"), v: `±${fnum(mad, 1, lang)}°`, s: t("s_acc_s"), c: RGB.auto } : null,
      offMs > MIN ? { l: t("s_off"), v: fDur(offMs), s: pct(offMs), c: RGB.off } : null,
    ]);
    const html = this._box("", `<div class="ins">${ins}</div>`)
      + this._box(t("temperature"), `<div class="chart c1"></div>`, this._leg([["linear-gradient(90deg,rgb(56,189,248),rgb(250,204,21),rgb(239,68,68))", t("real")], [`rgb(${this.ink})`, t("target"), "dash"], ...kinds]))
      + (hasBars ? this._box(rg.bar === "day" ? t("run_day") : t("run_every", { p: rg.bar >= HR ? `${rg.bar / HR} h` : `${rg.bar / MIN} min` }), `<div class="chart c2"></div>`, this._leg(kinds)) : "")
      + this._box(t("summary"), stats);
    return { html, charts };
  }

  /* ===== temperature chart ===== */
  _tchart(host, spec) {
    const W = host.clientWidth;
    if (W < 80) return;
    const INK = this.ink;
    const gid = `w${++CWC_GID}`, H = spec.h, padL = 38, padR = 10, top = 34, bottom = 22, plotH = H - top - bottom, plotW = W - padL - padR, lang = this.lang;
    const { t0, t1 } = spec, X = (t) => padL + ((t - t0) / (t1 - t0)) * plotW;
    const vals = [...spec.bins.map((b) => b.v), ...spec.tgt.map((b) => b.v)].filter((v) => v !== null);
    if (!vals.length) { host.innerHTML = '<div class="empty"></div>'; host.firstChild.textContent = this._t("no_data"); return; }
    let mn = Math.min(...vals), mx = Math.max(...vals);
    if (mx - mn < 2) { const m = (mx + mn) / 2; mn = m - 1; mx = m + 1; }
    const tk = niceTicks(mn - (mx - mn) * 0.08, mx + (mx - mn) * 0.08, 4), lo = tk.lo, hi = tk.hi;
    const Y = (v) => top + (1 - (v - lo) / (hi - lo || 1)) * plotH;
    let defs = "", s = "";
    // activity bands
    spec.acts.forEach((x) => {
      const a = X(Math.max(x.a, t0)), b = X(Math.min(x.b, t1));
      if (b - a < 0.4) return;
      s += `<rect class="band" x="${f1(a)}" y="${top}" width="${f1(Math.max(1, b - a))}" height="${f1(plotH)}" fill="rgb(${RGB[x.kind]})" opacity=".1"/><rect class="band" x="${f1(a)}" y="${f1(top + plotH - 4)}" width="${f1(Math.max(1, b - a))}" height="4" rx="1" fill="rgb(${RGB[x.kind]})" opacity=".85"/>`;
    });
    tk.ticks.forEach((v) => {
      s += `<line x1="${padL}" x2="${W - padR}" y1="${f1(Y(v))}" y2="${f1(Y(v))}" stroke="rgba(${INK},.08)"/>`;
      s += `<text class="ax" x="${padL - 6}" y="${f1(Y(v) + 3.5)}" text-anchor="end">${fnum(v, tk.step % 1 ? 1 : 0, lang)}°</text>`;
    });
    const span = t1 - t0;
    if (span <= 26 * HR) {
      const step = span <= 7 * HR ? HR : 3 * HR, d0 = new Date(t0); d0.setMinutes(0, 0, 0);
      let t = d0.getTime() + HR;
      while (new Date(t).getHours() % (step / HR)) t += HR;
      for (; t < t1 - 15 * MIN; t += step) { const hh = new Date(t).getHours(); s += `<line x1="${f1(X(t))}" x2="${f1(X(t))}" y1="${top}" y2="${top + plotH}" stroke="rgba(${INK},${hh === 0 ? 0.18 : 0.05})"/><text class="xl" x="${f1(X(t))}" y="${H - 5}" text-anchor="middle">${hh === 0 ? fWd(t, lang) : WI.hour(t, lang)}</text>`; }
    } else {
      for (let t = startOfDay(t0) + DAY; t < t1; t += DAY) {
        s += `<line x1="${f1(X(t))}" x2="${f1(X(t))}" y1="${top}" y2="${top + plotH}" stroke="rgba(${INK},.08)"/>`;
        const tm = t + 12 * HR; if (tm < t1) s += `<text class="xl" x="${f1(X(tm))}" y="${H - 5}" text-anchor="middle">${fWd(t, lang)}</text>`;
      }
    }
    // stepped target line
    const tp = spec.tgt.map((b) => [X(b.t), b.v === null ? null : Y(Math.round(b.v * 10) / 10)]);
    runs(tp).forEach((r) => { if (r.length < 2) return; let d = `M${f1(r[0][0])} ${f1(r[0][1])}`; for (let i = 1; i < r.length; i++) d += ` H${f1(r[i][0])} V${f1(r[i][1])}`; s += `<path d="${d}" fill="none" stroke="rgba(${INK},.6)" stroke-width="1.5" stroke-dasharray="4 4"/>`; });
    // actual temperature, colored by value
    const dk = this._lt ? 0.8 : 1, st = spec.stops.map(([v, c]) => `<stop offset="${clamp((hi - v) / (hi - lo), 0, 1).toFixed(3)}" stop-color="rgb(${c.map((x) => Math.round(x * dk)).join(",")})"/>`).reverse().join("");
    defs += `<linearGradient id="${gid}v" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${f1(Y(hi))}" y2="${f1(Y(lo))}">${st}</linearGradient>`;
    defs += `<linearGradient id="${gid}q" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${top}" y2="${top + plotH}"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="${gid}m"><rect x="0" y="0" width="${f1(W)}" height="${H}" fill="url(#${gid}q)"/></mask>`;
    const P = spec.bins.map((b) => [X(b.t), b.v === null ? null : Y(b.v)]);
    runs(P).forEach((r) => {
      if (r.length < 2) return;
      const d = monoPath(r);
      s += `<path class="area" d="${d} L${f1(r[r.length - 1][0])} ${top + plotH} L${f1(r[0][0])} ${top + plotH}Z" fill="url(#${gid}v)" mask="url(#${gid}m)"/>`;
      s += `<path class="crv" d="${d}" pathLength="1" fill="none" stroke="url(#${gid}v)" stroke-width="2.8" stroke-linecap="round" style="filter:drop-shadow(0 0 5px rgba(var(--rgb),.5))"/>`;
    });
    s += `<line x1="${f1(X(t1))}" x2="${f1(X(t1))}" y1="${top}" y2="${top + plotH}" stroke="rgba(${INK},.25)"/>`;
    s += `<line class="cur" x1="0" x2="0" y1="${top - 4}" y2="${top + plotH}" style="display:none"/><circle class="cd" r="4.8" style="display:none" fill="#fff"/>`;
    host.innerHTML = `<svg viewBox="0 0 ${f1(W)} ${H}" height="${H}"><defs>${defs}</defs>${s}</svg><div class="tip" style="display:none"></div>`;
    const svg = host.querySelector("svg"), tip = host.querySelector(".tip"), cur = host.querySelector(".cur"), dot = host.querySelector(".cd");
    const show = (e) => {
      const r = svg.getBoundingClientRect(), x = clamp(e.clientX - r.left, padL, W - padR), t = t0 + ((x - padL) / plotW) * (t1 - t0);
      const i = clamp(Math.round(((t - t0) / (t1 - t0)) * spec.bins.length - 0.5), 0, spec.bins.length - 1), b = spec.bins[i], g = spec.tgt[i];
      const xx = X(b.t);
      cur.style.display = ""; cur.setAttribute("x1", f1(xx)); cur.setAttribute("x2", f1(xx));
      if (b.v !== null) { dot.style.display = ""; dot.setAttribute("cx", f1(xx)); dot.setAttribute("cy", f1(Y(b.v))); dot.setAttribute("fill", `rgb(${stopRgb(spec.stops, b.v)})`); } else dot.style.display = "none";
      const a = spec.acts.find((q) => b.t >= q.a && b.t < q.b);
      let h = `<b>${this._tipT(b.t)}</b>`;
      if (b.v !== null) h += `<i style="background:rgb(${stopRgb(spec.stops, b.v)})"></i><b>${fnum(b.v, 1, lang)}°</b>`;
      if (g && g.v !== null) h += `<i style="background:rgb(${INK});opacity:.6"></i>${this._t("tip_target")} <b>${fnum(g.v, 1, lang)}°</b>`;
      if (a) h += `<i style="background:rgb(${RGB[a.kind]})"></i>${this._t(a.kind === "heat" ? "tip_heat" : a.kind === "cool" ? "tip_cool" : "tip_run")}`;
      tip.innerHTML = h; tip.style.display = "";
      const tw = tip.offsetWidth; tip.style.left = `${clamp(xx, tw / 2, W - tw / 2)}px`;
    };
    const hide = () => { cur.style.display = "none"; tip.style.display = "none"; dot.style.display = "none"; };
    host.onpointermove = show; host.onpointerdown = show; host.onpointerleave = hide;
    host.onpointerup = (e) => { if (e.pointerType !== "mouse") setTimeout(hide, 1800); };
  }

  /* ===== activity bars (% of each period) ===== */
  _bchart(host, spec) {
    const W = host.clientWidth;
    if (W < 80) return;
    const INK = this.ink;
    const H = spec.h, padL = 38, padR = 10, top = 14, bottom = 22, plotH = H - top - bottom, plotW = W - padL - padR, lang = this.lang, rg = spec.rg;
    const n = spec.cats.length, cw = plotW / n, bw = Math.max(3, Math.min(cw * 0.62, 26));
    const Y = (p) => top + (1 - p) * plotH;
    let s = "";
    [0, 0.5, 1].forEach((p) => { s += `<line x1="${padL}" x2="${W - padR}" y1="${f1(Y(p))}" y2="${f1(Y(p))}" stroke="rgba(${INK},${p ? 0.08 : 0.2})"/><text class="ax" x="${padL - 6}" y="${f1(Y(p) + 3.5)}" text-anchor="end">${p * 100}%</text>`; });
    spec.cats.forEach((c, i) => {
      const x = padL + cw * i + (cw - bw) / 2;
      let acc = 0;
      [["heat", c.heat], ["cool", c.cool], ["dry", c.oth]].forEach(([k, v]) => {
        const p = clamp(v / c.L, 0, 1 - acc);
        if (p <= 0.002) return;
        const y1 = Y(acc + p), y0 = Y(acc);
        s += `<rect class="bar" data-i="${i}" style="animation-delay:${(i * (0.5 / n)).toFixed(3)}s" x="${f1(x)}" y="${f1(y1)}" width="${f1(bw)}" height="${f1(Math.max(1.5, y0 - y1))}" rx="${Math.min(4, bw / 3).toFixed(1)}" fill="rgb(${RGB[k]})" opacity=".85"/>`;
        acc += p;
      });
    });
    const every = Math.max(1, Math.ceil(n / Math.max(1, plotW / 36)));
    const lab = (c) => (rg.bar === "day" ? fWd(c.a, lang) : rg.bar >= 3 * HR ? (new Date(c.a).getHours() === 0 ? fWd(c.a, lang) : WI.hour(c.a, lang)) : new Date(c.a).getMinutes() === 0 ? WI.hour(c.a, lang) : "");
    spec.cats.forEach((c, i) => { if (i % every) return; const l = lab(c); if (l) s += `<text class="xl" x="${f1(padL + cw * (i + 0.5))}" y="${H - 5}" text-anchor="middle">${l}</text>`; });
    host.innerHTML = `<svg viewBox="0 0 ${f1(W)} ${H}" height="${H}">${s}</svg><div class="tip" style="display:none"></div>`;
    const svg = host.querySelector("svg"), tip = host.querySelector(".tip"), rects = [...host.querySelectorAll(".bar")];
    const show = (e) => {
      const r = svg.getBoundingClientRect(), i = clamp(Math.floor((e.clientX - r.left - padL) / cw), 0, n - 1), c = spec.cats[i];
      host.classList.add("hov"); rects.forEach((b) => b.classList.toggle("hl", +b.dataset.i === i));
      const when = rg.bar === "day" ? `${fWd(c.a, lang)} ${fDay(c.a, lang)}` : `${fTime(c.a, lang)}–${fTime(c.b, lang)}`;
      let h = `<b>${when}</b>`;
      if (c.heat) h += `<i style="background:rgb(${RGB.heat})"></i>${fDur(c.heat)} (${Math.round((c.heat / c.L) * 100)} %)`;
      if (c.cool) h += `<i style="background:rgb(${RGB.cool})"></i>${fDur(c.cool)} (${Math.round((c.cool / c.L) * 100)} %)`;
      if (c.oth) h += `<i style="background:rgb(${RGB.dry})"></i>${fDur(c.oth)}`;
      if (!c.heat && !c.cool && !c.oth) h += ` · ${this._t("tip_stopped")}`;
      tip.innerHTML = h; tip.style.display = "";
      const tw = tip.offsetWidth, x = padL + cw * (i + 0.5); tip.style.left = `${clamp(x, tw / 2, W - tw / 2)}px`;
    };
    const hide = () => { host.classList.remove("hov"); rects.forEach((b) => b.classList.remove("hl")); tip.style.display = "none"; };
    host.onpointermove = show; host.onpointerdown = show; host.onpointerleave = hide;
    host.onpointerup = (e) => { if (e.pointerType !== "mouse") setTimeout(hide, 1800); };
  }
}

/* =====================================================================
 * Visual editor
 * ===================================================================== */
const S_SEL = (opts) => ({ select: { mode: "dropdown", options: opts.map(([value, label]) => ({ value, label })) } });
/* Schema in the editor's language (lg); labels l_<name> and helpers h_<name> come from the table. */
const C_SCHEMA = (lg) => {
  const lay = ["auto", "compact", "mid", "dial"].map((k) => [k, T(lg, `o_lay_${k}`)]), dev = S_SEL([["default", T(lg, "o_same_layout")], ...lay]);
  return [
  { name: "entity", required: true, selector: { entity: { domain: ["climate", "water_heater"] } } },
  { name: "name", selector: { text: {} } },
  { name: "layout", selector: S_SEL(lay) },
  { type: "expandable", name: "", flatten: true, title: T(lg, "dev_title"), schema: [
    { name: "layout_phone", selector: dev },
    { name: "layout_tablet", selector: dev },
    { name: "layout_desktop", selector: dev },
  ] },
  { type: "expandable", name: "", flatten: true, title: T(lg, "advanced"), schema: [
    { name: "humidity_entity", selector: { entity: { domain: "sensor" } } },
    { name: "heating_entity", selector: { entity: {} } },
    { name: "power_entity", selector: { entity: { domain: "sensor", device_class: "power" } } },
    { name: "energy_entity", selector: { entity: { domain: "sensor", device_class: "energy" } } },
    { name: "on_mode", selector: { text: {} } },
    { type: "grid", name: "", flatten: true, schema: [
      { name: "min_temp", selector: { number: { min: -10, max: 90, step: 0.5, mode: "box" } } },
      { name: "max_temp", selector: { number: { min: -10, max: 90, step: 0.5, mode: "box" } } },
      { name: "step", selector: { number: { min: 0.1, max: 5, step: 0.1, mode: "box" } } },
    ] },
    { name: "theme", selector: S_SEL([["auto", T(lg, "o_auto_theme")], ["light", T(lg, "o_light")], ["dark", T(lg, "o_dark")]]) },
    { name: "language", selector: S_SEL([["auto", T(lg, "o_auto_lang")], ...["en", "es", "ca"].map((l) => [l, WI.NAMES[l]])]) },
    { name: "dial_drag", selector: { boolean: {} } },
    { name: "show_power", selector: { boolean: {} } },
    { name: "show_filter", selector: { boolean: {} } },
    { name: "default_range", selector: S_SEL(Object.keys(RANGES).map((k) => [k, rgLabel(lg, k)])) },
    { name: "tap_action", selector: S_SEL([["fullscreen", T(lg, "o_fullscreen")], ["more-info", T(lg, "o_more_info")], ["none", T(lg, "o_none")]]) },
    { name: "animations", selector: globalThis.__wowSettings.animSel(lg) },
  ] },
  ];
};
class ClimateWowEditor extends HTMLElement {
  setConfig(c) { this._config = { ...c }; this._render(); }
  set hass(h) { this._hass = h; this._render(); }
  get _lg() { return WI.lang(this._hass, this._config); }
  async _render() {
    if (!this._hass || !this._config) return;
    if (!customElements.get("ha-form") && !this._loading) {
      this._loading = true;
      try { const h = await window.loadCardHelpers?.(); const e = await h?.createCardElement({ type: "entities", entities: [] }); await e?.constructor?.getConfigElement?.(); } catch (e) { /* card helpers unavailable */ }
    }
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => {
        const lg = this._lg, m = /^layout_(\w+)$/.exec(s.name);
        if (m) return `${T(lg, `dev_${m[1]}`)}${m[1] === deviceKind() ? T(lg, "this_dev") : ""}`;
        const k = `l_${s.name}`, v = T(lg, k);
        return v === k ? s.name : v;
      };
      this._form.computeHelper = (s) => { const k = `h_${s.name}`, v = T(this._lg, k); return v === k ? undefined : v; };
      this._form.addEventListener("value-changed", (ev) => {
        ev.stopPropagation();
        const v = { ...ev.detail.value };
        Object.keys(v).forEach((k) => { if (v[k] === "" || v[k] === undefined || v[k] === null || v[k] === "default" || (k === "language" && v[k] === "auto")) delete v[k]; });
        this._config = v;
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: globalThis.__wowSettings.edOut(v) }, bubbles: true, composed: true }));
      });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    const lg = this._lg;
    if (lg !== this._slg) { this._slg = lg; this._form.schema = C_SCHEMA(lg); }
    this._form.data = globalThis.__wowSettings.edIn({ language: "auto", ...this._config });
    globalThis.__wowSettings.edLink(this); // «WOW Cards settings» at the top of every editor
  }
}

if (!customElements.get("climate-wow-editor")) customElements.define("climate-wow-editor", ClimateWowEditor);
if (!customElements.get("climate-wow-dialog")) customElements.define("climate-wow-dialog", ClimateWowDialog);
if (!customElements.get("climate-wow-card")) {
  customElements.define("climate-wow-card", ClimateWowCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "climate-wow-card", name: "Climate WOW Card", description: T(WI.haLang(), "desc"), preview: true });
  console.info(`%c CLIMATE-WOW-CARD %c v${CWC_VERSION} `, "background:#FF7A3D;color:#fff;border-radius:3px 0 0 3px;padding:2px 4px", "background:#38BDF8;color:#0b0d12;border-radius:0 3px 3px 0;padding:2px 4px");
}