
/*
 * WOW Migrator for Home Assistant
 *   custom:wow-migrator-card
 *
 * Scans every dashboard for cards that can be replaced with WOW cards, previews the
 * result, backs up each dashboard before modifying it and supports undo.
 *
 * type: custom:wow-migrator-card
 */
(() => {
const WM_VERSION = "1.9.0";
const WM_KEY = "wow_migrator";
const WM_KEEP = 8;
const WI = globalThis.__wowI18n; // from wow-core.js (deps: ["core"])

// a WOW card or badge type
const WOWT = /-wow(-group)?-(card|button)$|^(custom:)?wow-badge$/;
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
  "consumption-wow-card": { label: "Consumption WOW", file: "consumption-wow-card.js", cat: "consumption" },
  "cover-wow-card": { label: "Cover WOW", file: "cover-wow-card.js", cat: "cover" },
  "cover-wow-group-card": { label: "Cover WOW Group", file: "cover-wow-card.js", cat: "cover" },
  "control-wow-card": { label: "Control WOW", file: "control-wow-card.js", cat: "control" },
  "alarm-wow-card": { label: "Alarm WOW", file: "alarm-wow-card.js", cat: "alarm" },
  "person-wow-card": { label: "Person WOW", file: "person-wow-card.js", cat: "person" },
  "light-wow-card": { label: "Light WOW", file: "light-wow-card.js", cat: "light" },
  "control-wow-button": { label: "Control WOW Button", file: "control-wow-card.js", cat: "control" },
  "scene-wow-card": { label: "Scene WOW", file: "light-wow-card.js", cat: "scene" },
  "safety-wow-card": { label: "Safety WOW", file: "safety-wow-card.js", cat: "safety" },
  "water-wow-card": { label: "Water WOW", file: "water-wow-card.js", cat: "water" },
  "meter-wow-card": { label: "Meter WOW", file: "meter-wow-card.js", cat: "meter" },
  "appliance-wow-card": { label: "Appliance WOW", file: "appliance-wow-card.js", cat: "energy" },
  "air-wow-card": { label: "Air WOW", file: "air-wow-card.js", cat: "climate" },
  "tank-wow-card": { label: "Tank WOW", file: "tank-wow-card.js", cat: "meter" },
  "room-wow-card": { label: "Room WOW", file: "room-wow-card.js", cat: "room" },
  "ev-wow-card": { label: "EV WOW", file: "ev-wow-card.js", cat: "ev" },
  "wow-badge": { label: "WOW Badge", file: "wow-badge.js", cat: "badge" },
};
// all categories are shown during review; chips let the user exclude categories
const CATS = {
  energy: { rgb: "255,194,61" },
  battery: { rgb: "74,222,128" },
  climate: { rgb: "255,122,61" },
  temp: { rgb: "56,189,248" },
  door: { rgb: "250,204,21" },
  weather: { rgb: "125,180,250" },
  consumption: { rgb: "255,176,32" },
  radar: { rgb: "52,211,153" },
  cover: { rgb: "245,158,11" },
  control: { rgb: "96,165,250" },
  alarm: { rgb: "239,68,68" },
  safety: { rgb: "248,113,113" },
  water: { rgb: "56,189,248" },
  meter: { rgb: "96,165,250" },
  person: { rgb: "45,212,191" },
  light: { rgb: "250,204,21" },
  scene: { rgb: "244,114,182" },
  room: { rgb: "167,139,250" },
  ev: { rgb: "45,212,191" },
  badge: { rgb: "125,211,252" },
};
/* categories values of earlier versions, accepted forever so existing configs keep working */
const CAT_ALIAS = { consumo: "consumption" }; // lang-allow
const catOf = (k) => CAT_ALIAS[k] || k;
/* ---------- UI strings (en · es · ca); shared ones live in wow-core.js ---------- */
const M_I18N = {
  en: {
    cat_energy: "Energy", cat_battery: "Battery", cat_climate: "Climate", cat_temp: "Temperature", cat_door: "Doors", cat_weather: "Weather", cat_consumption: "Consumption",
    cat_radar: "Radar", cat_cover: "Blinds", cat_control: "Controls", cat_alarm: "Alarm", cat_safety: "Smoke & gas", cat_water: "Water leaks", cat_meter: "Water & gas", cat_person: "People", cat_light: "Lights", cat_scene: "Scenes", cat_room: "Rooms", cat_badge: "Badges",
    src_entity: "Entity", src_gauge: "Gauge", src_tile: "Tile", src_thermostat: "Thermostat", src_forecast: "Weather forecast", src_button: "Button", src_entities: "Entities", src_glance: "Glance",
    src_m_climate: "Mushroom climate", src_m_thermostat: "Mushroom thermostat", src_m_template: "Mushroom template", src_m_cover: "Mushroom cover", src_filter: "Entity filter",
    src_alarm: "Alarm panel", src_m_alarm: "Mushroom alarm", src_m_person: "Mushroom person", src_light: "Light", src_m_light: "Mushroom light", src_energy: "Energy · {x}", src_area: "Area", note_area: "It finds the area's lights, presence, windows and climate by itself.", cat_ev: "Electric car", note_ev: "It finds the rest of the car and its charger by itself.", note_ev2: "This view already gets the car's card.", src_badge: "View badge", src_hbadge: "Heading badge", note_badge: "It draws what it shows, with its last day behind, and opens its history.",
    skip_missing: "Can't find {id} in Home Assistant. Has it been renamed or deleted?", why_device_bat: "Looks like a device battery, not the installation's",
    skip_energy: "Measures accumulated energy (kWh) and WOW cards use power (W)", why_temp: "Has no unit: the name suggests a temperature",
    why_opening: "Generic opening sensor: is it a door?", why_switch_light: "It's a switch: the name suggests a light",
    active_doors: "the open ones", active_windows: "the open ones", active_presence: "the ones detecting someone", active_water: "the ones detecting water", active_safety: "the ones alerting", active_lights: "the ones that are on",
    n_devices: { one: "{n} device", other: "{n} devices" }, n_entities: { one: "{n} entity", other: "{n} entities" }, n_people: { one: "{n} person", other: "{n} people" },
    n_windows: { one: "{n} window", other: "{n} windows" }, n_scenes: { one: "{n} scene", other: "{n} scenes" }, n_controls: { one: "{n} control", other: "{n} controls" },
    n_rows: { one: "{n} row", other: "{n} rows" }, n_cards: { one: "{n} card", other: "{n} cards" }, n_dash: { one: "{n} dashboard", other: "{n} dashboards" },
    n_changed: { one: "{n} card changed", other: "{n} cards changed" }, n_skipped: { one: "{n} dashboard skipped", other: "{n} dashboards skipped" },
    rows_value: { one: "{n} row shows its value, as now", other: "{n} rows show their value, as now" },
    note_filter: "It filtered by “{s}”: Radar shows {w}", note_mixed: "Mixes types: it stays in custom mode, check the states",
    skip_mixed_types: "Filters entities of different types: replace it by hand with Radar WOW (custom mode)", skip_fixed_filters: "Mixes a fixed list with filters: replace it by hand",
    skip_filters: "Uses filters I can't translate: replace it by hand with Radar WOW or Consumption WOW", note_auto: "It will find them on its own, just like the filter did",
    note_power: "Only those above 10 W are shown, sorted by usage", note_all: "All of them were shown before; Radar only shows {w}",
    lost: "Separators and section titles are removed", sep_removed: "separators are removed", and_more: "{a} and {n} more",
    note_bms: "Check each sensor is in its place", unk_sum: { one: "{n} entity I don't recognise", other: "{n} entities I don't recognise" }, unk_p: "They have no WOW card yet, or I can't tell what they are. Tell us and a coming version may convert them. The summary only says what kind each one is (integration, class and unit): never names, rooms or values.", unk_more: { one: "and {n} more kind", other: "and {n} more kinds" }, unk_show: "See the summary", unk_copy: "Copy the summary", unk_issue: "Tell us on GitHub", unk_ok: "Summary copied. Paste it in the issue if it isn't there.", note_bms_dev: "Every field of {d}, {n} sensors: more than the card had", bms_sensors: "BMS sensors", skip_flow: "Can't find its power sensors", energy_flow: "Energy flow",
    note_flow: "Check the battery and grid direction", skip_native: "Uses data from HA's Energy dashboard (kWh): no direct equivalent",
    skip_inverter: "Has its own inverter setup: replace it by hand with Energy Flow WOW", skip_mix: "Mixes {x} without a WOW card: replace it by hand so they aren't lost",
    note_tpl: "It was a template: check it shows the same", view_n: "View {n}",
    loading: "Loading…", intro: "Replace the cards on your dashboards with WOW cards, with a backup and undo.",
    need_admin: "Changing dashboards requires an administrator. You can search and see what would change.",
    scan_btn: "Find cards on my dashboards", safe: "Nothing changes until you confirm", searching: "Searching…", applying: "Applying the changes…",
    done_t: "Done", nothing_changed: "Nothing was changed", in_dash: "{a} on {b}",
    done_p: "Open each dashboard to see them. If a dashboard was already open, reload it.<br>The backup is saved in your Home Assistant user.",
    open: "Open", undo: "Undo", back: "Back", review_sub: "Choose what to change. Tap a row to see how it will look.", reviewed: "Reviewed",
    none_b: "No cards to change", none_p: "Your dashboards already use WOW cards or have no cards with an equivalent.", none_p2: " The ones to change by hand are listed below.",
    group_by: "Group by", g_dash: "Dashboard", g_view: "View",
    missing_note: "Some cards need {f} (or <b>wow-cards.js</b>, which brings them all) loaded in Settings → Dashboards → Resources. Until then they can't be selected.",
    skips_sum: "{x} that can't be changed automatically", dash_q: "Dashboard “{d}”", cancel: "Cancel", change: "Change", change_n: "Change {n}",
    pick_all: "Select all in {g}", fold_g: "Collapse or expand {g}", copy_yaml: "Copy YAML", include: "Include", must_install: "{f} needs installing",
    prev_hist: "Earlier changes", undone: " · undone {w}", dl_title: "Download the backup", undoing: "Undoing…",
    conflict: "You changed {d} after the migration. If you undo, those changes are lost.", undo_anyway: "Undo anyway", when: "{d} at {t}", other: "Other",
    sum_sel: "<b>{c}</b> on {d}<br>A backup is saved first", pick_one: "Pick at least one card", read_only: "read only", n_of: "{n} of {m}",
    clear_all: "Clear all", mark_safe: "Select the safe ones", expand_all: "Expand all", collapse_all: "Collapse all",
    now_l: "Now", with_wow: "With WOW", live: "Both with your current data, live.",
    not_loaded: "The current card ({t}) isn't loaded on this dashboard, so I can't show it.", cant_show: "I can't show the current card here. It's in “{l}”.", its_dash: "its dashboard",
    load_res: "Load {f} (or <b>wow-cards.js</b>) as a resource to see it.", no_preview: "Can't preview: {e}",
    finding: "Finding your dashboards…", err_list: "Couldn't read the list of dashboards. Do you have administrator rights?", overview: "Overview",
    reading: "Reading “{d}”… {i} of {n}", why_auto: "Home Assistant generates it automatically", why_read: "Couldn't be read", why_strategy: "An automatic strategy generates it",
    saving: "Saving the backup…", p_read: "“{d}”: couldn't be read", p_changed: "“{d}” changed while you were reviewing: search again",
    err_backup: "I couldn't save the backup, so I haven't touched anything. Try again.", changing: "Changing “{d}”…",
    p_admin: "“{d}”: administrator rights needed", p_save: "“{d}”: couldn't be saved", restore_fail: "I couldn't restore {d}. The backup is still saved.",
    restored: "Done: {x} back as they were.", file: "dashboards-backup", yaml_ok: "YAML of “{d}” copied. Paste it into its file.",
    copy_fail: "Couldn't copy. Try from a desktop browser.", quoted: "“{d}”",
    l_title: "Title", l_group_by: "Group the review by", l_dashboards: "Only search these dashboards", l_categories: "Selected when reviewing", l_size: "Width", l_max_height: "Maximum list height",
    h_group_by: "By view separates each tab at the top of the dashboard. You can also change it on the card itself.", h_dashboards: "If you pick none, it searches all of them.",
    h_categories: "The others are shown too, but unselected. Uncertain ones are never selected automatically.", h_size: "On sections dashboards you can also adjust it in the Layout tab.",
    h_max_height: "With many cards, the list scrolls inside. 0 = no limit.",
    o_view_tabs: "View (tabs at the top)", overview_main: "Overview (main dashboard)", size_look: "Size and appearance", o_full: "Full width · 12 columns", o_half: "Half width · 6 columns",
    card_desc: "Replace dashboard cards with WOW cards, with preview, backup and undo.",
  },
  es: {
    cat_energy: "Energía", cat_battery: "Batería", cat_climate: "Climatización", cat_temp: "Temperatura", cat_door: "Puertas", cat_weather: "Tiempo", cat_consumption: "Consumos",
    cat_radar: "Radar", cat_cover: "Persianas", cat_control: "Controles", cat_alarm: "Alarma", cat_safety: "Humo y gas", cat_water: "Fugas de agua", cat_meter: "Agua y gas", cat_person: "Personas", cat_light: "Luces", cat_scene: "Escenas", cat_room: "Habitaciones", cat_badge: "Insignias",
    src_entity: "Entidad", src_gauge: "Indicador", src_tile: "Mosaico", src_thermostat: "Termostato", src_forecast: "Tiempo", src_button: "Botón", src_entities: "Entidades", src_glance: "Vistazo",
    src_m_climate: "Mushroom clima", src_m_thermostat: "Mushroom termostato", src_m_template: "Mushroom plantilla", src_m_cover: "Mushroom persiana", src_filter: "Filtro de entidades",
    src_alarm: "Panel de alarma", src_m_alarm: "Mushroom alarma", src_m_person: "Mushroom persona", src_light: "Luz", src_m_light: "Mushroom luz", src_energy: "Energía · {x}", src_area: "Área", note_area: "Encuentra sola las luces, la presencia, las ventanas y el clima del área.", cat_ev: "Coche eléctrico", note_ev: "Encuentra sola el resto del coche y su cargador.", note_ev2: "Esta vista ya tendrá la tarjeta del coche.", src_badge: "Insignia de la vista", src_hbadge: "Insignia del título", note_badge: "Dibuja lo que muestra, con su último día detrás, y abre su historia.",
    skip_missing: "No encuentro {id} en Home Assistant. ¿La has renombrado o borrado?", why_device_bat: "Parece la batería de un aparato, no la de la instalación",
    skip_energy: "Mide energía acumulada (kWh) y las tarjetas WOW usan potencia (W)", why_temp: "No tiene unidad: por el nombre parece una temperatura",
    why_opening: "Sensor de apertura genérico: ¿es una puerta?", why_switch_light: "Es un interruptor: por el nombre parece una luz",
    active_doors: "las abiertas", active_windows: "las abiertas", active_presence: "las que detectan a alguien", active_water: "las que detectan agua", active_safety: "los que avisan", active_lights: "las encendidas",
    n_devices: { one: "{n} aparato", other: "{n} aparatos" }, n_entities: { one: "{n} entidad", other: "{n} entidades" }, n_people: { one: "{n} persona", other: "{n} personas" },
    n_windows: { one: "{n} ventana", other: "{n} ventanas" }, n_scenes: { one: "{n} escena", other: "{n} escenas" }, n_controls: { one: "{n} control", other: "{n} controles" },
    n_rows: { one: "{n} fila", other: "{n} filas" }, n_cards: { one: "{n} tarjeta", other: "{n} tarjetas" }, n_dash: { one: "{n} panel", other: "{n} paneles" },
    n_changed: { one: "{n} tarjeta cambiada", other: "{n} tarjetas cambiadas" }, n_skipped: { one: "{n} panel omitido", other: "{n} paneles omitidos" },
    rows_value: { one: "{n} fila enseña su valor, como ahora", other: "{n} filas enseñan su valor, como ahora" },
    note_filter: "Filtraba por «{s}»: Radar enseña {w}", note_mixed: "Mezcla tipos: queda en modo personalizado, revisa los estados",
    skip_mixed_types: "Filtra entidades de tipos distintos: cámbiala a mano por Radar WOW (modo personalizado)", skip_fixed_filters: "Mezcla una lista fija con filtros: cámbiala a mano",
    skip_filters: "Usa filtros que no sé traducir: cámbiala a mano por Radar WOW o Consumption WOW", note_auto: "Las buscará sola, igual que hacía el filtro",
    note_power: "Solo se ven los que pasan de 10 W, ordenados por consumo", note_all: "Antes salían todas; Radar solo enseña {w}",
    lost: "Se quitan los separadores y títulos de sección", sep_removed: "se quitan los separadores", and_more: "{a} y {n} más",
    note_bms: "Revisa que cada sensor esté en su sitio", unk_sum: { one: "{n} entidad que no reconozco", other: "{n} entidades que no reconozco" }, unk_p: "Aún no tienen tarjeta WOW, o no sé qué son. Si nos lo cuentas, una próxima versión podrá convertirlas. El resumen solo dice de qué tipo es cada una (integración, clase y unidad): nunca nombres, habitaciones ni valores.", unk_more: { one: "y {n} tipo más", other: "y {n} tipos más" }, unk_show: "Ver el resumen", unk_copy: "Copiar el resumen", unk_issue: "Contárnoslo en GitHub", unk_ok: "Resumen copiado. Pégalo en el issue si no aparece.", note_bms_dev: "Todos los campos de {d}, {n} sensores: más de los que tenía la tarjeta", bms_sensors: "Sensores del BMS", skip_flow: "No encuentro sus sensores de potencia", energy_flow: "Flujo de energía",
    note_flow: "Revisa el sentido de batería y red", skip_native: "Usa los datos del panel de Energía de HA (kWh): no tiene equivalente directo",
    skip_inverter: "Tiene una configuración propia del inversor: cámbiala a mano por Energy Flow WOW", skip_mix: "Mezcla {x} sin tarjeta WOW: cámbiala a mano para no perderlas",
    note_tpl: "Era una plantilla: comprueba que enseña lo mismo", view_n: "Vista {n}",
    loading: "Cargando…", intro: "Cambia las tarjetas de tus paneles por tarjetas WOW, con copia y deshacer.",
    need_admin: "Para cambiar paneles hace falta un usuario administrador. Puedes buscar y ver qué cambiaría.",
    scan_btn: "Buscar tarjetas en mis paneles", safe: "No cambia nada hasta que tú lo confirmes", searching: "Buscando…", applying: "Aplicando los cambios…",
    done_t: "Listo", nothing_changed: "No se ha cambiado nada", in_dash: "{a} en {b}",
    done_p: "Abre cada panel para verlas. Si un panel ya estaba abierto, recárgalo.<br>La copia está guardada en tu usuario de Home Assistant.",
    open: "Abrir", undo: "Deshacer", back: "Volver", review_sub: "Elige qué cambiar. Toca una fila para ver cómo quedará.", reviewed: "Revisado",
    none_b: "No hay tarjetas que cambiar", none_p: "Tus paneles ya usan tarjetas WOW o no tienen tarjetas con equivalente.", none_p2: " Abajo tienes las que habría que cambiar a mano.",
    group_by: "Agrupar por", g_dash: "Panel", g_view: "Vista",
    missing_note: "Para algunas tarjetas falta cargar {f} (o <b>wow-cards.js</b>, que las trae todas) en Ajustes → Paneles → Recursos. Hasta entonces no se pueden elegir.",
    skips_sum: "{x} que no se pueden cambiar solas", dash_q: "Panel «{d}»", cancel: "Cancelar", change: "Cambiar", change_n: "Cambiar {n}",
    pick_all: "Elegir todas las de {g}", fold_g: "Plegar o desplegar {g}", copy_yaml: "Copiar YAML", include: "Incluir", must_install: "falta instalar {f}",
    prev_hist: "Cambios anteriores", undone: " · deshecho {w}", dl_title: "Descargar la copia", undoing: "Deshaciendo…",
    conflict: "Has cambiado {d} después de la migración. Si deshaces, esos cambios se pierden.", undo_anyway: "Deshacer igualmente", when: "{d} a las {t}", other: "Otras",
    sum_sel: "<b>{c}</b> en {d}<br>Antes se guarda una copia", pick_one: "Elige al menos una tarjeta", read_only: "solo lectura", n_of: "{n} de {m}",
    clear_all: "Quitar todas", mark_safe: "Marcar las seguras", expand_all: "Desplegar todo", collapse_all: "Plegar todo",
    now_l: "Ahora", with_wow: "Con WOW", live: "Los dos con tus datos de ahora, en vivo.",
    not_loaded: "La tarjeta actual ({t}) no está cargada en este panel, así que no la puedo enseñar.", cant_show: "No puedo enseñar la tarjeta actual aquí. Está en «{l}».", its_dash: "su panel",
    load_res: "Carga {f} (o <b>wow-cards.js</b>) como recurso para verla.", no_preview: "No se puede previsualizar: {e}",
    finding: "Buscando tus paneles…", err_list: "No he podido leer la lista de paneles. ¿Tienes permisos de administrador?", overview: "Resumen",
    reading: "Leyendo «{d}»… {i} de {n}", why_auto: "Lo genera Home Assistant automáticamente", why_read: "No se ha podido leer", why_strategy: "Lo genera una estrategia automática",
    saving: "Guardando la copia…", p_read: "«{d}»: no se ha podido leer", p_changed: "«{d}» ha cambiado mientras revisabas: vuelve a buscar",
    err_backup: "No he podido guardar la copia de seguridad, así que no he tocado nada. Inténtalo de nuevo.", changing: "Cambiando «{d}»…",
    p_admin: "«{d}»: hace falta ser administrador", p_save: "«{d}»: no se ha podido guardar", restore_fail: "No he podido restaurar {d}. La copia sigue guardada.",
    restored: "Hecho: {x} como estaban.", file: "copia-paneles", yaml_ok: "YAML de «{d}» copiado. Pégalo en su archivo.",
    copy_fail: "No he podido copiar. Prueba desde el navegador del ordenador.", quoted: "«{d}»",
    l_title: "Título", l_group_by: "Agrupar la revisión por", l_dashboards: "Buscar solo en estos paneles", l_categories: "Marcadas al revisar", l_size: "Ancho", l_max_height: "Alto máximo de la lista",
    h_group_by: "Por vista separa cada pestaña de arriba del panel. Puedes cambiarlo también en la propia tarjeta.", h_dashboards: "Si no eliges ninguno, busca en todos.",
    h_categories: "Las demás también se ven, pero sin marcar. Las dudosas nunca se marcan solas.", h_size: "En los paneles de secciones también puedes ajustarlo en la pestaña Diseño.",
    h_max_height: "Con muchas tarjetas, la lista se desplaza dentro. 0 = sin límite.",
    o_view_tabs: "Vista (pestañas de arriba)", overview_main: "Resumen (panel principal)", size_look: "Tamaño y aspecto", o_full: "Ancho completo · 12 columnas", o_half: "Media anchura · 6 columnas",
    card_desc: "Cambia las tarjetas de tus paneles por tarjetas WOW, con vista previa, copia y deshacer.",
  },
  ca: {
    cat_energy: "Energia", cat_battery: "Bateria", cat_climate: "Climatització", cat_temp: "Temperatura", cat_door: "Portes", cat_weather: "Temps", cat_consumption: "Consums",
    cat_radar: "Radar", cat_cover: "Persianes", cat_control: "Controls", cat_alarm: "Alarma", cat_safety: "Fum i gas", cat_water: "Fuites d'aigua", cat_meter: "Aigua i gas", cat_person: "Persones", cat_light: "Llums", cat_scene: "Escenes", cat_room: "Habitacions", cat_badge: "Insígnies",
    src_entity: "Entitat", src_gauge: "Indicador", src_tile: "Mosaic", src_thermostat: "Termòstat", src_forecast: "Temps", src_button: "Botó", src_entities: "Entitats", src_glance: "Cop d'ull",
    src_m_climate: "Mushroom clima", src_m_thermostat: "Mushroom termòstat", src_m_template: "Mushroom plantilla", src_m_cover: "Mushroom persiana", src_filter: "Filtre d'entitats",
    src_alarm: "Tauler d'alarma", src_m_alarm: "Mushroom alarma", src_m_person: "Mushroom persona", src_light: "Llum", src_m_light: "Mushroom llum", src_energy: "Energia · {x}", src_area: "Àrea", note_area: "Troba sola els llums, la presència, les finestres i el clima de l'àrea.", cat_ev: "Cotxe elèctric", note_ev: "Troba sola la resta del cotxe i el seu carregador.", note_ev2: "Aquesta vista ja tindrà la targeta del cotxe.", src_badge: "Insígnia de la vista", src_hbadge: "Insígnia del títol", note_badge: "Dibuixa el que mostra, amb el seu últim dia darrere, i obre la seva història.",
    skip_missing: "No trobo {id} a Home Assistant. L'has reanomenada o esborrada?", why_device_bat: "Sembla la bateria d'un aparell, no la de la instal·lació",
    skip_energy: "Mesura energia acumulada (kWh) i les targetes WOW fan servir potència (W)", why_temp: "No té unitat: pel nom sembla una temperatura",
    why_opening: "Sensor d'obertura genèric: és una porta?", why_switch_light: "És un interruptor: pel nom sembla un llum",
    active_doors: "les obertes", active_windows: "les obertes", active_presence: "les que detecten algú", active_water: "les que detecten aigua", active_safety: "els que avisen", active_lights: "les enceses",
    n_devices: { one: "{n} aparell", other: "{n} aparells" }, n_entities: { one: "{n} entitat", other: "{n} entitats" }, n_people: { one: "{n} persona", other: "{n} persones" },
    n_windows: { one: "{n} finestra", other: "{n} finestres" }, n_scenes: { one: "{n} escena", other: "{n} escenes" }, n_controls: { one: "{n} control", other: "{n} controls" },
    n_rows: { one: "{n} fila", other: "{n} files" }, n_cards: { one: "{n} targeta", other: "{n} targetes" }, n_dash: { one: "{n} tauler", other: "{n} taulers" },
    n_changed: { one: "{n} targeta canviada", other: "{n} targetes canviades" }, n_skipped: { one: "{n} tauler omès", other: "{n} taulers omesos" },
    rows_value: { one: "{n} fila mostra el seu valor, com ara", other: "{n} files mostren el seu valor, com ara" },
    note_filter: "Filtrava per «{s}»: Radar mostra {w}", note_mixed: "Barreja tipus: queda en mode personalitzat, revisa els estats",
    skip_mixed_types: "Filtra entitats de tipus diferents: canvia-la a mà per Radar WOW (mode personalitzat)", skip_fixed_filters: "Barreja una llista fixa amb filtres: canvia-la a mà",
    skip_filters: "Fa servir filtres que no sé traduir: canvia-la a mà per Radar WOW o Consumption WOW", note_auto: "Les buscarà sola, igual que feia el filtre",
    note_power: "Només es veuen els que passen de 10 W, ordenats per consum", note_all: "Abans sortien totes; Radar només mostra {w}",
    lost: "Es treuen els separadors i els títols de secció", sep_removed: "es treuen els separadors", and_more: "{a} i {n} més",
    note_bms: "Revisa que cada sensor sigui al seu lloc", unk_sum: { one: "{n} entitat que no reconec", other: "{n} entitats que no reconec" }, unk_p: "Encara no tenen targeta WOW, o no sé què són. Si ens ho expliques, una propera versió les podrà convertir. El resum només diu de quin tipus és cadascuna (integració, classe i unitat): mai noms, habitacions ni valors.", unk_more: { one: "i {n} tipus més", other: "i {n} tipus més" }, unk_show: "Mostra el resum", unk_copy: "Copia el resum", unk_issue: "Explica-ho a GitHub", unk_ok: "Resum copiat. Enganxa'l a l'issue si no hi apareix.", note_bms_dev: "Tots els camps de {d}, {n} sensors: més dels que tenia la targeta", bms_sensors: "Sensors del BMS", skip_flow: "No trobo els seus sensors de potència", energy_flow: "Flux d'energia",
    note_flow: "Revisa el sentit de la bateria i la xarxa", skip_native: "Fa servir les dades del tauler d'Energia d'HA (kWh): no té equivalent directe",
    skip_inverter: "Té una configuració pròpia de l'inversor: canvia-la a mà per Energy Flow WOW", skip_mix: "Barreja {x} sense targeta WOW: canvia-la a mà per no perdre-les",
    note_tpl: "Era una plantilla: comprova que mostra el mateix", view_n: "Vista {n}",
    loading: "Carregant…", intro: "Canvia les targetes dels teus taulers per targetes WOW, amb còpia i desfer.",
    need_admin: "Per canviar taulers cal un usuari administrador. Pots cercar i veure què canviaria.",
    scan_btn: "Cerca targetes als meus taulers", safe: "No canvia res fins que tu ho confirmis", searching: "Cercant…", applying: "Aplicant els canvis…",
    done_t: "Fet", nothing_changed: "No s'ha canviat res", in_dash: "{a} a {b}",
    done_p: "Obre cada tauler per veure-les. Si un tauler ja estava obert, torna'l a carregar.<br>La còpia està desada al teu usuari de Home Assistant.",
    open: "Obre", undo: "Desfés", back: "Torna", review_sub: "Tria què canviar. Toca una fila per veure com quedarà.", reviewed: "Revisat",
    none_b: "No hi ha targetes per canviar", none_p: "Els teus taulers ja fan servir targetes WOW o no tenen targetes amb equivalent.", none_p2: " A sota tens les que caldria canviar a mà.",
    group_by: "Agrupa per", g_dash: "Tauler", g_view: "Vista",
    missing_note: "A algunes targetes els falta carregar {f} (o <b>wow-cards.js</b>, que les porta totes) a Configuració → Taulers → Recursos. Fins aleshores no es poden triar.",
    skips_sum: "{x} que no es poden canviar soles", dash_q: "Tauler «{d}»", cancel: "Cancel·la", change: "Canvia", change_n: "Canvia'n {n}",
    pick_all: "Tria totes les de {g}", fold_g: "Plega o desplega {g}", copy_yaml: "Copia el YAML", include: "Inclou", must_install: "cal instal·lar {f}",
    prev_hist: "Canvis anteriors", undone: " · desfet {w}", dl_title: "Baixa la còpia", undoing: "Desfent…",
    conflict: "Has canviat {d} després de la migració. Si desfàs, aquests canvis es perden.", undo_anyway: "Desfés igualment", when: "{d} a les {t}", other: "Altres",
    sum_sel: "<b>{c}</b> a {d}<br>Abans es desa una còpia", pick_one: "Tria almenys una targeta", read_only: "només lectura", n_of: "{n} de {m}",
    clear_all: "Treu-les totes", mark_safe: "Marca les segures", expand_all: "Desplega-ho tot", collapse_all: "Plega-ho tot",
    now_l: "Ara", with_wow: "Amb WOW", live: "Totes dues amb les teves dades d'ara, en directe.",
    not_loaded: "La targeta actual ({t}) no està carregada en aquest tauler, així que no la puc mostrar.", cant_show: "No puc mostrar la targeta actual aquí. És a «{l}».", its_dash: "el seu tauler",
    load_res: "Carrega {f} (o <b>wow-cards.js</b>) com a recurs per veure-la.", no_preview: "No es pot previsualitzar: {e}",
    finding: "Cercant els teus taulers…", err_list: "No he pogut llegir la llista de taulers. Tens permisos d'administrador?", overview: "Resum",
    reading: "Llegint «{d}»… {i} de {n}", why_auto: "El genera Home Assistant automàticament", why_read: "No s'ha pogut llegir", why_strategy: "El genera una estratègia automàtica",
    saving: "Desant la còpia…", p_read: "«{d}»: no s'ha pogut llegir", p_changed: "«{d}» ha canviat mentre revisaves: torna a cercar",
    err_backup: "No he pogut desar la còpia de seguretat, així que no he tocat res. Torna-ho a provar.", changing: "Canviant «{d}»…",
    p_admin: "«{d}»: cal ser administrador", p_save: "«{d}»: no s'ha pogut desar", restore_fail: "No he pogut restaurar {d}. La còpia continua desada.",
    restored: "Fet: {x} com estaven.", file: "copia-taulers", yaml_ok: "YAML de «{d}» copiat. Enganxa'l al seu fitxer.",
    copy_fail: "No he pogut copiar. Prova-ho des del navegador de l'ordinador.", quoted: "«{d}»",
    l_title: "Títol", l_group_by: "Agrupa la revisió per", l_dashboards: "Cerca només en aquests taulers", l_categories: "Marcades en revisar", l_size: "Amplada", l_max_height: "Alçada màxima de la llista",
    h_group_by: "Per vista separa cada pestanya de dalt del tauler. També ho pots canviar a la mateixa targeta.", h_dashboards: "Si no en tries cap, cerca a tots.",
    h_categories: "Les altres també es veuen, però sense marcar. Les dubtoses mai no es marquen soles.", h_size: "Als taulers de seccions també ho pots ajustar a la pestanya Disseny.",
    h_max_height: "Amb moltes targetes, la llista es desplaça per dins. 0 = sense límit.",
    o_view_tabs: "Vista (pestanyes de dalt)", overview_main: "Resum (tauler principal)", size_look: "Mida i aspecte", o_full: "Amplada completa · 12 columnes", o_half: "Mitja amplada · 6 columnes",
    card_desc: "Canvia les targetes dels teus taulers per targetes WOW, amb vista prèvia, còpia i desfer.",
  },
};
const T = (lg, k, v) => WI.t(M_I18N, lg, k, v);
/* Analysis texts are stored as { k, v } and translated when shown, so they follow language changes */
const M = (k, v) => ({ k, v });
const tx = (lg, x) => {
  if (x === null || x === undefined || x === "") return x;
  if (Array.isArray(x)) return x.map((y) => tx(lg, y)).filter(Boolean).join(" · ");
  if (typeof x !== "object") return String(x);
  const v = x.v && Object.fromEntries(Object.entries(x.v).map(([a, b]) => [a, b && typeof b === "object" ? tx(lg, b) : b]));
  return T(lg, x.k, v);
};
/* Source card names: Home Assistant's own cards are translated (src_<key>), add-on cards keep their name */
const SRC_K = {
  entity: "entity", gauge: "gauge", tile: "tile", thermostat: "thermostat", "weather-forecast": "forecast", button: "button", entities: "entities", glance: "glance",
  "custom:mushroom-climate-card": "m_climate", "custom:mushroom-thermostat-card": "m_thermostat", "custom:mushroom-template-card": "m_template", "custom:mushroom-cover-card": "m_cover",
  "entity-filter": "filter", "alarm-panel": "alarm", "custom:mushroom-alarm-control-panel-card": "m_alarm", "custom:mushroom-person-card": "m_person",
  light: "light", "custom:mushroom-light-card": "m_light", area: "area",
};
const SRC_L = {
  sensor: "Sensor", "custom:mushroom-entity-card": "Mushroom",
  "custom:mini-graph-card": "Mini graph", "custom:power-flow-card-plus": "Power Flow Card Plus", "custom:power-flow-card": "Power Flow Card",
  "custom:simple-thermostat": "Simple thermostat", "custom:better-thermostat-ui-card": "Better thermostat",
  "custom:weather-card": "Weather card", "custom:clock-weather-card": "Clock weather", "custom:hourly-weather": "Hourly weather", "custom:platinum-weather-card": "Platinum weather", "custom:weather-chart-card": "Weather chart",
  "custom:auto-entities": "Auto-entities", "custom:alarmo-card": "Alarmo card", "custom:timer-bar-card": "Timer bar",
  "custom:light-entity-card": "Light entity card", "custom:slider-button-card": "Slider button",
};
const srcOf = (t, dflt) => (SRC_K[t] ? M(`src_${SRC_K[t]}`) : SRC_L[t] || dflt);
const LIGHT_CARDS = ["light", "custom:mushroom-light-card", "custom:light-entity-card", "custom:slider-button-card"];
// weather cards that migrate to Weather WOW
const WEATHER_CARDS = ["weather-forecast", "custom:weather-card", "custom:clock-weather-card", "custom:hourly-weather", "custom:platinum-weather-card", "custom:weather-chart-card"];
const SINGLE = ["entity", "sensor", "gauge", "tile", "thermostat", "button", "custom:mushroom-entity-card", "custom:mushroom-climate-card", "custom:mushroom-thermostat-card", "custom:mushroom-template-card",
  "custom:mushroom-cover-card", "custom:simple-thermostat", "custom:better-thermostat-ui-card", ...WEATHER_CARDS,
  "alarm-panel", "custom:mushroom-alarm-control-panel-card", "custom:alarmo-card", "custom:mushroom-person-card", ...LIGHT_CARDS];
const MULTI = ["entities", "glance", "custom:timer-bar-card"];
const FLOW = ["custom:power-flow-card-plus", "custom:power-flow-card"];
const ENERGY_NATIVE = ["energy-distribution", "energy-usage-graph", "energy-solar-graph", "energy-sources-table", "energy-grid-neutrality-gauge", "energy-solar-consumed-gauge", "energy-self-sufficiency-gauge", "energy-carbon-consumed-gauge", "energy-devices-graph", "energy-devices-detail-graph"];
const OTHER_FLOW = ["custom:sunsynk-power-flow-card", "custom:tesla-style-solar-power-card", "custom:power-distribution-card"];
// domains that can map to a WOW card: a missing entity is reported rather than silently skipped
const WOW_DOMAINS = ["sensor", "climate", "water_heater", "weather", "binary_sensor", "cover"];

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const clone = (o) => JSON.parse(JSON.stringify(o));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ---------- entity -> WOW card mapping ---------- */
// "°C", "ºC" (ordinal sign), "° C", "C", "celsius", etc. all denote temperature
const isTempUnit = (u) => /^[°º]?[cf]$|^celsius$|^fahrenheit$/.test(u);
const looksTemp = (nm) => /temperat|temp(_|\b)|flow_temp|impulsi[oó]n|retorno/.test(nm) && !/trend|tendencia|count|error|n[uú]mero|contador|delta|diferencia/.test(nm);
// battery state of health, as integrations key it (translation_key) or users name it
const SOH_KEY = /(^|_)(soh|state_of_health|battery_health)(_|$)/;
const SOH_NAME = /\bsoh\b|_soh\b|state_of_health|estado_de_salud|salud/;
// a state-of-charge set-point (cut-off, reserve, target...) is a setting, not the battery's charge
const SOC_SETTING = /cut.?off|threshold|target|reserve|recovery|limit|sleep|generator_(start|stop)|start_soc|stop_soc|consigna|objetivo|l[ií]mite|reserva|corte/;
// integrations and brands of home batteries, inverters and BMS
const HOME_BAT = /soc\b|_soc|state_of_charge|estado_de_carga|victron|bms|inversor|inverter|powerwall|solax|growatt|huawei|fronius|sungrow|deye|pylon|byd|enphase|solaredge|\bsma\b|goodwe|sofar|indevolt|imeon|hypontech|autarco|bluetti|ecoflow|\bjk|daly|seplos|\bjbd|serialbattery/;
// the plug of an appliance that runs in cycles, by its name
const APPLIANCE = /dish|lavavaj|rentaplat|sp[üu]lmasch|vaatwas|dryer|secadora|assecadora|trockner|droger|wash|lavadora|rentadora|waschm|wasmach|\b(oven|horno|forn|backofen)\b/;
/* What Home Assistant's registries say about an entity: the integration (platform), its translation_key, which
 * does not change with the language or the name, and the device's maker and model. */
function regOf(hass, id) {
  const r = hass.entities?.[id] || {}, d = (r.device_id && hass.devices?.[r.device_id]) || {};
  return { platform: r.platform || "", key: r.translation_key || "", dev: `${d.manufacturer || ""} ${d.model || ""}`.toLowerCase() };
}
/* The electric cars: devices with a battery in % and a range or an odometer, as the EV card needs. { device id: its battery } */
let carsOf = { ents: null, by: {} };
function carBattery(hass, id) {
  const E = hass.entities || {};
  if (carsOf.ents !== E) {
    const D = {};
    for (const [e, r] of Object.entries(E)) {
      const a = hass.states[e]?.attributes, k = `${r.translation_key || ""} ${e}`.toLowerCase();
      if (!a || !r.device_id || !e.startsWith("sensor.")) continue;
      const d = (D[r.device_id] ??= {});
      if (a.device_class === "battery" && a.unit_of_measurement === "%" && !/usable|utiliz|nutzbar|bruikbaar/.test(k)) d.soc ??= e;
      if (a.device_class === "distance" && /range|autonom|reichweite|bereik|odomet|cuentakil|comptaquil|kilometerst/.test(k)) d.km = 1;
    }
    carsOf = { ents: E, by: Object.fromEntries(Object.entries(D).filter(([, d]) => d.soc && d.km).map(([k, d]) => [k, d.soc])) };
  }
  return carsOf.by[E[id]?.device_id] || null;
}
/* A list of the car's own entities -> one EV card. With its controls in it, it is asked first: the EV card only has the charging ones. */
function mapCar(hass, card, t) {
  const ids = (card.entities || []).map(entOf).filter((x) => typeof x === "string"), soc = ids.length > 1 && carBattery(hass, ids[0]);
  if (!soc || !ids.every((id) => carBattery(hass, id) === soc)) return null;
  const c = baseKeep({ ...card, name: card.title }, "ev-wow-card", { entity: soc });
  return { cards: [c], cat: "ev", low: !ids.every((id) => /^(binary_)?sensor\./.test(id)), note: M("note_ev"), from: srcOf(t, t.replace("custom:", "")), what: c.name || hass.devices?.[hass.entities[soc].device_id]?.name || soc };
}
function mapEntity(hass, id) {
  if (typeof id !== "string") return null;
  const dom = id.split(".")[0], st = hass.states[id];
  if (!st) return WOW_DOMAINS.includes(dom) ? { skip: M("skip_missing", { id }) } : null;
  const a = st.attributes || {}, dc = a.device_class;
  const u = String(a.unit_of_measurement || "").toLowerCase().replace(/\s+/g, "");
  const nm = `${id} ${a.friendly_name || ""}`.toLowerCase();
  const reg = regOf(hass, id);
  // when the integration says what the entity is (translation_key), the name is not needed to guess it
  const said = reg.key ? reg.key : nm;
  if (dom === "climate" || dom === "water_heater") return { type: "climate-wow-card" };
  if (dom === "weather") return { type: "weather-wow-card" };
  if (dom === "sensor") {
    if (dc === "water" || dc === "gas") return { type: "meter-wow-card" };
    // CO₂, particles, air quality index, VOC, NO₂ and ozone: the air card
    if (AIR_DC.includes(dc)) return { type: "air-wow-card" };
    // a tank's stored volume (a name alone is not enough: a tank's battery or signal sensors share it)
    if (dc === "volume_storage") return { type: "tank-wow-card" };
    // the power of a washing machine, dryer, dishwasher or oven plug: its cycles on the appliance card
    if ((dc === "power" || ["w", "kw"].includes(u)) && APPLIANCE.test(nm) && !/produc|return|export|generat/.test(said)) return { type: "appliance-wow-card" };
    if (dc === "power" || ["w", "kw", "mw"].includes(u)) return { type: "energy-wow-card" };
    // a temperature difference (device class temperature_delta) is not a temperature to show
    if (dc === "temperature" || (!dc && isTempUnit(u))) return { type: "temperature-wow-card" };
    // battery state of health (SOH): by the integration's key, or else by the name
    if ((SOH_KEY.test(reg.key) || (!reg.key && SOH_NAME.test(nm))) && (u === "%" || !u)) return { type: "battery-health-wow-card" };
    if (dc === "battery" || (u === "%" && /soc|state_of_charge|estado_de_carga|bater/.test(said) && !SOC_SETTING.test(said))) {
      // the car's own battery: a card of its own; in a list with other things it stays a battery
      if (carBattery(hass, id) === id) return { type: "ev-wow-card", why: M("note_ev"), single: true, multi: { type: "battery-wow-card", low: true, why: M("why_device_bat") } };
      const home = HOME_BAT.test(`${nm} ${reg.platform} ${reg.dev}`);
      return home ? { type: "battery-wow-card" } : { type: "battery-wow-card", low: true, why: M("why_device_bat") };
    }
    if (dc === "energy" || ["wh", "kwh", "mwh"].includes(u)) return { skip: M("skip_energy"), cat: "energy" };
    // no device class or unit, but the name suggests temperature and the value is a plausible number
    if (!dc && !u && !reg.key && looksTemp(nm)) {
      const v = Number(st.state);
      if (BAD_ST.includes(st.state) || (!isNaN(v) && v > -50 && v < 150)) return { type: "temperature-wow-card", low: true, why: M("why_temp") };
    }
    return null;
  }
  if (dom === "binary_sensor" && ["door", "garage_door", "opening"].includes(dc)) {
    const looks = /puerta|door|port[oó]n|garaj|corredera|cancela|barrera|verja|parking|parquing/.test(nm);
    return dc === "opening" && !looks ? { type: "door-wow-card", low: true, why: M("why_opening") } : { type: "door-wow-card" };
  }
  if (dom === "binary_sensor" && SAFE_DC.includes(dc)) return { type: "safety-wow-card" };
  if (dom === "binary_sensor" && dc === "moisture") return { type: "water-wow-card" };
  if (dom === "cover") return ["garage", "gate", "door"].includes(dc) ? { type: "door-wow-card" } : { type: "cover-wow-card" };
  if (dom === "alarm_control_panel") return { type: "alarm-wow-card" };
  if (dom === "light") return { type: "light-wow-card" };
  // a plug or switch whose name suggests it controls a light
  if ((dom === "switch" || dom === "input_boolean") && /\bluz\b|\bluces\b|light|l[aá]mpara|\bfoco|\btira\b|\bled\b|aplique|plaf[oó]n|farol|guirnalda/.test(nm)) return { type: "light-wow-card", low: true, why: M("why_switch_light") };
  if (dom === "person") return { type: "person-wow-card" };
  // standalone controls and scenes: single-entity cards only (lists use Control WOW or Scene WOW)
  if (dom === "scene") return { type: "scene-wow-card", single: true };
  if (["switch", "input_boolean", "script", "button", "input_button", "fan", "automation", "siren", "humidifier", "timer"].includes(dom)) return { type: "control-wow-button", single: true };
  return null;
}
const BAD_ST = ["unavailable", "unknown"];
const entOf = (row) => (typeof row === "string" ? row : row?.entity);

/* ---------- lists: Radar WOW and Consumption WOW ---------- */
const isPowerEnt = (hass, id) => {
  const st = hass.states[id];
  if (!st || !id.startsWith("sensor.")) return false;
  const u = String(st.attributes?.unit_of_measurement || "").toLowerCase();
  return st.attributes?.device_class === "power" || u === "w" || u === "kw";
};
// smoke, CO, gas and heat detectors go to Safety WOW and leak sensors to Water WOW: both find them by themselves
const SAFE_DC = ["smoke", "carbon_monoxide", "gas", "heat"];
const AIR_DC = ["carbon_dioxide", "pm25", "pm10", "pm1", "aqi", "volatile_organic_compounds", "volatile_organic_compounds_parts", "nitrogen_dioxide", "ozone"];
const OWN = { safety: "safety-wow-card", water: "water-wow-card" };
function radarKind(hass, id) {
  const st = hass.states[id];
  if (!st) return null;
  const dom = id.split(".")[0], dc = st.attributes?.device_class;
  if (dom === "light" && !Array.isArray(st.attributes?.entity_id)) return "lights";
  return dom === "binary_sensor" ? dcKind(dc) : null;
}
// the binary sensor's class -> Radar preset, or the card that has them all
function dcKind(dc) {
  if (["door", "garage_door", "opening"].includes(dc)) return "doors";
  if (dc === "window") return "windows";
  if (["occupancy", "presence", "motion"].includes(dc)) return "presence";
  if (dc === "moisture") return "water";
  return SAFE_DC.includes(dc) ? "safety" : null;
}
// "power" if every entity measures power; otherwise the Radar preset shared by all
function listKind(hass, ids) {
  if (!ids.length) return null;
  if (ids.every((id) => isPowerEnt(hass, id))) return "power";
  const k = ids.map((id) => radarKind(hass, id));
  return k[0] && k.every((x) => x === k[0]) ? k[0] : null;
}
const activeW = (kind) => M(`active_${kind}`);
const RADAR_ON = ["on", "open", "detected", "home"];
const rowEntry = (r) => (typeof r === "string" ? r : r?.name ? { entity: r.entity, name: r.name } : r?.entity);
const numOf = (v) => (v === null || v === undefined || v === "" || isNaN(Number(v)) ? null : Number(v));
/* Filter threshold from "> 10", state_filter {operator: ">", value: 10} or a numeric_state above condition */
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
  // Safety and Water WOW take only their sensors: no filters, they already leave out what is hidden
  if (OWN[kind]) extra = extra.entities ? { entities: extra.entities } : {};
  const out = kind === "power" ? { type: "custom:consumption-wow-card" } : OWN[kind] ? { type: `custom:${OWN[kind]}` } : { type: "custom:radar-wow-card", preset: kind };
  if (title && typeof title === "string") out.name = title;
  Object.assign(out, extra);
  if (card.visibility) out.visibility = card.visibility;
  if (card.view_layout) out.view_layout = card.view_layout;
  // lists grow with their content: keep the width, not the height
  if (card.grid_options?.columns !== undefined) out.grid_options = { columns: card.grid_options.columns };
  return out;
}
const catOfKind = (k) => (k === "power" ? "consumption" : OWN[k] ? k : "radar");
const areaIdByName = (hass, a) => {
  if (!a || typeof a !== "string") return null;
  if (hass.areas?.[a]) return a;
  const hit = Object.values(hass.areas || {}).find((x) => String(x.name || "").toLowerCase() === a.toLowerCase());
  return hit?.area_id || null;
};
/* auto-entities rule -> preset */
function ruleKind(r) {
  if (!r || typeof r !== "object" || r.or || r.and || r.not) return null;
  const a = r.attributes || {}, dc = a.device_class ?? r.device_class, dom = r.domain, u = String(a.unit_of_measurement || "").toLowerCase();
  const eid = String(r.entity_id || "").toLowerCase();
  if (dom === "light" || (!dom && /^light\./.test(eid))) return "lights";
  if (dc === "power" || u === "w" || u === "kw" || (/^sensor\./.test(eid) && /power|potencia/.test(eid))) return "power";
  return dcKind(dc);
}
const ruleThr = (r) => { const m = /^\s*>=?\s*(-?\d+(?:[.,]\d+)?)/.exec(String(r?.state ?? "")); return m ? Number(m[1].replace(",", ".")) : null; };

/* Entity filter, auto-entities and entity lists -> Radar WOW or Consumption WOW */
function mapList(hass, card, t) {
  const from = srcOf(t, t.replace("custom:", ""));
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
      return { cards: [listCard(kind, card, title, extra)], cat: "consumption", from, what: title || M("n_devices", { n: ids.length }) };
    }
    const sts = statesOf(card).map((x) => x.toLowerCase());
    if (kind) {
      const odd = sts.length && !sts.every((x) => RADAR_ON.includes(x));
      return { cards: [listCard(kind, card, title, extra)], cat: catOfKind(kind), low: !!odd, note: odd ? M("note_filter", { s: sts.join(", "), w: activeW(kind) }) : null, from, what: title || M("n_entities", { n: ids.length }) };
    }
    if (sts.length) return { cards: [listCard("custom", card, title, { ...extra, active_states: sts.join(", ") })], cat: "radar", low: true, note: M("note_mixed"), from, what: title || M("n_entities", { n: ids.length }) };
    return { skip: M("skip_mixed_types"), cat: "radar", from, what: title };
  }
  if (t === "custom:auto-entities") {
    const inc = [].concat(card.filter?.include || []), exc = [].concat(card.filter?.exclude || []);
    if (!inc.length || (card.entities || []).length) return { skip: M("skip_fixed_filters"), cat: "radar", from, what: title };
    const kinds = inc.map(ruleKind);
    if (kinds.some((k) => !k) || new Set(kinds).size > 1) return { skip: M("skip_filters"), cat: "radar", from, what: title };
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
    return { cards: [listCard(kind, card, title, extra)], cat: catOfKind(kind), from, what: title || M(kind === "power" ? "cat_consumption" : "cat_radar"), note: M("note_auto") };
  }
  // static list (entities or glance) with 3+ rows of the same kind
  const rows = (card.entities || []).filter((r) => typeof r === "string" || r?.entity);
  const ids = rows.map(entOf);
  // a list of detectors or leak sensors, however short, is one Safety or Water card
  const own = ids.length > 1 && hass.states[ids[0]] && radarKind(hass, ids[0]);
  if (OWN[own] && ids.every((id) => hass.states[id] && radarKind(hass, id) === own)) {
    return { cards: [listCard(own, card, title, { entities: rows.map(rowEntry) })], cat: own, from, what: title || M("n_entities", { n: ids.length }) };
  }
  if (ids.length < 3 || !ids.every((id) => hass.states[id])) return null;
  const kind = listKind(hass, ids);
  if (!kind) return null;
  const extra = { entities: rows.map(rowEntry) };
  if (kind === "power") return { cards: [listCard(kind, card, title, extra)], cat: "consumption", from, what: title || M("n_devices", { n: ids.length }), note: M("note_power") };
  return { cards: [listCard(kind, card, title, extra)], cat: catOfKind(kind), low: true, note: M("note_all", { w: activeW(kind) }), from, what: title || M("n_entities", { n: ids.length }) };
}

/* Homogeneous lists -> Person WOW, Cover WOW (group) or Control WOW */
const CONTROL_DOMS = ["input_boolean", "switch", "light", "fan", "automation", "siren", "humidifier", "button", "input_button", "scene", "script", "timer"];
const isControl = (hass, id) => { const d = id.split(".")[0]; return CONTROL_DOMS.includes(d) || (d === "sensor" && hass.states[id]?.attributes?.device_class === "timestamp"); };
const isGate = (hass, id) => ["garage", "gate", "door"].includes(hass.states[id]?.attributes?.device_class);
const rowFull = (r) => { if (typeof r === "string") return r; const o = { entity: r.entity }; if (r.name) o.name = r.name; if (typeof r.icon === "string") o.icon = r.icon; return Object.keys(o).length > 1 ? o : r.entity; };
function mapGroup(hass, card, t) {
  const all = card.entities || [], rows = all.filter((r) => typeof r === "string" || r?.entity);
  const ids = rows.map(entOf);
  if (!ids.length || !ids.every((id) => typeof id === "string" && hass.states[id])) return null;
  const from = srcOf(t, t.replace("custom:", "")), title = typeof card.title === "string" ? card.title : null, extraRows = all.length - rows.length;
  const keep = (c) => {
    if (card.visibility) c.visibility = card.visibility;
    if (card.view_layout) c.view_layout = card.view_layout;
    if (card.grid_options?.columns !== undefined) c.grid_options = { columns: card.grid_options.columns };
    return c;
  };
  const lost = extraRows ? M("lost") : null;
  const doms = ids.map((id) => id.split(".")[0]);
  if (doms.every((d) => d === "person")) {
    const c = keep({ type: "custom:person-wow-card", entities: rows.map(rowFull) });
    if (title !== null) c.title = title;
    return { cards: [c], cat: "person", low: !!extraRows, note: lost, from, what: title || M("n_people", { n: ids.length }) };
  }
  if (ids.length >= 2 && doms.every((d) => d === "cover") && !ids.some((id) => isGate(hass, id))) {
    const c = keep({ type: "custom:cover-wow-group-card", entities: rows.map(rowFull) });
    if (title) c.name = title;
    return { cards: [c], cat: "cover", low: !!extraRows, note: lost, from, what: title || M("n_windows", { n: ids.length }) };
  }
  if (ids.length >= 2 && doms.every((d) => d === "scene")) {
    const c = keep({ type: "custom:scene-wow-card", entities: rows.map((r) => (typeof r === "string" ? r : r.name ? { entity: r.entity, name: r.name } : r.entity)) });
    if (title) c.name = title;
    return { cards: [c], cat: "scene", low: !!extraRows, note: lost, from, what: title || M("n_scenes", { n: ids.length }) };
  }
  if (ids.every((id) => isControl(hass, id))) {
    const c = keep({ type: "custom:control-wow-card", entities: rows.map(rowFull) });
    if (title) c.title = title;
    return { cards: [c], cat: "control", low: !!extraRows, note: lost, from, what: title || (ids.length === 1 ? rows[0]?.name || hass.states[ids[0]]?.attributes?.friendly_name || ids[0] : M("n_controls", { n: ids.length })) };
  }
  return null;
}
/* List mixing controls with other entities (sensors, etc.) -> Control WOW keeping every row:
   controls stay actionable and the rest show their value, as in the entities card */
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
  if (others) notes.push(M("rows_value", { n: others }));
  if (extraRows) notes.push(M("sep_removed"));
  const first = (typeof rows[0] === "object" && rows[0].name) || hass.states[ids[0]]?.attributes?.friendly_name || ids[0];
  return { cards: [c], cat: "control", low: !!extraRows, note: notes.length ? notes : null, from: srcOf(t, t.replace("custom:", "")), what: card.title || (ids.length > 1 ? M("and_more", { a: first, n: ids.length - 1 }) : first) };
}
const ALARM_MODES = { arm_away: "away", arm_home: "home", arm_night: "night", arm_vacation: "vacation", arm_custom_bypass: "custom" };

/* List of BMS sensors -> a single Battery Health WOW */
function bmsField(hass, id) {
  const st = hass.states[id];
  if (!st || !id.startsWith("sensor.")) return null;
  // the integration's key first: it says what the sensor is in any language and under any name
  const nm = `${regOf(hass, id).key} ${id} ${st.attributes?.friendly_name || ""}`.toLowerCase(), u = String(st.attributes?.unit_of_measurement || "").toLowerCase();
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
  // sensors of one battery (a device with a BMS): the card gets every field the battery has, not only these rows
  const B = globalThis.__wowBms, ids = rows.map(entOf), dev = B && B.deviceOf(hass, ids[0]);
  if (dev && ids.every((id) => hass.entities?.[id]?.device_id === dev.id || B.fieldOf(hass, id))) {
    const c = { type: "custom:battery-health-wow-card", ...dev.cfg };
    if (card.title) c.name = card.title;
    if (card.visibility) c.visibility = card.visibility;
    if (card.view_layout) c.view_layout = card.view_layout;
    // the integration's keys make it certain; object ids alone are asked about
    return { cards: [c], cat: "battery", low: !dev.keys, note: M("note_bms_dev", { d: dev.name, n: dev.n }), from: srcOf(t, t), what: card.title || dev.name };
  }
  const f = rows.map((r) => bmsField(hass, entOf(r)));
  if (f.some((x) => !x) || new Set(f).size !== f.length || !f.some((x) => /soh|cell_voltage|cell_temp_max/.test(x))) return null;
  const c = { type: "custom:battery-health-wow-card" };
  rows.forEach((r, i) => { c[f[i]] = entOf(r); });
  if (card.title) c.name = card.title;
  if (card.visibility) c.visibility = card.visibility;
  if (card.view_layout) c.view_layout = card.view_layout;
  return { cards: [c], cat: "battery", low: true, note: M("note_bms"), from: srcOf(t, t), what: card.title || M("bms_sensors") };
}

function baseKeep(card, target, extra = {}) {
  const c = { type: `custom:${target}`, ...extra };
  if (card.name && typeof card.name === "string") c.name = card.name;
  if (card.visibility) c.visibility = card.visibility;
  if (card.view_layout) c.view_layout = card.view_layout;
  const g = card.grid_options;
  // keep the original size if the WOW card fits in it; otherwise use the WOW card's own size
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
  // power-flow-card(-plus) treats battery discharge as positive; the WOW card treats charge as positive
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

/* Analyses a card and returns the possible migration */
/* An entity badge (or a plain entity id) becomes a WOW Badge with the same entity, name, icon, colour and actions.
 * Sensors with a unit or a class are drawn; anything else is offered, but not ticked. */
function mapBadge(hass, b, heading) {
  const o = typeof b === "string" ? { entity: b } : b;
  if (!o || typeof o !== "object" || (o.type && o.type !== "entity") || typeof o.entity !== "string") return null;
  const out = { type: "custom:wow-badge", entity: o.entity }, st = hass.states[o.entity], a = st?.attributes || {};
  for (const k of ["name", "icon", "color"]) if (typeof o[k] === "string" && o[k]) out[k] = o[k];
  if (o.show_name === true && heading !== 2) out.show_name = true;
  for (const k of ["tap_action", "visibility"]) if (o[k]) out[k] = o[k];
  return { cards: [out], cat: "badge", from: M(heading === 2 ? "src_hbadge" : "src_badge"), what: out.name || a.friendly_name || o.entity, note: M("note_badge"), low: !/^(sensor|binary_sensor)$/.test(o.entity.split(".")[0]) || !(a.unit_of_measurement || a.device_class) };
}
function analyse(hass, card) {
  const t = card.type;
  if (typeof t !== "string" || WOWT.test(t)) return null;
  const nameOf = (id, row) => (row && typeof row === "object" && row.name) || hass.states[id]?.attributes?.friendly_name || id;
  if (FLOW.includes(t)) {
    const f = mapFlow(card);
    if (!f) return { skip: M("skip_flow"), cat: "energy", from: srcOf(t) };
    return { cards: [f], cat: "energy", from: srcOf(t), what: M("energy_flow"), note: M("note_flow") };
  }
  // the Energy dashboard's water and gas graphs: the meter card reads the same sources
  const meter = /^energy-(water|gas)-graph$/.exec(t);
  if (meter) {
    const out = { type: "custom:meter-wow-card", kind: meter[1] };
    for (const k of ["visibility", "view_layout", "grid_options"]) if (card[k]) out[k] = card[k];
    return { cards: [out], cat: "meter", from: M("src_energy", { x: t.replace(/^energy-/, "") }), what: M("cat_meter") };
  }
  // Home Assistant's area card: the room card reads the same area and finds what is in it
  if (t === "area") {
    if (typeof card.area !== "string" || !card.area) return null;
    const out = { type: "custom:room-wow-card", area: card.area };
    if (typeof card.name === "string" && card.name) out.name = card.name;
    for (const k of ["visibility", "view_layout", "grid_options"]) if (card[k]) out[k] = card[k];
    return { cards: [out], cat: "room", from: srcOf(t), what: out.name || hass.areas?.[card.area]?.name || card.area, note: M("note_area") };
  }
  if (ENERGY_NATIVE.includes(t)) return { skip: M("skip_native"), cat: "energy", from: M("src_energy", { x: t.replace(/^energy-/, "") }) };
  if (OTHER_FLOW.includes(t)) return { skip: M("skip_inverter"), cat: "energy", from: t.replace("custom:", "") };
  if (t === "entity-filter" || t === "custom:auto-entities") return mapList(hass, card, t);
  const one = t === "custom:timer-bar-card" && card.entity && !card.entities;
  if (MULTI.includes(t) && !one) { const L = mapCar(hass, card, t) || mapBms(hass, card, t) || mapGroup(hass, card, t) || mapList(hass, card, t); if (L) return L; }
  let rows = null;
  if (SINGLE.includes(t) || one) rows = [card.entity ?? card.entities?.[0]];
  else if (t === "custom:mini-graph-card" && (card.entities || []).length === 1) rows = [card.entities[0]];
  else if (MULTI.includes(t)) rows = (card.entities || []).filter((r) => typeof r === "string" || r?.entity);
  if (!rows || !rows.length || rows.some((r) => typeof entOf(r) !== "string")) return null;
  const multi = MULTI.includes(t) && !one;
  const maps = rows.map((r) => { let m = mapEntity(hass, entOf(r)); if (m?.single && multi) m = m.multi || null; return { r, id: entOf(r), m }; });
  if (WEATHER_CARDS.includes(t) && maps[0].m?.type !== "weather-wow-card") return null;
  if (t === "button" && maps[0].m?.type && !["energy-wow-card", "climate-wow-card", "temperature-wow-card", "light-wow-card", "control-wow-button", "scene-wow-card", "ev-wow-card"].includes(maps[0].m.type)) return null;
  if (LIGHT_CARDS.includes(t) && maps[0].m?.type !== "light-wow-card") return null;
  if (!WEATHER_CARDS.includes(t) && maps[0].m?.type === "weather-wow-card") return null; // only weather cards migrate to Weather WOW
  // thermostat and cover cards are only replaced by their direct equivalent
  if (["custom:simple-thermostat", "custom:better-thermostat-ui-card"].includes(t) && maps[0].m?.type !== "climate-wow-card") return null;
  if (t === "custom:mushroom-cover-card" && !["door-wow-card", "cover-wow-card"].includes(maps[0].m?.type)) return null;
  if (["alarm-panel", "custom:mushroom-alarm-control-panel-card", "custom:alarmo-card"].includes(t) && maps[0].m?.type !== "alarm-wow-card") return null;
  if (t === "custom:mushroom-person-card" && maps[0].m?.type !== "person-wow-card") return null;
  // Mushroom template cards migrate only when they show a sensor value verbatim (no templating)
  if (t === "custom:mushroom-template-card" && maps[0].m?.type !== "temperature-wow-card") return null;
  const conv = maps.filter((x) => x.m && x.m.type);
  if (multi && conv.length < maps.length) { const M = mixedControl(hass, card, t); if (M) return M; }
  if (!conv.length) {
    const sk = maps.find((x) => x.m?.skip);
    return sk ? { skip: sk.m.skip, cat: sk.m.cat, from: srcOf(t, t.replace("custom:", "")), what: nameOf(sk.id, sk.r) } : null;
  }
  const cat = TARGETS[conv[0].m.type].cat;
  if (conv.length < maps.length) return { skip: M("skip_mix", { x: M("n_entities", { n: maps.length - conv.length }) }), cat, from: srcOf(t, t), what: M("n_rows", { n: maps.length }) };
  const cards = conv.map((x) => {
    const tt = x.m.type, rows1 = Number(card.grid_options?.rows) === 1;
    const base = conv.length === 1 ? { ...card, name: card.name || (typeof x.r === "object" ? x.r.name : undefined) } : { name: typeof x.r === "object" ? x.r.name : undefined, visibility: card.visibility };
    const rowName = typeof base.name === "string" && base.name ? base.name : null;
    let extra = { entity: x.id };
    if (tt === "battery-health-wow-card") extra = { soh_entity: x.id, compact: true };
    // people and controls always use the list card, even for a single row
    else if (tt === "person-wow-card") extra = { entities: [rowName ? { entity: x.id, name: rowName } : x.id], title: "" };
    else if (tt === "control-wow-card") extra = { entities: [rowName ? { entity: x.id, name: rowName } : x.id] };
    else if (tt === "safety-wow-card" || tt === "water-wow-card") extra = { entities: [x.id] };
    else if (tt === "cover-wow-card" && rows1) extra.layout = "row";
    // HA's light card (large dial) maps to the large lamp view with scenes
    else if (tt === "light-wow-card" && t === "light" && !card.grid_options?.rows) extra.layout = "tile";
    else if (tt === "alarm-wow-card") {
      const r = Number(card.grid_options?.rows) || 0;
      extra.layout = t === "alarm-panel" || r >= 6 ? "full" : r === 1 || (/mushroom/.test(t) && !r) ? "compact" : r === 2 ? "small" : "medium";
      const modes = (Array.isArray(card.states) ? card.states : []).map((x) => ALARM_MODES[x]).filter(Boolean);
      if (modes.length) extra.modes = modes;
    }
    if (tt === "climate-wow-card" && t === "thermostat") extra.layout = "dial";
    // Mushroom template cards use `primary` as the title
    if (t === "custom:mushroom-template-card" && !base.name && typeof card.primary === "string" && !/[{%]/.test(card.primary)) base.name = card.primary;
    const c = baseKeep(base, x.m.type, extra);
    // in the entities card, the row name
    if (!c.name && typeof x.r === "object" && x.r.name) c.name = x.r.name;
    if (["person-wow-card", "control-wow-card"].includes(tt)) delete c.name; // the name belongs to the row
    // the alarm card has fixed layouts: keep the width, the layout sets the height
    if (tt === "alarm-wow-card" && c.grid_options) c.grid_options = card.grid_options?.columns !== undefined ? { columns: card.grid_options.columns } : undefined;
    if (c.grid_options === undefined) delete c.grid_options;
    return c;
  });
  // keep the entities card title as a heading
  if (cards.length > 1 && card.title) cards.unshift({ type: "heading", heading: card.title, ...(card.visibility ? { visibility: card.visibility } : {}) });
  const tpl = t === "custom:mushroom-template-card";
  const low = tpl || conv.some((x) => x.m.low);
  return { cards, cat, low, note: tpl ? M("note_tpl") : conv.find((x) => x.m.why)?.m.why, from: srcOf(t, t.replace("custom:", "")), what: conv.length === 1 ? (typeof card.name === "string" && card.name) || nameOf(conv[0].id, conv[0].r) : M("n_rows", { n: conv.length }) };
}

/* ---------- report: what the migrator does not recognise, anonymised ---------- */
// domains that are settings or helpers, not devices: never reported
const NOREPORT = /^(automation|script|scene|input_[a-z]+|counter|timer|zone|sun|group|schedule|conversation|tts|stt|event|image|todo|calendar|notify)$/;
const rowsOf = (card) => [card.entity, ...(Array.isArray(card.entities) ? card.entities.map(entOf) : [])].filter((x) => typeof x === "string");
/* The kind of an entity, without anything that identifies the house: domain, class, unit, integration and its key. */
function kindOf(hass, id) {
  const st = hass.states[id], r = hass.entities?.[id] || {}, a = st?.attributes || {};
  const f = [id.split(".")[0], a.device_class, a.unit_of_measurement, r.platform, r.translation_key].map((x) => (typeof x === "string" && x ? x : "–"));
  while (f.length > 1 && f[f.length - 1] === "–") f.pop();
  return f.join(" · ");
}
const REPORT_MAX = 60;
/* Plain text for an issue: versions, what was converted and skipped, and the kinds not recognised. */
function reportText(hass, s) {
  const conv = {}, skip = {};
  let low = 0;
  (s.dash || []).forEach((x) => {
    x.items.forEach((it) => { const ty = it.cards.find((c) => WOWT.test(c.type)).type.replace("custom:", ""); conv[ty] = (conv[ty] || 0) + 1; if (it.low) low++; });
    x.skips.forEach((k) => { const w = k.skip?.k || "other"; skip[w] = (skip[w] || 0) + 1; });
  });
  const list = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(", ") || "none";
  const unk = [...(s.unk || new Map())].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return [
    `WOW Migrator ${WM_VERSION} · Home Assistant ${hass.config?.version || "?"} · ${hass.language || hass.locale?.language || "?"}`,
    `Converted: ${list(conv)}${low ? ` (${low} asked first)` : ""}`,
    `Can't change automatically: ${list(skip)}`,
    `Not recognised (domain · device class · unit · integration · key):`,
    ...unk.slice(0, REPORT_MAX).map(([k, n]) => `- ${k} ×${n}`),
    ...(unk.length > REPORT_MAX ? [`- …and ${unk.length - REPORT_MAX} more kinds`] : []),
  ].join("\n");
}
const ISSUE_URL = "https://github.com/wowsomelabs/ha-wow-cards/issues/new?template=device.yml&summary=";

/* Walks a dashboard and returns every card with its path.
 * Descends into any container (stacks, grids, sections, conditionals, expander, swipe, layout-card,
 * stack-in-card, tabbed-card, state-switch, button-card with nested cards, etc.), but not into entity
 * rows, chips, conditions or styles. */
const NOWALK = new Set(["entities", "chips", "elements", "visibility", "conditions", "condition", "tap_action", "hold_action", "double_tap_action", "icon_tap_action", "icon_hold_action", "icon_double_tap_action", "card_mod", "styles", "style", "grid_options", "view_layout", "layout_options", "layout", "features", "badges", "variables", "state", "theme", "filter", "options", "sort"]);
function walk(node, path, out) {
  if (Array.isArray(node)) { node.forEach((n, i) => walk(n, [...path, i], out)); return; }
  if (!node || typeof node !== "object") return;
  const last = path[path.length - 1], prev = path[path.length - 2];
  const isCard = typeof node.type === "string" && ((typeof last === "number" && prev === "cards") || last === "card" || (typeof last === "string" && prev === "states"));
  if (isCard) out.push({ card: node, path });
  // badges of a view and of a heading card: Home Assistant's entity badges, or the older plain entity ids
  if (Array.isArray(node.badges) && (node.type === "heading" || (path.length === 2 && path[0] === "views"))) node.badges.forEach((b, i) => out.push({ card: b, path: [...path, "badges", i], badge: node.type === "heading" ? 2 : 1 }));
  Object.keys(node).forEach((k) => { const v = node[k]; if (v && typeof v === "object" && !NOWALK.has(k)) walk(v, [...path, k], out); });
}
const isUnder = (p, q) => q.length > p.length && p.every((x, i) => q[i] === x);
function where(cfg, path, lg) {
  const v = cfg.views?.[path[1]];
  const vt = v ? v.title || (v.path ? `/${v.path}` : T(lg, "view_n", { n: path[1] + 1 })) : "";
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

/* Minimal YAML serializer for YAML-mode dashboards */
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
ha-card.lt{background:#fff;border-color:rgba(15,23,42,.08);color:#1b1f2a;--ink:15,23,42;--bg2:rgba(15,23,42,.035);--ln:rgba(15,23,42,.08);--mut:rgba(15,23,42,.62);box-shadow:var(--ha-card-box-shadow,0 1px 3px rgba(15,23,42,.06))}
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
.unk ul{margin:8px 0 0;padding-left:18px;font-size:12px}
.unk code{font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace}
.unk details{margin-top:8px;font-size:12px}
.unk details summary{cursor:pointer;color:var(--mut)}
.unk pre{white-space:pre-wrap;word-break:break-word;font:11px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;background:rgba(var(--ink),.05);padding:8px 10px;border-radius:8px;margin:6px 0 0;max-height:220px;overflow:auto}
.unk .ua{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.unk a.btn{color:inherit;text-decoration:none}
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
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none !important;transition:none !important}}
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
    if (first) { this._ul = this._tl; this._render(); this._loadHist(); }
    else if (this._ul !== this._tl) { this._ul = this._tl; if (this.s.step !== "scan" && this.s.step !== "apply") this._render(); }
    // keep open previews (current card and WOW card) live
    if (this._pvEls?.length) { this._pvEls = this._pvEls.filter((el) => el.isConnected); this._pvEls.forEach((el) => { try { el.hass = h; } catch (e) { /* card threw */ } }); }
  }
  get hass() { return this._hass; }
  /* _lang: number and date locale · _tl: UI string language · _t(): translate · _tx(): stored analysis text */
  get _lang() { return WI.fmtLang(this._hass, this._config); }
  get _tl() { return WI.lang(this._hass, this._config); }
  _t(k, v) { return T(this._tl, k, v); }
  _tx(x) { return tx(this._tl, x); }
  _theme() { const c = this.shadowRoot?.querySelector("ha-card"); if (c) c.classList.toggle("lt", !isDark(this._hass, this._config)); }

  /* ---------- stored data (backups) ---------- */
  async _loadHist() {
    try { const r = await this._hass.callWS({ type: "frontend/get_user_data", key: WM_KEY }); this.s.hist = r?.value?.runs || []; }
    catch (e) { this.s.hist = []; }
    if (this.s.step === "idle") this._render();
  }
  async _saveHist() {
    this.s.hist = (this.s.hist || []).slice(0, WM_KEEP);
    await this._hass.callWS({ type: "frontend/set_user_data", key: WM_KEY, value: { runs: this.s.hist } });
  }

  /* ---------- scan ---------- */
  async scan() {
    const h = this._hass;
    this.s = { ...this.s, step: "scan", prog: 0, progT: this._t("finding"), err: null };
    this._render();
    let list = [];
    try { list = await h.callWS({ type: "lovelace/dashboards/list" }); }
    catch (e) { this.s.step = "idle"; this.s.err = M("err_list"); this._render(); return; }
    const only = listOf(this._config.dashboards);
    // the default dashboard goes last so it is not read twice when it duplicates a listed one (e.g. Overview)
    const main = { url_path: null, title: this._t("overview"), mode: "storage", icon: "mdi:view-dashboard", main: true };
    const dashes = [...list.filter((d) => d.url_path && d.url_path !== "lovelace"), main].filter((d) => !only.length || only.includes(d.url_path ?? "lovelace"));
    const seen = new Set();
    const pre = listOf(this._config.categories).map(catOf);
    const out = [], skipped = [], unkIds = new Set();
    for (let i = 0; i < dashes.length; i++) {
      const d = dashes[i];
      this.s.prog = i / dashes.length; this.s.progT = this._t("reading", { d: d.title || d.url_path, i: i + 1, n: dashes.length }); this._renderProg();
      let cfg;
      try { cfg = await h.callWS({ type: "lovelace/config", url_path: d.url_path, force: false }); }
      catch (e) { skipped.push({ d, why: M(e?.code === "config_not_found" ? "why_auto" : "why_read") }); continue; }
      if (!cfg || cfg.strategy) { if (!d.main) skipped.push({ d, why: M("why_strategy") }); continue; }
      const sig = JSON.stringify(cfg);
      if (seen.has(sig)) continue; // same dashboard under two names
      seen.add(sig);
      const cards = []; walk(cfg, [], cards);
      let items = [];
      const skips = [];
      cards.forEach(({ card, path, badge }, k) => {
        const r = badge ? mapBadge(h, card, badge) : analyse(h, card);
        // entities of cards it leaves as they are, that it cannot turn into anything: for the report
        if (!r) { if (!badge) rowsOf(card).forEach((id) => { if (h.states[id] && !NOREPORT.test(id.split(".")[0]) && !mapEntity(h, id)?.type) unkIds.add(id); }); return; }
        const loc = where(cfg, path, this._tl);
        if (r.skip) { skips.push({ ...r, loc }); return; }
        const tgt = r.cards.find((c) => WOWT.test(c.type)).type.replace("custom:", "");
        items.push({ id: `${i}-${k}`, path, badge, cards: r.cards, cat: r.cat, from: r.from, what: r.what, note: r.note, low: r.low, loc, vi: path[0] === "views" ? path[1] : -1, sec: secOf(cfg, path), orig: card, grid: path.includes("sections"), sel: !r.low && (!pre.length || pre.includes(r.cat)), missing: !customElements.get(tgt) ? TARGETS[tgt].file : null });
      });
      // when a migrated card contains others, the outer card wins
      items = items.filter((it) => !items.some((o) => o !== it && isUnder(o.path, it.path)));
      // one card shows the whole car: any other of the same car in the view is offered, not ticked
      const cars = new Set();
      items.filter((it) => it.cat === "ev" && it.sel).forEach((it) => { const k = `${it.vi} ${it.cards[0].entity}`; if (cars.has(k)) Object.assign(it, { sel: false, low: true, note: M("note_ev2") }); cars.add(k); });
      const views = (cfg.views || []).map((v, j) => ({ title: v.title || (v.path ? `/${v.path}` : this._t("view_n", { n: j + 1 })), icon: typeof v.icon === "string" ? v.icon : null }));
      if (items.length || skips.length) out[d.main ? "unshift" : "push"]({ d, ro: d.mode === "yaml", cfg, items, skips, views });
    }
    this.s.prog = 1; this._renderProg();
    out.forEach((x) => x.items.forEach((it) => { if (it.missing || x.ro) it.sel = false; }));
    const cats = {};
    Object.keys(CATS).forEach((k) => { cats[k] = true; });
    const unk = new Map();
    unkIds.forEach((id) => { const k = kindOf(h, id); unk.set(k, (unk.get(k) || 0) + 1); });
    this.s = { ...this.s, step: "review", dash: out, skipped, cats, open: null, unk, unkN: unkIds.size };
    setTimeout(() => this._render(), 180);
  }

  _all() { return (this.s.dash || []).flatMap((x) => x.items.map((it) => ({ it, x }))); }
  _sel() { return this._all().filter(({ it, x }) => it.sel && !x.ro && !it.missing && this.s.cats[it.cat]); }

  /* ---------- apply ---------- */
  async apply() {
    const h = this._hass, sel = this._sel();
    if (!sel.length) return;
    const by = new Map();
    sel.forEach(({ it, x }) => { if (!by.has(x)) by.set(x, []); by.get(x).push(it); });
    this.s = { ...this.s, step: "apply", prog: 0, progT: this._t("saving") };
    this._render();
    const run = { id: Date.now().toString(36), at: Date.now(), cards: 0, dashboards: [] };
    const problems = [];
    // 1. re-read each dashboard and check it has not changed
    for (const [x, items] of by) {
      let fresh;
      try { fresh = await h.callWS({ type: "lovelace/config", url_path: x.d.url_path, force: true }); }
      catch (e) { problems.push(M("p_read", { d: x.d.title })); continue; }
      if (!same(fresh, x.cfg)) { problems.push(M("p_changed", { d: x.d.title })); continue; }
      const after = applyTo(fresh, items);
      run.dashboards.push({ url_path: x.d.url_path, title: x.d.title, before: fresh, after, cards: items.length, applied: false });
    }
    if (!run.dashboards.length) { this.s.step = "review"; this.s.err = problems; this._render(); return; }
    // 2. save the backup BEFORE modifying anything
    this.s.hist = [run, ...(this.s.hist || [])];
    try { await this._saveHist(); }
    catch (e) { this.s.hist.shift(); this.s.step = "review"; this.s.err = M("err_backup"); this._render(); return; }
    // 3. apply
    for (let i = 0; i < run.dashboards.length; i++) {
      const b = run.dashboards[i];
      this.s.prog = (i + 0.5) / run.dashboards.length; this.s.progT = this._t("changing", { d: b.title }); this._renderProg();
      try { await h.callWS({ type: "lovelace/config/save", url_path: b.url_path, config: b.after }); b.applied = true; run.cards += b.cards; }
      catch (e) { problems.push(M(e?.code === "unauthorized" ? "p_admin" : "p_save", { d: b.title })); }
    }
    run.dashboards = run.dashboards.filter((b) => b.applied);
    if (!run.dashboards.length) this.s.hist.shift();
    try { await this._saveHist(); } catch (e) { /* backup was already saved */ }
    this.s.prog = 1; this._renderProg();
    this.s = { ...this.s, step: "done", run: run.dashboards.length ? run : null, problems };
    setTimeout(() => this._render(), 200);
  }

  /* ---------- undo ---------- */
  async undo(id, force) {
    const h = this._hass, run = (this.s.hist || []).find((r) => r.id === id);
    if (!run) return;
    this.s.busy = id; this.s.conflict = null; this._render();
    const changed = [];
    if (!force) {
      for (const b of run.dashboards) {
        try { const cur = await h.callWS({ type: "lovelace/config", url_path: b.url_path, force: true }); if (!same(cur, b.after)) changed.push(b.title); }
        catch (e) { /* if it cannot be read, attempt the restore anyway */ }
      }
      if (changed.length) { this.s.busy = null; this.s.conflict = { id, changed }; this._render(); return; }
    }
    const fails = [];
    for (const b of run.dashboards) {
      try { await h.callWS({ type: "lovelace/config/save", url_path: b.url_path, config: b.before }); }
      catch (e) { fails.push(b.title); }
    }
    run.undone = Date.now();
    try { await this._saveHist(); } catch (e) { /* state backup not saved */ }
    this.s.busy = null;
    this.s.toast = fails.length ? { err: true, t: M("restore_fail", { d: fails.map((f) => this._t("quoted", { d: f })).join(", ") }) } : { t: M("restored", { x: M("n_dash", { n: run.dashboards.length }) }) };
    if (this.s.step === "done") this.s.step = "idle";
    this._render();
  }
  download(id) {
    const run = (this.s.hist || []).find((r) => r.id === id);
    if (!run) return;
    const blob = new Blob([JSON.stringify({ app: "WOW Migrator", version: WM_VERSION, ...run }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${this._t("file")}-${new Date(run.at).toISOString().slice(0, 16).replace(/[:T]/g, "-")}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  /* What it does not recognise, by kind, with the anonymised summary to send us. */
  _unkHtml(t) {
    const kinds = [...this.s.unk].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])), top = kinds.slice(0, 6);
    const txt = reportText(this._hass, this.s), url = ISSUE_URL + encodeURIComponent(txt.slice(0, 6000));
    return `<div class="sk unk"><b>${t("unk_sum", { n: this.s.unkN })}</b><small>${t("unk_p")}</small>
      <ul>${top.map(([k, n]) => `<li><code>${esc(k)}</code> ×${n}</li>`).join("")}${kinds.length > top.length ? `<li>${t("unk_more", { n: kinds.length - top.length })}</li>` : ""}</ul>
      <details><summary>${t("unk_show")}</summary><pre>${esc(txt)}</pre></details>
      <div class="ua"><button class="btn sm" data-a="unk-copy">${ico("copy")}${t("unk_copy")}</button><a class="btn sm ghost" href="${esc(url)}" target="_blank" rel="noopener noreferrer" data-a="unk-issue">${t("unk_issue")}</a></div></div>`;
  }
  async copyReport() {
    this.s.skOpen = true; // the list stays open after the confirmation
    try { await navigator.clipboard.writeText(reportText(this._hass, this.s)); this.s.toast = { t: M("unk_ok") }; }
    catch (e) { this.s.toast = { err: true, t: M("copy_fail") }; }
    this._render();
  }
  async copyYaml(i) {
    const x = this.s.dash[i], items = x.items.filter((it) => this.s.cats[it.cat] && !it.missing && it.sel !== false);
    const y = toYaml(applyTo(x.cfg, items.length ? items : x.items));
    try { await navigator.clipboard.writeText(y); this.s.toast = { t: M("yaml_ok", { d: x.d.title }) }; }
    catch (e) { this.s.toast = { err: true, t: M("copy_fail") }; }
    this._render();
  }

  /* ---------- view ---------- */
  _when(t) {
    const lang = this._lang, d = new Date(t), today = new Date().toDateString() === d.toDateString();
    return this._t("when", { d: today ? this._t("today") : d.toLocaleDateString(lang, { day: "numeric", month: "short" }), t: WI.time(d, lang) });
  }
  _histHtml() {
    const H = this.s.hist;
    if (!H || !H.length) return "";
    const cf = this.s.conflict;
    // Returns HTML: translated strings are static; dashboard titles go through esc().
    const t = (k, v) => this._t(k, v);
    return `<div class="sec"><div class="sh">${t("prev_hist")}</div><div class="hist">${H.map((r) => `
      <div class="hi${r.undone ? " done" : ""}"><div class="tx">${t("in_dash", { a: `<b>${t("n_cards", { n: r.cards })}</b>`, b: t("n_dash", { n: r.dashboards.length }) })}<small>${this._when(r.at)}${r.undone ? t("undone", { w: this._when(r.undone).toLowerCase() }) : ` · ${r.dashboards.map((b) => esc(b.title)).join(", ")}`}</small></div>
      <button class="btn sm ghost" data-a="dl" data-id="${r.id}" title="${t("dl_title")}">${ico("down")}</button>
      ${r.undone ? "" : `<button class="btn sm" data-a="undo" data-id="${r.id}"${this.s.busy ? " disabled" : ""}>${ico("undo")}${t(this.s.busy === r.id ? "undoing" : "undo")}</button>`}</div>
      ${cf && cf.id === r.id ? `<div class="note fade">${ico("warn")}<div>${t("conflict", { d: cf.changed.map((c) => t("quoted", { d: esc(c) })).join(", ") })}<div class="acts"><button class="btn sm pri" data-a="undo-force" data-id="${r.id}">${t("undo_anyway")}</button><button class="btn sm ghost" data-a="cancel-undo">${t("cancel")}</button></div></div></div>` : ""}`).join("")}</div></div>`;
  }
  _toastHtml() {
    const t = this.s.toast;
    if (!t) return "";
    this.s.toast = null;
    return `<div class="note fade ${t.err ? "err" : "ok"}">${ico(t.err ? "warn" : "check")}<div>${esc(this._tx(t.t))}</div></div>`;
  }

  _render() {
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.innerHTML = `<style>${CSS}</style><ha-card><div class="glow"></div><div class="wrap"></div></ha-card>`;
      this.shadowRoot.addEventListener("click", (e) => this._click(e));
      this.shadowRoot.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.classList?.contains("row")) { e.preventDefault(); this._toggleRow(e.target.dataset.id); } });
    }
    this._theme();
    // Builds HTML: translated strings are static; dashboard, card and entity data go through esc().
    const w = this.shadowRoot.querySelector(".wrap"), s = this.s, admin = this._hass?.user?.is_admin !== false, t = (k, v) => this._t(k, v), X = (x) => esc(this._tx(x));
    const head = (sub) => `<div class="hd"><div class="bdg">${ico("wand")}</div><div><div class="ti">${esc(this._config?.title || "WOW Migrator")}</div><div class="st">${sub}</div></div></div>`;
    if (!this._hass) { w.innerHTML = head(t("loading")); return; }
    if (s.step === "idle") {
      w.innerHTML = `${head(t("intro"))}
        ${this._toastHtml()}
        ${s.err ? `<div class="note err">${ico("warn")}<div>${X(s.err)}</div></div>` : ""}
        ${admin ? "" : `<div class="note">${ico("warn")}<div>${t("need_admin")}</div></div>`}
        <button class="btn pri go" data-a="scan">${ico("search")}${t("scan_btn")}</button>
        <div class="safe">${ico("shield")}${t("safe")}</div>
        ${this._histHtml()}`;
      return;
    }
    if (s.step === "scan" || s.step === "apply") {
      w.innerHTML = `${head(t(s.step === "scan" ? "searching" : "applying"))}<div class="prog"><div class="bar"><i></i></div><div class="pl"></div></div>`;
      this._renderProg();
      return;
    }
    if (s.step === "done") {
      const r = s.run;
      w.innerHTML = `${head(t(r ? "done_t" : "nothing_changed"))}
        ${r ? `<div class="empty fade"><div class="big">${ico("check")}</div><b>${t("in_dash", { a: t("n_changed", { n: r.cards }), b: t("n_dash", { n: r.dashboards.length }) })}</b><p>${t("done_p")}</p></div>
        <div class="done-list">${r.dashboards.map((b) => `<div class="hi"><div class="tx"><b>${esc(b.title)}</b><small>${t("n_cards", { n: b.cards })}</small></div><button class="btn sm" data-a="open" data-u="${esc(b.url_path || "lovelace")}">${t("open")} ${ico("arrow")}</button></div>`).join("")}</div>` : ""}
        ${s.problems?.length ? `<div class="note err">${ico("warn")}<div>${s.problems.map(X).join("<br>")}</div></div>` : ""}
        <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap">${r ? `<button class="btn" data-a="undo" data-id="${r.id}">${ico("undo")}${t("undo")}</button>` : ""}<button class="btn ghost" data-a="home">${t("back")}</button></div>`;
      return;
    }
    // review
    const all = this._all(), cnt = {};
    all.forEach(({ it }) => { cnt[it.cat] = (cnt[it.cat] || 0) + 1; });
    const skipsAll = (s.dash || []).flatMap((x) => x.skips.map((k) => ({ ...k, dt: x.d.title })));
    const missing = [...new Set(all.filter(({ it }) => it.missing && s.cats[it.cat]).map(({ it }) => it.missing))];
    const chips = Object.entries(CATS).filter(([k]) => cnt[k]).map(([k, c]) => `<button class="chip${s.cats[k] ? " on" : ""}" data-a="cat" data-k="${k}" style="--c:${c.rgb}" aria-pressed="${!!s.cats[k]}"><i></i>${t(`cat_${k}`)} <b>${cnt[k]}</b></button>`).join("");
    const G = this._groups(), byView = s.group === "view", anim = this._grpAnim;
    this._G = G; this._grpAnim = false;
    const dashHtml = G.map((g) => {
      const x = g.x, i = g.i;
      const fo = !!this.s.fold?.has(g.key);
      return `<div class="dash${anim ? " fade" : ""}${fo ? " fold" : ""}" data-grp="${g.key}"><div class="dh"><button class="cb gcb" role="checkbox" data-a="grp" data-g="${g.key}" style="--c:var(--rgb)" aria-label="${t("pick_all", { g: esc(g.title) })}">${ico("check")}</button>${g.icon ? `<ha-icon class="vi" icon="${esc(g.icon)}"></ha-icon>` : ico("grid", "ic vi")}<span class="gt"><span>${esc(g.title)}</span>${g.sub ? `<small>${esc(g.sub)}</small>` : ""}</span><small class="dn"></small><span class="sp"></span>${x.ro ? `<span class="ro">YAML</span><button class="btn sm" data-a="yaml" data-i="${i}">${ico("copy")}${t("copy_yaml")}</button>` : ""}<button class="gf" data-a="fold" data-g="${g.key}" aria-expanded="${!fo}" aria-label="${t("fold_g", { g: esc(g.title) })}">${ico("chev", "ic")}</button></div>
        ${g.items.map((it) => {
          const lc = byView ? it.sec : it.loc;
          const wc = it.cards.filter((q) => WOWT.test(q.type)), tg = wc[0].type.replace("custom:", ""), c = CATS[it.cat];
          return `<div class="row${s.cats[it.cat] ? "" : " hid"}" tabindex="0" data-id="${it.id}" style="--c:${c.rgb}">
            <button class="cb${it.sel ? " on" : ""}" data-a="sel" data-id="${it.id}" aria-label="${t("include")}"${x.ro || it.missing ? " disabled" : ""}>${ico("check")}</button>
            <div class="mid"><div class="ln1"><span class="fr">${X(it.from)}</span>${ico("arrow", "ic ar")}<span class="to">${TARGETS[tg].label}${wc.length > 1 ? ` × ${wc.length}` : ""}</span></div>
            <div class="ln2">${X(it.what)}${lc ? ` · ${esc(lc)}` : ""}${it.missing ? ` · <span class="wn">${t("must_install", { f: it.missing })}</span>` : it.note ? ` · <span class="wn">${X(it.note)}</span>` : ""}</div></div>
            ${ico("chev", "ic chv")}</div><div class="pv" data-pv="${it.id}"></div>`;
        }).join("")}</div>`;
    }).join("");
    const nothing = !all.length;
    w.innerHTML = `${head(t(nothing ? "reviewed" : "review_sub"))}
      ${s.err ? `<div class="note err">${ico("warn")}<div>${X(s.err)}</div></div>` : ""}
      ${this._toastHtml()}
      ${nothing ? `<div class="empty"><div class="big">${ico("check")}</div><b>${t("none_b")}</b><p>${t("none_p")}${skipsAll.length ? t("none_p2") : ""}</p></div>` : `<div class="tools"><span>${t("group_by")}</span><div class="seg" role="radiogroup" aria-label="${t("group_by")}">${[["dashboard", t("g_dash"), "grid"], ["view", t("g_view")]].map(([v, l]) => `<button role="radio" data-a="grpby" data-v="${v}" class="${s.group === v ? "on" : ""}" aria-checked="${s.group === v}">${l}</button>`).join("")}</div></div><div class="chips">${chips}</div>`}
      ${nothing ? "" : `<div class="bulk"><button class="cb mcb" role="checkbox" data-a="all" style="--c:var(--rgb)" aria-labelledby="ml">${ico("check")}</button><span class="ml" id="ml" data-a="all" role="button" tabindex="-1"></span><span class="sp"></span><button class="btn sm ghost" data-a="foldall"></button></div>`}
      ${missing.length ? `<div class="note">${ico("warn")}<div>${t("missing_note", { f: missing.map((m) => `<b>${m}</b>`).join(", ") })}</div></div>` : ""}
      <div class="groups"${Number(this._config.max_height) > 0 ? ` style="max-height:${Number(this._config.max_height)}px"` : ""}>${dashHtml}</div>
      ${skipsAll.length || s.skipped?.length || s.unkN ? `<details class="skips"${s.skOpen ? " open" : ""}><summary>${ico("chev")}${[skipsAll.length ? t("skips_sum", { x: t("n_cards", { n: skipsAll.length }) }) : "", s.skipped?.length ? t("n_skipped", { n: s.skipped.length }) : "", s.unkN ? t("unk_sum", { n: s.unkN }) : ""].filter(Boolean).join(" · ")}</summary>
        ${skipsAll.map((k) => `<div class="sk">${X(k.from)}${k.what ? ` · ${X(k.what)}` : ""} <small>${esc(k.dt)}${k.loc ? ` · ${esc(k.loc)}` : ""} — ${X(k.skip)}</small></div>`).join("")}
        ${(s.skipped || []).map((k) => `<div class="sk">${t("dash_q", { d: esc(k.d.title || k.d.url_path) })} <small>${X(k.why)}</small></div>`).join("")}
        ${s.unkN ? this._unkHtml(t) : ""}</details>` : ""}
      <div class="foot"><div class="sum"></div>${nothing ? `<button class="btn" data-a="home">${t("back")}</button>` : `<button class="btn ghost" data-a="home">${t("cancel")}</button><button class="btn pri" data-a="apply"${admin ? "" : " disabled"}>${t("change")}</button>`}</div>`;
    this._sum();
  }
  _renderProg() {
    const b = this.shadowRoot?.querySelector(".bar i"), t = this.shadowRoot?.querySelector(".pl");
    if (b) b.style.width = `${Math.round((this.s.prog || 0) * 100)}%`;
    if (t) t.textContent = this.s.progT || "";
  }
  /* Selectable items in a set: visible, no missing resource and not in a YAML-mode dashboard */
  _ok(list) { return list.filter(({ it, x }) => this.s.cats[it.cat] && !it.missing && !x.ro); }
  /* One tap selects the safe items; if already selected, clears all (uncertain items are only selected row by row) */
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
  /* review groups: per dashboard, or per view (tab) of each dashboard */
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
        out.push({ key: `d${i}v${k}`, i, x, title: v?.title || this._t("other"), sub: dt, icon: v?.icon || null, items: m.get(k) });
      });
    });
    return out;
  }
  _sum() {
    const sel = this._sel(), by = new Set(sel.map(({ x }) => x)), sum = this.shadowRoot.querySelector(".sum"), go = this.shadowRoot.querySelector('[data-a="apply"]');
    if (sum) sum.innerHTML = sel.length ? this._t("sum_sel", { c: this._t("n_cards", { n: sel.length }), d: this._t("n_dash", { n: by.size }) }) : this._t("pick_one");
    if (go) { go.disabled = !sel.length || this._hass?.user?.is_admin === false; go.textContent = sel.length ? this._t("change_n", { n: sel.length }) : this._t("change"); }
    (this._G || []).forEach((g) => {
      const box = this.shadowRoot.querySelector(`[data-grp="${g.key}"]`);
      if (!box) return;
      const vis = g.items.filter((it) => this.s.cats[it.cat]), st = this._state(g.items.map((it) => ({ it, x: g.x })));
      box.classList.toggle("hid", !vis.length);
      box.querySelector(".dn").textContent = g.x.ro ? this._t("read_only") : this._t("n_of", { n: st.n, m: vis.length });
      const cb = box.querySelector(".gcb");
      cb.classList.toggle("on", st.full); cb.classList.toggle("mix", st.mix);
      cb.disabled = !st.ok;
      cb.setAttribute("aria-checked", st.full ? "true" : st.mix ? "mixed" : "false");
      cb.title = this._t(st.full ? "clear_all" : "mark_safe");
    });
    // select-all checkbox
    const m = this.shadowRoot.querySelector(".mcb");
    if (m) {
      const st = this._state(this._all());
      m.classList.toggle("on", st.full); m.classList.toggle("mix", st.mix);
      m.disabled = !st.ok;
      m.setAttribute("aria-checked", st.full ? "true" : st.mix ? "mixed" : "false");
      this.shadowRoot.querySelector(".ml").textContent = this._t(st.full ? "clear_all" : "mark_safe");
    }
    const fa = this.shadowRoot.querySelector('[data-a="foldall"]');
    if (fa) { const allF = (this._G || []).every((g) => this.s.fold?.has(g.key)); fa.innerHTML = `${ico("chev", `ic fch${allF ? "" : " up"}`)}${this._t(allF ? "expand_all" : "collapse_all")}`; fa.setAttribute("aria-expanded", String(!allF)); }
  }
  /* collapse or expand a group (persisted across grouping and category changes) */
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
  /* Before/after preview, side by side with live data */
  _preview(pv, it) {
    const tg = it.cards.find((q) => WOWT.test(q.type)).type.replace("custom:", "");
    const wide = (c) => Number(c?.grid_options?.columns) >= 12;
    const news = it.cards.filter((q) => WOWT.test(q.type));
    // wide cards (lists, flow, full width): stacked vertically
    const big = wide(it.orig) || news.some(wide) || ["radar-wow-card", "consumption-wow-card", "energy-flow-wow-card", "cover-wow-group-card"].includes(tg);
    pv.innerHTML = `<div class="cmp${big ? " stack" : ""}">
      <div class="side"><div class="pvl">${this._t("now_l")}</div><div class="pvg old"></div></div>
      <div class="cmpar" aria-hidden="true">${ico("arrow")}</div>
      <div class="side"><div class="pvl nw">${this._t("with_wow")}${news.length > 1 ? ` · ${this._t("n_cards", { n: news.length })}` : ""}</div><div class="pvg new"></div></div>
    </div><div class="pvn">${ico("check")}${this._t("live")}</div>`;
    this._pvEls = this._pvEls || [];
    const sizeBox = (box, rows) => {
      box.className = rows ? `pvc r${clamp(rows, 1, 4)}` : "pvc auto";
      if (rows > 4) box.style.height = `${rows * 64 - 8}px`;
    };
    // the current card, as rendered by Home Assistant
    const og = pv.querySelector(".old"), ob = document.createElement("div");
    og.appendChild(ob);
    const oc = typeof it.orig === "string" ? { type: "entity", entity: it.orig } : clone(it.orig); delete oc.visibility; delete oc.view_layout;
    if (it.badge && !oc.type) oc.type = "entity";
    const ot = String(oc.type || "");
    sizeBox(ob, Number(oc.grid_options?.rows) || null);
    if (ot.startsWith("custom:") && !customElements.get(ot.slice(7))) ob.innerHTML = `<div class="miss">${this._t("not_loaded", { t: esc(ot.slice(7)) })}</div>`;
    else {
      Promise.resolve(window.loadCardHelpers?.()).then((h) => {
        if (!h?.createCardElement) throw new Error("no card helpers");
        const el = it.badge ? h.createBadgeElement(oc) : h.createCardElement(oc);
        if (it.grid && !it.badge) el.layout = "grid";
        el.classList.add("pvel"); el.hass = this._hass;
        ob.appendChild(el); this._pvEls.push(el);
        el.addEventListener("ll-rebuild", (e) => { e.stopPropagation(); const n = h.createCardElement(oc); if (it.grid) n.layout = "grid"; n.classList.add("pvel"); n.hass = this._hass; el.replaceWith(n); this._pvEls.push(n); }, { once: true });
      }).catch(() => { ob.innerHTML = `<div class="miss">${this._t("cant_show", { l: esc(it.loc || this._t("its_dash")) })}</div>`; });
    }
    // the replacement card
    const g = pv.querySelector(".new");
    if (!customElements.get(tg)) { g.innerHTML = `<div class="miss">${this._t("load_res", { f: `<b>${TARGETS[tg].file}</b>` })}</div>`; return; }
    news.forEach((cfg) => {
      const box = document.createElement("div"), el = document.createElement(tg);
      try {
        const c = { ...cfg }; delete c.visibility; delete c.view_layout;
        // in the preview, tapping a door must not actuate it
        if (tg === "door-wow-card") { c.tap_action = "fullscreen"; c.double_tap_action = "none"; }
        el.setConfig(c);
        sizeBox(box, Number(cfg.grid_options?.rows) || el.getGridOptions?.()?.rows);
        box.appendChild(el); g.appendChild(box); el.hass = this._hass; this._pvEls.push(el);
      } catch (e) { box.innerHTML = `<div class="miss">${this._t("no_preview", { e: esc(e.message) })}</div>`; g.appendChild(box); }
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
    else if (a === "unk-copy") this.copyReport();
    // opening the issue also copies the summary, in case the browser cuts the link
    else if (a === "unk-issue") navigator.clipboard?.writeText(reportText(this._hass, this.s)).catch(() => {});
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
      // re-enabling a category selects its safe cards (except those the user changed manually)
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
 * Visual editor
 * ===================================================================== */
const ED_SEL = (opts, extra = {}) => ({ select: { mode: "dropdown", ...extra, options: opts.map(([value, label]) => ({ value, label })) } });
const ED_DEF = { language: "auto", group_by: "dashboard", size: "full", max_height: 0, theme: "auto" };
class WowMigratorEditor extends HTMLElement {
  setConfig(c) { this._config = { ...c }; this._render(); }
  set hass(h) { const first = !this._hass; this._hass = h; if (first) this._loadDash(); this._render(); }
  async _loadDash() {
    try {
      const l = await this._hass.callWS({ type: "lovelace/dashboards/list" });
      this._dash = [["lovelace", null], ...l.filter((d) => d.url_path && d.url_path !== "lovelace").map((d) => [d.url_path, d.title || d.url_path])];
    } catch (e) { this._dash = [["lovelace", null]]; }
    this._render();
  }
  /* Editor form, in the editor's language */
  _schema(lg) {
    const O = (k) => T(lg, k);
    return [
      { name: "title", selector: { text: {} } },
      { name: "group_by", selector: ED_SEL([["dashboard", O("g_dash")], ["view", O("o_view_tabs")]], { mode: "list" }) },
      { name: "dashboards", selector: ED_SEL((this._dash || [["lovelace", null]]).map(([k, l]) => [k, l ?? O("overview_main")]), { multiple: true, mode: "list" }) },
      { name: "categories", selector: ED_SEL(Object.keys(CATS).map((k) => [k, O(`cat_${k}`)]), { multiple: true, mode: "list" }) },
      { type: "expandable", name: "", flatten: true, title: O("size_look"), schema: [
        { name: "size", selector: ED_SEL([["full", O("o_full")], ["half", O("o_half")]]) },
        { name: "max_height", selector: { number: { min: 0, max: 2000, step: 20, mode: "box", unit_of_measurement: "px" } } },
        { name: "theme", selector: ED_SEL([["auto", O("o_auto_theme")], ["light", O("o_light")], ["dark", O("o_dark")]]) },
        { name: "language", selector: ED_SEL([["auto", O("o_auto_lang")], ...["en", "es", "ca"].map((l) => [l, WI.NAMES[l]])]) },
      ] },
    ];
  }
  async _render() {
    if (!this._hass || !this._config) return;
    if (!customElements.get("ha-form") && !this._loading) {
      this._loading = true;
      try { const h = await window.loadCardHelpers?.(); const e = await h?.createCardElement({ type: "entities", entities: [] }); await e?.constructor?.getConfigElement?.(); } catch (e) { /* card helpers unavailable */ }
    }
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => { const k = `l_${s.name}`, v = T(WI.lang(this._hass, this._config), k); return v === k ? s.name : v; };
      this._form.computeHelper = (s) => { const k = `h_${s.name}`, v = T(WI.lang(this._hass, this._config), k); return v === k ? undefined : v; };
      this._form.addEventListener("value-changed", (ev) => {
        ev.stopPropagation();
        const v = { ...ev.detail.value };
        // all categories selected is the default, so nothing is stored
        if (Array.isArray(v.categories) && v.categories.length === Object.keys(CATS).length) delete v.categories;
        Object.keys(v).forEach((k) => { const x = v[k]; if (x === "" || x === undefined || x === null || (Array.isArray(x) && !x.length) || ED_DEF[k] === x) delete v[k]; });
        this._config = v;
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: v }, bubbles: true, composed: true }));
      });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    this._form.schema = this._schema(WI.lang(this._hass, this._config));
    const cats = this._config.categories !== undefined ? listOf(this._config.categories).map(catOf) : Object.keys(CATS);
    this._form.data = { ...ED_DEF, ...this._config, categories: cats };
  }
}
if (!customElements.get("wow-migrator-editor")) customElements.define("wow-migrator-editor", WowMigratorEditor);

if (!customElements.get("wow-migrator-card")) {
  customElements.define("wow-migrator-card", WowMigratorCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "wow-migrator-card", name: "WOW Migrator", description: T(WI.haLang(), "card_desc"), preview: false });
  console.info(`%c WOW-MIGRATOR %c v${WM_VERSION} `, "background:#FFC23D;color:#16130a;border-radius:3px 0 0 3px;padding:2px 4px", "background:#4ADE80;color:#0b0d12;border-radius:0 3px 3px 0;padding:2px 4px");
}
})();
