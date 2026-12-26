/*
 * Simulated Home Assistant for the browser tests.
 *
 * makeHass({ name, dark, lang, tf }) returns a `hass` object with entities for every domain the
 * cards use. `name` is the friendly name of ALL entities; the security tests set it to an
 * injection payload.
 */
export const ATTACKS = {
  plain: () => "Living room",
  // HTML tag in the name: executes if rendered through innerHTML without escaping.
  tag: (card) => `Living<img src=x onerror="hit('${card}')"> room`,
  // Double quote in the name: injects a new attribute if written into an unescaped attribute.
  attr: (card) => `Living" tabindex="0" autofocus onfocus="hit('${card}')" x="`,
  // Same with a single quote, for attributes written with '...'.
  attr1: (card) => `Living' tabindex='0' autofocus onfocus='hit("${card}")' x='`,
};

/*
 * Home Assistant's system store (frontend/*_system_data), shared by every hass object on the page, so a
 * write reaches every subscribed card as it would on another device. `window.__sysStore` holds it;
 * `window.__noSystemStore = true` makes it behave like Home Assistant before 2025.12 (no such command).
 */
const SYS = (globalThis.__sysStore = globalThis.__sysStore || { data: {}, subs: new Map() });
const sysSubscribe = async (cb, m) => {
  if (globalThis.__noSystemStore) throw { code: "unknown_command", message: "Unknown command." };
  const list = SYS.subs.get(m.key) || [];
  list.push(cb);
  SYS.subs.set(m.key, list);
  cb({ value: SYS.data[m.key] ?? null });
  return async () => list.splice(list.indexOf(cb), 1);
};
const sysSet = (key, value) => {
  SYS.data[key] = value;
  (SYS.subs.get(key) || []).forEach((cb) => cb({ value }));
};
globalThis.__sysSet = sysSet;
/* One connection per page, as in Home Assistant: every hass object a card gets carries the same one. */
const CONN = {
  subscribeMessage: async (cb, m) => (m?.type === "frontend/subscribe_system_data" ? sysSubscribe(cb, m) : () => {}),
  subscribeEvents: async () => () => {},
};

export function makeHass({ name = "Living room", dark = true, lang = "es", tf = "24" } = {}) {
  const now = new Date().toISOString();
  const st = (id, state, attrs = {}) => [id, { entity_id: id, state: String(state), attributes: { friendly_name: name, ...attrs }, last_changed: now, last_updated: now, context: { id: "x" } }];
  const states = Object.fromEntries([
    st("sensor.p", 500, { unit_of_measurement: "W", device_class: "power", state_class: "measurement" }),
    st("sensor.total", 900, { unit_of_measurement: "W", device_class: "power", state_class: "measurement" }),
    st("sensor.grid_out", 120, { unit_of_measurement: "W", device_class: "power", state_class: "measurement" }),
    st("sensor.batt_p", -300, { unit_of_measurement: "W", device_class: "power", state_class: "measurement" }),
    st("sensor.soc", 60, { unit_of_measurement: "%", device_class: "battery", state_class: "measurement" }),
    st("sensor.soh", 97, { unit_of_measurement: "%", state_class: "measurement" }),
    st("sensor.t", 21.5, { unit_of_measurement: "°C", device_class: "temperature", state_class: "measurement" }),
    st("sensor.co2", 1150, { unit_of_measurement: "ppm", device_class: "carbon_dioxide", state_class: "measurement" }),
    st("sensor.pm25", 12, { unit_of_measurement: "µg/m³", device_class: "pm25", state_class: "measurement" }),
    st("sensor.t", 3200, { unit_of_measurement: "L", device_class: "volume_storage", state_class: "measurement", friendly_name: "Rainwater tank" }),
    st("sensor.h", 48, { unit_of_measurement: "%", device_class: "humidity", state_class: "measurement" }),
    st("climate.c", "heat", { current_temperature: 20, temperature: 22, hvac_modes: ["off", "heat"], hvac_action: "heating", min_temp: 7, max_temp: 30, supported_features: 385 }),
    st("light.l", "on", { brightness: 200, color_mode: "brightness", supported_color_modes: ["brightness"] }),
    st("scene.s", "2024-01-01T00:00:00+00:00", { entity_id: ["light.l"] }),
    st("cover.v", "open", { current_position: 100, supported_features: 15, device_class: "shade" }),
    st("cover.w", "closed", { current_position: 0, supported_features: 15, device_class: "shutter" }),
    st("binary_sensor.d", "on", { device_class: "door" }),
    st("binary_sensor.win", "off", { device_class: "window" }),
    st("binary_sensor.smoke", "off", { device_class: "smoke" }),
    st("binary_sensor.co", "off", { device_class: "carbon_monoxide" }),
    st("switch.s", "on"),
    st("script.x", "off"),
    st("timer.tm", "idle", { duration: "0:05:00" }),
    st("alarm_control_panel.a", "disarmed", { code_format: "number", code_arm_required: false, supported_features: 63 }),
    st("person.p", "home", { source: "device_tracker.p", latitude: 41, longitude: 0.6 }),
    st("device_tracker.p", "home", { source_type: "gps", latitude: 41, longitude: 0.6, gps_accuracy: 10 }),
    st("zone.home", "1", { latitude: 41, longitude: 0.6, radius: 100 }),
    st("weather.w", "sunny", { temperature: 20, humidity: 50, wind_speed: 10, pressure: 1015, temperature_unit: "°C", wind_speed_unit: "km/h", pressure_unit: "hPa" }),
    // electricity price sensors for the settings' sensor search
    st("sensor.pvpc", "0.142", { unit_of_measurement: "€/kWh", friendly_name: "PVPC" }),
    st("sensor.octopus_export", "0.065", { unit_of_measurement: "€/kWh", friendly_name: "Octopus export" }),
    // an electric car (one device) and its charger (another), for the EV card
    st("sensor.car_battery", 64, { unit_of_measurement: "%", device_class: "battery", friendly_name: "Car Battery" }),
    st("sensor.car_range", 268, { unit_of_measurement: "km", device_class: "distance", friendly_name: "Car Range" }),
    st("sensor.car_odometer", 33276, { unit_of_measurement: "km", device_class: "distance", friendly_name: "Car Odometer" }),
    st("sensor.car_charging", "charging", { device_class: "enum", options: ["charging", "complete", "disconnected", "stopped"], friendly_name: "Car Charging" }),
    st("number.car_charge_limit", 90, { unit_of_measurement: "%", device_class: "battery", min: 50, max: 100, friendly_name: "Car Charge limit" }),
    st("sensor.car_charge_rate", 49, { unit_of_measurement: "km/h", device_class: "speed", friendly_name: "Car Charge rate" }),
    st("lock.car_lock", "locked", { friendly_name: "Car Lock" }),
    st("binary_sensor.car_front_driver_door", "off", { device_class: "door", friendly_name: "Car Front driver door" }),
    st("switch.car_charge", "on", { friendly_name: "Car Charge" }),
    st("sensor.wallbox_charge_power", 7100, { unit_of_measurement: "W", device_class: "power", friendly_name: "Wallbox Charge power" }),
    st("sensor.wallbox_photovoltaic_power", 4000, { unit_of_measurement: "W", device_class: "power", friendly_name: "Wallbox Photovoltaic power" }),
    st("binary_sensor.wallbox_charging", "on", { device_class: "battery_charging", friendly_name: "Wallbox Charging" }),
    st("sensor.wallbox_charge_energy", 4.2, { unit_of_measurement: "kWh", device_class: "energy", friendly_name: "Wallbox Charge energy" }),
    st("number.wallbox_intensity", 32, { unit_of_measurement: "A", device_class: "current", min: 6, max: 32, friendly_name: "Wallbox Intensity" }),
    // a fridge (one device), for the fridge card
    st("climate.fridge_fridge", "auto", { temperature: 4, min_temp: 1, max_temp: 7, target_temp_step: 1 }),
    st("climate.fridge_freezer", "auto", { temperature: -20, min_temp: -23, max_temp: -15, target_temp_step: 1 }),
    st("binary_sensor.fridge_door_open", "off", { device_class: "door" }),
    st("switch.fridge_express_mode", "off"),
    // a robot vacuum (one device), for the vacuum card
    st("vacuum.robot", "docked", { battery_level: 82 }),
    st("sensor.robot_error", "no_error"),
    st("camera.robot_map", "idle", {
      rooms: { 1: { room_id: 1, name, x0: 0, y0: 0, x1: 5000, y1: 4000, type: 1 }, 2: { room_id: 2, name, x0: 5000, y0: 0, x1: 8000, y1: 4000, type: 4 } },
      charger_position: { x: 4500, y: 3600, a: 270 }, vacuum_position: { x: 4500, y: 3500, a: 270 },
    }),
    st("sun.sun", "above_horizon", { next_rising: now, next_setting: now, elevation: 30, azimuth: 180 }),
  ]);
  const user = { id: "u1", name: "Test", is_admin: !globalThis.__notAdmin }; // __notAdmin: a regular user from the start
  const connection = CONN;
  const callWS = async (m) => {
    if (m.type === "history/history_during_period") {
      const o = {};
      (m.entity_ids || []).forEach((id) => (o[id] = [{ s: states[id]?.state || "0", lu: Date.now() / 1000 - 3600 }]));
      return o;
    }
    if (m.type === "lovelace/dashboards/list") return [];
    if (m.type === "lovelace/config") return { views: [] };
    if (m.type === "frontend/get_user_data") return { value: null };
    if (m.type === "frontend/set_system_data") {
      if (globalThis.__noSystemStore) throw { code: "unknown_command", message: "Unknown command." };
      if (!user.is_admin) throw { code: "unauthorized", message: "Unauthorized" };
      sysSet(m.key, m.value);
      return null;
    }
    return {};
  };
  return {
    states,
    themes: { darkMode: dark, theme: "default", themes: {} },
    selectedTheme: null,
    locale: { language: lang, number_format: "language", time_format: tf },
    language: lang,
    config: { currency: "EUR", unit_system: { temperature: "°C", length: "km", wind_speed: "km/h" }, time_zone: "Europe/Madrid", latitude: 41, longitude: 0.6, version: "2026.12.0", components: [] },
    user,
    callWS,
    callApi: async () => ({}),
    callService: async () => {},
    connection,
    // The living room for the room card; the other cards read no area from here.
    entities: {
      ...Object.fromEntries(["light.l", "binary_sensor.win", "sensor.h", "climate.c", "sensor.p"].map((id) => [id, { entity_id: id, area_id: "living_room" }])),
      ...Object.fromEntries(Object.keys(states).filter((id) => /\.(car|wallbox)_/.test(id)).map((id) => [id, { entity_id: id, device_id: id.includes(".car_") ? "car" : "wallbox" }])),
      ...Object.fromEntries(Object.keys(states).filter((id) => /\.fridge_/.test(id)).map((id) => [id, { entity_id: id, device_id: "fridge" }])),
      ...Object.fromEntries(Object.keys(states).filter((id) => /\.robot/.test(id)).map((id) => [id, { entity_id: id, device_id: "robot" }])),
    },
    areas: { living_room: { area_id: "living_room", name } },
    devices: { car: { id: "car", name: "Car" }, wallbox: { id: "wallbox", name: "Wallbox" }, fridge: { id: "fridge", name }, robot: { id: "robot", name } },
    formatEntityState: (s) => s.state,
    formatEntityAttributeValue: (s, a) => String(s.attributes[a] ?? ""),
    formatEntityAttributeName: (s, a) => a,
    localize: (k) => k,
  };
}

/* Minimal configuration for each card to render against the simulated Home Assistant. */
export const CONFIGS = {
  "wow-badge": { entity: "sensor.soc" },
  "energy-wow-card": { entity: "sensor.p" },
  "battery-wow-card": { entity: "sensor.soc", power_entity: "sensor.batt_p" },
  "energy-flow-wow-card": { solar_entity: "sensor.p", grid_buy_entity: "sensor.total", grid_sell_entity: "sensor.grid_out", battery_power_entity: "sensor.batt_p", battery_soc_entity: "sensor.soc" },
  "battery-health-wow-card": { soh_entity: "sensor.soh", soc_entity: "sensor.soc" },
  "consumption-wow-card": { total_entity: "sensor.total" },
  "climate-wow-card": { entity: "climate.c" },
  "weather-wow-card": { entity: "weather.w" },
  "temperature-wow-card": { entity: "sensor.t" },
  "light-wow-card": { entity: "light.l" },
  "scene-wow-card": { entity: "scene.s" },
  "cover-wow-card": { entity: "cover.v" },
  "cover-wow-group-card": { entities: ["cover.v", "cover.w"] },
  "door-wow-card": { entity: "binary_sensor.d", control_entity: "switch.s" },
  "alarm-wow-card": { entity: "alarm_control_panel.a" },
  "control-wow-card": { entities: ["switch.s", "script.x"] },
  "control-wow-button": { entity: "switch.s" },
  "person-wow-card": { entities: ["person.p"] },
  "radar-wow-card": { preset: "doors" },
  "wow-migrator-card": {},
  "wow-settings-card": {},
  "safety-wow-card": {},
  "water-wow-card": {},
  "meter-wow-card": {},
  "appliance-wow-card": { entity: "sensor.p" },
  "air-wow-card": { entity: "sensor.co2" },
  "tank-wow-card": { entity: "sensor.t" },
  "room-wow-card": { area: "living_room" },
  "ev-wow-card": { entity: "sensor.car_battery" },
  "fridge-wow-card": { entity: "climate.fridge_fridge" },
  "vacuum-wow-card": { entity: "vacuum.robot" },
};
