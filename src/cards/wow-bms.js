/*
 * Battery Health in one click: which sensor of a battery goes to which field of the card.
 *
 * A battery is a device with many sensors. For each one, what it is comes from, in this order:
 *   1. the integration's translation_key (victron_mqtt, and the words most integrations share), which does not
 *      change with the language or with the names the owner picked;
 *   2. the entity's object id, as integrations without translation keys generate it (Victron over Modbus,
 *      dbus-serialbattery, ESPHome BMS components);
 * never from its friendly name. Defines no card: exposes globalThis.__wowBms for the energy cards and the migrator.
 */
(() => {
if (globalThis.__wowBms) return;

// [pattern on the key or object id, field, unit check]. First match wins, so the specific ones go first.
const V = (u) => u === "v" || u === "mv", A = (u) => u === "a", C = (u) => /^[°º]?c$|^[°º]?f$/.test(u), P = (u) => u === "%";
const AH = (u) => u === "ah" || u === "a";
const RULES = [
  [/min_?voltage_?cell_?id/, "cell_voltage_min_id_entity"],
  [/max_?voltage_?cell_?id/, "cell_voltage_max_id_entity"],
  [/min_?temperature_?cell_?id/, "cell_temp_min_id_entity"],
  [/max_?temperature_?cell_?id/, "cell_temp_max_id_entity"],
  [/charge_?cycles?$|charge_?cycles|cycle_?count|(^|_)cycles$/, "cycles_entity"],
  [/discharged_?energy/, "discharged_energy_entity"],
  [/charged_?energy/, "charged_energy_entity"],
  // lifetime extremes and counters are not the live values
  [/history|deepest|lastdischarge|averagedischarge|starter|midvoltage|fused/, null],
  [/(^|_)(soh|state_of_health|battery_health)$/, "soh_entity", P],
  [/(^|_)(soc|state_of_charge)$/, "soc_entity", P],
  [/min_?cell_?voltage|cell_?voltage_?min|lowest_?cell_?voltage/, "cell_voltage_min_entity", V],
  [/max_?cell_?voltage|cell_?voltage_?max|highest_?cell_?voltage/, "cell_voltage_max_entity", V],
  [/cell_?voltage_?(delta|diff)|(delta|diff)_?cell_?voltage|cell_?delta/, "cell_voltage_delta_entity", V],
  [/min_?cell_?temperature|cell_?temperature_?min/, "cell_temp_min_entity", C],
  [/max_?cell_?temperature|cell_?temperature_?max/, "cell_temp_max_entity", C],
  [/max_?discharge_?current|discharge_?current_?limit/, "discharge_current_limit_entity", A],
  [/max_?charge_?current|charge_?current_?limit/, "charge_current_limit_entity", A],
  [/max_?charge_?voltage|charge_?voltage_?limit/, "charge_voltage_limit_entity", V],
  [/low_?voltage_?limit|batterylowvoltage/, "low_voltage_limit_entity", V],
  [/installed_?capacity/, "installed_capacity_entity", AH],
  [/modules_?blocking_?discharge|numberofmodulesblockingdischarge/, "modules_blocking_discharge_entity"],
  [/modules_?blocking_?charge|numberofmodulesblockingcharge/, "modules_blocking_charge_entity"],
  [/modules_?offline|numberofmodulesoffline/, "modules_offline_entity"],
  [/modules_?online|numberofmodulesonline/, "modules_online_entity"],
  [/(^|_)capacity$/, "capacity_entity", AH],
  [/(^|_)voltage$/, "voltage_entity", V],
  [/(^|_)current$/, "current_entity", A],
  [/(^|_)temperature$/, "temp_entities", C],
];
// a BMS alarm: a text state with no unit (victron_mqtt's enums, Modbus alarm registers)
const ALARM = /alarm|failure|imbalance|(^|_)(high|low)_/;
const MANY = ["temp_entities", "alarm_entities"];
// the card needs at least one of these to draw anything
const CORE = ["soh_entity", "cell_voltage_min_entity", "cell_voltage_max_entity", "cell_temp_max_entity"];

/* The field for one entity, or null. `said` is the translation_key when the integration gives one. */
function fieldOf(hass, id) {
  const st = hass.states?.[id], reg = hass.entities?.[id] || {};
  if (!st) return null;
  const dom = id.split(".")[0], a = st.attributes || {};
  const u = String(a.unit_of_measurement || "").toLowerCase().replace(/\s+/g, "");
  const said = String(reg.translation_key || id.slice(dom.length + 1)).toLowerCase();
  if (dom === "binary_sensor") return /alarm/.test(said) ? "alarm_entities" : null;
  if (dom !== "sensor") return null;
  if (!u && (a.device_class === "enum" || !a.device_class) && ALARM.test(said) && !/limit|cell_?id|history/.test(said)) return "alarm_entities";
  for (const [re, f, ok] of RULES) if (re.test(said)) return f && (!ok || ok(u)) ? f : null;
  return null;
}

/* Fills the card's fields from a list of entities: the first entity found for each field wins. */
function fill(hass, ids) {
  const cfg = {};
  let n = 0;
  for (const id of ids) {
    const f = fieldOf(hass, id);
    if (!f) continue;
    if (MANY.includes(f)) (cfg[f] ||= []).push(id);
    else if (!cfg[f]) cfg[f] = id;
    else continue;
    n++;
  }
  return { cfg, n, ok: CORE.some((k) => cfg[k]) };
}

/* Every device that looks like a battery with a BMS, best first. Each one with the card's fields filled in. */
function devices(hass) {
  const by = new Map();
  for (const [id, e] of Object.entries(hass?.entities || {})) {
    if (!e?.device_id || !/^(sensor|binary_sensor)\./.test(id) || !hass.states?.[id]) continue;
    if (!by.has(e.device_id)) by.set(e.device_id, []);
    by.get(e.device_id).push(id);
  }
  const out = [];
  for (const [dev, ids] of by) {
    // entities the integration names (translation_key) first, then the rest, each group in id order
    ids.sort((x, y) => (!hass.entities[x].translation_key - !hass.entities[y].translation_key) || x.localeCompare(y));
    const r = fill(hass, ids);
    if (!r.ok || r.n < 3) continue;
    const d = hass.devices?.[dev] || {};
    const keys = ids.filter((i) => hass.entities[i].translation_key).length;
    out.push({ id: dev, name: d.name_by_user || d.name || dev, model: [d.manufacturer, d.model].filter(Boolean).join(" "), platform: hass.entities[ids[0]].platform || "", cfg: r.cfg, n: Object.keys(r.cfg).length, keys });
  }
  // most fields first; on a tie, the integration that names its sensors (translation_key)
  return out.sort((x, y) => y.n - x.n || y.keys - x.keys || x.name.localeCompare(y.name));
}

/* The device of an entity, if it is one of the batteries above. */
const deviceOf = (hass, id) => { const dev = hass?.entities?.[id]?.device_id; return dev ? devices(hass).find((d) => d.id === dev) || null : null; };

globalThis.__wowBms = { fieldOf, fill, devices, deviceOf, CORE };
})();
