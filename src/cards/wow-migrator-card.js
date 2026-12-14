
/*
 * WOW Migrator para Home Assistant
 *   custom:wow-migrator-card
 * Busca en todos los paneles las tarjetas que se pueden cambiar por tarjetas WOW,
 * enseña cómo quedarán, guarda una copia de cada panel que toca y permite deshacer.
 *
 * type: custom:wow-migrator-card
 */
(() => {
const WM_VERSION = "1.8.0";
const WM_KEY = "wow_migrator";
const WM_KEEP = 8;

const TARGETS = {
  "energy-wow-card": { label: "Energy WOW", file: "energy-wow-card.js", cat: "energy" },
  "energy-flow-wow-card": { label: "Energy Flow WOW", file: "energy-wow-card.js", cat: "energy" },
  "battery-wow-card": { label: "Battery WOW", file: "energy-wow-card.js", cat: "battery" },
  "climate-wow-card": { label: "Climate WOW", file: "climate-wow-card.js", cat: "climate" },
  "temperature-wow-card": { label: "Temperature WOW", file: "temperature-wow-card.js", cat: "temp" },
  "door-wow-card": { label: "Door WOW", file: "door-wow-card.js", cat: "door" },
  "weather-wow-card": { label: "Weather WOW", file: "weather-wow-card.js", cat: "weather" },
  "battery-health-wow-card": { label: "Battery Health WOW", file: "energy-wow-card.js", cat: "battery" },
  "radar-wow-card": { label: "Radar WOW", file: "radar-wow-card.js", cat: "radar" },
  "consumption-wow-card": { label: "Consumption WOW", file: "consumption-wow-card.js", cat: "consumo" },
  "cover-wow-card": { label: "Cover WOW", file: "cover-wow-card.js", cat: "cover" },
  "cover-wow-group-card": { label: "Cover WOW · grupo", file: "cover-wow-card.js", cat: "cover" },
  "control-wow-card": { label: "Control WOW", file: "control-wow-card.js", cat: "control" },
  "alarm-wow-card": { label: "Alarm WOW", file: "alarm-wow-card.js", cat: "alarm" },
  "person-wow-card": { label: "Person WOW", file: "person-wow-card.js", cat: "person" },
  "light-wow-card": { label: "Light WOW", file: "light-wow-card.js", cat: "light" },
  "control-wow-button": { label: "Control WOW Button", file: "control-wow-card.js", cat: "control" },
  "scene-wow-card": { label: "Scene WOW", file: "light-wow-card.js", cat: "scene" },
};
// todas las categorías se ven al revisar; los chips sirven para quitar las que no quieras
const CATS = {
  energy: { l: "Energía", rgb: "255,194,61" },
  battery: { l: "Batería", rgb: "74,222,128" },
  climate: { l: "Climatización", rgb: "255,122,61" },
  temp: { l: "Temperatura", rgb: "56,189,248" },
  door: { l: "Puertas", rgb: "250,204,21" },
  weather: { l: "Tiempo", rgb: "125,180,250" },
  consumo: { l: "Consumos", rgb: "255,176,32" },
  radar: { l: "Radar", rgb: "52,211,153" },
  cover: { l: "Persianas", rgb: "245,158,11" },
  control: { l: "Controles", rgb: "96,165,250" },
  alarm: { l: "Alarma", rgb: "239,68,68" },
  person: { l: "Personas", rgb: "45,212,191" },
  light: { l: "Luces", rgb: "250,204,21" },
  scene: { l: "Escenas", rgb: "244,114,182" },
};
const SRC_L = {
  entity: "Entidad", sensor: "Sensor", gauge: "Indicador", tile: "Mosaico", thermostat: "Termostato", "weather-forecast": "Tiempo", button: "Botón",
  entities: "Entidades", glance: "Vistazo", "custom:mushroom-entity-card": "Mushroom", "custom:mushroom-climate-card": "Mushroom clima",
  "custom:mushroom-thermostat-card": "Mushroom termostato", "custom:mushroom-template-card": "Mushroom plantilla",
  "custom:mini-graph-card": "Mini graph", "custom:power-flow-card-plus": "Power Flow Card Plus", "custom:power-flow-card": "Power Flow Card",
  "custom:mushroom-cover-card": "Mushroom persiana", "custom:simple-thermostat": "Simple thermostat", "custom:better-thermostat-ui-card": "Better thermostat",
  "custom:weather-card": "Weather card", "custom:clock-weather-card": "Clock weather", "custom:hourly-weather": "Hourly weather", "custom:platinum-weather-card": "Platinum weather", "custom:weather-chart-card": "Weather chart",
  "entity-filter": "Filtro de entidades", "custom:auto-entities": "Auto-entities",
  "alarm-panel": "Panel de alarma", "custom:mushroom-alarm-control-panel-card": "Mushroom alarma", "custom:alarmo-card": "Alarmo card",
  "custom:mushroom-person-card": "Mushroom persona", "custom:timer-bar-card": "Timer bar",
  light: "Luz", "custom:mushroom-light-card": "Mushroom luz", "custom:light-entity-card": "Light entity card", "custom:slider-button-card": "Slider button",
};
const LIGHT_CARDS = ["light", "custom:mushroom-light-card", "custom:light-entity-card", "custom:slider-button-card"];
// tarjetas del tiempo que pasan a Weather WOW
const WEATHER_CARDS = ["weather-forecast", "custom:weather-card", "custom:clock-weather-card", "custom:hourly-weather", "custom:platinum-weather-card", "custom:weather-chart-card"];
const SINGLE = ["entity", "sensor", "gauge", "tile", "thermostat", "button", "custom:mushroom-entity-card", "custom:mushroom-climate-card", "custom:mushroom-thermostat-card", "custom:mushroom-template-card",
  "custom:mushroom-cover-card", "custom:simple-thermostat", "custom:better-thermostat-ui-card", ...WEATHER_CARDS,
  "alarm-panel", "custom:mushroom-alarm-control-panel-card", "custom:alarmo-card", "custom:mushroom-person-card", ...LIGHT_CARDS];
const MULTI = ["entities", "glance", "custom:timer-bar-card"];
const FLOW = ["custom:power-flow-card-plus", "custom:power-flow-card"];
const ENERGY_NATIVE = ["energy-distribution", "energy-usage-graph", "energy-solar-graph", "energy-sources-table", "energy-grid-neutrality-gauge", "energy-solar-consumed-gauge", "energy-self-sufficiency-gauge", "energy-carbon-consumed-gauge", "energy-devices-graph", "energy-devices-detail-graph", "energy-gas-graph", "energy-water-graph"];
const OTHER_FLOW = ["custom:sunsynk-power-flow-card", "custom:tesla-style-solar-power-card", "custom:power-distribution-card"];
// dominios que pueden acabar en una tarjeta WOW: si su entidad no existe, se avisa en vez de callar
const WOW_DOMAINS = ["sensor", "climate", "water_heater", "weather", "binary_sensor", "cover"];

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const clone = (o) => JSON.parse(JSON.stringify(o));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const plural = (n, s, p) => `${n} ${n === 1 ? s : p || `${s}s`}`;

/* ---------- qué tarjeta WOW le toca a cada entidad ---------- */
// «°C», «ºC» (ordinal), «° C», «C», «celsius»… todas son temperatura
const isTempUnit = (u) => /^[°º]?[cf]$|^celsius$|^fahrenheit$/.test(u);
const looksTemp = (nm) => /temperat|temp(_|\b)|flow_temp|impulsi[oó]n|retorno/.test(nm);
function mapEntity(hass, id) {
  if (typeof id !== "string") return null;
  const dom = id.split(".")[0], st = hass.states[id];
  if (!st) return WOW_DOMAINS.includes(dom) ? { skip: `No encuentro ${id} en Home Assistant. ¿La has renombrado o borrado?` } : null;
  const a = st.attributes || {}, dc = a.device_class;
  const u = String(a.unit_of_measurement || "").toLowerCase().replace(/\s+/g, "");
  const nm = `${id} ${a.friendly_name || ""}`.toLowerCase();
  if (dom === "climate" || dom === "water_heater") return { type: "climate-wow-card" };
  if (dom === "weather") return { type: "weather-wow-card" };
  if (dom === "sensor") {
    if (dc === "power" || ["w", "kw", "mw"].includes(u)) return { type: "energy-wow-card" };
    if (dc === "temperature" || isTempUnit(u)) return { type: "temperature-wow-card" };
    // salud de la batería (SOH) de la instalación
    if (/\bsoh\b|_soh\b|state_of_health|estado_de_salud|salud/.test(nm) && (u === "%" || !u)) return { type: "battery-health-wow-card" };
    if (dc === "battery" || (u === "%" && /soc|state_of_charge|estado_de_carga|bater/.test(nm))) {
      const home = /soc\b|_soc|state_of_charge|estado_de_carga|victron|bms|inversor|inverter|powerwall|solax|growatt|huawei|fronius|sungrow|deye|pylon|byd/.test(nm);
      return home ? { type: "battery-wow-card" } : { type: "battery-wow-card", low: true, why: "Parece la batería de un aparato, no la de la instalación" };
    }
    if (dc === "energy" || ["wh", "kwh", "mwh"].includes(u)) return { skip: "Mide energía acumulada (kWh) y las tarjetas WOW usan potencia (W)", cat: "energy" };
    // sin tipo ni unidad, pero el nombre dice temperatura y el valor es un número razonable
    if (!dc && !u && looksTemp(nm)) {
      const v = Number(st.state);
      if (BAD_ST.includes(st.state) || (!isNaN(v) && v > -50 && v < 150)) return { type: "temperature-wow-card", low: true, why: "No tiene unidad: por el nombre parece una temperatura" };
    }
    return null;
  }
  if (dom === "binary_sensor" && ["door", "garage_door", "opening"].includes(dc)) {
    const looks = /puerta|door|port[oó]n|garaj|corredera|cancela|barrera|verja|parking|parquing/.test(nm);
    return dc === "opening" && !looks ? { type: "door-wow-card", low: true, why: "Sensor de apertura genérico: ¿es una puerta?" } : { type: "door-wow-card" };
  }
  if (dom === "cover") return ["garage", "gate", "door"].includes(dc) ? { type: "door-wow-card" } : { type: "cover-wow-card" };
  if (dom === "alarm_control_panel") return { type: "alarm-wow-card" };
  if (dom === "light") return { type: "light-wow-card" };
  // un enchufe o interruptor que, por el nombre, enciende una luz
  if ((dom === "switch" || dom === "input_boolean") && /\bluz\b|\bluces\b|light|l[aá]mpara|\bfoco|\btira\b|\bled\b|aplique|plaf[oó]n|farol|guirnalda/.test(nm)) return { type: "light-wow-card", low: true, why: "Es un interruptor: por el nombre parece una luz" };
  if (dom === "person") return { type: "person-wow-card" };
  // controles y escenas sueltos: solo en tarjetas de una entidad (en listas, se usa Control WOW o Scene WOW)
  if (dom === "scene") return { type: "scene-wow-card", single: true };
  if (["switch", "input_boolean", "script", "button", "input_button", "fan", "automation", "siren", "humidifier", "timer"].includes(dom)) return { type: "control-wow-button", single: true };
  return null;
}
const BAD_ST = ["unavailable", "unknown"];
const entOf = (row) => (typeof row === "string" ? row : row?.entity);

/* ---------- listas: Radar WOW y Consumption WOW ---------- */
const isPowerEnt = (hass, id) => {
  const st = hass.states[id];
  if (!st || !id.startsWith("sensor.")) return false;
  const u = String(st.attributes?.unit_of_measurement || "").toLowerCase();
  return st.attributes?.device_class === "power" || u === "w" || u === "kw";
};
function radarKind(hass, id) {
  const st = hass.states[id];
  if (!st) return null;
  const dom = id.split(".")[0], dc = st.attributes?.device_class;
  if (dom === "light" && !Array.isArray(st.attributes?.entity_id)) return "lights";
  if (dom !== "binary_sensor") return null;
  if (["door", "garage_door", "opening"].includes(dc)) return "doors";
  if (dc === "window") return "windows";
  if (["occupancy", "presence", "motion"].includes(dc)) return "presence";
  if (dc === "moisture") return "leaks";
  return null;
}
// "power" si todas miden potencia; si no, el modo de Radar común a todas
function listKind(hass, ids) {
  if (!ids.length) return null;
  if (ids.every((id) => isPowerEnt(hass, id))) return "power";
  const k = ids.map((id) => radarKind(hass, id));
  return k[0] && k.every((x) => x === k[0]) ? k[0] : null;
}
const ACTIVE_W = { doors: "las abiertas", windows: "las abiertas", presence: "las que detectan a alguien", leaks: "las que detectan agua", lights: "las encendidas" };
const RADAR_ON = ["on", "open", "detected", "home"];
const rowEntry = (r) => (typeof r === "string" ? r : r?.name ? { entity: r.entity, name: r.name } : r?.entity);
const numOf = (v) => (v === null || v === undefined || v === "" || isNaN(Number(v)) ? null : Number(v));
/* umbral de un filtro: «> 10», state_filter {operator: ">", value: 10} o condición numeric_state above */
function thrOf(card) {
  for (const f of [].concat(card.state_filter || [])) if (f && typeof f === "object" && /^>/.test(String(f.operator || "")) && numOf(f.value) !== null) return Number(f.value);
  for (const c of [].concat(card.conditions || [])) if (c?.condition === "numeric_state" && numOf(c.above) !== null) return Number(c.above);
  return null;
}
function statesOf(card) {
  const out = [];
  for (const f of [].concat(card.state_filter || [])) { if (typeof f === "string") out.push(f); else if (f && !f.operator && f.value !== undefined) out.push(String(f.value)); }
  for (const c of [].concat(card.conditions || [])) if (c?.condition === "state") [].concat(c.state ?? []).forEach((x) => out.push(String(x)));
  return out;
}
function listCard(kind, card, title, extra) {
  const out = kind === "power" ? { type: "custom:consumption-wow-card" } : { type: "custom:radar-wow-card", preset: kind };
  if (title && typeof title === "string") out.name = title;
  Object.assign(out, extra);
  if (card.visibility) out.visibility = card.visibility;
  if (card.view_layout) out.view_layout = card.view_layout;
  // las listas crecen con su contenido: se guarda el ancho, no el alto
  if (card.grid_options?.columns !== undefined) out.grid_options = { columns: card.grid_options.columns };
  return out;
}
const catOfKind = (k) => (k === "power" ? "consumo" : "radar");
const areaIdByName = (hass, a) => {
  if (!a || typeof a !== "string") return null;
  if (hass.areas?.[a]) return a;
  const hit = Object.values(hass.areas || {}).find((x) => String(x.name || "").toLowerCase() === a.toLowerCase());
  return hit?.area_id || null;
};
/* regla de auto-entities → modo */
function ruleKind(r) {
  if (!r || typeof r !== "object" || r.or || r.and || r.not) return null;
  const a = r.attributes || {}, dc = a.device_class ?? r.device_class, dom = r.domain, u = String(a.unit_of_measurement || "").toLowerCase();
  const eid = String(r.entity_id || "").toLowerCase();
  if (dom === "light" || (!dom && /^light\./.test(eid))) return "lights";
  if (dc === "power" || u === "w" || u === "kw" || (/^sensor\./.test(eid) && /power|potencia/.test(eid))) return "power";
  if (["door", "garage_door", "opening"].includes(dc)) return "doors";
  if (dc === "window") return "windows";
  if (["occupancy", "presence", "motion"].includes(dc)) return "presence";
  if (dc === "moisture") return "leaks";
  return null;
}
const ruleThr = (r) => { const m = /^\s*>=?\s*(-?\d+(?:[.,]\d+)?)/.exec(String(r?.state ?? "")); return m ? Number(m[1].replace(",", ".")) : null; };

/* Filtro de entidades, auto-entities y listas de entidades → Radar WOW o Consumption WOW */
function mapList(hass, card, t) {
  const from = SRC_L[t] || t.replace("custom:", "");
  const title = card.card?.title || card.title;
  if (t === "entity-filter") {
    const rows = (card.entities || []).filter((r) => typeof r === "string" || r?.entity);
    const ids = rows.map(entOf).filter((id) => hass.states[id]);
    if (!ids.length) return null;
    const kind = listKind(hass, ids), extra = { entities: rows.filter((r) => hass.states[entOf(r)]).map(rowEntry) };
    if (card.show_empty === false && kind !== "power") extra.hide_when_empty = true;
    if (kind === "power") {
      const th = thrOf(card);
      if (th !== null) extra.threshold = th;
      return { cards: [listCard(kind, card, title, extra)], cat: "consumo", from, what: title || plural(ids.length, "aparato") };
    }
    const sts = statesOf(card).map((x) => x.toLowerCase());
    if (kind) {
      const odd = sts.length && !sts.every((x) => RADAR_ON.includes(x));
      return { cards: [listCard(kind, card, title, extra)], cat: "radar", low: !!odd, note: odd ? `Filtraba por «${sts.join(", ")}»: Radar enseña ${ACTIVE_W[kind]}` : null, from, what: title || plural(ids.length, "entidad", "entidades") };
    }
    if (sts.length) return { cards: [listCard("custom", card, title, { ...extra, active_states: sts.join(", ") })], cat: "radar", low: true, note: "Mezcla tipos: queda en modo personalizado, revisa los estados", from, what: title || plural(ids.length, "entidad", "entidades") };
    return { skip: "Filtra entidades de tipos distintos: cámbiala a mano por Radar WOW (modo personalizado)", cat: "radar", from, what: title };
  }
  if (t === "custom:auto-entities") {
    const inc = [].concat(card.filter?.include || []), exc = [].concat(card.filter?.exclude || []);
    if (!inc.length || (card.entities || []).length) return { skip: "Mezcla una lista fija con filtros: cámbiala a mano", cat: "radar", from, what: title };
    const kinds = inc.map(ruleKind);
    if (kinds.some((k) => !k) || new Set(kinds).size > 1) return { skip: "Usa filtros que no sé traducir: cámbiala a mano por Radar WOW o Consumption WOW", cat: "radar", from, what: title };
    const kind = kinds[0], extra = {};
    const pats = [];
    exc.forEach((r) => { [r?.entity_id, r?.name].forEach((v) => { if (typeof v === "string" && v && !v.startsWith("/")) pats.push(v); }); });
    if (kind === "power") {
      const th = inc.map(ruleThr).find((x) => x !== null);
      if (th !== null && th !== undefined) extra.threshold = th;
      if (pats.length) extra.exclude = pats;
    } else {
      const ex = pats.filter((x) => x.includes("*") || hass.states[x]), pre = pats.filter((x) => !ex.includes(x));
      if (ex.length) extra.exclude = ex;
      if (pre.length) extra.exclude_prefix = pre.join(", ");
      const area = areaIdByName(hass, inc.find((r) => r.area)?.area);
      if (area) extra.area = area;
      if (card.show_empty === false) extra.hide_when_empty = true;
    }
    return { cards: [listCard(kind, card, title, extra)], cat: catOfKind(kind), from, what: title || (kind === "power" ? "Consumos" : CATS.radar.l), note: "Las buscará sola, igual que hacía el filtro" };
  }
  // lista fija (entidades o vistazo) de 3 o más filas del mismo tipo
  const rows = (card.entities || []).filter((r) => typeof r === "string" || r?.entity);
  const ids = rows.map(entOf);
  if (ids.length < 3 || !ids.every((id) => hass.states[id])) return null;
  const kind = listKind(hass, ids);
  if (!kind) return null;
  const extra = { entities: rows.map(rowEntry) };
  if (kind === "power") return { cards: [listCard(kind, card, title, extra)], cat: "consumo", from, what: title || plural(ids.length, "aparato"), note: "Solo se ven los que pasan de 10 W, ordenados por consumo" };
  return { cards: [listCard(kind, card, title, extra)], cat: "radar", low: true, note: `Antes salían todas; Radar solo enseña ${ACTIVE_W[kind]}`, from, what: title || plural(ids.length, "entidad", "entidades") };
}

/* Listas de un mismo tipo → Person WOW, Cover WOW (grupo) o Control WOW */
const CONTROL_DOMS = ["input_boolean", "switch", "light", "fan", "automation", "siren", "humidifier", "button", "input_button", "scene", "script", "timer"];
const isControl = (hass, id) => { const d = id.split(".")[0]; return CONTROL_DOMS.includes(d) || (d === "sensor" && hass.states[id]?.attributes?.device_class === "timestamp"); };
const isGate = (hass, id) => ["garage", "gate", "door"].includes(hass.states[id]?.attributes?.device_class);
const rowFull = (r) => { if (typeof r === "string") return r; const o = { entity: r.entity }; if (r.name) o.name = r.name; if (typeof r.icon === "string") o.icon = r.icon; return Object.keys(o).length > 1 ? o : r.entity; };
function mapGroup(hass, card, t) {
  const all = card.entities || [], rows = all.filter((r) => typeof r === "string" || r?.entity);
  const ids = rows.map(entOf);
  if (!ids.length || !ids.every((id) => typeof id === "string" && hass.states[id])) return null;
  const from = SRC_L[t] || t.replace("custom:", ""), title = typeof card.title === "string" ? card.title : null, extraRows = all.length - rows.length;
  const keep = (c) => {
    if (card.visibility) c.visibility = card.visibility;
    if (card.view_layout) c.view_layout = card.view_layout;
    if (card.grid_options?.columns !== undefined) c.grid_options = { columns: card.grid_options.columns };
    return c;
  };
  const lost = extraRows ? "Se quitan los separadores y títulos de sección" : null;
  const doms = ids.map((id) => id.split(".")[0]);
  if (doms.every((d) => d === "person")) {
    const c = keep({ type: "custom:person-wow-card", entities: rows.map(rowFull) });
    if (title !== null) c.title = title;
    return { cards: [c], cat: "person", low: !!extraRows, note: lost, from, what: title || plural(ids.length, "persona") };
  }
  if (ids.length >= 2 && doms.every((d) => d === "cover") && !ids.some((id) => isGate(hass, id))) {
    const c = keep({ type: "custom:cover-wow-group-card", entities: rows.map(rowFull) });
    if (title) c.name = title;
    return { cards: [c], cat: "cover", low: !!extraRows, note: lost, from, what: title || plural(ids.length, "ventana") };
  }
  if (ids.length >= 2 && doms.every((d) => d === "scene")) {
    const c = keep({ type: "custom:scene-wow-card", entities: rows.map((r) => (typeof r === "string" ? r : r.name ? { entity: r.entity, name: r.name } : r.entity)) });
    if (title) c.name = title;
    return { cards: [c], cat: "scene", low: !!extraRows, note: lost, from, what: title || plural(ids.length, "escena") };
  }
  if (ids.every((id) => isControl(hass, id))) {
    const c = keep({ type: "custom:control-wow-card", entities: rows.map(rowFull) });
    if (title) c.title = title;
    return { cards: [c], cat: "control", low: !!extraRows, note: lost, from, what: title || (ids.length === 1 ? rows[0]?.name || hass.states[ids[0]]?.attributes?.friendly_name || ids[0] : plural(ids.length, "control", "controles")) };
  }
  return null;
}
/* Lista que mezcla controles con otras entidades (sensores…) → Control WOW con todas sus filas:
   los controles se pueden usar y el resto enseña su valor, como en la lista de entidades */
function mixedControl(hass, card, t) {
  const all = card.entities || [], rows = all.filter((r) => typeof r === "string" || r?.entity), ids = rows.map(entOf);
  if (!ids.length || !ids.every((id) => typeof id === "string" && hass.states[id]) || !ids.some((id) => isControl(hass, id))) return null;
  const others = ids.filter((id) => !isControl(hass, id)).length, extraRows = all.length - rows.length;
  const c = { type: "custom:control-wow-card", entities: rows.map(rowFull) };
  if (typeof card.title === "string" && card.title) c.title = card.title;
  if (card.visibility) c.visibility = card.visibility;
  if (card.view_layout) c.view_layout = card.view_layout;
  if (card.grid_options?.columns !== undefined) c.grid_options = { columns: card.grid_options.columns };
  const notes = [];
  if (others) notes.push(`${plural(others, "fila enseña", "filas enseñan")} su valor, como ahora`);
  if (extraRows) notes.push("se quitan los separadores");
  return { cards: [c], cat: "control", low: !!extraRows, note: notes.join(" · ") || null, from: SRC_L[t] || t.replace("custom:", ""), what: card.title || `${(typeof rows[0] === "object" && rows[0].name) || hass.states[ids[0]]?.attributes?.friendly_name || ids[0]}${ids.length > 1 ? ` y ${ids.length - 1} más` : ""}` };
}
const ALARM_MODES = { arm_away: "away", arm_home: "home", arm_night: "night", arm_vacation: "vacation", arm_custom_bypass: "custom" };

/* Lista de sensores del BMS → una Battery Health WOW */
function bmsField(hass, id) {
  const st = hass.states[id];
  if (!st || !id.startsWith("sensor.")) return null;
  const nm = `${id} ${st.attributes?.friendly_name || ""}`.toLowerCase(), u = String(st.attributes?.unit_of_measurement || "").toLowerCase();
  const cell = /cell|celda/.test(nm), mn = /\bmin|lowest|m[ií]n/.test(nm), mx = /\bmax|highest|m[aá]x/.test(nm);
  if (/\bsoh\b|_soh\b|state_of_health|salud/.test(nm)) return "soh_entity";
  if (/cycle|ciclo/.test(nm)) return "cycles_entity";
  if (cell && (u === "v" || u === "mv" || /volt|tensi/.test(nm))) return mx ? "cell_voltage_max_entity" : mn ? "cell_voltage_min_entity" : null;
  if (cell && (u === "°c" || /temp/.test(nm))) return mx ? "cell_temp_max_entity" : mn ? "cell_temp_min_entity" : null;
  if (/\bsoc\b|_soc\b|state_of_charge|estado_de_carga/.test(nm)) return "soc_entity";
  if (/bms|bater|battery/.test(nm) && u === "v") return "voltage_entity";
  if (/bms|bater|battery/.test(nm) && u === "a") return "current_entity";
  return null;
}
function mapBms(hass, card, t) {
  const rows = (card.entities || []).filter((r) => typeof r === "string" || r?.entity);
  if (rows.length < 2) return null;
  const f = rows.map((r) => bmsField(hass, entOf(r)));
  if (f.some((x) => !x) || new Set(f).size !== f.length || !f.some((x) => /soh|cell_voltage|cell_temp_max/.test(x))) return null;
  const c = { type: "custom:battery-health-wow-card" };
  rows.forEach((r, i) => { c[f[i]] = entOf(r); });
  if (card.title) c.name = card.title;
  if (card.visibility) c.visibility = card.visibility;
  if (card.view_layout) c.view_layout = card.view_layout;
  return { cards: [c], cat: "battery", low: true, note: "Revisa que cada sensor esté en su sitio", from: SRC_L[t] || t, what: card.title || "Sensores del BMS" };
}

function baseKeep(card, target, extra = {}) {
  const c = { type: `custom:${target}`, ...extra };
  if (card.name && typeof card.name === "string") c.name = card.name;
  if (card.visibility) c.visibility = card.visibility;
  if (card.view_layout) c.view_layout = card.view_layout;
  const g = card.grid_options;
  // el tamaño se conserva si cabe la tarjeta WOW; si no, se usa el suyo
  if (g && ((g.rows !== undefined && Number(g.rows) >= 2) || ["temperature-wow-card", "door-wow-card", "cover-wow-card", "person-wow-card", "control-wow-card", "light-wow-card", "control-wow-button", "scene-wow-card"].includes(target))) c.grid_options = { ...g };
  else if (g && g.columns !== undefined) c.grid_options = { columns: g.columns };
  return c;
}

function mapFlow(card) {
  const e = card.entities || {}, out = { type: "custom:energy-flow-wow-card" };
  const inv = String(card.inverted_entities || "");
  const ent = (x) => (typeof x === "string" ? x : x?.entity);
  if (ent(e.solar) && typeof ent(e.solar) === "string") out.solar_entity = ent(e.solar);
  const g = e.grid, ge = typeof g === "string" ? g : g?.entity;
  if (typeof ge === "string") { out.grid_entity = ge; if (!!g?.invert_state !== inv.includes("grid")) out.grid_invert = true; }
  else if (ge && typeof ge === "object") { if (ge.consumption) out.grid_buy_entity = ge.consumption; if (ge.production) out.grid_sell_entity = ge.production; }
  const b = e.battery, be = typeof b === "string" ? b : b?.entity;
  // en power-flow-card(-plus) la batería es positiva al descargar; en la WOW, al cargar
  if (typeof be === "string") { out.battery_power_entity = be; if (!(!!b?.invert_state !== inv.includes("battery"))) out.battery_power_invert = true; }
  else if (be && typeof be === "object") { if (be.consumption) out.battery_discharge_entity = be.consumption; if (be.production) out.battery_charge_entity = be.production; }
  const soc = b?.state_of_charge || e.battery?.state_of_charge;
  if (typeof soc === "string") out.battery_soc_entity = soc;
  const h = ent(e.home);
  if (typeof h === "string") out.home_entity = h;
  if (card.visibility) out.visibility = card.visibility;
  if (card.view_layout) out.view_layout = card.view_layout;
  return out.solar_entity || out.grid_entity || out.grid_buy_entity || out.battery_power_entity || out.battery_charge_entity ? out : null;
}

/* Analiza una tarjeta: qué se puede hacer con ella */
function analyse(hass, card) {
  const t = card.type;
  if (typeof t !== "string" || /-wow(-group)?-(card|button)$/.test(t)) return null;
  const nameOf = (id, row) => (row && typeof row === "object" && row.name) || hass.states[id]?.attributes?.friendly_name || id;
  if (FLOW.includes(t)) {
    const f = mapFlow(card);
    if (!f) return { skip: "No encuentro sus sensores de potencia", cat: "energy", from: SRC_L[t] };
    return { cards: [f], cat: "energy", from: SRC_L[t], what: "Flujo de energía", note: "Revisa el sentido de batería y red" };
  }
  if (ENERGY_NATIVE.includes(t)) return { skip: "Usa los datos del panel de Energía de HA (kWh): no tiene equivalente directo", cat: "energy", from: t.replace(/^energy-/, "Energía · ") };
  if (OTHER_FLOW.includes(t)) return { skip: "Tiene una configuración propia del inversor: cámbiala a mano por Energy Flow WOW", cat: "energy", from: t.replace("custom:", "") };
  if (t === "entity-filter" || t === "custom:auto-entities") return mapList(hass, card, t);
  const one = t === "custom:timer-bar-card" && card.entity && !card.entities;
  if (MULTI.includes(t) && !one) { const L = mapBms(hass, card, t) || mapGroup(hass, card, t) || mapList(hass, card, t); if (L) return L; }
  let rows = null;
  if (SINGLE.includes(t) || one) rows = [card.entity ?? card.entities?.[0]];
  else if (t === "custom:mini-graph-card" && (card.entities || []).length === 1) rows = [card.entities[0]];
  else if (MULTI.includes(t)) rows = (card.entities || []).filter((r) => typeof r === "string" || r?.entity);
  if (!rows || !rows.length || rows.some((r) => typeof entOf(r) !== "string")) return null;
  const multi = MULTI.includes(t) && !one;
  const maps = rows.map((r) => { let m = mapEntity(hass, entOf(r)); if (m?.single && multi) m = null; return { r, id: entOf(r), m }; });
  if (WEATHER_CARDS.includes(t) && maps[0].m?.type !== "weather-wow-card") return null;
  if (t === "button" && maps[0].m?.type && !["energy-wow-card", "climate-wow-card", "temperature-wow-card", "light-wow-card", "control-wow-button", "scene-wow-card"].includes(maps[0].m.type)) return null;
  if (LIGHT_CARDS.includes(t) && maps[0].m?.type !== "light-wow-card") return null;
  if (!WEATHER_CARDS.includes(t) && maps[0].m?.type === "weather-wow-card") return null; // solo se cambian las tarjetas del tiempo
  // las tarjetas de termostato y de persiana solo se cambian por su equivalente
  if (["custom:simple-thermostat", "custom:better-thermostat-ui-card"].includes(t) && maps[0].m?.type !== "climate-wow-card") return null;
  if (t === "custom:mushroom-cover-card" && !["door-wow-card", "cover-wow-card"].includes(maps[0].m?.type)) return null;
  if (["alarm-panel", "custom:mushroom-alarm-control-panel-card", "custom:alarmo-card"].includes(t) && maps[0].m?.type !== "alarm-wow-card") return null;
  if (t === "custom:mushroom-person-card" && maps[0].m?.type !== "person-wow-card") return null;
  // la plantilla de Mushroom solo se cambia si muestra un sensor tal cual (sin plantillas raras en el valor)
  if (t === "custom:mushroom-template-card" && maps[0].m?.type !== "temperature-wow-card") return null;
  const conv = maps.filter((x) => x.m && x.m.type);
  if (multi && conv.length < maps.length) { const M = mixedControl(hass, card, t); if (M) return M; }
  if (!conv.length) {
    const sk = maps.find((x) => x.m?.skip);
    return sk ? { skip: sk.m.skip, cat: sk.m.cat, from: SRC_L[t] || t.replace("custom:", ""), what: nameOf(sk.id, sk.r) } : null;
  }
  const cat = TARGETS[conv[0].m.type].cat;
  if (conv.length < maps.length) return { skip: `Mezcla ${plural(maps.length - conv.length, "entidad", "entidades")} sin tarjeta WOW: cámbiala a mano para no perderlas`, cat, from: SRC_L[t] || t, what: plural(maps.length, "fila") };
  const cards = conv.map((x) => {
    const tt = x.m.type, rows1 = Number(card.grid_options?.rows) === 1;
    const base = conv.length === 1 ? { ...card, name: card.name || (typeof x.r === "object" ? x.r.name : undefined) } : { name: typeof x.r === "object" ? x.r.name : undefined, visibility: card.visibility };
    const rowName = typeof base.name === "string" && base.name ? base.name : null;
    let extra = { entity: x.id };
    if (tt === "battery-health-wow-card") extra = { soh_entity: x.id, compact: true };
    // personas y controles van en lista, aunque sea de una fila
    else if (tt === "person-wow-card") extra = { entities: [rowName ? { entity: x.id, name: rowName } : x.id], title: "" };
    else if (tt === "control-wow-card") extra = { entities: [rowName ? { entity: x.id, name: rowName } : x.id] };
    else if (tt === "cover-wow-card" && rows1) extra.layout = "row";
    // la tarjeta de luz de HA (el dial grande) pasa a la lámpara grande con escenas
    else if (tt === "light-wow-card" && t === "light" && !card.grid_options?.rows) extra.layout = "tile";
    else if (tt === "alarm-wow-card") {
      const r = Number(card.grid_options?.rows) || 0;
      extra.layout = t === "alarm-panel" || r >= 6 ? "full" : r === 1 || (/mushroom/.test(t) && !r) ? "compact" : r === 2 ? "small" : "medium";
      const modes = (Array.isArray(card.states) ? card.states : []).map((x) => ALARM_MODES[x]).filter(Boolean);
      if (modes.length) extra.modes = modes;
    }
    if (tt === "climate-wow-card" && t === "thermostat") extra.layout = "dial";
    // la plantilla de Mushroom usa «primary» como título
    if (t === "custom:mushroom-template-card" && !base.name && typeof card.primary === "string" && !/[{%]/.test(card.primary)) base.name = card.primary;
    const c = baseKeep(base, x.m.type, extra);
    // en la lista de entidades el nombre de la fila
    if (!c.name && typeof x.r === "object" && x.r.name) c.name = x.r.name;
    if (["person-wow-card", "control-wow-card"].includes(tt)) delete c.name; // el nombre va en su fila
    // la alarma tiene sus formatos fijos: se guarda el ancho, el alto lo pone el formato
    if (tt === "alarm-wow-card" && c.grid_options) c.grid_options = card.grid_options?.columns !== undefined ? { columns: card.grid_options.columns } : undefined;
    if (c.grid_options === undefined) delete c.grid_options;
    return c;
  });
  // la tarjeta de entidades tenía título: se conserva como encabezado
  if (cards.length > 1 && card.title) cards.unshift({ type: "heading", heading: card.title, ...(card.visibility ? { visibility: card.visibility } : {}) });
  const tpl = t === "custom:mushroom-template-card";
  const low = tpl || conv.some((x) => x.m.low);
  return { cards, cat, low, note: tpl ? "Era una plantilla: comprueba que enseña lo mismo" : conv.find((x) => x.m.why)?.m.why, from: SRC_L[t] || t.replace("custom:", ""), what: conv.length === 1 ? (typeof card.name === "string" && card.name) || nameOf(conv[0].id, conv[0].r) : plural(conv.length, "fila") };
}

/* Recorre un panel y devuelve cada tarjeta con su ruta.
 * Entra en cualquier contenedor (pilas, cuadrículas, secciones, condicionales, expander, swipe, layout-card,
 * stack-in-card, tabbed-card, state-switch, button-card con tarjetas dentro…), pero no en filas de entidades,
 * chips, condiciones ni estilos. */
const NOWALK = new Set(["entities", "chips", "elements", "visibility", "conditions", "condition", "tap_action", "hold_action", "double_tap_action", "icon_tap_action", "icon_hold_action", "icon_double_tap_action", "card_mod", "styles", "style", "grid_options", "view_layout", "layout_options", "layout", "features", "badges", "variables", "state", "theme", "filter", "options", "sort"]);
function walk(node, path, out) {
  if (Array.isArray(node)) { node.forEach((n, i) => walk(n, [...path, i], out)); return; }
  if (!node || typeof node !== "object") return;
  const last = path[path.length - 1], prev = path[path.length - 2];
  const isCard = typeof node.type === "string" && ((typeof last === "number" && prev === "cards") || last === "card" || (typeof last === "string" && prev === "states"));
  if (isCard) out.push({ card: node, path });
  Object.keys(node).forEach((k) => { const v = node[k]; if (v && typeof v === "object" && !NOWALK.has(k)) walk(v, [...path, k], out); });
}
const isUnder = (p, q) => q.length > p.length && p.every((x, i) => q[i] === x);
function where(cfg, path) {
  const v = cfg.views?.[path[1]];
  const vt = v ? v.title || (v.path ? `/${v.path}` : `Vista ${path[1] + 1}`) : "";
  let sec = "";
  if (path[2] === "sections") {
    const s = v.sections?.[path[3]], h = (s?.cards || []).find((c) => c.type === "heading");
    sec = h?.heading || s?.title || "";
  }
  return [vt, sec].filter(Boolean).join(" · ");
}
function secOf(cfg, path) {
  if (path[0] !== "views" || path[2] !== "sections") return "";
  const s = cfg.views?.[path[1]]?.sections?.[path[3]], h = (s?.cards || []).find((c) => c.type === "heading");
  return h?.heading || s?.title || "";
}
const listOf = (v) => (Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : []).map((x) => String(x).trim()).filter(Boolean);
const cmpPath = (a, b) => { for (let i = 0; i < Math.min(a.length, b.length); i++) { if (a[i] === b[i]) continue; return typeof a[i] === "number" && typeof b[i] === "number" ? a[i] - b[i] : String(a[i]).localeCompare(String(b[i])); } return a.length - b.length; };
function applyTo(cfg, items) {
  const c = clone(cfg);
  [...items].sort((x, y) => cmpPath(y.path, x.path)).forEach((it) => {
    const parent = it.path.slice(0, -1).reduce((o, k) => o[k], c), key = it.path[it.path.length - 1];
    if (typeof key === "number") parent.splice(key, 1, ...clone(it.cards));
    else parent[key] = it.cards.length === 1 ? clone(it.cards[0]) : { type: "vertical-stack", cards: clone(it.cards) };
  });
  return c;
}

/* YAML sencillo para los paneles en modo YAML */
function toYaml(v, ind = "") {
  const sc = (x) => {
    if (x === null || x === undefined) return "null";
    if (typeof x === "boolean" || typeof x === "number") return String(x);
    const s = String(x);
    return /^[\w./@%°+-][\w ./@%°:+-]*$/.test(s) && !/: |:$|^(true|false|null|yes|no|on|off|-?\d[\d.e+-]*)$/i.test(s) ? s : JSON.stringify(s);
  };
  if (Array.isArray(v)) {
    if (!v.length) return "[]";
    return v.map((x) => (x && typeof x === "object" && !Array.isArray(x) && Object.keys(x).length ? `${ind}- ${toYaml(x, ind + "  ").replace(/^\s+/, "")}` : `${ind}- ${x && typeof x === "object" ? toYaml(x, ind + "  ").trim() : sc(x)}`)).join("\n");
  }
  if (v && typeof v === "object") {
    const ks = Object.keys(v);
    if (!ks.length) return "{}";
    return ks.map((k) => { const x = v[k]; return x && typeof x === "object" && (Array.isArray(x) ? x.length : Object.keys(x).length) ? `${ind}${k}:\n${toYaml(x, ind + "  ")}` : `${ind}${k}: ${x && typeof x === "object" ? (Array.isArray(x) ? "[]" : "{}") : sc(x)}`; }).join("\n");
  }
  return ind + sc(v);
}

function isDark(hass, cfg) {
  if (cfg?.theme === "dark") return true;
  if (cfg?.theme === "light") return false;
  const d = hass?.themes?.darkMode;
  if (typeof d === "boolean") return d;
  try { return window.matchMedia("(prefers-color-scheme: dark)").matches; } catch (e) { return true; }
}

const IC = {
  wand: '<path d="M4 20 14.5 9.5M14.5 9.5l1.8-1.8a1.6 1.6 0 0 1 2.3 2.3L16.8 11.8M14.5 9.5l2.3 2.3"/><path d="M8 3.5v3M6.5 5h3M18.5 14v3M17 15.5h3M13 3l.6 1.3L15 5l-1.4.6L13 7l-.6-1.4L11 5l1.4-.7z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  down: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  warn: '<path d="M12 3.5 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.2v.1"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.3 7.5 9.5 4.3-1.2 7.5-4.9 7.5-9.5V6z"/><path d="m8.8 12 2.3 2.3 4.2-4.3"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.3-4.3"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.6"/><rect x="13" y="4" width="7" height="7" rx="1.6"/><rect x="4" y="13" width="7" height="7" rx="1.6"/><rect x="13" y="13" width="7" height="7" rx="1.6"/>',
};
const ico = (k, c = "ic") => `<svg class="${c}" viewBox="0 0 24 24">${IC[k]}</svg>`;

const CSS = `
:host{display:block}
ha-card{display:block;position:relative;overflow:hidden;isolation:isolate;border-radius:var(--ha-card-border-radius,12px);background:#14161c;border:1px solid rgba(255,255,255,.07);color:#fff;font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased;--rgb:255,194,61;--ink:255,255,255;--bg2:rgba(255,255,255,.045);--ln:rgba(255,255,255,.08);--mut:rgba(255,255,255,.62)}
ha-card.lt{background:#fff;border-color:rgba(15,23,42,.08);color:#1b1f2a;--ink:15,23,42;--bg2:rgba(15,23,42,.035);--ln:rgba(15,23,42,.08);--mut:rgba(15,23,42,.58);box-shadow:var(--ha-card-box-shadow,0 1px 3px rgba(15,23,42,.06))}
.glow{position:absolute;inset:-30% -10% auto auto;width:70%;height:90%;background:radial-gradient(closest-side,rgba(var(--rgb),.35),transparent);opacity:.5;z-index:-1;pointer-events:none}
.lt .glow{opacity:.35}
.ic{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;flex:none}
.wrap{padding:16px}
.hd{display:flex;align-items:center;gap:12px}
.bdg{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:rgba(var(--rgb),.16);color:rgb(var(--rgb));flex:none}
.lt .bdg{color:color-mix(in srgb,rgb(var(--rgb)) 70%,#000)}
.bdg .ic{width:22px;height:22px}
.ti{font-size:17px;font-weight:600;letter-spacing:-.01em}
.st{font-size:13px;color:var(--mut);margin-top:2px;line-height:1.4}
.btn{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:10px 16px;border-radius:12px;font-size:14px;font-weight:600;background:rgba(var(--ink),.08);transition:background .2s,transform .15s,box-shadow .2s,opacity .2s;-webkit-tap-highlight-color:transparent;white-space:nowrap}
.btn:hover{background:rgba(var(--ink),.13)}
.btn:active{transform:scale(.96)}
.btn:focus-visible,.row:focus-visible,.chip:focus-visible,.cb:focus-visible{outline:2px solid rgb(var(--rgb));outline-offset:2px}
.btn.pri{background:rgb(var(--rgb));color:#16130a;box-shadow:0 6px 20px rgba(var(--rgb),.3)}
.btn.pri:hover{filter:brightness(1.06)}
.btn[disabled]{opacity:.45;pointer-events:none}
.btn.sm{padding:7px 12px;font-size:13px;border-radius:10px}
.btn.ghost{background:transparent;color:var(--mut)}
.btn.ghost:hover{background:rgba(var(--ink),.06)}
.go{margin-top:14px;width:100%}
.safe{display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--mut);margin-top:10px;justify-content:center}
.safe .ic{width:15px;height:15px;color:rgb(74,222,128)}
.sec{margin-top:18px}
.sh{font-size:11.5px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;color:var(--mut);margin:0 0 8px;display:flex;align-items:center;gap:8px}
.hist{display:flex;flex-direction:column;gap:6px}
.hi{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;background:var(--bg2);font-size:13.5px}
.hi .tx{flex:1;min-width:0}
.hi .tx b{font-weight:600}
.hi .tx small{display:block;color:var(--mut);font-size:12px;margin-top:1px}
.hi.done{opacity:.6}
.prog{margin-top:14px}
.bar{height:6px;border-radius:3px;background:rgba(var(--ink),.08);overflow:hidden}
.bar i{display:block;height:100%;width:0;background:rgb(var(--rgb));border-radius:3px;transition:width .3s cubic-bezier(.2,.8,.2,1);box-shadow:0 0 10px rgba(var(--rgb),.6)}
.pl{font-size:13px;color:var(--mut);margin-top:8px}
.chips{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
.chip{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:7px;padding:7px 12px;border-radius:999px;font-size:13px;font-weight:500;background:var(--bg2);border:1px solid var(--ln);transition:background .2s,border-color .2s,color .2s;-webkit-tap-highlight-color:transparent}
.chip i{width:8px;height:8px;border-radius:50%;background:rgb(var(--c));opacity:.5}
.chip b{font-weight:600;font-variant-numeric:tabular-nums;opacity:.7}
.chip.on{background:rgba(var(--c),.16);border-color:rgba(var(--c),.5)}
.chip.on i{opacity:1;box-shadow:0 0 8px rgba(var(--c),.8)}
.chip[disabled]{opacity:.4;pointer-events:none}
.dash.hid{display:none}
.tools{display:flex;align-items:center;gap:8px;margin-top:14px;font-size:13px;color:var(--mut);flex-wrap:wrap}
.seg{display:inline-flex;padding:3px;border-radius:12px;background:var(--bg2);border:1px solid var(--ln)}
.seg button{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:9px;font-size:13px;font-weight:500;color:var(--mut);transition:background .2s,color .2s;-webkit-tap-highlight-color:transparent}
.seg button:hover{color:inherit}
.seg button.on{background:rgba(var(--ink),.1);color:inherit;font-weight:600}
.seg button:focus-visible{outline:2px solid rgb(var(--rgb));outline-offset:1px}
.seg .ic{width:15px;height:15px}
.groups{overflow:auto;overscroll-behavior:contain;margin:0 -4px;padding:0 4px}
.dh .vi{--mdc-icon-size:20px;width:20px;height:20px;display:inline-flex;color:var(--mut);flex:none}
.dh .gt{display:flex;flex-direction:column;min-width:0;line-height:1.25}
.dh .gt span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dh .gt small{font-size:11.5px;font-weight:500;color:var(--mut)}
.cb.mix{background:rgba(var(--c),.3);border-color:rgb(var(--c))}
.bulk{display:flex;align-items:center;gap:10px;margin-top:14px;padding:0 12px}
.bulk .ml{font-size:13.5px;font-weight:500;cursor:pointer;user-select:none}
.bulk .sp{flex:1}
.bulk .btn .fch{width:15px;height:15px;transform:rotate(90deg);transition:transform .25s cubic-bezier(.2,.8,.2,1)}
.bulk .btn .fch.up{transform:rotate(-90deg)}
.dh{cursor:pointer;user-select:none}
.gf{all:unset;cursor:pointer;width:28px;height:28px;border-radius:8px;display:grid;place-items:center;color:var(--mut);flex:none;transition:background .15s}
.gf:hover{background:rgba(var(--ink),.07)}
.gf:focus-visible{outline:2px solid rgb(var(--rgb))}
.gf .ic{transform:rotate(90deg);transition:transform .25s cubic-bezier(.2,.8,.2,1)}
.dash.fold .gf .ic{transform:none}
.dash.fold .row,.dash.fold .pv{display:none !important}
.cb.mix .ic{opacity:.7;transform:none}
.dash{margin-top:14px;border:1px solid var(--ln);border-radius:16px;overflow:hidden}
.dh{display:flex;align-items:center;gap:10px;padding:10px 12px;background:var(--bg2);font-size:14px;font-weight:600}
.dh small{font-weight:500;color:var(--mut);font-size:12.5px}
.dh .sp{flex:1}
.ro{font-size:12px;font-weight:600;padding:2px 8px;border-radius:999px;background:rgba(250,204,21,.16);color:rgb(180,140,10)}
ha-card:not(.lt) .ro{color:rgb(250,204,21)}
.row{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:10px;padding:10px 12px;border-top:1px solid var(--ln);cursor:pointer;transition:background .15s;outline:none}
.row:hover{background:rgba(var(--ink),.03)}
.row.hid{display:none}
.cb{all:unset;cursor:pointer;width:22px;height:22px;border-radius:7px;border:1.6px solid rgba(var(--ink),.3);display:grid;place-items:center;transition:background .15s,border-color .15s;flex:none}
.cb .ic{width:14px;height:14px;stroke-width:3;opacity:0;transform:scale(.6);transition:opacity .15s,transform .15s;color:#16130a}
.cb.on{background:rgb(var(--c));border-color:rgb(var(--c))}
.cb.on .ic{opacity:1;transform:none}
.cb[disabled]{opacity:.35;pointer-events:none}
.mid{min-width:0}
.ln1{display:flex;align-items:center;gap:6px;font-size:14px;min-width:0;flex-wrap:wrap}
.ln1 .fr{color:var(--mut)}
.ln1 .ar{width:14px;height:14px;color:var(--mut)}
.ln1 .to{font-weight:600;color:rgb(var(--c))}
.lt .ln1 .to{color:color-mix(in srgb,rgb(var(--c)) 70%,#000)}
.ln2{font-size:12px;color:var(--mut);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ln2 .wn{color:rgb(234,160,20)}
.chv{width:18px;height:18px;color:var(--mut);transition:transform .25s cubic-bezier(.2,.8,.2,1)}
.row.open .chv{transform:rotate(90deg)}
.pv{display:none;padding:8px 12px 14px 44px;border-top:1px dashed var(--ln);container-type:inline-size}
.pv.open{display:block;animation:pin .25s cubic-bezier(.2,.8,.2,1)}
.cmp{display:grid;grid-template-columns:minmax(0,1fr) 28px minmax(0,1fr);gap:8px;align-items:start}
.cmp.stack{grid-template-columns:minmax(0,1fr)}
.cmp.stack .cmpar{justify-self:center}
.cmp.stack .cmpar .ic,.cmp .cmpar .ic{transition:transform .25s}
.cmp.stack .cmpar .ic{transform:rotate(90deg)}
.cmpar{align-self:center;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:rgba(var(--rgb),.16);color:rgb(var(--rgb));margin-top:20px}
.lt .cmpar{color:color-mix(in srgb,rgb(var(--rgb)) 70%,#000)}
.cmp.stack .cmpar{margin-top:0}
.side{min-width:0}
.pvl.nw{color:rgb(var(--rgb));font-weight:600}
.lt .pvl.nw{color:color-mix(in srgb,rgb(var(--rgb)) 70%,#000)}
.old{opacity:.92;pointer-events:none}
.old .pvc{filter:saturate(.85)}
.pvel{display:block;height:100%}
.pvn{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--mut);margin-top:10px}
.pvn .ic{width:14px;height:14px;color:rgb(74,222,128)}
@container (max-width:460px){.cmp{grid-template-columns:minmax(0,1fr)}.cmp .cmpar{justify-self:center;margin-top:0}.cmp .cmpar .ic{transform:rotate(90deg)}}
.pvg{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin-top:6px}
.pvc{height:120px;position:relative}
.pvc.auto{height:auto;min-height:56px}
.pvc.r1{height:56px}.pvc.r3{height:184px}.pvc.r4{height:248px}
.pvl{font-size:12px;color:var(--mut)}
.miss{font-size:13px;color:var(--mut);padding:10px 12px;border-radius:12px;background:var(--bg2);margin-top:8px}
.skips{margin-top:14px}
.skips summary{cursor:pointer;font-size:13px;color:var(--mut);padding:6px 2px;list-style:none;display:flex;align-items:center;gap:6px}
.skips summary::-webkit-details-marker{display:none}
.skips summary .ic{width:15px;height:15px;transition:transform .2s}
.skips[open] summary .ic{transform:rotate(90deg)}
.sk{font-size:13px;padding:8px 12px;border-radius:10px;background:var(--bg2);margin-top:6px;line-height:1.45}
.sk small{display:block;color:var(--mut);font-size:12px}
.note{display:flex;gap:10px;align-items:flex-start;font-size:13px;line-height:1.45;padding:10px 12px;border-radius:12px;background:rgba(250,204,21,.12);margin-top:12px}
.note .ic{color:rgb(234,160,20);margin-top:1px}
.note.err{background:rgba(248,113,113,.13)}
.note.err .ic{color:rgb(239,68,68)}
.note.ok{background:rgba(74,222,128,.13)}
.note.ok .ic{color:rgb(34,197,94)}
.note .acts{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}
.foot{position:sticky;bottom:0;margin:16px -16px -16px;padding:12px 16px;display:flex;align-items:center;gap:12px;border-top:1px solid var(--ln);background:inherit;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
.foot .sum{flex:1;font-size:13px;color:var(--mut);line-height:1.35}
.foot .sum b{color:inherit;font-weight:600}
ha-card:not(.lt) .foot{background:rgba(20,22,28,.92)}
.lt .foot{background:rgba(255,255,255,.92)}
.empty{text-align:center;padding:22px 8px 6px}
.empty .big{width:54px;height:54px;border-radius:16px;margin:0 auto 10px;display:grid;place-items:center;background:rgba(74,222,128,.14);color:rgb(34,197,94)}
.empty .big .ic{width:28px;height:28px}
.empty b{font-size:15px}
.empty p{font-size:13px;color:var(--mut);margin:6px 0 0;line-height:1.5}
.done-list{display:flex;flex-direction:column;gap:6px;margin-top:10px}
.fade{animation:pin .3s cubic-bezier(.2,.8,.2,1)}
@keyframes pin{from{opacity:0;transform:translateY(6px)}}
@media (prefers-reduced-motion:reduce){*{animation:none !important;transition:none !important}}
`;

class WowMigratorCard extends HTMLElement {
  constructor() { super(); this.s = { step: "idle", hist: null }; }
  static getStubConfig() { return {}; }
  static getConfigElement() { return document.createElement("wow-migrator-editor"); }
  setConfig(c) {
    this._config = { group_by: "dashboard", size: "full", ...(c || {}) };
    this.s.group = this._config.group_by === "view" ? "view" : "dashboard";
    this._render();
  }
  getCardSize() { return 6; }
  getGridOptions() { return { columns: this._config?.size === "half" ? 6 : 12, min_columns: 6 }; }
  set hass(h) {
    const first = !this._hass;
    this._hass = h;
    this._theme();
    if (first) { this._render(); this._loadHist(); }
    // las vistas previas abiertas (la tarjeta actual y la WOW) siguen en vivo
    if (this._pvEls?.length) { this._pvEls = this._pvEls.filter((el) => el.isConnected); this._pvEls.forEach((el) => { try { el.hass = h; } catch (e) { /* tarjeta con error */ } }); }
  }
  get hass() { return this._hass; }
  _theme() { const c = this.shadowRoot?.querySelector("ha-card"); if (c) c.classList.toggle("lt", !isDark(this._hass, this._config)); }

  /* ---------- datos guardados (copias) ---------- */
  async _loadHist() {
    try { const r = await this._hass.callWS({ type: "frontend/get_user_data", key: WM_KEY }); this.s.hist = r?.value?.runs || []; }
    catch (e) { this.s.hist = []; }
    if (this.s.step === "idle") this._render();
  }
  async _saveHist() {
    this.s.hist = (this.s.hist || []).slice(0, WM_KEEP);
    await this._hass.callWS({ type: "frontend/set_user_data", key: WM_KEY, value: { runs: this.s.hist } });
  }

  /* ---------- buscar ---------- */
  async scan() {
    const h = this._hass;
    this.s = { ...this.s, step: "scan", prog: 0, progT: "Buscando tus paneles…", err: null };
    this._render();
    let list = [];
    try { list = await h.callWS({ type: "lovelace/dashboards/list" }); }
    catch (e) { this.s.step = "idle"; this.s.err = "No he podido leer la lista de paneles. ¿Tienes permisos de administrador?"; this._render(); return; }
    const only = listOf(this._config.dashboards);
    // el panel principal va al final: si es igual que uno de la lista (p. ej. «Resumen»), no se lee dos veces
    const main = { url_path: null, title: "Resumen", mode: "storage", icon: "mdi:view-dashboard", main: true };
    const dashes = [...list.filter((d) => d.url_path && d.url_path !== "lovelace"), main].filter((d) => !only.length || only.includes(d.url_path ?? "lovelace"));
    const seen = new Set();
    const pre = listOf(this._config.categories);
    const out = [], skipped = [];
    for (let i = 0; i < dashes.length; i++) {
      const d = dashes[i];
      this.s.prog = i / dashes.length; this.s.progT = `Leyendo «${d.title || d.url_path}»… ${i + 1} de ${dashes.length}`; this._renderProg();
      let cfg;
      try { cfg = await h.callWS({ type: "lovelace/config", url_path: d.url_path, force: false }); }
      catch (e) { skipped.push({ d, why: e?.code === "config_not_found" ? "Lo genera Home Assistant automáticamente" : "No se ha podido leer" }); continue; }
      if (!cfg || cfg.strategy) { if (!d.main) skipped.push({ d, why: "Lo genera una estrategia automática" }); continue; }
      const sig = JSON.stringify(cfg);
      if (seen.has(sig)) continue; // el mismo panel con dos nombres
      seen.add(sig);
      const cards = []; walk(cfg, [], cards);
      let items = [];
      const skips = [];
      cards.forEach(({ card, path }, k) => {
        const r = analyse(h, card);
        if (!r) return;
        const loc = where(cfg, path);
        if (r.skip) { skips.push({ ...r, loc }); return; }
        const tgt = r.cards.find((c) => /-wow(-group)?-(card|button)$/.test(c.type)).type.replace("custom:", "");
        items.push({ id: `${i}-${k}`, path, cards: r.cards, cat: r.cat, from: r.from, what: r.what, note: r.note, low: r.low, loc, vi: path[0] === "views" ? path[1] : -1, sec: secOf(cfg, path), orig: card, grid: path.includes("sections"), sel: !r.low && (!pre.length || pre.includes(r.cat)), missing: !customElements.get(tgt) ? TARGETS[tgt].file : null });
      });
      // si una tarjeta que se cambia lleva otras dentro, manda la de fuera
      items = items.filter((it) => !items.some((o) => o !== it && isUnder(o.path, it.path)));
      const views = (cfg.views || []).map((v, j) => ({ title: v.title || (v.path ? `/${v.path}` : `Vista ${j + 1}`), icon: typeof v.icon === "string" ? v.icon : null }));
      if (items.length || skips.length) out[d.main ? "unshift" : "push"]({ d, ro: d.mode === "yaml", cfg, items, skips, views });
    }
    this.s.prog = 1; this._renderProg();
    out.forEach((x) => x.items.forEach((it) => { if (it.missing || x.ro) it.sel = false; }));
    const cats = {};
    Object.keys(CATS).forEach((k) => { cats[k] = true; });
    this.s = { ...this.s, step: "review", dash: out, skipped, cats, open: null };
    setTimeout(() => this._render(), 180);
  }

  _all() { return (this.s.dash || []).flatMap((x) => x.items.map((it) => ({ it, x }))); }
  _sel() { return this._all().filter(({ it, x }) => it.sel && !x.ro && !it.missing && this.s.cats[it.cat]); }

  /* ---------- aplicar ---------- */
  async apply() {
    const h = this._hass, sel = this._sel();
    if (!sel.length) return;
    const by = new Map();
    sel.forEach(({ it, x }) => { if (!by.has(x)) by.set(x, []); by.get(x).push(it); });
    this.s = { ...this.s, step: "apply", prog: 0, progT: "Guardando la copia…" };
    this._render();
    const run = { id: Date.now().toString(36), at: Date.now(), cards: 0, dashboards: [] };
    const problems = [];
    // 1. leer de nuevo cada panel y comprobar que no ha cambiado
    for (const [x, items] of by) {
      let fresh;
      try { fresh = await h.callWS({ type: "lovelace/config", url_path: x.d.url_path, force: true }); }
      catch (e) { problems.push(`«${x.d.title}»: no se ha podido leer`); continue; }
      if (!same(fresh, x.cfg)) { problems.push(`«${x.d.title}» ha cambiado mientras revisabas: vuelve a buscar`); continue; }
      const after = applyTo(fresh, items);
      run.dashboards.push({ url_path: x.d.url_path, title: x.d.title, before: fresh, after, cards: items.length, applied: false });
    }
    if (!run.dashboards.length) { this.s.step = "review"; this.s.err = problems.join(". "); this._render(); return; }
    // 2. guardar la copia ANTES de tocar nada
    this.s.hist = [run, ...(this.s.hist || [])];
    try { await this._saveHist(); }
    catch (e) { this.s.hist.shift(); this.s.step = "review"; this.s.err = "No he podido guardar la copia de seguridad, así que no he tocado nada. Inténtalo de nuevo."; this._render(); return; }
    // 3. aplicar
    for (let i = 0; i < run.dashboards.length; i++) {
      const b = run.dashboards[i];
      this.s.prog = (i + 0.5) / run.dashboards.length; this.s.progT = `Cambiando «${b.title}»…`; this._renderProg();
      try { await h.callWS({ type: "lovelace/config/save", url_path: b.url_path, config: b.after }); b.applied = true; run.cards += b.cards; }
      catch (e) { problems.push(`«${b.title}»: ${e?.code === "unauthorized" ? "hace falta ser administrador" : "no se ha podido guardar"}`); }
    }
    run.dashboards = run.dashboards.filter((b) => b.applied);
    if (!run.dashboards.length) this.s.hist.shift();
    try { await this._saveHist(); } catch (e) { /* la copia ya estaba guardada */ }
    this.s.prog = 1; this._renderProg();
    this.s = { ...this.s, step: "done", run: run.dashboards.length ? run : null, problems };
    setTimeout(() => this._render(), 200);
  }

  /* ---------- deshacer ---------- */
  async undo(id, force) {
    const h = this._hass, run = (this.s.hist || []).find((r) => r.id === id);
    if (!run) return;
    this.s.busy = id; this.s.conflict = null; this._render();
    const changed = [];
    if (!force) {
      for (const b of run.dashboards) {
        try { const cur = await h.callWS({ type: "lovelace/config", url_path: b.url_path, force: true }); if (!same(cur, b.after)) changed.push(b.title); }
        catch (e) { /* si no se puede leer, se intenta restaurar igualmente */ }
      }
      if (changed.length) { this.s.busy = null; this.s.conflict = { id, changed }; this._render(); return; }
    }
    const fails = [];
    for (const b of run.dashboards) {
      try { await h.callWS({ type: "lovelace/config/save", url_path: b.url_path, config: b.before }); }
      catch (e) { fails.push(b.title); }
    }
    run.undone = Date.now();
    try { await this._saveHist(); } catch (e) { /* sin copia de estado */ }
    this.s.busy = null;
    this.s.toast = fails.length ? { err: true, t: `No he podido restaurar ${fails.map((f) => `«${f}»`).join(", ")}. La copia sigue guardada.` } : { t: `Hecho: ${plural(run.dashboards.length, "panel", "paneles")} como estaban.` };
    if (this.s.step === "done") this.s.step = "idle";
    this._render();
  }
  download(id) {
    const run = (this.s.hist || []).find((r) => r.id === id);
    if (!run) return;
    const blob = new Blob([JSON.stringify({ app: "WOW Migrator", version: WM_VERSION, ...run }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `copia-paneles-${new Date(run.at).toISOString().slice(0, 16).replace(/[:T]/g, "-")}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  async copyYaml(i) {
    const x = this.s.dash[i], items = x.items.filter((it) => this.s.cats[it.cat] && !it.missing && it.sel !== false);
    const y = toYaml(applyTo(x.cfg, items.length ? items : x.items));
    try { await navigator.clipboard.writeText(y); this.s.toast = { t: `YAML de «${x.d.title}» copiado. Pégalo en su archivo.` }; }
    catch (e) { this.s.toast = { err: true, t: "No he podido copiar. Prueba desde el navegador del ordenador." }; }
    this._render();
  }

  /* ---------- vista ---------- */
  _when(t) {
    const lang = this._hass?.locale?.language || "es", d = new Date(t), today = new Date().toDateString() === d.toDateString();
    return `${today ? "Hoy" : d.toLocaleDateString(lang, { day: "numeric", month: "short" })} a las ${d.toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" })}`;
  }
  _histHtml() {
    const H = this.s.hist;
    if (!H || !H.length) return "";
    const cf = this.s.conflict;
    return `<div class="sec"><div class="sh">Cambios anteriores</div><div class="hist">${H.map((r) => `
      <div class="hi${r.undone ? " done" : ""}"><div class="tx"><b>${plural(r.cards, "tarjeta")}</b> en ${plural(r.dashboards.length, "panel", "paneles")}<small>${this._when(r.at)}${r.undone ? ` · deshecho ${this._when(r.undone).toLowerCase()}` : ` · ${r.dashboards.map((b) => esc(b.title)).join(", ")}`}</small></div>
      <button class="btn sm ghost" data-a="dl" data-id="${r.id}" title="Descargar la copia">${ico("down")}</button>
      ${r.undone ? "" : `<button class="btn sm" data-a="undo" data-id="${r.id}"${this.s.busy ? " disabled" : ""}>${ico("undo")}${this.s.busy === r.id ? "Deshaciendo…" : "Deshacer"}</button>`}</div>
      ${cf && cf.id === r.id ? `<div class="note fade">${ico("warn")}<div>Has cambiado ${cf.changed.map((c) => `«${esc(c)}»`).join(", ")} después de la migración. Si deshaces, esos cambios se pierden.<div class="acts"><button class="btn sm pri" data-a="undo-force" data-id="${r.id}">Deshacer igualmente</button><button class="btn sm ghost" data-a="cancel-undo">Cancelar</button></div></div></div>` : ""}`).join("")}</div></div>`;
  }
  _toastHtml() {
    const t = this.s.toast;
    if (!t) return "";
    this.s.toast = null;
    return `<div class="note fade ${t.err ? "err" : "ok"}">${ico(t.err ? "warn" : "check")}<div>${esc(t.t)}</div></div>`;
  }

  _render() {
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.innerHTML = `<style>${CSS}</style><ha-card><div class="glow"></div><div class="wrap"></div></ha-card>`;
      this.shadowRoot.addEventListener("click", (e) => this._click(e));
      this.shadowRoot.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.classList?.contains("row")) { e.preventDefault(); this._toggleRow(e.target.dataset.id); } });
    }
    this._theme();
    const w = this.shadowRoot.querySelector(".wrap"), s = this.s, admin = this._hass?.user?.is_admin !== false;
    const head = (sub) => `<div class="hd"><div class="bdg">${ico("wand")}</div><div><div class="ti">${esc(this._config?.title || "WOW Migrator")}</div><div class="st">${sub}</div></div></div>`;
    if (!this._hass) { w.innerHTML = head("Cargando…"); return; }
    if (s.step === "idle") {
      w.innerHTML = `${head("Cambia las tarjetas de tus paneles por tarjetas WOW, con copia y deshacer.")}
        ${this._toastHtml()}
        ${s.err ? `<div class="note err">${ico("warn")}<div>${esc(s.err)}</div></div>` : ""}
        ${admin ? "" : `<div class="note">${ico("warn")}<div>Para cambiar paneles hace falta un usuario administrador. Puedes buscar y ver qué cambiaría.</div></div>`}
        <button class="btn pri go" data-a="scan">${ico("search")}Buscar tarjetas en mis paneles</button>
        <div class="safe">${ico("shield")}No cambia nada hasta que tú lo confirmes</div>
        ${this._histHtml()}`;
      return;
    }
    if (s.step === "scan" || s.step === "apply") {
      w.innerHTML = `${head(s.step === "scan" ? "Buscando…" : "Aplicando los cambios…")}<div class="prog"><div class="bar"><i></i></div><div class="pl"></div></div>`;
      this._renderProg();
      return;
    }
    if (s.step === "done") {
      const r = s.run;
      w.innerHTML = `${head(r ? "Listo" : "No se ha cambiado nada")}
        ${r ? `<div class="empty fade"><div class="big">${ico("check")}</div><b>${plural(r.cards, "tarjeta cambiada", "tarjetas cambiadas")} en ${plural(r.dashboards.length, "panel", "paneles")}</b><p>Abre cada panel para verlas. Si un panel ya estaba abierto, recárgalo.<br>La copia está guardada en tu usuario de Home Assistant.</p></div>
        <div class="done-list">${r.dashboards.map((b) => `<div class="hi"><div class="tx"><b>${esc(b.title)}</b><small>${plural(b.cards, "tarjeta")}</small></div><button class="btn sm" data-a="open" data-u="${esc(b.url_path || "lovelace")}">Abrir ${ico("arrow")}</button></div>`).join("")}</div>` : ""}
        ${s.problems?.length ? `<div class="note err">${ico("warn")}<div>${s.problems.map(esc).join("<br>")}</div></div>` : ""}
        <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap">${r ? `<button class="btn" data-a="undo" data-id="${r.id}">${ico("undo")}Deshacer</button>` : ""}<button class="btn ghost" data-a="home">Volver</button></div>`;
      return;
    }
    // revisión
    const all = this._all(), cnt = {};
    all.forEach(({ it }) => { cnt[it.cat] = (cnt[it.cat] || 0) + 1; });
    const skipsAll = (s.dash || []).flatMap((x) => x.skips.map((k) => ({ ...k, dt: x.d.title })));
    const missing = [...new Set(all.filter(({ it }) => it.missing && s.cats[it.cat]).map(({ it }) => it.missing))];
    const chips = Object.entries(CATS).filter(([k]) => cnt[k]).map(([k, c]) => `<button class="chip${s.cats[k] ? " on" : ""}" data-a="cat" data-k="${k}" style="--c:${c.rgb}" aria-pressed="${!!s.cats[k]}"><i></i>${c.l} <b>${cnt[k]}</b></button>`).join("");
    const G = this._groups(), byView = s.group === "view", anim = this._grpAnim;
    this._G = G; this._grpAnim = false;
    const dashHtml = G.map((g) => {
      const x = g.x, i = g.i;
      const fo = !!this.s.fold?.has(g.key);
      return `<div class="dash${anim ? " fade" : ""}${fo ? " fold" : ""}" data-grp="${g.key}"><div class="dh"><button class="cb gcb" role="checkbox" data-a="grp" data-g="${g.key}" style="--c:var(--rgb)" aria-label="Elegir todas las de ${esc(g.title)}">${ico("check")}</button>${g.icon ? `<ha-icon class="vi" icon="${esc(g.icon)}"></ha-icon>` : ico("grid", "ic vi")}<span class="gt"><span>${esc(g.title)}</span>${g.sub ? `<small>${esc(g.sub)}</small>` : ""}</span><small class="dn"></small><span class="sp"></span>${x.ro ? `<span class="ro">YAML</span><button class="btn sm" data-a="yaml" data-i="${i}">${ico("copy")}Copiar YAML</button>` : ""}<button class="gf" data-a="fold" data-g="${g.key}" aria-expanded="${!fo}" aria-label="Plegar o desplegar ${esc(g.title)}">${ico("chev", "ic")}</button></div>
        ${g.items.map((it) => {
          const lc = byView ? it.sec : it.loc;
          const wc = it.cards.filter((q) => /-wow(-group)?-(card|button)$/.test(q.type)), tg = wc[0].type.replace("custom:", ""), c = CATS[it.cat];
          return `<div class="row${s.cats[it.cat] ? "" : " hid"}" tabindex="0" data-id="${it.id}" style="--c:${c.rgb}">
            <button class="cb${it.sel ? " on" : ""}" data-a="sel" data-id="${it.id}" aria-label="Incluir"${x.ro || it.missing ? " disabled" : ""}>${ico("check")}</button>
            <div class="mid"><div class="ln1"><span class="fr">${esc(it.from)}</span>${ico("arrow", "ic ar")}<span class="to">${TARGETS[tg].label}${wc.length > 1 ? ` × ${wc.length}` : ""}</span></div>
            <div class="ln2">${esc(it.what)}${lc ? ` · ${esc(lc)}` : ""}${it.missing ? ` · <span class="wn">falta instalar ${it.missing}</span>` : it.note ? ` · <span class="wn">${esc(it.note)}</span>` : ""}</div></div>
            ${ico("chev", "ic chv")}</div><div class="pv" data-pv="${it.id}"></div>`;
        }).join("")}</div>`;
    }).join("");
    const nothing = !all.length;
    w.innerHTML = `${head(nothing ? "Revisado" : "Elige qué cambiar. Toca una fila para ver cómo quedará.")}
      ${s.err ? `<div class="note err">${ico("warn")}<div>${esc(s.err)}</div></div>` : ""}
      ${this._toastHtml()}
      ${nothing ? `<div class="empty"><div class="big">${ico("check")}</div><b>No hay tarjetas que cambiar</b><p>Tus paneles ya usan tarjetas WOW o no tienen tarjetas con equivalente.${skipsAll.length ? " Abajo tienes las que habría que cambiar a mano." : ""}</p></div>` : `<div class="tools"><span>Agrupar por</span><div class="seg" role="radiogroup" aria-label="Agrupar por">${[["dashboard", "Panel", "grid"], ["view", "Vista"]].map(([v, l]) => `<button role="radio" data-a="grpby" data-v="${v}" class="${s.group === v ? "on" : ""}" aria-checked="${s.group === v}">${l}</button>`).join("")}</div></div><div class="chips">${chips}</div>`}
      ${nothing ? "" : `<div class="bulk"><button class="cb mcb" role="checkbox" data-a="all" style="--c:var(--rgb)" aria-labelledby="ml">${ico("check")}</button><span class="ml" id="ml" data-a="all" role="button" tabindex="-1"></span><span class="sp"></span><button class="btn sm ghost" data-a="foldall"></button></div>`}
      ${missing.length ? `<div class="note">${ico("warn")}<div>Para algunas tarjetas falta cargar ${missing.map((m) => `<b>${m}</b>`).join(", ")} (o <b>wow-cards.js</b>, que las trae todas) en Ajustes → Paneles → Recursos. Hasta entonces no se pueden elegir.</div></div>` : ""}
      <div class="groups"${Number(this._config.max_height) > 0 ? ` style="max-height:${Number(this._config.max_height)}px"` : ""}>${dashHtml}</div>
      ${skipsAll.length || s.skipped?.length ? `<details class="skips"><summary>${ico("chev")}${plural(skipsAll.length, "tarjeta", "tarjetas")} que no se pueden cambiar solas${s.skipped?.length ? ` · ${plural(s.skipped.length, "panel omitido", "paneles omitidos")}` : ""}</summary>
        ${skipsAll.map((k) => `<div class="sk">${esc(k.from)}${k.what ? ` · ${esc(k.what)}` : ""} <small>${esc(k.dt)}${k.loc ? ` · ${esc(k.loc)}` : ""} — ${esc(k.skip)}</small></div>`).join("")}
        ${(s.skipped || []).map((k) => `<div class="sk">Panel «${esc(k.d.title || k.d.url_path)}» <small>${esc(k.why)}</small></div>`).join("")}</details>` : ""}
      <div class="foot"><div class="sum"></div>${nothing ? `<button class="btn" data-a="home">Volver</button>` : `<button class="btn ghost" data-a="home">Cancelar</button><button class="btn pri" data-a="apply"${admin ? "" : " disabled"}>Cambiar</button>`}</div>`;
    this._sum();
  }
  _renderProg() {
    const b = this.shadowRoot?.querySelector(".bar i"), t = this.shadowRoot?.querySelector(".pl");
    if (b) b.style.width = `${Math.round((this.s.prog || 0) * 100)}%`;
    if (t) t.textContent = this.s.progT || "";
  }
  /* Lo que se puede marcar en un conjunto: visibles, sin recurso que falte y fuera de paneles YAML */
  _ok(list) { return list.filter(({ it, x }) => this.s.cats[it.cat] && !it.missing && !x.ro); }
  /* Un toque marca las seguras; si ya lo están, quita todas (las dudosas solo se marcan a mano, fila a fila) */
  _bulk(list) {
    const ok = this._ok(list), safe = ok.filter(({ it }) => !it.low);
    const mark = safe.some(({ it }) => !it.sel);
    ok.forEach(({ it }) => {
      if (mark ? it.low : false) return;
      it.sel = mark; it.touched = true;
      this.shadowRoot.querySelector(`.cb[data-id="${it.id}"]`)?.classList.toggle("on", mark);
    });
    this._sum();
  }
  _state(list) {
    const ok = this._ok(list), safe = ok.filter(({ it }) => !it.low), n = ok.filter(({ it }) => it.sel).length;
    const full = safe.length ? safe.every(({ it }) => it.sel) : ok.length > 0 && n === ok.length;
    return { ok: ok.length, n, full, mix: n > 0 && !full };
  }
  /* grupos de la revisión: un panel, o cada vista (pestaña) de cada panel */
  _groups() {
    const byView = this.s.group === "view", out = [];
    (this.s.dash || []).forEach((x, i) => {
      if (!x.items.length) return;
      const dt = x.d.title || x.d.url_path;
      if (!byView) { out.push({ key: `d${i}`, i, x, title: dt, sub: "", icon: x.d.icon || "mdi:view-dashboard", items: x.items }); return; }
      const m = new Map();
      x.items.forEach((it) => { if (!m.has(it.vi)) m.set(it.vi, []); m.get(it.vi).push(it); });
      [...m.keys()].sort((a, b) => a - b).forEach((k) => {
        const v = x.views?.[k];
        out.push({ key: `d${i}v${k}`, i, x, title: v?.title || "Otras", sub: dt, icon: v?.icon || null, items: m.get(k) });
      });
    });
    return out;
  }
  _sum() {
    const sel = this._sel(), by = new Set(sel.map(({ x }) => x)), sum = this.shadowRoot.querySelector(".sum"), go = this.shadowRoot.querySelector('[data-a="apply"]');
    if (sum) sum.innerHTML = sel.length ? `<b>${plural(sel.length, "tarjeta")}</b> en ${plural(by.size, "panel", "paneles")}<br>Antes se guarda una copia` : "Elige al menos una tarjeta";
    if (go) { go.disabled = !sel.length || this._hass?.user?.is_admin === false; go.innerHTML = sel.length ? `Cambiar ${sel.length}` : "Cambiar"; }
    (this._G || []).forEach((g) => {
      const box = this.shadowRoot.querySelector(`[data-grp="${g.key}"]`);
      if (!box) return;
      const vis = g.items.filter((it) => this.s.cats[it.cat]), st = this._state(g.items.map((it) => ({ it, x: g.x })));
      box.classList.toggle("hid", !vis.length);
      box.querySelector(".dn").textContent = g.x.ro ? "solo lectura" : `${st.n} de ${vis.length}`;
      const cb = box.querySelector(".gcb");
      cb.classList.toggle("on", st.full); cb.classList.toggle("mix", st.mix);
      cb.disabled = !st.ok;
      cb.setAttribute("aria-checked", st.full ? "true" : st.mix ? "mixed" : "false");
      cb.title = st.full ? "Quitar todas" : "Marcar las seguras";
    });
    // casilla general
    const m = this.shadowRoot.querySelector(".mcb");
    if (m) {
      const st = this._state(this._all());
      m.classList.toggle("on", st.full); m.classList.toggle("mix", st.mix);
      m.disabled = !st.ok;
      m.setAttribute("aria-checked", st.full ? "true" : st.mix ? "mixed" : "false");
      this.shadowRoot.querySelector(".ml").textContent = st.full ? "Quitar todas" : "Marcar las seguras";
    }
    const fa = this.shadowRoot.querySelector('[data-a="foldall"]');
    if (fa) { const allF = (this._G || []).every((g) => this.s.fold?.has(g.key)); fa.innerHTML = `${ico("chev", `ic fch${allF ? "" : " up"}`)}${allF ? "Desplegar todo" : "Plegar todo"}`; fa.setAttribute("aria-expanded", String(!allF)); }
  }
  /* plegar o desplegar un grupo (se recuerda al cambiar de agrupación o de categoría) */
  _fold(key, force) {
    if (!key) return;
    this.s.fold = this.s.fold || new Set();
    const f = force ?? !this.s.fold.has(key);
    if (f) this.s.fold.add(key); else this.s.fold.delete(key);
    const box = this.shadowRoot.querySelector(`[data-grp="${key}"]`);
    if (box) { box.classList.toggle("fold", f); box.querySelector(".gf")?.setAttribute("aria-expanded", String(!f)); }
    if (force === undefined) this._sum();
  }
  _find(id) { for (const x of this.s.dash || []) { const it = x.items.find((q) => q.id === id); if (it) return { it, x }; } return null; }
  _toggleRow(id) {
    const r = this.shadowRoot.querySelector(`.row[data-id="${id}"]`), pv = this.shadowRoot.querySelector(`[data-pv="${id}"]`), f = this._find(id);
    if (!r || !pv || !f) return;
    const open = !pv.classList.contains("open");
    pv.classList.toggle("open", open); r.classList.toggle("open", open);
    if (open && !pv.dataset.done) {
      pv.dataset.done = "1";
      this._preview(pv, f.it);
    }
  }
  /* Antes y después, lado a lado y con los datos de ahora */
  _preview(pv, it) {
    const tg = it.cards.find((q) => /-wow(-group)?-(card|button)$/.test(q.type)).type.replace("custom:", "");
    const wide = (c) => Number(c?.grid_options?.columns) >= 12;
    const news = it.cards.filter((q) => /-wow(-group)?-(card|button)$/.test(q.type));
    // tarjetas anchas (listas, flujo, ancho completo): una encima de otra
    const big = wide(it.orig) || news.some(wide) || ["radar-wow-card", "consumption-wow-card", "energy-flow-wow-card", "cover-wow-group-card"].includes(tg);
    pv.innerHTML = `<div class="cmp${big ? " stack" : ""}">
      <div class="side"><div class="pvl">Ahora</div><div class="pvg old"></div></div>
      <div class="cmpar" aria-hidden="true">${ico("arrow")}</div>
      <div class="side"><div class="pvl nw">Con WOW${news.length > 1 ? ` · ${news.length} tarjetas` : ""}</div><div class="pvg new"></div></div>
    </div><div class="pvn">${ico("check")}Los dos con tus datos de ahora, en vivo.</div>`;
    this._pvEls = this._pvEls || [];
    const sizeBox = (box, rows) => {
      box.className = rows ? `pvc r${clamp(rows, 1, 4)}` : "pvc auto";
      if (rows > 4) box.style.height = `${rows * 64 - 8}px`;
    };
    // la tarjeta actual, tal como la pinta Home Assistant
    const og = pv.querySelector(".old"), ob = document.createElement("div");
    og.appendChild(ob);
    const oc = clone(it.orig); delete oc.visibility; delete oc.view_layout;
    const ot = String(oc.type || "");
    sizeBox(ob, Number(oc.grid_options?.rows) || null);
    if (ot.startsWith("custom:") && !customElements.get(ot.slice(7))) ob.innerHTML = `<div class="miss">La tarjeta actual (${esc(ot.slice(7))}) no está cargada en este panel, así que no la puedo enseñar.</div>`;
    else {
      Promise.resolve(window.loadCardHelpers?.()).then((h) => {
        if (!h?.createCardElement) throw new Error("sin ayuda");
        const el = h.createCardElement(oc);
        if (it.grid) el.layout = "grid";
        el.classList.add("pvel"); el.hass = this._hass;
        ob.appendChild(el); this._pvEls.push(el);
        el.addEventListener("ll-rebuild", (e) => { e.stopPropagation(); const n = h.createCardElement(oc); if (it.grid) n.layout = "grid"; n.classList.add("pvel"); n.hass = this._hass; el.replaceWith(n); this._pvEls.push(n); }, { once: true });
      }).catch(() => { ob.innerHTML = `<div class="miss">No puedo enseñar la tarjeta actual aquí. Está en «${esc(it.loc || "su panel")}».</div>`; });
    }
    // la nueva
    const g = pv.querySelector(".new");
    if (!customElements.get(tg)) { g.innerHTML = `<div class="miss">Carga <b>${TARGETS[tg].file}</b> (o <b>wow-cards.js</b>) como recurso para verla.</div>`; return; }
    news.forEach((cfg) => {
      const box = document.createElement("div"), el = document.createElement(tg);
      try {
        const c = { ...cfg }; delete c.visibility; delete c.view_layout;
        // en la vista previa, tocar una puerta no la abre de verdad
        if (tg === "door-wow-card") { c.tap_action = "fullscreen"; c.double_tap_action = "none"; }
        el.setConfig(c);
        sizeBox(box, Number(cfg.grid_options?.rows) || el.getGridOptions?.()?.rows);
        box.appendChild(el); g.appendChild(box); el.hass = this._hass; this._pvEls.push(el);
      } catch (e) { box.innerHTML = `<div class="miss">No se puede previsualizar: ${esc(e.message)}</div>`; g.appendChild(box); }
    });
  }
  _click(e) {
    const b = e.target.closest("[data-a]"), row = e.target.closest(".row");
    if (!b) {
      if (row) { this._toggleRow(row.dataset.id); return; }
      const dh = e.target.closest(".dh");
      if (dh) this._fold(dh.parentElement.dataset.grp);
      return;
    }
    const a = b.dataset.a;
    if (a === "scan") this.scan();
    else if (a === "home") { this.s.step = "idle"; this.s.err = null; this._render(); }
    else if (a === "apply") this.apply();
    else if (a === "undo") this.undo(b.dataset.id);
    else if (a === "undo-force") this.undo(b.dataset.id, true);
    else if (a === "cancel-undo") { this.s.conflict = null; this._render(); }
    else if (a === "dl") this.download(b.dataset.id);
    else if (a === "yaml") this.copyYaml(+b.dataset.i);
    else if (a === "grpby") { if (this.s.group !== b.dataset.v) { this.s.group = b.dataset.v; this._grpAnim = true; this._render(); } }
    else if (a === "grp") {
      const g = (this._G || []).find((q) => q.key === b.dataset.g);
      if (g && !g.x.ro) this._bulk(g.items.map((it) => ({ it, x: g.x })));
    }
    else if (a === "all") this._bulk(this._all());
    else if (a === "fold") this._fold(b.dataset.g);
    else if (a === "foldall") {
      const allF = (this._G || []).every((g) => this.s.fold?.has(g.key));
      (this._G || []).forEach((g) => this._fold(g.key, !allF));
      this._sum();
    }
    else if (a === "open") { history.pushState(null, "", `/${b.dataset.u}`); window.dispatchEvent(new CustomEvent("location-changed")); }
    else if (a === "cat") {
      const k = b.dataset.k; this.s.cats[k] = !this.s.cats[k];
      b.classList.toggle("on", this.s.cats[k]); b.setAttribute("aria-pressed", this.s.cats[k]);
      // al volver a activar una categoría se marcan sus tarjetas seguras (las que no has tocado tú)
      if (this.s.cats[k]) this._all().forEach(({ it, x }) => { if (it.cat === k && !it.touched && !it.low && !it.missing && !x.ro) { it.sel = true; this.shadowRoot.querySelector(`.cb[data-id="${it.id}"]`)?.classList.add("on"); } });
      this.shadowRoot.querySelectorAll(".row").forEach((r) => { const f = this._find(r.dataset.id); if (f) { r.classList.toggle("hid", !this.s.cats[f.it.cat]); if (!this.s.cats[f.it.cat]) { r.classList.remove("open"); this.shadowRoot.querySelector(`[data-pv="${r.dataset.id}"]`)?.classList.remove("open"); } } });
      this._sum();
    } else if (a === "sel") {
      e.stopPropagation();
      const f = this._find(b.dataset.id); if (!f) return;
      f.it.sel = !f.it.sel; f.it.touched = true; b.classList.toggle("on", f.it.sel); this._sum();
    }
  }
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* =====================================================================
 * Editor visual
 * ===================================================================== */
const ED_SEL = (opts, extra = {}) => ({ select: { mode: "dropdown", ...extra, options: opts.map(([value, label]) => ({ value, label })) } });
const ED_DEF = { group_by: "dashboard", size: "full", max_height: 0, theme: "auto" };
const ED_LABELS = {
  title: "Título", group_by: "Agrupar la revisión por", dashboards: "Buscar solo en estos paneles", categories: "Marcadas al revisar",
  size: "Ancho", max_height: "Alto máximo de la lista", theme: "Tema",
};
const ED_HELP = {
  group_by: "Por vista separa cada pestaña de arriba del panel. Puedes cambiarlo también en la propia tarjeta.",
  dashboards: "Si no eliges ninguno, busca en todos.",
  categories: "Las demás también se ven, pero sin marcar. Las dudosas nunca se marcan solas.",
  size: "En los paneles de secciones también puedes ajustarlo en la pestaña Diseño.",
  max_height: "Con muchas tarjetas, la lista se desplaza dentro. 0 = sin límite.",
};
class WowMigratorEditor extends HTMLElement {
  setConfig(c) { this._config = { ...c }; this._render(); }
  set hass(h) { const first = !this._hass; this._hass = h; if (first) this._loadDash(); this._render(); }
  async _loadDash() {
    try {
      const l = await this._hass.callWS({ type: "lovelace/dashboards/list" });
      this._dash = [["lovelace", "Resumen (panel principal)"], ...l.filter((d) => d.url_path && d.url_path !== "lovelace").map((d) => [d.url_path, d.title || d.url_path])];
    } catch (e) { this._dash = [["lovelace", "Resumen (panel principal)"]]; }
    this._render();
  }
  _schema() {
    return [
      { name: "title", selector: { text: {} } },
      { name: "group_by", selector: ED_SEL([["dashboard", "Panel"], ["view", "Vista (pestañas de arriba)"]], { mode: "list" }) },
      { name: "dashboards", selector: ED_SEL(this._dash || [["lovelace", "Resumen (panel principal)"]], { multiple: true, mode: "list" }) },
      { name: "categories", selector: ED_SEL(Object.entries(CATS).map(([k, c]) => [k, c.l]), { multiple: true, mode: "list" }) },
      { type: "expandable", name: "", flatten: true, title: "Tamaño y aspecto", schema: [
        { name: "size", selector: ED_SEL([["full", "Ancho completo · 12 columnas"], ["half", "Media anchura · 6 columnas"]]) },
        { name: "max_height", selector: { number: { min: 0, max: 2000, step: 20, mode: "box", unit_of_measurement: "px" } } },
        { name: "theme", selector: ED_SEL([["auto", "Automático (como Home Assistant)"], ["light", "Claro"], ["dark", "Oscuro"]]) },
      ] },
    ];
  }
  async _render() {
    if (!this._hass || !this._config) return;
    if (!customElements.get("ha-form") && !this._loading) {
      this._loading = true;
      try { const h = await window.loadCardHelpers?.(); const e = await h?.createCardElement({ type: "entities", entities: [] }); await e?.constructor?.getConfigElement?.(); } catch (e) { /* sin ayuda */ }
    }
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => ED_LABELS[s.name] ?? s.name;
      this._form.computeHelper = (s) => ED_HELP[s.name];
      this._form.addEventListener("value-changed", (ev) => {
        ev.stopPropagation();
        const v = { ...ev.detail.value };
        // todas las categorías marcadas = lo de siempre: no hace falta guardarlo
        if (Array.isArray(v.categories) && v.categories.length === Object.keys(CATS).length) delete v.categories;
        Object.keys(v).forEach((k) => { const x = v[k]; if (x === "" || x === undefined || x === null || (Array.isArray(x) && !x.length) || ED_DEF[k] === x) delete v[k]; });
        this._config = v;
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: v }, bubbles: true, composed: true }));
      });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    this._form.schema = this._schema();
    this._form.data = { ...ED_DEF, categories: Object.keys(CATS), ...this._config };
  }
}
if (!customElements.get("wow-migrator-editor")) customElements.define("wow-migrator-editor", WowMigratorEditor);

if (!customElements.get("wow-migrator-card")) {
  customElements.define("wow-migrator-card", WowMigratorCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "wow-migrator-card", name: "WOW Migrator", description: "Cambia las tarjetas de tus paneles por tarjetas WOW, con vista previa, copia y deshacer.", preview: false });
  console.info(`%c WOW-MIGRATOR %c v${WM_VERSION} `, "background:#FFC23D;color:#16130a;border-radius:3px 0 0 3px;padding:2px 4px", "background:#4ADE80;color:#0b0d12;border-radius:0 3px 3px 0;padding:2px 4px");
}
})();
