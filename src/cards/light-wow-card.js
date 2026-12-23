/*
 * Light WOW Card for Home Assistant
 *   custom:light-wow-card   lights (light.*) and light switches or relays (switch.*, input_boolean.*)
 *   custom:scene-wow-card   scenes (scene.*)
 *   (also defines light-wow-dialog, light-wow-editor and scene-wow-editor)
 *
 * The drawn lamp lights up with the real colour, white temperature and brightness.
 * Dragging sideways across the card dims or brightens the light live. Includes 19 lamp
 * types, default scenes based on each bulb's capabilities and per-device layouts.
 * light_type values: bulb, group, ceiling, downlight, spotlight, chandelier, pendant,
 * ceiling_fan, panel, floor_lamp, table_lamp, desk_lamp, wall_light, stair_light, led_strip,
 * floodlight, lantern, string_lights and pool. Named colours: warm_white, neutral_white,
 * cool_white, amber, red, green, blue, purple, pink and cyan. The Spanish names of earlier
 * versions are still accepted for both.
 * Layouts: mini (3x2), compact (6x2), row (6x1), tile (6x4) and wide (12x2); auto adapts
 * to the card size. Tap toggles; hold (or right-click) opens a full-screen view with
 * brightness, white, colour, scenes and the day's history.
 *
 * type: custom:light-wow-card
 * entity: light.living_room
 * light_type: pendant
 * layout: compact
 * layout_mobile: row        # per-device layout (also layout_tablet and layout_desktop)
 * scenes:
 *   - { name: Dinner, brightness: 40, color_temp: 2700 }
 *   - { name: Party, brightness: 80, color: "#ff4fa3" }
 *   - scene.living_room_movie
 *
 * scene-wow-card shows one coloured light per lamp in the scene; they light up in
 * sequence when tapped, and the card shows the scene as active until the lights change.
 * With several scenes it becomes a room mood selector.
 *
 * type: custom:scene-wow-card
 * entity: scene.bedroom_relax
 *
 * type: custom:scene-wow-card
 * entities: [scene.bedroom_relax, scene.bedroom_reading, scene.bedroom_night]
 */
(() => {
const LWC_VERSION = "1.0.0";
const WI = globalThis.__wowI18n; // from wow-core.js (deps: ["core"])
const WA = globalThis.__wowA11y; // from wow-core.js: accessible names and descriptions

const HR = 3600e3, MIN = 60e3, DAY = 864e5;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v) => (v === undefined || v === null || v === "" || isNaN(Number(v)) ? null : Number(v));
const f1 = (v) => (Math.round(v * 10) / 10).toString();
const fTime = (t, lang) => WI.time(t, lang);
const capFirst = (s) => (s ? String(s).charAt(0).toUpperCase() + String(s).slice(1) : s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const vibrate = (ms) => { try { navigator.vibrate?.(ms); } catch (e) { /* vibration not supported */ } };
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage not available */ } },
};
/* Relative time in whole hours (WI.ago adds minutes below 2 h, which this card never showed).
 * pre: key prefix, "ago" (shared strings) or "used" (scene card). */
function fAgo(ms, lg, pre = "ago") {
  const m = Math.floor(ms / MIN);
  if (m < 1) return T(lg, `${pre}_now`);
  if (m < 60) return T(lg, `${pre}_m`, { n: m });
  const h = Math.floor(m / 60);
  if (h < 24) return T(lg, `${pre}_h`, { h });
  const d = Math.floor(h / 24);
  return d === 1 ? T(lg, `${pre}_yday`) : T(lg, `${pre}_d`, { n: d });
}
const BAD = ["unavailable", "unknown"];
const COLOR_MODES = ["hs", "xy", "rgb", "rgbw", "rgbww"];

/* Registered properties so colour and brightness can animate: --lwc light colour, --lwg halo, --lwo glass, --lwb brightness */
[["--lwc", "<color>", "#ffbe70"], ["--lwg", "<number>", "0"], ["--lwo", "<number>", "0"], ["--lwb", "<number>", "0"]].forEach(([name, syntax, initialValue]) => {
  try { window.CSS.registerProperty({ name, syntax, inherits: true, initialValue }); } catch (e) { /* already registered */ }
});

/* ---------- UI strings (en · es · ca); shared ones live in wow-core.js ---------- */
const L_I18N = {
  en: {
    card_desc: "Lights that glow in the illustration with their real colour and brightness. Swipe to dim, long-press for colour and scenes.",
    scene_desc: "Scenes shown in the colours of their lights, which cascade on when tapped; the card knows whether the scene is still active. With several, a room mood selector.",
    err_entity: 'Set "entity" (light.* or switch.*)', err_domain: "The entity must be a light (light.*) or a plug (switch.*)",
    err_scene_entity: 'Set "entity" (scene.*) or "entities" with several scenes', err_scene_domain: "The entities must be scenes (scene.*)",
    t_bulb: "Bulb", th_bulb: "Just a plain bulb",
    t_group: "Group", th_group: "Several lights that turn on together",
    t_ceiling: "Ceiling light", th_ceiling: "Flush-mounted on the ceiling",
    t_downlight: "Downlight", th_downlight: "Round, recessed into the ceiling",
    t_spotlight: "Spotlight", th_spotlight: "Adjustable spot, on its own or on a track",
    t_chandelier: "Chandelier", th_chandelier: "Ceiling lamp with arms and candles",
    t_pendant: "Pendant", th_pendant: "Lamp hanging over the table",
    t_ceiling_fan: "Fan with light", th_ceiling_fan: "Ceiling fan with its lamp",
    t_panel: "Panel or tube", th_panel: "Fluorescent tube, LED panel or batten",
    t_floor_lamp: "Floor lamp", th_floor_lamp: "Standing, next to the sofa",
    t_table_lamp: "Table lamp", th_table_lamp: "Bedside table, desk or sideboard",
    t_desk_lamp: "Desk lamp", th_desk_lamp: "For the desk, with an arm",
    t_wall_light: "Wall light", th_wall_light: "On the wall, shining up and down",
    t_stair_light: "Stairs", th_stair_light: "Step lights in the wall",
    t_led_strip: "LED strip", th_led_strip: "Under cabinets, on the ceiling or behind the TV",
    t_floodlight: "Floodlight", th_floodlight: "Outdoor light for a facade or garden",
    t_lantern: "Lantern", th_lantern: "Street lamp or garden bollard",
    t_string_lights: "String lights", th_string_lights: "Bulbs hanging in a row",
    t_pool: "Pool", th_pool: "Underwater light",
    c_warm_white: "Warm white", c_neutral_white: "Neutral white", c_cool_white: "Cool white", c_amber: "Amber", c_red: "Red",
    c_green: "Green", c_blue: "Blue", c_purple: "Purple", c_pink: "Pink", c_cyan: "Cyan",
    hue_white: "White", hue_red: "Red", hue_orange: "Orange", hue_amber: "Amber", hue_yellow: "Yellow", hue_green: "Green", hue_turquoise: "Turquoise", hue_blue: "Blue", hue_purple: "Purple", hue_pink: "Pink",
    k_warm: "Warm white", k_neutral: "Neutral white", k_cool: "Cool white", cap_warm: "Warm", cap_neutral: "Neutral", cap_cool: "Cool",
    dev_mobile: "Phone", dev_tablet: "Tablet", dev_desktop: "Computer",
    lay_auto: "Automatic (adapts)", lay_mini: "Mini · 3 × 2", lay_compact: "Compact · 6 × 2", lay_row: "Row · 6 × 1", lay_tile: "Tile · 6 × 4", lay_wide: "Wide · 12 × 2",
    pr_focus: "Focus", pr_read: "Reading", pr_cosy: "Cosy", pr_night: "Night", pr_full: "Full", pr_medium: "Medium", pr_dim: "Dim",
    pr_sunset: "Sunset", pr_relax: "Relax", pr_cinema: "Cinema", pr_forest: "Forest",
    scene_n: "Scene {n}", sub_scene_off: "Scene · turns it off", sub_ha_scene: "Home Assistant scene", sub_scene: "Scene",
    on_o: "On", on_a: "On", off_o: "Off", off_a: "Off",
    more_opts: "More options", more_opts_title: "Brightness, colour and scenes",
    no_reply: "It didn't respond. Check that it has power.", send_fail_retry: "The command could not be sent. Try again.", send_fail: "The command could not be sent.",
    not_found: "Can't find {id}", will_off: "Will turn off", since_t: "since {t}", group_on: "{n} of {m} on",
    ta_toggle: "turn on or off", ta_fullscreen: "see details", "ta_more-info": "more info", aria_enter: " Enter: {a}.", aria_arrows: " Arrows: brightness.",
    title_drag: "Swipe sideways for brightness · ", title_tap: "tap to turn on or off · ", title_hold: "hold for more options",
    bri: "Brightness", tab_white: "White", tab_color: "Colour", ct_aria: "White temperature", ct_warm: "Warm", ct_cool: "Cool", color: "Colour",
    d_scenes: "Scenes", d_effects: "Effects", d_last24: "Last 24 hours",
    turn_on_n: "Turn on {name}", turn_off_n: "Turn off {name}", tap_on: "Tap to turn on", tap_off: "Tap to turn off", turn_on: "Turn on", turn_off: "Turn off",
    unav_sub: "Once the connection is back you can control it from here · {t}",
    on_since_o: "on since {t}", on_since_a: "on since {t}", off_since_o: "Off since {t}", off_since_a: "Off since {t}",
    slide_on: "Slide to turn on", last_change: "Last change {t}",
    hist_empty: "No history yet. As soon as you turn it on, you'll see here when and for how long.",
    ins_none: "It hasn't been on in the last 24 hours.",
    ins_on_o: "It has been on for <b>{d}</b>{times}.", ins_on_a: "It has been on for <b>{d}</b>{times}.", ins_times: ", across <b>{n}</b> sessions",
    ins_still_o: " On since <b>{t}</b>.", ins_still_a: " On since <b>{t}</b>.", ins_off_at: " It turned off at <b>{t}</b>.",
    no_data: "no data", at_pct: "at {n} %",
    l_entity: "Light", l_tap_action: "On tap", l_hold_action: "On hold", l_per_device: "Different layout per device",
    l_layout_mobile: "On phones", l_layout_tablet: "On tablets", l_layout_desktop: "On computers", l_color: "Light colour", l_icon: "Icon instead of the drawing",
    l_show_scenes: "Scenes on the card", l_default_scenes: "Built-in scenes", l_scene_entities: "Home Assistant scenes", l_transition: "Transition",
    l_live_drag: "The light follows your finger while dragging", l_entities: "Scenes", l_lights: "Scene lights",
    lamp_type: "Lamp type", lamp_type_hint: "Hover to light it up", auto_hint: "From the light's name: {t}",
    o_inherit: "Same as the layout", o_toggle: "Turn on or off", appearance: "Appearance", o_color_auto: "Automatic (the bulb's)", o_activate: "Activate",
    h_per_device: "This device is: {d}. If you resize the card by hand in the Layout tab, that size applies everywhere.",
    h_color: "For lights that only turn on and off, or to give the drawing the bulb's real colour.",
    h_icon: "Empty: the lamp type drawing, which lights up in its colour.",
    h_default_scenes: "Based on what the bulb can do: brightness, whites or colours.",
    h_show_scenes: "In the tile and wide layouts.",
    h_transition: "Seconds it takes to change. Empty: whatever the bulb does (scenes use 0.8 s).",
    h_live_drag: "Turn it off if your lights are on a slow network and get stuck.",
    add_scene: "+ Add scene", cap_scene: "+ Save it as it is now", change_color: "Change the colour", scene_name_ph: "Scene name", remove_n: "Remove {name}", scene_word: "scene",
    light_kind: "Kind of light", m_2200: "Very warm", m_2700: "Warm", m_4000: "Neutral", m_6000: "Cool", m_color: "Colour…", m_none: "Brightness only",
    cap_on: "Creates a scene with the light's current brightness and colour", cap_off: "Set the light the way you like and press here to save it",
    sc_hint: "They come first on the card and in the fullscreen view.", sc_hint_empty: "Set the light the way you like and press “Save it as it is now”. You can also create them by hand.",
    hs_entities: "One: a scene card. Several: a room mood selector, with the active one highlighted.",
    hs_name_multi: "Empty: the word they all share, for example “Bedroom”.", hs_name: "Empty: the scene's name.", hs_per_device: "This device is: {d}.",
    hs_transition: "Seconds the lights take to reach the scene.",
    hs_lights: "Only if the card can't find them by itself (Hue, Zigbee2MQTT or other integrations' scenes). Empty: the scene's lights or those in its room.",
    used_now: "Used just now", used_m: "Used {n} min ago", used_h: "Used {h} h ago", used_yday: "Used yesterday", used_d: "Used {n} days ago",
    sc_fail_retry: "It could not be activated. Try again.", sc_fail: "It could not be activated.",
    activating: "Activating…", active: "On", never_used: "Not used yet", no_lights_short: "Its lights are missing: edit it", no_lights: "Choose its lights in the editor to see their colours",
    learn: " · activate it once and I'll learn its colours", light_off: "off", lights: { one: "{n} light", other: "{n} lights" },
    and: " and ", others: { one: "{n} other thing", other: "{n} other things" }, sc_aria: "Scene {name}: {s}. {det}. Enter: activate",
    tap_activate: "Tap to activate", moods: "Moods", sum_pend: "Activating <b>{name}</b>…", sum_act: "<b>{name}</b> on", sum_last: "Last one: {name}", sum_tap: "Tap one to activate it", active_suffix: ", on",
  },
  es: {
    card_desc: "Luces que se encienden de verdad en el dibujo, con su color y su brillo. Desliza de lado para regular y mantén pulsado para color y escenas.",
    scene_desc: "Escenas con los colores de sus luces: se encienden en cascada al tocarla y la tarjeta sabe si sigue puesta. Con varias, selector de ambientes de la habitación.",
    err_entity: 'Indica "entity" (light.* o switch.*)', err_domain: "La entidad tiene que ser una luz (light.*) o un enchufe (switch.*)",
    err_scene_entity: 'Indica "entity" (scene.*) o "entities" con varias escenas', err_scene_domain: "Las entidades tienen que ser escenas (scene.*)",
    t_bulb: "Bombilla", th_bulb: "Una bombilla sin más",
    t_group: "Grupo", th_group: "Varias luces que se encienden juntas",
    t_ceiling: "Plafón", th_ceiling: "Luz de techo pegada al techo",
    t_downlight: "Ojo de buey", th_downlight: "Redondo, empotrado en el techo",
    t_spotlight: "Foco orientable", th_spotlight: "Foco que se gira, suelto o en carril",
    t_chandelier: "Araña", th_chandelier: "Lámpara de techo con brazos y velas",
    t_pendant: "Colgante", th_pendant: "Lámpara que cuelga sobre la mesa",
    t_ceiling_fan: "Ventilador con luz", th_ceiling_fan: "Ventilador de techo con su lámpara",
    t_panel: "Panel o tubo", th_panel: "Fluorescente, panel LED o regleta",
    t_floor_lamp: "Lámpara de pie", th_floor_lamp: "De suelo, junto al sofá",
    t_table_lamp: "Lámpara de mesa", th_table_lamp: "Mesita de noche, escritorio o aparador",
    t_desk_lamp: "Flexo", th_desk_lamp: "De escritorio, con brazo",
    t_wall_light: "Aplique", th_wall_light: "De pared, con luz arriba y abajo",
    t_stair_light: "Escalera", th_stair_light: "Balizas de peldaño en la pared",
    t_led_strip: "Tira LED", th_led_strip: "Bajo muebles, en el techo o detrás de la tele",
    t_floodlight: "Proyector", th_floodlight: "Foco exterior de fachada o jardín",
    t_lantern: "Farol", th_lantern: "Farola o baliza de jardín",
    t_string_lights: "Guirnalda", th_string_lights: "Bombillas colgadas en hilera",
    t_pool: "Piscina", th_pool: "Luz bajo el agua",
    c_warm_white: "Blanco cálido", c_neutral_white: "Blanco neutro", c_cool_white: "Blanco frío", c_amber: "Ámbar", c_red: "Roja",
    c_green: "Verde", c_blue: "Azul", c_purple: "Morada", c_pink: "Rosa", c_cyan: "Cian",
    hue_white: "Blanco", hue_red: "Rojo", hue_orange: "Naranja", hue_amber: "Ámbar", hue_yellow: "Amarillo", hue_green: "Verde", hue_turquoise: "Turquesa", hue_blue: "Azul", hue_purple: "Morado", hue_pink: "Rosa",
    k_warm: "Blanco cálido", k_neutral: "Blanco neutro", k_cool: "Blanco frío", cap_warm: "Cálido", cap_neutral: "Neutro", cap_cool: "Frío",
    dev_mobile: "Móvil", dev_tablet: "Tablet", dev_desktop: "Ordenador",
    lay_auto: "Automático (se adapta)", lay_mini: "Mini · 3 × 2", lay_compact: "Compacto · 6 × 2", lay_row: "Fila · 6 × 1", lay_tile: "Tarjeta · 6 × 4", lay_wide: "Ancho · 12 × 2",
    pr_focus: "Concentración", pr_read: "Lectura", pr_cosy: "Acogedora", pr_night: "Noche", pr_full: "Máxima", pr_medium: "Media", pr_dim: "Tenue",
    pr_sunset: "Atardecer", pr_relax: "Relax", pr_cinema: "Cine", pr_forest: "Bosque",
    scene_n: "Escena {n}", sub_scene_off: "Escena · la apaga", sub_ha_scene: "Escena de Home Assistant", sub_scene: "Escena",
    on_o: "Encendido", on_a: "Encendida", off_o: "Apagado", off_a: "Apagada",
    more_opts: "Más opciones", more_opts_title: "Brillo, color y escenas",
    no_reply: "No ha respondido. Revisa que tenga corriente.", send_fail_retry: "No se ha podido enviar la orden. Inténtalo de nuevo.", send_fail: "No se ha podido enviar la orden.",
    not_found: "No encuentro {id}", will_off: "Se apagará", since_t: "desde las {t}", group_on: "{n} de {m} encendidas",
    ta_toggle: "encender o apagar", ta_fullscreen: "ver detalles", "ta_more-info": "más información", aria_enter: " Intro: {a}.", aria_arrows: " Flechas: brillo.",
    title_drag: "Desliza de lado para el brillo · ", title_tap: "toca para encender o apagar · ", title_hold: "mantén pulsado para más opciones",
    bri: "Brillo", tab_white: "Blanco", tab_color: "Color", ct_aria: "Temperatura de blanco", ct_warm: "Cálida", ct_cool: "Fría", color: "Color",
    d_scenes: "Escenas", d_effects: "Efectos", d_last24: "Últimas 24 horas",
    turn_on_n: "Encender {name}", turn_off_n: "Apagar {name}", tap_on: "Toca para encender", tap_off: "Toca para apagar", turn_on: "Encender", turn_off: "Apagar",
    unav_sub: "Cuando vuelva la conexión podrás manejarla desde aquí · {t}",
    on_since_o: "encendido desde las {t}", on_since_a: "encendida desde las {t}", off_since_o: "Apagado desde las {t}", off_since_a: "Apagada desde las {t}",
    slide_on: "Desliza para encender", last_change: "Último cambio {t}",
    hist_empty: "Todavía no hay historial. En cuanto la enciendas, aquí verás cuándo y cuánto rato.",
    ins_none: "No se ha encendido en las últimas 24 horas.",
    ins_on_o: "Ha estado encendido <b>{d}</b>{times}.", ins_on_a: "Ha estado encendida <b>{d}</b>{times}.", ins_times: ", en <b>{n}</b> ratos",
    ins_still_o: " Lleva encendido desde las <b>{t}</b>.", ins_still_a: " Lleva encendida desde las <b>{t}</b>.", ins_off_at: " Se apagó a las <b>{t}</b>.",
    no_data: "sin datos", at_pct: "al {n} %",
    l_entity: "Luz", l_tap_action: "Al tocar", l_hold_action: "Al mantener pulsado", l_per_device: "Formato distinto según el dispositivo",
    l_layout_mobile: "En el móvil", l_layout_tablet: "En la tablet", l_layout_desktop: "En el ordenador", l_color: "Color de la luz", l_icon: "Icono en lugar del dibujo",
    l_show_scenes: "Escenas en la tarjeta", l_default_scenes: "Escenas de serie", l_scene_entities: "Escenas de Home Assistant", l_transition: "Transición",
    l_live_drag: "La luz sigue al dedo mientras arrastras", l_entities: "Escenas", l_lights: "Luces de la escena",
    lamp_type: "Tipo de lámpara", lamp_type_hint: "Pasa por encima para encenderla", auto_hint: "Según el nombre de la luz: {t}",
    o_inherit: "Igual que el formato", o_toggle: "Encender o apagar", appearance: "Aspecto", o_color_auto: "Automático (la de la bombilla)", o_activate: "Ponerla",
    h_per_device: "Este dispositivo es: {d}. Si cambias el tamaño a mano en la pestaña Diseño, ese tamaño manda en todos.",
    h_color: "Para luces que solo encienden y apagan, o para que el dibujo tenga el color real de la bombilla.",
    h_icon: "Vacío: el dibujo del tipo de lámpara, que se enciende con su color.",
    h_default_scenes: "Según lo que sepa hacer la bombilla: brillo, blancos o colores.",
    h_show_scenes: "En los formatos tarjeta y ancho.",
    h_transition: "Segundos que tarda en cambiar. Vacío: lo que haga la bombilla (las escenas usan 0,8 s).",
    h_live_drag: "Desactívalo si tus luces van por una red lenta y se atascan.",
    add_scene: "+ Añadir escena", cap_scene: "+ Guardar cómo está ahora", change_color: "Cambiar el color", scene_name_ph: "Nombre de la escena", remove_n: "Quitar {name}", scene_word: "escena",
    light_kind: "Tipo de luz", m_2200: "Muy cálida", m_2700: "Cálida", m_4000: "Neutra", m_6000: "Fría", m_color: "Color…", m_none: "Solo brillo",
    cap_on: "Crea una escena con el brillo y el color que tiene ahora la luz", cap_off: "Enciende la luz como te guste y pulsa aquí para guardarla",
    sc_hint: "Se ven primero en la tarjeta y en la pantalla completa.", sc_hint_empty: "Pon la luz como te guste y pulsa «Guardar cómo está ahora». También puedes crearlas a mano.",
    hs_entities: "Una: tarjeta de escena. Varias: selector de ambientes de una habitación, con la que está puesta marcada.",
    hs_name_multi: "Vacío: la palabra que comparten todas, por ejemplo «Dormitorio».", hs_name: "Vacío: el nombre de la escena.", hs_per_device: "Este dispositivo es: {d}.",
    hs_transition: "Segundos que tardan las luces en llegar a la escena.",
    hs_lights: "Solo si la tarjeta no las encuentra sola (escenas de Hue, Zigbee2MQTT u otras integraciones). Vacío: las de la escena o las de su habitación.",
    used_now: "Usada ahora mismo", used_m: "Usada hace {n} min", used_h: "Usada hace {h} h", used_yday: "Usada ayer", used_d: "Usada hace {n} días",
    sc_fail_retry: "No se ha podido poner. Inténtalo de nuevo.", sc_fail: "No se ha podido poner.",
    activating: "Poniendo…", active: "Puesta", never_used: "Sin usar todavía", no_lights_short: "Faltan sus luces: edítala", no_lights: "Elige sus luces en el editor para ver sus colores",
    learn: " · ponla una vez y aprenderé sus colores", light_off: "apagada", lights: { one: "{n} luz", other: "{n} luces" },
    and: " y ", others: { one: "{n} cosa más", other: "{n} cosas más" }, sc_aria: "Escena {name}: {s}. {det}. Intro: ponerla",
    tap_activate: "Toca para ponerla", moods: "Ambientes", sum_pend: "Poniendo <b>{name}</b>…", sum_act: "<b>{name}</b> puesta", sum_last: "La última, {name}", sum_tap: "Toca una para ponerla", active_suffix: ", puesta",
  },
  ca: {
    card_desc: "Llums que s'encenen de debò al dibuix, amb el seu color i la seva brillantor. Llisca de costat per regular-los i mantén premut per al color i les escenes.",
    scene_desc: "Escenes amb els colors dels seus llums: s'encenen en cascada en tocar-la i la targeta sap si encara està posada. Amb diverses, selector d'ambients de l'habitació.",
    err_entity: 'Indica "entity" (light.* o switch.*)', err_domain: "L'entitat ha de ser un llum (light.*) o un endoll (switch.*)",
    err_scene_entity: 'Indica "entity" (scene.*) o "entities" amb diverses escenes', err_scene_domain: "Les entitats han de ser escenes (scene.*)",
    t_bulb: "Bombeta", th_bulb: "Una bombeta i prou",
    t_group: "Grup", th_group: "Diversos llums que s'encenen alhora",
    t_ceiling: "Plafó", th_ceiling: "Enganxat al sostre",
    t_downlight: "Ull de bou", th_downlight: "Rodó, encastat al sostre",
    t_spotlight: "Focus orientable", th_spotlight: "Focus que es gira, solt o en carril",
    t_chandelier: "Aranya", th_chandelier: "Làmpada de sostre amb braços i espelmes",
    t_pendant: "Làmpada penjant", th_pendant: "Làmpada que penja sobre la taula",
    t_ceiling_fan: "Ventilador amb llum", th_ceiling_fan: "Ventilador de sostre amb el seu llum",
    t_panel: "Panell o tub", th_panel: "Fluorescent, panell LED o regleta",
    t_floor_lamp: "Làmpada de peu", th_floor_lamp: "De terra, al costat del sofà",
    t_table_lamp: "Làmpada de taula", th_table_lamp: "Tauleta de nit, escriptori o bufet",
    t_desk_lamp: "Flexo", th_desk_lamp: "D'escriptori, amb braç",
    t_wall_light: "Aplic", th_wall_light: "De paret, amb llum cap amunt i cap avall",
    t_stair_light: "Escala", th_stair_light: "Balises de graó a la paret",
    t_led_strip: "Tira LED", th_led_strip: "Sota els mobles, al sostre o darrere la tele",
    t_floodlight: "Projector", th_floodlight: "Focus exterior de façana o jardí",
    t_lantern: "Fanal", th_lantern: "Fanal de carrer o balisa de jardí",
    t_string_lights: "Garlanda", th_string_lights: "Bombetes penjades en filera",
    t_pool: "Piscina", th_pool: "Llum sota l'aigua",
    c_warm_white: "Blanc càlid", c_neutral_white: "Blanc neutre", c_cool_white: "Blanc fred", c_amber: "Ambre", c_red: "Vermella",
    c_green: "Verda", c_blue: "Blava", c_purple: "Morada", c_pink: "Rosa", c_cyan: "Cian",
    hue_white: "Blanc", hue_red: "Vermell", hue_orange: "Taronja", hue_amber: "Ambre", hue_yellow: "Groc", hue_green: "Verd", hue_turquoise: "Turquesa", hue_blue: "Blau", hue_purple: "Morat", hue_pink: "Rosa",
    k_warm: "Blanc càlid", k_neutral: "Blanc neutre", k_cool: "Blanc fred", cap_warm: "Càlid", cap_neutral: "Neutre", cap_cool: "Fred",
    dev_mobile: "Mòbil", dev_tablet: "Tauleta", dev_desktop: "Ordinador",
    lay_auto: "Automàtic (s'adapta)", lay_mini: "Mini · 3 × 2", lay_compact: "Compacte · 6 × 2", lay_row: "Fila · 6 × 1", lay_tile: "Targeta · 6 × 4", lay_wide: "Ample · 12 × 2",
    pr_focus: "Concentració", pr_read: "Lectura", pr_cosy: "Acollidora", pr_night: "Nit", pr_full: "Màxima", pr_medium: "Mitjana", pr_dim: "Tènue",
    pr_sunset: "Posta de sol", pr_relax: "Relax", pr_cinema: "Cinema", pr_forest: "Bosc",
    scene_n: "Escena {n}", sub_scene_off: "Escena · l'apaga", sub_ha_scene: "Escena de Home Assistant", sub_scene: "Escena",
    on_o: "Encès", on_a: "Encesa", off_o: "Apagat", off_a: "Apagada",
    more_opts: "Més opcions", more_opts_title: "Brillantor, color i escenes",
    no_reply: "No ha respost. Comprova que tingui corrent.", send_fail_retry: "No s'ha pogut enviar l'ordre. Torna-ho a provar.", send_fail: "No s'ha pogut enviar l'ordre.",
    not_found: "No trobo {id}", will_off: "S'apagarà", since_t: "des de les {t}", group_on: "{n} de {m} encesos",
    ta_toggle: "encendre o apagar", ta_fullscreen: "veure'n els detalls", "ta_more-info": "més informació", aria_enter: " Intro: {a}.", aria_arrows: " Fletxes: brillantor.",
    title_drag: "Llisca de costat per a la brillantor · ", title_tap: "toca per encendre o apagar · ", title_hold: "mantén premut per a més opcions",
    bri: "Brillantor", tab_white: "Blanc", tab_color: "Color", ct_aria: "Temperatura del blanc", ct_warm: "Càlida", ct_cool: "Freda", color: "Color",
    d_scenes: "Escenes", d_effects: "Efectes", d_last24: "Últimes 24 hores",
    turn_on_n: "Encén {name}", turn_off_n: "Apaga {name}", tap_on: "Toca per encendre", tap_off: "Toca per apagar", turn_on: "Encén", turn_off: "Apaga",
    unav_sub: "Quan torni la connexió el podràs controlar des d'aquí · {t}",
    on_since_o: "encès des de les {t}", on_since_a: "encesa des de les {t}", off_since_o: "Apagat des de les {t}", off_since_a: "Apagada des de les {t}",
    slide_on: "Llisca per encendre", last_change: "Últim canvi {t}",
    hist_empty: "Encara no hi ha historial. Quan l'encenguis, aquí veuràs quan i quanta estona.",
    ins_none: "No s'ha encès en les últimes 24 hores.",
    ins_on_o: "Ha estat encès <b>{d}</b>{times}.", ins_on_a: "Ha estat encesa <b>{d}</b>{times}.", ins_times: ", en <b>{n}</b> estones",
    ins_still_o: " Està encès des de les <b>{t}</b>.", ins_still_a: " Està encesa des de les <b>{t}</b>.", ins_off_at: " S'ha apagat a les <b>{t}</b>.",
    no_data: "sense dades", at_pct: "al {n} %",
    l_entity: "Llum", l_tap_action: "En tocar", l_hold_action: "En mantenir premut", l_per_device: "Format diferent segons el dispositiu",
    l_layout_mobile: "Al mòbil", l_layout_tablet: "A la tauleta", l_layout_desktop: "A l'ordinador", l_color: "Color de la llum", l_icon: "Icona en lloc del dibuix",
    l_show_scenes: "Escenes a la targeta", l_default_scenes: "Escenes de sèrie", l_scene_entities: "Escenes de Home Assistant", l_transition: "Transició",
    l_live_drag: "La llum segueix el dit mentre arrossegues", l_entities: "Escenes", l_lights: "Llums de l'escena",
    lamp_type: "Tipus de llum", lamp_type_hint: "Passa-hi per sobre per encendre'l", auto_hint: "Segons el nom del llum: {t}",
    o_inherit: "Igual que el format", o_toggle: "Encendre o apagar", appearance: "Aspecte", o_color_auto: "Automàtic (el de la bombeta)", o_activate: "Posar-la",
    h_per_device: "Aquest dispositiu és: {d}. Si canvies la mida a mà a la pestanya Disseny, aquesta mida mana en tots.",
    h_color: "Per a llums que només s'encenen i s'apaguen, o perquè el dibuix tingui el color real de la bombeta.",
    h_icon: "Buit: el dibuix del tipus de llum, que s'encén amb el seu color.",
    h_default_scenes: "Segons el que sàpiga fer la bombeta: brillantor, blancs o colors.",
    h_show_scenes: "En els formats targeta i ample.",
    h_transition: "Segons que triga a canviar. Buit: el que faci la bombeta (les escenes fan servir 0,8 s).",
    h_live_drag: "Desactiva-ho si els teus llums van per una xarxa lenta i s'encallen.",
    add_scene: "+ Afegeix una escena", cap_scene: "+ Desa-la com està ara", change_color: "Canvia el color", scene_name_ph: "Nom de l'escena", remove_n: "Treu {name}", scene_word: "escena",
    light_kind: "Tipus de llum", m_2200: "Molt càlida", m_2700: "Càlida", m_4000: "Neutra", m_6000: "Freda", m_color: "Color…", m_none: "Només brillantor",
    cap_on: "Crea una escena amb la brillantor i el color que té ara el llum", cap_off: "Encén el llum com t'agradi i prem aquí per desar-lo",
    sc_hint: "Es veuen primer a la targeta i a la pantalla completa.", sc_hint_empty: "Posa el llum com t'agradi i prem «Desa-la com està ara». També les pots crear a mà.",
    hs_entities: "Una: targeta d'escena. Diverses: selector d'ambients d'una habitació, amb la que està posada marcada.",
    hs_name_multi: "Buit: la paraula que comparteixen totes, per exemple «Dormitori».", hs_name: "Buit: el nom de l'escena.", hs_per_device: "Aquest dispositiu és: {d}.",
    hs_transition: "Segons que triguen els llums a arribar a l'escena.",
    hs_lights: "Només si la targeta no els troba sola (escenes de Hue, Zigbee2MQTT o altres integracions). Buit: els de l'escena o els de la seva habitació.",
    used_now: "Posada ara mateix", used_m: "Posada fa {n} min", used_h: "Posada fa {h} h", used_yday: "Posada ahir", used_d: "Posada fa {n} dies",
    sc_fail_retry: "No s'ha pogut posar. Torna-ho a provar.", sc_fail: "No s'ha pogut posar.",
    activating: "Posant…", active: "Posada", never_used: "Encara no s'ha fet servir", no_lights_short: "Li falten els llums: edita-la", no_lights: "Tria els seus llums a l'editor per veure'n els colors",
    learn: " · posa-la un cop i n'aprendré els colors", light_off: "apagat", lights: { one: "{n} llum", other: "{n} llums" },
    and: " i ", others: { one: "{n} cosa més", other: "{n} coses més" }, sc_aria: "Escena {name}: {s}. {det}. Intro: posar-la",
    tap_activate: "Toca per posar-la", moods: "Ambients", sum_pend: "Posant <b>{name}</b>…", sum_act: "<b>{name}</b> posada", sum_last: "L'última, {name}", sum_tap: "Toca'n una per posar-la", active_suffix: ", posada",
  },
};
const T = (lg, k, v) => WI.t(L_I18N, lg, k, v);

/* ---------- colour ---------- */
function k2rgb(k) {
  const t = clamp(k, 1000, 40000) / 100;
  let r, g, b;
  if (t <= 66) { r = 255; g = 99.4708025861 * Math.log(t) - 161.1195681661; b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307; }
  else { r = 329.698727446 * Math.pow(t - 60, -0.1332047592); g = 288.1221695283 * Math.pow(t - 60, -0.0755148492); b = 255; }
  return [r, g, b].map((v) => clamp(Math.round(v), 0, 255));
}
function hs2rgb(h, s) {
  s = clamp(s, 0, 100) / 100;
  const f = (n) => { const k = (n + h / 60) % 6; return 1 - s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [f(5), f(3), f(1)].map((v) => Math.round(v * 255));
}
function rgb2hs([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
  return [Math.round(h), Math.round(mx ? (d / mx) * 100 : 0)];
}
const toHex = (rgb) => "#" + rgb.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0")).join("");
const css = (rgb) => `rgb(${rgb.map((v) => Math.round(v)).join(",")})`;
/* Named colours for `color`; labels come from the c_<key> strings */
const NAMED = {
  warm_white: [255, 178, 96], neutral_white: [255, 224, 178], cool_white: [214, 232, 255], amber: [255, 166, 38], red: [255, 82, 82],
  green: [64, 222, 122], blue: [82, 150, 255], purple: [170, 112, 255], pink: [255, 96, 186], cyan: [56, 224, 232],
};
/* colour names of earlier versions, accepted forever so existing dashboards keep working */
const COLOR_ALIAS = { calida: "warm_white", neutra: "neutral_white", fria: "cool_white", ambar: "amber", roja: "red", verde: "green", azul: "blue", morada: "purple", rosa: "pink", cian: "cyan" }; // lang-allow
const normColor = (v) => (typeof v === "string" ? COLOR_ALIAS[v.trim().toLowerCase()] || v : v);
function parseColor(v) {
  if (Array.isArray(v) && v.length >= 3) return v.slice(0, 3).map(Number);
  if (typeof v !== "string") return null;
  const s = normColor(v.trim().toLowerCase());
  if (NAMED[s]) return NAMED[s];
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s);
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}
const WARM = [255, 190, 112];
const HUES = [[14, "red"], [38, "orange"], [50, "amber"], [70, "yellow"], [160, "green"], [200, "turquoise"], [258, "blue"], [292, "purple"], [338, "pink"], [361, "red"]];
const hueName = (h, s, lg) => T(lg, `hue_${s < 16 ? "white" : HUES.find(([lim]) => h < lim)[1]}`);
const kKey = (k) => (k < 3200 ? "warm" : k < 4800 ? "neutral" : "cool");
const kName = (k, lg) => T(lg, `k_${kKey(k)}`);
const hueDist = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };

/* ---------- device ---------- */
const DEVS = ["mobile", "tablet", "desktop"];
function devKind() {
  try {
    const w = Math.min(window.screen?.width || innerWidth, window.screen?.height || innerHeight);
    if (w < 600) return "mobile";
    const coarse = window.matchMedia("(pointer: coarse)").matches || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
    return coarse ? "tablet" : "desktop";
  } catch (e) { return "desktop"; }
}
const LAYOUTS = { auto: [6, 2], mini: [3, 2], compact: [6, 2], row: [6, 1], tile: [6, 4], wide: [12, 2] };
const layOpts = (lg) => Object.keys(LAYOUTS).map((k) => [k, T(lg, `lay_${k}`)]);

/* =====================================================================
 * Lamps (64px viewBox). Part kinds: g lit glass, b body, l line, s strip, f filament
 * ===================================================================== */
const circ = (cx, cy, r) => `M${f1(cx - r)} ${f1(cy)}a${f1(r)} ${f1(r)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-2 * r)} 0z`;
const rr = (x, y, w, h, r) => `M${f1(x + r)} ${f1(y)}h${f1(w - 2 * r)}a${f1(r)} ${f1(r)} 0 0 1 ${f1(r)} ${f1(r)}v${f1(h - 2 * r)}a${f1(r)} ${f1(r)} 0 0 1 ${f1(-r)} ${f1(r)}h${f1(-(w - 2 * r))}a${f1(r)} ${f1(r)} 0 0 1 ${f1(-r)} ${f1(-r)}v${f1(-(h - 2 * r))}a${f1(r)} ${f1(r)} 0 0 1 ${f1(r)} ${f1(-r)}z`;
function bulb(cx, top, r, fil) {
  const a = 0.55 * r, yb = top + 1.835 * r, yn = top + 2.3 * r;
  const p = [["g", `M${f1(cx - a)} ${f1(yb)}A${f1(r)} ${f1(r)} 0 1 1 ${f1(cx + a)} ${f1(yb)}L${f1(cx + 0.45 * r)} ${f1(yn)}H${f1(cx - 0.45 * r)}Z`]];
  if (fil) p.push(["f", `M${f1(cx - 0.32 * r)} ${f1(top + 1.85 * r)}l${f1(0.16 * r)} ${f1(-0.55 * r)} ${f1(0.16 * r)} ${f1(0.28 * r)} ${f1(0.16 * r)} ${f1(-0.28 * r)} ${f1(0.16 * r)} ${f1(0.55 * r)}`]);
  p.push(["b", rr(cx - 0.44 * r, yn + 0.12 * r, 0.88 * r, 0.36 * r, 0.1 * r)], ["b", rr(cx - 0.3 * r, yn + 0.56 * r, 0.6 * r, 0.28 * r, 0.13 * r)]);
  return p;
}
const cub = (p0, p1, p2, p3, t) => { const u = 1 - t; return [0, 1].map((i) => u * u * u * p0[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t * t * t * p3[i]); };
const STRIP = "M6 40C16 26 26 26 32 40S48 54 58 40";
const STRIP_LEDS = [[[6, 40], [16, 26], [26, 26], [32, 40]], [[32, 40], [38, 54], [48, 54], [58, 40]]].flatMap((s) => [0.12, 0.37, 0.63, 0.88].map((t) => cub(...s, t)));
const quad = (t) => { const u = 1 - t; return [u * u * 3 + 2 * u * t * 32 + t * t * 61, u * u * 12 + 2 * u * t * 34 + t * t * 12]; };
const STRING = [0.1, 0.3, 0.5, 0.7, 0.9].map(quad);
const WAVES = "M5 11q6.75-4 13.5 0t13.5 0t13.5 0t13.5 0M5 19q6.75-4 13.5 0t13.5 0t13.5 0t13.5 0";

const rotP = (pts, deg, tx, ty) => { const r = (deg * Math.PI) / 180, c = Math.cos(r), sn = Math.sin(r); return pts.map(([x, y]) => [tx + x * c - y * sn, ty + x * sn + y * c]); };
const poly = (pts) => `M${pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L")}Z`;
/* adjustable spotlight: body rotated 24 degrees on its joint */
const SPOT = (() => { const R = (p) => rotP(p, 24, 36, 15); return { body: poly(R([[-7, -1], [7, -1], [7, 16], [-7, 16]])), glass: poly(R([[-7, 16], [7, 16], [6, 19.5], [-6, 19.5]])), beam: poly(R([[-6, 19], [6, 19], [17, 50], [-17, 50]])), src: R([[0, 22]])[0] }; })();
/* desk lamp: head tilted towards the desk */
const DESK = (() => { const R = (p) => rotP(p, -32, 47, 27); return { shade: poly(R([[-4, -9], [4, -9], [11, 5], [-11, 5]])), glass: poly(R([[-11, 5], [11, 5], [9, 8.5], [-9, 8.5]])), beam: poly(R([[-10, 8], [10, 8], [21, 31], [-21, 31]])), src: R([[0, 9]])[0] }; })();
const STEPS = [[4, 60], [16, 48], [28, 36], [40, 24]];
const CHAND = [[13, 25], [22.5, 30.5], [41.5, 30.5], [51, 25]];
const flame = (x, y) => `M${x} ${y - 12}c3 4 4 6 4 8a4 4 0 0 1-8 0c0-2 1-4 4-8z`;
/* Lamp drawings; labels and hints come from the t_<key> and th_<key> strings. g: grammatical gender of the state in Spanish and Catalan ("o" or "a") */
const TYPES = {
  bulb: { g: "a", src: [32, 21, 30], parts: bulb(32, 5, 16, true) },
  group: { g: "o", src: [32, 22, 34], parts: [...bulb(32, 3, 11), ...bulb(14, 16, 8.5), ...bulb(50, 16, 8.5)] },
  ceiling: { g: "o", src: [32, 20, 30], beams: [{ d: "M13 25L3 62H61L51 25Z" }], parts: [["l", "M8 8h48"], ["b", rr(22, 8, 20, 5, 1.5)], ["g", "M10 14H54A22 13 0 0 1 10 14Z"]] },
  pendant: { g: "a", src: [32, 35, 26], beams: [{ d: "M16 34L4 62H60L48 34Z" }], parts: [["l", "M32 1v11"], ["b", rr(29, 11, 6, 5, 1.2)], ["g", "M24 33a8 5 0 0 0 16 0z"], ["b", "M24 16h16l10 17H14z"]] },
  downlight: { g: "o", src: [32, 32, 30], parts: [["b", circ(32, 32, 21)], ["l", circ(32, 32, 17.5)], ["g", circ(32, 32, 14)]] },
  spotlight: { g: "o", src: [SPOT.src[0], SPOT.src[1], 26], beams: [{ d: SPOT.beam }], parts: [["l", "M14 5h36M36 5v7"], ["b", SPOT.body], ["g", SPOT.glass], ["b", circ(36, 14, 3)]] },
  chandelier: { g: "a", src: [32, 24, 34], flat: true, parts: [["l", "M32 1v11"], ["l", "M13 25c0 7 9 10 19 10s19-3 19-10M32 18v17"], ["b", rr(28.5, 11, 7, 9, 2.5)], ...CHAND.flatMap(([x, y]) => [["b", rr(x - 3, y, 6, 3, 1)], ["g", flame(x, y)]]), ["g", "M32 37l3.2 4.5-3.2 5.5-3.2-5.5z"]] },
  ceiling_fan: { g: "o", src: [32, 25, 26], beams: [{ d: "M24 25L11 62H53L40 25Z" }], parts: [["l", "M14 3h36M32 3v9"], ["b", "M25 15L3 12.5v4.5L25 19z"], ["b", "M39 15l22-2.5v4.5L39 19z"], ["b", rr(23, 11, 18, 9, 3.5)], ["g", "M25 20h14a7 6 0 0 1-14 0z"]] },
  floodlight: { g: "o", src: [32, 27, 34], beams: [{ d: "M14 34L3 63H61L50 34Z" }], parts: [["l", "M16 9v5M24 9v5M32 9v5M40 9v5M48 9v5"], ["l", "M32 40v10M22 52h20"], ["b", rr(9, 14, 46, 26, 4)], ["g", rr(14, 19, 36, 16, 2)]] },
  led_strip: { g: "a", src: [32, 40, 36], aura: STRIP, flat: true, parts: [["s", STRIP], ...STRIP_LEDS.map(([x, y]) => ["g", circ(x, y, 2.5)])] },
  floor_lamp: { g: "a", src: [32, 21, 30], beams: [{ d: "M17 25L7 59H57L47 25Z" }, { d: "M24 8L19 0H45L40 8Z", up: true }], parts: [["l", "M32 26v30"], ["l", "M22 57h20"], ["g", "M17 24h30a15 3.2 0 0 1-30 0z"], ["b", "M24 7h16l7 17H17z"]] },
  table_lamp: { g: "a", src: [32, 22, 28], beams: [{ d: "M15 34L6 60H58L49 34Z" }, { d: "M22 11L18 1H46L42 11Z", up: true }], parts: [["b", rr(30.6, 33, 2.8, 16, 1.2)], ["b", rr(22, 48, 20, 5, 2.5)], ["g", "M22 11h20l7 22H15z"]] },
  wall_light: { g: "o", src: [33, 32, 30], beams: [{ d: "M22 14L14 0H52L44 14Z", up: true }, { d: "M22 50L14 64H52L44 50Z" }], parts: [["b", rr(5, 12, 8, 40, 2.5)], ["l", "M13 32h8"], ["g", rr(21, 14, 24, 36, 6)]] },
  desk_lamp: { g: "o", src: [DESK.src[0], DESK.src[1], 26], beams: [{ d: DESK.beam }], parts: [["l", "M19 54L24 33L42 21"], ["b", rr(8, 54, 23, 5, 2.5)], ["b", circ(24, 33, 2.6)], ["g", DESK.glass], ["b", DESK.shade]] },
  stair_light: { g: "a", src: [32, 38, 34], flat: true, beams: STEPS.map(([x, y]) => ({ d: `M${x + 3} ${y - 6}L${x + 1} ${y}H${x + 11}L${x + 9} ${y - 6}Z` })), parts: [["b", "M3 61H16V49H28V37H40V25H52V13H61V63H3Z"], ...STEPS.map(([x, y]) => ["g", rr(x + 3, y - 9, 6, 3, 1.2)])] },
  lantern: { g: "o", src: [32, 21, 28], parts: [["b", rr(30, 30, 4, 26, 1)], ["l", "M23 57h18"], ["g", "M23 14h18v15H23z"], ["l", "M22 13v17M42 13v17M21 30h22"], ["b", "M19 14h26l-5-8H24z"], ["b", rr(30.5, 2.5, 3, 4, 1)]] },
  string_lights: { g: "a", src: [32, 28, 38], flat: true, parts: [["l", "M3 12Q32 34 61 12"], ...STRING.flatMap(([x, y]) => [["b", rr(x - 1.9, y - 0.6, 3.8, 3.4, 0.9)], ["g", `M${f1(x - 1.7)} ${f1(y + 2.8)}h3.4l1.8 4.2a3.6 3.6 0 1 1-7 0z`]])] },
  pool: { g: "a", src: [32, 44, 26], beams: [{ d: "M24 40L11 24H53L40 40Z", up: true }], parts: [["l", WAVES], ["b", circ(32, 46, 12)], ["g", circ(32, 46, 8.5)]] },
  panel: { g: "o", src: [32, 25, 34], beams: [{ d: "M8 31L2 62H62L56 31Z" }], parts: [["l", "M10 10h44M18 10v10M46 10v10"], ["g", rr(6, 20, 52, 10, 5)]] },
};
const TYPE_ORDER = ["bulb", "group", "ceiling", "downlight", "spotlight", "chandelier", "pendant", "ceiling_fan", "panel", "floor_lamp", "table_lamp", "desk_lamp", "wall_light", "stair_light", "led_strip", "floodlight", "lantern", "string_lights", "pool"];
/* light_type values of earlier versions, accepted forever so existing dashboards keep working */
const TYPE_ALIAS = { bombilla: "bulb", grupo: "group", plafon: "ceiling", ojo_buey: "downlight", foco: "spotlight", arana: "chandelier", colgante: "pendant", ventilador: "ceiling_fan", lampara_pie: "floor_lamp", lampara_mesa: "table_lamp", flexo: "desk_lamp", aplique: "wall_light", escalera: "stair_light", tira: "led_strip", proyector: "floodlight", farola: "lantern", guirnalda: "string_lights", piscina: "pool" }; // lang-allow
const normType = (t) => (TYPES[t] ? t : TYPE_ALIAS[t] || null);
const typeLabel = (lg, t) => T(lg, `t_${t}`);
/* Reads user entity names, so it matches Spanish and English words */
function guessType(st, id, name) {
  const s = `${name || ""} ${id || ""} ${st?.attributes?.friendly_name || ""}`.toLowerCase();
  if (Array.isArray(st?.attributes?.entity_id) && st.attributes.entity_id.length > 1) return "group";
  if (/tira|strip|\bled\b|ambilight|neon|hue play|gradient/.test(s)) return "led_strip";
  if (/guirnal|string|navid|christmas|xmas|fairy/.test(s)) return "string_lights";
  if (/piscina|pool|spa\b|jacuzzi/.test(s)) return "pool";
  if (/proyector|flood|reflector|fachada/.test(s)) return "floodlight";
  if (/ventilador|\bfan\b/.test(s)) return "ceiling_fan";
  if (/escalera|pelda|stair|\bstep/.test(s)) return "stair_light";
  if (/ojos? de buey|downlight|empotr/.test(s)) return "downlight";
  if (/foco|spot|carril|track|orientable|halog/.test(s)) return "spotlight";
  if (/araña|arana|chandelier|lágrimas|lagrimas/.test(s)) return "chandelier";
  if (/flexo|escritorio|desk lamp|estudio/.test(s)) return "desk_lamp";
  if (/colgante|pendant|suspens|\bmesa\b/.test(s)) return "pendant";
  if (/mesita|bedside|table lamp|lámpara de mesa|lampara de mesa|noche/.test(s)) return "table_lamp";
  if (/\bpie\b|floor|lampadaire/.test(s)) return "floor_lamp";
  if (/aplique|pared|wall|sconce/.test(s)) return "wall_light";
  if (/farol|lantern|baliza|jard|garden|camino|path|bollard|poste/.test(s)) return "lantern";
  if (/fluor|tubo|panel|regleta|garaje|garage|parking|parquing|trastero|taller/.test(s)) return "panel";
  if (/plaf|techo|ceiling|central/.test(s)) return "ceiling";
  return "bulb";
}

function lampSvg(type, u) {
  const T = TYPES[type] || TYPES.bulb, [cx, cy, r] = T.src;
  const stop = (o, a) => `<stop offset="${o}" style="stop-color:var(--lwc);stop-opacity:${a}"/>`;
  let s = `<defs><radialGradient id="h${u}">${stop(0, 0.8)}${stop(0.42, 0.25)}${stop(1, 0)}</radialGradient>`
    + `<radialGradient id="gg${u}" cx=".5" cy=".38" r=".75"><stop offset="0" style="stop-color:color-mix(in srgb,var(--lwc) 30%,#fff)"/><stop offset="1" style="stop-color:var(--lwc)"/></radialGradient>`
    + `<linearGradient id="bd${u}" x1="0" y1="0" x2="0" y2="1">${stop(0, 0.5)}${stop(1, 0)}</linearGradient>`
    + `<linearGradient id="bu${u}" x1="0" y1="1" x2="0" y2="0">${stop(0, 0.5)}${stop(1, 0)}</linearGradient></defs>`;
  s += `<circle class="halo" cx="${cx}" cy="${cy}" r="${r}" fill="url(#h${u})"/>`;
  (T.beams || []).forEach((b) => { s += `<path class="beam" d="${b.d}" fill="url(#${b.up ? "bu" : "bd"}${u})"/>`; });
  if (T.aura) s += `<path class="aura" d="${T.aura}"/>`;
  T.parts.forEach(([k, d]) => {
    if (k === "g") s += `<path class="gof" d="${d}"/><path class="gon" d="${d}" fill="${T.flat ? "var(--lwc)" : `url(#gg${u})`}"/>`;
    else s += `<path class="${{ b: "bd", l: "ln", s: "st", f: "fil" }[k]}" d="${d}"/>`;
  });
  return `<svg class="lamp" viewBox="0 0 64 64" aria-hidden="true">${s}</svg>`;
}
const LAMP_CSS = `
svg.lamp{display:block;width:100%;height:100%;overflow:visible}
.lamp .halo{opacity:calc(var(--lwg) * .95);transform-box:fill-box;transform-origin:center;transform:scale(calc(.5 + var(--lwg) * .6))}
.lamp .beam{opacity:calc(var(--lwg) * .8)}
.lamp .aura{fill:none;stroke:var(--lwc);stroke-width:10;stroke-linecap:round;opacity:calc(var(--lwg) * .5);filter:blur(3px)}
.lamp .bd{fill:var(--lb);stroke:var(--ll);stroke-width:.8}
.lamp .ln{fill:none;stroke:var(--lb2);stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.lamp .st{fill:none;stroke:var(--lb);stroke-width:6;stroke-linecap:round}
.lamp .gof{fill:var(--lg);stroke:var(--ll);stroke-width:.8}
.lamp .gon{opacity:var(--lwo);stroke:color-mix(in srgb,var(--lwc) 70%,#000);stroke-width:.5}
.lamp .fil{fill:none;stroke:color-mix(in srgb,#fff calc(var(--lwo) * 100%),var(--lb2));stroke-width:1.4;stroke-linecap:round;stroke-linejoin:round}
.dk{--lb:#323844;--lb2:#6b7487;--lg:#4a5160;--ll:rgba(255,255,255,.16)}
.lt{--lb:#c9d0da;--lb2:#97a1b1;--lg:#e7eaf0;--ll:rgba(15,23,42,.24)}
.unav .lamp,.unav .art ha-icon{filter:grayscale(1);opacity:.5}
`;

/* ---------- UI icons (24px viewBox) ---------- */
const IC = {
  power: '<path d="M12 3.5v8"/><path d="M6.7 6.6a7.6 7.6 0 1 0 10.6 0"/>',
  tune: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  off: '<path d="M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 5.2-2.7M19 12.9a10 10 0 0 0-2-1.5M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8a15 15 0 0 0-11.3-3.8M2 2l20 20"/><circle class="f" cx="12" cy="20" r="1.3"/>',
  retry: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v3.8h3.8"/>',
  scene: '<circle cx="8" cy="9" r="2"/><circle cx="15" cy="7.5" r="2"/><circle cx="17" cy="13.5" r="2"/><path d="M12 21a9 9 0 1 1 9-9c0 2-1.5 3-3.2 3h-2.3a2 2 0 0 0-1.5 3.3c.9 1 .4 2.7-2 2.7z"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
};
const ico = (k, cls = "ico") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[k] || ""}</svg>`;

let LWC_UID = 0;
function isDark(hass, cfg) {
  const t = cfg?.theme;
  if (t === "dark") return true;
  if (t === "light") return false;
  const d = hass?.themes?.darkMode;
  if (typeof d === "boolean") return d;
  try { return window.matchMedia("(prefers-color-scheme: dark)").matches; } catch (e) { return true; }
}

/* ---------- default scenes, based on bulb capabilities (names: pr_<n> strings) ---------- */
const PRESETS = {
  ct: [{ id: "p-focus", n: "focus", bri: 100, k: 5000 }, { id: "p-read", n: "read", bri: 80, k: 4000 }, { id: "p-cosy", n: "cosy", bri: 45, k: 2700 }, { id: "p-night", n: "night", bri: 5, k: 2200 }],
  bri: [{ id: "p-full", n: "full", bri: 100 }, { id: "p-medium", n: "medium", bri: 50 }, { id: "p-dim", n: "dim", bri: 20 }, { id: "p-night", n: "night", bri: 4 }],
  color: [{ id: "p-sunset", n: "sunset", bri: 65, hs: [22, 82] }, { id: "p-relax", n: "relax", bri: 35, hs: [34, 60] }, { id: "p-cinema", n: "cinema", bri: 12, hs: [232, 72] }, { id: "p-forest", n: "forest", bri: 45, hs: [140, 65] }],
};
const sceneSub = (sc, lg) => (sc.scene && sc.off ? T(lg, "sub_scene_off") : sc.scene && sc.bri == null ? T(lg, "sub_ha_scene") : [sc.scene ? T(lg, "sub_scene") : "", sc.bri != null ? `${sc.bri} %` : "", sc.k ? `${sc.k} K` : sc.hs ? hueName(...sc.hs, lg) : ""].filter(Boolean).join(" · "));

/* ---------- history ---------- */
async function fetchRows(hass, id, t0, t1) {
  const r = await globalThis.__wowView.ws(hass, {
    type: "history/history_during_period", start_time: new Date(t0).toISOString(), end_time: new Date(t1).toISOString(),
    entity_ids: [id], minimal_response: false, no_attributes: false, significant_changes_only: false,
  });
  return (r?.[id] || []).map((e) => {
    const a = e.a || e.attributes || {}, s = e.s !== undefined ? e.s : e.state;
    const t = e.lu != null ? e.lu * 1000 : e.lc != null ? e.lc * 1000 : Date.parse(e.last_updated || e.last_changed);
    const k = num(a.color_temp_kelvin);
    return { t, s, b: num(a.brightness), rgb: a.color_mode === "color_temp" && k ? k2rgb(k) : Array.isArray(a.rgb_color) ? a.rgb_color.map(Number) : k ? k2rgb(k) : null };
  }).filter((x) => !isNaN(x.t)).sort((a, b) => a.t - b.t);
}
function segments(rows, t0, t1) {
  const segs = [];
  rows.forEach((r, i) => {
    const a = Math.max(r.t, t0), b = Math.min(i + 1 < rows.length ? rows[i + 1].t : t1, t1);
    if (b <= a) return;
    const k = BAD.includes(r.s) ? "na" : r.s === "on" ? "on" : "off";
    const l = segs[segs.length - 1];
    const bri = k === "on" ? (r.b === null ? 1 : r.b / 255) : 0;
    if (l && l.k === k && (k !== "on" || (Math.abs(l.bri - bri) < 0.04 && String(l.rgb) === String(r.rgb)))) l.b = b;
    else segs.push({ a, b, k, bri, rgb: r.rgb });
  });
  return segs;
}

/* =====================================================================
 * Card styles
 * ===================================================================== */
const CSS = `
:host{display:block;height:100%}
ha-card{display:block;position:relative;height:100%;min-height:56px;overflow:hidden;isolation:isolate;border-radius:var(--ha-card-border-radius,12px);background:#14161c;border:1px solid rgba(255,255,255,.07);box-shadow:var(--ha-card-box-shadow,none);color:#fff;cursor:pointer;container-type:size;font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;outline:none;touch-action:pan-y;
  --mut:rgba(255,255,255,.62);--acc:color-mix(in srgb,var(--lwc) 78%,#fff);
  transition:transform .22s cubic-bezier(.2,.8,.2,1),border-color .5s,--lwc .55s,--lwg .4s,--lwo .35s,--lwb .35s cubic-bezier(.2,.8,.2,1)}
ha-card.press{transform:scale(.985)}
ha-card.drag{cursor:ew-resize;transition:transform .2s,border-color .5s,--lwc .55s,--lwg .12s,--lwo .12s,--lwb 0s}
/* The card holds its own buttons (scenes, options), so the keyboard enters through the name */
.name:focus{outline:none}ha-card:has(.name:focus-visible){box-shadow:0 0 0 2px var(--acc)}
ha-card.on{border-color:color-mix(in srgb,var(--lwc) calc(var(--lwg) * 32%),rgba(255,255,255,.07))}
.bg{position:absolute;inset:0;background:linear-gradient(155deg,#1e212b 0%,#111318 100%);z-index:-4}
.glow{position:absolute;inset:-40%;z-index:-3;pointer-events:none;opacity:calc(var(--lwg) * .5);background:radial-gradient(30% 48% at 30% 50%,color-mix(in srgb,var(--lwc) 80%,transparent),transparent 70%)}
.l-mini .glow,.l-tile .glow{background:radial-gradient(42% 34% at 50% 38%,color-mix(in srgb,var(--lwc) 80%,transparent),transparent 72%)}
.fill{position:absolute;left:0;top:0;bottom:0;width:calc(var(--lwb) * 100% + 30px);z-index:-2;pointer-events:none;opacity:0;transition:opacity .35s;
  background:linear-gradient(90deg,color-mix(in srgb,var(--lwc) 6%,transparent),color-mix(in srgb,var(--lwc) 26%,transparent));-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 30px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 30px),transparent)}
.drag .fill{opacity:1}
.lvl{position:absolute;left:0;right:0;bottom:0;height:3px;pointer-events:none;opacity:0;transition:opacity .35s,height .2s;background:rgba(255,255,255,.06)}
.lvl::after{content:"";position:absolute;left:0;top:0;bottom:0;width:calc(var(--lwb) * 100%);border-radius:0 3px 3px 0;background:var(--lwc);box-shadow:0 0 10px var(--lwc)}
.on.dim .lvl,.drag .lvl{opacity:1}
.drag .lvl{height:4px}
.fg{position:absolute;inset:0;display:flex;align-items:center;min-width:0;gap:12px;padding:10px 12px 10px 10px}
.art{position:relative;flex:none;aspect-ratio:1}
.art .dw{display:block;width:100%;height:100%}
.art ha-icon{position:absolute;inset:12%;--mdc-icon-size:100%;display:flex;color:var(--lg);transition:color .5s,filter .4s}
.on .art ha-icon{color:var(--lwc);filter:drop-shadow(0 0 calc(var(--lwg) * 12px) var(--lwc))}
.ih{position:absolute;inset:-20%;border-radius:50%;background:radial-gradient(closest-side,color-mix(in srgb,var(--lwc) 60%,transparent),transparent);opacity:calc(var(--lwg) * .8)}
.ob{position:absolute;right:-2px;bottom:0;width:22px;height:22px;border-radius:50%;display:none;place-items:center;background:#2a2e39;color:rgba(255,255,255,.85);box-shadow:0 0 0 2px #14161c}
.ob .ico{width:13px;height:13px;stroke-width:2.2}
.unav .ob{display:grid}
.pend .art{animation:breath 1.1s ease-in-out infinite}
.main{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center;gap:8px}
.txt{min-width:0}
.name{font-size:14.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.25}
.sub{display:flex;align-items:center;gap:6px;font-size:12.5px;margin-top:3px;min-width:0;white-space:nowrap;line-height:1.3}
.stl{color:var(--mut);font-weight:600;flex:none;max-width:100%;overflow:hidden;text-overflow:ellipsis;transition:color .5s}
.on .stl{color:var(--acc)}
.eta{color:var(--mut);overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.eta.err{color:#f87171;white-space:normal}
.eta.go{color:var(--acc);font-weight:600}
.pct{display:none;font-size:clamp(22px,24cqh,46px);font-weight:600;letter-spacing:-.02em;line-height:1.05;font-variant-numeric:tabular-nums;margin-top:2px}
.pct small{font-size:.5em;opacity:.6;margin-left:2px;font-weight:500}
.pr{display:none;flex:none;font-size:15px;font-weight:600;font-variant-numeric:tabular-nums;color:var(--acc)}
.scs{display:none;gap:6px;overflow-x:auto;scrollbar-width:none;min-width:0;padding:2px;margin:-2px}
.scs::-webkit-scrollbar{display:none}
.sc{all:unset;box-sizing:border-box;cursor:pointer;flex:none;display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 11px 0 6px;border-radius:999px;background:rgba(255,255,255,.07);font-size:12.5px;font-weight:500;white-space:nowrap;transition:background .2s,transform .15s,box-shadow .2s;-webkit-tap-highlight-color:transparent}
.sc i{width:18px;height:18px;border-radius:50%;background:var(--c);box-shadow:0 0 10px -2px var(--c),inset 0 0 0 1px rgba(0,0,0,.1);flex:none;display:grid;place-items:center;color:#111}
.sc i .ico{width:13px;height:13px;stroke-width:2}
.sc:hover{background:rgba(255,255,255,.13)}
.sc:active{transform:scale(.94)}
.sc:focus-visible{box-shadow:0 0 0 2px var(--acc)}
.sc.on{background:color-mix(in srgb,var(--c) 24%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--c) 55%,transparent)}
.more{all:unset;box-sizing:border-box;position:absolute;top:6px;right:6px;width:30px;height:30px;border-radius:50%;display:none;place-items:center;color:var(--mut);cursor:pointer;transition:background .2s,color .2s,transform .15s}
.more .ico{width:18px;height:18px}
.more:hover{background:rgba(255,255,255,.1);color:inherit}
.more:active{transform:scale(.9)}
.more:focus-visible{box-shadow:0 0 0 2px var(--acc)}
.ico{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;overflow:visible}
.ico .f{fill:currentColor;stroke:none}
/* compact */
.l-compact .fg{gap:10px}
.l-compact .art{height:min(76px,calc(100cqh - 26px))}
.l-compact .name{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;padding-right:24px}
.l-compact .more,.l-tile .more,.l-wide .more{display:grid}
/* if it does not fit on one line, the time wraps instead of being truncated */
.l-compact .sub,.l-tile .sub{flex-wrap:wrap;row-gap:1px;column-gap:6px}
.l-compact .eta,.l-tile .eta{max-width:100%}
.l-compact .name,.l-tile .name{overflow-wrap:break-word;hyphens:auto;-webkit-hyphens:auto}
@container (max-width:220px){.l-compact .art{height:min(58px,calc(100cqh - 26px))}.l-compact .fg{gap:8px;padding-left:8px}}
/* row */
.l-row .fg{padding:6px 12px 6px 8px;gap:10px}
.l-row .art{height:calc(100cqh - 12px)}
.l-row .pr{display:block}
.l-row .sub{margin-top:1px}
/* mini */
.l-mini .fg{flex-direction:column;justify-content:center;text-align:center;gap:clamp(2px,3cqh,8px);padding:8px}
.l-mini .art{height:clamp(30px,50cqh,130px)}
.l-mini .main{flex:none;align-self:stretch;align-items:center}
.l-mini .txt{max-width:100%}
.l-mini .name{font-size:clamp(13px,8cqmin,16px)}
.l-mini .sub{justify-content:center;margin-top:1px}
.l-mini .eta{display:none}
@container (max-height:90px){.l-mini .sub{display:none}}
/* tile */
.l-tile .fg{flex-direction:column;justify-content:center;text-align:center;gap:clamp(6px,3cqmin,14px);padding:clamp(10px,5cqmin,22px)}
.l-tile .art{height:clamp(56px,40cqh,240px)}
.l-tile .main{flex:none;align-self:stretch;align-items:center;gap:clamp(8px,3cqmin,14px)}
.l-tile .txt{max-width:100%}
.l-tile .name{font-size:clamp(14px,6cqmin,21px)}
.l-tile .sub{justify-content:center}
.l-tile .scs{display:flex;max-width:100%;justify-content:safe center}
.scs.ovf{-webkit-mask-image:linear-gradient(90deg,#000 82%,transparent);mask-image:linear-gradient(90deg,#000 82%,transparent)}
.l-tile .scs.ovf{justify-content:flex-start}
@container (max-height:200px){.l-tile .scs{display:none}}
/* wide */
.l-wide .fg{gap:clamp(12px,3cqw,22px);padding:12px 16px 12px 14px}
.l-wide .art{height:calc(100cqh - 24px)}
.l-wide .main{flex-direction:row;align-items:center;gap:14px;padding-right:22px}
.l-wide .txt{flex:1}
.l-wide .pct{display:block}
.l-wide .scs{display:flex;max-width:52%}
@container (max-width:420px){.l-wide .scs{display:none}}
/* light theme */
ha-card.lt{background:#fff;border-color:rgba(15,23,42,.08);color:#1b1f2a;box-shadow:var(--ha-card-box-shadow,0 1px 3px rgba(15,23,42,.06));--mut:rgba(27,31,42,.58);--acc:color-mix(in srgb,var(--lwc) 58%,#000)}
ha-card.lt.on{border-color:color-mix(in srgb,var(--lwc) calc(var(--lwg) * 45%),rgba(15,23,42,.08))}
.lt .bg{background:linear-gradient(155deg,#ffffff 0%,#f2f4f8 100%)}
.lt .glow{opacity:calc(var(--lwg) * .42)}
.lt .fill{background:linear-gradient(90deg,color-mix(in srgb,var(--lwc) 8%,transparent),color-mix(in srgb,var(--lwc) 30%,transparent))}
.lt .lvl{background:rgba(15,23,42,.06)}
.lt .lvl::after{background:color-mix(in srgb,var(--lwc) 85%,#000)}
.lt .ob{background:#e7eaf0;color:rgba(15,23,42,.7);box-shadow:0 0 0 2px #fff}
.lt .sc{background:rgba(15,23,42,.05)}
.lt .sc:hover{background:rgba(15,23,42,.09)}
.lt .sc.on{background:color-mix(in srgb,var(--c) 22%,#fff)}
.lt .more:hover{background:rgba(15,23,42,.07)}
.lt .eta.err{color:#dc2626}
.noanim,.noanim *{animation:none !important;transition:none !important}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none !important}ha-card{transition-duration:.01s !important}}
@keyframes breath{50%{opacity:.6;transform:scale(.96)}}
@keyframes pop{40%{transform:scale(1.12)}}
@keyframes fadein{from{opacity:0}}
${LAMP_CSS}`;

/* =====================================================================
 * Card
 * ===================================================================== */
class LightWowCard extends HTMLElement {
  constructor() { super(); this._uid = ++LWC_UID; this._ov = {}; this._last = {}; this._dev = devKind(); }
  static getStubConfig(hass) {
    const ids = Object.keys(hass?.states || {});
    return { entity: ids.find((id) => id.startsWith("light.")) || "light.living_room" };
  }
  static getConfigElement() { return document.createElement("light-wow-editor"); }
  setConfig(c) {
    if (!c || !c.entity) throw new Error(T(WI.lang(this._hass, c), "err_entity"));
    if (!/^(light|switch|input_boolean)\./.test(c.entity)) throw new Error(T(WI.lang(this._hass, c), "err_domain"));
    c = normConfig(c);
    const prev = this._config;
    this._config = { layout: "auto", light_type: "auto", tap_action: "toggle", hold_action: "fullscreen", show_scenes: true, default_scenes: true, live_drag: true, animations: true, ...c };
    this._config.animations = globalThis.__wowSettings.anim(this, c); // card > device > home > default
    if (!prev || prev.entity !== c.entity) {
      this._pend = null; this._ov = {}; this._rows = null; this._fetchedAt = 0;
      this._last = store.get(`lwc-last:${c.entity}`) || {};
    }
    this._build();
    if (this._hass) this._update();
  }
  /* _lang: number and date locale · _tl: UI string language · _t(): translate */
  get _lang() { return WI.fmtLang(this._hass, this._config); }
  get _tl() { return WI.lang(this._hass, this._config); }
  _t(k, v) { return T(this._tl, k, v); }
  /* Effective layout: the per-device one if set, otherwise the general one */
  get _layoutCfg() { const c = this._config || {}, d = c[`layout_${this._dev}`]; return LAYOUTS[d] ? d : LAYOUTS[c.layout] ? c.layout : "auto"; }
  getCardSize() { return LAYOUTS[this._layoutCfg][1]; }
  getGridOptions() { const [columns, rows] = LAYOUTS[this._layoutCfg]; return { columns, rows, min_columns: 2, min_rows: 1 }; }
  getLayoutOptions() { const [c, r] = LAYOUTS[this._layoutCfg]; return { grid_columns: Math.max(1, Math.round(c / 3)), grid_rows: r }; }

  set hass(h) {
    globalThis.__wowSettings.hass(h);
    const old = this._hass;
    this._hass = h;
    if (!this._card || this._bl !== this._tl) this._build();
    this._theme();
    const id = this._config.entity, st = h.states[id];
    const mem = Array.isArray(st?.attributes?.entity_id) ? st.attributes.entity_id : [];
    if (!old || old.states[id] !== st || mem.some((m) => old.states[m] !== h.states[m]) || this._ul !== this._tl) {
      this._ul = this._tl;
      this._update();
      this._dlg?.refresh();
      if (old && old.states[id]?.state !== st?.state && this._dlg) { clearTimeout(this._refT2); this._refT2 = setTimeout(() => this._fetch(), 1500); }
    }
  }
  connectedCallback() {
    this._sub = () => { this._scKey = null; this._update(); if (this._dlg) { this._dlg._sck = null; this._dlg.refresh(); } };
    SCN_SUBS.add(this._sub);
    this._onVis = () => { if (!document.hidden) this._update(); };
    document.addEventListener("visibilitychange", this._onVis);
    try { this._mq = window.matchMedia("(prefers-color-scheme: dark)"); this._onMq = () => this._theme(); this._mq.addEventListener("change", this._onMq); } catch (e) { /* matchMedia not available */ }
    this._tick = setInterval(() => { if (!document.hidden) this._update(); }, 60e3);
    if (this._card) this._observe();
  }
  disconnectedCallback() {
    SCN_SUBS.delete(this._sub);
    this._ro?.disconnect();
    document.removeEventListener("visibilitychange", this._onVis);
    try { this._mq?.removeEventListener("change", this._onMq); } catch (e) { /* matchMedia not available */ }
    clearInterval(this._tick); clearTimeout(this._refT2); clearTimeout(this._msgT); clearTimeout(this._pendT); clearTimeout(this._kT);
    Object.values(this._lv || {}).forEach((L) => clearTimeout(L.timer));
    if (this._dlg) this._dlg.close(true);
  }
  _theme() {
    if (!this._card) return;
    const dark = isDark(this._hass, this._config);
    if (dark === this._dark) return;
    this._dark = dark;
    this._card.classList.toggle("lt", !dark);
    this._card.classList.toggle("dk", dark);
    this._dlg?.theme();
  }

  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const tl = this._bl = this._tl;
    this.shadowRoot.innerHTML = `<style>${CSS}</style>
<ha-card lang="${tl}">
  <div class="bg"></div><div class="glow"></div><div class="fill"></div><div class="lvl"></div>
  <div class="fg">
    <div class="art"><span class="dw"></span><span class="ob">${ico("off")}</span></div>
    <div class="main">
      <div class="txt"><div class="name" role="button" tabindex="0"></div><div class="pct"></div><div class="sub"><span class="stl"></span><span class="eta"></span></div></div>
      <div class="scs"></div>
    </div>
    <div class="pr"></div>
  </div>
  <button class="more" aria-label="${T(tl, "more_opts")}" title="${T(tl, "more_opts_title")}">${ico("tune")}</button>
</ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._card = $("ha-card");
    this._el = { art: $(".art"), dw: $(".dw"), name: $(".name"), pct: $(".pct"), stl: $(".stl"), eta: $(".eta"), scs: $(".scs"), pr: $(".pr"), more: $(".more") };
    this._el.more.addEventListener("click", (e) => { e.stopPropagation(); vibrate(8); this._openDlg(); });
    this._el.scs.addEventListener("scroll", () => { const x = this._el.scs; x.classList.toggle("ovf", x.scrollLeft + x.clientWidth < x.scrollWidth - 4); }, { passive: true });
    this._el.scs.addEventListener("click", (e) => {
      e.stopPropagation();
      const b = e.target.closest(".sc");
      if (!b) return;
      b.style.animation = "none"; void b.offsetWidth; b.style.animation = "pop .35s cubic-bezier(.2,.9,.3,1.4)";
      const sc = (this._scList || []).find((x) => x.id === b.dataset.id);
      if (sc) this.applyScene(sc);
    });
    this._bindCard();
    this._artKey = null; this._dark = undefined; this._lay = null; this._scKey = null;
    this._card.classList.toggle("noanim", this._config?.animations === false);
    this._theme();
    this._observe();
  }
  _observe() {
    this._ro?.disconnect();
    this._ro = new ResizeObserver(() => {
      const h = this._card.clientHeight, w = this._card.clientWidth;
      if (!h || !w) return;
      const L = this._layoutCfg;
      const lay = L !== "auto" ? L : h < 90 ? "row" : w >= 2.1 * h && w >= 440 ? "wide" : h >= 200 && w < 1.6 * h ? "tile" : w < 1.35 * h ? "mini" : "compact";
      if (lay === this._lay) return;
      ["mini", "compact", "tile", "row", "wide"].forEach((c) => this._card.classList.toggle(`l-${c}`, c === lay));
      this._lay = lay;
      this._update();
    });
    this._ro.observe(this._card);
    if (!this._lay) this._card.classList.add(`l-${this._layoutCfg === "auto" ? "compact" : this._layoutCfg}`);
  }
  _type() {
    return normType(this._config.light_type) || guessType(this._hass?.states[this._config.entity], this._config.entity, this._config.name);
  }

  /* ---------- gestures: tap, hold and horizontal drag ---------- */
  _bindCard() {
    const card = this._card;
    let p = null;
    const cancel = () => { if (!p) return; clearTimeout(p.hold); card.classList.remove("press"); p = null; };
    card.addEventListener("pointerdown", (e) => {
      if (e.button > 0 || e.target.closest(".more,.sc")) return;
      p = { x: e.clientX, y: e.clientY, id: e.pointerId, drag: false, held: false, w: card.clientWidth, moved: 0 };
      card.classList.add("press");
      const ha = this._config.hold_action;
      if (ha !== "none") p.hold = setTimeout(() => { if (!p || p.drag) return; p.held = true; this._heldAt = Date.now(); card.classList.remove("press"); vibrate(15); this._doAction(ha); }, 480);
    });
    card.addEventListener("pointermove", (e) => {
      if (!p || e.pointerId !== p.id) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.moved = Math.max(p.moved, Math.hypot(dx, dy));
      if (!p.drag) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { cancel(); return; }
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
        const S = this.state();
        if (!S.ctlOk || !S.canDim) { if (p.moved > 12) cancel(); return; }
        p.drag = true; clearTimeout(p.hold); card.classList.remove("press");
        try { card.setPointerCapture(e.pointerId); } catch (x) { /* pointer capture not available */ }
        p.b0 = S.on ? S.bri : 0; p.x0 = e.clientX;
        this._dragStart();
      }
      this._dragTo(p.b0 + (e.clientX - p.x0) * (100 / clamp(p.w * 0.8, 120, 420)));
    });
    const end = (commit) => (e) => {
      if (!p || (e && e.pointerId !== p.id)) return;
      const q = p; p = null;
      clearTimeout(q.hold); card.classList.remove("press");
      if (q.drag) this._dragEnd(commit);
      else if (commit && !q.held && q.moved < 12) this._doAction(this._config.tap_action);
    };
    card.addEventListener("pointerup", end(true));
    card.addEventListener("pointercancel", end(false));
    card.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      cancel();
      if (this._config.hold_action !== "none" && (!this._heldAt || Date.now() - this._heldAt > 900)) this._doAction(this._config.hold_action);
    });
    /* No nested controls: the keyboard reaches the card action and the brightness through the name. */
    const name = this._el.name;
    name.addEventListener("keydown", (e) => {
      if (e.target !== name) return;
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); this._doAction(this._config.tap_action); return; }
      const S = this.state();
      if (!S.ctlOk || !S.canDim) return;
      const step = { ArrowUp: 10, ArrowRight: 10, ArrowDown: -10, ArrowLeft: -10, PageUp: 25, PageDown: -25 }[e.key];
      if (!step) return;
      e.preventDefault();
      if (!this._drag) this._dragStart();
      this._dragTo((this._drag.v ?? (S.on ? S.bri : 0)) + step, true);
      clearTimeout(this._kT);
      this._kT = setTimeout(() => this._dragEnd(true), 650);
    });
  }
  _doAction(a) {
    const S = this.state();
    if (a === "none") return;
    if (a === "toggle" && S.ctlOk) { vibrate(10); this.toggle(); return; }
    if (a === "more-info" || S.missing || (a === "toggle" && !S.ctlOk)) { this._moreInfo(); return; }
    this._openDlg();
  }
  _moreInfo() { this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: this._config.entity } })); }
  _dragStart() { this._drag = { v: null, tick: null }; this._card.classList.add("drag"); vibrate(5); }
  _dragTo(v, exact) {
    if (!this._drag) return;
    v = clamp(Math.round(v), 0, 100);
    if (!exact && v > 0 && v < 3) v = 1;
    const tk = Math.floor(v / 10);
    if (this._drag.tick !== null && tk !== this._drag.tick) vibrate(v === 0 || v === 100 ? 12 : 3);
    this._drag.tick = tk;
    this._drag.v = v;
    this._ov.bri = v;
    this._update();
    this._dlg?.refresh();
    this.live("bri", v);
  }
  _dragEnd(commit) {
    const d = this._drag;
    if (!d) return;
    this._drag = null;
    this._card.classList.remove("drag");
    if (commit && d.v !== null) { vibrate(14); this.live("bri", d.v, true); }
    else { delete this._ov.bri; this._update(); this._dlg?.refresh(); }
  }

  /* ---------- state ---------- */
  state() {
    const c = this._config, h = this._hass, id = c.entity, st = h?.states[id], now = Date.now(), type = this._type(), T = TYPES[type];
    const name = c.name ?? capFirst(st?.attributes?.friendly_name ?? id), lang = this._lang, dom = id.split(".")[0];
    const base = parseColor(c.color) || WARM;
    if (!st) return { missing: true, unavail: true, name, type, T, lang, dom, on: false, bri: 0, rgb: base, base, ctlOk: false, canDim: false, scenes: [] };
    const a = st.attributes || {}, unavail = BAD.includes(st.state);
    const modes = Array.isArray(a.supported_color_modes) ? a.supported_color_modes : dom === "light" && a.brightness != null ? ["brightness"] : ["onoff"];
    const canDim = dom === "light" && modes.some((m) => m !== "onoff");
    const canCT = dom === "light" && modes.includes("color_temp");
    const canColor = dom === "light" && modes.some((m) => COLOR_MODES.includes(m));
    const minK = Math.round(num(a.min_color_temp_kelvin) ?? (num(a.max_mireds) ? 1e6 / num(a.max_mireds) : 2000));
    const maxK = Math.round(num(a.max_color_temp_kelvin) ?? (num(a.min_mireds) ? 1e6 / num(a.min_mireds) : 6500));
    let on = st.state === "on";
    let bri = on ? (canDim ? clamp(Math.round(((num(a.brightness) ?? 255) / 255) * 100), 1, 100) : 100) : 0;
    const cm = a.color_mode;
    let mode = !canDim ? "onoff" : cm === "color_temp" ? "ct" : COLOR_MODES.includes(cm) ? "color" : cm ? "bri" : (this._last.mode || (canCT ? "ct" : canColor ? "color" : "bri"));
    if ((mode === "ct" && !canCT) || (mode === "color" && !canColor)) mode = canCT ? "ct" : canColor ? "color" : canDim ? "bri" : "onoff";
    let kelvin = clamp(num(a.color_temp_kelvin) ?? this._last.k ?? 2700, minK, maxK);
    let hs = Array.isArray(a.hs_color) ? a.hs_color.map(Number) : this._last.hs || [30, 70];
    let rgbAttr = on && mode === "color" && Array.isArray(a.rgb_color) ? a.rgb_color.map(Number) : null;
    // remember the last state to show it while off and to restore it when turned on
    if (on && !unavail) {
      const L = { bri, mode, k: cm === "color_temp" ? kelvin : this._last.k, hs: COLOR_MODES.includes(cm) ? hs.map(Math.round) : this._last.hs };
      if (JSON.stringify(L) !== this._lastJ) { this._lastJ = JSON.stringify(L); this._last = L; store.set(`lwc-last:${id}`, L); }
    }
    // pending command: shown optimistically, then confirmed against the state
    let pending = false;
    if (this._pend) {
      const p = this._pend;
      const ok = p.on === on && (!on || ((p.bri == null || Math.abs(bri - p.bri) <= 3) && (p.k == null || (mode === "ct" && Math.abs(kelvin - p.k) <= 150)) && (p.hs == null || (mode === "color" && hueDist(hs[0], p.hs[0]) <= 12 && Math.abs(hs[1] - p.hs[1]) <= 12))));
      if (ok || unavail || now - p.at > 9000) {
        if (!ok && !unavail && st.last_updated === p.lu) setTimeout(() => this._msg(this._t("no_reply"), "err", 7000));
        this._pend = null;
      } else {
        pending = true;
        on = p.on;
        if (!on) bri = 0;
        else {
          bri = p.bri ?? (st.state === "on" ? bri : canDim ? this._last.bri ?? 100 : 100);
          if (p.k != null) { mode = "ct"; kelvin = p.k; rgbAttr = null; }
          if (p.hs != null) { mode = "color"; hs = p.hs; rgbAttr = null; }
          if (st.state !== "on") rgbAttr = null;
        }
      }
    }
    // an active drag takes precedence
    const ov = this._ov;
    if (ov.bri != null) { on = ov.bri > 0; bri = ov.bri; }
    if (ov.k != null) { on = true; mode = "ct"; kelvin = ov.k; rgbAttr = null; if (!bri) bri = this._last.bri ?? 100; }
    if (ov.hs != null) { on = true; mode = "color"; hs = ov.hs; rgbAttr = null; if (!bri) bri = this._last.bri ?? 100; }
    const rgb = mode === "ct" ? k2rgb(kelvin) : mode === "color" ? rgbAttr || hs2rgb(hs[0], hs[1]) : base;
    const mem = dom === "light" && Array.isArray(a.entity_id) && a.entity_id.length > 1 ? a.entity_id : null;
    const gOn = mem ? mem.filter((m) => h.states[m]?.state === "on").length : 0;
    const tl = this._tl;
    const colorName = !on || !canDim ? "" : mode === "ct" ? kName(kelvin, tl) : mode === "color" ? hueName(hs[0], hs[1], tl) : "";
    const label = this._t(unavail ? "unavailable" : `${on ? "on" : "off"}_${T.g}`);
    return {
      st, a, dom, lang, name, type, T, unavail, on, bri, canDim, canCT, canColor, minK, maxK, kelvin, hs, rgb, base, mode, colorName, label, pending,
      group: mem, gOn, effects: Array.isArray(a.effect_list) ? a.effect_list.filter((x) => x && !/^(none|off|solid)$/i.test(x)) : [], effect: a.effect,
      since: Date.parse(st.last_changed) || now, ctlOk: !unavail,
    };
  }
  _msg(text, kind, ms) {
    this._m = { text, kind, until: Date.now() + ms };
    clearTimeout(this._msgT);
    this._msgT = setTimeout(() => { this._m = null; this._update(); this._dlg?.refresh(); }, ms);
    this._update();
    this._dlg?.refresh();
  }
  _call(domain, svc, data = {}, target) {
    try {
      const r = this._hass.callService(domain, svc, { entity_id: target || this._config.entity, ...data });
      if (r && r.catch) r.catch((e) => { console.warn("light-wow-card", e); this._pend = null; this._msg(this._t("send_fail_retry"), "err", 6000); });
    } catch (e) { console.warn("light-wow-card", e); this._pend = null; this._msg(this._t("send_fail"), "err", 6000); }
  }
  _setPend(p) {
    const st = this._hass?.states[this._config.entity];
    this._pend = { ...p, at: Date.now(), lu: st?.last_updated };
    this._m = null;
    clearTimeout(this._pendT);
    this._pendT = setTimeout(() => { this._update(); this._dlg?.refresh(); }, 9300);
  }
  get _tr() { const t = num(this._config.transition); return t !== null ? { transition: t } : {}; }
  turn(on) {
    const S = this.state();
    if (!S.ctlOk) return;
    this._setPend({ on });
    const dom = S.dom === "light" ? "light" : S.dom === "switch" ? "switch" : S.dom === "input_boolean" ? "input_boolean" : "homeassistant";
    this._call(dom, on ? "turn_on" : "turn_off", dom === "light" ? this._tr : {});
    this._update();
    this._dlg?.refresh();
  }
  toggle() { this.turn(!this.state().on); }
  /* Sends while dragging (every 350 ms) and always on release */
  live(kind, v, final) {
    this._lv = this._lv || {};
    const L = this._lv[kind] || (this._lv[kind] = { t: 0, timer: null, sent: null });
    const key = JSON.stringify(v);
    L.v = v;
    if (final) {
      clearTimeout(L.timer); L.timer = null;
      if (L.sent !== key) this._apply(kind, v, true);
      L.sent = null;
      delete this._ov[kind];
      this._update(); this._dlg?.refresh();
      return;
    }
    if (this._config.live_drag === false) return;
    const fire = () => { L.timer = null; L.t = Date.now(); const k = JSON.stringify(L.v); if (L.sent !== k) { L.sent = k; this._apply(kind, L.v, false); } };
    const wait = 350 - (Date.now() - L.t);
    if (wait <= 0) fire(); else if (!L.timer) L.timer = setTimeout(fire, wait);
  }
  _apply(kind, v, final) {
    const S = this.state(), tr = final ? this._tr : {};
    if (!S.ctlOk) return;
    if (kind === "bri") {
      if (v <= 0) { this._setPend({ on: false }); this._call("light", "turn_off", tr); }
      else { this._setPend({ on: true, bri: v }); this._call("light", "turn_on", { brightness_pct: v, ...tr }); }
    } else if (kind === "k") { this._setPend({ on: true, k: v }); this._call("light", "turn_on", { color_temp_kelvin: v, ...tr }); }
    else if (kind === "hs") { this._setPend({ on: true, hs: v }); this._call("light", "turn_on", { hs_color: v, ...tr }); }
  }
  setEffect(fx) { this._setPend({ on: true }); this._call("light", "turn_on", { effect: fx }); this._update(); this._dlg?.refresh(); }

  /* ---------- scenes ---------- */
  scenes(S) {
    S = S || this.state();
    const c = this._config, out = [], kc = (k) => clamp(k, S.minK, S.maxK);
    if (S.missing) return out;
    const custom = Array.isArray(c.scenes) ? c.scenes : [];
    const ents = [...custom.filter((x) => typeof x === "string" || x?.scene), ...(c.scene_entities || [])];
    custom.filter((x) => x && typeof x === "object" && !x.scene).forEach((x, i) => {
      const rgbC = parseColor(x.color), kk = num(x.color_temp), sc = { id: `c${i}`, name: x.name || this._t("scene_n", { n: i + 1 }), bri: num(x.brightness) };
      if (sc.bri !== null) sc.bri = clamp(Math.round(sc.bri), 1, 100); else delete sc.bri;
      if (rgbC && S.canColor) { sc.hs = rgb2hs(rgbC); sc.rgb = rgbC; }
      else if (kk && S.canCT) { sc.k = kc(kk); sc.rgb = k2rgb(sc.k); }
      else sc.rgb = rgbC || (kk ? k2rgb(kk) : S.base);
      out.push(sc);
    });
    const seen = new Set();
    ents.forEach((x, i) => {
      const id = typeof x === "string" ? x : x.scene;
      if (!id || seen.has(id)) return;
      seen.add(id);
      const st = this._hass?.states[id];
      // what the scene does to this light (when Home Assistant exposes it)
      const raw = sceneEnts(this._hass, id)?.[c.entity], tg = raw != null ? tgtOf(raw) : null;
      out.push({ id: `e${i}`, scene: id, name: (typeof x === "object" && x.name) || st?.attributes?.friendly_name || id, rgb: parseColor(x?.color) || (tg?.on ? tg.rgb || S.base : null), bri: tg?.on ? tg.bri : undefined, off: tg && !tg.on, raw });
    });
    if (c.default_scenes !== false && S.dom === "light") {
      const nm = (p) => this._t(`pr_${p.n}`);
      const col = S.canColor ? PRESETS.color.map((p) => ({ ...p, name: nm(p), rgb: hs2rgb(...p.hs) })) : [];
      const wh = S.canCT ? PRESETS.ct.map((p) => ({ ...p, name: nm(p), k: kc(p.k), rgb: k2rgb(kc(p.k)) })) : S.canDim ? PRESETS.bri.map((p) => ({ ...p, name: nm(p), rgb: S.on ? S.rgb : S.base })) : [];
      out.push(...(S.canColor && !S.canCT ? [...col, ...wh] : [...wh, ...col]));
    }
    return out;
  }
  sceneOn(S, sc) {
    if (sc.scene) return !S.pending && sc.raw != null && !!S.st && matchTarget(S.st, sc.raw);
    if (!S.on || S.pending) return false;
    if (sc.bri != null && Math.abs(S.bri - sc.bri) > 3) return false;
    if (sc.k) return S.mode === "ct" && Math.abs(S.kelvin - sc.k) <= 150;
    if (sc.hs) return S.mode === "color" && hueDist(S.hs[0], sc.hs[0]) <= 10 && Math.abs(S.hs[1] - sc.hs[1]) <= 10;
    return sc.bri != null;
  }
  applyScene(sc) {
    const S = this.state();
    if (!S.ctlOk) return;
    vibrate(10);
    const tr = num(this._config.transition) ?? 0.8;
    if (sc.scene) { this._call("scene", "turn_on", { transition: tr }, sc.scene); return; }
    const d = { transition: tr };
    if (sc.bri != null) d.brightness_pct = sc.bri;
    if (sc.k) d.color_temp_kelvin = sc.k;
    if (sc.hs) d.hs_color = sc.hs;
    this._setPend({ on: true, bri: sc.bri, k: sc.k, hs: sc.hs });
    if (S.dom === "light") this._call("light", "turn_on", d);
    else this._call(S.dom === "switch" ? "switch" : "homeassistant", "turn_on");
    this._update();
    this._dlg?.refresh();
  }

  /* Renders the lamp drawing (or icon) and lights it via the colour and brightness variables */
  mkArt(host, u, S) {
    const icon = this._config.icon;
    if (icon) host.innerHTML = `<span class="ih"></span><ha-icon icon="${esc(icon)}"></ha-icon>`;
    else host.innerHTML = lampSvg(S.type, u);
  }
  vars(el, S) {
    const b = S.on ? S.bri / 100 : 0, sq = Math.sqrt(b);
    el.style.setProperty("--lwc", css(S.rgb));
    el.style.setProperty("--lwg", (S.on ? 0.3 + 0.7 * sq : 0).toFixed(3));
    el.style.setProperty("--lwo", (S.on ? 0.55 + 0.45 * sq : 0).toFixed(3));
    el.style.setProperty("--lwb", (S.on && S.canDim ? b : 0).toFixed(3));
  }
  _etaText(S) {
    if (this._m && Date.now() < this._m.until) return { t: this._m.text, cls: this._m.kind };
    if (S.missing) return { t: this._t("not_found", { id: this._config.entity }), cls: "err" };
    if (this._drag && this._drag.v !== null) return { t: this._drag.v ? `${this._drag.v} %` : this._t("will_off"), cls: "go" };
    if (S.unavail) return { t: this._t("since_t", { t: fTime(S.since, S.lang) }), cls: "" };
    if (S.group && S.gOn) return { t: this._t("group_on", { n: S.gOn, m: S.group.length }), cls: "" };
    if (S.on) return { t: [S.canDim ? `${S.bri} %` : "", S.colorName].filter(Boolean).join(" · "), cls: "" };
    return { t: fAgo(Date.now() - S.since, this._tl), cls: "" };
  }
  _update() {
    if (!this._hass || !this._card) return;
    const c = this._config, e = this._el, S = this.state(), card = this._card, lay = this._lay;
    this.vars(card, S);
    card.classList.toggle("on", S.on);
    card.classList.toggle("dim", !!S.canDim);
    card.classList.toggle("unav", !!S.unavail);
    card.classList.toggle("pend", !!S.pending);
    const ak = `${S.type}|${c.icon || ""}`;
    if (ak !== this._artKey) { this._artKey = ak; this.mkArt(e.dw, this._uid, S); }
    e.name.textContent = S.name;
    const et = this._etaText(S);
    // each layout shows only what it needs: the percentage is not repeated where it is already large
    const pctBig = lay === "wide" || lay === "row";
    const cnt = S.group && !S.unavail && S.gOn ? this._t("group_on", { n: S.gOn, m: S.group.length }) : null;
    let stl = cnt || (S.on && S.canDim && !pctBig ? `${S.bri} %` : S.label), eta = et.t;
    if (!et.cls && !S.unavail && S.on) eta = cnt ? (S.canDim && !pctBig ? `${S.bri} %` : "") : S.colorName;
    if (et.cls === "go") stl = "";
    e.stl.textContent = stl;
    e.stl.style.display = stl ? "" : "none";
    e.eta.textContent = eta;
    e.eta.className = `eta ${et.cls}`;
    e.pct.innerHTML = S.on && S.canDim ? `${S.bri}<small>%</small>` : "";
    e.pr.textContent = S.on && S.canDim ? `${S.bri} %` : "";
    // scenes on the card (tile and wide layouts)
    const showSc = c.show_scenes !== false && (lay === "tile" || lay === "wide");
    if (showSc) {
      const list = this.scenes(S).slice(0, 6);
      this._scList = list;
      const act = list.find((x) => this.sceneOn(S, x))?.id || "";
      const key = list.map((x) => `${x.id}${x.name}${x.rgb}`).join("|");
      if (key !== this._scKey) {
        this._scKey = key;
        e.scs.innerHTML = list.map((x) => `<button class="sc" data-id="${x.id}" style="--c:${x.rgb ? css(x.rgb) : "var(--acc)"}" title="${esc(x.name)}${sceneSub(x, this._tl) ? ` · ${esc(sceneSub(x, this._tl))}` : ""}"><i>${x.scene && !x.rgb ? ico("scene") : ""}</i>${esc(x.name)}</button>`).join("");
      }
      e.scs.querySelectorAll(".sc").forEach((b) => { b.classList.toggle("on", b.dataset.id === act); b.toggleAttribute("disabled", !S.ctlOk); });
      requestAnimationFrame(() => e.scs.classList.toggle("ovf", e.scs.scrollWidth > e.scs.clientWidth + 2 && e.scs.scrollLeft + e.scs.clientWidth < e.scs.scrollWidth - 4));
    }
    e.scs.style.display = showSc && this._scList?.length ? "" : "none";
    const ta = ["toggle", "fullscreen", "more-info"].includes(c.tap_action) ? this._t(`ta_${c.tap_action}`) : "";
    const acts = c.tap_action !== "none" || S.canDim;
    if (acts) { e.name.tabIndex = 0; e.name.setAttribute("role", "button"); } else { e.name.removeAttribute("tabindex"); e.name.removeAttribute("role"); }
    WA.describe(e.name, acts ? `${ta ? this._t("aria_enter", { a: ta }) : ""}${S.canDim ? this._t("aria_arrows") : ""}` : "");
    card.classList.toggle("notap", c.tap_action === "none");
    card.title = S.ctlOk ? `${S.canDim ? this._t("title_drag") : ""}${c.tap_action === "toggle" ? this._t("title_tap") : ""}${this._t("title_hold")}` : "";
  }
  async _fetch() {
    if (!this._hass || this._fetching || !this._hass.states[this._config.entity] || !this._hass.callWS) return;
    this._fetching = true;
    try {
      const now = Date.now();
      this._rows = await fetchRows(this._hass, this._config.entity, now - DAY, now);
      this._fetchedAt = now;
      this._dlg?.refresh();
    } catch (e) { console.warn("light-wow-card: history not available", e); this._fetchedAt = Date.now(); this._rows = null; this._histErr = true; this._dlg?.refresh(); }
    this._fetching = false;
  }
  /*
   * Public: opens the fullscreen view, for other cards too (radar-wow-card uses it). `from` is
   * the element the open and close animations start from (the card by default); `onClose` runs
   * when the view closes. Returns false when there is no fullscreen view to open.
   */
  openFullscreen({ from, onClose } = {}) {
    if (this._dlg) return true;
    this._origin = from || null;
    this._originRect = from?.getBoundingClientRect?.() || null;
    this._onClose = typeof onClose === "function" ? onClose : null;
    this._openDlg();
    if (!this._dlg) { this._origin = this._originRect = this._onClose = null; return false; }
    return true;
  }
  /* Where the fullscreen view opens from and closes to. */
  _anchorRect() {
    if (this._origin) return this._origin.isConnected ? this._origin.getBoundingClientRect() : this._originRect;
    return this._card?.getBoundingClientRect();
  }
  _openDlg() {
    if (this._dlg) return;
    if (!this._hass?.states[this._config.entity]) { this._moreInfo(); return; }
    const d = document.createElement("light-wow-dialog");
    this._dlg = d;
    d.addEventListener("lwc-closed", () => {
      this._dlg = null;
      const cb = this._onClose;
      this._origin = this._originRect = this._onClose = null;
      cb?.();
    });
    document.body.appendChild(d);
    d.open(this, this._anchorRect());
    this._histErr = false;
    this._fetch();
  }
}
function normConfig(c) {
  c = { ...c };
  if (c.layout && typeof c.layout === "object") {
    const L = c.layout;
    DEVS.forEach((d) => { if (L[d] && !c[`layout_${d}`]) c[`layout_${d}`] = L[d]; });
    c.layout = L.default || "auto";
  }
  return c;
}

/* =====================================================================
 * Full-screen view
 * ===================================================================== */
const SWATCHES = [[0, 92], [24, 95], [42, 100], [58, 88], [130, 75], [180, 80], [222, 85], [268, 75], [318, 72]];
const DLG_CSS = `
:host{position:fixed;inset:0;z-index:10000;display:block}
.ov{position:absolute;inset:0;background:#0a0c11;color:#fff;font-family:var(--ha-font-family-body,var(--primary-font-family,Roboto,-apple-system,"Segoe UI",sans-serif));-webkit-font-smoothing:antialiased;overflow:hidden;
  --mut:rgba(255,255,255,.62);--acc:color-mix(in srgb,var(--lwc) 78%,#fff);--ink:255,255,255;
  transition:--lwc .55s,--lwg .45s,--lwo .35s,--lwb .3s cubic-bezier(.2,.8,.2,1),background .6s}
.ov.drag{transition:--lwc .4s,--lwg .1s,--lwo .1s,--lwb 0s,background .6s}
.ov.closing{pointer-events:none}
.aur{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.aur i{position:absolute;border-radius:50%;filter:blur(90px);animation:float 18s ease-in-out infinite alternate;background:var(--lwc)}
.aur i:nth-child(1){width:80vmax;height:80vmax;left:calc(50% - 40vmax);top:-52vmax;opacity:calc(var(--lwg) * .42)}
.aur i:nth-child(2){width:50vmax;height:50vmax;right:-28vmax;top:40vh;animation-duration:24s;opacity:calc(var(--lwg) * .16)}
.scroll{position:absolute;inset:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.in{max-width:640px;margin:0 auto;padding:calc(env(safe-area-inset-top,0px) + 14px) 16px calc(env(safe-area-inset-bottom,0px) + 30px);box-sizing:border-box;animation:fadein .45s .1s both}
.top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.nm{font-size:20px;font-weight:500}
.dt{font-size:13px;color:var(--mut);margin-top:2px}
.x{all:unset;cursor:pointer;width:38px;height:38px;border-radius:50%;background:rgba(var(--ink),.1);display:grid;place-items:center;flex:none;transition:transform .2s,background .2s}
.x:hover{background:rgba(var(--ink),.18)}.x:active{transform:scale(.9)}.x:focus-visible{box-shadow:0 0 0 2px var(--acc)}
.x .ico{width:20px;height:20px;stroke-width:2.2}
.hero{display:flex;flex-direction:column;align-items:center;text-align:center;margin:0 0 4px}
.hl{all:unset;box-sizing:border-box;cursor:pointer;position:relative;width:min(230px,56vw);aspect-ratio:1;border-radius:28px;-webkit-tap-highlight-color:transparent;transition:transform .2s}
.hl:active{transform:scale(.96)}
.hl:focus-visible{box-shadow:0 0 0 2px var(--acc)}
.hl .dw{display:block;width:100%;height:100%}
.hl .ob{width:34px;height:34px;right:8%;bottom:8%}
.hpct{font-size:52px;font-weight:600;letter-spacing:-.03em;line-height:1;margin-top:4px;font-variant-numeric:tabular-nums;min-height:52px}
.hpct small{font-size:.45em;opacity:.55;margin-left:3px;font-weight:500}
.hst{display:inline-flex;align-items:center;gap:6px;margin-top:8px;padding:6px 14px;border-radius:999px;background:rgba(var(--ink),.08);color:var(--mut);font-weight:600;font-size:15px;transition:background .5s,color .5s}
.on .hst{background:color-mix(in srgb,var(--lwc) 18%,transparent);color:var(--acc)}
.hsub{font-size:13.5px;color:var(--mut);margin-top:8px;min-height:18px;font-variant-numeric:tabular-nums}
.hsub.err{color:#f87171}
.ctl{display:flex;flex-direction:column;align-items:center;gap:12px;margin-top:16px}
.brow{display:flex;gap:10px;width:100%;max-width:440px}
.pw{all:unset;box-sizing:border-box;cursor:pointer;flex:none;width:60px;height:60px;border-radius:20px;display:grid;place-items:center;background:rgba(var(--ink),.08);transition:background .4s,color .4s,box-shadow .4s,transform .15s;-webkit-tap-highlight-color:transparent}
.pw .ico{width:24px;height:24px;stroke-width:2.2}
.pw:hover{background:rgba(var(--ink),.14)}.pw:active{transform:scale(.93)}.pw:focus-visible{box-shadow:0 0 0 2px var(--acc)}
.on .pw{background:var(--lwc);color:#141414;box-shadow:0 10px 30px -8px var(--lwc)}
.sl{position:relative;flex:1;height:60px;border-radius:20px;background:rgba(var(--ink),.08);overflow:hidden;touch-action:none;cursor:ew-resize;outline:none;-webkit-tap-highlight-color:transparent}
.sl:focus-visible{box-shadow:0 0 0 2px var(--acc)}
.sf{position:absolute;left:0;top:0;bottom:0;width:max(14px,calc(var(--lwb) * 100%));border-radius:inherit;background:linear-gradient(90deg,color-mix(in srgb,var(--lwc) 30%,transparent),color-mix(in srgb,var(--lwc) 88%,transparent));opacity:0;transition:opacity .3s}
.on .sf{opacity:1}
.sf::after{content:"";position:absolute;right:8px;top:50%;width:4px;height:24px;margin-top:-12px;border-radius:2px;background:rgba(255,255,255,.9);box-shadow:0 0 6px rgba(0,0,0,.3)}
.sv{position:absolute;left:18px;top:50%;transform:translateY(-50%);font-size:16px;font-weight:600;font-variant-numeric:tabular-nums;pointer-events:none;text-shadow:0 1px 8px rgba(0,0,0,.45);white-space:nowrap}
.sl.dis{opacity:.4;cursor:default}
.seg{display:flex;background:rgba(var(--ink),.07);border-radius:999px;padding:4px;gap:4px;width:100%;max-width:260px}
.seg button{all:unset;flex:1;text-align:center;padding:8px 0;border-radius:999px;font-size:13.5px;font-weight:500;cursor:pointer;color:var(--mut);transition:background .25s,color .25s}
.seg button.on{background:rgba(var(--ink),.14);color:inherit}
.seg button:focus-visible{box-shadow:0 0 0 2px var(--acc)}
.ctsl{flex:none;width:100%;max-width:440px;height:48px;border-radius:16px;box-shadow:inset 0 0 0 1px rgba(var(--ink),.1)}
.ctsl .sk,.wk{position:absolute;pointer-events:none;transition:left .25s cubic-bezier(.2,.8,.2,1),top .25s cubic-bezier(.2,.8,.2,1)}
.ctsl .sk{top:7px;bottom:7px;width:8px;margin-left:-4px;border-radius:4px;background:#fff;box-shadow:0 0 0 2px rgba(0,0,0,.28),0 2px 8px rgba(0,0,0,.3)}
.ctsl .cl,.ctsl .cr{position:absolute;top:50%;transform:translateY(-50%);font-size:12px;font-weight:600;color:rgba(20,20,20,.6);pointer-events:none}
.ctsl .cl{left:14px}.ctsl .cr{right:14px}
.drag .ctsl .sk,.drag .wk{transition:none}
.cw{display:flex;flex-direction:column;align-items:center;gap:14px;width:100%}
.wheel{position:relative;width:min(232px,62vw);aspect-ratio:1;border-radius:50%;touch-action:none;cursor:crosshair;outline:none;background:radial-gradient(circle closest-side,#fff,rgba(255,255,255,0)),conic-gradient(#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00);box-shadow:0 0 0 1px rgba(var(--ink),.12),0 18px 50px -18px var(--lwc)}
.wheel:focus-visible{box-shadow:0 0 0 2px var(--acc)}
.wk{width:28px;height:28px;margin:-14px 0 0 -14px;border-radius:50%;border:3px solid #fff;box-sizing:border-box;background:var(--kc,#fff);box-shadow:0 2px 10px rgba(0,0,0,.4)}
.sws{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;max-width:400px}
.sw{all:unset;cursor:pointer;width:32px;height:32px;border-radius:50%;background:var(--c);box-shadow:inset 0 0 0 1px rgba(0,0,0,.15);transition:transform .15s,box-shadow .2s}
.sw:hover{transform:scale(1.1)}.sw:active{transform:scale(.92)}
.sw:focus-visible,.sw.on{box-shadow:0 0 0 2px var(--bgc,#0a0c11),0 0 0 4px var(--c)}
.panel{margin-top:22px}
.card{background:rgba(var(--ink),.045);border:1px solid rgba(var(--ink),.085);border-radius:20px;padding:14px 16px;margin-bottom:12px}
.card h3{margin:0 0 10px;font-size:11.5px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;opacity:.6}
.scg{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px}
.sb{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;gap:10px;min-height:54px;padding:8px 12px;border-radius:16px;background:rgba(var(--ink),.06);transition:background .2s,transform .15s,box-shadow .25s;-webkit-tap-highlight-color:transparent;min-width:0}
.sb:hover{background:rgba(var(--ink),.1)}.sb:active{transform:scale(.96)}.sb:focus-visible{box-shadow:0 0 0 2px var(--acc)}
.sb i{width:28px;height:28px;border-radius:50%;flex:none;background:var(--c);box-shadow:0 0 16px -3px var(--c),inset 0 0 0 1px rgba(0,0,0,.1);display:grid;place-items:center;color:#151515}
.sb i .ico{width:16px;height:16px}
.sb b{display:block;font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sb small{display:block;font-size:12px;color:var(--mut);margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sb span{min-width:0}
.sb.on{background:color-mix(in srgb,var(--c) 20%,transparent);box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--c) 60%,transparent)}
.fx{display:flex;flex-wrap:wrap;gap:8px}
.fxb{all:unset;cursor:pointer;padding:8px 14px;border-radius:999px;background:rgba(var(--ink),.07);font-size:13.5px;font-weight:500;transition:background .2s,transform .15s}
.fxb:hover{background:rgba(var(--ink),.12)}.fxb:active{transform:scale(.95)}.fxb:focus-visible{box-shadow:0 0 0 2px var(--acc)}
.fxb.on{background:color-mix(in srgb,var(--lwc) 26%,transparent);color:var(--acc)}
.ins{font-size:15px;line-height:1.55}
.ins b{font-weight:600;color:var(--acc)}
.tl{position:relative;margin-top:14px;touch-action:pan-y;cursor:crosshair}
.tb{position:relative;height:30px;border-radius:10px;background:rgba(var(--ink),.06);overflow:hidden}
.tb i{position:absolute;top:0;bottom:0}
.tb i.na{background:repeating-linear-gradient(45deg,rgba(148,163,184,.4) 0 2px,transparent 2px 6px)}
.tax{position:relative;height:18px;margin-top:5px;font-size:10.5px;color:var(--mut)}
.tax span{position:absolute;transform:translateX(-50%);white-space:nowrap}
.tax span:last-child{transform:translateX(-100%)}
.cur{position:absolute;top:-3px;height:36px;width:2px;margin-left:-1px;border-radius:1px;background:rgba(var(--ink),.7);display:none;pointer-events:none}
.tip{position:absolute;top:-10px;left:0;transform:translate(-50%,-100%);background:rgba(16,19,27,.94);border-radius:10px;padding:5px 10px;font-size:12.5px;white-space:nowrap;pointer-events:none;border:1px solid rgba(255,255,255,.14);display:none;z-index:2}
.skel{height:56px;border-radius:14px;background:linear-gradient(90deg,rgba(var(--ink),.04),rgba(var(--ink),.1),rgba(var(--ink),.04));background-size:200% 100%;animation:sk 1.2s linear infinite}
.empty{font-size:14px;color:var(--mut);line-height:1.55}
.foot{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:6px;font-size:12px;color:var(--mut);flex-wrap:wrap}
.btn{all:unset;cursor:pointer;padding:8px 14px;border-radius:999px;background:rgba(var(--ink),.1);font-size:13px;font-weight:500;display:inline-flex;align-items:center;gap:6px;color:var(--fg,#fff)}
.btn:hover{background:rgba(var(--ink),.16)}.btn:focus-visible{box-shadow:0 0 0 2px var(--acc)}
.btn .ico{width:15px;height:15px}
.enter .card{animation:upin .5s cubic-bezier(.2,.8,.2,1) both}
.enter .card:nth-child(2){animation-delay:.06s}.enter .card:nth-child(3){animation-delay:.12s}
/* light theme */
.ov.lt{background:#f3f5f9;color:#1b1f2a;--mut:rgba(27,31,42,.6);--acc:color-mix(in srgb,var(--lwc) 58%,#000);--ink:15,23,42;--bgc:#f3f5f9;--fg:#1b1f2a}
.ov.lt .aur i:nth-child(1){opacity:calc(var(--lwg) * .3)}
.lt .card{background:rgba(255,255,255,.82);box-shadow:0 1px 3px rgba(15,23,42,.05)}
.lt .sv{text-shadow:none}
.lt .tip{background:rgba(255,255,255,.97);border-color:rgba(15,23,42,.1);color:#1b1f2a;box-shadow:0 4px 14px rgba(15,23,42,.12)}
.lt .sb.on{background:color-mix(in srgb,var(--c) 20%,#fff)}
.lt .hsub.err{color:#dc2626}
@keyframes float{to{transform:translate(6vmax,5vmax) scale(1.1)}}
@keyframes upin{from{opacity:0;transform:translateY(14px)}}
@keyframes sk{from{background-position:200% 0}to{background-position:-200% 0}}
`;

class LightWowDialog extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: "open" }); this._uid = ++LWC_UID; }
  get lang() { return this._card._lang; }
  get tl() { return this._card._tl; }
  _t(k, v) { return this._card._t(k, v); }
  theme() {
    if (!this._el) return;
    const lt = this._card?._dark === false;
    if (lt === this._lt) return;
    this._lt = lt;
    this._el.ov.classList.toggle("lt", lt);
    this._el.ov.classList.toggle("dk", !lt);
  }
  open(card, rect) {
    this._card = card;
    const c = card._config, r = this.shadowRoot, tl = card._tl, t = (k) => card._t(k);
    r.innerHTML = `<style>${CSS}${DLG_CSS}</style>
<div class="ov" role="dialog" aria-modal="true" lang="${tl}">
  <div class="aur"><i></i><i></i></div>
  <div class="scroll"><div class="in">
    <div class="top"><div><div class="nm"></div><div class="dt"></div></div><button class="x" aria-label="${t("close")}">${ico("close")}</button></div>
    <div class="hero">
      <button class="hl"><span class="dw art"></span><span class="ob">${ico("off")}</span></button>
      <div class="hpct"></div><div class="hst"></div><div class="hsub" aria-live="polite"></div>
    </div>
    <div class="ctl">
      <div class="brow"><button class="pw">${ico("power")}</button><div class="sl bsl" tabindex="0" role="slider" aria-label="${t("bri")}" aria-valuemin="0" aria-valuemax="100"><div class="sf"></div><span class="sv"></span></div></div>
      <div class="seg" role="tablist"><button data-m="ct" role="tab">${t("tab_white")}</button><button data-m="color" role="tab">${t("tab_color")}</button></div>
      <div class="sl ctsl" tabindex="0" role="slider" aria-label="${t("ct_aria")}"><span class="cl">${t("ct_warm")}</span><span class="cr">${t("ct_cool")}</span><div class="sk"></div></div>
      <div class="cw"><div class="wheel" tabindex="0" role="slider" aria-label="${t("color")}"><div class="wk"></div></div><div class="sws">${SWATCHES.map(([h, s]) => `<button class="sw" data-h="${h}" data-s="${s}" style="--c:${css(hs2rgb(h, s))}" aria-label="${hueName(h, s, tl)}" title="${hueName(h, s, tl)}"></button>`).join("")}</div></div>
    </div>
    <div class="panel"><div class="card sccard"><h3>${t("d_scenes")}</h3><div class="scg"></div></div><div class="card fxcard"><h3>${t("d_effects")}</h3><div class="fx"></div></div><div class="card hcard"><h3>${t("d_last24")}</h3><div class="hbody"></div></div></div>
    <div class="foot"><span class="upd"></span><button class="btn mi">${t("more_info")}</button></div>
  </div></div>
</div>`;
    const $ = (s) => r.querySelector(s);
    this._el = { ov: $(".ov"), nm: $(".nm"), dt: $(".dt"), hl: $(".hl"), dw: $(".hl .dw"), pct: $(".hpct"), hst: $(".hst"), hsub: $(".hsub"), pw: $(".pw"), bsl: $(".bsl"), sv: $(".sv"), seg: $(".seg"), ctsl: $(".ctsl"), csk: $(".ctsl .sk"), cw: $(".cw"), wheel: $(".wheel"), wk: $(".wk"), sws: $(".sws"), sccard: $(".sccard"), scg: $(".scg"), fxcard: $(".fxcard"), fx: $(".fx"), hcard: $(".hcard"), hbody: $(".hbody"), upd: $(".upd"), panel: $(".panel") };
    const e = this._el;
    card.mkArt(e.dw, `d${this._uid}`, card.state());
    e.hl.addEventListener("click", () => { vibrate(10); card.toggle(); });
    e.pw.addEventListener("click", () => { vibrate(10); card.toggle(); });
    $(".x").addEventListener("click", () => this.close());
    globalThis.__wowSwipe?.($(".ov"), $(".scroll"), () => this.close());
    $(".mi").addEventListener("click", () => { card._moreInfo(); this.close(); });
    e.seg.addEventListener("click", (ev) => { const b = ev.target.closest("button"); if (b) { this._tab = b.dataset.m; this._tabTouched = true; vibrate(6); this.refresh(); } });
    e.sws.addEventListener("click", (ev) => { const b = ev.target.closest(".sw"); if (b) { vibrate(8); card.live("hs", [+b.dataset.h, +b.dataset.s], true); } });
    e.scg.addEventListener("click", (ev) => { const b = ev.target.closest(".sb"); const sc = b && this._scs?.find((x) => x.id === b.dataset.id); if (sc) card.applyScene(sc); });
    e.fx.addEventListener("click", (ev) => { const b = ev.target.closest(".fxb"); if (b) { vibrate(8); card.setEffect(b.dataset.fx); } });
    // brightness
    this._slider(e.bsl, (x) => clamp(Math.round(x * 100), 1, 100), "bri", (S) => (S.on ? S.bri : 0), 5);
    // white
    this._slider(e.ctsl, (x) => { const S = card.state(); return Math.round((S.minK + x * (S.maxK - S.minK)) / 50) * 50; }, "k", (S) => S.kelvin, 100);
    // colour
    this._wheel();
    this._onKey = (ev) => { if (ev.key === "Escape") this.close(); };
    document.addEventListener("keydown", this._onKey);
    this._prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    this._lt = undefined;
    this.theme();
    this.refresh();
    if (c.animations !== false) { e.panel.classList.add("enter"); }
    $(".x").focus({ preventScroll: true });
    if (rect && c.animations !== false && e.ov.animate) {
      const W = window.innerWidth, H = window.innerHeight;
      this._from = `inset(${Math.max(0, rect.top)}px ${Math.max(0, W - rect.right)}px ${Math.max(0, H - rect.bottom)}px ${Math.max(0, rect.left)}px round 14px)`;
      e.ov.animate([{ clipPath: this._from }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }], { duration: 420, easing: "cubic-bezier(.2,.85,.25,1)" });
    }
  }
  /* Horizontal slider: tap or drag anywhere; sends live and on release */
  _slider(el, map, kind, cur, kstep) {
    const card = this._card;
    let s = null;
    const at = (ev) => { const r = el.getBoundingClientRect(); return clamp((ev.clientX - r.left) / r.width, 0, 1); };
    const move = (ev) => { const v = map(at(ev)); if (v === s.v) return; s.v = v; card._ov[kind] = v; if (kind === "bri" && v % 10 === 0) vibrate(3); card._update(); this.refresh(); card.live(kind, v); };
    el.addEventListener("pointerdown", (ev) => {
      if (ev.button > 0 || el.classList.contains("dis") || !card.state().ctlOk) return;
      s = { id: ev.pointerId, v: null };
      try { el.setPointerCapture(ev.pointerId); } catch (x) { /* pointer capture not available */ }
      this._el.ov.classList.add("drag");
      move(ev);
    });
    el.addEventListener("pointermove", (ev) => { if (s && ev.pointerId === s.id) move(ev); });
    const end = (ok) => (ev) => {
      if (!s || ev.pointerId !== s.id) return;
      const v = s.v; s = null;
      this._el.ov.classList.remove("drag");
      if (ok && v !== null) { vibrate(10); card.live(kind, v, true); } else { delete card._ov[kind]; card._update(); this.refresh(); }
    };
    el.addEventListener("pointerup", end(true));
    el.addEventListener("pointercancel", end(false));
    el.addEventListener("keydown", (ev) => {
      const S = card.state();
      if (!S.ctlOk || el.classList.contains("dis")) return;
      const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[ev.key];
      if (!d) return;
      ev.preventDefault();
      const base = card._ov[kind] ?? cur(S);
      const lo = kind === "k" ? S.minK : 1, hi = kind === "k" ? S.maxK : 100;
      const v = clamp(base + d * kstep, lo, hi);
      card._ov[kind] = v; card._update(); this.refresh();
      clearTimeout(this._kT);
      this._kT = setTimeout(() => card.live(kind, v, true), 550);
    });
  }
  _wheel() {
    const card = this._card, el = this._el.wheel;
    let s = null;
    const hsAt = (ev) => {
      const r = el.getBoundingClientRect(), R = r.width / 2, dx = ev.clientX - r.left - R, dy = ev.clientY - r.top - R;
      return [Math.round((Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360), Math.round(clamp(Math.hypot(dx, dy) / R, 0, 1) * 100)];
    };
    const move = (ev) => { const v = hsAt(ev); s.v = v; card._ov.hs = v; card._update(); this.refresh(); card.live("hs", v); };
    el.addEventListener("pointerdown", (ev) => {
      if (ev.button > 0 || !card.state().ctlOk) return;
      s = { id: ev.pointerId, v: null };
      try { el.setPointerCapture(ev.pointerId); } catch (x) { /* pointer capture not available */ }
      this._el.ov.classList.add("drag");
      move(ev);
    });
    el.addEventListener("pointermove", (ev) => { if (s && ev.pointerId === s.id) move(ev); });
    const end = (ok) => (ev) => {
      if (!s || ev.pointerId !== s.id) return;
      const v = s.v; s = null;
      this._el.ov.classList.remove("drag");
      if (ok && v) { vibrate(10); card.live("hs", v, true); } else { delete card._ov.hs; card._update(); this.refresh(); }
    };
    el.addEventListener("pointerup", end(true));
    el.addEventListener("pointercancel", end(false));
    el.addEventListener("keydown", (ev) => {
      const S = card.state();
      const d = { ArrowRight: [12, 0], ArrowLeft: [-12, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] }[ev.key];
      if (!d || !S.ctlOk) return;
      ev.preventDefault();
      const b = card._ov.hs || S.hs, v = [Math.round((b[0] + d[0] + 360) % 360), clamp(Math.round(b[1] + d[1]), 0, 100)];
      card._ov.hs = v; card._update(); this.refresh();
      clearTimeout(this._kT);
      this._kT = setTimeout(() => card.live("hs", v, true), 550);
    });
  }
  close(instant) {
    if (this._closing) return;
    this._closing = true;
    const done = () => {
      document.removeEventListener("keydown", this._onKey);
      document.documentElement.style.overflow = this._prevOverflow || "";
      this.remove();
      this.dispatchEvent(new CustomEvent("lwc-closed"));
    };
    if (instant || !this._from || !this._el.ov.animate) return done();
    this._el.ov.classList.add("closing");
    const rect = this._card?._anchorRect?.();
    let to = this._from;
    if (rect && rect.width) { const W = window.innerWidth, H = window.innerHeight; to = `inset(${Math.max(0, rect.top)}px ${Math.max(0, W - rect.right)}px ${Math.max(0, H - rect.bottom)}px ${Math.max(0, rect.left)}px round 14px)`; }
    const a = this._el.ov.animate([{ clipPath: "inset(0px 0px 0px 0px round 0px)", opacity: 1 }, { clipPath: to, opacity: 0.4 }], { duration: 300, easing: "cubic-bezier(.4,0,.6,1)", fill: "forwards" });
    a.onfinish = done;
  }
  refresh() {
    if (!this._card || this._closing || !this._el) return;
    const card = this._card, S = card.state(), e = this._el, lang = this.lang, ov = e.ov;
    card.vars(ov, S);
    ov.classList.toggle("on", S.on);
    ov.classList.toggle("unav", !!S.unavail);
    ov.setAttribute("aria-label", S.name);
    e.nm.textContent = S.name;
    e.dt.textContent = `${typeLabel(this.tl, S.type)} · ${new Date().toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" })}`;
    e.hl.setAttribute("aria-label", this._t(S.on ? "turn_off_n" : "turn_on_n", { name: S.name }));
    e.hl.title = this._t(S.on ? "tap_off" : "tap_on");
    e.pct.innerHTML = S.on && S.canDim ? `${S.bri}<small>%</small>` : "";
    e.hst.textContent = S.group ? this._t("group_on", { n: S.gOn, m: S.group.length }) : S.label;
    const et = card._etaText(S);
    let sub;
    if (et.cls === "err") sub = et.t;
    else if (S.unavail) sub = this._t("unav_sub", { t: et.t });
    else if (S.on) sub = [S.colorName, this._t(`on_since_${S.T.g}`, { t: fTime(S.since, lang) })].filter(Boolean).join(" · ");
    else sub = this._t(`off_since_${S.T.g}`, { t: fTime(S.since, lang) });
    e.hsub.textContent = capFirst(sub);
    e.hsub.className = `hsub ${et.cls === "err" ? "err" : ""}`;
    e.pw.setAttribute("aria-label", this._t(S.on ? "turn_off" : "turn_on"));
    e.pw.setAttribute("aria-pressed", String(S.on));
    e.pw.toggleAttribute("disabled", !S.ctlOk);
    // brightness
    e.bsl.style.display = S.canDim ? "" : "none";
    e.bsl.classList.toggle("dis", !S.ctlOk);
    e.sv.textContent = S.on ? `${S.bri} %` : this._t(S.ctlOk ? "slide_on" : "unavailable");
    e.bsl.setAttribute("aria-valuenow", String(S.on ? S.bri : 0));
    // white and colour
    const both = S.canCT && S.canColor;
    if (!this._tabTouched) this._tab = S.mode === "color" ? "color" : "ct";
    e.seg.style.display = both ? "" : "none";
    e.seg.querySelectorAll("button").forEach((b) => { const on = b.dataset.m === this._tab; b.classList.toggle("on", on); b.setAttribute("aria-selected", String(on)); });
    const showCT = S.canCT && (!both || this._tab === "ct"), showC = S.canColor && (!both || this._tab === "color");
    e.ctsl.style.display = showCT ? "" : "none";
    e.cw.style.display = showC ? "" : "none";
    if (showCT) {
      const gk = `${S.minK}-${S.maxK}`;
      if (gk !== this._gk) { this._gk = gk; const st = [0, 0.2, 0.4, 0.6, 0.8, 1].map((x) => `${css(k2rgb(S.minK + x * (S.maxK - S.minK)))} ${x * 100}%`); e.ctsl.style.background = `linear-gradient(90deg,${st.join(",")})`; }
      e.csk.style.left = `${((S.kelvin - S.minK) / Math.max(1, S.maxK - S.minK)) * 100}%`;
      e.ctsl.setAttribute("aria-valuetext", `${kName(S.kelvin, this.tl)}, ${S.kelvin} K`);
      e.ctsl.style.opacity = S.mode === "ct" || !S.on ? "" : ".75";
    }
    if (showC) {
      const [h, s] = S.hs, a = (h * Math.PI) / 180;
      e.wk.style.left = `${50 + Math.sin(a) * (s / 2)}%`;
      e.wk.style.top = `${50 - Math.cos(a) * (s / 2)}%`;
      e.wk.style.setProperty("--kc", css(hs2rgb(h, s)));
      e.wk.style.opacity = S.mode === "color" || !S.on ? "1" : ".55";
      e.wheel.setAttribute("aria-valuetext", hueName(h, s, this.tl));
      e.sws.querySelectorAll(".sw").forEach((b) => b.classList.toggle("on", S.on && S.mode === "color" && hueDist(+b.dataset.h, h) <= 6 && Math.abs(+b.dataset.s - s) <= 6));
    }
    // scenes
    const scs = card.scenes(S);
    this._scs = scs;
    e.sccard.style.display = scs.length ? "" : "none";
    const key = scs.map((x) => `${x.id}${x.name}${x.rgb}`).join("|");
    if (key !== this._sck) {
      this._sck = key;
      e.scg.innerHTML = scs.map((x) => `<button class="sb" data-id="${x.id}" style="--c:${x.rgb ? css(x.rgb) : "var(--acc)"}"><i>${x.scene && !x.rgb ? ico("scene") : ""}</i><span><b>${esc(x.name)}</b><small>${esc(sceneSub(x, this.tl))}</small></span></button>`).join("");
    }
    e.scg.querySelectorAll(".sb").forEach((b) => { const sc = scs.find((x) => x.id === b.dataset.id); b.classList.toggle("on", !!sc && card.sceneOn(S, sc)); b.toggleAttribute("disabled", !S.ctlOk); });
    // effects
    e.fxcard.style.display = S.effects.length ? "" : "none";
    const fk = S.effects.join("|");
    if (fk !== this._fk) { this._fk = fk; e.fx.innerHTML = S.effects.slice(0, 24).map((f) => `<button class="fxb" data-fx="${esc(f)}">${esc(capFirst(f))}</button>`).join(""); }
    e.fx.querySelectorAll(".fxb").forEach((b) => b.classList.toggle("on", S.on && b.dataset.fx === S.effect));
    e.upd.textContent = S.st ? this._t("last_change", { t: fTime(S.since, lang) }) : "";
    // history
    const hk = `${card._fetchedAt}|${card._histErr}|${Math.floor(Date.now() / MIN)}`;
    if (hk !== this._hk) { this._hk = hk; this._hist(S); }
  }
  _hist(S) {
    const card = this._card, body = this._el.hbody, lang = this.lang, g = S.T.g;
    if (card._histErr) {
      body.innerHTML = `<div class="empty">${this._t("hist_error")}</div><div style="margin-top:12px"><button class="btn retry">${ico("retry")}${this._t("retry")}</button></div>`;
      body.querySelector(".retry").addEventListener("click", () => { card._histErr = false; this._hk = null; this.refresh(); card._fetch(); });
      return;
    }
    if (!card._rows) { body.innerHTML = `<div class="skel"></div>`; return; }
    const now = Date.now(), t0 = now - DAY, segs = segments(card._rows, t0, now);
    if (!segs.length) { body.innerHTML = '<div class="empty"></div>'; body.firstChild.textContent = this._t("hist_empty"); return; }
    let onT = 0, n = 0, lastOff = null;
    segs.forEach((s, i) => { if (s.k === "on") { onT += s.b - s.a; if (!i || segs[i - 1].k !== "on") n++; } if (s.k === "off" && i && segs[i - 1].k === "on") lastOff = s.a; });
    let ins;
    if (onT < MIN) ins = this._t("ins_none");
    else {
      ins = this._t(`ins_on_${g}`, { d: WI.dur(onT, this.tl), times: n > 1 ? this._t("ins_times", { n }) : "" });
      if (S.on) ins += this._t(`ins_still_${g}`, { t: fTime(S.since, lang) });
      else if (lastOff) ins += this._t("ins_off_at", { t: fTime(lastOff, lang) });
    }
    const X = (t) => ((t - t0) / (now - t0)) * 100;
    const bars = segs.filter((s) => s.k !== "off").map((s) => {
      if (s.k === "na") return `<i class="na" style="left:${X(s.a).toFixed(2)}%;width:${Math.max(0.3, X(s.b) - X(s.a)).toFixed(2)}%"></i>`;
      const c = s.rgb || S.base;
      return `<i style="left:${X(s.a).toFixed(2)}%;width:${Math.max(0.3, X(s.b) - X(s.a)).toFixed(2)}%;background:${css(c)};opacity:${(0.35 + 0.65 * Math.sqrt(s.bri)).toFixed(2)};box-shadow:0 0 12px ${css(c)}"></i>`;
    }).join("");
    const d0 = new Date(t0); d0.setMinutes(0, 0, 0);
    let t = d0.getTime() + HR;
    while (new Date(t).getHours() % 6) t += HR;
    let ax = "";
    for (; t < now - 1.5 * HR; t += 6 * HR) ax += `<span style="left:${X(t).toFixed(2)}%">${WI.hour(t, lang)}</span>`;
    ax += `<span style="left:100%">${this._t("now")}</span>`;
    body.innerHTML = `<div class="ins">${ins}</div><div class="tl"><div class="tb">${bars}</div><div class="cur"></div><div class="tip"></div><div class="tax">${ax}</div></div>`;
    const tl = body.querySelector(".tl"), tip = body.querySelector(".tip"), cur = body.querySelector(".cur");
    const show = (ev) => {
      const r = tl.getBoundingClientRect(), x = clamp(ev.clientX - r.left, 0, r.width), tt = t0 + (x / r.width) * DAY;
      const sg = segs.find((q) => tt >= q.a && tt < q.b);
      cur.style.display = "block"; cur.style.left = `${x}px`;
      tip.innerHTML = `<b>${fTime(tt, lang)}</b> · ${!sg ? this._t("no_data") : sg.k === "na" ? this._t("unavailable").toLowerCase() : sg.k === "off" ? this._t(`off_${g}`).toLowerCase() : S.canDim ? this._t("at_pct", { n: Math.max(1, Math.round(sg.bri * 100)) }) : this._t(`on_${g}`).toLowerCase()}`;
      tip.style.display = "block";
      const tw = tip.offsetWidth; tip.style.left = `${clamp(x, tw / 2, r.width - tw / 2)}px`;
    };
    const hide = () => { cur.style.display = "none"; tip.style.display = "none"; };
    tl.onpointermove = show; tl.onpointerdown = show; tl.onpointerleave = hide;
    tl.onpointerup = (ev) => { if (ev.pointerType !== "mouse") setTimeout(hide, 1800); };
  }
}

/* =====================================================================
 * Visual editor
 * ===================================================================== */
const S_SEL = (opts) => ({ select: { mode: "dropdown", options: opts.map(([value, label]) => ({ value, label })) } });
/* ha-form label (l_<name>) and helper (<pre>_<name>) in the editor's language; vars fill {placeholders} */
const formLabel = (lg) => (s) => { const k = `l_${s.name}`, v = T(lg(), k); return v === k ? s.name : v; };
const formHelper = (lg, pre, vars) => (s) => { const k = `${pre}_${s.name}`, v = T(lg(), k, vars?.()); return v === k ? undefined : v; };
const langSel = (lg) => ({ name: "language", selector: S_SEL([["auto", T(lg, "o_auto_lang")], ...["en", "es", "ca"].map((l) => [l, WI.NAMES[l]])]) });
const themeSel = (lg) => ({ name: "theme", selector: S_SEL([["auto", T(lg, "o_auto_theme")], ["light", T(lg, "o_light")], ["dark", T(lg, "o_dark")]]) });
const devSel = (lg) => (d) => ({ name: `layout_${d}`, selector: S_SEL([["inherit", T(lg, "o_inherit")], ...layOpts(lg)]) });
const ED_DEF = { layout: "auto", tap_action: "toggle", hold_action: "fullscreen", show_scenes: true, default_scenes: true, live_drag: true, animations: "auto", theme: "auto", color: "auto", language: "auto" };
const ED_CSS = `
:host{display:block;margin-bottom:16px}
.tl{font-size:14px;font-weight:500;color:var(--primary-text-color);margin:2px 0 10px;display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.tl small{font-size:12px;font-weight:400;color:var(--secondary-text-color)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr));gap:8px}
.o{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 4px 7px;border-radius:12px;border:1px solid var(--divider-color,rgba(127,127,127,.25));background:var(--card-background-color,transparent);color:var(--primary-text-color);font-size:12px;font-weight:500;text-align:center;line-height:1.2;transition:border-color .2s,background .2s,transform .15s;
  --lwc:#ffc07a;--lwg:0;--lwo:0;transition:border-color .2s,background .2s,transform .15s,--lwg .35s,--lwo .3s}
.o:hover,.o:focus-visible{border-color:var(--primary-color);--lwg:.85;--lwo:1}
.o:active{transform:scale(.96)}
.o:focus-visible{box-shadow:0 0 0 2px var(--primary-color)}
.o .pv{width:46px;height:46px;margin-bottom:2px}
.o.on{border-color:var(--primary-color);background:color-mix(in srgb,var(--primary-color) 12%,transparent);box-shadow:inset 0 0 0 1px var(--primary-color);--lwg:.7;--lwo:.95}
.o small{font-size:10.5px;font-weight:400;color:var(--secondary-text-color)}
.desc{font-size:12px;color:var(--secondary-text-color);margin-top:8px;min-height:16px}
.scn{margin:18px 0 8px}
.rows{display:flex;flex-direction:column;gap:8px}
.r{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:6px 10px;padding:10px;border-radius:12px;border:1px solid var(--divider-color,rgba(127,127,127,.25))}
.r .sw{position:relative;width:30px;height:30px;border-radius:50%;background:var(--c);box-shadow:0 0 12px -2px var(--c),inset 0 0 0 1px rgba(0,0,0,.15);overflow:hidden;flex:none}
.r .sw input{position:absolute;inset:-8px;opacity:0;cursor:pointer;width:46px;height:46px}
.r .sw.ro input{display:none}
.r input.nm{all:unset;box-sizing:border-box;font:inherit;font-size:14px;color:var(--primary-text-color);padding:6px 8px;border-radius:8px;background:var(--secondary-background-color,rgba(127,127,127,.1));min-width:0}
.r input.nm:focus{box-shadow:0 0 0 2px var(--primary-color)}
.r .x{all:unset;cursor:pointer;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;color:var(--secondary-text-color);font-size:18px}
.r .x:hover{background:rgba(127,127,127,.15);color:var(--error-color,#db4437)}
.r .x:focus-visible{box-shadow:0 0 0 2px var(--primary-color)}
.r .l2{grid-column:1 / -1;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.r select{font:inherit;font-size:13px;color:var(--primary-text-color);background:var(--secondary-background-color,rgba(127,127,127,.1));border:0;border-radius:8px;padding:6px 8px}
.r input[type=range]{flex:1;min-width:110px;accent-color:var(--primary-color)}
.r .bv{font-size:13px;color:var(--secondary-text-color);font-variant-numeric:tabular-nums;width:40px;text-align:right}
.acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.ab{all:unset;cursor:pointer;padding:8px 14px;border-radius:999px;border:1px solid var(--divider-color,rgba(127,127,127,.3));font-size:13px;font-weight:500;color:var(--primary-color)}
.ab:hover{background:color-mix(in srgb,var(--primary-color) 10%,transparent)}
.ab:focus-visible{box-shadow:0 0 0 2px var(--primary-color)}
.ab[disabled]{opacity:.45;cursor:default}
.hint{font-size:12px;color:var(--secondary-text-color);margin-top:6px}
${LAMP_CSS}`;
const MODE_OPTS = ["2200", "2700", "4000", "6000", "color", "none"];

class LightWowEditor extends HTMLElement {
  setConfig(c) { this._config = normConfig(c || {}); this._render(); }
  set hass(h) { this._hass = h; this._render(); }
  _emit(v) {
    v = { ...v };
    const pd = v.per_device;
    delete v.per_device;
    if (pd !== undefined) this._pd = !!pd;
    DEVS.forEach((d) => { if (!this._pd || v[`layout_${d}`] === "inherit") delete v[`layout_${d}`]; });
    Object.keys(v).forEach((k) => { if (v[k] === "" || v[k] === undefined || v[k] === null || ED_DEF[k] === v[k] || (Array.isArray(v[k]) && !v[k].length)) delete v[k]; });
    if (v.light_type) { const t = normType(v.light_type); if (t) v.light_type = t; else delete v.light_type; }
    if (v.color) v.color = normColor(v.color);
    this._config = v;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: globalThis.__wowSettings.edOut(v) }, bubbles: true, composed: true }));
    this._render();
  }
  async _render() {
    if (!this._hass || !this._config) return;
    if (!customElements.get("ha-form") && !this._loading) {
      this._loading = true;
      try { const h = await window.loadCardHelpers?.(); const e = await h?.createCardElement({ type: "entities", entities: [] }); await e?.constructor?.getConfigElement?.(); } catch (e) { /* card helpers not available */ }
    }
    const c = this._config, dark = isDark(this._hass, {}), dev = devKind(), lg = WI.lang(this._hass, c);
    if (this._pd === undefined) this._pd = DEVS.some((d) => c[`layout_${d}`]);
    // lamp type picker with thumbnails that light up on hover
    if (!this._pick) {
      this._pick = document.createElement("div");
      const sr = this._pick.attachShadow({ mode: "open" });
      sr.innerHTML = `<style>${ED_CSS}</style><div class="tl"><span class="tt"></span> <small></small></div><div class="grid" role="radiogroup"></div><div class="desc"></div>`;
      this._tt = sr.querySelector(".tt");
      this._tth = sr.querySelector(".tl small");
      this._grid = sr.querySelector(".grid");
      this._desc = sr.querySelector(".desc");
      this._grid.addEventListener("click", (e) => { const b = e.target.closest(".o"); if (b) this._emit({ ...this._config, light_type: b.dataset.t }); });
      this.appendChild(this._pick);
    }
    const st = this._hass.states[c.entity];
    const guess = guessType(st, c.entity, c.name);
    const sel = normType(c.light_type) || "auto";
    const key = `${sel}|${guess}|${dark}|${lg}`;
    if (key !== this._pk) {
      this._pk = key;
      this._tt.textContent = T(lg, "lamp_type");
      this._tth.textContent = T(lg, "lamp_type_hint");
      this._grid.setAttribute("aria-label", T(lg, "lamp_type"));
      this._grid.className = `grid ${dark ? "dk" : "lt"}`;
      const opts = [["auto", { label: "Auto", hint: T(lg, "auto_hint", { t: typeLabel(lg, guess).toLowerCase() }) }], ...TYPE_ORDER.map((k) => [k, { label: typeLabel(lg, k), hint: T(lg, `th_${k}`) }])];
      this._grid.innerHTML = opts.map(([k, v], i) => `<button class="o${k === sel ? " on" : ""}" role="radio" aria-checked="${k === sel}" data-t="${k}" title="${v.hint}"><span class="pv">${lampSvg(k === "auto" ? guess : k, `e${i}`)}</span>${v.label}${k === "auto" ? `<small>${typeLabel(lg, guess)}</small>` : ""}</button>`).join("");
      this._desc.textContent = opts.find(([k]) => k === sel)[1].hint;
    }
    const O = (k) => T(lg, k), LAY = layOpts(lg);
    const schemaA = [
      { name: "entity", required: true, selector: { entity: { domain: ["light", "switch", "input_boolean"] } } },
      { name: "name", selector: { text: {} } },
      { type: "grid", name: "", flatten: true, schema: [
        { name: "layout", selector: S_SEL(LAY) },
        { name: "tap_action", selector: S_SEL([["toggle", O("o_toggle")], ["fullscreen", O("o_fullscreen")], ["more-info", O("o_more_info")], ["none", O("o_none")]]) },
      ] },
      { name: "per_device", selector: { boolean: {} } },
      ...(this._pd ? [{ type: "grid", name: "", flatten: true, column_min_width: "140px", schema: DEVS.map(devSel(lg)) }] : []),
      { type: "expandable", name: "", flatten: true, title: O("appearance"), schema: [
        { name: "color", selector: S_SEL([["auto", O("o_color_auto")], ...Object.keys(NAMED).map((k) => [k, O(`c_${k}`)])]) },
        { name: "icon", selector: { icon: {} } },
        { type: "grid", name: "", flatten: true, schema: [themeSel(lg), langSel(lg)] },
        { name: "animations", selector: globalThis.__wowSettings.animSel(lg) },
      ] },
    ];
    const schemaB = [
      { type: "grid", name: "", flatten: true, schema: [{ name: "default_scenes", selector: { boolean: {} } }, { name: "show_scenes", selector: { boolean: {} } }] },
      { name: "scene_entities", selector: { entity: { domain: "scene", multiple: true } } },
    ];
    const schemaC = [
      { type: "expandable", name: "", flatten: true, title: O("advanced"), schema: [
        { name: "hold_action", selector: S_SEL([["fullscreen", O("o_fullscreen")], ["more-info", O("o_more_info")], ["none", O("o_none")]]) },
        { name: "transition", selector: { number: { min: 0, max: 10, step: 0.1, mode: "box", unit_of_measurement: "s" } } },
        { name: "live_drag", selector: { boolean: {} } },
      ] },
    ];
    const elg = () => WI.lang(this._hass, this._config);
    const mkForm = (k) => {
      if (this[k]) return this[k];
      const f = document.createElement("ha-form");
      f.computeLabel = formLabel(elg);
      f.computeHelper = formHelper(elg, "h", () => ({ d: T(elg(), `dev_${dev}`) }));
      f.addEventListener("value-changed", (ev) => { ev.stopPropagation(); this._emit({ ...this._config, ...ev.detail.value }); });
      this[k] = f;
      return f;
    };
    const fA = mkForm("_fA"), fB = mkForm("_fB"), fC = mkForm("_fC");
    if (!this._scBox) {
      this._scHead = document.createElement("div");
      this._scHead.className = "lwc-h";
      this._scHead.style.cssText = "font-size:14px;font-weight:500;margin:22px 0 8px;color:var(--primary-text-color)";
      this._scBox = document.createElement("div");
      this._scBox.attachShadow({ mode: "open" });
      this.append(fA, this._scHead, fB, this._scBox, fC);
      this._bindScenes();
    }
    this._scHead.textContent = T(lg, "d_scenes");
    const data = { ...ED_DEF, ...c, per_device: this._pd };
    DEVS.forEach((d) => { if (!data[`layout_${d}`]) data[`layout_${d}`] = "inherit"; });
    data.color = normColor(data.color) || "auto";
    [fA, fB, fC].forEach((f) => { f.hass = this._hass; f.data = globalThis.__wowSettings.edIn(data); });
    globalThis.__wowSettings.edLink(this); // «WOW Cards settings» at the top of every editor
    fA.schema = schemaA; fB.schema = schemaB; fC.schema = schemaC;
    this._renderScenes();
  }
  /* Custom scenes: colour, name and brightness, editable without YAML */
  _customs() { return (Array.isArray(this._config.scenes) ? this._config.scenes : []).filter((x) => x && typeof x === "object" && !x.scene); }
  _saveCustoms(list) {
    const keep = (Array.isArray(this._config.scenes) ? this._config.scenes : []).filter((x) => typeof x === "string" || x?.scene);
    this._emit({ ...this._config, scenes: [...keep, ...list] });
  }
  _bindScenes() {
    const sr = this._scBox.shadowRoot;
    sr.innerHTML = `<style>${ED_CSS}</style><div class="rows"></div><div class="acts"><button class="ab add"></button><button class="ab cap"></button></div><div class="hint"></div>`;
    const rows = sr.querySelector(".rows");
    const idx = (el) => +el.closest(".r").dataset.i;
    const upd = (i, patch) => { const list = this._customs().map((x) => ({ ...x })); Object.assign(list[i], patch); Object.keys(list[i]).forEach((k) => list[i][k] === undefined && delete list[i][k]); this._saveCustoms(list); };
    rows.addEventListener("change", (e) => {
      const t = e.target, i = idx(t);
      if (t.classList.contains("nm")) upd(i, { name: t.value.trim() || undefined });
      else if (t.type === "range") upd(i, { brightness: +t.value });
      else if (t.type === "color") upd(i, { color: t.value, color_temp: undefined });
      else if (t.tagName === "SELECT") {
        const v = t.value, cur = this._customs()[i];
        if (v === "color") upd(i, { color: typeof cur.color === "string" ? cur.color : "#ff9a3c", color_temp: undefined });
        else if (v === "none") upd(i, { color: undefined, color_temp: undefined });
        else upd(i, { color_temp: +v, color: undefined });
      }
    });
    rows.addEventListener("input", (e) => {
      const t = e.target, r = t.closest(".r");
      if (t.type === "range") r.querySelector(".bv").textContent = `${t.value} %`;
      if (t.type === "color") r.querySelector(".sw").style.setProperty("--c", t.value);
    });
    rows.addEventListener("click", (e) => { const x = e.target.closest(".x"); if (x) { const list = this._customs(); list.splice(idx(x), 1); this._saveCustoms(list); } });
    const lg = () => WI.lang(this._hass, this._config);
    sr.querySelector(".add").addEventListener("click", () => this._saveCustoms([...this._customs(), { name: T(lg(), "scene_n", { n: this._customs().length + 1 }), brightness: 60, color_temp: 2700 }]));
    sr.querySelector(".cap").addEventListener("click", () => {
      const st = this._hass?.states[this._config.entity];
      if (st?.state !== "on") return;
      const a = st.attributes, b = Math.max(1, Math.round(((num(a.brightness) ?? 255) / 255) * 100)), sc = { brightness: b };
      let nm;
      if (a.color_mode === "color_temp" && num(a.color_temp_kelvin)) { sc.color_temp = Math.round(num(a.color_temp_kelvin) / 50) * 50; nm = T(lg(), `cap_${kKey(sc.color_temp)}`); }
      else if (COLOR_MODES.includes(a.color_mode) && Array.isArray(a.rgb_color)) { sc.color = toHex(a.rgb_color); nm = hueName(...(a.hs_color || rgb2hs(a.rgb_color)), lg()); }
      else nm = T(lg(), "bri");
      this._saveCustoms([...this._customs(), { name: `${capFirst(nm)} ${b} %`, ...sc }]);
    });
  }
  _renderScenes() {
    const sr = this._scBox?.shadowRoot;
    if (!sr) return;
    const list = this._customs(), st = this._hass.states[this._config.entity], lg = WI.lang(this._hass, this._config), t = (k, v) => T(lg, k, v);
    const key = `${lg}|${JSON.stringify(list)}`;
    const rows = sr.querySelector(".rows");
    const focused = sr.activeElement && rows.contains(sr.activeElement);
    if (key !== this._sk && !focused) {
      this._sk = key;
      rows.innerHTML = list.map((x, i) => {
        const col = parseColor(x.color), k = num(x.color_temp);
        const mode = col ? "color" : k ? String([2200, 2700, 4000, 6000].reduce((a, b) => (Math.abs(b - k) < Math.abs(a - k) ? b : a))) : "none";
        const rgb = col || (k ? k2rgb(k) : WARM), b = clamp(num(x.brightness) ?? 100, 1, 100);
        return `<div class="r" data-i="${i}"><label class="sw${col ? "" : " ro"}" style="--c:${css(rgb)}" title="${col ? t("change_color") : ""}"><input type="color" value="${toHex(rgb)}" aria-label="${t("color")}"></label><input class="nm" value="${esc(x.name || "")}" placeholder="${t("scene_name_ph")}" aria-label="${t("l_name")}"><button class="x" aria-label="${esc(t("remove_n", { name: x.name || t("scene_word") }))}">×</button>
<div class="l2"><select aria-label="${t("light_kind")}">${MODE_OPTS.map((v) => `<option value="${v}"${v === mode ? " selected" : ""}>${t(`m_${v}`)}</option>`).join("")}</select><input type="range" min="1" max="100" value="${b}" aria-label="${t("bri")}"><span class="bv">${b} %</span></div></div>`;
      }).join("");
    }
    const cap = sr.querySelector(".cap");
    const canCap = st?.state === "on";
    sr.querySelector(".add").textContent = t("add_scene");
    cap.textContent = t("cap_scene");
    cap.toggleAttribute("disabled", !canCap);
    cap.title = t(canCap ? "cap_on" : "cap_off");
    sr.querySelector(".hint").textContent = t(list.length ? "sc_hint" : "sc_hint_empty");
  }
}

/* =====================================================================
 * Scenes: custom:scene-wow-card
 * Single scene: one coloured light per lamp, showing the colour and brightness it will set.
 * Tapping lights them in sequence; the scene stays marked active until something changes.
 * Several scenes (entities): room mood selector with the active scene highlighted.
 * ===================================================================== */
[["--s1", "<color>", "#ffbe70"], ["--s2", "<color>", "#ffbe70"], ["--s3", "<color>", "#ffbe70"], ["--sg", "<number>", "0"]].forEach(([name, syntax, initialValue]) => {
  try { window.CSS.registerProperty({ name, syntax, inherits: true, initialValue }); } catch (e) { /* already registered */ }
});
/* Stored targets of UI-created scenes (admin only). Fetched once and cached. */
const SCN = new Map(), SCN_SEEN = new Map(), SCN_SUBS = new Set();
function sceneEnts(hass, sid) {
  const st = hass?.states[sid];
  if (!st) return null;
  let e = SCN.get(sid);
  if (!e) {
    e = { ents: store.get(`lwc-scn:${sid}`) };
    SCN.set(sid, e);
    const cid = st.attributes?.id;
    if (cid != null && hass.callApi) {
      Promise.resolve().then(() => hass.callApi("GET", `config/scene/config/${cid}`)).then((r) => {
        if (!r?.entities) return;
        e.ents = r.entities;
        store.set(`lwc-scn:${sid}`, r.entities);
        SCN_SUBS.forEach((f) => f());
      }).catch(() => { /* no permission or YAML scene: learnt when the scene is activated */ });
    }
  }
  return e.ents || null;
}
function tgtOf(t) {
  if (t == null) return null;
  if (typeof t !== "object") { const s = String(t); return { state: s, on: s === "on", bri: s === "on" ? 100 : 0, rgb: null }; }
  const state = t.state != null ? String(t.state) : t.brightness != null ? "on" : null, on = state === "on";
  const k = num(t.color_temp_kelvin) ?? (num(t.color_temp) ? Math.round(1e6 / num(t.color_temp)) : null);
  let rgb = null, mode = null, hs = null;
  if (on) {
    if (t.color_mode === "color_temp" && k) { rgb = k2rgb(k); mode = "ct"; }
    else if (Array.isArray(t.hs_color)) { hs = t.hs_color.map(Number); rgb = Array.isArray(t.rgb_color) ? t.rgb_color.map(Number) : hs2rgb(...hs); mode = "color"; }
    else if (Array.isArray(t.rgb_color)) { rgb = t.rgb_color.map(Number); hs = rgb2hs(rgb); mode = "color"; }
    else if (k) { rgb = k2rgb(k); mode = "ct"; }
  }
  return { state, on, bri: on ? clamp(Math.round(((num(t.brightness) ?? 255) / 255) * 100), 1, 100) : 0, briSet: num(t.brightness) != null, rgb, mode, k, hs };
}
const nowOf = (s) => (s ? tgtOf({ ...s.attributes, state: s.state }) : null);
function matchTarget(s, raw) {
  if (!s || raw == null || BAD.includes(s.state)) return true;
  const t = tgtOf(raw);
  if (!t.state) return true;
  if (s.state !== t.state) return false;
  if (!s.entity_id?.startsWith("light.") || !t.on) return true;
  const n = nowOf(s);
  if (t.briSet && Math.abs(n.bri - t.bri) > 6) return false;
  if (t.mode && n.mode && t.mode !== n.mode) return false;
  if (t.mode === "ct" && t.k && n.k && Math.abs(n.k - t.k) > 250) return false;
  if (t.mode === "color" && t.hs && n.hs && (hueDist(n.hs[0], t.hs[0]) > 15 || Math.abs(n.hs[1] - t.hs[1]) > 15)) return false;
  return true;
}
const usedAgo = (t, lg) => fAgo(Date.now() - t, lg, "used");
/* Scene lights when the scene does not list them (Hue, Zigbee2MQTT, ...): the configured ones or those in its area */
function areaOf(hass, id) {
  const e = hass?.entities?.[id];
  return e ? e.area_id || (e.device_id && hass.devices?.[e.device_id]?.area_id) || null : null;
}
function sceneArea(hass, sid) {
  const a = areaOf(hass, sid);
  if (a) return a;
  const st = hass?.states[sid], A = hass?.areas || {};
  const txt = `${st?.attributes?.group_name || ""} ${st?.attributes?.friendly_name || ""} ${sid.replace(/^scene\./, "").replace(/_/g, " ")}`.toLowerCase();
  const hit = Object.values(A).filter((x) => x?.name && txt.includes(x.name.toLowerCase())).sort((x, y) => y.name.length - x.name.length)[0];
  return hit?.area_id || null;
}
function sceneMembers(hass, sid, manual) {
  const st = hass?.states[sid];
  if (!st) return { list: [], how: "none" };
  if (Array.isArray(manual) && manual.length) return { list: manual, how: "manual" };
  const a = st.attributes || {};
  if (Array.isArray(a.entity_id) && a.entity_id.length) return { list: a.entity_id, how: "scene" };
  const ents = sceneEnts(hass, sid);
  if (ents) return { list: Object.keys(ents), how: "scene" };
  const area = sceneArea(hass, sid);
  if (!area) return { list: [], how: "none" };
  const list = Object.keys(hass.states).filter((id) => id.startsWith("light.") && !hass.entities?.[id]?.hidden && !(Array.isArray(hass.states[id].attributes?.entity_id) && hass.states[id].attributes.entity_id.length > 1) && areaOf(hass, id) === area);
  return { list, how: list.length ? "area" : "none", area: hass.areas?.[area]?.name };
}
function sceneModel(hass, sid, manual) {
  const st = hass?.states[sid];
  if (!st) return { missing: true, sid, name: sid, items: [], colors: [], members: [], others: 0 };
  const a = st.attributes || {}, ents = sceneEnts(hass, sid);
  const mem = sceneMembers(hass, sid, manual);
  const members = mem.list;
  const t0 = Date.parse(st.state), unavail = st.state === "unavailable";
  let active = false;
  if (members.length && !unavail) {
    if (ents) active = members.every((m) => matchTarget(hass.states[m], ents[m]));
    // without stored targets: active as long as nothing changed since activation
    else if (!isNaN(t0)) active = members.every((m) => { const s = hass.states[m]; return !s || (Date.parse(s.last_updated) || 0) <= t0 + 10000; });
  }
  const lights = members.filter((m) => m.startsWith("light."));
  let learned = SCN_SEEN.has(sid) ? SCN_SEEN.get(sid) : store.get(`lwc-scnseen:${sid}`);
  if (active && !ents && lights.length) {
    const L = {};
    lights.forEach((m) => { const n = nowOf(hass.states[m]); if (n && !BAD.includes(n.state)) L[m] = { on: n.on, bri: n.bri, rgb: n.rgb }; });
    if (JSON.stringify(L) !== JSON.stringify(learned)) { learned = L; store.set(`lwc-scnseen:${sid}`, L); }
  }
  SCN_SEEN.set(sid, learned || null);
  const items = lights.map((m) => ({ id: m, name: hass.states[m]?.attributes?.friendly_name || m, t: ents?.[m] != null ? tgtOf(ents[m]) : learned?.[m] || null }));
  const seen = new Set(), colors = [];
  items.forEach((x) => { if (!x.t?.on) return; const c = x.t.rgb || WARM, k = css(c); if (!seen.has(k)) { seen.add(k); colors.push(c); } });
  return { st, sid, a, how: mem.how, area: mem.area, name: capFirst(a.friendly_name || sid), members, items, known: items.some((x) => x.t), colors, active, unavail, last: isNaN(t0) ? null : t0, others: members.length - lights.length, icon: a.icon };
}
/* Strips words shared by all names, e.g. "Bedroom relax", "Bedroom night" -> "Relax", "Night" */
function trimNames(names) {
  if (names.length < 2) return { names: names.map(capFirst), common: "" };
  const W = names.map((n) => String(n).split(/\s+/).filter(Boolean)), low = (w) => w.toLowerCase();
  const common = W[0].filter((w) => !/^(de|del|la|el|los|las|y)$/i.test(w) && W.every((ws) => ws.some((x) => low(x) === low(w))));
  return { names: W.map((ws) => { const r = ws.filter((w) => !common.some((c) => low(c) === low(w))); return capFirst((r.length ? r : ws).join(" ").replace(/^(de|del)\s+/i, "")); }), common: capFirst(common.join(" ")) };
}
const ORBS = {
  1: [[50, 50, 46]], 2: [[33, 50, 34], [67, 50, 34]], 3: [[50, 29, 31], [28, 67, 31], [72, 67, 31]],
  4: [[31, 31, 29], [69, 31, 29], [31, 69, 29], [69, 69, 29]], 5: [[50, 50, 30], [23, 24, 23], [77, 24, 23], [23, 76, 23], [77, 76, 23]],
  6: [[50, 19, 26], [79, 35, 26], [79, 65, 26], [50, 81, 26], [21, 65, 26], [21, 35, 26]],
};
function orbsHtml(m) {
  const it = m.items.slice(0, 6);
  if (!it.length) return `<span class="sic">${m.icon ? `<ha-icon icon="${esc(m.icon)}"></ha-icon>` : ico("scene")}</span>`;
  const P = ORBS[it.length];
  let s = it.map((x, i) => {
    const [px, py, d] = P[i], on = x.t?.on, c = x.t ? css(x.t.rgb || WARM) : "var(--lg)";
    return `<i class="orb${x.t && !on ? " off" : ""}${x.t ? "" : " unk"}" style="--x:${px}%;--y:${py}%;--d:${d}%;--i:${i};--c:${c};--b:${on ? (x.t.bri / 100).toFixed(2) : 0}"></i>`;
  }).join("");
  if (m.items.length > 6) s += `<span class="more6">+${m.items.length - 6}</span>`;
  return s;
}
const SC_CSS = `
.sglow{position:absolute;inset:-35%;z-index:-3;pointer-events:none;opacity:var(--sg);
  background:radial-gradient(26% 42% at 30% 42%,color-mix(in srgb,var(--s1) 75%,transparent),transparent 70%),radial-gradient(24% 40% at 42% 66%,color-mix(in srgb,var(--s2) 70%,transparent),transparent 70%),radial-gradient(28% 40% at 70% 40%,color-mix(in srgb,var(--s3) 55%,transparent),transparent 70%)}
.l-mini .sglow,.l-tile .sglow{background:radial-gradient(30% 30% at 44% 34%,color-mix(in srgb,var(--s1) 75%,transparent),transparent 70%),radial-gradient(28% 28% at 58% 44%,color-mix(in srgb,var(--s2) 70%,transparent),transparent 70%),radial-gradient(40% 30% at 50% 60%,color-mix(in srgb,var(--s3) 45%,transparent),transparent 70%)}
ha-card.scn{--acc:color-mix(in srgb,var(--s1) 78%,#fff);transition:transform .22s cubic-bezier(.2,.8,.2,1),border-color .5s,--s1 .6s,--s2 .6s,--s3 .6s,--sg .5s}
ha-card.scn.act{border-color:color-mix(in srgb,var(--s1) 35%,rgba(255,255,255,.07))}
ha-card.scn.lt{--acc:color-mix(in srgb,var(--s1) 58%,#000)}
ha-card.scn.lt.act{border-color:color-mix(in srgb,var(--s1) 45%,rgba(15,23,42,.08))}
.lt .sglow{opacity:calc(var(--sg) * .75)}
.orbs{position:relative;width:100%;height:100%}
.orb{position:absolute;left:var(--x);top:var(--y);width:var(--d);height:var(--d);margin:calc(var(--d) / -2) 0 0 calc(var(--d) / -2);border-radius:50%;
  background:radial-gradient(circle at 38% 34%,color-mix(in srgb,var(--c) 30%,#fff),var(--c) 64%);opacity:calc(.45 + var(--b) * .55);
  box-shadow:0 0 0 1px rgba(0,0,0,.12),0 0 14px -2px var(--c);transition:opacity .4s,box-shadow .4s,filter .4s}
.act .orb{box-shadow:0 0 0 1px rgba(0,0,0,.1),0 0 22px 1px var(--c)}
.idle .orb{filter:saturate(.88);opacity:calc((.5 + var(--b) * .5) * .88);box-shadow:0 0 0 1px rgba(0,0,0,.12),0 0 10px -3px var(--c)}
.orb.off{background:transparent;box-shadow:inset 0 0 0 2px var(--lg);opacity:.9;filter:none}
.orb.unk{background:var(--lg);box-shadow:none;opacity:.7;filter:none}
.fire .orb{animation:ign .6s cubic-bezier(.2,.9,.3,1.35) calc(var(--i) * 90ms) both}
.more6{position:absolute;right:-4%;bottom:-4%;font-size:11px;font-weight:700;padding:1px 6px;border-radius:999px;background:rgba(127,127,127,.3)}
.sic{position:absolute;inset:14%;display:grid;place-items:center;color:var(--acc)}
.sic .ico,.sic ha-icon{width:100%;height:100%;--mdc-icon-size:100%;stroke-width:1.6;display:flex}
.sic{filter:drop-shadow(0 0 12px color-mix(in srgb,var(--s1) 55%,transparent))}
.det{display:none;font-size:12px;color:var(--mut);margin-top:6px;line-height:1.4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.l-compact .det,.l-row .det,.l-mini .det{display:none}
.l-tile .det{text-align:center}
.go2{display:none;flex:none;align-self:center}
.chk{width:20px;height:20px;border-radius:50%;display:grid;place-items:center;background:var(--acc);color:#141414;opacity:0;transform:scale(.4);transition:opacity .25s,transform .3s cubic-bezier(.2,.9,.3,1.4)}
.chk .ico{width:13px;height:13px;stroke-width:3}
.act .chk{opacity:1;transform:none}
.l-row .go2,.l-wide .go2,.l-compact .go2{display:block}
.l-compact .go2{position:absolute;top:10px;right:10px}
.pend .stl{animation:breath 1.1s ease-in-out infinite}
/* mood selector */
.sl-in{position:absolute;inset:0;display:flex;flex-direction:column;gap:10px;padding:12px}
.sl-hd{display:flex;align-items:baseline;gap:10px;min-width:0;flex:none;padding:0 2px}
.sl-hd .name{flex:none;max-width:60%}
.sum{font-size:12.5px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.sum b{color:var(--acc);font-weight:600}
.sl-g{flex:1;min-height:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));grid-auto-rows:44px;gap:8px;align-content:start;overflow-y:auto;scrollbar-width:none;padding:2px;margin:-2px}
.sl-g::-webkit-scrollbar{display:none}
.sb2{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;gap:8px;min-width:0;padding:0 10px 0 10px;border-radius:14px;background:rgba(255,255,255,.06);font-size:13.5px;font-weight:500;transition:background .3s,box-shadow .3s,transform .15s;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;touch-action:manipulation}
.sb2:hover{background:rgba(255,255,255,.11)}
.sb2:active{transform:scale(.96)}
.sb2:focus-visible{box-shadow:0 0 0 2px var(--acc)}
.sb2 .nm{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dots{display:flex;flex:none}
.dots i{width:20px;height:20px;border-radius:50%;background:var(--c);box-shadow:inset 0 0 0 1px rgba(0,0,0,.15),0 0 9px -2px var(--c)}
.dots i.off{background:transparent;box-shadow:inset 0 0 0 2px var(--lg)}
.dots i.unk{background:var(--lg);box-shadow:none}
.dots .ico{width:20px;height:20px;color:var(--mut)}
.sb2.on{background:color-mix(in srgb,var(--c1) 22%,transparent);box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--c1) 60%,transparent)}
.sb2.on .dots i:not(.off){box-shadow:inset 0 0 0 1px rgba(0,0,0,.15),0 0 14px 1px var(--c)}
.sb2.pnd .dots i{animation:breath 1s ease-in-out infinite}
.sb2.fire .dots i{animation:ign .5s cubic-bezier(.2,.9,.3,1.35) both}
.sb2.un{opacity:.45}
.lt .sb2{background:rgba(15,23,42,.05)}
.lt .sb2:hover{background:rgba(15,23,42,.09)}
.lt .sb2.on{background:color-mix(in srgb,var(--c1) 20%,#fff)}
.lt .dots i.off,.lt .dots i.unk{box-shadow:inset 0 0 0 2px var(--lg)}
@keyframes ign{0%{transform:scale(.4);opacity:.1}60%{transform:scale(1.12)}}
`;

class SceneWowCard extends HTMLElement {
  constructor() { super(); this._uid = ++LWC_UID; this._dev = devKind(); this._pend = {}; this._fire = {}; }
  static getStubConfig(hass) {
    const ids = Object.keys(hass?.states || {}).filter((id) => id.startsWith("scene."));
    return { entity: ids[0] || "scene.relax" };
  }
  static getConfigElement() { return document.createElement("scene-wow-editor"); }
  setConfig(c) {
    const arr = Array.isArray(c?.entities) ? c.entities : null;
    if (!c || (!c.entity && !arr?.length)) throw new Error(T(WI.lang(this._hass, c), "err_scene_entity"));
    c = normConfig(c);
    const list = (arr?.length ? arr : [c.entity]).map((x) => (typeof x === "string" ? { entity: x } : x)).filter((x) => x?.entity);
    if (list.some((x) => !/^scene\./.test(x.entity))) throw new Error(T(WI.lang(this._hass, c), "err_scene_domain"));
    this._config = { layout: "auto", tap_action: "activate", hold_action: "more-info", animations: true, ...c };
    this._config.animations = globalThis.__wowSettings.anim(this, c); // card > device > home > default
    this._list = list;
    this._multi = list.length > 1;
    this._build();
    if (this._hass) this._update();
  }
  get _layoutCfg() { const c = this._config || {}, d = c[`layout_${this._dev}`]; return LAYOUTS[d] ? d : LAYOUTS[c.layout] ? c.layout : "auto"; }
  get _lang() { return WI.fmtLang(this._hass, this._config); }
  get _tl() { return WI.lang(this._hass, this._config); }
  _t(k, v) { return T(this._tl, k, v); }
  _gridSize() {
    if (!this._multi) return LAYOUTS[this._layoutCfg];
    const n = this._list.length, cols = n > 4 ? 12 : 6, per = cols === 12 ? 4 : 2;
    return [cols, clamp(Math.ceil(n / per) + 1, 2, 6)];
  }
  getCardSize() { return this._gridSize()[1]; }
  getGridOptions() { const [columns, rows] = this._gridSize(); return { columns, rows, min_columns: 2, min_rows: 1 }; }
  getLayoutOptions() { const [c, r] = this._gridSize(); return { grid_columns: Math.max(1, Math.round(c / 3)), grid_rows: r }; }
  set hass(h) {
    globalThis.__wowSettings.hass(h);
    const old = this._hass;
    this._hass = h;
    if (!this._card) this._build();
    this._theme();
    const ids = this._watch();
    if (!old || ids.some((id) => old.states[id] !== h.states[id]) || this._ul !== this._tl) { this._ul = this._tl; this._update(); }
  }
  _watch() {
    const ids = [];
    this._list.forEach((x) => { ids.push(x.entity); ids.push(...sceneMembers(this._hass, x.entity, x.lights || this._config.lights).list); });
    return ids;
  }
  connectedCallback() {
    this._sub = () => { this._ok = null; this._update(); };
    SCN_SUBS.add(this._sub);
    try { this._mq = window.matchMedia("(prefers-color-scheme: dark)"); this._onMq = () => this._theme(); this._mq.addEventListener("change", this._onMq); } catch (e) { /* matchMedia not available */ }
    this._tick = setInterval(() => { if (!document.hidden) this._update(); }, 60e3);
    if (this._card) this._observe();
  }
  disconnectedCallback() {
    SCN_SUBS.delete(this._sub);
    this._ro?.disconnect();
    try { this._mq?.removeEventListener("change", this._onMq); } catch (e) { /* matchMedia not available */ }
    clearInterval(this._tick); clearTimeout(this._msgT);
  }
  _theme() {
    if (!this._card) return;
    const dark = isDark(this._hass, this._config);
    if (dark === this._dark) return;
    this._dark = dark;
    this._card.classList.toggle("lt", !dark);
    this._card.classList.toggle("dk", dark);
  }
  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const one = !this._multi;
    this.shadowRoot.innerHTML = `<style>${CSS}${SC_CSS}</style>
<ha-card lang="${this._tl}" class="scn${one ? "" : " multi notap"}" ${one ? 'tabindex="0" role="button"' : ""}>
  <div class="bg"></div><div class="sglow"></div>
  ${one ? `<div class="fg">
    <div class="art"><div class="orbs"></div><span class="ob">${ico("off")}</span></div>
    <div class="main"><div class="txt"><div class="name"></div><div class="pct"></div><div class="sub"><span class="stl"></span><span class="eta"></span></div><div class="det"></div></div></div>
    <div class="go2"><span class="chk">${IC_CHECK}</span></div>
  </div>` : `<div class="sl-in"><div class="sl-hd"><div class="name"></div><div class="sum" aria-live="polite"></div></div><div class="sl-g" role="group"></div></div>`}
</ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._card = $("ha-card");
    this._el = { art: $(".art"), orbs: $(".orbs"), name: $(".name"), stl: $(".stl"), eta: $(".eta"), det: $(".det"), sum: $(".sum"), g: $(".sl-g") };
    if (one) tapHold(this._card, () => this._doAction(this._config.tap_action, this._list[0].entity), () => this._doAction(this._config.hold_action, this._list[0].entity));
    else {
      this._el.g.innerHTML = this._list.map((x, i) => `<button class="sb2" data-i="${i}"><span class="dots"></span><span class="nm"></span></button>`).join("");
      this._el.g.querySelectorAll(".sb2").forEach((b) => {
        const sid = this._list[+b.dataset.i].entity;
        tapHold(b, () => this._doAction(this._config.tap_action, sid, b), () => this._doAction(this._config.hold_action, sid));
      });
    }
    this._dark = undefined; this._lay = null; this._ok = null;
    this._card.classList.toggle("noanim", this._config?.animations === false);
    this._theme();
    this._observe();
  }
  _observe() {
    this._ro?.disconnect();
    if (this._multi) return;
    this._ro = new ResizeObserver(() => {
      const h = this._card.clientHeight, w = this._card.clientWidth;
      if (!h || !w) return;
      const L = this._layoutCfg;
      const lay = L !== "auto" ? L : h < 90 ? "row" : w >= 2.1 * h && w >= 440 ? "wide" : h >= 200 && w < 1.6 * h ? "tile" : w < 1.35 * h ? "mini" : "compact";
      if (lay === this._lay) return;
      ["mini", "compact", "tile", "row", "wide"].forEach((c) => this._card.classList.toggle(`l-${c}`, c === lay));
      this._lay = lay;
      this._update();
    });
    this._ro.observe(this._card);
    if (!this._lay) this._card.classList.add(`l-${this._layoutCfg === "auto" ? "compact" : this._layoutCfg}`);
  }
  _doAction(a, sid, btn) {
    const st = this._hass?.states[sid];
    if (a === "none") return;
    if (a === "more-info" || !st || st.state === "unavailable") { this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: sid } })); return; }
    this.activate(sid, btn);
  }
  activate(sid, btn) {
    vibrate(12);
    this._pend[sid] = Date.now();
    this._m = null;
    const host = btn || this._card;
    host.classList.remove("fire"); void host.offsetWidth; host.classList.add("fire");
    clearTimeout(this._fire[sid]);
    this._fire[sid] = setTimeout(() => { host.classList.remove("fire"); delete this._pend[sid]; this._update(); }, 8000);
    const tr = num(this._config.transition) ?? 1;
    try {
      const r = this._hass.callService("scene", "turn_on", { entity_id: sid, ...(tr > 0 ? { transition: tr } : {}) });
      if (r && r.catch) r.catch((e) => { console.warn("scene-wow-card", e); delete this._pend[sid]; this._msg(this._t("sc_fail_retry")); });
    } catch (e) { console.warn("scene-wow-card", e); delete this._pend[sid]; this._msg(this._t("sc_fail")); }
    this._update();
  }
  _msg(t) { this._m = { t, until: Date.now() + 6000 }; clearTimeout(this._msgT); this._msgT = setTimeout(() => { this._m = null; this._update(); }, 6000); this._update(); }
  _vars(models) {
    const act = models.find((m) => m.active) || null;
    const src = act || (this._multi ? [...models].filter((m) => m.last).sort((a, b) => b.last - a.last)[0] : models[0]) || models[0];
    const cols = src?.colors?.length ? src.colors : [WARM];
    const card = this._card;
    ["--s1", "--s2", "--s3"].forEach((k, i) => card.style.setProperty(k, css(cols[i % cols.length])));
    const pend = models.some((m) => this._pend[m.sid]);
    card.style.setProperty("--sg", models.every((m) => m.unavail || m.missing) ? "0" : act || pend ? ".55" : ".16");
    card.classList.toggle("act", !!act);
    card.classList.toggle("idle", !act && !pend);
    return act;
  }
  _update() {
    if (!this._hass || !this._card) return;
    const models = this._list.map((x) => sceneModel(this._hass, x.entity, x.lights || this._config.lights));
    // the command is confirmed once the scene is active (and the cascade has had time to play)
    models.forEach((m) => {
      const p = this._pend[m.sid];
      if (!p || !m.active) return;
      if (Date.now() - p > 700) delete this._pend[m.sid];
      else { clearTimeout(this._pT); this._pT = setTimeout(() => this._update(), 720 - (Date.now() - p)); }
    });
    const act = this._vars(models);
    if (this._multi) this._updMulti(models, act); else this._updOne(models[0]);
  }
  _updOne(m) {
    const c = this._config, e = this._el, card = this._card, lay = this._lay, pend = !!this._pend[m.sid], tl = this._tl, t = (k, v) => T(tl, k, v);
    card.lang = tl;
    card.classList.toggle("unav", !!(m.unavail || m.missing));
    card.classList.toggle("pend", pend);
    const ok = `${m.items.map((x) => `${x.id}${JSON.stringify(x.t)}`).join("|")}|${m.icon}`;
    if (ok !== this._ok) { this._ok = ok; e.orbs.innerHTML = orbsHtml(m); }
    e.name.textContent = c.name || m.name;
    let stl = "", eta = "", err = false;
    if (this._m && Date.now() < this._m.until) { eta = this._m.t; err = true; }
    else if (m.missing) { eta = t("not_found", { id: m.sid }); err = true; }
    else if (m.unavail) { stl = t("unavailable"); }
    else if (pend) { stl = t("activating"); }
    else if (m.active) { stl = t("active"); eta = m.last && lay !== "mini" ? t("since_t", { t: fTime(m.last, this._lang) }) : ""; }
    else eta = m.last ? usedAgo(m.last, tl) : t("never_used");
    if (!err && !m.unavail && !pend && !m.members.length && (lay === "tile" || lay === "wide" || lay === "compact")) eta = t(lay === "compact" ? "no_lights_short" : "no_lights");
    else if (!err && !m.unavail && !pend && m.items.length && !m.known && !m.active && (lay === "tile" || lay === "wide")) eta = `${eta}${t("learn")}`;
    e.stl.textContent = stl; e.stl.style.display = stl ? "" : "none";
    e.eta.textContent = eta; e.eta.className = `eta${err ? " err" : ""}`;
    card.classList.toggle("on", !!(m.active || pend));
    // plain-language description of the scene
    const nm = trimNames(m.items.map((x) => x.name)).names;
    const parts = m.items.filter((x) => x.t).map((x) => `${nm[m.items.indexOf(x)] || x.name} ${x.t.on ? `${x.t.bri} %` : t("light_off")}`);
    let det = parts.join(" · ");
    if (!det) det = m.items.length ? t("lights", { n: m.items.length }) : "";
    if (m.others > 0) det += `${det ? t("and") : ""}${t("others", { n: m.others })}`;
    e.det.textContent = det;
    e.det.style.display = det && (lay === "tile" || lay === "wide") ? "-webkit-box" : "none";
    WA.describe(card, t("sc_aria", { name: c.name || m.name, s: stl || eta, det }));
    card.title = m.unavail ? "" : `${c.tap_action === "activate" ? t("tap_activate") : ""}${det ? ` · ${det}` : ""}`;
  }
  _updMulti(models, act) {
    const c = this._config, e = this._el, tl = this._tl, t = (k, v) => T(tl, k, v);
    this._card.lang = tl;
    const tn = trimNames(models.map((m) => m.name));
    e.name.textContent = c.name || tn.common || t("moods");
    const pendM = models.find((m) => this._pend[m.sid]);
    const lastM = [...models].filter((m) => m.last).sort((a, b) => b.last - a.last)[0];
    const label = (m) => esc(this._list[models.indexOf(m)]?.name || tn.names[models.indexOf(m)]);
    if (this._m && Date.now() < this._m.until) e.sum.innerHTML = `<span style="color:#f87171">${esc(this._m.t)}</span>`;
    else if (pendM) e.sum.innerHTML = t("sum_pend", { name: label(pendM) });
    else if (act) e.sum.innerHTML = t("sum_act", { name: label(act) });
    else if (lastM) e.sum.textContent = t("sum_last", { name: this._list[models.indexOf(lastM)]?.name || tn.names[models.indexOf(lastM)] });
    else e.sum.textContent = t("sum_tap");
    e.g.querySelectorAll(".sb2").forEach((b, i) => {
      const m = models[i], it = m.items.filter((x) => x.t).slice(0, 3);
      const dk = `${it.map((x) => JSON.stringify(x.t)).join("|")}|${m.items.length}`;
      if (b._dk !== dk) {
        b._dk = dk;
        // a dot showing the scene's colours
        const on = m.items.filter((x) => x.t?.on).map((x) => css(x.t.rgb || WARM)).filter((v, j, arr) => arr.indexOf(v) === j).slice(0, 3);
        const bg = on.length > 1 ? `conic-gradient(from -45deg,${on.map((col, j) => `${col} ${(j * 100) / on.length}% ${((j + 1) * 100) / on.length}%`).join(",")})` : on[0];
        b.querySelector(".dots").innerHTML = on.length ? `<i style="--c:${on[0]};background:${bg}"></i>` : it.length ? '<i class="off"></i>' : m.items.length ? '<i class="unk"></i>' : ico("scene");
      }
      const c1 = it.find((x) => x.t.on)?.t.rgb || WARM;
      b.style.setProperty("--c1", css(c1));
      b.querySelector(".nm").textContent = this._list[i].name || tn.names[i];
      b.classList.toggle("on", m.active && !pendM);
      b.classList.toggle("pnd", !!this._pend[m.sid]);
      b.classList.toggle("un", !!(m.unavail || m.missing));
      b.setAttribute("aria-pressed", String(!!m.active));
      b.setAttribute("aria-label", `${m.name}${m.active ? t("active_suffix") : ""}`);
      b.title = m.missing ? t("not_found", { id: m.sid }) : m.unavail ? t("unavailable") : m.active ? t("active") : m.last ? usedAgo(m.last, tl) : t("never_used");
    });
  }
}
const IC_CHECK = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
/* Tap and hold (or right-click), keyboard accessible */
function tapHold(el, onTap, onHold) {
  let p = null;
  el.addEventListener("pointerdown", (e) => {
    if (e.button > 0) return;
    p = { x: e.clientX, y: e.clientY, held: false };
    el.classList.add("press");
    p.t = setTimeout(() => { if (!p) return; p.held = true; el.classList.remove("press"); el._heldAt = Date.now(); vibrate(15); onHold(); }, 480);
  });
  el.addEventListener("pointermove", (e) => { if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) { clearTimeout(p.t); el.classList.remove("press"); p = null; } });
  el.addEventListener("pointerup", () => { if (!p) return; clearTimeout(p.t); el.classList.remove("press"); if (!p.held) onTap(); p = null; });
  el.addEventListener("pointercancel", () => { if (p) clearTimeout(p.t); el.classList.remove("press"); p = null; });
  el.addEventListener("contextmenu", (e) => { e.preventDefault(); if (p) { clearTimeout(p.t); p = null; } el.classList.remove("press"); if (!el._heldAt || Date.now() - el._heldAt > 900) onHold(); });
  el.addEventListener("click", (e) => e.preventDefault());
  el.addEventListener("keydown", (e) => { if (e.target === el && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onTap(); } });
}

/* Scene editor */
const SE_DEF = { layout: "auto", tap_action: "activate", hold_action: "more-info", animations: "auto", theme: "auto", transition: 1, language: "auto" };
class SceneWowEditor extends HTMLElement {
  setConfig(c) { this._config = normConfig(c || {}); this._render(); }
  set hass(h) { this._hass = h; this._render(); }
  async _render() {
    if (!this._hass || !this._config) return;
    if (!customElements.get("ha-form") && !this._loading) {
      this._loading = true;
      try { const h = await window.loadCardHelpers?.(); const e = await h?.createCardElement({ type: "entities", entities: [] }); await e?.constructor?.getConfigElement?.(); } catch (e) { /* card helpers not available */ }
    }
    const c = this._config, ents = (Array.isArray(c.entities) ? c.entities : c.entity ? [c.entity] : []).map((x) => (typeof x === "string" ? x : x.entity));
    const one = ents.length <= 1, dev = devKind(), lg = WI.lang(this._hass, c), O = (k) => T(lg, k), LAY = layOpts(lg);
    if (this._pd === undefined) this._pd = DEVS.some((d) => c[`layout_${d}`]);
    if (!this._form) {
      this._form = document.createElement("ha-form");
      const elg = () => WI.lang(this._hass, this._config);
      const multi = () => Array.isArray(this._config.entities) && this._config.entities.length > 1;
      this._form.computeLabel = formLabel(elg);
      const help = formHelper(elg, "hs", () => ({ d: T(elg(), `dev_${dev}`) }));
      this._form.computeHelper = (s) => help(s.name === "name" && multi() ? { name: "name_multi" } : s);
      this._form.addEventListener("value-changed", (ev) => {
        ev.stopPropagation();
        const v = { ...ev.detail.value };
        if (v.per_device !== undefined) this._pd = !!v.per_device;
        delete v.per_device;
        const prev = (Array.isArray(this._config.entities) ? this._config.entities : []).map((x) => (typeof x === "string" ? { entity: x } : x));
        const list = (v.entities || []).map((id) => { const p = prev.find((x) => x.entity === id); return p && Object.keys(p).length > 1 ? p : id; });
        delete v.entities; delete v.entity;
        if (list.length === 1) v.entity = typeof list[0] === "string" ? list[0] : list[0].entity;
        else if (list.length > 1) v.entities = list;
        DEVS.forEach((d) => { if (!this._pd || v[`layout_${d}`] === "inherit") delete v[`layout_${d}`]; });
        Object.keys(v).forEach((k) => { if (v[k] === "" || v[k] === undefined || v[k] === null || SE_DEF[k] === v[k] || (Array.isArray(v[k]) && !v[k].length)) delete v[k]; });
        if (list.length > 1) ["layout", "layout_mobile", "layout_tablet", "layout_desktop"].forEach((k) => delete v[k]);
        this._config = v;
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: globalThis.__wowSettings.edOut(v) }, bubbles: true, composed: true }));
        this._render();
      });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    this._form.schema = [
      { name: "entities", required: true, selector: { entity: { domain: "scene", multiple: true } } },
      { name: "name", selector: { text: {} } },
      { name: "lights", selector: { entity: { domain: "light", multiple: true } } },
      ...(one ? [
        { type: "grid", name: "", flatten: true, schema: [
          { name: "layout", selector: S_SEL(LAY) },
          { name: "tap_action", selector: S_SEL([["activate", O("o_activate")], ["more-info", O("o_more_info")], ["none", O("o_none")]]) },
        ] },
        { name: "per_device", selector: { boolean: {} } },
        ...(this._pd ? [{ type: "grid", name: "", flatten: true, column_min_width: "140px", schema: DEVS.map(devSel(lg)) }] : []),
      ] : [{ name: "tap_action", selector: S_SEL([["activate", O("o_activate")], ["more-info", O("o_more_info")], ["none", O("o_none")]]) }]),
      { type: "expandable", name: "", flatten: true, title: O("advanced"), schema: [
        { name: "hold_action", selector: S_SEL([["more-info", O("o_more_info")], ["activate", O("o_activate")], ["none", O("o_none")]]) },
        { name: "transition", selector: { number: { min: 0, max: 10, step: 0.1, mode: "box", unit_of_measurement: "s" } } },
        { type: "grid", name: "", flatten: true, schema: [themeSel(lg), langSel(lg)] },
        { name: "animations", selector: globalThis.__wowSettings.animSel(lg) },
      ] },
    ];
    const data = { ...SE_DEF, ...c, entities: ents, per_device: this._pd };
    DEVS.forEach((d) => { if (!data[`layout_${d}`]) data[`layout_${d}`] = "inherit"; });
    this._form.data = globalThis.__wowSettings.edIn(data);
    globalThis.__wowSettings.edLink(this); // «WOW Cards settings» at the top of every editor
  }
}
if (!customElements.get("scene-wow-editor")) customElements.define("scene-wow-editor", SceneWowEditor);
if (!customElements.get("scene-wow-card")) {
  customElements.define("scene-wow-card", SceneWowCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "scene-wow-card", name: "Scene WOW Card", description: T(WI.haLang(), "scene_desc"), preview: true });
}

if (!customElements.get("light-wow-editor")) customElements.define("light-wow-editor", LightWowEditor);
if (!customElements.get("light-wow-dialog")) customElements.define("light-wow-dialog", LightWowDialog);
if (!customElements.get("light-wow-card")) {
  customElements.define("light-wow-card", LightWowCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "light-wow-card", name: "Light WOW Card", description: T(WI.haLang(), "card_desc"), preview: true });
  console.info(`%c LIGHT-WOW-CARD %c v${LWC_VERSION} `, "background:#FFC07A;color:#0b0d12;border-radius:3px 0 0 3px;padding:2px 4px", "background:#818CF8;color:#0b0d12;border-radius:0 3px 3px 0;padding:2px 4px");
}
})();