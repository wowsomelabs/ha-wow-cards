/*
 * A robot vacuum with an invented home, as the Dreame integration tells it, for the tests of the vacuum card.
 * Runs in the page: put(o) gives it to window.__card.
 *   s: states to change; at: attributes to change, by entity; ago: minutes since they changed;
 *   config; map: false for no map; img: false for a map with no image, "grey" for one with no colours, "light" for the light scheme; plain: a robot with only its vacuum entity;
 *   phones: names of phones with the app; admin: false for a regular user; store: what the home has saved
 */
export const robot = (page, o = {}) => page.evaluate(({ s = {}, at = {}, ago = {}, config = {}, map = true, img = true, plain = false, phones = [], admin = true, store = null, fail = false }) => {
  const NOW = Date.now(), base = window.__hass, iso = (t) => new Date(t).toISOString(), states = {}, entities = {};
  const add = (id, state, attributes = {}, platform = "dreame_vacuum") => {
    const t = iso(NOW - (ago[id] ?? 30) * 6e4);
    states[id] = { entity_id: id, state: String(s[id] ?? state), attributes: { friendly_name: id, ...attributes, ...at[id] }, last_changed: t, last_updated: t };
    entities[id] = { entity_id: id, device_id: "rb", platform };
  };
  const R = (id, name, type, x0, y0, x1, y1, color_index, floor_material) => ({ room_id: id, name, type, x0, y0, x1, y1, x: (x0 + x1) / 2, y: (y0 + y1) / 2, color_index, floor_material, visibility: "Visible" });
  const rooms = {
    1: R(1, "Living room", 1, -4000, -2000, 1000, 2000, 0, "Wood"), 2: R(2, "Kitchen", 4, 1000, -2000, 4000, 500, 1, "Tile"), 3: R(3, "Hall", 8, 1000, 500, 4000, 2000, 2, "Wood"),
    4: R(4, "Bedroom", 2, 4000, -2000, 7500, 1200, 0, "Wood"), 5: R(5, "Bathroom", 6, 4000, 1200, 7500, 3200, 1, "Tile"), 6: R(6, "Study", 3, -1000, 2000, 1000, 4600, 3, "Wood"),
  };
  const mapAt = {
    map_id: 7, map_index: 1, rooms, charger_position: { x: 1600, y: 1800, a: 270 }, vacuum_position: { x: 1600, y: 1600, a: 270 }, calibration_points: [{ vacuum: { x: 0, y: 0 }, map: { x: 480, y: 480 } }, { vacuum: { x: 1000, y: 0 }, map: { x: 560, y: 480 } }, { vacuum: { x: 0, y: 1000 }, map: { x: 480, y: 400 } }],
    furnitures: [["Double bed", 5600, -1900, 1500, 1900], ["Sofa", -3900, -1700, 900, 2000], ["Coffee table", -2300, -400, 1000, 700], ["Toilet", 6800, 2500, 400, 600], ["Desk", -700, 3900, 1400, 600]].map(([type, x0, y0, width, height]) => ({ type, x0, y0, width, height })),
    carpets: [[-2800, -1000, -900, 900]], entity_picture: "/map.png",
  };
  const list = Object.values(rooms).map((r) => ({ id: r.room_id, name: r.name, type: r.type }));
  add("vacuum.robo", "docked", plain ? { battery_level: 64 } : { rooms: { Home: list }, selected_map: "Home", started: false });
  if (!plain) {
    const P = { unit_of_measurement: "%" }, H = { unit_of_measurement: "h" };
    add("sensor.robo_error", "no_error", { description: "No error" }); add("sensor.robo_state", "charging_completed"); add("sensor.robo_low_water_warning", "no_warning"); add("sensor.robo_clean_water_tank_status", "installed"); add("sensor.robo_dirty_water_tank_status", "installed"); add("sensor.robo_dust_bag_status", "installed"); add("sensor.robo_detergent_status", "installed");
    add("sensor.robo_battery_level", 82, { ...P, device_class: "battery" }); add("sensor.robo_cleaned_area", 62, { unit_of_measurement: "m²" }); add("sensor.robo_cleaning_time", 71, { unit_of_measurement: "min" }); add("sensor.robo_cleaning_progress", 0, P); add("sensor.robo_current_room", "Hall", { room_id: 3 });
    add("sensor.robo_total_cleaned_area", 5120, { unit_of_measurement: "m²" }); add("sensor.robo_cleaning_count", 143);
    for (const [k, p, h] of [["main_brush", 62, 186], ["side_brush", 44, 88], ["filter", 18, 27], ["sensor_dirty", 71, 21]]) { add(`sensor.robo_${k}_left`, p, P); add(`sensor.robo_${k}_time_left`, h, H); }
    for (const b of ["reset_main_brush", "reset_side_brush", "reset_filter", "reset_sensor", "start_auto_empty", "self_clean", "manual_drying"]) add(`button.robo_${b}`, "unknown");
    const log = {};
    [[0.4, 71, 62], [1.4, 74, 63], [2.4, 70, 61], [3.4, 31, 24, false], [5.4, 72, 62], [6.4, 73, 62], [9.4, 75, 63]].forEach(([d, min, m2, ok = true], i) => { const t = NOW - d * 864e5; log[`clean ${i}`] = { timestamp: Math.round(t / 1e3), cleaning_time: `${min} min`, cleaned_area: `${m2} m²`, completed: ok, status: "Cleaning" }; });
    add("sensor.robo_cleaning_history", iso(NOW - 0.4 * 864e5), log);
    if (map) { add("camera.robo_map", "idle", mapAt); add("camera.robo_map_1", "idle", { ...mapAt, selected: true }); }
  }
  // The image of the map, in four colours with walls, names and a path over it, as the integration paints it.
  const paint = () => {
    const c = document.createElement("canvas"), x = c.getContext("2d"), grey = window.__img === "grey", light = window.__img === "light", wall = light ? "rgb(159,159,159)" : "rgb(64,64,64)", col = light ? ["rgb(121,170,255)", "rgb(255,211,38)", "rgb(141,210,255)", "rgb(150,217,141)"] : grey ? Array(4).fill("rgb(110,110,110)") : ["rgb(13,64,155)", "rgb(130,107,32)", "rgb(35,109,160)", "rgb(60,110,40)"], X = (v) => 480 + v * 0.08, Y = (v) => 480 - v * 0.08;
    c.width = 1200; c.height = 800;
    x.fillStyle = wall; for (const r of Object.values(rooms)) x.fillRect(X(r.x0) - 6, Y(r.y1) - 6, (r.x1 - r.x0) * 0.08 + 12, (r.y1 - r.y0) * 0.08 + 12);
    for (const r of Object.values(rooms)) { x.fillStyle = col[r.color_index]; x.fillRect(X(r.x0) + 4, Y(r.y1) + 4, (r.x1 - r.x0) * 0.08 - 8, (r.y1 - r.y0) * 0.08 - 8); }
    x.clearRect(X(-4000) - 6, Y(2000) - 6, 134, 120); // the living room is an L
    x.fillStyle = wall; x.fillRect(X(-4000), Y(500) - 2, 128, 6); x.fillRect(X(-2400) - 2, Y(2000), 6, 120);
    x.fillStyle = "rgba(200,40,40,.5)"; x.fillRect(X(5200), Y(4600), 120, 90); // a zone out of the home
    if (grey) return new Promise((ok) => c.toBlob(ok));
    // where it has been, the floor is lighter, with its path in white
    for (const [w, s] of [[22, light ? "rgba(255,255,255,.4)" : "rgba(190,190,190,.45)"], [3, light ? "#fff" : "rgb(200,200,200)"]]) { x.lineWidth = w; x.strokeStyle = s; x.beginPath(); for (let v = -1800; v < 400; v += 300) { x.moveTo(X(-3700), Y(v)); x.lineTo(X(3800), Y(v)); } x.stroke(); }
    x.fillStyle = "#fff"; x.font = "18px sans-serif"; for (const r of Object.values(rooms)) { x.beginPath(); x.arc(X(r.x), Y(r.y), 18, 0, 7); x.fill(); x.fillText(r.name, X(r.x) - 40, Y(r.y) + 38); }
    return new Promise((ok) => c.toBlob(ok));
  };
  const F = (window.__fetch ||= window.fetch.bind(window));
  window.__img = img;
  window.fetch = async (u, q) => { if (!String(u).includes("map.png")) return F(u, q); if (!window.__img) throw new Error("no image"); window.__maps = (window.__maps || 0) + 1; return new Response(await paint()); };
  window.__calls = []; window.__api = []; window.__store ||= {};
  if (store) Object.assign(window.__store, store);
  window.__card.hass = window.__rb = {
    ...base, states, entities, devices: { rb: { id: "rb", name: "Robo" } }, user: { ...base.user, is_admin: admin }, hassUrl: undefined, services: { notify: Object.fromEntries(phones.map((p) => [`mobile_app_${p}`, {}])) },
    callService: async (d, sv, data) => { window.__calls.push([d, sv, data]); if (fail) throw new Error("no"); },
    callApi: async (m, p, b) => { window.__api.push([m, p, b]); if (fail) throw new Error("no"); return {}; },
    callWS: async (m) => {
      if (m.type === "history/history_during_period") return Object.fromEntries(m.entity_ids.map((id) => [id, id === "sensor.robo_current_room" ? [["Kitchen", 10], ["Living room", 9.8], ["Hall", 9.5], ["Bedroom", 60], ["Bathroom", 59]].map(([v, h]) => ({ s: v, lu: (NOW - h * 36e5) / 1e3 })).sort((a, b) => a.lu - b.lu) : []]));
      if (m.type === "frontend/get_system_data") return { value: window.__store[m.key] ?? null };
      if (m.type === "frontend/set_system_data") { window.__store[m.key] = m.value; return null; }
      return base.callWS(m);
    },
  };
  window.__card.setConfig({ entity: "vacuum.robo", ...config });
}, o);

/* The robot at work in the kitchen. */
export const WORKING = { s: { "vacuum.robo": "cleaning", "sensor.robo_state": "sweeping", "sensor.robo_cleaning_progress": 46, "sensor.robo_cleaned_area": 29, "sensor.robo_current_room": "Kitchen" }, at: { "sensor.robo_current_room": { room_id: 2 }, "vacuum.robo": { started: true }, "camera.robo_map": { vacuum_position: { x: 2600, y: -600, a: 30 } } } };
