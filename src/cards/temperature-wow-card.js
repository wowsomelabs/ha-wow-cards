/*
 * Temperature WOW Card for Home Assistant
 *   custom:temperature-wow-card   (also defines temperature-wow-dialog and temperature-wow-editor)
 *
 * Displays a temperature sensor whose colour reflects the reading, using a scale per
 * sensor kind (room, outdoor, water, flow). Layouts depend on the card height: row
 * (1 row), compact (2 rows) and big (3+ rows, with a daily min/max thermometer). A trend
 * arrow (degrees per hour) and rising or falling particles appear only while the
 * temperature is changing. Tapping opens a full-screen view with the scale, a comparison
 * with yesterday, a chart and history (6 h, 24 h, 3 days, 7 days).
 *
 * type: custom:temperature-wow-card
 * entity: sensor.living_room_temperature
 */
(() => {
const WI = globalThis.__wowI18n;
/* Strings in English, Spanish and Catalan; anything missing falls back to COMMON (wow-core) and then English. */
const TW_I18N = {
  en: {
    k_room: "Indoor", k_outdoor: "Outdoor", k_water: "Hot water", k_flow: "Flow / circuit",
    z_cold: "Cold", z_cool: "Cool", z_comfort: "Comfort", z_warm: "Warm", z_hot: "Hot", z_frost: "Frost", z_vcold: "Very cold", z_mild: "Mild", z_vhot: "Very hot",
    z_wcold: "Cold", z_wmild: "Lukewarm", z_whot: "Hot", z_wvhot: "Very hot",
    i_thermo: "Thermometer", i_room: "Room", i_outdoor: "Outdoor", i_tank: "Tank / hot water", i_floor: "Underfloor heating", i_radiator: "Radiator",
    i_pipe: "Flow / return", i_circuit: "Circuit (flow and return)", i_pool: "Pool", i_fridge: "Fridge / freezer",
    rg_3d: "3 days", rg_7d: "7 days", r_6h_long: "the last 6 hours", r_3d_long: "the last 3 days",
    stable: "Steady", rising: "Rising", falling: "Falling", no_signal: "No signal", no_signal_l: "no signal", no_signal_ago: "No signal {a}", not_found: "{id} not found",
    today_rng: "today {lo}–{hi}°", min_s: "min", max_s: "max", same_yday: "Same as yesterday", vs_yday: "{d}° vs yesterday",
    box_today: "Box: today between {lo}° and {hi}°", since: "No signal since {t}", last_change: "Last change {a}",
    at_t: "at {t}", on_wd_at: "on {WD} at {t}",
    ins_range: "Over {r} it went from <b>{lo}°</b> {wl} to <b>{hi}°</b> {wh}, averaging {avg}°.", ins_flat: "Over {r} it held at <b>{avg}°</b>.",
    ins_same: " Right now it is <b>the same as yesterday</b> at this time.", ins_more: " Right now it is <b class=\"{c}\">{d}° higher</b> than yesterday at this time.", ins_less: " Right now it is <b class=\"{c}\">{d}° lower</b> than yesterday at this time.",
    ins_up: " It is <span class=\"w\">rising</span> at {r}° per hour.", ins_dn: " It is <span class=\"c\">falling</span> at {r}° per hour.", ins_st: " It is steady now.",
    ins_comfort: " It was in the comfort zone ({a}–{b}°) <b>{p} %</b> of the time.", ins_frost: " It froze for <b>{h} h</b>.", lt1: "less than 1",
    s_avg: "Average", s_min: "Minimum", s_max: "Maximum", s_swing: "Range", s_swing_s: "max − min", s_comfort: "In comfort", s_frost: "Below zero", s_frost_s: "hours of frost",
    temperature: "Temperature", real: "Actual", yesterday: "Yesterday", minmax: "Min–max", min_to_max: "From minimum to maximum", summary: "Summary",
    no_hist: "There is no history for this sensor in {r} yet. As soon as Home Assistant stores readings, they will appear here.",
    err_hist: "The history could not be loaded. Check that Home Assistant's recorder keeps this sensor.", no_data: "No readings in this period.",
    comfort_band: "comfort", aria_chart: "Temperature chart", aria_days: "Daily minimum and maximum", tip_yday: "yesterday {v}°",
    o_kind_auto: "Automatic (from the name)", o_kind_room: "Indoor · comfort 20–24.5°", o_kind_outdoor: "Outdoor · from frost to heat", o_kind_water: "Hot water (DHW, tank)", o_kind_flow: "Flow, return or underfloor heating",
    o_lay_auto: "Automatic (by height)", o_lay_row: "Row · 1 row", o_lay_compact: "Compact · 2 rows", o_lay_big: "Large · 3 rows",
    l_entity: "Temperature sensor", l_kind: "Sensor type", l_humidity_entity: "Humidity sensor (optional)", l_min: "Scale minimum", l_max: "Scale maximum", l_decimals: "Decimals",
    l_tap_action: "On tap",
    h_kind: "Sets the colours: 31° is hot in a living room but lukewarm water in an underfloor heating circuit.",
    h_layout: "On automatic, the card adapts to the height you give it on the dashboard.",
    pick_t: "Icon", pick_h: "It fills up with the temperature. On automatic it is picked from the sensor's name.",
    err_entity: 'Set "entity" (a temperature sensor)',
    desc: "Temperature sensor coloured by degree, with trend, daily min/max and fullscreen history.",
  },
  es: {
    k_room: "Interior", k_outdoor: "Exterior", k_water: "Agua caliente", k_flow: "Impulsión / circuito",
    z_cold: "Frío", z_cool: "Fresco", z_comfort: "Confort", z_warm: "Cálido", z_hot: "Calor", z_frost: "Helada", z_vcold: "Muy frío", z_mild: "Templado", z_vhot: "Muy caluroso",
    z_wcold: "Fría", z_wmild: "Templada", z_whot: "Caliente", z_wvhot: "Muy caliente",
    i_thermo: "Termómetro", i_room: "Estancia", i_outdoor: "Exterior", i_tank: "Depósito / ACS", i_floor: "Suelo radiante", i_radiator: "Radiador",
    i_pipe: "Impulsión / retorno", i_circuit: "Circuito (ida y vuelta)", i_pool: "Piscina", i_fridge: "Nevera / congelador",
    rg_3d: "3 días", rg_7d: "7 días", r_6h_long: "las últimas 6 horas", r_3d_long: "los últimos 3 días",
    stable: "Estable", rising: "Subiendo", falling: "Bajando", no_signal: "Sin señal", no_signal_l: "sin señal", no_signal_ago: "Sin señal {a}", not_found: "No encuentro {id}",
    today_rng: "hoy {lo}–{hi}°", min_s: "mín", max_s: "máx", same_yday: "Igual que ayer", vs_yday: "{d}° que ayer",
    box_today: "Recuadro: hoy entre {lo}° y {hi}°", since: "Sin señal desde {t}", last_change: "Último cambio {a}",
    at_t: "a las {t}", on_wd_at: "el {wd} a las {t}",
    ins_range: "En {r} ha ido de <b>{lo}°</b> {wl} a <b>{hi}°</b> {wh}, con una media de {avg}°.", ins_flat: "En {r} se ha mantenido en <b>{avg}°</b>.",
    ins_same: " Ahora mismo hace <b>lo mismo que ayer</b> a esta hora.", ins_more: " Ahora hace <b class=\"{c}\">{d}° más</b> que ayer a esta hora.", ins_less: " Ahora hace <b class=\"{c}\">{d}° menos</b> que ayer a esta hora.",
    ins_up: " Está <span class=\"w\">subiendo</span> a {r}° por hora.", ins_dn: " Está <span class=\"c\">bajando</span> a {r}° por hora.", ins_st: " Ahora está estable.",
    ins_comfort: " Ha estado en la zona de confort ({a}–{b}°) el <b>{p} %</b> del tiempo.", ins_frost: " Ha helado durante <b>{h} h</b>.", lt1: "menos de 1",
    s_avg: "Media", s_min: "Mínima", s_max: "Máxima", s_swing: "Oscilación", s_swing_s: "máxima − mínima", s_comfort: "En confort", s_frost: "Bajo cero", s_frost_s: "horas de helada",
    temperature: "Temperatura", real: "Real", yesterday: "Ayer", minmax: "Mín–máx", min_to_max: "De mínima a máxima", summary: "Resumen",
    no_hist: "Todavía no hay historial de este sensor en {r}. En cuanto Home Assistant guarde lecturas, aparecerán aquí.",
    err_hist: "No he podido cargar el historial. Comprueba que el sensor se guarda en el registro de Home Assistant.", no_data: "Sin lecturas en este periodo.",
    comfort_band: "confort", aria_chart: "Gráfico de temperatura", aria_days: "Mínima y máxima de cada día", tip_yday: "ayer {v}°",
    o_kind_auto: "Automático (por el nombre)", o_kind_room: "Interior · confort 20–24,5°", o_kind_outdoor: "Exterior · de helada a calor", o_kind_water: "Agua caliente (ACS, depósito)", o_kind_flow: "Impulsión, retorno o suelo radiante",
    o_lay_auto: "Automático (según el alto)", o_lay_row: "Fila · 1 fila", o_lay_compact: "Compacto · 2 filas", o_lay_big: "Grande · 3 filas",
    l_entity: "Sensor de temperatura", l_kind: "Tipo de sensor", l_humidity_entity: "Sensor de humedad (opcional)", l_min: "Mínimo de la escala", l_max: "Máximo de la escala", l_decimals: "Decimales",
    l_default_range: "Rango al abrir", l_tap_action: "Al tocar",
    h_kind: "Decide los colores: 31° es calor en un salón pero agua templada en un circuito de suelo radiante.",
    h_layout: "En automático, la tarjeta se adapta al alto que le des en el panel.",
    pick_t: "Dibujo", pick_h: "Se llena con la temperatura. En automático se elige por el nombre del sensor.",
    err_entity: 'Indica "entity" (un sensor de temperatura)',
    desc: "Sensor de temperatura con color por grados, tendencia, mínima y máxima del día e historial a pantalla completa.",
  },
  ca: {
    k_room: "Interior", k_outdoor: "Exterior", k_water: "Aigua calenta", k_flow: "Impulsió / circuit",
    z_cold: "Fred", z_cool: "Fresc", z_comfort: "Confort", z_warm: "Càlid", z_hot: "Calor", z_frost: "Glaçada", z_vcold: "Molt fred", z_mild: "Temperat", z_vhot: "Molt calorós",
    z_wcold: "Freda", z_wmild: "Tèbia", z_whot: "Calenta", z_wvhot: "Molt calenta",
    i_thermo: "Termòmetre", i_room: "Estança", i_outdoor: "Exterior", i_tank: "Dipòsit / ACS", i_floor: "Terra radiant", i_radiator: "Radiador",
    i_pipe: "Impulsió / retorn", i_circuit: "Circuit (anada i tornada)", i_pool: "Piscina", i_fridge: "Nevera / congelador",
    rg_3d: "3 dies", rg_7d: "7 dies", r_6h_long: "les últimes 6 hores", r_3d_long: "els últims 3 dies",
    stable: "Estable", rising: "Pujant", falling: "Baixant", no_signal: "Sense senyal", no_signal_l: "sense senyal", no_signal_ago: "Sense senyal {a}", not_found: "No trobo {id}",
    today_rng: "avui {lo}–{hi}°", min_s: "mín", max_s: "màx", same_yday: "Igual que ahir", vs_yday: "{d}° respecte d'ahir",
    box_today: "Requadre: avui entre {lo}° i {hi}°", since: "Sense senyal des de les {t}", last_change: "Últim canvi {a}",
    at_t: "a les {t}", on_wd_at: "el {wd} a les {t}",
    ins_range: "En {r} ha anat de <b>{lo}°</b> {wl} a <b>{hi}°</b> {wh}, amb una mitjana de {avg}°.", ins_flat: "En {r} s'ha mantingut a <b>{avg}°</b>.",
    ins_same: " Ara mateix fa <b>el mateix que ahir</b> a aquesta hora.", ins_more: " Ara fa <b class=\"{c}\">{d}° més</b> que ahir a aquesta hora.", ins_less: " Ara fa <b class=\"{c}\">{d}° menys</b> que ahir a aquesta hora.",
    ins_up: " Està <span class=\"w\">pujant</span> a {r}° per hora.", ins_dn: " Està <span class=\"c\">baixant</span> a {r}° per hora.", ins_st: " Ara està estable.",
    ins_comfort: " Ha estat a la zona de confort ({a}–{b}°) el <b>{p} %</b> del temps.", ins_frost: " Ha glaçat durant <b>{h} h</b>.", lt1: "menys d'1",
    s_avg: "Mitjana", s_min: "Mínima", s_max: "Màxima", s_swing: "Oscil·lació", s_swing_s: "màxima − mínima", s_comfort: "En confort", s_frost: "Sota zero", s_frost_s: "hores de glaçada",
    temperature: "Temperatura", real: "Real", yesterday: "Ahir", minmax: "Mín–màx", min_to_max: "De mínima a màxima", summary: "Resum",
    no_hist: "Encara no hi ha historial d'aquest sensor en {r}. Tan bon punt Home Assistant desi lectures, apareixeran aquí.",
    err_hist: "No he pogut carregar l'historial. Comprova que el sensor es desa al registre de Home Assistant.", no_data: "Sense lectures en aquest període.",
    comfort_band: "confort", aria_chart: "Gràfic de temperatura", aria_days: "Mínima i màxima de cada dia", tip_yday: "ahir {v}°",
    o_kind_auto: "Automàtic (pel nom)", o_kind_room: "Interior · confort 20–24,5°", o_kind_outdoor: "Exterior · de glaçada a calor", o_kind_water: "Aigua calenta (ACS, dipòsit)", o_kind_flow: "Impulsió, retorn o terra radiant",
    o_lay_auto: "Automàtic (segons l'alçada)", o_lay_row: "Fila · 1 fila", o_lay_compact: "Compacte · 2 files", o_lay_big: "Gran · 3 files",
    l_entity: "Sensor de temperatura", l_kind: "Tipus de sensor", l_humidity_entity: "Sensor d'humitat (opcional)", l_min: "Mínim de l'escala", l_max: "Màxim de l'escala", l_decimals: "Decimals",
    l_default_range: "Interval en obrir", l_tap_action: "En tocar",
    h_kind: "Decideix els colors: 31° és calor en una sala d'estar però aigua tèbia en un circuit de terra radiant.",
    h_layout: "En automàtic, la targeta s'adapta a l'alçada que li donis al tauler.",
    pick_t: "Dibuix", pick_h: "S'omple amb la temperatura. En automàtic es tria pel nom del sensor.",
    err_entity: 'Indica "entity" (un sensor de temperatura)',
    desc: "Sensor de temperatura amb color segons els graus, tendència, mínima i màxima del dia i historial a pantalla completa.",
  },
};
const T = (lg, k, v) => WI.t(TW_I18N, lg, k, v);
const TWC_VERSION = "1.2.2";

const HR = 3600e3, MIN = 60e3, DAY = 864e5;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v) => (v === undefined || v === null || v === "" || isNaN(Number(v)) ? null : Number(v));
const f1 = (v) => v.toFixed(1);
const fnum = (v, d, lang) => (v === null || v === undefined || isNaN(v) ? "–" : Number(v).toLocaleString(lang, { minimumFractionDigits: d, maximumFractionDigits: d }));
const fsign = (v, d, lang) => `${v > 0 ? "+" : v < 0 ? "−" : "±"}${fnum(Math.abs(v), d, lang)}`;
const fTime = (t, lang) => WI.time(t, lang);
const fWd = (t, lang) => { const s = new Date(t).toLocaleDateString(lang, { weekday: "short" }).replace(".", ""); return s.charAt(0).toUpperCase() + s.slice(1); };
const fDay = (t, lang) => new Date(t).toLocaleDateString(lang, { day: "numeric", month: "short" }).replace(".", "");
const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
function fAgo(ms, lg) {
  const m = Math.max(0, Math.round(ms / MIN));
  if (m < 1) return T(lg, "ago_now");
  if (m < 60) return T(lg, "ago_m", { n: m });
  const h = Math.round(m / 60);
  if (h < 48) return T(lg, "ago_h", { h });
  return T(lg, "ago_d", { n: Math.round(h / 24) });
}
const BAD = ["unavailable", "unknown"];

/* ---------- colour scales per sensor kind (zone names are keys z_<zone> of the table) ---------- */
const KINDS = {
  room: {
    min: 14, max: 30, rate: 0.2, comfort: [20, 24.5],
    stops: [[14, [96, 165, 250]], [18, [56, 189, 248]], [20, [52, 211, 153]], [22, [163, 230, 53]], [24.5, [250, 204, 21]], [27, [251, 146, 60]], [30, [239, 68, 68]]],
    zones: [[-99, "cold"], [18, "cool"], [20, "comfort"], [24.5, "warm"], [27, "hot"]],
  },
  outdoor: {
    min: -5, max: 40, rate: 0.3, frost: 0,
    stops: [[-5, [167, 139, 250]], [0, [96, 165, 250]], [8, [56, 189, 248]], [15, [52, 211, 153]], [22, [163, 230, 53]], [28, [250, 204, 21]], [33, [251, 146, 60]], [40, [239, 68, 68]]],
    zones: [[-99, "frost"], [0, "vcold"], [8, "cold"], [15, "mild"], [24, "hot"], [32, "vhot"]],
  },
  water: {
    min: 20, max: 65, rate: 1,
    stops: [[20, [56, 189, 248]], [32, [52, 211, 153]], [40, [250, 204, 21]], [50, [251, 146, 60]], [62, [239, 68, 68]]],
    zones: [[-99, "wcold"], [30, "wmild"], [40, "whot"], [55, "wvhot"]],
  },
  flow: {
    min: 15, max: 55, rate: 1,
    stops: [[15, [96, 165, 250]], [22, [56, 189, 248]], [28, [52, 211, 153]], [34, [250, 204, 21]], [42, [251, 146, 60]], [52, [239, 68, 68]]],
    zones: [[-99, "wcold"], [25, "wmild"], [32, "whot"], [42, "wvhot"]],
  },
};
function guessKind(id, name, v) {
  const s = `${id} ${name}`.toLowerCase();
  if (/exterior|outdoor|outside|fuera|calle|terraza|jard[ií]n|balc[oó]n/.test(s)) return "outdoor";
  if (/\bacs\b|dhw|agua|water|dep[oó]sito|boiler|\btermo\b|calentador/.test(s)) return "water";
  if (/impuls|retorno|\bida\b|suelo|radiant|radiador|floor|flow|circuit|caldera|aerot|inercia/.test(s)) return "flow";
  if (v !== null && v > 34) return "water";
  return "room";
}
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
const zoneOf = (K, v) => { let z = K.zones[0][1]; K.zones.forEach(([a, l]) => { if (v >= a) z = l; }); return z; };
const ratioOf = (K, v) => clamp((v - K.min) / (K.max - K.min || 1), 0, 1);

/* ---------- series ---------- */
function parseSer(arr) {
  const out = [];
  for (const e of arr || []) {
    const t = e.lu != null ? e.lu * 1000 : e.lc != null ? e.lc * 1000 : Date.parse(e.last_updated || e.last_changed);
    if (isNaN(t)) continue;
    const s = e.s !== undefined ? e.s : e.state;
    out.push([t, BAD.includes(s) ? null : num(s)]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}
async function fetchSer(hass, ids, t0, t1) {
  const r = await globalThis.__wowView.ws(hass, {
    type: "history/history_during_period", start_time: new Date(t0).toISOString(), end_time: new Date(t1).toISOString(),
    entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false,
  });
  const out = {};
  ids.forEach((id) => { out[id] = parseSer(r?.[id]); });
  return out;
}
/* Constant-value segments [a, b). */
function segsOf(ser, t0, t1) {
  const out = [];
  for (let i = 0; i < ser.length; i++) {
    const a = Math.max(ser[i][0], t0), b = Math.min(i + 1 < ser.length ? ser[i + 1][0] : t1, t1);
    if (b > a) out.push({ a, b, v: ser[i][1] });
  }
  return out;
}
function meanOver(ser, a, b) {
  let s = 0, d = 0;
  segsOf(ser, a, b).forEach((g) => { if (g.v !== null) { s += g.v * (g.b - g.a); d += g.b - g.a; } });
  return d > 0 ? s / d : null;
}
function binsOf(seg, t0, t1, n) {
  const w = (t1 - t0) / n, out = [];
  for (let k = 0; k < n; k++) out.push({ a: t0 + k * w, b: t0 + (k + 1) * w, t: t0 + (k + 0.5) * w, s: 0, d: 0, min: null, max: null });
  seg.forEach((g) => {
    if (g.v === null) return;
    let a = g.a, k = Math.floor((a - t0) / w);
    while (a < g.b && k < n) {
      if (k >= 0) { const e = Math.min(g.b, t0 + (k + 1) * w), o = out[k]; o.s += g.v * (e - a); o.d += e - a; if (o.min === null || g.v < o.min) o.min = g.v; if (o.max === null || g.v > o.max) o.max = g.v; a = e; }
      else a = t0;
      k++;
    }
  });
  return out.map((o) => ({ a: o.a, b: o.b, t: o.t, v: o.d > 0.25 * w ? o.s / o.d : null, min: o.min, max: o.max }));
}
function extremes(seg) {
  let lo = null, hi = null, s = 0, d = 0;
  seg.forEach((g) => {
    if (g.v === null) return;
    s += g.v * (g.b - g.a); d += g.b - g.a;
    if (!lo || g.v < lo.v) lo = { v: g.v, t: g.a };
    if (!hi || g.v > hi.v) hi = { v: g.v, t: g.a };
  });
  return { lo, hi, avg: d ? s / d : null, dur: d };
}
/* Rate in degrees per hour, comparing the last 15 minutes with the same window one hour earlier. */
function trendOf(ser, now) {
  if (!ser || ser.length < 2 || ser[0][0] > now - 70 * MIN) return null;
  const v1 = meanOver(ser, now - 15 * MIN, now), v0 = meanOver(ser, now - 75 * MIN, now - 45 * MIN);
  if (v1 === null || v0 === null) return null;
  return (v1 - v0) / (52.5 / 60);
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

/* ---------- icons ---------- */
/* Icons per location. Each one fills with the temperature (--r, 0 to 1 on the sensor scale):
 * mercury, tank level, heat waves, sun or liquid in a pipe. */
const WV = (x, y) => `<path class="wv" d="M${x} ${y}c-.9-1 .9-1.9 0-2.9s.9-1.9 0-2.9"/>`;
const ICONS = {
  thermo: { svg: `<path d="M14 14.6V5a2 2 0 0 0-4 0v9.6a4 4 0 1 0 4 0z"/><rect class="f merc" x="10.95" y="6" width="2.1" height="10" rx="1.05"/><circle class="f" cx="12" cy="17.7" r="2.1"/>` },
  room: { svg: `<path d="M3.5 11.2 12 4.2l8.5 7"/><path d="M5.6 9.6V20.3h12.8V9.6"/><path d="M13.3 15.3v-3.6a1.3 1.3 0 0 0-2.6 0v3.6a2.2 2.2 0 1 0 2.6 0z"/><rect class="f merc" x="11.5" y="11.2" width="1" height="4.6" rx=".5"/>` },
  outdoor: { svg: `<circle class="sun" cx="8" cy="8" r="2.8"/><path class="ray" d="M8 2.6v1.1M2.6 8h1.1M4.2 4.2l.8.8M11.8 4.2l-.8.8"/><path d="M8.5 20h9a3.6 3.6 0 0 0 .5-7.2 5 5 0 0 0-9.4 1.2 3 3 0 0 0-.1 6z"/>` },
  tank: { svg: `<defs><clipPath id="CLIP"><rect x="6.9" y="3.9" width="10.2" height="16.2" rx="2.3"/></clipPath></defs><g clip-path="url(#CLIP)"><rect class="f merc liq" x="6" y="5.5" width="12" height="15"/></g><rect x="6" y="3" width="12" height="18" rx="3.2"/><path d="M9.5 21v1.6M14.5 21v1.6"/>` },
  floor: { svg: `${WV(7, 11)}${WV(12, 11)}${WV(17, 11)}<path d="M2.5 13.5h19"/><path class="pipe" d="M3.5 16.3h15.3a1.6 1.6 0 0 1 0 3.2H5"/>` },
  radiator: { svg: `${WV(8, 6.2)}${WV(12, 6.2)}${WV(16, 6.2)}<rect x="3.5" y="8" width="17" height="11" rx="2"/><path d="M7.8 8v11M12 8v11M16.2 8v11M6 19v2M18 19v2"/>` },
  pipe: { svg: `<rect class="liq4" x="2.5" y="13.2" width="19" height="7.3" rx="2"/><rect x="2" y="12.7" width="20" height="8.3" rx="2.4"/><path d="M14 12.7V5a2 2 0 0 0-4 0v7.7"/><rect class="f merc" x="11.05" y="5.6" width="1.9" height="9.5" rx=".9"/><circle class="f" cx="12" cy="16.9" r="2.3"/><path class="fl fr" d="M4.8 16.9h2.6M16.6 16.9h2.6"/>` },
  circuit: { svg: `<rect class="liq4" x="3" y="5" width="18" height="5" rx="2.5"/><rect class="liq4 lo" x="3" y="14" width="18" height="5" rx="2.5"/><rect x="2.5" y="4.5" width="19" height="6" rx="3"/><rect x="2.5" y="13.5" width="19" height="6" rx="3"/><g class="fl fr"><path d="M7 7.5h9M14 5.8l2 1.7-2 1.7"/></g><g class="fl fb"><path d="M17 16.5H8M10 14.8l-2 1.7 2 1.7"/></g>` },
  pool: { svg: `<path d="M8 15V5.4a1.6 1.6 0 0 1 3.2 0M14 15V5.4a1.6 1.6 0 0 1 3.2 0M8 8.5h6M8 12h6"/><path class="wave" d="M2.5 17.5c1.6 1.1 3.3 1.1 4.9 0s3.3-1.1 4.9 0 3.3 1.1 4.9 0 2.4-.8 3.3-.4M2.5 21c1.6 1.1 3.3 1.1 4.9 0s3.3-1.1 4.9 0 3.3 1.1 4.9 0 2.4-.8 3.3-.4"/>` },
  fridge: { svg: `<rect x="5.5" y="2.5" width="13" height="19" rx="2.6"/><path d="M5.5 9.5h13M9 5.3v1.6M9 12.4v3.4"/><path class="frost" d="M14.5 13v5M12.3 14.2l4.4 2.6M12.3 16.8l4.4-2.6"/>` },
};
let ICON_UID = 0;
const iconSvg = (k, cls = "ico") => { const c = `twc${++ICON_UID}`; return `<svg class="${cls} ic-${k}" viewBox="0 0 24 24">${(ICONS[k] || ICONS.thermo).svg.replace(/CLIP/g, c)}</svg>`; };
function guessIcon(id, name, kind) {
  const s = `${id} ${name}`.toLowerCase();
  if (/piscina|\bpool\b|\bspa\b|jacuzzi/.test(s)) return "pool";
  if (/nevera|frigor|congelad|fridge|freezer|arc[oó]n/.test(s)) return "fridge";
  if (/suelo|radiante|underfloor|\bfloor\b|\blosa\b/.test(s)) return "floor";
  if (/radiador|radiator/.test(s)) return "radiator";
  if (/\bacs\b|dhw|agua caliente|hot.?water|dep[oó]sito|boiler|\btermo\b|calentador|inercia|buffer|\btank\b|acumulador/.test(s)) return "tank";
  if (/impuls|retorno|\bida\b|\bflow\b|return|supply|caldera|tuber/.test(s)) return "pipe";
  if (/circuit|\bzona\b|\bzone\b|aerot/.test(s)) return "circuit";
  if (/exterior|outdoor|outside|fuera|calle|terraza|jard[ií]n|balc[oó]n|patio/.test(s)) return "outdoor";
  return kind === "outdoor" ? "outdoor" : kind === "water" ? "tank" : kind === "flow" ? "pipe" : "thermo";
}
const ARROW = `<svg class="ico ar" viewBox="0 0 24 24"><path d="M5 12h13M12.5 6.5 18 12l-5.5 5.5"/></svg>`;
const DROP = `<svg class="ico" viewBox="0 0 24 24"><path d="M12 3.5c3.5 4.2 6 7.6 6 10.6a6 6 0 0 1-12 0c0-3 2.5-6.4 6-10.6z"/></svg>`;
const OFFLINE = `<svg class="ico" viewBox="0 0 24 24"><path d="M3 3l18 18M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 4.2-2.4M19 12.9a10 10 0 0 0-2.6-1.8M2 9.3a15 15 0 0 1 4.6-2.9M22 9.3A15 15 0 0 0 11 5.1"/><circle class="f" cx="12" cy="19.6" r="1.2"/></svg>`;

function isDark(hass, cfg) {
  const t = cfg?.theme;
  if (t === "dark") return true;
  if (t === "light") return false;
  const d = hass?.themes?.darkMode;
  if (typeof d === "boolean") return d;
  try { return window.matchMedia("(prefers-color-scheme: dark)").matches; } catch (e) { return true; }
}
let TWC_UID = 0;

/* =====================================================================
 * Card styles
 * ===================================================================== */
const CSS = `
:host{display:block;height:100%}
ha-card{display:block;position:relative;height:100%;min-height:56px;overflow:hidden;isolation:isolate;border-radius:var(--ha-card-border-radius,12px);background:#14161c;border:1px solid rgba(255,255,255,.07);box-shadow:var(--ha-card-box-shadow,none);color:#fff;cursor:pointer;container-type:size;font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased;transition:transform .25s cubic-bezier(.2,.8,.2,1),border-color 1s;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;--k:.3;--pk:0;--rgb:148,163,184;--acc:rgb(var(--rgb));--r:.5}
ha-card:focus-visible{outline:2px solid rgb(var(--rgb));outline-offset:2px}
ha-card.lt,.ov.lt{--acc:color-mix(in srgb,rgb(var(--rgb)) 62%,#000)}
ha-card:active{transform:scale(.97)}
ha-card.mv{border-color:rgba(var(--rgb),.28)}
.bg{position:absolute;inset:0;background:linear-gradient(155deg,#1e212b 0%,#111318 100%);z-index:-4}
.glow{position:absolute;inset:-25%;background:radial-gradient(55% 60% at 88% 18%,rgba(var(--rgb),.6),transparent 70%),radial-gradient(45% 55% at 5% 105%,rgba(var(--rgb),.3),transparent 70%);opacity:var(--k);transition:opacity 1.4s,background 1.2s;z-index:-3}
.mv .glow{animation:breathe 7s ease-in-out infinite}
.parts{position:absolute;inset:0;z-index:-2;opacity:var(--pk);transition:opacity 1.2s;pointer-events:none}
.parts i{position:absolute;bottom:-8px;width:3px;height:3px;border-radius:50%;background:rgb(var(--rgb));box-shadow:0 0 6px 1px rgba(var(--rgb),.85);animation:rise var(--spd,6s) linear infinite;opacity:0}
.down .parts i{bottom:auto;top:-8px;animation-name:fall}
.fg{position:absolute;inset:0;padding:10px 12px;display:grid;grid-template-columns:30px minmax(0,1fr) auto;grid-template-rows:30px 1fr auto auto;grid-template-areas:"b n h" ". . ." "v v v" "s s s";column-gap:9px;min-width:0}
.badge{grid-area:b;position:relative;width:30px;height:30px;display:grid;place-items:center;border-radius:50%;background:rgba(var(--rgb),.16);color:rgb(var(--rgb));transition:background 1.2s,color 1.2s}
.ico{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;overflow:visible}
.ico .f{fill:currentColor;stroke:none}
.merc{transform-box:fill-box;transform-origin:50% 100%;transform:scaleY(var(--r));transition:transform 1.2s cubic-bezier(.2,.8,.2,1)}
.liq{opacity:.55}
.liq4{fill:currentColor;stroke:none;opacity:calc(.12 + var(--r) * .45);transition:opacity 1.2s}
.liq4.lo{opacity:calc(.06 + var(--r) * .25)}
.wv{opacity:calc(.2 + var(--r) * .8);transition:opacity 1.2s}
.sun{fill:currentColor;fill-opacity:calc(.15 + var(--r) * .85);transition:fill-opacity 1.2s}
.ray{opacity:calc(.25 + var(--r) * .75);transition:opacity 1.2s}
.frost{opacity:calc(1 - var(--r) * .8);transition:opacity 1.2s}
.mv .wv{animation:heat 2.2s ease-in-out infinite}
.mv .wv:nth-of-type(2){animation-delay:.3s}.mv .wv:nth-of-type(3){animation-delay:.6s}
.mv .fl.fr{animation:nudge 1.3s ease-in-out infinite}
.mv .fl.fb{animation:nudge 1.3s ease-in-out infinite reverse}
.mv .ray{animation:spinr 8s linear infinite;transform-origin:8px 8px}
.name{grid-area:n;align-self:center;font-size:13px;font-weight:500;opacity:.82;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.hum{grid-area:h;align-self:center;display:inline-flex;align-items:center;gap:2px;font-size:12px;opacity:.7;font-variant-numeric:tabular-nums}
.hum .ico{width:12px;height:12px}
.hum:empty{display:none}
.val{grid-area:v;justify-self:start;display:flex;align-items:flex-start;font-size:clamp(26px,27cqh,44px);font-weight:600;letter-spacing:-.03em;line-height:1;font-variant-numeric:tabular-nums;white-space:nowrap;text-shadow:0 0 20px rgba(var(--rgb),.45),0 1px 2px rgba(0,0,0,.45);min-width:0}
.val .vd{font-size:.55em;margin-top:.08em;font-weight:500;opacity:.85;letter-spacing:0}
.val .vu{font-size:.5em;margin-top:.06em;font-weight:500;color:rgb(var(--rgb));margin-left:1px;transition:color 1.2s}
.sub{grid-area:s;display:flex;align-items:center;gap:6px;font-size:11.5px;margin-top:5px;white-space:nowrap;overflow:hidden;min-width:0;text-shadow:0 1px 3px #000,0 0 8px #111}
.tr{display:inline-flex;align-items:center;gap:2px;font-weight:600;color:rgb(var(--rgb));transition:color 1.2s;flex:none}
.tr .ar{width:13px;height:13px;stroke-width:2.4;transition:transform .5s cubic-bezier(.2,.8,.2,1)}
.tr.up .ar{transform:rotate(-40deg)}
.tr.dn .ar{transform:rotate(40deg)}
.tr.st{color:inherit;opacity:.75;font-weight:500}
.rng{opacity:.72;overflow:hidden;text-overflow:ellipsis}
.sep{opacity:.4}
/* background chart: right-hand area only, never behind the value or the trend */
.spark{position:absolute;right:0;bottom:0;width:62%;height:46%;overflow:visible;z-index:-2;pointer-events:none;opacity:.7;-webkit-mask-image:linear-gradient(90deg,transparent 0%,#000 38%);mask-image:linear-gradient(90deg,transparent 0%,#000 38%)}
.sl{fill:none;stroke:rgb(var(--rgb));stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 0 4px rgba(var(--rgb),.7));transition:stroke 1.2s}
.sdot{fill:rgb(var(--rgb));stroke:none}
/* The ping repaints the chart on every frame, so it plays three times per new reading and then rests. */
.sdot2{fill:rgba(var(--rgb),.5);transform-box:fill-box;transform-origin:center;opacity:0}
.sdot2.go{animation:ping 2.4s ease-out 3 both}
.draw .sl{stroke-dasharray:1;stroke-dashoffset:1;animation:draw 1.6s cubic-bezier(.4,0,.2,1) forwards}
.draw .sa,.draw .sdot{animation:fadein 1.2s .5s both}
.draw .sdot2.go{animation-delay:1.7s}
/* sparkline in its own slot (row layout) */
.mini{display:none;grid-area:m;align-self:center;width:100%;height:28px;overflow:visible;pointer-events:none}
.mini .sl{stroke-width:1.7;filter:none}
.mini.draw .sl{stroke-dasharray:none;stroke-dashoffset:0;animation:fadein .8s both}
/* daily thermometer (3+ rows) */
.day{grid-area:d;display:none;margin-top:10px;min-width:0}
.dtrack{position:relative;height:6px;border-radius:3px;background:rgba(255,255,255,.08)}
.dfill{position:absolute;top:0;bottom:0;border-radius:3px;transition:left .9s cubic-bezier(.2,.8,.2,1),width .9s cubic-bezier(.2,.8,.2,1)}
.dmark{position:absolute;top:50%;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:#fff;box-shadow:0 0 0 3px rgba(var(--rgb),.55),0 0 10px rgba(var(--rgb),.8);transition:left .9s cubic-bezier(.2,.8,.2,1)}
.dlab{display:flex;justify-content:space-between;gap:8px;margin-top:6px;font-size:11px;opacity:.7;white-space:nowrap;font-variant-numeric:tabular-nums}
.dlab b{font-weight:600;opacity:1}
@container (max-width:230px){.dlab .tm{display:none}}
/* big */
.isbig .fg{grid-template-rows:30px 1fr auto auto auto;grid-template-areas:"b n h" ". . ." "v v v" "s s s" "d d d";padding:12px 14px}
.isbig .day{display:block}
.isbig .val{font-size:clamp(40px,24cqh,72px)}
.isbig .sub{font-size:12.5px}
.isbig .spark{height:44%;bottom:54px;width:58%}
/* row (1 row): name and trend | sparkline | value */
/* without sparkline (default): full width for name, trend and value */
.isrow .fg{grid-template-rows:1fr 1fr;grid-template-columns:30px minmax(0,1fr) auto;grid-template-areas:"b n v" "b s v";padding:0 12px;row-gap:1px}
.isrow .badge{align-self:center}
.isrow .name{align-self:end;font-size:13px}
.isrow .sub{align-self:start;margin-top:0;font-size:11px}
.isrow .val{align-self:center;font-size:21px;font-weight:600;padding-left:4px}
.isrow .hum,.isrow .rng,.isrow .sep{display:none}
.isrow.dead .rng,.isrow.dead .sep{display:inline}
.nov .vu,.nov .vd{display:none}
.isrow.nov .val{display:none}
.isrow.nov .fg{grid-template-areas:"b n n" "b s s"}
.isrow.nov .mini{display:none}
.isrow .spark{display:none}
.isrow.dead .mini{opacity:.35}
.isrow .parts{display:none}
/* with enough room (300 px or more), the sparkline gets its own slot */
@container (min-width:300px){.isrow .fg{grid-template-columns:30px minmax(0,1fr) minmax(56px,28%) auto;grid-template-areas:"b n m v" "b s m v"}.isrow .mini{display:block}.isrow.nov .fg{grid-template-areas:"b n n n" "b s s s"}.isrow.nov .mini{display:none}}
/* very narrow cards: less padding and a slightly smaller value so the name fits */
@container (max-width:200px){.isrow .fg{padding:0 9px;column-gap:7px}.isrow .badge{width:26px;height:26px}.isrow .fg{grid-template-columns:26px minmax(0,1fr) auto}.isrow .val{font-size:19px;padding-left:2px}.isrow .badge .ico{width:16px;height:16px}}
@container (max-width:178px){.isrow .fg{padding:0 8px;column-gap:6px}.isrow .name{font-size:12.5px}.isrow .val{font-size:18px;padding-left:0}.isrow .sub{font-size:10.5px}}
@container (max-width:210px){.rng,.sep{display:none}.spark{width:52%}}
@container (max-width:150px){.hum{display:none}}
.dead .val,.dead .badge,.dead .name{opacity:.55}
.dead .sub{opacity:.85}
/* ---------- light theme ---------- */
ha-card.lt{background:#fff;border-color:rgba(15,23,42,.08);color:#1b1f2a;box-shadow:var(--ha-card-box-shadow,0 1px 3px rgba(15,23,42,.06))}
ha-card.lt.mv{border-color:rgba(var(--rgb),.35)}
.lt .bg{background:linear-gradient(155deg,#ffffff 0%,#f2f4f8 100%)}
.lt .glow{opacity:calc(var(--k) * .55)}
.lt .parts i{box-shadow:0 0 5px rgba(var(--rgb),.6)}
.lt .badge{background:rgba(var(--rgb),.16);color:var(--acc)}
.lt .name{opacity:.78}
.lt .val{text-shadow:0 0 18px rgba(var(--rgb),.3)}
.lt .val .vu,.lt .tr{color:var(--acc)}
.lt .tr.st{color:inherit}
.lt .sub{text-shadow:none}
.lt .spark{opacity:.85}
.lt .mini .sl{stroke:var(--acc)}
.lt .dtrack{background:rgba(15,23,42,.07)}
.lt .dmark{box-shadow:0 0 0 3px rgba(var(--rgb),.6),0 1px 4px rgba(15,23,42,.3)}
.paused *,.paused{animation-play-state:paused !important}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none !important;transition:none !important}}
@keyframes rise{0%{transform:translateY(0);opacity:0}15%{opacity:1}85%{opacity:.7}100%{transform:translateY(-130cqh);opacity:0}}
@keyframes fall{0%{transform:translateY(0);opacity:0}15%{opacity:1}85%{opacity:.7}100%{transform:translateY(130cqh);opacity:0}}
@keyframes breathe{50%{transform:scale(1.08) translate(-2%,2%)}}
@keyframes draw{to{stroke-dashoffset:0}}
@keyframes fadein{from{opacity:0}}
@keyframes heat{0%,100%{transform:translateY(0)}50%{transform:translateY(-1.2px)}}
@keyframes nudge{0%,100%{transform:translateX(-.6px)}50%{transform:translateX(.9px)}}
@keyframes spinr{to{transform:rotate(360deg)}}
@keyframes ping{0%{transform:scale(1);opacity:.9}100%{transform:scale(3.2);opacity:0}}
`;

/* =====================================================================
 * Card
 * ===================================================================== */
class TemperatureWowCard extends HTMLElement {
  constructor() { super(); this._uid = ++TWC_UID; this._visible = true; this._ser = null; }
  static getStubConfig(hass) {
    const st = hass?.states || {};
    const e = Object.keys(st).find((id) => id.startsWith("sensor.") && st[id].attributes?.device_class === "temperature");
    return { entity: e || "sensor.temperature" };
  }
  static getConfigElement() { return document.createElement("temperature-wow-editor"); }
  setConfig(c) {
    if (!c || !c.entity) throw new Error(T(WI.lang(this._hass, c), "err_entity"));
    const prev = this._config?.entity;
    this._config = { kind: "auto", layout: "auto", animations: true, tap_action: "fullscreen", default_range: "24h", ...c };
    this._config.animations = globalThis.__wowSettings.anim(this, c); // card > device > home > default
    if (prev && prev !== c.entity) { this._ser = null; this._fetchedAt = 0; }
    this._build();
    if (this._hass) { this._update(); if (!this._fetchedAt) this._fetch(); }
  }
  /* _lang: number and date locale · _tl: UI string language · _t(): translate */
  get _lang() { return WI.fmtLang(this._hass, this._config); }
  get _tl() { return WI.lang(this._hass, this._config); }
  _t(k, v) { return T(this._tl, k, v); }
  get _rowsDef() { const L = this._config?.layout; return L === "row" ? 1 : L === "big" ? 3 : 2; }
  getCardSize() { return this._rowsDef; }
  getGridOptions() { return { columns: 6, rows: this._rowsDef, min_columns: 3, min_rows: 1 }; }
  getLayoutOptions() { return { grid_columns: 2, grid_rows: this._rowsDef }; }

  set hass(h) {
    globalThis.__wowSettings.hass(h);
    const old = this._hass;
    this._hass = h;
    if (!this._card) this._build();
    this._theme();
    const ids = [this._config.entity, this._config.humidity_entity].filter(Boolean);
    const lc = this._ul !== this._tl;
    if (lc) { this._ul = this._tl; this._subH = null; }
    if (!old || lc || ids.some((id) => old.states[id] !== h.states[id])) this._update();
    if (!this._fetchedAt && this.isConnected) this._fetch();
    if (this._dlg) this._dlg.refresh();
  }
  connectedCallback() {
    this._io = new IntersectionObserver((en) => { this._visible = en[0].isIntersecting; this._pause(); });
    this._io.observe(this);
    this._onVis = () => { this._pause(); if (!document.hidden && Date.now() - (this._fetchedAt || 0) > 10 * MIN) this._fetch(); };
    document.addEventListener("visibilitychange", this._onVis);
    try { this._mq = window.matchMedia("(prefers-color-scheme: dark)"); this._onMq = () => this._theme(); this._mq.addEventListener("change", this._onMq); } catch (e) { /* matchMedia not available */ }
    // Trend and relative time are recomputed every minute even if the sensor does not update.
    this._tick = setInterval(() => { if (!document.hidden) this._update(); }, MIN);
    this._refT = setInterval(() => { if (!document.hidden) this._fetch(); }, 20 * MIN);
    if (this._card) this._observe();
    if (this._hass && !this._fetchedAt) this._fetch();
  }
  disconnectedCallback() {
    this._io?.disconnect(); this._ro?.disconnect();
    document.removeEventListener("visibilitychange", this._onVis);
    try { this._mq?.removeEventListener("change", this._onMq); } catch (e) { /* matchMedia not available */ }
    clearInterval(this._tick); clearInterval(this._refT);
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
    const parts = Array.from({ length: 9 }, () => `<i style="left:${(6 + Math.random() * 88).toFixed(1)}%;animation-delay:${(-Math.random() * 6).toFixed(2)}s;width:${(2 + Math.random() * 2).toFixed(1)}px;height:${(2 + Math.random() * 2).toFixed(1)}px"></i>`).join("");
    this.shadowRoot.innerHTML = `<style>${CSS}</style>
<ha-card tabindex="0" role="button">
  <div class="bg"></div><div class="glow"></div><div class="parts">${parts}</div><svg class="spark" aria-hidden="true"></svg>
  <div class="fg">
    <div class="badge">${iconSvg("thermo")}</div><div class="name"></div><div class="hum"></div>
    <svg class="mini" aria-hidden="true"></svg>
    <div class="val"><span class="vi">–</span><span class="vd"></span><span class="vu">°</span></div>
    <div class="sub"></div>
    <div class="day"><div class="dtrack"><i class="dfill"></i><i class="dmark"></i></div><div class="dlab"><span class="dlo"></span><span class="dhi"></span></div></div>
  </div>
</ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._card = $("ha-card");
    this._iconK = "thermo";
    this._subH = null;
    this._el = { badge: $(".badge"), name: $(".name"), hum: $(".hum"), vi: $(".vi"), vd: $(".vd"), vu: $(".vu"), sub: $(".sub"), spark: $(".spark"), mini: $(".mini"), dfill: $(".dfill"), dmark: $(".dmark"), dlo: $(".dlo"), dhi: $(".dhi") };
    this._card.addEventListener("click", () => this._onTap());
    this._card.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); this._onTap(); } });
    this._dark = undefined;
    this._theme();
    this._observe();
  }
  _observe() {
    this._ro?.disconnect();
    this._ro = new ResizeObserver(() => {
      const h = this._card.clientHeight, w = this._card.clientWidth, L = this._config.layout;
      const f = L === "row" ? "r" : L === "compact" ? "c" : L === "big" ? "b" : h < 96 ? "r" : h >= 170 ? "b" : "c";
      this._card.classList.toggle("isrow", f === "r");
      this._card.classList.toggle("isbig", f === "b");
      if ((w && w !== this._lw) || (h && h !== this._lh) || f !== this._lf) { this._lw = w; this._lh = h; this._lf = f; this._renderSpark(false); }
    });
    this._ro.observe(this._card);
  }

  /* ---------- state ---------- */
  state() {
    const c = this._config, h = this._hass, st = h?.states[c.entity], lang = this._lang;
    if (!st) return { missing: true, lang, name: c.name ?? c.entity };
    const a = st.attributes || {}, unavail = BAD.includes(st.state);
    const unit = a.unit_of_measurement || "°C", isF = /F/.test(unit);
    const v = unavail ? null : num(st.state);
    const vc = v === null ? null : isF ? ((v - 32) * 5) / 9 : v;
    const name = c.name ?? a.friendly_name ?? c.entity;
    const kk = c.kind && c.kind !== "auto" && KINDS[c.kind] ? c.kind : guessKind(c.entity, name, vc);
    const K = { ...KINDS[kk] };
    if (num(c.min) !== null) K.min = num(c.min);
    if (num(c.max) !== null) K.max = num(c.max);
    const dec = num(c.decimals) ?? 1;
    const now = Date.now();
    const ser = this._ser;
    const rate = ser ? trendOf(ser, now) : null;
    const rateC = rate === null ? null : isF ? (rate * 5) / 9 : rate;
    const dir = rateC === null ? null : rateC > K.rate ? "up" : rateC < -K.rate ? "dn" : "st";
    // today: min and max since midnight
    let today = null;
    if (ser) { const sod = startOfDay(now); today = extremes(segsOf(ser, sod, now)); }
    if (today && v !== null) { if (!today.lo || v < today.lo.v) today.lo = { v, t: now }; if (!today.hi || v > today.hi.v) today.hi = { v, t: now }; }
    let yday = null;
    if (ser && v !== null) { const y = meanOver(ser, now - DAY - 15 * MIN, now - DAY + 5 * MIN); if (y !== null) yday = v - y; }
    const hum = c.humidity_entity ? num(h.states[c.humidity_entity]?.state) : null;
    const rgb = unavail || vc === null ? "148,163,184" : stopRgb(K.stops, vc);
    const icon = c.icon_style && c.icon_style !== "auto" && ICONS[c.icon_style] ? c.icon_style : guessIcon(c.entity, name, kk);
    return { st, lang, tl: this._tl, unavail, v, vc, unit, isF, name, kk, K, icon, dec, rate, dir, today, yday, hum, rgb, zone: vc === null ? null : zoneOf(K, vc), since: Date.parse(st.last_changed) || now };
  }
  _trendHtml(S, long) {
    if (!S.dir) return "";
    const lang = S.lang;
    if (S.dir === "st") return `<span class="tr st">${ARROW}${this._t("stable")}</span>`;
    return `<span class="tr ${S.dir}">${ARROW}${fsign(S.rate, 1, lang)}°/h</span>`;
  }

  _update() {
    if (!this._hass || !this._card) return;
    const c = this._config, e = this._el, S = this.state();
    if (S.missing) { e.name.textContent = S.name; e.sub.innerHTML = '<span class="rng"></span>'; e.sub.firstChild.textContent = this._t("not_found", { id: c.entity }); this._subH = null; this._card.classList.add("dead"); return; }
    const lang = S.lang;
    if (S.v !== null) this._liveAdd(S.v);
    this._card.style.setProperty("--rgb", S.rgb);
    this._card.style.setProperty("--r", S.vc === null ? "0.05" : Math.max(0.06, ratioOf(S.K, S.vc)).toFixed(3));
    const moving = S.dir === "up" || S.dir === "dn";
    this._card.classList.toggle("mv", moving);
    this._card.classList.toggle("down", S.dir === "dn");
    this._card.classList.toggle("dead", S.unavail);
    this._card.classList.toggle("nov", S.v === null);
    this._card.style.setProperty("--k", S.unavail ? "0.06" : moving ? "0.55" : "0.3");
    this._card.style.setProperty("--pk", moving ? "0.85" : "0");
    const speed = moving ? clamp(6 / (Math.abs(S.rate) / S.K.rate), 2.4, 7) : 6;
    this._card.style.setProperty("--spd", `${speed.toFixed(1)}s`);
    if (S.icon !== this._iconK) { this._iconK = S.icon; e.badge.innerHTML = iconSvg(S.icon); }
    e.name.textContent = S.name;
    e.hum.innerHTML = S.hum !== null ? `${DROP}${fnum(S.hum, 0, lang)}%` : "";
    // value
    const s = S.v === null ? "–" : fnum(S.v, S.dec, lang), i = s.search(/[,.]\d+$/);
    e.vi.textContent = i < 0 ? s : s.slice(0, i);
    e.vd.textContent = i < 0 ? "" : s.slice(i);
    e.vu.textContent = S.isF ? "°F" : "°";
    // bottom line
    let sub;
    if (S.unavail) sub = `<span class="tr st">${OFFLINE}${this._t("no_signal")}</span><span class="sep">·</span><span class="rng">${fAgo(Date.now() - S.since, this._tl)}</span>`;
    else {
      const tr = this._trendHtml(S);
      const rng = S.today?.lo && S.today?.hi && S.today.hi.v - S.today.lo.v >= 0.1 ? this._t("today_rng", { lo: fnum(S.today.lo.v, 1, lang), hi: fnum(S.today.hi.v, 1, lang) }) : this._t(`z_${S.zone}`);
      sub = tr ? `${tr}<span class="sep">·</span><span class="rng">${rng}</span>` : `<span class="rng">${this._t(`z_${S.zone}`)}</span>`;
    }
    if (sub !== this._subH) { this._subH = sub; e.sub.innerHTML = sub; }
    // daily thermometer
    if (S.today?.lo && S.today?.hi) {
      const K = S.K, toC = (x) => (S.isF ? ((x - 32) * 5) / 9 : x);
      let lo = toC(S.today.lo.v), hi = toC(S.today.hi.v);
      // local scale: today's range plus a margin, so small variations remain visible
      const pad = Math.max(1, (hi - lo) * 0.25), a = lo - pad, b = hi + pad, P = (x) => (((x - a) / (b - a)) * 100).toFixed(2);
      const g = [lo, (lo + hi) / 2, hi].map((x) => `rgb(${stopRgb(K.stops, x)})`).join(",");
      e.dfill.style.left = `${P(lo)}%`; e.dfill.style.width = `${Math.max(1, P(hi) - P(lo))}%`;
      e.dfill.style.background = `linear-gradient(90deg,${g})`;
      e.dmark.style.left = `${P(S.vc ?? lo)}%`;
      e.dlo.innerHTML = `${this._t("min_s")} <b>${fnum(S.today.lo.v, 1, lang)}°</b><span class="tm"> · ${fTime(S.today.lo.t, lang)}</span>`;
      e.dhi.innerHTML = `${this._t("max_s")} <b>${fnum(S.today.hi.v, 1, lang)}°</b><span class="tm"> · ${fTime(S.today.hi.t, lang)}</span>`;
    }
    const st = this._hass.states[c.entity], reading = String(st?.last_updated || st?.state);
    if (reading !== this._reading || Date.now() - (this._sparkAt || 0) > 60e3) { this._reading = reading; this._renderSpark(false); }
  }

  /* ---------- card history ---------- */
  _liveAdd(v) {
    if (!this._ser) return;
    const l = this._ser[this._ser.length - 1];
    if (!l || l[1] !== v) this._ser.push([Date.now(), v]);
    while (this._ser.length > 2 && this._ser[1][0] < Date.now() - 26 * HR) this._ser.shift();
  }
  async _fetch() {
    if (!this._hass || this._fetching || !this.isConnected || !this._hass.states[this._config.entity]) return;
    this._fetching = true;
    try {
      const now = Date.now(), t0 = Math.min(now - 25 * HR, startOfDay(now));
      const r = await fetchSer(this._hass, [this._config.entity], t0, now);
      this._ser = r[this._config.entity];
      this._fetchedAt = now;
      [this._el.spark, this._el.mini].forEach((s) => { delete s.dataset.drawn; });
      this._update();
      this._renderSpark(true);
    } catch (e) { console.warn("temperature-wow-card: history not available", e); this._fetchedAt = Date.now(); }
    this._fetching = false;
  }
  /* Draws the 24 h chart as a background (2-3 rows) or in its own slot (1 row). */
  _renderSpark(anim) {
    if (!this._ser || !this._el) return;
    this._sparkAt = Date.now();
    this._drawSpark(this._el.spark, anim, false);
    this._drawSpark(this._el.mini, anim, true);
  }
  _drawSpark(svg, anim, mini) {
    const now = Date.now(), t0 = now - 24 * HR;
    const W = svg.clientWidth || svg.getBoundingClientRect().width, H = svg.clientHeight || svg.getBoundingClientRect().height;
    if (W < 20 || H < 10) return;
    const n = clamp(Math.round(W / (mini ? 4 : 5)), mini ? 16 : 24, 96), bs = binsOf(segsOf(this._ser, t0, now), t0, now, n);
    const vals = bs.map((b) => b.v).filter((v) => v !== null);
    if (vals.length < 2) { svg.innerHTML = ""; return; }
    let lo = Math.min(...vals), hi = Math.max(...vals);
    if (hi - lo < 1.5) { const m = (hi + lo) / 2; lo = m - 0.75; hi = m + 0.75; }
    const top = mini ? 3 : 6, X = (i) => (i / (n - 1)) * (W - (mini ? 4 : 0)), Y = (v) => top + (1 - (v - lo) / (hi - lo)) * (H - top - (mini ? 3 : 6));
    const pts = bs.map((b, i) => [X(i), b.v === null ? null : Y(b.v)]), gid = `t${this._uid}${mini ? "m" : ""}`;
    let s = `<defs><linearGradient id="${gid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" style="stop-color:rgba(var(--rgb),${mini ? 0.28 : 0.38})"/><stop offset="1" style="stop-color:rgba(var(--rgb),0)"/></linearGradient></defs>`;
    let last = null;
    runs(pts).forEach((r) => {
      if (r.length < 2) return;
      const d = monoPath(r);
      s += `<path class="sa" d="${d} L${f1(r[r.length - 1][0])} ${H} L${f1(r[0][0])} ${H}Z" fill="url(#${gid})"/><path class="sl" d="${d}" pathLength="1"/>`;
      last = r[r.length - 1];
    });
    const endX = W - (mini ? 4 : 0);
    // Ping on the first draw and whenever a new reading arrives.
    const go = anim || svg.dataset.ping !== this._reading;
    svg.dataset.ping = this._reading;
    if (last && Math.abs(last[0] - endX) < 2) s += `<circle class="sdot2${go && this._config.animations !== false ? " go" : ""}" cx="${f1(last[0] - (mini ? 0 : 1.5))}" cy="${f1(last[1])}" r="2.6"/><circle class="sdot" cx="${f1(last[0] - (mini ? 0 : 1.5))}" cy="${f1(last[1])}" r="2.6"/>`;
    svg.setAttribute("viewBox", `0 0 ${f1(W)} ${f1(H)}`);
    svg.innerHTML = s;
    if ((anim || !svg.dataset.drawn) && this._config.animations !== false) { svg.dataset.drawn = "1"; svg.classList.remove("draw"); void svg.getBoundingClientRect(); svg.classList.add("draw"); }
  }

  _onTap() {
    const ta = this._config.tap_action;
    if (ta === "none") return;
    if (ta === "more-info" || !this._hass?.states[this._config.entity]) {
      this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: this._config.entity } }));
      return;
    }
    if (this._dlg) return;
    const d = document.createElement("temperature-wow-dialog");
    this._dlg = d;
    d.addEventListener("twc-closed", () => { this._dlg = null; this._pause(); });
    document.body.appendChild(d);
    this._pause();
    d.open(this, this._card.getBoundingClientRect());
  }
}
/* =====================================================================
 * Full-screen view
 * ===================================================================== */
/* Labels: rg_<key> in the table (the hour ranges read the same in every language); long names r_<key>_long. */
const RANGES = {
  "6h": { ms: 6 * HR, n: 72 },
  "24h": { ms: 24 * HR, n: 144 },
  "3d": { ms: 3 * DAY, n: 144, days: true },
  "7d": { ms: 7 * DAY, n: 168, days: true },
};
const rgLabel = (lg, k) => (k.endsWith("h") ? k.replace("h", " h") : T(lg, `rg_${k}`));

const DLG_CSS = `
:host{position:fixed;inset:0;z-index:10000;display:block}
.ov{position:absolute;inset:0;background:#0a0c11;color:#fff;font-family:var(--ha-font-family-body,var(--primary-font-family,Roboto,-apple-system,"Segoe UI",sans-serif));-webkit-font-smoothing:antialiased;overflow:hidden}
.ov.closing{pointer-events:none}
.aur{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.aur i{position:absolute;border-radius:50%;filter:blur(80px);opacity:.3;animation:float 18s ease-in-out infinite alternate;transition:background 1.2s}
.aur i:nth-child(1){width:70vmax;height:70vmax;left:-25vmax;top:-35vmax;background:rgb(var(--rgb))}
.aur i:nth-child(2){width:55vmax;height:55vmax;right:-28vmax;top:15vh;background:rgb(var(--rgb2));animation-duration:23s;opacity:.2}
.aur i:nth-child(3){width:45vmax;height:45vmax;left:15vw;bottom:-32vmax;background:rgb(var(--rgb));opacity:.12;animation-duration:27s}
.ov.isdead .aur i{opacity:.08}
.grid{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.025) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.025) 1px,transparent 1px);background-size:32px 32px;mask-image:linear-gradient(180deg,#000,transparent 70%);-webkit-mask-image:linear-gradient(180deg,#000,transparent 70%)}
.scroll{position:absolute;inset:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.in{max-width:820px;margin:0 auto;padding:calc(env(safe-area-inset-top,0px) + 14px) 16px calc(env(safe-area-inset-bottom,0px) + 30px);box-sizing:border-box;animation:fadein .5s .12s both}
.top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.nm{font-size:20px;font-weight:500}
.dt{font-size:13px;opacity:.65;margin-top:2px}
.x{all:unset;cursor:pointer;width:38px;height:38px;border-radius:50%;background:rgba(255,255,255,.1);display:grid;place-items:center;flex:none;transition:transform .2s,background .2s}
.x:hover{background:rgba(255,255,255,.18)}.x:active{transform:scale(.9)}.x:focus-visible{outline:2px solid rgb(var(--rgb));outline-offset:2px}
.x svg{width:20px;height:20px}
.hero{display:flex;flex-direction:column;align-items:center;margin:18px 0 6px;text-align:center}
.big{display:flex;align-items:flex-start;font-size:clamp(76px,22vw,124px);font-weight:300;letter-spacing:-.045em;line-height:.95;font-variant-numeric:tabular-nums;text-shadow:0 0 40px rgba(var(--rgb),.55)}
.big .vd{font-size:.42em;margin-top:.12em;font-weight:400;opacity:.85;letter-spacing:-.01em}
.big .vu{font-size:.36em;margin-top:.12em;font-weight:400;color:rgb(var(--rgb));transition:color 1.2s}
.chipsx{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:14px}
.pill{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:999px;background:rgba(255,255,255,.08);font-size:13px;font-weight:500;font-variant-numeric:tabular-nums}
.pill.c{background:rgba(var(--rgb),.16);color:rgb(var(--rgb));font-weight:600}
.pill .ico{width:14px;height:14px}
.pill .ar{stroke-width:2.4;transition:transform .5s}
.pill.up .ar{transform:rotate(-40deg)}.pill.dn .ar{transform:rotate(40deg)}
/* scale */
.scale{width:100%;max-width:560px;margin:26px auto 4px;position:relative;padding-bottom:22px}
.strk{position:relative;height:10px;border-radius:5px;opacity:.9}
.stoday{position:absolute;top:-5px;bottom:-5px;border-radius:9px;border:2px solid rgba(255,255,255,.85);box-sizing:border-box;transition:left .9s cubic-bezier(.2,.8,.2,1),width .9s cubic-bezier(.2,.8,.2,1)}
.snow{position:absolute;top:50%;width:20px;height:20px;margin:-10px 0 0 -10px;border-radius:50%;background:#fff;box-shadow:0 0 0 4px rgba(var(--rgb),.6),0 0 18px rgba(var(--rgb),.9);transition:left .9s cubic-bezier(.2,.8,.2,1)}
.szones{position:absolute;left:0;right:0;top:20px;height:16px;font-size:11px}
.szones span{position:absolute;transform:translateX(-50%);white-space:nowrap;opacity:.55}
.szones span.on{opacity:1;font-weight:600;color:rgb(var(--rgb))}
.slegend{font-size:11.5px;opacity:.6;margin-top:4px}
.rgs{position:sticky;top:0;z-index:3;display:flex;gap:6px;padding:10px 16px;margin:14px -16px 0;-webkit-backdrop-filter:blur(18px) saturate(1.3);backdrop-filter:blur(18px) saturate(1.3);background:rgba(10,12,17,.82)}
.rg{all:unset;cursor:pointer;flex:1;text-align:center;padding:8px 0;border-radius:999px;background:rgba(255,255,255,.07);font-size:13.5px;font-weight:500;transition:background .3s,color .3s,transform .2s;-webkit-tap-highlight-color:transparent}
.rg:active{transform:scale(.95)}
.rg:focus-visible{outline:2px solid rgb(var(--rgb));outline-offset:2px}
.rg.on{background:rgb(var(--rgb));color:var(--on,#0b0d12);box-shadow:0 0 20px rgba(var(--rgb),.45)}
.panel{margin-top:14px;min-height:60vh}
.card{background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.085);border-radius:20px;padding:14px 16px;margin-bottom:12px;-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px)}
.card h3{margin:0 0 10px;font-size:11.5px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;opacity:.6;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.leg{margin-left:auto;display:flex;gap:10px;text-transform:none;letter-spacing:0;font-weight:500;opacity:1;font-size:11.5px;flex-wrap:wrap}
.leg span{display:flex;align-items:center;gap:4px;opacity:.85}
.leg b{display:inline-block;width:12px;height:3px;border-radius:2px}
.leg b.dash{background:repeating-linear-gradient(90deg,#fff 0 3px,transparent 3px 5px) !important;opacity:.6}
.leg b.blk{height:9px;width:9px;border-radius:3px;opacity:.5}
.enter .card{animation:upin .6s cubic-bezier(.2,.8,.2,1) both}
.enter .card:nth-child(2){animation-delay:.07s}.enter .card:nth-child(3){animation-delay:.14s}.enter .card:nth-child(4){animation-delay:.21s}
.ins{font-size:15.5px;line-height:1.55;opacity:.95}
.ins b{font-weight:600;color:rgb(var(--rgb))}
.ins .w{color:rgb(251,146,60)}.ins .c{color:rgb(56,189,248)}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}
.st{background:rgba(255,255,255,.06);border-radius:14px;padding:10px 12px;min-width:0;position:relative;overflow:hidden}
.st::after{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:rgb(var(--rgb));opacity:.75}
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
.enter .area,.enter .band,.enter .yd{animation:fadein 1.2s .35s both}
.enter .bar{animation:growb .8s cubic-bezier(.2,.8,.2,1) both;transform-box:fill-box;transform-origin:center}
.bar{transition:opacity .2s}
.chart.hov .bar{opacity:.4}.chart.hov .bar.hl{opacity:1}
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
.ov.lt .aur i:nth-child(2){opacity:.13}
.ov.lt .grid{background-image:linear-gradient(rgba(15,23,42,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(15,23,42,.035) 1px,transparent 1px)}
.lt .x{background:rgba(15,23,42,.06)}
.lt .x:hover{background:rgba(15,23,42,.1)}
.lt .big{text-shadow:0 0 34px rgba(var(--rgb),.3)}
.lt .big .vu,.lt .pill.c,.lt .szones span.on,.lt .ins b{color:var(--acc)}
.lt .pill{background:rgba(255,255,255,.75);box-shadow:0 1px 2px rgba(15,23,42,.06)}
.lt .pill.c{background:rgba(var(--rgb),.16);box-shadow:none}
.lt .stoday{border-color:rgba(15,23,42,.7)}
.lt .snow{box-shadow:0 0 0 4px rgba(var(--rgb),.65),0 2px 8px rgba(15,23,42,.3)}
.lt .rgs{background:rgba(243,245,249,.85)}
.lt .rg{background:rgba(15,23,42,.06)}
.lt .rg.on{background:rgb(var(--rgb));color:var(--on,#0b0d12);box-shadow:0 4px 16px rgba(var(--rgb),.35)}
.lt .card{background:rgba(255,255,255,.72);border-color:rgba(15,23,42,.07);box-shadow:0 1px 3px rgba(15,23,42,.05)}
.lt .ins .w{color:rgb(194,90,20)}.lt .ins .c{color:rgb(3,105,161)}
.lt .st{background:rgba(15,23,42,.04)}
.lt .chart text{fill:#1b1f2a}
.lt .cur{stroke:rgba(15,23,42,.45)}
.lt .cd{stroke:#f3f5f9}
.lt .leg b.dash{background:repeating-linear-gradient(90deg,#1b1f2a 0 3px,transparent 3px 5px) !important;opacity:.5}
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
let TWC_GID = 0;

class TemperatureWowDialog extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: "open" }); this._tok = 0; }
  get lang() { return this.S.lang; }
  _t(k, v) { return this._card._t(k, v); }
  get ink() { return this._lt ? "15,23,42" : "255,255,255"; }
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
    <div class="hero">
      <div class="big"><span class="vi"></span><span class="vd"></span><span class="vu"></span></div>
      <div class="chipsx"></div>
      <div class="scale"><div class="strk"><i class="stoday"></i><i class="snow"></i></div><div class="szones"></div></div>
      <div class="slegend"></div>
    </div>
    <nav class="rgs">${Object.keys(RANGES).map((k) => `<button class="rg" data-r="${k}">${rgLabel(card._tl, k)}</button>`).join("")}</nav>
    <div class="panel"></div>
    <div class="foot"><span class="upd"></span><button class="btn mi">${this._t("more_info")}</button></div>
  </div></div>
</div>`;
    const $ = (s) => r.querySelector(s);
    this._el = { ov: $(".ov"), scroll: $(".scroll"), panel: $(".panel"), nm: $(".nm"), dt: $(".dt"), vi: $(".big .vi"), vd: $(".big .vd"), vu: $(".big .vu"), chips: $(".chipsx"), strk: $(".strk"), stoday: $(".stoday"), snow: $(".snow"), szones: $(".szones"), slegend: $(".slegend"), rgs: [...r.querySelectorAll(".rg")], nav: $(".rgs"), upd: $(".upd") };
    $(".x").addEventListener("click", () => this.close());
    globalThis.__wowSwipe?.($(".ov"), $(".scroll"), () => this.close());
    $(".mi").addEventListener("click", () => { card.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: c.entity } })); this.close(); });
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
    this._head();
    this.setRange(this._r, true);
    setTimeout(() => $(".x")?.focus({ preventScroll: true }), 60);
    if (rect && c.animations !== false && this._el.ov.animate) {
      const W = window.innerWidth, H = window.innerHeight;
      this._from = `inset(${Math.max(0, rect.top)}px ${Math.max(0, W - rect.right)}px ${Math.max(0, H - rect.bottom)}px ${Math.max(0, rect.left)}px round 14px)`;
      this._el.ov.animate([{ clipPath: this._from }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }], { duration: 520, easing: "cubic-bezier(.2,.85,.25,1)" });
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
      this.dispatchEvent(new CustomEvent("twc-closed"));
      try { this._card?._card?.focus({ preventScroll: true }); } catch (e) { /* focus not possible */ }
    };
    if (instant || !this._from || !this._el.ov.animate) return done();
    this._el.ov.classList.add("closing");
    const rect = this._card?._card?.getBoundingClientRect();
    let to = this._from;
    if (rect && rect.width) { const W = window.innerWidth, H = window.innerHeight; to = `inset(${Math.max(0, rect.top)}px ${Math.max(0, W - rect.right)}px ${Math.max(0, H - rect.bottom)}px ${Math.max(0, rect.left)}px round 14px)`; }
    const a = this._el.ov.animate([{ clipPath: "inset(0px 0px 0px 0px round 0px)", opacity: 1 }, { clipPath: to, opacity: 0.4 }], { duration: 360, easing: "cubic-bezier(.4,0,.6,1)", fill: "forwards" });
    a.onfinish = done;
  }
  refresh() {
    if (!this._card || this._closing) return;
    this.S = this._card.state();
    this._head();
  }

  _head() {
    const S = this.S, lang = this.lang, e = this._el;
    if (S.missing) return;
    const K = S.K;
    e.ov.style.setProperty("--rgb", S.rgb);
    // second background colour: slightly higher on the scale, adds depth while staying on the palette
    e.ov.style.setProperty("--rgb2", S.vc === null ? S.rgb : stopRgb(K.stops, S.vc + (K.max - K.min) * 0.18));
    e.ov.classList.toggle("isdead", S.unavail);
    // active button text: dark on light colours, white on dark ones
    const [cr, cg, cb] = S.rgb.split(",").map(Number);
    e.ov.style.setProperty("--on", 0.2126 * cr + 0.7152 * cg + 0.0722 * cb > 150 ? "#0b0d12" : "#fff");
    e.nm.textContent = S.name;
    e.dt.textContent = `${this._t(`k_${S.kk}`)} · ${new Date().toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" })}`;
    e.upd.textContent = S.unavail ? this._t("since", { t: fTime(S.since, lang) }) : this._t("last_change", { a: fAgo(Date.now() - S.since, S.tl) });
    const s = S.v === null ? "–" : fnum(S.v, S.dec, lang), i = s.search(/[,.]\d+$/);
    e.vi.textContent = i < 0 ? s : s.slice(0, i);
    e.vd.textContent = i < 0 ? "" : s.slice(i);
    e.vu.textContent = S.isF ? "°F" : "°";
    // pills
    const chips = [];
    if (S.unavail) chips.push(`<span class="pill c">${OFFLINE}${this._t("no_signal_ago", { a: fAgo(Date.now() - S.since, S.tl) })}</span>`);
    else if (S.zone) chips.push(`<span class="pill c">${this._t(`z_${S.zone}`)}</span>`);
    if (S.dir) chips.push(`<span class="pill ${S.dir}">${ARROW}${S.dir === "st" ? this._t("stable") : `${this._t(S.dir === "up" ? "rising" : "falling")} ${fsign(S.rate, 1, lang)}°/h`}</span>`);
    if (S.yday !== null) chips.push(`<span class="pill">${Math.abs(S.yday) < 0.2 ? this._t("same_yday") : this._t("vs_yday", { d: fsign(S.yday, 1, lang) })}</span>`);
    if (S.hum !== null) chips.push(`<span class="pill">${DROP}${fnum(S.hum, 0, lang)} %</span>`);
    const ch = chips.join("");
    if (ch !== this._chH) { this._chH = ch; e.chips.innerHTML = ch; }
    // scale with zones, today's range and current value
    const P = (x) => (ratioOf(K, x) * 100).toFixed(2);
    e.strk.style.background = `linear-gradient(90deg,${K.stops.map(([v, c]) => `rgb(${c.join(",")}) ${P(v)}%`).join(",")})`;
    const toC = (x) => (S.isF ? ((x - 32) * 5) / 9 : x);
    if (S.today?.lo && S.today?.hi) {
      const a = +P(toC(S.today.lo.v)), b = +P(toC(S.today.hi.v));
      e.stoday.style.display = ""; e.stoday.style.left = `calc(${a}% - 5px)`; e.stoday.style.width = `calc(${Math.max(0, b - a)}% + 10px)`;
      e.slegend.textContent = this._t("box_today", { lo: fnum(S.today.lo.v, 1, lang), hi: fnum(S.today.hi.v, 1, lang) });
    } else { e.stoday.style.display = "none"; e.slegend.textContent = ""; }
    e.snow.style.display = S.vc === null ? "none" : "";
    if (S.vc !== null) e.snow.style.left = `${P(S.vc)}%`;
    const zs = K.zones.map(([a, l], j) => {
      const b = j + 1 < K.zones.length ? K.zones[j + 1][0] : K.max, a2 = Math.max(a, K.min), mid = (a2 + b) / 2;
      return `<span class="${l === S.zone ? "on" : ""}" style="left:${P(mid)}%">${this._t(`z_${l}`)}</span>`;
    }).join("");
    if (zs !== this._zsH) { this._zsH = zs; e.szones.innerHTML = zs; }
  }

  setRange(k, first) {
    if (!RANGES[k]) k = "24h";
    this._r = k;
    this._el.rgs.forEach((b) => { b.classList.toggle("on", b.dataset.r === k); b.setAttribute("aria-pressed", b.dataset.r === k); });
    if (!first) { const t = this._el.nav.offsetTop; if (this._el.scroll.scrollTop > t) this._el.scroll.scrollTo({ top: t, behavior: "smooth" }); }
    this._load();
  }
  async _load() {
    const tok = ++this._tok, rg = RANGES[this._r], card = this._card, p = this._el.panel, id = card._config.entity;
    p.classList.remove("enter");
    p.innerHTML = `<div class="card"><div class="skel s"></div></div><div class="card"><div class="skel"></div></div><div class="card"><div class="skel s"></div></div>`; globalThis.__wowView.show(p, card._tl);
    let out;
    try {
      const now = Date.now(), t0 = now - rg.ms, overlay = rg.ms <= DAY;
      const r = await fetchSer(card._hass, [id], overlay ? t0 - DAY : t0, now);
      if (tok !== this._tok || this._closing) return;
      out = this._build(r[id], t0, now, rg, overlay);
    } catch (e) { console.error("temperature-wow-card", e); out = { html: `<div class="card"><div class="empty">${this._t("err_hist")}</div></div>`, charts: [] }; }
    if (tok !== this._tok || this._closing) return;
    p.innerHTML = out.html;
    this._charts = out.charts;
    if (card._config.animations !== false) { void p.offsetWidth; p.classList.add("enter"); }
    this._lw = p.clientWidth;
    this._mount();
  }
  _mount() { (this._charts || []).forEach((c) => { const h = this._el.panel.querySelector(c.sel); if (h) (c.days ? this._dchart : this._tchart).call(this, h, c.spec); }); }

  _box(title, body, extra = "") { return `<div class="card">${title ? `<h3>${title}${extra}</h3>` : ""}${body}</div>`; }
  _stats(items) { return `<div class="stats">${items.filter(Boolean).map((s) => `<div class="st"${s.c ? ` style="--rgb:${s.c}"` : ""}><div class="l">${s.l}</div><div class="v">${s.v}</div>${s.s ? `<div class="s">${s.s}</div>` : ""}</div>`).join("")}</div>`; }
  _leg(items) { return `<span class="leg">${items.map(([c, t, cls]) => `<span><b class="${cls || ""}" style="background:${c}"></b>${t}</span>`).join("")}</span>`; }
  _tipT(t) { const lang = this.lang; return RANGES[this._r].ms <= DAY ? fTime(t, lang) : `${fWd(t, lang)} ${fDay(t, lang)} ${fTime(t, lang)}`; }
  _when(t) { const lang = this.lang; return RANGES[this._r].ms <= DAY ? this._t("at_t", { t: fTime(t, lang) }) : this._t("on_wd_at", { wd: fWd(t, lang).toLowerCase(), WD: fWd(t, lang), t: fTime(t, lang) }); }

  _build(ser, t0, t1, rg, overlay) {
    const S = this.S, lang = this.lang, K = S.K, t = (k, v) => this._t(k, v), rl = t(`r_${this._r}_long`);
    if (!ser || !ser.some((p) => p[1] !== null && p[0] < t1)) return { html: this._box("", `<div class="empty">${t("no_hist", { r: rl })}</div>`), charts: [] };
    const toC = (x) => (S.isF ? ((x - 32) * 5) / 9 : x);
    const seg = segsOf(ser, t0, t1), ex = extremes(seg), lo = ex.lo, hi = ex.hi, avg = ex.avg;
    const bs = binsOf(seg, t0, t1, rg.n);
    const yb = overlay ? binsOf(segsOf(ser, t0 - DAY, t1 - DAY), t0 - DAY, t1 - DAY, rg.n) : null;
    const hasY = yb && yb.filter((b) => b.v !== null).length > rg.n * 0.3;
    // summary sentence
    let ins = "";
    if (lo && hi && hi.v - lo.v >= 0.1) ins += t("ins_range", { r: rl, lo: fnum(lo.v, 1, lang), wl: this._when(lo.t), hi: fnum(hi.v, 1, lang), wh: this._when(hi.t), avg: fnum(avg, 1, lang) });
    else if (avg !== null) ins += t("ins_flat", { r: rl, avg: fnum(avg, 1, lang) });
    if (S.yday !== null && overlay) ins += Math.abs(S.yday) < 0.2 ? t("ins_same") : t(S.yday > 0 ? "ins_more" : "ins_less", { c: S.yday > 0 ? "w" : "c", d: fnum(Math.abs(S.yday), 1, lang) });
    if (S.dir === "up") ins += t("ins_up", { r: fnum(Math.abs(S.rate), 1, lang) });
    else if (S.dir === "dn") ins += t("ins_dn", { r: fnum(Math.abs(S.rate), 1, lang) });
    else if (S.dir === "st") ins += t("ins_st");
    // time in comfort range (room) or below freezing (outdoor)
    let comfort = null, frost = null;
    if (K.comfort && ex.dur) { let d = 0; seg.forEach((g) => { if (g.v !== null && toC(g.v) >= K.comfort[0] && toC(g.v) <= K.comfort[1]) d += g.b - g.a; }); comfort = d / ex.dur; }
    if (K.frost !== undefined) { let d = 0; seg.forEach((g) => { if (g.v !== null && toC(g.v) < K.frost) d += g.b - g.a; }); if (d > 10 * MIN) frost = d; }
    if (comfort !== null && rg.ms >= DAY) ins += t("ins_comfort", { a: fnum(K.comfort[0], 0, lang), b: fnum(K.comfort[1], 1, lang), p: Math.round(comfort * 100) });
    if (frost) ins += t("ins_frost", { h: Math.round(frost / HR) || t("lt1") });
    const charts = [{ sel: ".c1", spec: { t0, t1, h: 250, bins: bs, yb: hasY ? yb : null } }];
    // daily range
    let dayCats = null;
    if (rg.days) {
      dayCats = [];
      for (let a = startOfDay(t0); a < t1; ) { const d = new Date(a); d.setDate(d.getDate() + 1); const b = d.getTime(); const e2 = extremes(segsOf(ser, Math.max(a, t0), Math.min(b, t1))); if (e2.lo) dayCats.push({ a, b, lo: e2.lo, hi: e2.hi, avg: e2.avg }); a = b; }
      if (dayCats.length > 1) charts.push({ sel: ".c2", days: true, spec: { h: 190, cats: dayCats } });
    }
    const c = (x) => (x === null || x === undefined ? null : stopRgb(K.stops, toC(x)));
    const stats = this._stats([
      { l: t("s_avg"), v: avg !== null ? `${fnum(avg, 1, lang)}°` : "–", c: c(avg) },
      { l: t("s_min"), v: lo ? `${fnum(lo.v, 1, lang)}°` : "–", s: lo ? this._tipT(lo.t) : "", c: c(lo?.v) },
      { l: t("s_max"), v: hi ? `${fnum(hi.v, 1, lang)}°` : "–", s: hi ? this._tipT(hi.t) : "", c: c(hi?.v) },
      lo && hi ? { l: t("s_swing"), v: `${fnum(hi.v - lo.v, 1, lang)}°`, s: t("s_swing_s"), c: S.rgb } : null,
      comfort !== null ? { l: t("s_comfort"), v: `${Math.round(comfort * 100)} %`, s: `${fnum(K.comfort[0], 0, lang)}–${fnum(K.comfort[1], 1, lang)}°`, c: "52,211,153" } : null,
      frost ? { l: t("s_frost"), v: `${Math.round(frost / HR) || "<1"} h`, s: t("s_frost_s"), c: "167,139,250" } : null,
    ]);
    const grad = `linear-gradient(90deg,${K.stops.map(([, x]) => `rgb(${x.join(",")})`).join(",")})`;
    const html = this._box("", `<div class="ins">${ins}</div>`)
      + this._box(t("temperature"), `<div class="chart c1"></div>`, this._leg([[grad, t("real")], ...(hasY ? [[`rgb(${this.ink})`, t("yesterday"), "dash"]] : []), [`rgba(var(--rgb),.6)`, t("minmax"), "blk"]]))
      + (dayCats && dayCats.length > 1 ? this._box(t("each_day"), `<div class="chart c2"></div>`, this._leg([[grad, t("min_to_max")]])) : "")
      + this._box(t("summary"), stats);
    return { html, charts };
  }

  /* ===== temperature chart ===== */
  _tchart(host, spec) {
    const W = host.clientWidth;
    if (W < 80) return;
    const S = this.S, K = S.K, INK = this.ink, toC = (x) => (S.isF ? ((x - 32) * 5) / 9 : x);
    const gid = `w${++TWC_GID}`, H = spec.h, padL = 38, padR = 10, top = 16, bottom = 22, plotH = H - top - bottom, plotW = W - padL - padR, lang = this.lang;
    const { t0, t1 } = spec, X = (t) => padL + ((t - t0) / (t1 - t0)) * plotW;
    const vals = [...spec.bins.flatMap((b) => [b.min, b.max]), ...(spec.yb || []).map((b) => b.v)].filter((v) => v !== null && v !== undefined);
    if (!vals.length) { host.innerHTML = '<div class="empty"></div>'; host.firstChild.textContent = this._t("no_data"); return; }
    let mn = Math.min(...vals), mx = Math.max(...vals);
    if (mx - mn < 2) { const m = (mx + mn) / 2; mn = m - 1; mx = m + 1; }
    const tk = niceTicks(mn - (mx - mn) * 0.08, mx + (mx - mn) * 0.08, 4), lo = tk.lo, hi = tk.hi;
    const Y = (v) => top + (1 - (v - lo) / (hi - lo || 1)) * plotH;
    let defs = "", s = "";
    tk.ticks.forEach((v) => {
      s += `<line x1="${padL}" x2="${W - padR}" y1="${f1(Y(v))}" y2="${f1(Y(v))}" stroke="rgba(${INK},.08)"/>`;
      s += `<text class="ax" x="${padL - 6}" y="${f1(Y(v) + 3.5)}" text-anchor="end">${fnum(v, tk.step % 1 ? 1 : 0, lang)}°</text>`;
    });
    // comfort zone as a soft band
    if (K.comfort) {
      const ca = Y(Math.min(hi, Math.max(lo, S.isF ? K.comfort[1] * 9 / 5 + 32 : K.comfort[1]))), cb = Y(Math.max(lo, Math.min(hi, S.isF ? K.comfort[0] * 9 / 5 + 32 : K.comfort[0])));
      if (cb - ca > 2) s += `<rect class="band" x="${padL}" y="${f1(ca)}" width="${f1(plotW)}" height="${f1(cb - ca)}" fill="rgb(52,211,153)" opacity="${this._lt ? 0.07 : 0.06}"/><text class="ax" x="${W - padR - 4}" y="${f1(ca + 11)}" text-anchor="end" style="fill:rgb(52,211,153);opacity:.8">${this._t("comfort_band")}</text>`;
    }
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
    // vertical gradient mapped to degrees
    const dk = this._lt ? 0.82 : 1, st = K.stops.map(([v, c]) => { const vv = S.isF ? v * 9 / 5 + 32 : v; return `<stop offset="${clamp((hi - vv) / (hi - lo), 0, 1).toFixed(3)}" stop-color="rgb(${c.map((x) => Math.round(x * dk)).join(",")})"/>`; }).reverse().join("");
    defs += `<linearGradient id="${gid}v" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${f1(Y(hi))}" y2="${f1(Y(lo))}">${st}</linearGradient>`;
    defs += `<linearGradient id="${gid}q" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${top}" y2="${top + plotH}"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="${gid}m"><rect x="0" y="0" width="${f1(W)}" height="${H}" fill="url(#${gid}q)"/></mask>`;
    // min-max band per bucket
    const band = spec.bins.map((b) => (b.min === null ? null : b));
    runs(band.map((b, i) => [i, b ? 1 : null])).forEach((r) => {
      if (r.length < 2) return;
      const ix = r.map((p) => p[0]);
      const up = ix.map((i) => `${f1(X(spec.bins[i].t))} ${f1(Y(spec.bins[i].max))}`).join(" L"), dn = ix.slice().reverse().map((i) => `${f1(X(spec.bins[i].t))} ${f1(Y(spec.bins[i].min))}`).join(" L");
      s += `<path class="band" d="M${up} L${dn}Z" fill="url(#${gid}v)" opacity=".22"/>`;
    });
    // yesterday, shifted by 24 h
    if (spec.yb) {
      runs(spec.yb.map((b) => [X(b.t + DAY), b.v === null ? null : Y(b.v)])).forEach((r) => { if (r.length > 1) s += `<path class="yd" d="${monoPath(r)}" fill="none" stroke="rgba(${INK},.45)" stroke-width="1.5" stroke-dasharray="4 4"/>`; });
    }
    const P = spec.bins.map((b) => [X(b.t), b.v === null ? null : Y(b.v)]);
    runs(P).forEach((r) => {
      if (r.length < 2) return;
      const d = monoPath(r);
      s += `<path class="area" d="${d} L${f1(r[r.length - 1][0])} ${top + plotH} L${f1(r[0][0])} ${top + plotH}Z" fill="url(#${gid}v)" mask="url(#${gid}m)"/>`;
      s += `<path class="crv" d="${d}" pathLength="1" fill="none" stroke="url(#${gid}v)" stroke-width="2.8" stroke-linecap="round" style="filter:drop-shadow(0 0 5px rgba(var(--rgb),.5))"/>`;
    });
    s += `<line x1="${f1(X(t1))}" x2="${f1(X(t1))}" y1="${top}" y2="${top + plotH}" stroke="rgba(${INK},.25)"/>`;
    s += `<line class="cur" x1="0" x2="0" y1="${top - 4}" y2="${top + plotH}" style="display:none"/><circle class="cd" r="4.8" style="display:none" fill="#fff"/>`;
    host.innerHTML = `<svg viewBox="0 0 ${f1(W)} ${H}" height="${H}" role="img" aria-label="${this._t("aria_chart")}"><defs>${defs}</defs>${s}</svg><div class="tip" style="display:none"></div>`;
    const svg = host.querySelector("svg"), tip = host.querySelector(".tip"), cur = host.querySelector(".cur"), dot = host.querySelector(".cd");
    const show = (e) => {
      const r = svg.getBoundingClientRect(), x = clamp(e.clientX - r.left, padL, W - padR), t = t0 + ((x - padL) / plotW) * (t1 - t0);
      const i = clamp(Math.round(((t - t0) / (t1 - t0)) * spec.bins.length - 0.5), 0, spec.bins.length - 1), b = spec.bins[i], y = spec.yb?.[i];
      const xx = X(b.t);
      cur.style.display = ""; cur.setAttribute("x1", f1(xx)); cur.setAttribute("x2", f1(xx));
      if (b.v !== null) { dot.style.display = ""; dot.setAttribute("cx", f1(xx)); dot.setAttribute("cy", f1(Y(b.v))); dot.setAttribute("fill", `rgb(${stopRgb(K.stops, toC(b.v))})`); } else dot.style.display = "none";
      let h = `<b>${this._tipT(b.t)}</b>`;
      if (b.v !== null) h += `<i style="background:rgb(${stopRgb(K.stops, toC(b.v))})"></i><b>${fnum(b.v, 1, lang)}°</b>`;
      if (b.min !== null && b.max - b.min >= 0.2) h += ` <span style="opacity:.7">(${fnum(b.min, 1, lang)}–${fnum(b.max, 1, lang)})</span>`;
      if (y && y.v !== null) h += `<i style="background:rgb(${INK});opacity:.5"></i>${this._t("tip_yday", { v: fnum(y.v, 1, lang) })}`;
      tip.innerHTML = h; tip.style.display = "";
      const tw = tip.offsetWidth; tip.style.left = `${clamp(xx, tw / 2, W - tw / 2)}px`;
    };
    const hide = () => { cur.style.display = "none"; tip.style.display = "none"; dot.style.display = "none"; };
    host.onpointermove = show; host.onpointerdown = show; host.onpointerleave = hide;
    host.onpointerup = (e) => { if (e.pointerType !== "mouse") setTimeout(hide, 1800); };
  }

  /* ===== daily range: bar from min to max ===== */
  _dchart(host, spec) {
    const W = host.clientWidth;
    if (W < 80) return;
    const S = this.S, K = S.K, INK = this.ink, lang = this.lang, toC = (x) => (S.isF ? ((x - 32) * 5) / 9 : x);
    const H = spec.h, padL = 38, padR = 10, top = 18, bottom = 22, plotH = H - top - bottom, plotW = W - padL - padR;
    const n = spec.cats.length, cw = plotW / n, bw = Math.max(8, Math.min(cw * 0.42, 22));
    const vals = spec.cats.flatMap((c) => [c.lo.v, c.hi.v]);
    let mn = Math.min(...vals), mx = Math.max(...vals);
    if (mx - mn < 2) { const m = (mx + mn) / 2; mn = m - 1; mx = m + 1; }
    const tk = niceTicks(mn, mx, 4), lo = tk.lo, hi = tk.hi, Y = (v) => top + (1 - (v - lo) / (hi - lo || 1)) * plotH;
    let s = "", defs = "";
    tk.ticks.forEach((v) => { s += `<line x1="${padL}" x2="${W - padR}" y1="${f1(Y(v))}" y2="${f1(Y(v))}" stroke="rgba(${INK},.08)"/><text class="ax" x="${padL - 6}" y="${f1(Y(v) + 3.5)}" text-anchor="end">${fnum(v, tk.step % 1 ? 1 : 0, lang)}°</text>`; });
    spec.cats.forEach((c, i) => {
      const x = padL + cw * i + (cw - bw) / 2, y1 = Y(c.hi.v), y0 = Y(c.lo.v), gid = `d${++TWC_GID}`;
      defs += `<linearGradient id="${gid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="rgb(${stopRgb(K.stops, toC(c.hi.v))})"/><stop offset="1" stop-color="rgb(${stopRgb(K.stops, toC(c.lo.v))})"/></linearGradient>`;
      s += `<rect class="bar" data-i="${i}" style="animation-delay:${(i * 0.06).toFixed(2)}s" x="${f1(x)}" y="${f1(y1)}" width="${f1(bw)}" height="${f1(Math.max(3, y0 - y1))}" rx="${f1(bw / 2)}" fill="url(#${gid})"/>`;
      if (c.avg !== null) s += `<circle class="bar" data-i="${i}" cx="${f1(x + bw / 2)}" cy="${f1(Y(c.avg))}" r="2.6" fill="#fff" stroke="rgba(0,0,0,.35)" stroke-width="1"/>`;
      s += `<text class="xl" x="${f1(x + bw / 2)}" y="${H - 5}" text-anchor="middle">${fWd(c.a, lang)}</text>`;
      if (cw > 46) s += `<text class="ax" x="${f1(x + bw / 2)}" y="${f1(y1 - 5)}" text-anchor="middle" style="opacity:.75">${fnum(c.hi.v, 0, lang)}°</text>`;
    });
    host.innerHTML = `<svg viewBox="0 0 ${f1(W)} ${H}" height="${H}" role="img" aria-label="${this._t("aria_days")}"><defs>${defs}</defs>${s}</svg><div class="tip" style="display:none"></div>`;
    const svg = host.querySelector("svg"), tip = host.querySelector(".tip"), els = [...host.querySelectorAll(".bar")];
    const show = (e) => {
      const r = svg.getBoundingClientRect(), i = clamp(Math.floor((e.clientX - r.left - padL) / cw), 0, n - 1), c = spec.cats[i];
      host.classList.add("hov"); els.forEach((b) => b.classList.toggle("hl", +b.dataset.i === i));
      tip.innerHTML = `<b>${fWd(c.a, lang)} ${fDay(c.a, lang)}</b><i style="background:rgb(${stopRgb(K.stops, toC(c.lo.v))})"></i>${fnum(c.lo.v, 1, lang)}° <span style="opacity:.7">${fTime(c.lo.t, lang)}</span><i style="background:rgb(${stopRgb(K.stops, toC(c.hi.v))})"></i>${fnum(c.hi.v, 1, lang)}° <span style="opacity:.7">${fTime(c.hi.t, lang)}</span>`;
      tip.style.display = "";
      const tw = tip.offsetWidth, x = padL + cw * (i + 0.5); tip.style.left = `${clamp(x, tw / 2, W - tw / 2)}px`;
    };
    const hide = () => { host.classList.remove("hov"); els.forEach((b) => b.classList.remove("hl")); tip.style.display = "none"; };
    host.onpointermove = show; host.onpointerdown = show; host.onpointerleave = hide;
    host.onpointerup = (e) => { if (e.pointerType !== "mouse") setTimeout(hide, 1800); };
  }
}

/* =====================================================================
 * Visual editor
 * ===================================================================== */
const S_SEL = (opts) => ({ select: { mode: "dropdown", options: opts.map(([value, label]) => ({ value, label })) } });
/* Schema in the editor's language (lg); labels l_<name> and helpers h_<name> come from the table. */
const T_SCHEMA = (lg) => [
  { name: "entity", required: true, selector: { entity: { domain: "sensor", device_class: "temperature" } } },
  { name: "name", selector: { text: {} } },
  { name: "kind", selector: S_SEL(["auto", "room", "outdoor", "water", "flow"].map((k) => [k, T(lg, `o_kind_${k}`)])) },
  { name: "humidity_entity", selector: { entity: { domain: "sensor", device_class: "humidity" } } },
  { type: "expandable", name: "", flatten: true, title: T(lg, "advanced"), schema: [
    { name: "layout", selector: S_SEL(["auto", "row", "compact", "big"].map((k) => [k, T(lg, `o_lay_${k}`)])) },
    { type: "grid", name: "", flatten: true, schema: [
      { name: "min", selector: { number: { min: -40, max: 100, step: 1, mode: "box" } } },
      { name: "max", selector: { number: { min: -40, max: 100, step: 1, mode: "box" } } },
      { name: "decimals", selector: { number: { min: 0, max: 2, step: 1, mode: "box" } } },
    ] },
    { name: "theme", selector: S_SEL([["auto", T(lg, "o_auto_theme")], ["light", T(lg, "o_light")], ["dark", T(lg, "o_dark")]]) },
    { name: "language", selector: S_SEL([["auto", T(lg, "o_auto_lang")], ...["en", "es", "ca"].map((l) => [l, WI.NAMES[l]])]) },
    { name: "default_range", selector: S_SEL(Object.keys(RANGES).map((k) => [k, rgLabel(lg, k)])) },
    { name: "tap_action", selector: S_SEL([["fullscreen", T(lg, "o_fullscreen")], ["more-info", T(lg, "o_more_info")], ["none", T(lg, "o_none")]]) },
    { name: "animations", selector: globalThis.__wowSettings.animSel(lg) },
  ] },
];
const PICK_CSS = `
:host{display:block}
.pk{margin:0 0 16px}
.pt{font-size:14px;font-weight:500;margin:0 0 4px;color:var(--primary-text-color)}
.ph{font-size:12.5px;color:var(--secondary-text-color);margin:0 0 10px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px}
.it{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 6px 8px;border-radius:12px;border:1.5px solid var(--divider-color,rgba(127,127,127,.25));color:var(--secondary-text-color);font-size:11.5px;line-height:1.2;text-align:center;transition:border-color .15s,background .15s,color .15s,transform .12s;--r:.62}
.it:hover{background:rgba(127,127,127,.08)}
.it:active{transform:scale(.96)}
.it:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
.it.on{border-color:var(--primary-color);color:var(--primary-color);background:color-mix(in srgb,var(--primary-color) 9%,transparent)}
.it svg{width:30px;height:30px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;overflow:visible}
.it svg .f{fill:currentColor;stroke:none}
.it .merc{transform-box:fill-box;transform-origin:50% 100%;transform:scaleY(var(--r))}
.it .liq{opacity:.55}.it .liq4{fill:currentColor;stroke:none;opacity:.4}.it .liq4.lo{opacity:.2}.it .wv{opacity:.85}.it .sun{fill:currentColor;fill-opacity:.7}.it .frost{opacity:.6}
.it small{display:block;font-size:10.5px;opacity:.75}
`;
class TemperatureWowEditor extends HTMLElement {
  setConfig(c) { this._config = { ...c }; this._render(); }
  set hass(h) { this._hass = h; this._render(); }
  get _lg() { return WI.lang(this._hass, this._config); }
  _emit(v) {
    Object.keys(v).forEach((k) => { if (v[k] === "" || v[k] === undefined || v[k] === null || (k === "icon_style" && v[k] === "auto") || (k === "language" && v[k] === "auto")) delete v[k]; });
    this._config = v;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: globalThis.__wowSettings.edOut(v) }, bubbles: true, composed: true }));
  }
  _picker() {
    const c = this._config, st = this._hass?.states[c.entity], name = c.name ?? st?.attributes?.friendly_name ?? c.entity ?? "";
    const kind = c.kind && c.kind !== "auto" && KINDS[c.kind] ? c.kind : guessKind(c.entity || "", name, num(st?.state));
    const g = guessIcon(c.entity || "", name, kind), cur = c.icon_style && ICONS[c.icon_style] ? c.icon_style : "auto";
    const lg = this._lg, items = [["auto", `${T(lg, "o_auto")}<small>${T(lg, `i_${g}`)}</small>`, g], ...Object.keys(ICONS).map((k) => [k, T(lg, `i_${k}`), k])];
    const html = items.map(([k, l, ic]) => `<button class="it${cur === k ? " on" : ""}" data-k="${k}" aria-pressed="${cur === k}">${iconSvg(ic, "")}<span>${l}</span></button>`).join("");
    if (html !== this._pkH) { this._pkH = html; this._grid.innerHTML = html; }
  }
  async _render() {
    if (!this._hass || !this._config) return;
    if (!customElements.get("ha-form") && !this._loading) {
      this._loading = true;
      try { const h = await window.loadCardHelpers?.(); const e = await h?.createCardElement({ type: "entities", entities: [] }); await e?.constructor?.getConfigElement?.(); } catch (e) { /* card helpers not available */ }
    }
    if (!this._form) {
      if (!this.shadowRoot) this.attachShadow({ mode: "open" });
      this.shadowRoot.innerHTML = `<style>${PICK_CSS}</style><div class="pk"><div class="pt"></div><div class="ph"></div><div class="grid"></div></div>`;
      this._grid = this.shadowRoot.querySelector(".grid");
      this._grid.addEventListener("click", (e) => { const b = e.target.closest(".it"); if (b) this._emit({ ...this._config, icon_style: b.dataset.k }); });
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => { const k = `l_${s.name}`, v = T(this._lg, k); return v === k ? s.name : v; };
      this._form.computeHelper = (s) => { const k = `h_${s.name}`, v = T(this._lg, k); return v === k ? undefined : v; };
      this._form.addEventListener("value-changed", (ev) => { ev.stopPropagation(); this._emit({ ...ev.detail.value }); });
      this.shadowRoot.appendChild(this._form);
    }
    const lg = this._lg;
    if (lg !== this._plg) { this._plg = lg; this.shadowRoot.querySelector(".pt").textContent = T(lg, "pick_t"); this.shadowRoot.querySelector(".ph").textContent = T(lg, "pick_h"); this._schema = T_SCHEMA(lg); }
    this._picker();
    this._form.hass = this._hass;
    if (this._form._for !== this._schema) { this._form._for = this._schema; globalThis.__wowDevice.form(this._form, this._schema, lg); }
    this._form.data = globalThis.__wowSettings.edIn({ language: "auto", ...this._config });
    globalThis.__wowSettings.edLink(this); // «WOW Cards settings» at the top of every editor
  }
}

if (!customElements.get("temperature-wow-editor")) customElements.define("temperature-wow-editor", TemperatureWowEditor);
if (!customElements.get("temperature-wow-dialog")) customElements.define("temperature-wow-dialog", TemperatureWowDialog);
if (!customElements.get("temperature-wow-card")) {
  globalThis.__wowDevice.card(TemperatureWowCard); // a format per device
  customElements.define("temperature-wow-card", TemperatureWowCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "temperature-wow-card", name: "Temperature WOW Card", description: T(WI.haLang(), "desc"), preview: true });
  console.info(`%c TEMPERATURE-WOW-CARD %c v${TWC_VERSION} `, "background:#34D399;color:#0b0d12;border-radius:3px 0 0 3px;padding:2px 4px", "background:#FB923C;color:#0b0d12;border-radius:0 3px 3px 0;padding:2px 4px");
}
})();