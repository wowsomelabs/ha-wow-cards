/*
 * Cover WOW Card for Home Assistant
 *   custom:cover-wow-card         shutters, blinds, venetian blinds, curtains and awnings (cover.*)
 *   custom:cover-wow-group-card   several covers drawn as one facade
 *
 * The window illustration is the control: dragging the cover sets a target, shown as a
 * ghost line, and the drawing then travels at the cover's real speed (learned from past
 * runs) with the remaining time. Venetian blinds tilt with a sideways drag; curtains
 * drag horizontally. Usual positions are learned from history and act as snap points
 * alongside 0 % and 100 %. Supported cover_type values: roller_shutter, roller_blind,
 * venetian, curtain and awning (the Spanish names of earlier versions are still accepted). Layouts: compact, row, tile and wide; layout: auto adapts. Tapping
 * opens a fullscreen dialog with a large control, history (24 h / 7 days) and habits.
 *
 * type: custom:cover-wow-card
 * entity: cover.office_shutter
 * cover_type: roller_shutter
 *
 * The group card shows several windows on one facade. With linked mode on (linked: true,
 * toggled in the UI), dragging one moves them all and a single ghost line spans every window.
 *
 * type: custom:cover-wow-group-card
 * entities: [cover.left_blind, cover.right_blind]
 */
(() => {
const CWC_VERSION = "1.2.1";
const WI = globalThis.__wowI18n; // from wow-core.js (deps: ["core"])
const WA = globalThis.__wowA11y; // from wow-core.js: accessible names and descriptions

const HR = 3600e3, MIN = 60e3, DAY = 864e5;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v) => (v === undefined || v === null || v === "" || isNaN(Number(v)) ? null : Number(v));
const f1 = (v) => (Math.round(v * 10) / 10).toString();
const fTime = (t, lang) => WI.time(t, lang);
const fWd = (t, lang) => { const s = new Date(t).toLocaleDateString(lang, { weekday: "short" }).replace(".", ""); return s.charAt(0).toUpperCase() + s.slice(1); };
const fDay = (t, lang) => new Date(t).toLocaleDateString(lang, { day: "numeric", month: "short" }).replace(".", "");
const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const vibrate = (ms) => { try { navigator.vibrate?.(ms); } catch (e) { /* vibration unsupported */ } };
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } },
};
const capFirst = (s) => (s ? String(s).charAt(0).toUpperCase() + String(s).slice(1) : s);
const fMinOfDay = (m) => { const r = Math.round(m / 5) * 5; return `${Math.floor(r / 60) % 24}:${String(r % 60).padStart(2, "0")}`; };

/* Registered properties so the illustration can animate: --cwo actual opening, --cwg target, --cwt slat tilt */
["--cwo", "--cwg", "--cwt"].forEach((n) => { try { window.CSS.registerProperty({ name: n, syntax: "<number>", inherits: true, initialValue: n === "--cwt" ? "1" : "0" }); } catch (e) { /* already registered */ } });

/* ---------- colors ---------- */
const RGB = { open: "251,191,36", closed: "129,140,248", moving: "56,189,248", off: "148,163,184" };
const C2 = { open: "#F97316", closed: "#6366F1", moving: "#6366F1", off: "#475569" };
const BAD = ["unavailable", "unknown"];
const F = { OPEN: 1, CLOSE: 2, SET: 4, STOP: 8, TOPEN: 16, TCLOSE: 32, TSTOP: 64, TSET: 128 };

/* ---------- cover types ---------- */
/* Drawing and behaviour of each type; its texts live in C_I18N (t_, th_, on_, off_, ing0_, ing1_, ao_, ac_, vo_, vc_, pr_) */
const TYPES = {
  roller_shutter: { fab: "#b4bcc8", axis: "y", ic: { open: "up", close: "down" }, order: ["open", "stop", "close"] },
  roller_blind: { fab: "#d8cbb2", axis: "y", ic: { open: "up", close: "down" }, order: ["open", "stop", "close"] },
  venetian: { fab: "#e4dfd6", axis: "y", ic: { open: "up", close: "down" }, order: ["open", "stop", "close"] },
  curtain: { fab: "#c9b49e", axis: "x", ic: { open: "apart", close: "join" }, order: ["open", "stop", "close"] },
  awning: { fab: "#c8643a", axis: "y", ic: { open: "down", close: "up" }, order: ["close", "stop", "open"] },
};
/* cover_type values of earlier versions, accepted forever so existing dashboards keep working */
const TYPE_ALIAS = { persiana: "roller_shutter", estor: "roller_blind", veneciana: "venetian", cortina: "curtain", toldo: "awning" }; // lang-allow
const normType = (t) => (TYPES[t] ? t : TYPE_ALIAS[t] || null);
const OPENINGS = ["center", "left", "right"];

/* ---------- UI strings (en · es · ca); shared ones live in wow-core.js ---------- */
const C_I18N = {
  en: {
    t_roller_shutter: "Roller shutter", th_roller_shutter: "Outdoor, with slats that roll up into a box", on_roller_shutter: "Up", off_roller_shutter: "Down", ing0_roller_shutter: "Raising…", ing1_roller_shutter: "Lowering…", ao_roller_shutter: "Raise", ac_roller_shutter: "Lower", vo_roller_shutter: "raise it", vc_roller_shutter: "lower it", pr_roller_shutter: "it",
    t_roller_blind: "Roller blind", th_roller_blind: "Fabric that rolls up inside the window", on_roller_blind: "Up", off_roller_blind: "Down", ing0_roller_blind: "Raising…", ing1_roller_blind: "Lowering…", ao_roller_blind: "Raise", ac_roller_blind: "Lower", vo_roller_blind: "raise it", vc_roller_blind: "lower it", pr_roller_blind: "it",
    t_venetian: "Venetian blind", th_venetian: "Slats that go up, down and tilt", on_venetian: "Up", off_venetian: "Down", ing0_venetian: "Raising…", ing1_venetian: "Lowering…", ao_venetian: "Raise", ac_venetian: "Lower", vo_venetian: "raise it", vc_venetian: "lower it", pr_venetian: "it",
    t_curtain: "Curtain", th_curtain: "Fabric drawn to the sides", on_curtain: "Open", off_curtain: "Closed", ing0_curtain: "Opening…", ing1_curtain: "Closing…", ao_curtain: "Open", ac_curtain: "Close", vo_curtain: "open it", vc_curtain: "close it", pr_curtain: "it",
    t_awning: "Awning", th_awning: "Outdoor canvas that gives shade", on_awning: "Extended", off_awning: "Retracted", ing0_awning: "Extending…", ing1_awning: "Retracting…", ao_awning: "Extend", ac_awning: "Retract", vo_awning: "extend it", vc_awning: "retract it", pr_awning: "it",
    o_center: "From the centre (two panels)", o_left: "Gathers to the left", o_right: "Gathers to the right",
    err_entity: 'Set "entity" (cover.*)', err_domain: "The entity must be a cover.*",
    err_entities: 'Set "entities" to one or more covers', err_all_cover: "Every entity must be a cover.*",
    no_reply: "No response. Check that nothing is blocking it.", send_fail_retry: "The command could not be sent. Please try again.", send_fail: "The command could not be sent.",
    on_pct: "{n} % {sl}", not_found: "{id} not found", slats_w: "Slats {w}", slats_hint: "Slats {w} · swipe sideways to tilt them", slats_pct: "Slats {n} %",
    tw_closed: "closed", tw_open: "open", tw_ajar: "half open", since_t: "since {t}", arriving: "arriving",
    usual_card: "You usually {v} around {t}", act_open: "Open", act_close: "Close", act_stop: "Stop",
    art_aria: ". Drag or use the arrow keys to move it", art_tilt: ". Swipe sideways to tilt the slats", kb_details: ". Enter: details",
    title_x: "Drag sideways on the illustration · tap for details", title_y: "Drag up or down on the illustration · tap for details",
    slats: "Slats", sl_closed: "Closed", sl_half: "Half", sl_open: "Open", last_change: "Last change {t}",
    since_state: "{s} since {t}", as_is: "In this position", until_on: "Until fully {sl}", until_pct: "To {n} %", eta_left: "≈ {n} s left",
    usual_pos: "Usual position", back_online: "You can move it from here once the connection is back.",
    drag_hint_x: "Drag sideways on the illustration to leave it where you want", drag_hint_y: "Drag up or down on the illustration to leave it where you want",
    drag_tilt: " · sideways tilts the slats", tap_art: "Tap the illustration to open or close",
    empty: "There is no history yet. As soon as you move {pr}, you will see here when and how far.",
    ins_moved: { one: "In {r} it moved <b>{n} time</b>.", other: "In {r} it moved <b>{n} times</b>." }, ins_still: "It has not moved in {r}.",
    ins_state_off: "{sl} for <b>{d}</b>", ins_full_on: "fully {sl} for <b>{d}</b>", ins_half: "half-way for <b>{d}</b>", ins_been: " It has been {l}.", and: " and ",
    hab_part: "{v} around <b>{t}</b>", hab_usual: " You usually {l}.", ins_off: " It was offline for {d}.",
    moves: "Moves", s_time_off: "Time {sl}", s_full_on: "Fully {sl}", avg_pos: "Average position", at_pct: "At {n} %", from_pct: "from {n} %",
    position: "Position", summary: "Summary", no_data: "no data", off_l: "offline", moving_l: "moving",
    l_entity: "Shutter, blind, curtain or awning", l_opening: "How the curtain opens", l_invert_position: "Invert the position", l_travel_time: "Time from end to end",
    l_show_buttons: "Raise, stop and lower buttons", l_fabric_color: "Fabric colour", l_sun_entity: "Sun (day and night in the illustration)",
    h_invert_position: "For motors that report 100 % when closed.", h_travel_time: "Only until the card learns the real speed from the first long run.",
    h_fabric_color: "In hexadecimal, for example #2F6B5E. Empty: the default colour.", h_tap_action: "The illustration can always be dragged; this is for the rest of the card.",
    o_auto_fit: "Automatic (adapts)", o_compact: "Compact · 6 × 2", o_row: "Row · 6 × 1", o_tile: "Tile · 6 × 4", o_wide: "Wide · 12 × 2", o_toggle: "Open or close",
    type: "Type", type_hint: "Hover to see it move", auto_hint: "From the name and device type: {t}",
    card_desc: "Shutters, blinds, venetians, curtains and awnings: drag the illustration and the window moves at its real speed.",
    g_hint_linked: "Together: drag one and they all move", g_hint_apart: "Separately: each one on its own", g_windows: "Windows",
    g_drag: ". Drag to move it", g_linked: " (they all move together)", g_title: "{w} · drag to move it{l} · tap for details", g_title_l: " (and the others)", g_off: "{w} · offline",
    g_all: "all", g_n_windows: "{n} windows", g_all_moving: "All moving", g_m_moving: "{m} of {n} moving", g_ready_in: " · ready in ≈ {s} s", g_arriving: " · arriving",
    g_all_closed: "All closed", g_closed: "Closed", g_all_open: "All open", g_some_open: "{o} of {n} open · average {a} %", g_n_off: " · {n} offline",
    g_together: "Together", g_separate: "Separate", g_lk_on: "Dragging one window moves them all. Tap to move them separately", g_lk_off: "Each window moves on its own. Tap to move them all together",
    g_btn: "{a} all", g_stop_all: "Stop all",
    gl_entities: "Windows", gl_linked: "Start with “Together” on", gl_show_buttons: "Buttons for all", gl_travel_time: "Time they take from end to end",
    gh_name: "Empty: the word they all share, for example “Office”.", gh_entities: "In the order they are on the wall, from left to right.", gh_travel_time: "Only until the card learns the real speed of each motor.",
    o_g_split: "Windows on one side, controls on the other", o_g_stacked: "Controls on top, windows below",
    card_desc_group: "Every shutter, blind or curtain in a room on one facade. With “Together”, drag one and they all move.",
  },
  es: {
    t_roller_shutter: "Persiana", th_roller_shutter: "Exterior, de lamas que se enrollan en un cajón", on_roller_shutter: "Subida", off_roller_shutter: "Bajada", ing0_roller_shutter: "Subiendo…", ing1_roller_shutter: "Bajando…", ao_roller_shutter: "Subir", ac_roller_shutter: "Bajar", vo_roller_shutter: "subirla", vc_roller_shutter: "bajarla", pr_roller_shutter: "la",
    t_roller_blind: "Estor", th_roller_blind: "Tela enrollable por dentro de la ventana", on_roller_blind: "Subido", off_roller_blind: "Bajado", ing0_roller_blind: "Subiendo…", ing1_roller_blind: "Bajando…", ao_roller_blind: "Subir", ac_roller_blind: "Bajar", vo_roller_blind: "subirlo", vc_roller_blind: "bajarlo", pr_roller_blind: "lo",
    t_venetian: "Veneciana", th_venetian: "Lamas que suben, bajan y se giran", on_venetian: "Subida", off_venetian: "Bajada", ing0_venetian: "Subiendo…", ing1_venetian: "Bajando…", ao_venetian: "Subir", ac_venetian: "Bajar", vo_venetian: "subirla", vc_venetian: "bajarla", pr_venetian: "la",
    t_curtain: "Cortina", th_curtain: "Tela que se recoge a los lados", on_curtain: "Abierta", off_curtain: "Cerrada", ing0_curtain: "Abriendo…", ing1_curtain: "Cerrando…", ao_curtain: "Abrir", ac_curtain: "Cerrar", vo_curtain: "abrirla", vc_curtain: "cerrarla", pr_curtain: "la",
    t_awning: "Toldo", th_awning: "Lona exterior que da sombra", on_awning: "Extendido", off_awning: "Recogido", ing0_awning: "Extendiendo…", ing1_awning: "Recogiendo…", ao_awning: "Extender", ac_awning: "Recoger", vo_awning: "extenderlo", vc_awning: "recogerlo", pr_awning: "lo",
    o_center: "Al centro (dos hojas)", o_left: "Se recoge a la izquierda", o_right: "Se recoge a la derecha",
    err_entity: 'Indica "entity" (cover.*)', err_domain: "La entidad tiene que ser un cover.*",
    err_entities: 'Indica "entities" con una o más covers', err_all_cover: "Todas las entidades tienen que ser cover.*",
    no_reply: "No ha respondido. Revisa que nada {pr} bloquee.", send_fail_retry: "No se ha podido enviar la orden. Inténtalo de nuevo.", send_fail: "No se ha podido enviar la orden.",
    on_pct: "{s} al {n} %", not_found: "No encuentro {id}", slats_w: "Lamas {w}", slats_hint: "Lamas {w} · desliza de lado para girarlas", slats_pct: "Lamas {n} %",
    tw_closed: "cerradas", tw_open: "abiertas", tw_ajar: "entreabiertas", since_t: "desde las {t}", arriving: "llegando",
    usual_card: "Sueles {v} sobre las {t}", act_open: "Abrir", act_close: "Cerrar", act_stop: "Parar",
    art_aria: ". Arrastra o usa las flechas para moverla", art_tilt: ". Desliza de lado para girar las lamas", kb_details: ". Intro: detalles",
    title_x: "Arrastra de lado en el dibujo · toca para ver los detalles", title_y: "Arrastra arriba o abajo en el dibujo · toca para ver los detalles",
    slats: "Lamas", sl_closed: "Cerradas", sl_half: "A medias", sl_open: "Abiertas", last_change: "Último cambio {t}",
    since_state: "{s} desde las {t}", as_is: "Así", until_on: "Hasta {sl}", until_pct: "Hasta el {n} %", eta_left: "faltan ≈ {n} s",
    usual_pos: "Posición habitual", back_online: "Cuando vuelva la conexión podrás moverla desde aquí.",
    drag_hint_x: "Arrastra de lado en el dibujo para dejarla donde quieras", drag_hint_y: "Arrastra arriba o abajo en el dibujo para dejarla donde quieras",
    drag_tilt: " · de lado gira las lamas", tap_art: "Toca el dibujo para abrir o cerrar",
    empty: "Todavía no hay historial. En cuanto {pr} muevas, verás aquí cuándo y hasta dónde.",
    ins_moved: { one: "En {r} se ha movido <b>{n} vez</b>.", other: "En {r} se ha movido <b>{n} veces</b>." }, ins_still: "En {r} no se ha movido.",
    ins_state_off: "{sl} <b>{d}</b>", ins_full_on: "{sl} del todo <b>{d}</b>", ins_half: "a medias <b>{d}</b>", ins_been: " Ha estado {l}.", and: " y ",
    hab_part: "{v} sobre las <b>{t}</b>", hab_usual: " Sueles {l}.", ins_off: " Estuvo sin conexión {d}.",
    moves: "Movimientos", s_time_off: "Tiempo {sl}", s_full_on: "{s} del todo", avg_pos: "Posición media", at_pct: "Al {n} %", from_pct: "desde {n} %",
    position: "Posición", summary: "Resumen", no_data: "sin datos", off_l: "sin conexión", moving_l: "moviéndose",
    l_entity: "Persiana, estor, cortina o toldo", l_opening: "Cómo se abre la cortina", l_invert_position: "Invertir la posición", l_travel_time: "Lo que tarda de punta a punta",
    l_show_buttons: "Botones de subir, parar y bajar", l_fabric_color: "Color de la tela", l_sun_entity: "Sol (día y noche en el dibujo)",
    h_invert_position: "Para motores que dicen 100 % cuando está cerrada.", h_travel_time: "Solo hasta que la tarjeta aprenda la velocidad real con el primer recorrido largo.",
    h_fabric_color: "En hexadecimal, por ejemplo #2F6B5E. Vacío: el color de serie.", h_tap_action: "El dibujo siempre se arrastra; esto es para el resto de la tarjeta.",
    o_auto_fit: "Automático (se adapta)", o_compact: "Compacto · 6 × 2", o_row: "Fila · 6 × 1", o_tile: "Tarjeta · 6 × 4", o_wide: "Ancho · 12 × 2", o_toggle: "Abrir o cerrar",
    type: "Tipo", type_hint: "Pasa por encima para verla moverse", auto_hint: "Según el nombre y el tipo de dispositivo: {t}",
    card_desc: "Persianas, estores, venecianas, cortinas y toldos: arrastra en el dibujo y la ventana viaja a su velocidad real.",
    g_hint_linked: "Juntas: arrastra una y se mueven todas", g_hint_apart: "Por separado: cada una a su aire", g_windows: "Ventanas",
    g_drag: ". Arrastra para moverla", g_linked: " (se mueven todas juntas)", g_title: "{w} · arrastra para moverla{l} · toca para ver detalles", g_title_l: " (y las demás)", g_off: "{w} · sin conexión",
    g_all: "todas", g_n_windows: "{n} ventanas", g_all_moving: "Todas en marcha", g_m_moving: "{m} de {n} en marcha", g_ready_in: " · listas en ≈ {s} s", g_arriving: " · llegando",
    g_all_closed: "Todas cerradas", g_closed: "Cerradas", g_all_open: "Todas abiertas", g_some_open: "{o} de {n} abiertas · media {a} %", g_n_off: " · {n} sin conexión",
    g_together: "Juntas", g_separate: "Separadas", g_lk_on: "Arrastrar una ventana mueve todas. Toca para moverlas por separado", g_lk_off: "Cada ventana se mueve sola. Toca para moverlas todas juntas",
    g_btn: "{a} todas", g_stop_all: "Parar todas",
    gl_entities: "Ventanas", gl_linked: "Empezar con «Juntas» activado", gl_show_buttons: "Botones para todas", gl_travel_time: "Lo que tardan de punta a punta",
    gh_name: "Vacío: la palabra que comparten todas, por ejemplo «Despacho».", gh_entities: "En el orden en que están en la pared, de izquierda a derecha.", gh_travel_time: "Solo hasta que la tarjeta aprenda la velocidad real de cada motor.",
    o_g_split: "Ventanas a un lado, mandos al otro", o_g_stacked: "Mandos arriba, ventanas debajo",
    card_desc_group: "Todas las persianas, estores o cortinas de una habitación en una fachada. Con «Juntas», arrastras una y se mueven todas.",
  },
  ca: {
    t_roller_shutter: "Persiana", th_roller_shutter: "Exterior, de lames que s'enrotllen en un calaix", on_roller_shutter: "Pujada", off_roller_shutter: "Baixada", ing0_roller_shutter: "Pujant…", ing1_roller_shutter: "Baixant…", ao_roller_shutter: "Pujar", ac_roller_shutter: "Baixar", vo_roller_shutter: "pujar-la", vc_roller_shutter: "baixar-la", pr_roller_shutter: "la",
    t_roller_blind: "Estor", th_roller_blind: "Tela enrotllable per dins de la finestra", on_roller_blind: "Pujat", off_roller_blind: "Baixat", ing0_roller_blind: "Pujant…", ing1_roller_blind: "Baixant…", ao_roller_blind: "Pujar", ac_roller_blind: "Baixar", vo_roller_blind: "pujar-lo", vc_roller_blind: "baixar-lo", pr_roller_blind: "el",
    t_venetian: "Veneciana", th_venetian: "Lames que pugen, baixen i giren", on_venetian: "Pujada", off_venetian: "Baixada", ing0_venetian: "Pujant…", ing1_venetian: "Baixant…", ao_venetian: "Pujar", ac_venetian: "Baixar", vo_venetian: "pujar-la", vc_venetian: "baixar-la", pr_venetian: "la",
    t_curtain: "Cortina", th_curtain: "Tela que es recull als costats", on_curtain: "Oberta", off_curtain: "Tancada", ing0_curtain: "Obrint…", ing1_curtain: "Tancant…", ao_curtain: "Obrir", ac_curtain: "Tancar", vo_curtain: "obrir-la", vc_curtain: "tancar-la", pr_curtain: "la",
    t_awning: "Tendal", th_awning: "Lona exterior que fa ombra", on_awning: "Estès", off_awning: "Recollit", ing0_awning: "Estenent…", ing1_awning: "Recollint…", ao_awning: "Estendre", ac_awning: "Recollir", vo_awning: "estendre'l", vc_awning: "recollir-lo", pr_awning: "el",
    o_center: "Al centre (dues fulles)", o_left: "Es recull a l'esquerra", o_right: "Es recull a la dreta",
    err_entity: 'Indica "entity" (cover.*)', err_domain: "L'entitat ha de ser un cover.*",
    err_entities: 'Indica "entities" amb un o més covers', err_all_cover: "Totes les entitats han de ser cover.*",
    no_reply: "No ha respost. Comprova que res no {pr} bloquegi.", send_fail_retry: "No s'ha pogut enviar l'ordre. Torna-ho a provar.", send_fail: "No s'ha pogut enviar l'ordre.",
    on_pct: "{s} al {n} %", not_found: "No trobo {id}", slats_w: "Lames {w}", slats_hint: "Lames {w} · llisca de costat per girar-les", slats_pct: "Lames {n} %",
    tw_closed: "tancades", tw_open: "obertes", tw_ajar: "entreobertes", since_t: "des de les {t}", arriving: "arribant",
    usual_card: "Acostumes a {v} cap a les {t}", act_open: "Obrir", act_close: "Tancar", act_stop: "Aturar",
    art_aria: ". Arrossega o fes servir les fletxes per moure-la", art_tilt: ". Llisca de costat per girar les lames", kb_details: ". Retorn: detalls",
    title_x: "Arrossega de costat al dibuix · toca per veure els detalls", title_y: "Arrossega amunt o avall al dibuix · toca per veure els detalls",
    slats: "Lames", sl_closed: "Tancades", sl_half: "A mitges", sl_open: "Obertes", last_change: "Últim canvi {t}",
    since_state: "{s} des de les {t}", as_is: "Així", until_on: "Fins a {sl}", until_pct: "Fins al {n} %", eta_left: "falten ≈ {n} s",
    usual_pos: "Posició habitual", back_online: "Quan torni la connexió la podràs moure des d'aquí.",
    drag_hint_x: "Arrossega de costat al dibuix per deixar-la on vulguis", drag_hint_y: "Arrossega amunt o avall al dibuix per deixar-la on vulguis",
    drag_tilt: " · de costat gira les lames", tap_art: "Toca el dibuix per obrir o tancar",
    empty: "Encara no hi ha historial. Quan {pr} moguis, veuràs aquí quan i fins on.",
    ins_moved: { one: "En {r} s'ha mogut <b>{n} vegada</b>.", other: "En {r} s'ha mogut <b>{n} vegades</b>." }, ins_still: "En {r} no s'ha mogut.",
    ins_state_off: "{sl} <b>{d}</b>", ins_full_on: "{sl} del tot <b>{d}</b>", ins_half: "a mitges <b>{d}</b>", ins_been: " Ha estat {l}.", and: " i ",
    hab_part: "{v} cap a les <b>{t}</b>", hab_usual: " Acostumes a {l}.", ins_off: " Va estar sense connexió {d}.",
    moves: "Moviments", s_time_off: "Temps {sl}", s_full_on: "{s} del tot", avg_pos: "Posició mitjana", at_pct: "Al {n} %", from_pct: "des de {n} %",
    position: "Posició", summary: "Resum", no_data: "sense dades", off_l: "sense connexió", moving_l: "movent-se",
    l_entity: "Persiana, estor, cortina o tendal", l_opening: "Com s'obre la cortina", l_invert_position: "Invertir la posició", l_travel_time: "El que triga d'una punta a l'altra",
    l_show_buttons: "Botons de pujar, aturar i baixar", l_fabric_color: "Color de la tela", l_sun_entity: "Sol (dia i nit al dibuix)",
    h_invert_position: "Per a motors que diuen 100 % quan és tancada.", h_travel_time: "Només fins que la targeta aprengui la velocitat real amb el primer recorregut llarg.",
    h_fabric_color: "En hexadecimal, per exemple #2F6B5E. Buit: el color de sèrie.", h_tap_action: "El dibuix sempre es pot arrossegar; això és per a la resta de la targeta.",
    o_auto_fit: "Automàtic (s'adapta)", o_compact: "Compacte · 6 × 2", o_row: "Fila · 6 × 1", o_tile: "Targeta · 6 × 4", o_wide: "Ample · 12 × 2", o_toggle: "Obrir o tancar",
    type: "Tipus", type_hint: "Passa-hi per sobre per veure-la moure's", auto_hint: "Segons el nom i el tipus de dispositiu: {t}",
    card_desc: "Persianes, estors, venecianes, cortines i tendals: arrossega al dibuix i la finestra es mou a la seva velocitat real.",
    g_hint_linked: "Juntes: n'arrossegues una i es mouen totes", g_hint_apart: "Per separat: cadascuna al seu aire", g_windows: "Finestres",
    g_drag: ". Arrossega per moure-la", g_linked: " (es mouen totes juntes)", g_title: "{w} · arrossega per moure-la{l} · toca per veure detalls", g_title_l: " (i les altres)", g_off: "{w} · sense connexió",
    g_all: "totes", g_n_windows: "{n} finestres", g_all_moving: "Totes en marxa", g_m_moving: "{m} de {n} en marxa", g_ready_in: " · llestes en ≈ {s} s", g_arriving: " · arribant",
    g_all_closed: "Totes tancades", g_closed: "Tancades", g_all_open: "Totes obertes", g_some_open: "{o} de {n} obertes · mitjana {a} %", g_n_off: " · {n} sense connexió",
    g_together: "Juntes", g_separate: "Separades", g_lk_on: "Arrossegar una finestra les mou totes. Toca per moure-les per separat", g_lk_off: "Cada finestra es mou sola. Toca per moure-les totes juntes",
    g_btn: "{a} totes", g_stop_all: "Aturar totes",
    gl_entities: "Finestres", gl_linked: "Començar amb «Juntes» activat", gl_show_buttons: "Botons per a totes", gl_travel_time: "El que triguen d'una punta a l'altra",
    gh_name: "Buit: la paraula que comparteixen totes, per exemple «Despatx».", gh_entities: "En l'ordre en què són a la paret, d'esquerra a dreta.", gh_travel_time: "Només fins que la targeta aprengui la velocitat real de cada motor.",
    o_g_split: "Finestres a un costat, comandaments a l'altre", o_g_stacked: "Comandaments a dalt, finestres a sota",
    card_desc_group: "Totes les persianes, estors o cortines d'una habitació en una façana. Amb «Juntes», n'arrossegues una i es mouen totes.",
  },
};
const T = (lg, k, v) => WI.t(C_I18N, lg, k, v);
const typeLabel = (lg, t) => T(lg, `t_${t}`);
/* A type's drawing data plus its texts in one language (cached) */
const TT = {};
function typeT(type, lg) {
  const k = `${type}|${lg}`;
  if (TT[k]) return TT[k];
  const f = (p) => T(lg, `${p}_${type}`);
  return (TT[k] = { ...TYPES[type], label: f("t"), hint: f("th"), on: f("on"), off: f("off"), ing: [f("ing0"), f("ing1")], a: { open: f("ao"), close: f("ac") }, vo: f("vo"), vc: f("vc"), pr: f("pr") });
}
function guessType(st, id, name) {
  const s = `${name || ""} ${id || ""} ${st?.attributes?.friendly_name || ""}`.toLowerCase();
  if (/toldo|awning|pergol|parasol/.test(s)) return "awning";
  if (/cortin|curtain|drape/.test(s)) return "curtain";
  if (/venec|venet|lama|slat/.test(s)) return "venetian";
  if (/estor|\bstor|screen|roller blind|shade|blind/.test(s)) return "roller_blind";
  if (/persian|shutter|rollo/.test(s)) return "roller_shutter";
  const dc = st?.attributes?.device_class, feat = num(st?.attributes?.supported_features) || 0;
  if (dc === "awning") return "awning";
  if (dc === "curtain") return "curtain";
  if (feat & (F.TSET | F.TOPEN)) return "venetian";
  if (dc === "shade") return "roller_blind";
  if (dc === "blind") return "roller_blind";
  return "roller_shutter";
}

/* ---------- icons (viewBox 24) ---------- */
const IC = {
  up: '<path d="M12 19V5.5M6.5 11 12 5.5 17.5 11"/>',
  down: '<path d="M12 5v13.5M6.5 13l5.5 5.5 5.5-5.5"/>',
  stop: '<rect class="f" x="7" y="7" width="10" height="10" rx="2.2"/>',
  apart: '<path d="M12 5v14"/><path d="M9 12H3.5M5.8 9.2 3 12l2.8 2.8M15 12h5.5M18.2 9.2 21 12l-2.8 2.8"/>',
  join: '<path d="M12 5v14"/><path d="M3 12h6M6.5 9.2 9.3 12l-2.8 2.8M21 12h-6M17.5 9.2 14.7 12l2.8 2.8"/>',
  off: '<path d="M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 5.2-2.7M19 12.9a10 10 0 0 0-2-1.5M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8a15 15 0 0 0-11.3-3.8M2 2l20 20"/><circle class="f" cx="12" cy="20" r="1.3"/>',
  retry: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v3.8h3.8"/>',
  star: '<path class="f" d="m12 4.5 2.2 4.6 5 .6-3.7 3.4 1 5-4.5-2.5-4.5 2.5 1-5L4.8 9.7l5-.6z"/>',
};
const ico = (k, cls = "ico") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[k] || ""}</svg>`;

/* =====================================================================
 * Window illustration (viewBox 100). --cwo = actual opening (0-1), --cwg = target, --cwt = slat tilt
 * ===================================================================== */
const GEO = {
  win: { x: 21, y: 15, w: 58, h: 60 },
  awning: { x: 29, y: 41, w: 42, h: 36 },
  aw: { top: 15, len: 52 },
  cur: { l: 15, r: 85, c: 50, min: 0.16 },
};
function winSvg(type, u, opening = "center") {
  const G = type === "awning" ? GEO.awning : GEO.win;
  const X2 = G.x + G.w, Y2 = G.y + G.h;
  let defs = `<linearGradient id="sk${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sky1)"/><stop offset="1" style="stop-color:var(--sky2)"/></linearGradient>`
    + `<linearGradient id="lp${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:rgba(255,200,95,.8)"/><stop offset="1" style="stop-color:rgba(255,200,95,0)"/></linearGradient>`
    + `<clipPath id="cp${u}"><rect x="${G.x}" y="${G.y}" width="${G.w}" height="${G.h}"/></clipPath>`;
  const st = [[.16, .18], [.38, .3], [.72, .12], [.86, .42], [.55, .55]].map(([a, b]) => `<circle cx="${f1(G.x + a * G.w)}" cy="${f1(G.y + b * G.h)}" r=".7"/>`).join("");
  const glass = `<rect class="frm" x="${G.x - 3.5}" y="${G.y - 3.5}" width="${G.w + 7}" height="${G.h + 7}" rx="3"/>`
    + `<rect x="${G.x}" y="${G.y}" width="${G.w}" height="${G.h}" fill="url(#sk${u})"/><g class="stars">${st}</g>`
    + `<path class="mul" d="M${G.x + G.w / 2} ${G.y}v${G.h}"/>`;
  const sill = `<rect class="frm" x="${G.x - 8}" y="${Y2 + 2}" width="${G.w + 16}" height="4" rx="1.6"/>`;
  let body = "", ghost = "", edge = "", head = "";
  const vert = (inner) => `<g clip-path="url(#cp${u})"><g class="sh"><g class="mvY">${inner}</g></g><g class="gw"><g class="gh mvY"><rect class="ghf" x="${G.x}" y="${G.y}" width="${G.w}" height="${G.h}"/></g></g></g>`;
  switch (type) {
    case "roller_blind":
      body = vert(`<rect class="fb tr" x="${G.x}" y="${G.y}" width="${G.w}" height="${G.h}"/><path class="tx" d="M${G.x} ${G.y + 20}h${G.w}M${G.x} ${G.y + 40}h${G.w}"/><rect class="bar" x="${G.x - 1}" y="${Y2 - 2.6}" width="${G.w + 2}" height="2.6" rx="1.3"/><rect class="bar" x="47" y="${Y2 - 1.2}" width="6" height="2.2" rx="1"/>`);
      head = `<rect class="box" x="${G.x - 2}" y="${G.y - 4.5}" width="${G.w + 4}" height="5" rx="2.5"/>`;
      break;
    case "venetian": {
      let sl = "";
      for (let y = G.y + 2.6; y < Y2 - 3; y += 3.9) sl += `<rect class="sl2" x="${G.x}" y="${f1(y - 1.7)}" width="${G.w}" height="3.4" rx="1.1"/>`;
      body = vert(`<path class="ld" d="M33 ${G.y}v${G.h}M67 ${G.y}v${G.h}"/>${sl}<rect class="bar" x="${G.x}" y="${Y2 - 2.8}" width="${G.w}" height="2.8" rx="1"/>`);
      head = `<rect class="box" x="${G.x - 2}" y="${G.y - 4.5}" width="${G.w + 4}" height="5" rx="1.5"/>`;
      break;
    }
    case "curtain": {
      const C = GEO.cur, top = 12, H = 72;
      const folds = (a, b) => { let d = ""; for (let x = a + 3.5; x < b - 1; x += 3.5) d += `M${f1(x)} ${top}v${H}`; return d; };
      const panel = (a, b, cls) => `<g class="${cls}"><rect class="fb" x="${a}" y="${top}" width="${b - a}" height="${H}"/><path class="fold" vector-effect="non-scaling-stroke" d="${folds(a, b)}"/></g>`;
      const gpanel = (a, b, cls) => `<g class="${cls}"><rect class="ghf" x="${a}" y="${top}" width="${b - a}" height="${H}"/></g>`;
      if (opening === "left") { body = `<g class="sh">${panel(C.l, C.r, "cL1")}</g>`; ghost = gpanel(C.l, C.r, "cL1"); edge = `<path class="ge eL1" d="M${C.l} ${top}v${H}"/>`; }
      else if (opening === "right") { body = `<g class="sh">${panel(C.l, C.r, "cR1")}</g>`; ghost = gpanel(C.l, C.r, "cR1"); edge = `<path class="ge eR1" d="M${C.r} ${top}v${H}"/>`; }
      else { body = `<g class="sh">${panel(C.l, C.c, "cL")}${panel(C.c, C.r, "cR")}</g>`; ghost = gpanel(C.l, C.c, "cL") + gpanel(C.c, C.r, "cR"); edge = `<path class="ge eL" d="M${C.l} ${top}v${H}"/><path class="ge eR" d="M${C.r} ${top}v${H}"/>`; }
      ghost = `<g class="gw"><g class="gh">${ghost}</g>${edge}</g>`;
      head = `<path class="rod" d="M10 10.5h80"/><circle class="fin" cx="10" cy="10.5" r="2"/><circle class="fin" cx="90" cy="10.5" r="2"/>`;
      return wrap(type, u, defs, `<path class="lp" d="M${G.x + 2} ${Y2 + 7}h${G.w - 4}l11 15H${G.x - 9}z" fill="url(#lp${u})"/>${glass}${sill}${body}${ghost}${head}`);
    }
    case "awning": {
      const A = GEO.aw;
      defs += `<pattern id="st${u}" width="9.5" height="10" patternUnits="userSpaceOnUse"><rect width="9.5" height="10" class="stA"/><rect x="4.75" width="4.75" height="10" class="stB"/></pattern>`;
      let val = `M12 ${A.top}h76v3`;
      for (let i = 0; i < 10; i++) val += "q-3.8 5 -7.6 0";
      val += "z";
      const wall = `<rect class="wall" x="4" y="4" width="92" height="88" rx="4"/>`;
      body = `${wall}${glass}<rect class="shd" x="${G.x}" y="${G.y}" width="${G.w}" height="${G.h}"/>${sill}<ellipse class="gsh" cx="50" cy="${Y2 + 13}" rx="38" ry="3.4"/>`
        + `<g class="sh"><g class="awc"><rect x="12" y="${A.top}" width="76" height="${A.len}" fill="url(#st${u})"/><rect class="awl" x="12" y="${A.top}" width="76" height="${A.len}"/></g><g class="awv"><path d="${val}" fill="url(#st${u})" class="awe"/></g></g>`
        + `<g class="gw"><g class="gh"><g class="awc"><rect class="ghf" x="12" y="${A.top}" width="76" height="${A.len}"/></g></g><path class="ge eA" d="M12 ${A.top + 3}h76"/></g>`
        + `<rect class="box" x="9" y="${A.top - 6}" width="82" height="6.5" rx="2.2"/>`;
      return wrap(type, u, defs, body);
    }
    default: { // roller_shutter
      let sl = "";
      for (let y = G.y + 3.8; y < Y2 - 3; y += 3.8) sl += `M${G.x} ${f1(y)}h${G.w}`;
      body = vert(`<rect class="fb" x="${G.x}" y="${G.y}" width="${G.w}" height="${G.h}"/><path class="sl" d="${sl}"/><rect class="bar" x="${G.x}" y="${Y2 - 3}" width="${G.w}" height="3" rx="1"/>`);
      head = `<rect class="box" x="${G.x - 4}" y="${G.y - 8.5}" width="${G.w + 8}" height="9" rx="2"/>`;
    }
  }
  edge = `<g class="gw"><path class="ge eY" d="M${G.x} ${Y2}h${G.w}"/></g>`;
  return wrap(type, u, defs, `<path class="lp" d="M${G.x + 2} ${Y2 + 7}h${G.w - 4}l11 15H${G.x - 9}z" fill="url(#lp${u})"/>${glass}${sill}${body}${edge}${head}`);
}
function wrap(type, u, defs, body) {
  return `<svg class="win t-${type}" viewBox="0 0 100 100" aria-hidden="true"><defs>${defs}</defs>${body}</svg>`;
}
/* Maps a point on the illustration to % open */
function valueAt(type, opening, x, y) {
  if (type === "awning") return clamp((y - GEO.aw.top - 3) / GEO.aw.len, 0, 1);
  if (type === "curtain") {
    const C = GEO.cur, half = C.c - C.l, full = C.r - C.l;
    let frac;
    if (opening === "left") frac = (x - C.l) / full;
    else if (opening === "right") frac = (C.r - x) / full;
    else frac = (half - Math.abs(x - C.c)) / half;
    const c = (frac - C.min) / (1 - C.min);
    return clamp(1 - c, 0, 1);
  }
  const G = GEO.win;
  return clamp(1 - (y - G.y) / G.h, 0, 1);
}

const WIN_CSS = `
svg.win{display:block;width:100%;height:100%;overflow:visible;--x:var(--cwo);transition:--cwo var(--od,.6s) var(--oe,cubic-bezier(.4,0,.2,1)),--cwt .55s cubic-bezier(.4,0,.2,1)}
svg.win.nt{transition:none}
.win .sh{--x:var(--cwo)}
.win .gh,.win .ge{--x:var(--cwg)}
.win .frm{fill:var(--frame);stroke:var(--line);stroke-width:.8}
.win .mul{stroke:var(--frame);stroke-width:2.2}
.win .stars{fill:#fff;opacity:0;transition:opacity .8s}
.win.night .stars{opacity:.85}
.win .lp{opacity:calc(var(--cwo) * var(--sun,1) * .9)}
.win .fb{fill:var(--fab)}
.win .fb.tr{fill-opacity:.97}
.win .sl,.win .tx,.win .fold{fill:none;stroke:var(--ink);stroke-width:.7}
.win .tx{opacity:.5}
.win .fold{stroke-width:1.1}
.win .ld{fill:none;stroke:var(--ink);stroke-width:.5}
.win .sl2{fill:var(--fab);stroke:var(--ink);stroke-width:.35;transform-box:fill-box;transform-origin:center;transform:scaleY(calc(1 - var(--cwt) * .82))}
.win .bar{fill:var(--boxc);stroke:var(--line);stroke-width:.5}
.win .box{fill:var(--boxc);stroke:var(--line);stroke-width:.7}
.win .rod{stroke:var(--boxc);stroke-width:2.2;stroke-linecap:round}
.win .fin{fill:var(--boxc)}
.win .mvY{transform:translateY(calc(var(--x) * -60px))}
.win .cL{transform-origin:15px 0;transform:scaleX(calc(.16 + (1 - var(--x)) * .84))}
.win .cR{transform-origin:85px 0;transform:scaleX(calc(.16 + (1 - var(--x)) * .84))}
.win .cL1{transform-origin:15px 0;transform:scaleX(calc(.16 + (1 - var(--x)) * .84))}
.win .cR1{transform-origin:85px 0;transform:scaleX(calc(.16 + (1 - var(--x)) * .84))}
.win .eY{transform:translateY(calc(var(--cwg) * -60px))}
.win .eL{transform:translateX(calc((.16 + (1 - var(--cwg)) * .84) * 35px))}
.win .eR{transform:translateX(calc((.16 + (1 - var(--cwg)) * .84) * -35px))}
.win .eL1{transform:translateX(calc((.16 + (1 - var(--cwg)) * .84) * 70px))}
.win .eR1{transform:translateX(calc((.16 + (1 - var(--cwg)) * .84) * -70px))}
.win .wall{fill:var(--wallc)}
.win .stA{fill:var(--fab)}
.win .stB{fill:var(--cream)}
.win .awc{transform-origin:0 15px;transform:scaleY(calc(.02 + var(--x) * .98))}
.win .awl{fill:none;stroke:var(--ink);stroke-width:.5}
.win .awv{transform:translateY(calc(var(--x) * 52px))}
.win .awe{stroke:var(--ink);stroke-width:.4}
.win .eA{transform:translateY(calc(var(--cwg) * 52px))}
.win .shd{fill:#000;opacity:calc(var(--cwo) * .45)}
.win .gsh{fill:#000;opacity:calc(var(--cwo) * .28)}
.win .gw{opacity:0;transition:opacity .2s}
.win.g-on .gw{opacity:1}
.win .ghf{fill:rgba(var(--gc),.16)}
.win.t-curtain .ghf,.win.t-awning .ghf{fill:rgba(var(--gc),.08)}
.win .ge{fill:none;stroke:rgb(var(--gc));stroke-width:1.6;stroke-dasharray:3 2.2;stroke-linecap:round}
.win.day{--sky1:#5aaef0;--sky2:#cfe8fb;--sun:1}
.win.night{--sky1:#070d24;--sky2:#22305c;--sun:0}
.win.t-awning .lp{display:none}
.win.off{filter:grayscale(1);opacity:.5}
`;
const INK_CSS = `
.dk{--line:rgba(255,255,255,.28);--frame:#2d323e;--boxc:#454c5b;--wallc:#1d2129;--ink:rgba(0,0,0,.32);--cream:#d9d2c3;--gc:56,189,248}
.dk .win,.dk.win{--fab:color-mix(in srgb,var(--fabc,#b4bcc8) 80%,#000)}
.lt .win,.lt.win{--fab:var(--fabc,#b4bcc8)}
.lt{--line:rgba(15,23,42,.22);--frame:#e3e8ef;--boxc:#c8cfda;--wallc:#eef1f5;--ink:rgba(15,23,42,.2);--cream:#fbf7ef;--gc:14,165,233}
`;

let CWC_UID = 0;
function isDark(hass, cfg) {
  const t = cfg?.theme;
  if (t === "dark") return true;
  if (t === "light") return false;
  const d = hass?.themes?.darkMode;
  if (typeof d === "boolean") return d;
  try { return window.matchMedia("(prefers-color-scheme: dark)").matches; } catch (e) { return true; }
}

/* ---------- history (with position) ---------- */
async function fetchRows(hass, id, t0, t1, inv) {
  const r = await globalThis.__wowView.ws(hass, {
    type: "history/history_during_period", start_time: new Date(t0).toISOString(), end_time: new Date(t1).toISOString(),
    entity_ids: [id], minimal_response: false, no_attributes: false, significant_changes_only: false,
  });
  let lp = null;
  return (r?.[id] || []).map((e) => {
    const a = e.a || e.attributes, s = e.s !== undefined ? e.s : e.state;
    if (a && a.current_position !== undefined) lp = num(a.current_position);
    let p = lp;
    if (p !== null && inv) p = 100 - p;
    if (p === null) p = s === "closed" ? 0 : s === "open" ? 100 : null;
    const t = e.lu != null ? e.lu * 1000 : e.lc != null ? e.lc * 1000 : Date.parse(e.last_updated || e.last_changed);
    return { t, s, p };
  }).filter((x) => !isNaN(x.t)).sort((a, b) => a.t - b.t);
}
/* Idle spans, movements and habits */
function analyze(rows, t0, t1) {
  const segs = [];
  rows.forEach((r, i) => {
    const a = Math.max(r.t, t0), b = Math.min(i + 1 < rows.length ? rows[i + 1].t : t1, t1);
    if (b <= a) return;
    const k = BAD.includes(r.s) || r.p === null ? "off" : r.s === "opening" || r.s === "closing" ? "mv" : "rest";
    const p = r.p ?? 0, l = segs[segs.length - 1];
    if (l && l.k === k && Math.abs(l.p - p) <= 1) l.b = b; else segs.push({ a, b, k, p });
  });
  const rests = [];
  segs.filter((s) => s.k === "rest").forEach((s) => { const l = rests[rests.length - 1]; if (l && Math.abs(l.p - s.p) <= 1) l.b = s.b; else rests.push({ ...s }); });
  const moves = [];
  for (let i = 1; i < rests.length; i++) if (Math.abs(rests[i].p - rests[i - 1].p) >= 3 && rests[i].a > t0 + 1000) moves.push({ t: rests[i].a, from: rests[i - 1].p, to: rests[i].p });
  let closed = 0, open = 0, part = 0, off = 0, wsum = 0, wt = 0;
  segs.forEach((s) => {
    const d = s.b - s.a;
    if (s.k === "off") { off += d; return; }
    if (s.p <= 2) closed += d; else if (s.p >= 98) open += d; else part += d;
    wsum += s.p * d; wt += d;
  });
  return { segs, rests, moves, closed, open, part, off, avg: wt ? wsum / wt : null };
}
function habits(rows, now) {
  const A = analyze(rows, now - 7 * DAY, now);
  const mod = (t) => { const d = new Date(t); return d.getHours() * 60 + d.getMinutes(); };
  const med = (arr) => { if (arr.length < 3) return null; const s = [...arr].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
  const closeAt = med(A.moves.filter((m) => m.to <= 5 && m.from > 5).map((m) => mod(m.t)));
  const openAt = med(A.moves.filter((m) => m.to >= 95 && m.from < 95).map((m) => mod(m.t)));
  // usual positions: spans longer than 5 min between 5 % and 95 %
  const acc = {};
  A.rests.forEach((s) => { if (s.b - s.a < 5 * MIN || s.p <= 4 || s.p >= 96) return; const k = Math.round(s.p / 5) * 5; acc[k] = (acc[k] || 0) + (s.b - s.a); });
  const favs = [];
  Object.entries(acc).sort((a, b) => b[1] - a[1]).forEach(([k]) => { k = +k; if (favs.length < 2 && favs.every((f) => Math.abs(f - k) >= 10)) favs.push(k); });
  return { closeAt, openAt, favs: favs.sort((a, b) => a - b) };
}

/* =====================================================================
 * Card styles
 * ===================================================================== */
const CSS = `
:host{display:block;height:100%}
ha-card{display:block;position:relative;height:100%;min-height:56px;overflow:hidden;isolation:isolate;border-radius:var(--ha-card-border-radius,12px);background:#14161c;border:1px solid rgba(255,255,255,.07);box-shadow:var(--ha-card-box-shadow,none);color:#fff;cursor:pointer;container-type:size;font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased;transition:transform .25s cubic-bezier(.2,.8,.2,1),border-color .6s;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;outline:none;--k:.15;--rgb:148,163,184;--acc:rgb(var(--rgb))}
.name:focus{outline:none}ha-card:has(.name:focus-visible){box-shadow:0 0 0 2px var(--acc)}
ha-card:active:not(.inner):not(.notap){transform:scale(.985)}
ha-card.notap{cursor:default}
ha-card.k-moving{border-color:rgba(var(--rgb),.35)}
.bg{position:absolute;inset:0;background:linear-gradient(155deg,#1e212b 0%,#111318 100%);z-index:-4}
.glow{position:absolute;inset:-25%;background:radial-gradient(45% 70% at 18% 45%,rgba(var(--rgb),.55),transparent 70%),radial-gradient(40% 60% at 100% 100%,rgba(var(--rgb),.2),transparent 70%);opacity:var(--k);transition:opacity 1s,background .8s;z-index:-3}
.l-tile .glow{background:radial-gradient(55% 50% at 50% 32%,rgba(var(--rgb),.55),transparent 70%),radial-gradient(45% 50% at 95% 105%,rgba(var(--rgb),.22),transparent 70%)}
.fg{position:absolute;inset:0;display:flex;align-items:center;min-width:0;gap:12px;padding:10px 12px 10px 10px}
.art{position:relative;flex:none;aspect-ratio:1;touch-action:none;cursor:ns-resize;border-radius:12px;outline:none;-webkit-tap-highlight-color:transparent}
.art.ax-x{cursor:ew-resize}
.art.ro{cursor:pointer;touch-action:auto}
.art:focus-visible{box-shadow:0 0 0 2px var(--acc)}
.art .dw{display:block;width:100%;height:100%}
.ob{position:absolute;right:-2px;bottom:0;width:22px;height:22px;border-radius:50%;display:none;place-items:center;background:#2a2e39;color:rgba(255,255,255,.85);box-shadow:0 0 0 2px #14161c}
.ob .ico{width:13px;height:13px;stroke-width:2.2}
.k-off .ob{display:grid}
.bub{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(.8);padding:3px 9px;border-radius:999px;background:rgb(var(--gc));color:#06121c;font-size:13px;font-weight:700;font-variant-numeric:tabular-nums;opacity:0;pointer-events:none;transition:opacity .15s,transform .15s;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,.3)}
.drag .bub{opacity:1;transform:translate(-50%,-50%) scale(1)}
.main{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:space-between;align-self:stretch;padding:2px 0}
.txt{min-width:0}
.name{font-size:14.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.25}
.sub{display:flex;align-items:center;gap:6px;font-size:12.5px;margin-top:3px;min-width:0;white-space:nowrap;line-height:1.3}
.stl{color:var(--acc);font-weight:600;flex:none;transition:color .6s;display:inline-flex;align-items:center;gap:3px}
.stl .ico{width:13px;height:13px;stroke-width:2.3}
.eta{opacity:.65;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.eta.err{opacity:1;color:#f87171;white-space:normal}
.eta.go{opacity:1;color:rgb(var(--gc));font-weight:600}
.pct{display:none;font-size:clamp(22px,24cqh,48px);font-weight:600;letter-spacing:-.02em;line-height:1.05;font-variant-numeric:tabular-nums;margin-top:2px}
.pct small{font-size:.5em;opacity:.6;margin-left:2px;font-weight:500}
.extra{display:none;font-size:12px;opacity:.6;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ctl{display:flex;gap:6px;flex:none}
.b{all:unset;box-sizing:border-box;cursor:pointer;flex:1;min-width:0;height:34px;border-radius:11px;display:grid;place-items:center;background:rgba(255,255,255,.07);color:inherit;transition:transform .15s,background .25s,color .25s,opacity .25s;-webkit-tap-highlight-color:transparent;position:relative}
.b .ico{width:18px;height:18px;stroke-width:2.2}
.b:hover:not([disabled]){background:rgba(255,255,255,.13)}
.b:active:not([disabled]){transform:scale(.9)}
.b:focus-visible{box-shadow:0 0 0 2px var(--acc)}
.b[disabled]{opacity:.28;cursor:default}
.b.live{background:rgba(var(--rgb),.22);color:var(--acc)}
.b.sent{animation:pop .4s cubic-bezier(.2,.9,.3,1.4)}
.ico{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;overflow:visible}
.ico .f{fill:currentColor;stroke:none}
.k-moving .stl .ico{animation:bob 1s ease-in-out infinite}
/* compact */
.l-compact .name{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.l-compact .art{height:min(110px,calc(100cqh - 20px))}
/* row */
.l-row .fg{padding:6px 8px;gap:10px}
.l-row .art{height:calc(100cqh - 12px)}
.l-row .main{flex-direction:row;align-items:center;gap:8px;padding:0}
.l-row .txt{flex:1}
.l-row .b{width:36px;height:36px;flex:none;border-radius:50%}
.l-row:not(.mv) .b.stop,.l-row.mv .b.open,.l-row.mv .b.close{display:none}
/* tile (vertical) */
.l-tile .fg{flex-direction:column;justify-content:center;text-align:center;gap:clamp(6px,3cqmin,16px);padding:clamp(10px,5cqmin,24px)}
.l-tile .art{height:clamp(60px,min(50cqh,70cqw),320px)}
.l-tile .main{align-self:stretch;flex:none;gap:clamp(8px,3cqmin,14px);align-items:center}
.l-tile .txt{max-width:100%}
.l-tile .name{font-size:clamp(14px,6cqmin,22px)}
.l-tile .sub{justify-content:center}
.l-tile .ctl{width:100%;max-width:280px}
.l-tile .b{height:clamp(34px,10cqmin,46px)}
@container (min-height:330px){.l-tile .extra{display:block}}
/* wide */
.l-wide .fg{gap:clamp(12px,3cqw,24px);padding:12px 16px 12px 14px}
.l-wide .art{height:calc(100cqh - 24px)}
.l-wide .main{flex-direction:row;align-items:center;gap:14px}
.l-wide .txt{flex:1}
.l-wide .pct,.l-wide .extra{display:block}
.l-wide .ctl{flex-direction:column;width:clamp(44px,9cqw,54px);height:100%;justify-content:center}
.l-wide .b{flex:1;max-height:46px}
@container (max-width:260px){.l-compact .fg{gap:10px}.l-compact .art{height:min(76px,calc(100cqh - 20px))}.l-compact .name{font-size:13px;line-height:1.2;hyphens:auto}.l-compact .b{height:36px}
  .l-compact:not(.mv) .b.stop,.l-compact.mv .b.open,.l-compact.mv .b.close{display:none}}
@container (max-width:200px){.l-compact .eta{display:none}.l-compact .fg{gap:8px;padding:10px 8px}.l-compact .art{height:min(60px,calc(100cqh - 20px))}.l-compact .sub{font-size:11.5px;white-space:normal;margin-top:2px}.l-compact .stl{flex:0 1 auto;gap:2px}.l-compact .b{height:34px}}
/* light theme */
ha-card.lt{background:#fff;border-color:rgba(15,23,42,.08);color:#1b1f2a;box-shadow:var(--ha-card-box-shadow,0 1px 3px rgba(15,23,42,.06));--acc:color-mix(in srgb,rgb(var(--rgb)) 70%,#000)}
ha-card.lt.k-moving{border-color:rgba(var(--rgb),.45)}
.lt .bg{background:linear-gradient(155deg,#ffffff 0%,#f2f4f8 100%)}
.lt .glow{opacity:calc(var(--k) * .55)}
.lt .ob{background:#e7eaf0;color:rgba(15,23,42,.7);box-shadow:0 0 0 2px #fff}
.lt .b{background:rgba(15,23,42,.05)}
.lt .b:hover:not([disabled]){background:rgba(15,23,42,.09)}
.lt .b.live{background:rgba(var(--rgb),.18)}
.lt .eta.err{color:#dc2626}
.lt .eta.go{color:color-mix(in srgb,rgb(var(--gc)) 75%,#000)}
.paused,.paused *{animation-play-state:paused !important}
.noanim *,.noanim{animation:none !important}
.noanim svg.win{transition:none}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none !important}svg.win{transition-duration:.01s !important}}
@keyframes bob{50%{transform:translateY(1.5px)}}
@keyframes pop{40%{transform:scale(1.15)}}
@keyframes fadein{from{opacity:0}}
@keyframes nudge{20%,60%{transform:translateX(-3px)}40%,80%{transform:translateX(3px)}}
${WIN_CSS}${INK_CSS}`;

/* ---------- drag gesture on the illustration (card and fullscreen dialog) ---------- */
function bindArt(art, card, svgOf) {
  let s = null;
  const pt = (e) => {
    const svg = svgOf();
    const m = svg?.getScreenCTM?.();
    if (!m) return { x: 50, y: 50 };
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };
  art.addEventListener("pointerdown", (e) => {
    if (e.button > 0) return;
    e.stopPropagation();
    const S = card.state();
    if (!S.ctlOk) return;
    s = { x: e.clientX, y: e.clientY, id: e.pointerId, drag: false, axis: null, w: art.clientWidth || 100, t0: S.tiltV ?? 100 };
    card._inner(true);
    try { art.setPointerCapture(e.pointerId); } catch (x) { /* pointer capture unavailable */ }
  });
  art.addEventListener("pointermove", (e) => {
    if (!s || e.pointerId !== s.id) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (!s.drag) {
      if (Math.hypot(dx, dy) < 6) return;
      const S = card.state();
      s.drag = true;
      s.axis = S.type === "venetian" && S.canTilt && Math.abs(dx) > Math.abs(dy) * 1.3 ? "tilt" : "pos";
      if (s.axis === "pos" && !S.canPos) { s.drag = false; s = null; card._inner(false); return; }
      card._dragStart(s.axis);
    }
    if (s.axis === "tilt") card._dragTo(clamp(s.t0 + (dx / s.w) * 130, 0, 100), "tilt");
    else { const p = pt(e); card._dragTo(valueAt(card.state().type, card._opening, p.x, p.y) * 100, "pos"); }
  });
  const end = (commit) => (e) => {
    if (!s || (e && e.pointerId !== s.id)) return;
    const was = s; s = null;
    setTimeout(() => card._inner(false), 60);
    if (was.drag) card._dragEnd(commit);
    else if (commit) card.tapArt();
  };
  art.addEventListener("pointerup", end(true));
  art.addEventListener("pointercancel", end(false));
  art.addEventListener("click", (e) => e.stopPropagation());
  art.addEventListener("contextmenu", (e) => e.preventDefault());
  // keyboard: arrow keys move the target, which is sent on key release
  art.addEventListener("keydown", (e) => {
    const S = card.state();
    if (!S.ctlOk) return;
    const cur = card._drag?.v ?? S.pos;
    let v = null;
    if (e.key === "ArrowUp" || e.key === "ArrowRight") v = cur + 5;
    else if (e.key === "ArrowDown" || e.key === "ArrowLeft") v = cur - 5;
    else if (e.key === "PageUp") v = cur + 25;
    else if (e.key === "PageDown") v = cur - 25;
    else if (e.key === "Home") v = 100;
    else if (e.key === "End") v = 0;
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); card.tapArt(); return; }
    if (v === null) return;
    e.preventDefault(); e.stopPropagation();
    if (!S.canPos) v = v > S.pos ? 100 : 0;
    if (!card._drag) card._dragStart("pos");
    card._dragTo(clamp(v, 0, 100), "pos", true);
    clearTimeout(card._kT);
    card._kT = setTimeout(() => card._dragEnd(true), 700);
  });
}

/* =====================================================================
 * Card
 * ===================================================================== */
class CoverWowCard extends HTMLElement {
  constructor() { super(); this._uid = ++CWC_UID; this._visible = true; }
  static getStubConfig(hass) {
    const st = hass?.states || {}, ids = Object.keys(st);
    const e = ids.find((id) => id.startsWith("cover.") && !/garage|gate|door/.test(st[id]?.attributes?.device_class || "")) || ids.find((id) => id.startsWith("cover."));
    return { entity: e || "cover.office_shutter" };
  }
  static getConfigElement() { return document.createElement("cover-wow-editor"); }
  setConfig(c) {
    if (!c || !c.entity) throw new Error(T(WI.lang(this._hass, c), "err_entity"));
    if (!/^cover\./.test(c.entity)) throw new Error(T(WI.lang(this._hass, c), "err_domain"));
    const prev = this._config;
    this._config = { layout: "auto", cover_type: "auto", opening: "center", travel_time: 20, tap_action: "fullscreen", show_buttons: true, default_range: "24h", animations: true, ...c };
    this._config.animations = globalThis.__wowSettings.anim(this, c); // card > device > home > default
    if (!prev || prev.entity !== c.entity) {
      this._rows = null; this._fetchedAt = 0; this._target = null; this._mv = null;
      this._speed = store.get(`cwc-speed:${c.entity}`);
      this._hab = store.get(`cwc-hab:${c.entity}`) || null;
    }
    this._build();
    if (this._hass) { this._update(); if (!this._fetchedAt) this._fetch(); }
  }
  /* _lang: number and date locale · _tl: UI string language · _t(): translate */
  get _lang() { return WI.fmtLang(this._hass, this._config); }
  get _tl() { return WI.lang(this._hass, this._config); }
  _t(k, v) { return T(this._tl, k, v); }
  get _opening() { return OPENINGS.includes(this._config.opening) ? this._config.opening : "center"; }
  get _rowsDef() { const L = this._config?.layout; return L === "row" ? 1 : L === "tile" ? 4 : 2; }
  getCardSize() { return this._rowsDef; }
  getGridOptions() { return { columns: this._config?.layout === "wide" ? 12 : 6, rows: this._rowsDef, min_columns: 3, min_rows: 1 }; }
  getLayoutOptions() { return { grid_columns: this._config?.layout === "wide" ? 4 : 2, grid_rows: this._rowsDef }; }

  set hass(h) {
    globalThis.__wowSettings.hass(h);
    const old = this._hass;
    this._hass = h;
    if (!this._card) this._build();
    this._theme();
    const id = this._config.entity, sun = this._config.sun_entity || "sun.sun";
    if (!old || old.states[id] !== h.states[id] || old.states[sun] !== h.states[sun]) {
      this._track();
      this._update();
      if (old && old.states[id]?.state !== h.states[id]?.state && !["opening", "closing"].includes(h.states[id]?.state)) { clearTimeout(this._refT2); this._refT2 = setTimeout(() => this._fetch(), 2000); }
    }
    if (!this._fetchedAt && (this.isConnected || this._headless)) this._fetch();
  }
  connectedCallback() {
    this._io = new IntersectionObserver((en) => { this._visible = en[0].isIntersecting; this._pause(); });
    this._io.observe(this);
    this._onVis = () => { this._pause(); if (!document.hidden) this._update(); };
    document.addEventListener("visibilitychange", this._onVis);
    try { this._mq = window.matchMedia("(prefers-color-scheme: dark)"); this._onMq = () => this._theme(); this._mq.addEventListener("change", this._onMq); } catch (e) { /* matchMedia unavailable */ }
    this._tick = setInterval(() => { if (!document.hidden && this._visible) this._update(); }, 30e3);
    this._refT = setInterval(() => { if (!document.hidden) this._fetch(); }, 30 * MIN);
    if (this._card) this._observe();
    if (this._hass && !this._fetchedAt) this._fetch();
  }
  disconnectedCallback() {
    this._io?.disconnect(); this._ro?.disconnect();
    document.removeEventListener("visibilitychange", this._onVis);
    try { this._mq?.removeEventListener("change", this._onMq); } catch (e) { /* matchMedia unavailable */ }
    clearInterval(this._tick); clearInterval(this._refT); clearInterval(this._mvT); this._mvT = null; clearTimeout(this._refT2); clearTimeout(this._msgT);
    if (this._dlg) this._dlg.close(true);
  }
  _pause() { this._card?.classList.toggle("paused", !this._visible || document.hidden || !!this._dlg); }
  _theme() {
    if (!this._card) return;
    const dark = isDark(this._hass, this._config);
    if (dark === this._dark) return;
    this._dark = dark;
    this._card.classList.toggle("lt", !dark);
    this._card.classList.toggle("dk", dark);
    this._dlg?.theme();
  }
  _inner(on) { this._card?.classList.toggle("inner", on); }

  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const btn = (a) => `<button class="b ${a}" data-a="${a}"></button>`;
    this.shadowRoot.innerHTML = `<style>${CSS}</style>
<ha-card>
  <div class="bg"></div><div class="glow"></div>
  <div class="fg">
    <div class="art" tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="100"><span class="dw"></span><span class="ob">${ico("off")}</span><span class="bub"></span></div>
    <div class="main">
      <div class="txt"><div class="name" role="button" tabindex="0"></div><div class="pct"></div><div class="sub"><span class="stl"></span><span class="eta"></span></div><div class="extra"></div></div>
      <div class="ctl">${btn("open")}${btn("stop")}${btn("close")}</div>
    </div>
  </div>
</ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._card = $("ha-card");
    this._el = { art: $(".art"), dw: $(".dw"), bub: $(".bub"), name: $(".name"), pct: $(".pct"), stl: $(".stl"), eta: $(".eta"), extra: $(".extra"), ctl: $(".ctl"), main: $(".main"), b: {} };
    ["open", "stop", "close"].forEach((a) => { this._el.b[a] = $(`.b.${a}`); });
    this._el.ctl.addEventListener("click", (e) => {
      e.stopPropagation();
      const b = e.target.closest(".b");
      if (!b || b.hasAttribute("disabled")) return;
      b.classList.remove("sent"); void b.offsetWidth; b.classList.add("sent");
      vibrate(8);
      this.cmd(b.dataset.a);
    });
    this._el.ctl.addEventListener("pointerdown", (e) => { e.stopPropagation(); this._inner(true); });
    this._el.ctl.addEventListener("pointerup", () => setTimeout(() => this._inner(false), 60));
    bindArt(this._el.art, this, () => this._el.svg);
    this._card.addEventListener("click", () => this._onTap());
    /* The card holds its own controls, so the keyboard reaches the card action through the name (no nested controls). */
    this._el.name.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); this._onTap(); } });
    this._svgKey = null; this._kind = null; this._dark = undefined; this._lay = null;
    this._card.classList.toggle("noanim", this._config?.animations === false);
    this._theme();
    this._observe();
  }
  _observe() {
    this._ro?.disconnect();
    this._ro = new ResizeObserver(() => {
      const h = this._card.clientHeight, w = this._card.clientWidth;
      if (!h || !w) return;
      const L = this._config.layout;
      const lay = ["compact", "tile", "row", "wide"].includes(L) ? L : h < 90 ? "row" : w >= 2.1 * h && w >= 440 ? "wide" : h >= 200 && w < 1.6 * h ? "tile" : "compact";
      if (lay === this._lay) return;
      ["l-compact", "l-tile", "l-row", "l-wide"].forEach((c) => this._card.classList.toggle(c, c === `l-${lay}`));
      this._lay = lay;
    });
    this._ro.observe(this._card);
    if (!this._lay) this._card.classList.add("l-compact");
  }
  _type() {
    return normType(this._config.cover_type) || guessType(this._hass?.states[this._config.entity], this._config.entity, this._config.name);
  }
  _day() {
    const sun = this._hass?.states[this._config.sun_entity || "sun.sun"];
    if (sun) return sun.state === "above_horizon";
    const h = new Date().getHours();
    return h >= 7 && h < 21;
  }
  get _spd() { return this._speed || 100 / clamp(num(this._config.travel_time) ?? 20, 2, 180); }

  /* ---------- state ---------- */
  state() {
    const c = this._config, h = this._hass, id = c.entity, st = h?.states[id], now = Date.now(), type = this._type(), T = typeT(type, this._tl);
    const name = c.name ?? capFirst(st?.attributes?.friendly_name ?? id), lang = this._lang, day = this._day();
    if (!st) return { missing: true, unavail: true, kind: "off", label: this._t("unavailable"), name, type, T, lang, pos: this._lastPos ?? 0, est: this._lastPos ?? 0, day, ctlOk: false, feat: 0 };
    const a = st.attributes || {}, feat = num(a.supported_features) ?? 15, unavail = BAD.includes(st.state);
    let pos = num(a.current_position);
    const hasPos = pos !== null;
    if (hasPos && c.invert_position) pos = 100 - pos;
    if (!hasPos) pos = st.state === "closed" || st.state === "closing" ? 0 : st.state === "open" || st.state === "opening" ? 100 : (this._lastPos ?? 0);
    pos = clamp(Math.round(pos), 0, 100);
    if (!unavail) this._lastPos = pos;
    let tilt = num(a.current_tilt_position);
    const canTilt = !!(feat & (F.TSET | F.TOPEN | F.TCLOSE)) && (tilt !== null || !!(feat & F.TSET));
    if (this._tiltT) { if ((tilt !== null && Math.abs(tilt - this._tiltT.v) <= 3) || now - this._tiltT.at > 12000) this._tiltT = null; }
    const tiltV = this._tiltDrag ?? this._tiltT?.v ?? tilt ?? 100;
    const moving = st.state === "opening" ? "opening" : st.state === "closing" ? "closing" : null;
    // pending command
    let tg = this._target;
    if (tg) {
      const lu = Date.parse(st.last_updated) || 0;
      const settled = !moving && st.last_updated !== tg.lu && now - lu > 2500 && now - tg.at > 3500;
      if (unavail || (!moving && Math.abs(pos - tg.p) <= 2) || settled) { this._target = tg = null; }
      else if (now - tg.at > (tg.exp + 25) * 1000) {
        this._target = tg = null;
        if (st.last_updated === this._lastSentLu) setTimeout(() => this._msg(this._t("no_reply", { pr: T.pr }), "err", 8000));
      }
    }
    const canPos = !!(feat & F.SET) && hasPos;
    const dir = unavail ? null : moving || (tg ? (tg.p > pos ? "opening" : "closing") : null);
    const goal = tg ? tg.p : moving ? (moving === "opening" ? 100 : 0) : null;
    let est = pos;
    if (dir && this._mv && goal !== null) {
      const d = goal - this._mv.from, run = ((now - this._mv.t0) / 1000) * this._spd;
      est = this._mv.from + Math.sign(d) * Math.min(run, Math.abs(d));
    }
    const eta = dir && goal !== null ? Math.abs(goal - est) / this._spd : null;
    const kind = unavail ? "off" : dir ? "moving" : pos <= 1 ? "closed" : "open";
    const label = unavail ? this._t("unavailable") : dir === "opening" ? T.ing[0] : dir === "closing" ? T.ing[1] : pos >= 99 ? T.on : pos <= 1 ? T.off : this._t("on_pct", { s: T.on, sl: T.on.toLowerCase(), n: pos });
    return {
      st, a, feat, lang, name, type, T, day, unavail, pos, hasPos, canPos, canTilt, tilt, tiltV, moving, dir, goal, est, eta, kind, label,
      since: Date.parse(st.last_changed) || now, ctlOk: !unavail, pending: !!tg,
    };
  }
  /* Learns the real travel speed from every long run */
  _track() {
    const S = this.state(), now = Date.now();
    if (S.missing) return;
    if (S.dir) {
      if (!this._mv) this._mv = { from: S.pos, t0: this._target?.at ?? now, lp: S.pos, ls: { p: S.pos, t: this._target?.at ?? now } };
      else if (S.pos !== this._mv.lp && S.hasPos) { this._mv.from = S.pos; this._mv.t0 = now; this._mv.lp = S.pos; }
      if (!this._mvT) this._mvT = setInterval(() => { this._update(); this._dlg?.refresh(); }, 1000);
    } else {
      if (this._mv) {
        const d = Math.abs(S.pos - this._mv.ls.p), dt = (now - this._mv.ls.t) / 1000;
        if (d >= 15 && dt > 1.5 && dt < 240) {
          const r = clamp(d / dt, 0.4, 60);
          this._speed = this._speed ? this._speed * 0.6 + r * 0.4 : r;
          store.set(`cwc-speed:${this._config.entity}`, this._speed);
        }
        this._mv = null;
      }
      if (this._mvT) { clearInterval(this._mvT); this._mvT = null; }
    }
  }
  _msg(text, kind, ms) {
    this._m = { text, kind, until: Date.now() + ms };
    clearTimeout(this._msgT);
    this._msgT = setTimeout(() => { this._m = null; this._update(); this._dlg?.refresh(); }, ms);
    this._update();
    this._dlg?.refresh();
  }
  _call(svc, data = {}) {
    try {
      const r = this._hass.callService("cover", svc, { entity_id: this._config.entity, ...data });
      if (r && r.catch) r.catch((e) => { console.warn("cover-wow-card", e); this._target = null; this._msg(this._t("send_fail_retry"), "err", 6000); });
    } catch (e) { console.warn("cover-wow-card", e); this._target = null; this._msg(this._t("send_fail"), "err", 6000); }
  }
  /* Moves the cover to a given % open */
  setPos(p) {
    const S = this.state();
    if (!S.ctlOk) return;
    p = clamp(Math.round(p), 0, 100);
    if (!S.canPos) p = p >= 50 ? 100 : 0;
    if (Math.abs(p - S.pos) <= 1 && !S.dir) return;
    this._target = { p, at: Date.now(), lu: S.st.last_updated, exp: Math.abs(p - S.pos) / this._spd };
    this._lastSentLu = S.st.last_updated;
    this._mv = { from: S.dir ? S.est : S.pos, t0: Date.now(), lp: S.pos, ls: { p: S.pos, t: Date.now() } };
    this._m = null;
    if (p >= 100 && S.feat & F.OPEN) this._call("open_cover");
    else if (p <= 0 && S.feat & F.CLOSE) this._call("close_cover");
    else if (S.canPos) this._call("set_cover_position", { position: this._config.invert_position ? 100 - p : p });
    else this._call(p > S.pos ? "open_cover" : "close_cover");
    this._track();
    this._update();
    this._dlg?.refresh();
  }
  setTilt(v) {
    const S = this.state();
    if (!S.ctlOk || !S.canTilt) return;
    v = clamp(Math.round(v), 0, 100);
    this._tiltT = { v, at: Date.now() };
    if (S.feat & F.TSET) this._call("set_cover_tilt_position", { tilt_position: v });
    else this._call(v >= 50 ? "open_cover_tilt" : "close_cover_tilt");
    this._update();
    this._dlg?.refresh();
  }
  cmd(a) {
    const S = this.state();
    if (a === "stop") {
      this._target = null;
      this._call("stop_cover");
      // the cover stops where it was: freeze the illustration at the estimated position
      this._freeze = { o: S.est, at: Date.now() };
      this._update(); this._dlg?.refresh();
      return;
    }
    this.setPos(a === "open" ? 100 : 0);
  }
  tapArt() {
    const S = this.state();
    if (!S.ctlOk) { this._onTap(); return; }
    vibrate(10);
    if (S.dir && S.feat & F.STOP) this.cmd("stop");
    else this.setPos(S.pos > 0 ? 0 : 100);
  }
  /* ---------- dragging ---------- */
  _dragStart(axis) {
    this._drag = { axis, v: null, tick: null, mag: null };
    this._art(true);
    vibrate(5);
  }
  _snaps(S) { return S.canPos ? [0, 100, ...(this._hab?.favs || [])] : [0, 100]; }
  _dragTo(v, axis, exact) {
    if (!this._drag) return;
    const S = this.state(), d = this._drag;
    if (axis === "tilt") { this._tiltDrag = Math.round(v); d.v = null; }
    else {
      if (!S.canPos) v = v >= 50 ? 100 : 0;
      else if (!exact) {
        const m = this._snaps(S).find((x) => Math.abs(x - v) <= 3);
        if (m !== undefined) { if (d.mag !== m) vibrate(12); d.mag = m; v = m; } else d.mag = null;
      }
      v = Math.round(v);
      const tk = Math.floor(v / 10);
      if (d.tick !== null && tk !== d.tick && d.mag === null) vibrate(3);
      d.tick = tk;
      d.v = v;
    }
    this._update();
    this._dlg?.refresh();
  }
  _dragEnd(commit) {
    const d = this._drag;
    if (!d) return;
    this._drag = null;
    this._art(false);
    if (commit && d.axis === "tilt" && this._tiltDrag !== undefined && this._tiltDrag !== null) { const t = this._tiltDrag; this._tiltDrag = null; this.setTilt(t); return; }
    this._tiltDrag = null;
    if (commit && d.v !== null) { vibrate(14); this.setPos(d.v); }
    else { this._update(); this._dlg?.refresh(); }
  }
  _art(on) { this._card?.classList.toggle("drag", on); this._dlg?.dragging(on); }

  /* Renders the state into an SVG, travelling towards the target at real speed */
  paint(svg, S) {
    if (!svg) return;
    svg.classList.toggle("day", !!S.day);
    svg.classList.toggle("night", !S.day);
    svg.classList.toggle("off", !!S.unavail);
    let o, dur = 0.6, ease = "cubic-bezier(.4,0,.2,1)", mode = "rest";
    const fz = this._freeze && Date.now() - this._freeze.at < 6000 && !S.dir ? this._freeze : null;
    if (!fz) this._freeze = null;
    if (S.dir && S.goal !== null && !S.unavail) { o = S.goal / 100; dur = Math.max(0.3, S.eta || 0); ease = "linear"; mode = "mv"; }
    else if (fz) { o = fz.o / 100; dur = 0.25; mode = "fz"; }
    else o = S.pos / 100;
    const k = `${o.toFixed(3)}|${mode}`;
    if (svg._k !== k) {
      svg._k = k;
      svg.style.setProperty("--od", `${dur.toFixed(2)}s`);
      svg.style.setProperty("--oe", ease);
      svg.style.setProperty("--cwo", o.toFixed(3));
    }
    const g = this._drag && this._drag.v !== null ? this._drag.v : S.dir && S.pending ? S.goal : null;
    svg.classList.toggle("g-on", g !== null && !S.unavail);
    if (g !== null) svg.style.setProperty("--cwg", (g / 100).toFixed(3));
    svg.style.setProperty("--cwt", ((S.tiltV ?? 100) / 100).toFixed(3));
  }
  _mkSvg(host, u, S) {
    host.innerHTML = winSvg(S.type, u, this._opening);
    const svg = host.querySelector("svg");
    const fab = /^#[0-9a-f]{3,8}$/i.test(this._config.fabric_color || "") ? this._config.fabric_color : S.T.fab;
    svg.style.setProperty("--fabc", fab);
    svg.classList.add("nt");
    svg.style.setProperty("--cwo", ((S.dir ? S.est : S.pos) / 100).toFixed(3));
    svg.style.setProperty("--cwt", ((S.tiltV ?? 100) / 100).toFixed(3));
    svg._k = "init";
    requestAnimationFrame(() => requestAnimationFrame(() => { svg.classList.remove("nt"); svg._k = null; this._update(); this._dlg?.refresh(); }));
    return svg;
  }

  _etaText(S) {
    if (this._m && Date.now() < this._m.until) return { t: this._m.text, cls: this._m.kind };
    if (S.missing) return { t: this._t("not_found", { id: this._config.entity }), cls: "" };
    if (this._drag && this._drag.v !== null) return { t: `→ ${this._drag.v} %`, cls: "go" };
    if (this._tiltDrag !== null && this._tiltDrag !== undefined) return { t: this._t("slats_w", { w: tiltWord(this._tiltDrag, this._tl) }), cls: "go" };
    if (S.unavail) return { t: this._t("since_t", { t: fTime(S.since, S.lang) }), cls: "" };
    if (S.dir) {
      const e = S.eta === null ? "" : S.eta < 1 ? this._t("arriving") : `≈ ${Math.ceil(S.eta)} s`;
      return { t: [S.goal !== null ? `→ ${S.goal} %` : "", e].filter(Boolean).join(" · "), cls: "" };
    }
    return { t: WI.ago(Date.now() - S.since, this._tl), cls: "" };
  }
  _extraText(S) {
    const hb = this._hab, T = S.T;
    if (hb?.closeAt != null) return this._t("usual_card", { v: T.vc, t: fMinOfDay(hb.closeAt) });
    if (hb?.openAt != null) return this._t("usual_card", { v: T.vo, t: fMinOfDay(hb.openAt) });
    if (S.canTilt) return this._t("slats_hint", { w: tiltWord(S.tiltV, this._tl) });
    return "";
  }
  _update() {
    if (!this._hass || !this._card) return;
    const c = this._config, e = this._el, S = this.state(), card = this._card, T = S.T;
    card.style.setProperty("--rgb", RGB[S.kind]);
    if (S.kind !== this._kind) { if (this._kind) card.classList.remove(`k-${this._kind}`); card.classList.add(`k-${S.kind}`); this._kind = S.kind; }
    card.style.setProperty("--k", S.kind === "open" ? (0.12 + (S.pos / 100) * 0.45).toFixed(2) : { closed: ".1", moving: ".45", off: ".04" }[S.kind]);
    card.style.setProperty("--gc", this._dark === false ? "14,165,233" : "56,189,248");
    const sk = `${S.type}|${this._opening}|${c.fabric_color || ""}`;
    if (sk !== this._svgKey) { this._svgKey = sk; e.svg = this._mkSvg(e.dw, this._uid, S); }
    this.paint(e.svg, S);
    card.classList.toggle("mv", !!S.dir);
    e.name.textContent = S.name;
    const dv = this._drag?.v;
    e.pct.innerHTML = S.unavail ? "–" : `${dv ?? Math.round(S.dir ? S.est : S.pos)}<small>%</small>`;
    const stH = `${S.dir ? ico(S.dir === "opening" ? T.ic.open : T.ic.close) : ""}${S.label}`;
    if (stH !== this._stH) { this._stH = stH; e.stl.innerHTML = stH; }
    const et = this._etaText(S);
    e.eta.textContent = et.t;
    e.eta.className = `eta ${et.cls}`;
    e.extra.textContent = this._extraText(S);
    e.bub.textContent = dv != null ? `${dv} %` : this._tiltDrag != null ? this._t("slats_pct", { n: this._tiltDrag }) : "";
    // buttons
    const showB = c.show_buttons !== false;
    e.ctl.style.display = showB ? "" : "none";
    if (showB) {
      const order = T.order.join();
      if (order !== this._ordK) { this._ordK = order; T.order.forEach((a) => e.ctl.appendChild(e.b[a])); }
      const lab = { open: T.a.open, close: T.a.close, stop: this._t("act_stop") };
      ["open", "stop", "close"].forEach((a) => {
        const b = e.b[a], icK = a === "stop" ? "stop" : T.ic[a];
        if (b._ic !== icK) { b._ic = icK; b.innerHTML = ico(icK); }
        let dis = !S.ctlOk;
        if (a === "open") dis ||= !(S.feat & F.OPEN) || (S.pos >= 100 && !S.dir);
        if (a === "close") dis ||= !(S.feat & F.CLOSE) || (S.pos <= 0 && !S.dir);
        if (a === "stop") dis ||= !(S.feat & F.STOP) || !S.dir;
        b.toggleAttribute("disabled", dis);
        b.classList.toggle("live", a === "stop" && !!S.dir);
        b.setAttribute("aria-label", `${lab[a]} ${S.name}`);
        b.title = lab[a];
      });
    }
    // illustration acts as a slider
    const art = e.art;
    art.classList.toggle("ax-x", T.axis === "x");
    art.classList.toggle("ro", !S.ctlOk);
    art.setAttribute("aria-valuenow", String(S.pos));
    art.setAttribute("aria-valuetext", S.label);
    art.setAttribute("aria-label", `${S.name}${this._t("art_aria")}${S.canTilt ? this._t("art_tilt") : ""}`);
    card.classList.toggle("notap", c.tap_action === "none");
    const acts = c.tap_action !== "none";
    if (acts) { e.name.tabIndex = 0; e.name.setAttribute("role", "button"); } else { e.name.removeAttribute("tabindex"); e.name.removeAttribute("role"); }
    WA.describe(e.name, acts ? this._t("kb_details") : "");
    card.title = S.ctlOk ? this._t(T.axis === "x" ? "title_x" : "title_y") : "";
    this._onChange?.();
  }
  async _fetch() {
    if (!this._hass || this._fetching || (!this.isConnected && !this._headless) || !this._hass.states[this._config.entity] || !this._hass.callWS) return;
    this._fetching = true;
    try {
      const now = Date.now();
      this._rows = await fetchRows(this._hass, this._config.entity, now - 7 * DAY, now, this._config.invert_position);
      this._fetchedAt = now;
      this._hab = habits(this._rows, now);
      store.set(`cwc-hab:${this._config.entity}`, this._hab);
      this._update();
      this._dlg?.refresh();
    } catch (e) { console.warn("cover-wow-card: history unavailable", e); this._fetchedAt = Date.now(); }
    this._fetching = false;
  }
  _onTap() {
    const ta = this._config.tap_action;
    if (ta === "none") return;
    if (ta === "toggle") { this.tapArt(); return; }
    if (ta === "more-info" || !this._hass?.states[this._config.entity]) {
      this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: this._config.entity } }));
      return;
    }
    this._openDlg();
  }
  _openDlg(rect) {
    if (this._dlg) return;
    const d = document.createElement("cover-wow-dialog");
    this._dlg = d;
    d.addEventListener("cwc-closed", () => { this._dlg = null; this._pause(); });
    document.body.appendChild(d);
    this._pause();
    d.open(this, rect || this._card.getBoundingClientRect());
  }
}
const tiltWord = (v, lg) => T(lg, v <= 15 ? "tw_closed" : v >= 85 ? "tw_open" : "tw_ajar");

/* =====================================================================
 * Fullscreen dialog
 * ===================================================================== */
const RANGES = { "24h": 1, "7d": 1 };
const DLG_CSS = `
:host{position:fixed;inset:0;z-index:10000;display:block}
.ov{position:absolute;inset:0;background:#0a0c11;color:#fff;font-family:var(--ha-font-family-body,var(--primary-font-family,Roboto,-apple-system,"Segoe UI",sans-serif));-webkit-font-smoothing:antialiased;overflow:hidden;--acc:rgb(var(--rgb))}
.ov.closing{pointer-events:none}
.aur{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.aur i{position:absolute;border-radius:50%;filter:blur(80px);opacity:.28;animation:float 18s ease-in-out infinite alternate;transition:background 1s,opacity 1s}
.aur i:nth-child(1){width:70vmax;height:70vmax;left:-25vmax;top:-38vmax;background:rgb(var(--rgb))}
.aur i:nth-child(2){width:50vmax;height:50vmax;right:-26vmax;top:20vh;background:var(--c2);animation-duration:23s;opacity:.14}
.ov.k-closed .aur i{opacity:.14}.ov.k-off .aur i{opacity:.06}
.scroll{position:absolute;inset:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.in{max-width:720px;margin:0 auto;padding:calc(env(safe-area-inset-top,0px) + 14px) 16px calc(env(safe-area-inset-bottom,0px) + 30px);box-sizing:border-box;animation:fadein .45s .1s both}
.top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.nm{font-size:20px;font-weight:500}
.dt{font-size:13px;opacity:.65;margin-top:2px}
.x{all:unset;cursor:pointer;width:38px;height:38px;border-radius:50%;background:rgba(255,255,255,.1);display:grid;place-items:center;flex:none;transition:transform .2s,background .2s}
.x:hover{background:rgba(255,255,255,.18)}.x:active{transform:scale(.9)}.x:focus-visible{box-shadow:0 0 0 2px #fff}
.x svg{width:20px;height:20px}
.hero{display:flex;flex-direction:column;align-items:center;text-align:center;margin:4px 0 6px}
.hart{width:min(270px,64vw);height:auto;aspect-ratio:1}
.hart .ob{width:34px;height:34px;right:6%;bottom:8%}
.hart .ob .ico{width:19px;height:19px}
.hart .bub{display:none}
.hpct{font-size:54px;font-weight:600;letter-spacing:-.03em;line-height:1;margin-top:6px;font-variant-numeric:tabular-nums;transition:color .2s}
.hpct small{font-size:.45em;opacity:.55;margin-left:3px;font-weight:500}
.hpct.go{color:rgb(var(--gc))}
.hst{display:inline-flex;align-items:center;gap:6px;margin-top:8px;padding:6px 14px;border-radius:999px;background:rgba(var(--rgb),.16);color:var(--acc);font-weight:600;font-size:15px;transition:background .6s,color .6s}
.hst .ico{width:16px;height:16px;stroke-width:2.2}
.hsub{font-size:13.5px;opacity:.7;margin-top:8px;min-height:18px;font-variant-numeric:tabular-nums}
.hsub.err{opacity:1;color:#f87171}
.hsub.go{opacity:1;color:rgb(var(--gc));font-weight:500}
.hctl{display:flex;gap:10px;margin-top:16px;width:100%;max-width:400px}
.hb{all:unset;box-sizing:border-box;cursor:pointer;flex:1;height:64px;border-radius:18px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;background:rgba(255,255,255,.08);font-size:13.5px;font-weight:500;transition:transform .15s,background .25s,opacity .25s,color .25s;-webkit-tap-highlight-color:transparent}
.hb .ico{width:22px;height:22px;stroke-width:2.2}
.hb:hover:not([disabled]){background:rgba(255,255,255,.14)}
.hb:active:not([disabled]){transform:scale(.95)}
.hb:focus-visible{box-shadow:0 0 0 2px #fff}
.hb[disabled]{opacity:.3;cursor:default}
.hb.live{background:rgb(var(--rgb));color:#0b0d12;box-shadow:0 8px 24px rgba(var(--rgb),.35)}
.hb.sent{animation:pop .4s cubic-bezier(.2,.9,.3,1.4)}
.pres{display:flex;gap:8px;margin-top:12px;width:100%;max-width:400px}
.pr{all:unset;box-sizing:border-box;cursor:pointer;flex:1;height:40px;border-radius:999px;display:flex;align-items:center;justify-content:center;gap:5px;background:rgba(255,255,255,.06);font-size:13.5px;font-weight:500;font-variant-numeric:tabular-nums;transition:background .25s,color .25s,transform .15s}
.pr:hover{background:rgba(255,255,255,.12)}.pr:active{transform:scale(.95)}.pr:focus-visible{box-shadow:0 0 0 2px #fff}
.pr.on{background:rgba(var(--rgb),.22);color:var(--acc)}
.pr .ico{width:11px;height:11px;opacity:.8}
.pr[disabled]{opacity:.3;cursor:default}
.tilt{display:none;align-items:center;gap:8px;margin-top:10px;width:100%;max-width:400px}
.tilt.on{display:flex}
.tilt span{font-size:12.5px;opacity:.65;width:44px;text-align:left}
.tilt .pr{height:34px;font-size:12.5px}
.phint{font-size:12px;opacity:.5;margin-top:10px}
.rgs{position:sticky;top:0;z-index:3;display:flex;gap:6px;padding:10px 0;margin:16px 0 0}
.rgs::before{content:"";position:absolute;left:-16px;right:-16px;top:0;bottom:-16px;-webkit-mask-image:linear-gradient(#000 78%,transparent);mask-image:linear-gradient(#000 78%,transparent);background:rgba(10,12,17,.9);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);opacity:0;transition:opacity .2s;z-index:-1}
.rgs.stuck::before{opacity:1}
.rg{all:unset;cursor:pointer;flex:1;text-align:center;padding:8px 0;border-radius:999px;background:rgba(255,255,255,.07);font-size:13.5px;font-weight:500;transition:background .3s,color .3s,transform .2s}
.rg:active{transform:scale(.95)}.rg:focus-visible{box-shadow:0 0 0 2px #fff}
.rg.on{background:rgb(var(--rgb));color:#0b0d12}
.panel{margin-top:14px;min-height:40vh}
.card{background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.085);border-radius:20px;padding:14px 16px;margin-bottom:12px}
.card h3{margin:0 0 10px;font-size:11.5px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;opacity:.6}
.enter .card{animation:upin .55s cubic-bezier(.2,.8,.2,1) both}
.enter .card:nth-child(2){animation-delay:.06s}.enter .card:nth-child(3){animation-delay:.12s}.enter .card:nth-child(4){animation-delay:.18s}
.ins{font-size:15.5px;line-height:1.55}
.ins b{font-weight:600;color:var(--acc)}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}
.sx{background:rgba(255,255,255,.06);border-radius:14px;padding:10px 12px;min-width:0;position:relative;overflow:hidden}
.sx::after{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:rgb(var(--c));opacity:.75}
.sx .l{font-size:12px;opacity:.65}
.sx .v{font-size:20px;font-weight:500;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.chart{position:relative;touch-action:pan-y;user-select:none;-webkit-user-select:none;cursor:crosshair}
.chart svg{display:block;width:100%;overflow:visible}
.chart text{fill:#fff;font-family:inherit}
.ax{font-size:10.5px;opacity:.5}
.cur{stroke:rgba(255,255,255,.6);stroke-width:1;stroke-dasharray:3 3}
.tip{position:absolute;top:0;left:0;transform:translate(-50%,-110%);background:rgba(16,19,27,.94);border-radius:10px;padding:5px 10px;font-size:12.5px;white-space:nowrap;pointer-events:none;border:1px solid rgba(255,255,255,.14);z-index:2}
.tip b{font-weight:600}
.enter .area{animation:fadein .8s both}
.ev{display:flex;flex-direction:column}
.e{display:flex;align-items:center;gap:12px;padding:10px 2px;border-top:1px solid rgba(255,255,255,.06);font-size:14px}
.e:first-child{border-top:0}
.e .d{width:30px;height:30px;border-radius:50%;flex:none;display:grid;place-items:center;background:rgba(var(--c),.15);color:rgb(var(--c))}
.e .d .ico{width:16px;height:16px;stroke-width:2.2}
.e .w{flex:1;min-width:0}
.e .w small{display:block;font-size:12px;opacity:.6;margin-top:1px}
.e .r{font-variant-numeric:tabular-nums;opacity:.85;white-space:nowrap}
.skel{height:120px;border-radius:14px;background:linear-gradient(90deg,rgba(255,255,255,.04),rgba(255,255,255,.1),rgba(255,255,255,.04));background-size:200% 100%;animation:sk 1.2s linear infinite}
.skel.s{height:56px}
.empty{font-size:14px;opacity:.78;line-height:1.55}
.foot{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:6px;font-size:12px;opacity:.75;flex-wrap:wrap}
.btn{all:unset;cursor:pointer;padding:8px 14px;border-radius:999px;background:rgba(255,255,255,.1);font-size:13px;font-weight:500;display:inline-flex;align-items:center;gap:6px}
.btn:hover{background:rgba(255,255,255,.16)}.btn:focus-visible{box-shadow:0 0 0 2px #fff}
.btn .ico{width:15px;height:15px}
/* light theme */
.ov.lt{background:#f3f5f9;color:#1b1f2a;--acc:color-mix(in srgb,rgb(var(--rgb)) 70%,#000)}
.ov.lt .aur i{opacity:.18}.ov.lt.k-closed .aur i{opacity:.1}.ov.lt.k-off .aur i{opacity:.05}
.lt .x{background:rgba(15,23,42,.06)}.lt .x:hover{background:rgba(15,23,42,.1)}
.lt .hpct.go,.lt .hsub.go{color:color-mix(in srgb,rgb(var(--gc)) 75%,#000)}
.lt .hsub.err{color:#dc2626}
.lt .hb,.lt .pr{background:rgba(15,23,42,.06)}
.lt .hb:hover:not([disabled]),.lt .pr:hover{background:rgba(15,23,42,.1)}
.lt .hb.live{background:rgb(var(--rgb));color:#0b0d12}
.lt .pr.on{background:rgba(var(--rgb),.2)}
.lt .rgs::before{background:rgba(243,245,249,.88)}
.lt .rg{background:rgba(15,23,42,.06)}
.lt .rg.on{background:rgb(var(--rgb));color:#0b0d12}
.lt .card{background:rgba(255,255,255,.8);border-color:rgba(15,23,42,.07);box-shadow:0 1px 3px rgba(15,23,42,.05)}
.lt .sx{background:rgba(15,23,42,.04)}
.lt .chart text{fill:#1b1f2a}
.lt .cur{stroke:rgba(15,23,42,.45)}
.lt .tip{background:rgba(255,255,255,.97);border-color:rgba(15,23,42,.1);color:#1b1f2a;box-shadow:0 4px 14px rgba(15,23,42,.12)}
.lt .e{border-top-color:rgba(15,23,42,.07)}
.lt .e .d{color:color-mix(in srgb,rgb(var(--c)) 72%,#000)}
.lt .skel{background:linear-gradient(90deg,rgba(15,23,42,.04),rgba(15,23,42,.09),rgba(15,23,42,.04));background-size:200% 100%}
.lt .btn{background:rgba(15,23,42,.07)}
@keyframes float{to{transform:translate(8vmax,6vmax) scale(1.12)}}
@keyframes upin{from{opacity:0;transform:translateY(16px)}}
@keyframes sk{from{background-position:200% 0}to{background-position:-200% 0}}
`;

class CoverWowDialog extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: "open" }); this._tok = 0; this._uid = ++CWC_UID; }
  get lang() { return this._card._lang; }
  get tl() { return this._card._tl; }
  _t(k, v) { return this._card._t(k, v); }
  get ink() { return this._lt ? "15,23,42" : "255,255,255"; }
  theme() {
    if (!this._el) return;
    const lt = this._card?._dark === false;
    if (lt === this._lt) return;
    this._lt = lt;
    this._el.ov.classList.toggle("lt", lt);
    this._el.ov.classList.toggle("dk", !lt);
    this._el.ov.style.setProperty("--gc", lt ? "14,165,233" : "56,189,248");
    this._draw();
  }
  dragging(on) { this._el?.ov.classList.toggle("drag", on); }
  open(card, rect) {
    this._card = card;
    const c = card._config, r = this.shadowRoot;
    this._r = RANGES[c.default_range] ? c.default_range : "24h";
    const hb = (a) => `<button class="hb ${a}" data-a="${a}"><span class="hi"></span><span class="hl"></span></button>`;
    r.innerHTML = `<style>${CSS}${DLG_CSS}</style>
<div class="ov" role="dialog" aria-modal="true" aria-labelledby="dlg-name">
  <div class="aur"><i></i><i></i></div>
  <div class="scroll"><div class="in">
    <div class="top"><div><div class="nm" id="dlg-name"></div><div class="dt"></div></div>
      <button class="x" aria-label="${card._t("close")}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="hero">
      <div class="art hart" tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="100"><span class="dw"></span><span class="ob">${ico("off")}</span></div>
      <div class="hpct"></div>
      <div class="hst"></div><div class="hsub" aria-live="polite"></div>
      <div class="hctl">${hb("open")}${hb("stop")}${hb("close")}</div>
      <div class="pres"></div>
      <div class="tilt"><span>${card._t("slats")}</span><button class="pr" data-t="0">${card._t("sl_closed")}</button><button class="pr" data-t="50">${card._t("sl_half")}</button><button class="pr" data-t="100">${card._t("sl_open")}</button></div>
      <div class="phint"></div>
    </div>
    <nav class="rgs">${Object.keys(RANGES).map((k) => `<button class="rg" data-r="${k}">${card._t(`r_${k}`)}</button>`).join("")}</nav>
    <div class="panel"></div>
    <div class="foot"><span class="upd"></span><button class="btn mi">${card._t("more_info")}</button></div>
  </div></div>
</div>`;
    const $ = (s) => r.querySelector(s);
    this._el = { ov: $(".ov"), scroll: $(".scroll"), panel: $(".panel"), nm: $(".nm"), dt: $(".dt"), art: $(".hart"), dw: $(".hart .dw"), pct: $(".hpct"), hst: $(".hst"), hsub: $(".hsub"), hctl: $(".hctl"), pres: $(".pres"), tilt: $(".tilt"), phint: $(".phint"), rgs: [...r.querySelectorAll(".rg")], nav: $(".rgs"), upd: $(".upd"), hb: {} };
    ["open", "stop", "close"].forEach((a) => { this._el.hb[a] = r.querySelector(`.hb.${a}`); });
    const S0 = card.state();
    this._el.svg = card._mkSvg(this._el.dw, `d${this._uid}`, S0);
    bindArt(this._el.art, card, () => this._el.svg);
    this._el.hctl.addEventListener("click", (e) => { const b = e.target.closest(".hb"); if (!b || b.hasAttribute("disabled")) return; b.classList.remove("sent"); void b.offsetWidth; b.classList.add("sent"); vibrate(8); card.cmd(b.dataset.a); });
    this._el.pres.addEventListener("click", (e) => { const b = e.target.closest(".pr"); if (!b || b.hasAttribute("disabled")) return; vibrate(8); card.setPos(+b.dataset.p); });
    this._el.tilt.addEventListener("click", (e) => { const b = e.target.closest(".pr"); if (b) { vibrate(8); card.setTilt(+b.dataset.t); } });
    $(".x").addEventListener("click", () => this.close());
    globalThis.__wowSwipe?.($(".ov"), $(".scroll"), () => this.close());
    $(".mi").addEventListener("click", () => { card.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: c.entity } })); this.close(); });
    this._el.rgs.forEach((b) => b.addEventListener("click", () => this.setRange(b.dataset.r)));
    this._onKey = (e) => { if (e.key === "Escape") this.close(); };
    document.addEventListener("keydown", this._onKey);
    this._el.scroll.addEventListener("scroll", () => this._el.nav.classList.toggle("stuck", this._el.scroll.scrollTop > this._el.nav.offsetTop - 2), { passive: true });
    this._ro = new ResizeObserver(() => { const w = this._el.panel.clientWidth; if (w && w !== this._lw) { this._lw = w; this._draw(); } });
    this._ro.observe(this._el.panel);
    this._prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    this._lt = undefined;
    this.theme();
    this.refresh();
    this.setRange(this._r, true);
    $(".x").focus({ preventScroll: true });
    if (rect && c.animations !== false && this._el.ov.animate) {
      const W = window.innerWidth, H = window.innerHeight;
      this._from = `inset(${Math.max(0, rect.top)}px ${Math.max(0, W - rect.right)}px ${Math.max(0, H - rect.bottom)}px ${Math.max(0, rect.left)}px round 14px)`;
      this._el.ov.animate([{ clipPath: this._from }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }], { duration: 440, easing: "cubic-bezier(.2,.85,.25,1)" });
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
    const a = this._el.ov.animate([{ clipPath: "inset(0px 0px 0px 0px round 0px)", opacity: 1 }, { clipPath: to, opacity: 0.4 }], { duration: 320, easing: "cubic-bezier(.4,0,.6,1)", fill: "forwards" });
    a.onfinish = done;
  }
  refresh() {
    if (!this._card || this._closing || !this._el) return;
    const card = this._card, S = card.state(), e = this._el, T = S.T, lang = this.lang, ov = e.ov;
    ov.style.setProperty("--rgb", RGB[S.kind]);
    ov.style.setProperty("--c2", C2[S.kind]);
    ["closed", "open", "moving", "off"].forEach((k) => ov.classList.toggle(`k-${k}`, k === S.kind));
    e.nm.textContent = S.name;
    e.dt.textContent = `${T.label} · ${new Date().toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" })}`;
    if (S.st) e.upd.textContent = this._t("last_change", { t: fTime(S.since, lang) });
    card.paint(e.svg, S);
    const dv = card._drag?.v;
    e.pct.innerHTML = S.unavail ? "–" : `${dv ?? Math.round(S.dir ? S.est : S.pos)}<small>%</small>`;
    e.pct.classList.toggle("go", dv != null);
    const hs = `${S.dir ? ico(S.dir === "opening" ? T.ic.open : T.ic.close) : ""}${S.label}`;
    if (hs !== this._hsH) { this._hsH = hs; e.hst.innerHTML = hs; }
    const et = card._etaText(S);
    let sub = et.t;
    if (!S.dir && !card._drag && !et.cls && !S.unavail) sub = this._t("since_state", { s: S.pos <= 1 ? T.off : S.pos >= 99 ? T.on : this._t("as_is"), t: fTime(S.since, lang) });
    if (S.dir && !et.cls) sub = `${S.goal === 100 ? this._t("until_on", { sl: T.on.toLowerCase() }) : S.goal === 0 ? this._t("until_on", { sl: T.off.toLowerCase() }) : this._t("until_pct", { n: S.goal })}${S.eta !== null ? ` · ${S.eta < 1 ? this._t("arriving") : this._t("eta_left", { n: Math.ceil(S.eta) })}` : ""}`;
    e.hsub.textContent = sub;
    e.hsub.className = `hsub ${et.cls}`;
    // large buttons
    const order = T.order.join();
    if (order !== this._ordK) { this._ordK = order; T.order.forEach((a) => e.hctl.appendChild(e.hb[a])); }
    const lab = { open: T.a.open, close: T.a.close, stop: this._t("act_stop") };
    ["open", "stop", "close"].forEach((a) => {
      const b = e.hb[a], icK = a === "stop" ? "stop" : T.ic[a];
      if (b._ic !== icK) { b._ic = icK; b.querySelector(".hi").innerHTML = ico(icK); b.querySelector(".hl").textContent = lab[a]; }
      let dis = !S.ctlOk;
      if (a === "open") dis ||= !(S.feat & F.OPEN) || (S.pos >= 100 && !S.dir);
      if (a === "close") dis ||= !(S.feat & F.CLOSE) || (S.pos <= 0 && !S.dir);
      if (a === "stop") dis ||= !(S.feat & F.STOP) || !S.dir;
      b.toggleAttribute("disabled", dis);
      b.classList.toggle("live", a === "stop" && !!S.dir);
      b.setAttribute("aria-label", `${lab[a]} ${S.name}`);
    });
    // positions: endpoints plus usual ones
    const favs = card._hab?.favs || [];
    const pts = S.canPos ? [0, ...(favs.length ? favs : [25, 50, 75].slice(0, 2)), 100] : [0, 100];
    const pk = `${pts.join()}|${favs.join()}|${S.canPos}`;
    if (pk !== this._pk) {
      this._pk = pk;
      e.pres.innerHTML = pts.map((p) => `<button class="pr" data-p="${p}" ${favs.includes(p) ? `title="${this._t("usual_pos")}"` : ""}>${favs.includes(p) ? ico("star") : ""}${p === 0 ? T.off : p === 100 ? T.on : `${p} %`}</button>`).join("");
    }
    e.pres.querySelectorAll(".pr").forEach((b) => { const p = +b.dataset.p, at = (S.goal ?? S.pos); b.classList.toggle("on", Math.abs(p - at) <= 2); b.toggleAttribute("disabled", !S.ctlOk); });
    e.tilt.classList.toggle("on", !!S.canTilt);
    if (S.canTilt) e.tilt.querySelectorAll(".pr").forEach((b) => b.classList.toggle("on", Math.abs(+b.dataset.t - S.tiltV) <= 15));
    e.phint.textContent = S.unavail ? this._t("back_online") : S.canPos ? `${this._t(T.axis === "x" ? "drag_hint_x" : "drag_hint_y")}${S.canTilt ? this._t("drag_tilt") : ""}` : this._t("tap_art");
    const art = e.art;
    art.classList.toggle("ax-x", T.axis === "x");
    art.setAttribute("aria-valuenow", String(S.pos));
    art.setAttribute("aria-valuetext", S.label);
    art.setAttribute("aria-label", `${S.name}${this._t("art_aria")}`);
    // new history when the parent card reloads it
    if (card._fetchedAt !== this._fa) { this._fa = card._fetchedAt; if (this._loaded) this._render(true); }
  }
  setRange(k, first) {
    if (!RANGES[k]) k = "24h";
    if (k === this._r && !first) return;
    this._r = k;
    this._el.rgs.forEach((b) => { b.classList.toggle("on", b.dataset.r === k); b.setAttribute("aria-pressed", b.dataset.r === k); });
    this._render();
  }
  _render(quiet) {
    const card = this._card, p = this._el.panel;
    if (!card._rows) {
      p.innerHTML = `<div class="card"><div class="skel s"></div></div><div class="card"><div class="skel"></div></div>`; globalThis.__wowView.show(p, card._tl);
      if (!card._fetching) card._fetch().then(() => { if (!card._rows && !this._closing) p.innerHTML = `<div class="card"><div class="empty">${this._t("hist_error")}</div><div style="margin-top:12px"><button class="btn retry">${ico("retry")}${this._t("retry")}</button></div></div>`; p.querySelector(".retry")?.addEventListener("click", () => { card._fetchedAt = 0; this._render(); }); });
      return;
    }
    this._loaded = true;
    const out = this._build(card._rows);
    p.classList.remove("enter");
    p.innerHTML = out;
    if (!quiet && card._config.animations !== false) { void p.offsetWidth; p.classList.add("enter"); }
    this._lw = p.clientWidth;
    this._draw();
  }
  _box(title, body) { return `<div class="card">${title ? `<h3>${title}</h3>` : ""}${body}</div>`; }
  _build(rows) {
    const card = this._card, lang = this.lang, tl = this.tl, L = (k, v) => this._t(k, v), D = (ms) => WI.dur(ms, tl), rg = L(`r_${this._r}_long`), S = card.state(), T = S.T;
    const now = Date.now(), t0 = this._r === "7d" ? startOfDay(now) - 6 * DAY : now - 24 * HR;
    this._span = { t0, t1: now };
    const A = analyze(rows, t0, now);
    this._A = A;
    if (!A.segs.length) return this._box("", `<div class="empty">${L("empty", { pr: T.pr })}</div>`);
    const n = A.moves.length, hb = card._hab || {};
    let ins = n ? L("ins_moved", { r: rg, n }) : L("ins_still", { r: rg });
    const parts = [];
    if (A.closed > MIN) parts.push(L("ins_state_off", { sl: T.off.toLowerCase(), d: D(A.closed) }));
    if (A.open > MIN) parts.push(L("ins_full_on", { sl: T.on.toLowerCase(), d: D(A.open) }));
    if (A.part > MIN) parts.push(L("ins_half", { d: D(A.part) }));
    if (parts.length) ins += L("ins_been", { l: parts.length > 1 ? `${parts.slice(0, -1).join(", ")}${L("and")}${parts[parts.length - 1]}` : parts[0] });
    const hab = [];
    if (hb.closeAt != null) hab.push(L("hab_part", { v: T.vc, t: fMinOfDay(hb.closeAt) }));
    if (hb.openAt != null) hab.push(L("hab_part", { v: T.vo, t: fMinOfDay(hb.openAt) }));
    if (hab.length) ins += L("hab_usual", { l: hab.join(L("and")) });
    if (A.off > MIN) ins += L("ins_off", { d: D(A.off) });
    const stat = (l, v, c) => `<div class="sx" style="--c:${c}"><div class="l">${l}</div><div class="v">${v}</div></div>`;
    const stats = [
      stat(L("moves"), `${n}`, RGB.moving),
      stat(L("s_time_off", { sl: T.off.toLowerCase() }), D(A.closed), RGB.closed),
      stat(L("s_full_on", { s: T.on, sl: T.on.toLowerCase() }), D(A.open), RGB.open),
      A.avg !== null ? stat(L("avg_pos"), `${Math.round(A.avg)} %`, RGB.open) : "",
    ].join("");
    const evs = A.moves.slice(-12).reverse().map((m) => {
      const up = m.to > m.from, c = m.to <= 2 ? RGB.closed : RGB.open;
      const lab = m.to <= 1 ? T.off : m.to >= 99 ? T.on : L("at_pct", { n: m.to });
      const day = this._r === "7d" || startOfDay(m.t) !== startOfDay(now) ? `${fWd(m.t, lang)} ${fDay(m.t, lang)} · ` : "";
      return `<div class="e" style="--c:${c}"><span class="d">${ico(up ? T.ic.open : T.ic.close)}</span><span class="w">${lab}<small>${day}${L("from_pct", { n: m.from })}</small></span><span class="r">${fTime(m.t, lang)}</span></div>`;
    }).join("");
    return this._box("", `<div class="ins">${ins}</div>`)
      + this._box(L("position"), `<div class="chart ch"></div>`)
      + this._box(L("summary"), `<div class="stats">${stats}</div>`)
      + (evs ? this._box(L("moves"), `<div class="ev">${evs}</div>`) : "");
  }
  _draw() {
    const host = this._el?.panel.querySelector(".ch");
    if (!host || !this._A) return;
    const W = host.clientWidth;
    if (W < 80) return;
    const INK = this.ink, lang = this.lang, { t0, t1 } = this._span, week = this._r === "7d", A = this._A;
    const padL = 32, padR = 6, top = 8, ph = 120, H = top + ph + 24, pw = W - padL - padR;
    const X = (t) => padL + ((t - t0) / (t1 - t0)) * pw, Y = (p) => top + (1 - p / 100) * ph;
    const u = `c${this._uid}`;
    let s = `<defs><linearGradient id="ga${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgb(${RGB.open})" stop-opacity=".55"/><stop offset="1" stop-color="rgb(${RGB.open})" stop-opacity=".04"/></linearGradient><pattern id="hz${u}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" stroke="rgba(${RGB.off},.6)" stroke-width="1.5"/></pattern></defs>`;
    [0, 50, 100].forEach((p) => { s += `<line x1="${padL}" x2="${W - padR}" y1="${f1(Y(p))}" y2="${f1(Y(p))}" stroke="rgba(${INK},.08)"/><text class="ax" x="${padL - 6}" y="${f1(Y(p) + 3.5)}" text-anchor="end">${p}%</text>`; });
    // day or hour separators
    if (week) {
      for (let d = startOfDay(t0); d < t1; d += DAY) { const x = X(d); if (x >= padL) s += `<line x1="${f1(x)}" x2="${f1(x)}" y1="${top}" y2="${top + ph}" stroke="rgba(${INK},.1)"/>`; const xm = X(Math.min(d + DAY / 2, t1 - HR)); s += `<text class="ax" x="${f1(xm)}" y="${H - 6}" text-anchor="middle">${startOfDay(d) === startOfDay(t1) ? this._t("today") : fWd(d, lang)}</text>`; }
    } else {
      const d0 = new Date(t0); d0.setMinutes(0, 0, 0);
      let t = d0.getTime() + HR;
      while (new Date(t).getHours() % 3) t += HR;
      for (; t < t1 - 40 * MIN; t += 3 * HR) { const x = X(t); if (x < padL + 12 || x > W - 52) continue; s += `<text class="ax" x="${f1(x)}" y="${H - 6}" text-anchor="middle">${WI.hour(t, lang)}</text>`; }
      s += `<text class="ax" x="${W - padR}" y="${H - 6}" text-anchor="end">${this._t("now")}</text>`;
    }
    // stepped position line
    let d = "", area = "";
    A.segs.forEach((g) => {
      if (g.k === "off") { s += `<rect x="${f1(X(g.a))}" y="${top}" width="${f1(Math.max(1, X(g.b) - X(g.a)))}" height="${ph}" fill="url(#hz${u})"/>`; d += ""; return; }
      const x0 = f1(X(g.a)), x1 = f1(X(g.b)), y = f1(Y(g.p));
      d += `${d ? "L" : "M"}${x0} ${y}H${x1}`;
      area += `M${x0} ${top + ph}V${y}H${x1}V${top + ph}Z`;
    });
    s += `<path class="area" d="${area}" fill="url(#ga${u})"/><path d="${d}" fill="none" stroke="rgb(${RGB.open})" stroke-width="2" stroke-linejoin="round"/>`;
    s += `<line class="cur" x1="0" x2="0" y1="${top}" y2="${top + ph}" style="display:none"/>`;
    host.innerHTML = `<svg viewBox="0 0 ${f1(W)} ${H}" height="${H}">${s}</svg><div class="tip" style="display:none"></div>`;
    const svg = host.querySelector("svg"), tip = host.querySelector(".tip"), cur = host.querySelector(".cur");
    const show = (e) => {
      const rc = svg.getBoundingClientRect(), x = clamp(e.clientX - rc.left, padL, W - padR), t = t0 + ((x - padL) / pw) * (t1 - t0);
      const g = A.segs.find((q) => t >= q.a && t < q.b);
      cur.style.display = ""; cur.setAttribute("x1", f1(x)); cur.setAttribute("x2", f1(x));
      tip.innerHTML = `<b>${week ? `${fWd(t, lang)} ` : ""}${fTime(t, lang)}</b> · ${!g ? this._t("no_data") : g.k === "off" ? this._t("off_l") : g.k === "mv" ? this._t("moving_l") : `${g.p} %`}`;
      tip.style.display = "";
      tip.style.top = `${g && g.k !== "off" ? Y(g.p) : top}px`;
      const tw = tip.offsetWidth; tip.style.left = `${clamp(x, tw / 2, W - tw / 2)}px`;
    };
    const hide = () => { cur.style.display = "none"; tip.style.display = "none"; };
    host.onpointermove = show; host.onpointerdown = show; host.onpointerleave = hide;
    host.onpointerup = (e) => { if (e.pointerType !== "mouse") setTimeout(hide, 1800); };
  }
}

/* =====================================================================
 * Visual editor
 * ===================================================================== */
const S_SEL = (opts) => ({ select: { mode: "dropdown", options: opts.map(([value, label]) => ({ value, label })) } });
const ED_DEF = { language: "auto", layout: "auto", tap_action: "fullscreen", opening: "center", travel_time: 20, show_buttons: true, animations: "auto", default_range: "24h", theme: "auto", invert_position: false };
const ED_CSS = `
:host{display:block;margin-bottom:16px}
.tl{font-size:14px;font-weight:500;color:var(--primary-text-color);margin:2px 0 10px;display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.tl small{font-size:12px;font-weight:400;color:var(--secondary-text-color)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:8px}
.o{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 4px 7px;border-radius:12px;border:1px solid var(--divider-color,rgba(127,127,127,.25));background:var(--card-background-color,transparent);color:var(--primary-text-color);font-size:12.5px;font-weight:500;transition:border-color .2s,background .2s,transform .15s}
.o:hover{border-color:var(--primary-color)}
.o:active{transform:scale(.96)}
.o:focus-visible{box-shadow:0 0 0 2px var(--primary-color)}
.o .pv{width:50px;height:50px}
.o svg.win{--cwo:.75 !important;transition:--cwo .9s cubic-bezier(.4,0,.2,1)}
.o:hover svg.win,.o:focus-visible svg.win{--cwo:.15 !important}
.o.on{border-color:var(--primary-color);background:color-mix(in srgb,var(--primary-color) 12%,transparent);box-shadow:inset 0 0 0 1px var(--primary-color)}
.o small{font-size:10.5px;font-weight:400;color:var(--secondary-text-color);margin-top:-3px}
.desc{font-size:12px;color:var(--secondary-text-color);margin-top:8px;min-height:16px}
${WIN_CSS}${INK_CSS}`;
class CoverWowEditor extends HTMLElement {
  setConfig(c) { this._config = { ...c }; this._render(); }
  set hass(h) { this._hass = h; this._render(); }
  _emit(v) {
    Object.keys(v).forEach((k) => { if (v[k] === "" || v[k] === undefined || v[k] === null || ED_DEF[k] === v[k]) delete v[k]; });
    this._config = v;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: globalThis.__wowSettings.edOut(v) }, bubbles: true, composed: true }));
    this._render();
  }
  async _render() {
    if (!this._hass || !this._config) return;
    const lg = WI.lang(this._hass, this._config), O = (k) => T(lg, k);
    if (!customElements.get("ha-form") && !this._loading) {
      this._loading = true;
      try { const h = await window.loadCardHelpers?.(); const e = await h?.createCardElement({ type: "entities", entities: [] }); await e?.constructor?.getConfigElement?.(); } catch (e) { /* card helpers unavailable */ }
    }
    if (!this._pick) {
      this._pick = document.createElement("div");
      const sr = this._pick.attachShadow({ mode: "open" });
      sr.innerHTML = `<style>${ED_CSS}</style><div class="tl"><span class="tt"></span> <small></small></div><div class="grid" role="radiogroup"></div><div class="desc"></div>`;
      this._tt = sr.querySelector(".tt");
      this._tth = sr.querySelector(".tl small");
      this._grid = sr.querySelector(".grid");
      this._desc = sr.querySelector(".desc");
      this._grid.addEventListener("click", (e) => { const b = e.target.closest(".o"); if (b) this._emit({ ...this._config, cover_type: b.dataset.t === "auto" ? undefined : b.dataset.t }); });
      this.appendChild(this._pick);
    }
    const dark = isDark(this._hass, {});
    const guess = guessType(this._hass.states[this._config.entity], this._config.entity, this._config.name);
    const sel = normType(this._config.cover_type) || "auto";
    const eff = sel === "auto" ? guess : sel;
    const key = `${sel}|${guess}|${dark}|${this._config.opening}|${lg}`;
    if (key !== this._pk) {
      this._pk = key;
      this._tt.textContent = O("type");
      this._tth.textContent = O("type_hint");
      this._grid.setAttribute("aria-label", O("type"));
      this._grid.className = `grid ${dark ? "dk" : "lt"}`;
      const opts = [["auto", { label: "Auto", hint: T(lg, "auto_hint", { t: typeLabel(lg, guess).toLowerCase() }) }], ...Object.keys(TYPES).map((k) => [k, { label: typeLabel(lg, k), hint: T(lg, `th_${k}`) }])];
      this._grid.innerHTML = opts.map(([k, v], i) => `<button class="o${k === sel ? " on" : ""}" role="radio" aria-checked="${k === sel}" data-t="${k}" title="${v.hint}"><span class="pv">${winSvg(k === "auto" ? guess : k, `e${i}`, this._config.opening || "center")}</span>${v.label}${k === "auto" ? `<small>${typeLabel(lg, guess)}</small>` : ""}</button>`).join("");
      this._grid.querySelectorAll("svg.win").forEach((s, i) => { const k = opts[i][0] === "auto" ? guess : opts[i][0]; s.classList.add("day"); s.style.setProperty("--fabc", TYPES[k].fab); s.style.setProperty("--cwt", ".6"); });
      this._desc.textContent = opts.find(([k]) => k === sel)[1].hint;
    }
    const schema = [
      { name: "entity", required: true, selector: { entity: { domain: "cover" } } },
      { name: "name", selector: { text: {} } },
      { type: "grid", name: "", flatten: true, schema: [
        { name: "layout", selector: S_SEL([["auto", O("o_auto_fit")], ["compact", O("o_compact")], ["row", O("o_row")], ["tile", O("o_tile")], ["wide", O("o_wide")]]) },
        { name: "tap_action", selector: S_SEL([["fullscreen", O("o_fullscreen")], ["toggle", O("o_toggle")], ["more-info", O("o_more_info")], ["none", O("o_none")]]) },
      ] },
      ...(eff === "curtain" ? [{ name: "opening", selector: S_SEL(OPENINGS.map((k) => [k, O(`o_${k}`)])) }] : []),
      { type: "expandable", name: "", flatten: true, title: O("advanced"), schema: [
        { name: "fabric_color", selector: { text: {} } },
        { name: "invert_position", selector: { boolean: {} } },
        { name: "travel_time", selector: { number: { min: 2, max: 180, step: 1, mode: "box", unit_of_measurement: "s" } } },
        { name: "show_buttons", selector: { boolean: {} } },
        { name: "sun_entity", selector: { entity: { domain: "sun" } } },
        { name: "default_range", selector: S_SEL(Object.keys(RANGES).map((k) => [k, O(`r_${k}`)])) },
        { name: "theme", selector: S_SEL([["auto", O("o_auto_theme")], ["light", O("o_light")], ["dark", O("o_dark")]]) },
        { name: "language", selector: S_SEL([["auto", O("o_auto_lang")], ...["en", "es", "ca"].map((l) => [l, WI.NAMES[l]])]) },
        { name: "animations", selector: globalThis.__wowSettings.animSel(lg) },
      ] },
    ];
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => { const k = `l_${s.name}`, v = T(WI.lang(this._hass, this._config), k); return v === k ? s.name : v; };
      this._form.computeHelper = (s) => { const k = `h_${s.name}`, v = T(WI.lang(this._hass, this._config), k); return v === k ? undefined : v; };
      this._form.addEventListener("value-changed", (ev) => { ev.stopPropagation(); this._emit({ ...ev.detail.value }); });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    globalThis.__wowDevice.form(this._form, schema, lg);
    this._form.data = globalThis.__wowSettings.edIn({ ...ED_DEF, ...this._config });
    globalThis.__wowSettings.edLink(this); // «WOW Cards settings» at the top of every editor
  }
}

if (!customElements.get("cover-wow-editor")) customElements.define("cover-wow-editor", CoverWowEditor);
if (!customElements.get("cover-wow-dialog")) customElements.define("cover-wow-dialog", CoverWowDialog);
if (!customElements.get("cover-wow-card")) {
  globalThis.__wowDevice.card(CoverWowCard); // a format per device
  customElements.define("cover-wow-card", CoverWowCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "cover-wow-card", name: "Cover WOW Card", description: T(WI.haLang(), "card_desc"), preview: true });
  console.info(`%c COVER-WOW-CARD %c v${CWC_VERSION} `, "background:#FBBF24;color:#0b0d12;border-radius:3px 0 0 3px;padding:2px 4px", "background:#818CF8;color:#0b0d12;border-radius:0 3px 3px 0;padding:2px 4px");
}

/* =====================================================================
 * Group: several windows on one facade. Linked mode moves them all with one gesture
 * ===================================================================== */
IC.link = '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>';
IC.unlink = '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/><path d="M4 4l16 16"/>';
/* Strips words common to all names: "Office left blind" -> "Left blind" */
function shortNames(names) {
  const words = names.map((n) => String(n).split(/\s+/).filter(Boolean));
  if (names.length < 2) return { names: names.map(capFirst), common: "" };
  const low = (w) => w.toLowerCase();
  const common = words[0].filter((w) => !/^(de|del|la|el|los|las)$/i.test(w) && words.every((ws) => ws.some((x) => low(x) === low(w))));
  const out = words.map((ws) => { const r = ws.filter((w) => !common.some((c) => low(c) === low(w))); return capFirst((r.length ? r : ws).join(" ").replace(/\s+(de|del)$/i, "")); });
  return { names: out, common: capFirst(common.join(" ")) };
}
const G_CSS = `
.gw-in{position:absolute;inset:0;display:flex;flex-direction:column;padding:10px 12px 10px}
.hd{display:flex;align-items:center;gap:10px;min-width:0;flex:none}
.tt{flex:1;min-width:0}
.tt .name{font-size:15px}
.sum{font-size:12.5px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:.7;font-variant-numeric:tabular-nums;transition:color .2s}
.sum.mv{opacity:1;color:var(--acc);font-weight:600}
.sum.go{opacity:1;color:rgb(var(--gc));font-weight:600}
.sum.err{opacity:1;color:#f87171}
.lt .sum.go{color:color-mix(in srgb,rgb(var(--gc)) 75%,#000)}
.lt .sum.err{color:#dc2626}
.lk{all:unset;box-sizing:border-box;cursor:pointer;flex:none;height:34px;padding:0 12px 0 10px;border-radius:999px;display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;background:rgba(255,255,255,.07);transition:background .25s,color .25s,transform .15s}
.lk .ico{width:16px;height:16px;stroke-width:2.1}
.lk:hover{background:rgba(255,255,255,.13)}
.lk:active{transform:scale(.94)}
.lk:focus-visible{box-shadow:0 0 0 2px var(--acc)}
.lk[aria-pressed="true"]{background:rgba(var(--gc),.2);color:rgb(var(--gc))}
.lt .lk{background:rgba(15,23,42,.05)}
.lt .lk[aria-pressed="true"]{background:rgba(var(--gc),.16);color:color-mix(in srgb,rgb(var(--gc)) 75%,#000)}
.hd .ctl{width:auto}
.hd .b{width:36px;flex:none;height:34px}
.row{position:relative;flex:1;min-height:0;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;align-content:center;gap:var(--gap,12px);margin-top:6px}
.row::before{content:"";position:absolute;left:var(--rl,0px);width:var(--rw,0px);top:var(--rt,0px);height:2px;border-radius:2px;background:rgba(var(--gc),.55);opacity:0;transform:scaleX(.6);transition:opacity .25s,transform .3s cubic-bezier(.2,.8,.2,1)}
.row.linked::before{opacity:1;transform:none}
.row.wrap::before{display:none}
.row.wrap .wt{flex-direction:row;align-items:baseline;gap:5px}
.row.wrap .wp{flex:none}
.w{display:flex;flex-direction:column;align-items:center;flex:none;width:var(--cw,80px);position:relative;-webkit-tap-highlight-color:transparent}
.w .art{width:var(--ws,80px);height:var(--wh,80px)}
.wt{display:flex;flex-direction:column;align-items:center;max-width:100%;min-width:0}
.wl,.wp{max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wl{font-size:12px;font-weight:500;margin-top:2px;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:.85}
.wp{font-size:12px;font-weight:600;font-variant-numeric:tabular-nums;color:rgb(var(--c));transition:color .4s;line-height:1.3}
.lt .wp{color:color-mix(in srgb,rgb(var(--c)) 70%,#000)}
.wp.go{color:rgb(var(--gc))}
.w .ob{right:0;bottom:2px}
.w.k-off .ob{display:grid}
/* split layout: windows on the left, as large as possible; text and controls on the right */
.g-split .gw-in{flex-direction:row;gap:clamp(10px,3cqw,22px);padding:12px 12px 12px 8px}
.g-split .row{order:0;margin-top:0;align-items:center;min-width:0}
.g-split .hd{order:1;flex-direction:column;align-items:stretch;justify-content:space-between;width:clamp(112px,30cqw,220px);gap:8px;padding:2px 0}
.g-split .tt .name{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;font-size:clamp(15px,4.4cqw,18px);line-height:1.2}
.g-split .sum{white-space:normal;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;margin-top:4px;line-height:1.3}
.g-split .lk{justify-content:center;width:100%}
.g-split .lk span{display:inline !important}
.g-split .hd .ctl{width:100%;gap:6px}
.g-split .hd .b{flex:1;width:auto;height:clamp(36px,12cqh,46px)}
.g-split .hd{overflow:hidden}
.g-split .hd.f-ctl .ctl,.g-split .hd.f-sum .sum,.g-split .hd.f-lk .lk{display:none !important}
.g-split .hd.f-1 .tt .name{-webkit-line-clamp:1}
.g-split .wt{flex-direction:row;align-items:baseline;gap:5px}
.g-split .wp{flex:none}
.g-split .wl{font-size:12.5px}
.g-split .wp{font-size:12.5px}
.empty-g{flex:1;display:grid;place-items:center;text-align:center;font-size:13px;opacity:.75;padding:0 12px}
@container (max-width:330px){.lk span{display:none}.lk{padding:0 9px}.hd .b{width:32px}}
@container (max-height:150px){.wl{font-size:11px;margin-top:0}.wp{font-size:11px}}
@container (max-height:100px){.wl{display:none}}
`;

class CoverWowGroupCard extends HTMLElement {
  constructor() { super(); this._uid = ++CWC_UID; this._E = []; }
  static getStubConfig(hass) {
    const st = hass?.states || {};
    const ids = Object.keys(st).filter((id) => id.startsWith("cover.") && !/garage|gate|door/.test(st[id]?.attributes?.device_class || "")).slice(0, 4);
    return { entities: ids.length ? ids : ["cover.left_blind", "cover.right_blind"] };
  }
  static getConfigElement() { return document.createElement("cover-wow-group-editor"); }
  setConfig(c) {
    if (!c || !Array.isArray(c.entities) || !c.entities.length) throw new Error(T(WI.lang(this._hass, c), "err_entities"));
    const list = c.entities.map((e) => (typeof e === "string" ? { entity: e } : e));
    if (list.some((e) => !/^cover\./.test(e?.entity || ""))) throw new Error(T(WI.lang(this._hass, c), "err_all_cover"));
    this._config = { layout: "auto", show_buttons: true, linked: true, animations: true, ...c };
    this._config.animations = globalThis.__wowSettings.anim(this, c); // card > device > home > default
    this._list = list;
    const key = `cwc-link:${list.map((e) => e.entity).join(",")}`;
    this._linkKey = key;
    const saved = store.get(key);
    this._linked = typeof saved === "boolean" ? saved : this._config.linked !== false;
    // one engine per window: cover-wow-card logic without its illustration
    this._E.forEach((e) => { e._onChange = null; clearInterval(e._mvT); });
    this._E = list.map((x) => {
      const e = document.createElement("cover-wow-card");
      e._headless = true;
      e.dispatchEvent = (ev) => this.dispatchEvent(ev); // it is not on the page: what it asks Home Assistant for leaves from the group
      e.setConfig({ theme: this._config.theme, animations: this.__wowAnim, travel_time: this._config.travel_time, language: this._config.language, ...x });
      e._onChange = () => this._schedule();
      if (this._hass) e.hass = this._hass;
      return e;
    });
    this._build();
    if (this._hass) this._update();
  }
  getCardSize() { return 3; }
  get _tl() { return WI.lang(this._hass, this._config); }
  _t(k, v) { return T(this._tl, k, v); }
  getGridOptions() { return { columns: this._list?.length > 2 ? 12 : 6, rows: 3, min_columns: 6, min_rows: 2 }; }
  getLayoutOptions() { return { grid_columns: this._list?.length > 2 ? 4 : 2, grid_rows: 3 }; }
  set hass(h) {
    globalThis.__wowSettings.hass(h);
    const old = this._hass;
    this._hass = h;
    if (!this._card) this._build();
    const themed = this._theme();
    const ids = [...this._list.map((x) => x.entity), "sun.sun"];
    const changed = !old || ids.some((id) => old.states[id] !== h.states[id]);
    if (changed) this._E.forEach((e) => { e.hass = h; });
    else this._E.forEach((e) => { e._hass = h; });
    // Re-render only when the group's own entities or the theme change.
    if (changed || themed) this._schedule();
  }
  connectedCallback() {
    try { this._mq = window.matchMedia("(prefers-color-scheme: dark)"); this._onMq = () => this._theme(); this._mq.addEventListener("change", this._onMq); } catch (e) { /* matchMedia unavailable */ }
    this._tick = setInterval(() => { if (!document.hidden) this._update(); }, 30e3);
    this._refT = setInterval(() => { if (!document.hidden) this._E.forEach((e) => e._fetch()); }, 30 * MIN);
    if (this._card) this._observe();
  }
  disconnectedCallback() {
    this._ro?.disconnect();
    try { this._mq?.removeEventListener("change", this._onMq); } catch (e) { /* matchMedia unavailable */ }
    clearInterval(this._tick); clearInterval(this._refT); clearTimeout(this._hT);
    this._E.forEach((e) => { clearInterval(e._mvT); e._mvT = null; e._dlg?.close(true); });
  }
  _schedule() { if (this._raf) return; this._raf = requestAnimationFrame(() => { this._raf = null; this._update(); }); }
  _theme() {
    if (!this._card) return false;
    const dark = isDark(this._hass, this._config);
    if (dark === this._dark) return false;
    this._dark = dark;
    this._card.classList.toggle("lt", !dark);
    this._card.classList.toggle("dk", dark);
    this._card.style.setProperty("--gc", dark ? "56,189,248" : "14,165,233");
    return true;
  }
  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const n = this._list.length, btn = (a) => `<button class="b ${a}" data-a="${a}"></button>`;
    this.shadowRoot.innerHTML = `<style>${CSS}${G_CSS}</style>
<ha-card class="notap">
  <div class="bg"></div><div class="glow"></div>
  <div class="gw-in">
    <div class="hd">
      <div class="tt"><div class="name"></div><div class="sum" aria-live="polite"></div></div>
      <button class="lk" aria-pressed="false"></button>
      <div class="ctl">${btn("open")}${btn("stop")}${btn("close")}</div>
    </div>
    <div class="row">${this._list.map((x, i) => `<div class="w" data-i="${i}"><div class="art" tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="100"><span class="dw"></span><span class="ob">${ico("off")}</span><span class="bub"></span></div><div class="wt"><span class="wl"></span><span class="wp"></span></div></div>`).join("")}</div>
  </div>
</ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._card = $("ha-card");
    this._el = { hd: $(".hd"), name: $(".name"), sum: $(".sum"), lk: $(".lk"), ctl: $(".ctl"), row: $(".row"), b: {}, w: [...this.shadowRoot.querySelectorAll(".w")] };
    ["open", "stop", "close"].forEach((a) => { this._el.b[a] = $(`.b.${a}`); });
    this._el.w.forEach((w, i) => {
      w._art = w.querySelector(".art"); w._dw = w.querySelector(".dw"); w._bub = w.querySelector(".bub"); w._wl = w.querySelector(".wl"); w._wp = w.querySelector(".wp");
      w._svgKey = null;
      bindArt(w._art, this._proxy(i), () => w._svg);
    });
    this._el.lk.addEventListener("click", (e) => {
      e.stopPropagation();
      this._linked = !this._linked;
      store.set(this._linkKey, this._linked);
      vibrate(8);
      this._hint(this._t(this._linked ? "g_hint_linked" : "g_hint_apart"), 2600);
    });
    this._el.ctl.addEventListener("click", (e) => {
      e.stopPropagation();
      const b = e.target.closest(".b");
      if (!b || b.hasAttribute("disabled")) return;
      b.classList.remove("sent"); void b.offsetWidth; b.classList.add("sent");
      vibrate(8);
      const a = b.dataset.a;
      this._E.forEach((en) => { const S = en.state(); if (!S.ctlOk) return; if (a === "stop") { if (S.dir) en.cmd("stop"); } else en.cmd(a); });
    });
    this._dark = undefined;
    this._card.classList.toggle("noanim", this._config.animations === false);
    this._theme();
    this._observe();
  }
  /* Adapter for bindArt targeting one window or, in linked mode, all of them */
  _proxy(i) {
    const g = this, E = () => g._E[i];
    return {
      state: () => E().state(),
      get _opening() { return E()._opening; },
      get _drag() { return E()._drag; },
      _inner: () => {},
      _dragStart(axis) {
        g._set = g._linked && axis !== "tilt" ? g._E.filter((e) => e.state().ctlOk) : [E()];
        if (!g._set.includes(E())) g._set.push(E());
        g._dragI = i;
        g._set.forEach((e) => e._dragStart(axis));
        g._el.w[i].classList.add("drag");
      },
      _dragTo(v, axis, exact) { (g._set || [E()]).forEach((e, k) => { e._dragTo(v, axis, exact || k > 0); }); },
      _dragEnd(commit) {
        const set = g._set || [E()];
        g._set = null; g._dragI = null;
        g._el.w[i].classList.remove("drag");
        set.forEach((e) => e._dragEnd(commit));
      },
      tapArt() { g._openWin(i); },
    };
  }
  _openWin(i) {
    const e = this._E[i], w = this._el.w[i];
    if (!e?._hass?.states[e._config.entity]) return;
    vibrate(8);
    e._openDlg(w._art.getBoundingClientRect());
  }
  _hint(text, ms) { this._hm = { text, until: Date.now() + ms }; clearTimeout(this._hT); this._hT = setTimeout(() => { this._hm = null; this._update(); }, ms); this._update(); }
  _observe() {
    this._ro?.disconnect();
    this._ro = new ResizeObserver(() => this._size());
    this._ro.observe(this._card);
  }
  /* Picks the layout and row count that yield the largest windows */
  _size() {
    const row = this._el.row, n = this._list.length, card = this._card;
    const cw = card.clientWidth, ch = card.clientHeight;
    if (!cw || !ch) return;
    const L = this._config.layout, AR = 89 / 86;
    const gap = clamp(cw * 0.035, 6, 18);
    const cands = [];
    ["split", "stacked"].forEach((lay) => {
      if ((L === "split" || L === "stacked") && L !== lay) return;
      const panel = clamp(cw * 0.3, 112, 220), pg = clamp(cw * 0.03, 10, 22);
      const rw = lay === "split" ? cw - 20 - panel - pg : cw - 24;
      const rh = lay === "split" ? ch - 24 : ch - 20 - 46;
      for (let r = 1; r <= Math.min(n, n >= 5 ? 3 : 2); r++) {
        const cols = Math.ceil(n / r), lab = lay === "split" || r > 1 ? 20 : ch < 150 ? 28 : 34;
        const cell = (rh - (r - 1) * gap) / r;
        const ws = Math.min((rw - (cols - 1) * gap) / cols, (cell - lab) / AR);
        const score = ws * (lay === "split" ? 1.04 : 1) * (r === 1 ? 1.06 : 1);
        cands.push({ lay, r, cols, ws, score, rw });
      }
    });
    const best = cands.sort((a, b) => b.score - a.score)[0];
    if (!best) return;
    card.classList.toggle("g-split", best.lay === "split");
    this._split = best.lay === "split";
    row.classList.toggle("wrap", best.r > 1);
    this._rows2 = best.r;
    const W = row.clientWidth || best.rw;
    const ws = Math.floor(clamp(best.ws, 34, 420));
    const colW = Math.floor((W - (best.cols - 1) * gap) / best.cols - 0.5);
    row.style.setProperty("--ws", `${ws}px`);
    row.style.setProperty("--wh", `${Math.floor(ws * AR)}px`);
    row.style.setProperty("--cw", `${Math.max(colW, ws)}px`);
    row.style.setProperty("--gap", `${gap}px`);
    this._fit();
    requestAnimationFrame(() => {
      const arts = this._el.w.map((w) => w._art), r0 = row.getBoundingClientRect();
      const a = arts[0]?.getBoundingClientRect(), b = arts[arts.length - 1]?.getBoundingClientRect();
      if (!a || !b) return;
      row.style.setProperty("--rl", `${a.left - r0.left + a.width / 2}px`);
      row.style.setProperty("--rw", `${b.left - a.left}px`);
      row.style.setProperty("--rt", `${a.top - r0.top + a.height * 0.1}px`);
    });
  }
  /* Controls column: hides whatever does not fit entirely (buttons, summary, link toggle) so nothing is clipped */
  _fit() {
    const hd = this._el?.hd;
    if (!hd) return;
    const steps = ["f-ctl", "f-sum", "f-lk", "f-1"];
    hd.classList.remove(...steps);
    if (!this._split) return;
    const over = () => hd.scrollHeight > hd.clientHeight + 1;
    for (const k of steps) { if (!over()) break; hd.classList.add(k); }
  }
  _update() {
    if (!this._hass || !this._card || !this._el) return;
    const c = this._config, e = this._el, card = this._card;
    const SS = this._E.map((en) => en.state());
    const n = SS.length, ok = SS.filter((S) => !S.unavail);
    const names = shortNames(SS.map((S) => S.name));
    e.name.textContent = c.name || names.common || this._t("g_windows");
    // color and brightness based on the combined incoming light
    const avg = ok.length ? ok.reduce((a, S) => a + S.pos, 0) / ok.length : 0;
    const moving = SS.filter((S) => S.dir), kind = !ok.length ? "off" : moving.length ? "moving" : avg <= 1 ? "closed" : "open";
    card.style.setProperty("--rgb", RGB[kind]);
    card.style.setProperty("--k", kind === "open" ? (0.12 + (avg / 100) * 0.45).toFixed(2) : { closed: ".1", moving: ".45", off: ".04" }[kind]);
    ["closed", "open", "moving", "off"].forEach((k) => card.classList.toggle(`k-${k}`, k === kind));
    // windows
    SS.forEach((S, i) => {
      const w = e.w[i], en = this._E[i];
      const sk = `${S.type}|${en._opening}|${en._config.fabric_color || ""}`;
      if (sk !== w._svgKey) { w._svgKey = sk; w._svg = en._mkSvg(w._dw, `g${this._uid}_${i}`, S); w._svg.setAttribute("viewBox", "7 3 86 89"); }
      en.paint(w._svg, S);
      w.classList.toggle("k-off", !!S.unavail);
      w._wl.textContent = names.names[i];
      const dv = en._drag?.v;
      w._wp.textContent = S.unavail ? this._t("unavailable") : dv != null ? `→ ${dv} %` : S.dir ? `${Math.round(S.est)} % ${S.dir === "opening" ? "↑" : "↓"}` : S.pos >= 99 ? S.T.on : S.pos <= 1 ? S.T.off : `${S.pos} %`;
      w._wp.classList.toggle("go", dv != null);
      w.style.setProperty("--c", S.unavail ? RGB.off : S.dir ? RGB.moving : S.pos <= 1 ? RGB.closed : RGB.open);
      w._bub.textContent = this._dragI === i && dv != null ? `${dv} %` : en._tiltDrag != null ? this._t("slats_pct", { n: en._tiltDrag }) : "";
      const art = w._art;
      art.classList.toggle("ax-x", S.T.axis === "x");
      art.classList.toggle("ro", !S.ctlOk);
      art.setAttribute("aria-valuenow", String(S.pos));
      art.setAttribute("aria-valuetext", `${names.names[i]}: ${S.label}`);
      art.setAttribute("aria-label", `${S.name}${this._t("g_drag")}${this._linked ? this._t("g_linked") : ""}${this._t("kb_details")}`);
      art.title = S.ctlOk ? this._t("g_title", { w: names.names[i], l: this._linked ? this._t("g_title_l") : "" }) : this._t("g_off", { w: names.names[i] });
    });
    // summary
    let sum = "", cls = "";
    const err = this._E.find((en) => en._m && Date.now() < en._m.until && en._m.kind === "err");
    const dragE = this._dragI != null ? this._E[this._dragI] : null;
    if (err) { sum = `${shortNames([err.state().name]).names[0]}: ${err._m.text}`; cls = "err"; }
    else if (dragE && dragE._drag?.v != null) { sum = `→ ${dragE._drag.v} %${this._set && this._set.length > 1 ? ` · ${this._set.length === n ? this._t("g_all") : this._t("g_n_windows", { n: this._set.length })}` : ""}`; cls = "go"; }
    else if (this._hm && Date.now() < this._hm.until) { sum = this._hm.text; cls = "go"; }
    else if (moving.length) {
      const eta = Math.max(0, ...moving.map((S) => S.eta || 0));
      sum = `${moving.length === n ? this._t("g_all_moving") : this._t("g_m_moving", { m: moving.length, n })}${eta >= 1 ? this._t("g_ready_in", { s: Math.ceil(eta) }) : this._t("g_arriving")}`;
      cls = "mv";
    } else if (!ok.length) sum = this._t("unavailable");
    else {
      const open = ok.filter((S) => S.pos > 1).length;
      sum = open === 0 ? this._t(ok.length === n ? "g_all_closed" : "g_closed") : ok.every((S) => S.pos >= 99) ? this._t("g_all_open") : this._t("g_some_open", { o: open, n: ok.length, a: Math.round(avg) });
      if (ok.length < n) sum += this._t("g_n_off", { n: n - ok.length });
    }
    e.sum.textContent = sum;
    e.sum.className = `sum ${cls}`;
    const fk = `${e.name.textContent}|${sum}|${c.show_buttons !== false}|${this._list.length > 1}`;
    if (fk !== this._fk) { this._fk = fk; requestAnimationFrame(() => this._fit()); }
    // link toggle
    e.lk.setAttribute("aria-pressed", String(this._linked));
    const lkH = `${ico(this._linked ? "link" : "unlink")}<span>${this._t(this._linked ? "g_together" : "g_separate")}</span>`;
    if (lkH !== this._lkH) { this._lkH = lkH; e.lk.innerHTML = lkH; }
    e.lk.title = this._t(this._linked ? "g_lk_on" : "g_lk_off");
    e.lk.style.display = n > 1 ? "" : "none";
    e.row.classList.toggle("linked", this._linked && n > 1);
    // group buttons
    const showB = c.show_buttons !== false;
    e.ctl.style.display = showB ? "" : "none";
    if (showB) {
      const same = SS.every((S) => S.T.a.open === SS[0].T.a.open);
      const lab = { open: this._t("g_btn", { a: same ? SS[0].T.a.open : this._t("act_open") }), close: this._t("g_btn", { a: same ? SS[0].T.a.close : this._t("act_close") }), stop: this._t("g_stop_all") };
      const icn = { open: same ? SS[0].T.ic.open : "up", close: same ? SS[0].T.ic.close : "down", stop: "stop" };
      ["open", "stop", "close"].forEach((a) => {
        const b = e.b[a];
        if (b._ic !== icn[a]) { b._ic = icn[a]; b.innerHTML = ico(icn[a]); }
        let dis = !ok.length;
        if (a === "open") dis ||= ok.every((S) => S.pos >= 100 && !S.dir);
        if (a === "close") dis ||= ok.every((S) => S.pos <= 0 && !S.dir);
        if (a === "stop") dis ||= !moving.length;
        b.toggleAttribute("disabled", dis);
        b.classList.toggle("live", a === "stop" && !!moving.length);
        b.setAttribute("aria-label", lab[a]);
        b.title = lab[a];
      });
    }
    if (!this._sized) { this._sized = true; requestAnimationFrame(() => this._size()); }
  }
}

/* Group editor */
/* Group editor labels: gl_ / gh_ keys first, then the shared l_ / h_ ones */
const gLabel = (lg, name) => { for (const k of [`gl_${name}`, `l_${name}`]) { const v = T(lg, k); if (v !== k) return v; } return name; };
const gHelp = (lg, name) => { const k = `gh_${name}`, v = T(lg, k); return v === k ? undefined : v; };
class CoverWowGroupEditor extends HTMLElement {
  setConfig(c) { this._config = { ...c }; this._render(); }
  set hass(h) { this._hass = h; this._render(); }
  async _render() {
    if (!this._hass || !this._config) return;
    const O = (k) => T(WI.lang(this._hass, this._config), k);
    if (!customElements.get("ha-form") && !this._loading) {
      this._loading = true;
      try { const h = await window.loadCardHelpers?.(); const e = await h?.createCardElement({ type: "entities", entities: [] }); await e?.constructor?.getConfigElement?.(); } catch (e) { /* card helpers unavailable */ }
    }
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => gLabel(WI.lang(this._hass, this._config), s.name);
      this._form.computeHelper = (s) => gHelp(WI.lang(this._hass, this._config), s.name);
      this._form.addEventListener("value-changed", (ev) => {
        ev.stopPropagation();
        const v = { ...ev.detail.value };
        // keep per-window options (type, color, etc.) coming from YAML
        const prev = (this._config.entities || []).map((x) => (typeof x === "string" ? { entity: x } : x));
        v.entities = (v.entities || []).map((id) => { const p = prev.find((x) => x.entity === id); return p && Object.keys(p).length > 1 ? p : id; });
        ["name", "travel_time"].forEach((k) => { if (v[k] === "" || v[k] === undefined) delete v[k]; });
        if (v.linked === true) delete v.linked;
        if (v.show_buttons === true) delete v.show_buttons;
        if (v.animations === true) delete v.animations;
        if (v.theme === "auto") delete v.theme;
        if (v.layout === "auto") delete v.layout;
        if (v.language === "auto") delete v.language;
        this._config = v;
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: globalThis.__wowSettings.edOut(v) }, bubbles: true, composed: true }));
      });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    globalThis.__wowDevice.form(this._form, [
      { name: "entities", required: true, selector: { entity: { domain: "cover", multiple: true } } },
      { name: "name", selector: { text: {} } },
      { name: "layout", selector: S_SEL([["auto", O("o_auto_size")], ["split", O("o_g_split")], ["stacked", O("o_g_stacked")]]) },
      { type: "grid", name: "", flatten: true, schema: [
        { name: "linked", selector: { boolean: {} } },
        { name: "show_buttons", selector: { boolean: {} } },
      ] },
      { type: "expandable", name: "", flatten: true, title: O("advanced"), schema: [
        { name: "travel_time", selector: { number: { min: 2, max: 180, step: 1, mode: "box", unit_of_measurement: "s" } } },
        { name: "theme", selector: S_SEL([["auto", O("o_auto_theme")], ["light", O("o_light")], ["dark", O("o_dark")]]) },
        { name: "language", selector: S_SEL([["auto", O("o_auto_lang")], ...["en", "es", "ca"].map((l) => [l, WI.NAMES[l]])]) },
        { name: "animations", selector: globalThis.__wowSettings.animSel(WI.lang(this._hass, this._config)) },
      ] },
    ], WI.lang(this._hass, this._config));
    this._form.data = globalThis.__wowSettings.edIn({ layout: "auto", language: "auto", linked: true, show_buttons: true, animations: true, theme: "auto", ...this._config, entities: (this._config.entities || []).map((x) => (typeof x === "string" ? x : x.entity)) });
    globalThis.__wowSettings.edLink(this); // «WOW Cards settings» at the top of every editor
  }
}
if (!customElements.get("cover-wow-group-editor")) customElements.define("cover-wow-group-editor", CoverWowGroupEditor);
if (!customElements.get("cover-wow-group-card")) {
  globalThis.__wowDevice.card(CoverWowGroupCard);
  customElements.define("cover-wow-group-card", CoverWowGroupCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "cover-wow-group-card", name: "Cover WOW Group", description: T(WI.haLang(), "card_desc_group"), preview: true });
}
})();