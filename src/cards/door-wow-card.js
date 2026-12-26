/*
 * Door WOW Card for Home Assistant
 *   custom:door-wow-card   doors, gates, shutters and barriers (binary_sensor.*, cover.*,
 *                          or a switch/button/script/lock in latch mode)
 *
 * Animated door illustration that follows the real state. Supported door_type values:
 * tilt, sectional, roller, sliding, swing, pedestrian, pedestrian_outer, entrance and
 * barrier (the Spanish names of earlier versions are still accepted). mode: latch targets electric strikes: open only, no close
 * and no left-open warning. States: closed, open, open too long, moving and
 * unavailable. Layouts: compact, tile, row and wide; layout: auto adapts to the
 * grid size. A tap toggles the door (opening requires a press-and-hold); a double
 * tap opens the fullscreen dialog with a timeline and opening stats (24 h / 7 days).
 * With tap_action: fullscreen the corner button is shown again.
 *
 * type: custom:door-wow-card
 * entity: binary_sensor.driveway_gate
 * door_type: sliding
 * control_entity: switch.driveway_gate_relay
 */
(() => {
const DWC_VERSION = "1.3.0";
const WI = globalThis.__wowI18n; // from wow-core.js (deps: ["core"])
const WA = globalThis.__wowA11y; // from wow-core.js: accessible names and descriptions

const HR = 3600e3, MIN = 60e3, DAY = 864e5, HOLD_MS = 600, DBL_MS = 260;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v) => (v === undefined || v === null || v === "" || isNaN(Number(v)) ? null : Number(v));
const f1 = (v) => (Math.round(v * 10) / 10).toString();
const fTime = (t, lang) => WI.time(t, lang);
const fWd = (t, lang) => { const s = new Date(t).toLocaleDateString(lang, { weekday: "short" }).replace(".", ""); return s.charAt(0).toUpperCase() + s.slice(1); };
const fDay = (t, lang) => new Date(t).toLocaleDateString(lang, { day: "numeric", month: "short" }).replace(".", "");
const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const vibrate = (ms) => { try { navigator.vibrate?.(ms); } catch (e) { /* vibration unsupported */ } };

/* Registered CSS property so the illustration can transition: --dp goes from 0 (closed) to 1 (open) */
try { CSS.registerProperty({ name: "--dp", syntax: "<number>", inherits: true, initialValue: "0" }); } catch (e) { /* already registered or unsupported */ }

/* ---------- state colors ---------- */
const RGB = { closed: "52,211,153", open: "251,146,60", alert: "239,68,68", moving: "56,189,248", off: "148,163,184" };
const C2 = { closed: "#0EA5E9", open: "#F43F5E", alert: "#F97316", moving: "#6366F1", off: "#475569" };
const BAD = ["unavailable", "unknown"];
/* A button or script that was never used reads "unknown": only "unavailable" means it cannot be used */
const STATELESS = ["button", "input_button", "script", "automation"];
const ctlUsable = (id, st) => !!st && (STATELESS.includes(id.split(".")[0]) ? st.state !== "unavailable" : !BAD.includes(st.state));
const OPEN_STATES = ["on", "open", "opening", "true", "1", "abierta", "abierto"]; // lang-allow: values some integrations report

/* ---------- door types ---------- */
const TYPES = ["tilt", "sectional", "roller", "sliding", "swing", "pedestrian", "pedestrian_outer", "entrance", "barrier"];
/* door_type values of earlier versions, accepted forever so existing dashboards keep working */
const TYPE_ALIAS = { basculante: "tilt", seccional: "sectional", enrollable: "roller", corredera: "sliding", batiente: "swing", peatonal: "pedestrian", peatonal_ext: "pedestrian_outer", entrada: "entrance", barrera: "barrier" }; // lang-allow
const normType = (t) => (TYPES.includes(t) ? t : TYPE_ALIAS[t] || null);

/* ---------- UI strings (en · es · ca); shared ones live in wow-core.js ---------- */
const D_I18N = {
  en: {
    t_tilt: "Up-and-over", th_tilt: "One-piece garage door that tilts up",
    t_sectional: "Sectional", th_sectional: "Garage door with panels that slide up to the ceiling",
    t_roller: "Roller", th_roller: "Metal shutter that rolls up",
    t_sliding: "Sliding", th_sliding: "Gate that slides along a rail",
    t_swing: "Swing", th_swing: "Two-leaf gate",
    t_pedestrian: "Pedestrian", th_pedestrian: "Pedestrian gate in a wall",
    t_pedestrian_outer: "Outer pedestrian", th_pedestrian_outer: "Gate between pillars on the outer wall, matching the sliding gate",
    t_entrance: "Entrance", th_entrance: "Front door",
    t_barrier: "Barrier", th_barrier: "Parking barrier arm",
    err_entity: 'Set "entity" (binary_sensor.* or cover.*)', err_domain: "The entity must be a door sensor, a cover or the button that opens it",
    no_reply_door: "No response. Check that nothing is blocking the door.", no_reply_barrier: "No response. Check that nothing is blocking the barrier.",
    opening: "Opening…", closing: "Closing…", ajar: "Partly open", stopped: "Stopped part-way", open: "Open", closed: "Closed", latch_open: "Latch open", latched: "Latched",
    hold_open: "Press and hold to open", hold_close: "Press and hold to close", hold_s_open: "Hold to open", hold_s_close: "Hold to close",
    hold_suffix: " (press and hold)", tap_open: "Tap to open", tap_close: "Tap to close", tap_stop: "Tap to stop",
    act_open: "Open", act_close: "Close", act_stop: "Stop",
    send_fail_retry: "The command could not be sent. Please try again.", send_fail: "The command could not be sent.", open_fail: "It could not be opened. Please try again.",
    not_found: "{id} not found", push_s: "push · {s} s", push: "push the door", last_use: "last used {ago}", cmd_sent: "command sent",
    today_n: { one: "Today: {n} opening", other: "Today: {n} openings" }, today_n_open: { one: "Today: {n} opening · open {d}", other: "Today: {n} openings · open {d}" },
    today_none: "Not opened today", last_open: "Last seen: open", last_closed: "Last seen: closed",
    kb_how: ". Enter: {a}. Space or double tap: details", title_how: "{a} · double tap: details",
    last_change: "Last change {t}", push_now: "You can push the door now", push_now_s: "You can push the door now · {s} s",
    last_use_t: "Last used at {t}", last_use_d: "Last used on {wd} {d} at {t}", no_opens_24h: "No openings in the last 24 hours",
    no_data_since: "No data since {t}", was_open: " · it was open", was_closed: " · it was closed",
    pct_open: "{n} % open", cmd_wait: "Command sent, waiting for the door…",
    open_since: "Open since {t} · {d}", warns_after: " · warning after {n} min", closed_since_t: "Closed since {t}", closed_since_d: "Closed since {wd} {d}, {t}",
    hold_latch: "Press and hold to open the latch", tap_latch: "Tap to open the latch", tap_stop_it: "Tap to stop it",
    hold_m_open: "Press and hold for a moment to open", hold_m_close: "Press and hold for a moment to close", back_online: "You can open it from here once the connection is back.",
    empty: "There is no history for this door yet. As soon as it opens or closes, you will see it here.",
    at_t: "at {t}", on_wd_at: "on {wd} at {t}",
    ins_none: "It has not opened once in {r}.", ins_count: { one: "In {r} it opened <b>{n} time</b> and was open for <b>{d}</b> in total.", other: "In {r} it opened <b>{n} times</b> and was open for <b>{d}</b> in total." },
    ins_longest: " The longest opening was {w} and lasted {d}.", ins_late: { one: " Once it was left open for more than {m} min.", other: " {n} times it was left open for more than {m} min." },
    ins_off: " It was offline for {d}.", ins_now: " It has now been open for {d}.",
    more_than: "Over {n} min", s_opens: "Openings", s_last: "last {t}", s_none: "none", s_open_time: "Time open", s_pct: "{n} % of the time",
    s_avg: "Average per opening", s_longest: "Longest", now_d: "now · {d}", summary: "Summary", recent: "Recent openings",
    ins_latch: { one: "In {r} the latch was opened <b>{n} time</b>. The last one {w}.", other: "In {r} the latch was opened <b>{n} times</b>. The last one {w}." },
    ins_latch_none: "In {r} the latch was not opened from Home Assistant.", leg_opening: "Opening", per_day: "{n} a day", s_last_one: "Last",
    s_busiest: "Busiest hour", times: { one: "{n} time", other: "{n} times" }, no_opens: "No openings",
    o_toggle: "Open or close", o_mode_sensor: "With a door sensor (opens and closes)", o_mode_latch: "Button only (opens the latch)",
    o_compact: "Compact · 6 × 2", o_tile: "Tile · 6 × 3", o_row: "Row · 6 × 1", o_wide: "Wide · 12 × 2",
    o_confirm_open: "Only to open", o_confirm_always: "To open and close", o_confirm_never: "Never", o_yes_open: "Yes, to open", o_no: "No",
    l_entity: "Door (sensor, cover or button)", l_mode: "How it works", l_latch_time: "Time to push", l_control_entity: "What opens it (optional)",
    l_confirm: "Press and hold", l_warn_after: "Warn if left open for more than", l_invert: "Invert the sensor", l_travel_time: "Time it takes to open or close", l_pulse_mode: "A press while it moves",
    o_pulse_stop_opening: "Stops it opening, reverses it closing", o_pulse_reverse: "Always reverses it", o_pulse_stop: "Always stops it",
    h_pulse_mode: "What your door does when the button is pressed mid-travel, so the card can show it and stop it.",
    l_show_button: "Open and close button",
    h_control_entity: "Switch, button, script or cover that moves it. Not needed when the entity is already a cover.",
    h_confirm: "Prevents opening with an accidental tap.",
    h_mode: "“Button only” is for doors opened with a button and closed by hand: no close button and no left-open warning.",
    h_latch_time: "Button only: how long the latch is shown as open.",
    h_warn_after: "Turns red if left open longer. 0 = no warning.",
    h_invert: "For sensors that report “on” while the door is closed.",
    h_travel_time: "For the illustration and to know where the door is while it moves.",
    h_tap_action: "“Open or close” uses the whole card as a button.",
    h_double_tap_action: "Only when a tap opens or closes.",
    h_show_button: "Action label, or a corner button when a tap opens the fullscreen view.",
    door_type: "Door type", door_type_hint: "Hover to see it open", auto_hint: "From the name and sensor type: {t}",
    card_desc: "Doors, gates and barriers that really open in the illustration, with left-open warnings and history.",
  },
  es: {
    t_tilt: "Basculante", th_tilt: "Garaje de una pieza que sube inclinándose",
    t_sectional: "Seccional", th_sectional: "Garaje de paneles que suben al techo",
    t_roller: "Enrollable", th_roller: "Persiana metálica que se enrolla arriba",
    t_sliding: "Corredera", th_sliding: "Verja que se desliza sobre un raíl",
    t_swing: "Batiente", th_swing: "Verja de dos hojas",
    t_pedestrian: "Peatonal", th_pedestrian: "Cancela de paso en un muro",
    t_pedestrian_outer: "Peatonal exterior", th_pedestrian_outer: "Cancela entre pilares en el muro de fuera, a juego con la corredera",
    t_entrance: "Entrada", th_entrance: "Puerta de casa",
    t_barrier: "Barrera", th_barrier: "Brazo de parking",
    err_entity: 'Indica "entity" (binary_sensor.* o cover.*)', err_domain: "La entidad tiene que ser un sensor de puerta, un cover o el pulsador que la abre",
    no_reply_door: "No ha respondido. Revisa que nada bloquee la puerta.", no_reply_barrier: "No ha respondido. Revisa que nada bloquee la barrera.",
    opening: "Abriendo…", closing: "Cerrando…", ajar: "Entreabierta", stopped: "Parada a medias", open: "Abierta", closed: "Cerrada", latch_open: "Pestillo abierto", latched: "Con pestillo",
    hold_open: "Mantén pulsado para abrir", hold_close: "Mantén pulsado para cerrar", hold_s_open: "Mantén para abrir", hold_s_close: "Mantén para cerrar",
    hold_suffix: " (mantén pulsado)", tap_open: "Toca para abrir", tap_close: "Toca para cerrar", tap_stop: "Toca para parar",
    act_open: "Abrir", act_close: "Cerrar", act_stop: "Parar",
    send_fail_retry: "No se ha podido enviar la orden. Inténtalo de nuevo.", send_fail: "No se ha podido enviar la orden.", open_fail: "No se ha podido abrir. Inténtalo de nuevo.",
    not_found: "No encuentro {id}", push_s: "empuja · {s} s", push: "empuja la puerta", last_use: "último uso {ago}", cmd_sent: "orden enviada",
    today_n: { one: "Hoy: {n} apertura", other: "Hoy: {n} aperturas" }, today_n_open: { one: "Hoy: {n} apertura · {d} abierta", other: "Hoy: {n} aperturas · {d} abierta" },
    today_none: "Hoy no se ha abierto", last_open: "Última vez: abierta", last_closed: "Última vez: cerrada",
    kb_how: ". Intro: {a}. Espacio o doble toque: detalles", title_how: "{a} · doble toque: detalles",
    last_change: "Último cambio {t}", push_now: "Ya puedes empujar la puerta", push_now_s: "Ya puedes empujar la puerta · {s} s",
    last_use_t: "Último uso a las {t}", last_use_d: "Último uso el {wd} {d} a las {t}", no_opens_24h: "Sin aperturas en las últimas 24 horas",
    no_data_since: "Sin datos desde las {t}", was_open: " · estaba abierta", was_closed: " · estaba cerrada",
    pct_open: "{n} % abierta", cmd_wait: "Orden enviada, esperando a la puerta…",
    open_since: "Abierta desde las {t} · {d}", warns_after: " · avisa a partir de {n} min", closed_since_t: "Cerrada desde las {t}", closed_since_d: "Cerrada desde el {wd} {d} {t}",
    hold_latch: "Mantén pulsado para abrir el pestillo", tap_latch: "Toca para abrir el pestillo", tap_stop_it: "Toca para detenerla",
    hold_m_open: "Mantén pulsado un momento para abrir", hold_m_close: "Mantén pulsado un momento para cerrar", back_online: "Cuando vuelva la conexión podrás abrirla desde aquí.",
    empty: "Todavía no hay historial de esta puerta. En cuanto se abra o se cierre, lo verás aquí.",
    at_t: "a las {t}", on_wd_at: "el {wd} a las {t}",
    ins_none: "En {r} no se ha abierto ni una vez.", ins_count: { one: "En {r} se ha abierto <b>{n} vez</b> y ha estado abierta <b>{d}</b> en total.", other: "En {r} se ha abierto <b>{n} veces</b> y ha estado abierta <b>{d}</b> en total." },
    ins_longest: " La apertura más larga fue {w} y duró {d}.", ins_late: { one: " Una vez se quedó abierta más de {m} min.", other: " {n} veces se quedó abierta más de {m} min." },
    ins_off: " Estuvo sin conexión {d}.", ins_now: " Ahora lleva abierta {d}.",
    more_than: "Más de {n} min", s_opens: "Aperturas", s_last: "última {t}", s_none: "ninguna", s_open_time: "Tiempo abierta", s_pct: "{n} % del tiempo",
    s_avg: "Media por apertura", s_longest: "La más larga", now_d: "ahora · {d}", summary: "Resumen", recent: "Aperturas recientes",
    ins_latch: { one: "En {r} se ha abierto el pestillo <b>{n} vez</b>. La última, {w}.", other: "En {r} se ha abierto el pestillo <b>{n} veces</b>. La última, {w}." },
    ins_latch_none: "En {r} no se ha abierto el pestillo desde Home Assistant.", leg_opening: "Apertura", per_day: "{n} al día", s_last_one: "Última",
    s_busiest: "Hora con más uso", times: { one: "{n} vez", other: "{n} veces" }, no_opens: "Sin aperturas",
    o_toggle: "Abrir o cerrar", o_mode_sensor: "Con sensor de puerta (abre y cierra)", o_mode_latch: "Solo pulsador (abre el pestillo)",
    o_compact: "Compacto · 6 × 2", o_tile: "Tarjeta · 6 × 3", o_row: "Fila · 6 × 1", o_wide: "Ancho · 12 × 2",
    o_confirm_open: "Solo para abrir", o_confirm_always: "Para abrir y cerrar", o_confirm_never: "Nunca", o_yes_open: "Sí, para abrir", o_no: "No",
    l_entity: "Puerta (sensor, cover o pulsador)", l_mode: "Cómo funciona", l_latch_time: "Tiempo para empujar", l_control_entity: "Qué la abre (opcional)",
    l_confirm: "Mantener pulsado", l_warn_after: "Avisar si sigue abierta más de", l_invert: "Invertir el sensor", l_travel_time: "Lo que tarda en abrirse o cerrarse", l_pulse_mode: "Si se pulsa mientras se mueve",
    o_pulse_stop_opening: "Al abrir se para, al cerrar da la vuelta", o_pulse_reverse: "Siempre da la vuelta", o_pulse_stop: "Siempre se para",
    h_pulse_mode: "Lo que hace tu puerta si pulsas a medio recorrido, para que la tarjeta lo muestre y puedas pararla.",
    l_show_button: "Botón de abrir y cerrar",
    h_control_entity: "Interruptor, botón, script o cover que la mueve. Si la entidad ya es un cover, no hace falta.",
    h_confirm: "Evita abrir por un toque sin querer.",
    h_mode: "«Solo pulsador» es para puertas que se abren con un pulsador y se cierran a mano: sin botón de cerrar ni aviso de abierta.",
    h_latch_time: "Solo pulsador: cuánto rato se muestra el pestillo abierto.",
    h_warn_after: "Se pone en rojo si se queda abierta más tiempo. 0 = no avisar.",
    h_invert: "Para sensores que marcan «encendido» con la puerta cerrada.",
    h_travel_time: "Para el dibujo y para saber por dónde va la puerta mientras se mueve.",
    h_tap_action: "«Abrir o cerrar» usa toda la tarjeta como botón.",
    h_double_tap_action: "Solo cuando al tocar se abre o se cierra.",
    h_show_button: "Etiqueta de la acción, o botón en la esquina si al tocar se abre la pantalla completa.",
    door_type: "Tipo de puerta", door_type_hint: "Pasa por encima para verla abrirse", auto_hint: "Según el nombre y el tipo de sensor: {t}",
    card_desc: "Puertas, portones y barreras que se abren de verdad en el dibujo, con aviso si se quedan abiertas e historial.",
  },
  ca: {
    t_tilt: "Basculant", th_tilt: "Garatge d'una peça que puja inclinant-se",
    t_sectional: "Seccional", th_sectional: "Garatge de panells que pugen al sostre",
    t_roller: "Enrotllable", th_roller: "Persiana metàl·lica que s'enrotlla a dalt",
    t_sliding: "Corredissa", th_sliding: "Reixa que llisca sobre un rail",
    t_swing: "Batent", th_swing: "Reixa de dues fulles",
    t_pedestrian: "De vianants", th_pedestrian: "Portella de pas en un mur",
    t_pedestrian_outer: "De vianants exterior", th_pedestrian_outer: "Portella entre pilars al mur de fora, a joc amb la corredissa",
    t_entrance: "Entrada", th_entrance: "Porta de casa",
    t_barrier: "Barrera", th_barrier: "Braç d'aparcament",
    err_entity: 'Indica "entity" (binary_sensor.* o cover.*)', err_domain: "L'entitat ha de ser un sensor de porta, un cover o el polsador que l'obre",
    no_reply_door: "No ha respost. Comprova que res no bloquegi la porta.", no_reply_barrier: "No ha respost. Comprova que res no bloquegi la barrera.",
    opening: "Obrint…", closing: "Tancant…", ajar: "Entreoberta", stopped: "Aturada a mig camí", open: "Oberta", closed: "Tancada", latch_open: "Pestell obert", latched: "Amb pestell",
    hold_open: "Mantén premut per obrir", hold_close: "Mantén premut per tancar", hold_s_open: "Mantén per obrir", hold_s_close: "Mantén per tancar",
    hold_suffix: " (mantén premut)", tap_open: "Toca per obrir", tap_close: "Toca per tancar", tap_stop: "Toca per aturar",
    act_open: "Obrir", act_close: "Tancar", act_stop: "Aturar",
    send_fail_retry: "No s'ha pogut enviar l'ordre. Torna-ho a provar.", send_fail: "No s'ha pogut enviar l'ordre.", open_fail: "No s'ha pogut obrir. Torna-ho a provar.",
    not_found: "No trobo {id}", push_s: "empeny · {s} s", push: "empeny la porta", last_use: "últim ús {ago}", cmd_sent: "ordre enviada",
    today_n: { one: "Avui: {n} obertura", other: "Avui: {n} obertures" }, today_n_open: { one: "Avui: {n} obertura · {d} oberta", other: "Avui: {n} obertures · {d} oberta" },
    today_none: "Avui no s'ha obert", last_open: "Última vegada: oberta", last_closed: "Última vegada: tancada",
    kb_how: ". Retorn: {a}. Espai o doble toc: detalls", title_how: "{a} · doble toc: detalls",
    last_change: "Últim canvi {t}", push_now: "Ja pots empènyer la porta", push_now_s: "Ja pots empènyer la porta · {s} s",
    last_use_t: "Últim ús a les {t}", last_use_d: "Últim ús el {wd} {d} a les {t}", no_opens_24h: "Cap obertura en les últimes 24 hores",
    no_data_since: "Sense dades des de les {t}", was_open: " · estava oberta", was_closed: " · estava tancada",
    pct_open: "{n} % oberta", cmd_wait: "Ordre enviada, esperant la porta…",
    open_since: "Oberta des de les {t} · {d}", warns_after: " · avisa a partir de {n} min", closed_since_t: "Tancada des de les {t}", closed_since_d: "Tancada des del {wd} {d} {t}",
    hold_latch: "Mantén premut per obrir el pestell", tap_latch: "Toca per obrir el pestell", tap_stop_it: "Toca per aturar-la",
    hold_m_open: "Mantén premut un moment per obrir", hold_m_close: "Mantén premut un moment per tancar", back_online: "Quan torni la connexió la podràs obrir des d'aquí.",
    empty: "Encara no hi ha historial d'aquesta porta. Quan s'obri o es tanqui, ho veuràs aquí.",
    at_t: "a les {t}", on_wd_at: "el {wd} a les {t}",
    ins_none: "En {r} no s'ha obert ni una vegada.", ins_count: { one: "En {r} s'ha obert <b>{n} vegada</b> i ha estat oberta <b>{d}</b> en total.", other: "En {r} s'ha obert <b>{n} vegades</b> i ha estat oberta <b>{d}</b> en total." },
    ins_longest: " L'obertura més llarga va ser {w} i va durar {d}.", ins_late: { one: " Una vegada es va quedar oberta més de {m} min.", other: " {n} vegades es va quedar oberta més de {m} min." },
    ins_off: " Va estar sense connexió {d}.", ins_now: " Ara fa {d} que és oberta.",
    more_than: "Més de {n} min", s_opens: "Obertures", s_last: "última {t}", s_none: "cap", s_open_time: "Temps oberta", s_pct: "{n} % del temps",
    s_avg: "Mitjana per obertura", s_longest: "La més llarga", now_d: "ara · {d}", summary: "Resum", recent: "Obertures recents",
    ins_latch: { one: "En {r} s'ha obert el pestell <b>{n} vegada</b>. L'última, {w}.", other: "En {r} s'ha obert el pestell <b>{n} vegades</b>. L'última, {w}." },
    ins_latch_none: "En {r} no s'ha obert el pestell des de Home Assistant.", leg_opening: "Obertura", per_day: "{n} al dia", s_last_one: "Última",
    s_busiest: "Hora amb més ús", times: { one: "{n} vegada", other: "{n} vegades" }, no_opens: "Cap obertura",
    o_toggle: "Obrir o tancar", o_mode_sensor: "Amb sensor de porta (obre i tanca)", o_mode_latch: "Només polsador (obre el pestell)",
    o_compact: "Compacte · 6 × 2", o_tile: "Targeta · 6 × 3", o_row: "Fila · 6 × 1", o_wide: "Ample · 12 × 2",
    o_confirm_open: "Només per obrir", o_confirm_always: "Per obrir i tancar", o_confirm_never: "Mai", o_yes_open: "Sí, per obrir", o_no: "No",
    l_entity: "Porta (sensor, cover o polsador)", l_mode: "Com funciona", l_latch_time: "Temps per empènyer", l_control_entity: "Què l'obre (opcional)",
    l_confirm: "Mantenir premut", l_warn_after: "Avisar si segueix oberta més de", l_invert: "Invertir el sensor", l_travel_time: "El que triga a obrir-se o tancar-se", l_pulse_mode: "Si es prem mentre es mou",
    o_pulse_stop_opening: "En obrir s'atura, en tancar fa la volta", o_pulse_reverse: "Sempre fa la volta", o_pulse_stop: "Sempre s'atura",
    h_pulse_mode: "El que fa la teva porta si prems a mig recorregut, perquè la targeta ho mostri i la puguis aturar.",
    l_show_button: "Botó d'obrir i tancar",
    h_control_entity: "Interruptor, botó, script o cover que la mou. Si l'entitat ja és un cover, no cal.",
    h_confirm: "Evita obrir amb un toc sense voler.",
    h_mode: "«Només polsador» és per a portes que s'obren amb un polsador i es tanquen a mà: sense botó de tancar ni avís d'oberta.",
    h_latch_time: "Només polsador: quanta estona es mostra el pestell obert.",
    h_warn_after: "Es posa vermella si es queda oberta més temps. 0 = no avisar.",
    h_invert: "Per a sensors que marquen «encès» amb la porta tancada.",
    h_travel_time: "Per al dibuix i per saber per on va la porta mentre es mou.",
    h_tap_action: "«Obrir o tancar» fa servir tota la targeta com a botó.",
    h_double_tap_action: "Només quan en tocar s'obre o es tanca.",
    h_show_button: "Etiqueta de l'acció, o botó a la cantonada si en tocar s'obre la pantalla completa.",
    door_type: "Tipus de porta", door_type_hint: "Passa-hi per sobre per veure-la obrir-se", auto_hint: "Segons el nom i el tipus de sensor: {t}",
    card_desc: "Portes, portals i barreres que s'obren de debò al dibuix, amb avís si es queden obertes i historial.",
  },
};
const T = (lg, k, v) => WI.t(D_I18N, lg, k, v);
const typeLabel = (lg, t) => T(lg, `t_${t}`);
function guessType(st, id, name) {
  const s = `${name || ""} ${id || ""} ${st?.attributes?.friendly_name || ""}`.toLowerCase();
  if (/barrer|barrier|boom/.test(s)) return "barrier";
  if (/enroll|persian|roll|shutter|cierre met/.test(s)) return "roller";
  if (/corred|slid|verja|reja/.test(s)) return "sliding";
  if (/batient|swing|dos hojas|abatib/.test(s)) return "swing";
  if (/(peaton|cancela|pedestr|wicket|portillo).*(ext|calle|fuera|street)|(ext|calle|fuera|street).*(peaton|cancela|pedestr|wicket|portillo)/.test(s)) return "pedestrian_outer";
  if (/peaton|cancela|pedestr|wicket|portillo/.test(s)) return "pedestrian";
  if (/seccion|section/.test(s)) return "sectional";
  if (/bascul|tilt/.test(s)) return "tilt";
  if (/garaj|garage|parqu|parking|cochera|aparcam/.test(s)) return "sectional";
  const dc = st?.attributes?.device_class;
  if (dc === "garage_door" || dc === "garage") return "sectional";
  if (dc === "gate") return "sliding";
  if (dc === "shutter") return "roller";
  return "entrance";
}

/* ---------- icons (viewBox 24) ---------- */
const IC = {
  closed: '<path d="M12 3.2 5 6v5.2c0 4.4 3 8.1 7 9.6 4-1.5 7-5.2 7-9.6V6z"/><path d="m9 12 2.1 2.1 4.1-4.2"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/><circle class="f" cx="12" cy="15.5" r="1.3"/>',
  open: '<rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8.5 10.5V7.8a3.5 3.5 0 0 1 6.6-1.6"/><circle class="f" cx="12" cy="15.5" r="1.3"/>',
  alert: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.2"/><circle class="f" cx="12" cy="16.9" r="1.1"/>',
  opening: '<path class="i-up" d="M12 19V6M6.5 11.5 12 6l5.5 5.5"/>',
  closing: '<path class="i-dn" d="M12 5v13M6.5 12.5 12 18l5.5-5.5"/>',
  off: '<path d="M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 5.2-2.7M19 12.9a10 10 0 0 0-2-1.5M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8a15 15 0 0 0-11.3-3.8M2 2l20 20"/><circle class="f" cx="12" cy="20" r="1.3"/>',
  a_open: '<path d="M12 20V9.5M7 14l5-5 5 5"/><path d="M5 4.5h14"/>',
  a_close: '<path d="M12 4v10.5M7 10l5 5 5-5"/><path d="M5 19.5h14"/>',
  a_stop: '<rect class="f" x="7" y="7" width="10" height="10" rx="2"/>',
  retry: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v3.8h3.8"/>',
};
const ico = (k, cls = "ico") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[k] || ""}</svg>`;
const ACT_IC = { open: "a_open", close: "a_close", stop: "a_stop" };

/* ---------- door illustrations (viewBox 64) ---------- */
function doorSvg(type, u) {
  const lit = (x, y, w, h) => `<rect class="lit" x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#lg${u})"/>`;
  const hole = (x, y, w, h) => `<rect class="hole" x="${x}" y="${y}" width="${w}" height="${h}"/>${lit(x, y, w, h)}`;
  const clip = (x, y, w, h) => `<clipPath id="cp${u}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>`;
  const GD = '<path class="gd" d="M2 55.5h60"/>';
  const GARAGE = '<path class="fr" d="M4 26 32 11l28 15"/><path class="fr" d="M9 23.8V55.5M55 23.8V55.5"/>';
  const NS = 'vector-effect="non-scaling-stroke"';
  const PILL = (x) => `<rect class="pil" x="${x}" y="20" width="6" height="35.5" rx="1"/><path class="fr" d="M${x - 1} 19.5h8"/>`;
  let defs = "", body = "";
  switch (type) {
    case "tilt":
      body = GARAGE + hole(13, 25, 38, 30.5)
        + `<g class="mv bas"><rect class="pn" ${NS} x="13" y="25" width="38" height="30.5" rx="1"/><path class="ln" ${NS} d="M20.6 25v30.5M28.2 25v30.5M35.8 25v30.5M43.4 25v30.5"/></g>` + GD;
      break;
    case "sectional":
      defs = clip(13, 25, 38, 30.5);
      body = GARAGE + hole(13, 25, 38, 30.5)
        + `<g clip-path="url(#cp${u})"><g class="mv sec"><rect class="pn" x="13" y="25" width="38" height="30.5"/><path class="ln" d="M13 32.6h38M13 40.2h38M13 47.9h38"/><path class="ln" d="M17 28.8h5.5M25 28.8h5.5M33.5 28.8h5.5M41.5 28.8h5.5" opacity=".55"/><path class="ln" d="M29 52h6"/></g></g>` + GD;
      break;
    case "roller": {
      defs = clip(13, 25, 38, 30.5);
      let sl = "";
      for (let y = 27.5; y < 53; y += 2.5) sl += `M13 ${y}h38`;
      body = GARAGE + hole(13, 25, 38, 30.5)
        + `<g clip-path="url(#cp${u})"><g class="mv enr"><rect class="pn" x="13" y="25" width="38" height="30.5"/><path class="ln" d="${sl}" opacity=".6"/><rect class="f" x="13" y="53" width="38" height="2.5" rx="1"/></g></g>`
        + `<rect class="pn box" x="11" y="20.5" width="42" height="5.5" rx="2.2"/>` + GD;
      break;
    }
    case "sliding": {
      defs = clip(11, 14, 51, 44);
      let bars = "";
      for (let x = 15; x <= 49.5; x += 4.25) bars += `M${f1(x)} 24.5V52`;
      body = lit(11, 22, 42, 33.5)
        + `<g clip-path="url(#cp${u})"><g class="mv cor"><rect class="gt" x="11" y="27.5" width="42" height="25"/><path class="br" d="${bars}"/><rect class="pn" x="11" y="27.5" width="42" height="3" rx="1"/><rect class="pn" x="11" y="49.5" width="42" height="3.2" rx="1"/><circle class="f" cx="16" cy="54.2" r="1.3"/><circle class="f" cx="48" cy="54.2" r="1.3"/></g></g>`
        + PILL(5) + PILL(53) + GD;
      break;
    }
    case "swing":
      body = lit(11, 22, 42, 33.5)
        + `<g class="mv bl"><path class="gt" d="M11 29.5Q21.5 24 32 27.4V53H11Z"/><path class="br" d="M14.5 28.2V53M18 27V53M21.5 26.4V53M25 26.3V53M28.5 26.7V53"/><path class="pn" d="M11 29.5Q21.5 24 32 27.4" fill="none"/><path class="pn" d="M11 51.5h21"/><path class="ln" d="M11 44h21"/></g>`
        + `<g class="mv brr"><path class="gt" d="M53 29.5Q42.5 24 32 27.4V53H53Z"/><path class="br" d="M49.5 28.2V53M46 27V53M42.5 26.4V53M39 26.3V53M35.5 26.7V53"/><path class="pn" d="M53 29.5Q42.5 24 32 27.4" fill="none"/><path class="pn" d="M53 51.5H32"/><path class="ln" d="M53 44H32"/></g>`
        + PILL(5) + PILL(53) + GD;
      break;
    case "pedestrian":
      body = '<path class="wall" d="M7 55.5V20h50v35.5z"/><path class="fr" d="M5 20h54"/>'
        + hole(23, 27, 18, 28.5)
        + `<g class="mv pe"><rect class="gt" x="23" y="27" width="18" height="28.5" rx=".6"/><path class="br" d="M26.6 27v28.5M30.2 27v28.5M33.8 27v28.5M37.4 27v28.5"/><rect class="pn" x="23" y="27" width="18" height="28.5" rx=".6" fill="none"/><path class="pn" d="M23 41h18"/><circle class="f" cx="38.8" cy="44" r="1.2"/></g>`
        + '<path class="fr" d="M20 23.5h24"/><rect class="fr thin" x="46" y="35" width="4.5" height="6.5" rx="1"/>' + GD;
      break;
    case "pedestrian_outer": {
      // low wall with railings on both sides, two pillars and the gate in the middle (matches the sliding gate)
      let bars = "", fence = "";
      for (let x = 28.3; x < 44; x += 3.3) bars += `M${f1(x)} 25V52.8`;
      for (let x = 4.5; x < 18; x += 3.2) fence += `M${f1(x)} 33V41.5`;
      for (let x = 53.5; x < 62; x += 3.2) fence += `M${f1(x)} 33V41.5`;
      body = lit(25, 24, 20, 31.5)
        + `<rect class="wall" x="2" y="41.5" width="17" height="14"/><rect class="wall" x="51" y="41.5" width="11" height="14"/>`
        + `<path class="ln2" d="${fence}M3 34.5h16M51 34.5h11"/>`
        + `<g class="mv pex"><rect class="gt" x="25" y="27" width="20" height="26"/><path class="br" d="${bars}"/><rect class="pn" x="25" y="27" width="20" height="2.8" rx="1"/><rect class="pn" x="25" y="50.3" width="20" height="2.8" rx="1"/><circle class="f" cx="42.4" cy="40.5" r="1.2"/></g>`
        + PILL(19) + PILL(45)
        + '<rect class="fr thin" x="46.6" y="32" width="2.8" height="4.6" rx=".8"/><rect class="fr thin" x="54" y="45" width="6" height="4.5" rx="1"/><path class="fr thin" d="M55.5 46.6h3"/>' + GD;
      break;
    }
    case "barrier":
      body = lit(16, 42, 40, 13.5)
        + '<path class="fr" d="M50 55.5V44.5M47 44.5h6"/>'
        + '<rect class="pil" x="5.5" y="38" width="11" height="17.5" rx="2"/>'
        + `<g class="mv ba"><rect class="pn" x="11" y="39.6" width="42" height="3.8" rx="1.9"/><path class="stripe" d="M19 41.5h4.5M29 41.5h4.5M39 41.5h4.5"/></g>`
        + '<circle class="pil" cx="11" cy="41.5" r="2.7"/>' + GD;
      break;
    default: // entrance (front door)
      body = '<path class="fr" d="M8 27.5 32 12.5l24 15"/><path class="fr" d="M13 24.4v31.1M51 24.4v31.1"/>'
        + hole(24, 29, 16, 26.5)
        + `<g class="mv en"><rect class="pn" x="24" y="29" width="16" height="26.5" rx=".6"/><rect class="ln" x="27" y="32" width="10" height="9" rx="1"/><rect class="ln" x="27" y="44" width="10" height="8.5" rx="1"/><circle class="f" cx="37.4" cy="42.6" r="1.2"/></g>`
        + '<rect class="fr thin" x="43.5" y="33" width="4.5" height="6" rx="1"/>' + GD;
  }
  return `<svg class="door t-${type}" viewBox="0 0 64 64" aria-hidden="true"><defs><radialGradient id="lg${u}" cx="50%" cy="100%" r="95%"><stop offset="0" style="stop-color:rgba(var(--rgb),.9)"/><stop offset=".65" style="stop-color:rgba(var(--rgb),.18)"/><stop offset="1" style="stop-color:rgba(var(--rgb),0)"/></radialGradient>${defs}</defs>${body}</svg>`;
}

/* Illustration styles, shared by the card, the fullscreen dialog and the editor */
const DOOR_CSS = `
svg.door{display:block;width:100%;height:100%;overflow:hidden;transition:--dp .8s cubic-bezier(.45,.05,.25,1)}
svg.door.slow{transition:--dp var(--travel,15s) linear}
svg.door.nt{transition:none}
.door .fr{fill:none;stroke:var(--line);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.door .fr.thin{stroke-width:1.3}
.door .gd{fill:none;stroke:var(--line);stroke-width:2;stroke-linecap:round;opacity:.55}
.door .wall{fill:var(--wallbg);stroke:var(--line);stroke-width:1.6;stroke-linejoin:round}
.door .hole{fill:var(--hole)}
.door .lit{opacity:calc(var(--dp) * .95)}
.door .pn{fill:var(--pnbg);stroke:var(--acc);stroke-width:1.8;stroke-linejoin:round;stroke-linecap:round}
.door .gt{fill:rgba(var(--rgb),.1)}
.door .ln{fill:none;stroke:var(--acc);stroke-width:1.15;stroke-linecap:round;opacity:.7}
.door .br{fill:none;stroke:var(--acc);stroke-width:1.5;stroke-linecap:round}
.door .pil{fill:var(--pilbg);stroke:var(--line);stroke-width:1.6}
.door .stripe{fill:none;stroke:var(--acc);stroke-width:3.8}
.door .f{fill:var(--acc)}
.door .mv{transform-box:view-box}
.door .bas{transform-origin:32px 25px;transform:scaleY(calc(1 - var(--dp) * .85))}
.door .sec{transform:translateY(calc(var(--dp) * -27px))}
.door .enr{transform:translateY(calc(var(--dp) * -28px))}
.door .cor{transform:translateX(calc(var(--dp) * 40px))}
.door .bl{transform-origin:11px 40px;transform:scaleX(calc(1 - var(--dp) * .76)) skewY(calc(var(--dp) * 12deg))}
.door .brr{transform-origin:53px 40px;transform:scaleX(calc(1 - var(--dp) * .76)) skewY(calc(var(--dp) * -12deg))}
.door .ln2{fill:none;stroke:var(--line);stroke-width:1.1;stroke-linecap:round;opacity:.7}
.door .pex{transform-origin:25px 40px;transform:scaleX(calc(1 - var(--dp) * .74)) skewY(calc(var(--dp) * 12deg))}
.door .pe{transform-origin:23px 41px;transform:scaleX(calc(1 - var(--dp) * .74)) skewY(calc(var(--dp) * 12deg))}
.door .en{transform-origin:24px 42px;transform:scaleX(calc(1 - var(--dp) * .72)) skewY(calc(var(--dp) * 12deg))}
.door .ba{transform-origin:11px 41.5px;transform:rotate(calc(var(--dp) * -80deg))}
`;
/* Illustration color variables for dark and light themes */
const INK_CSS = `
.dk{--line:rgba(255,255,255,.5);--hole:#07080c;--pnbg:color-mix(in srgb,rgb(var(--rgb)) 20%,#1a1d26);--pilbg:#2a2e39;--wallbg:#1e212b;--acc:rgb(var(--rgb))}
.lt{--line:rgba(15,23,42,.42);--hole:#d5dbe5;--pnbg:color-mix(in srgb,rgb(var(--rgb)) 16%,#fff);--pilbg:#e7eaf0;--wallbg:#f1f3f7;--acc:color-mix(in srgb,rgb(var(--rgb)) 72%,#000)}
`;

let DWC_UID = 0;
function isDark(hass, cfg) {
  const t = cfg?.theme;
  if (t === "dark") return true;
  if (t === "light") return false;
  const d = hass?.themes?.darkMode;
  if (typeof d === "boolean") return d;
  try { return window.matchMedia("(prefers-color-scheme: dark)").matches; } catch (e) { return true; }
}

/* ---------- history ---------- */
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
/* Converts history rows into spans {a, b, k} where k = open | closed | off */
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
/* Latch activations (switch, button, script or lock) derived from its history */
function pressesOf(rows, dom, t0) {
  const out = [];
  let prev = null;
  (rows || []).forEach((r) => {
    const s = r.s;
    if (dom === "button" || dom === "input_button") {
      const t = Date.parse(s);
      if (!isNaN(t) && t >= t0 && !out.includes(t)) out.push(t);
    } else if (!BAD.includes(s) && prev !== null) {
      const on = dom === "lock" ? ["unlocked", "open", "unlocking", "opening"].includes(s) : s === "on";
      const was = dom === "lock" ? ["unlocked", "open", "unlocking", "opening"].includes(prev) : prev === "on";
      if (on && !was) out.push(r.t);
    }
    prev = s;
  });
  return out.sort((a, b) => a - b);
}
function statsOf(segs, t0) {
  const opens = segs.filter((s) => s.k === "open");
  const started = opens.filter((s) => s.a > t0 + 1000);
  const total = opens.reduce((x, s) => x + s.b - s.a, 0);
  const longest = opens.reduce((m, s) => (!m || s.b - s.a > m.b - m.a ? s : m), null);
  const off = segs.filter((s) => s.k === "off").reduce((x, s) => x + s.b - s.a, 0);
  return { opens, count: started.length, total, longest, off, last: started[started.length - 1] };
}

/* ---------- press and hold to confirm ---------- */
function bindHold(btn, o) {
  let t = null, fired = false;
  const stop = (hint) => {
    if (!t) return;
    clearTimeout(t); t = null; btn.classList.remove("holding");
    if (hint) o.hint?.();
  };
  btn.addEventListener("pointerdown", (e) => {
    e.stopPropagation(); fired = false;
    o.press?.();
    if (!o.need()) return;
    try { btn.setPointerCapture(e.pointerId); } catch (x) { /* pointer capture unavailable */ }
    btn.style.setProperty("--hold", `${HOLD_MS}ms`);
    btn.classList.add("holding");
    vibrate(6);
    t = setTimeout(() => {
      t = null; fired = true;
      btn.classList.remove("holding"); btn.classList.add("done");
      setTimeout(() => btn.classList.remove("done"), 450);
      vibrate(18); o.fire();
    }, HOLD_MS);
  });
  btn.addEventListener("pointerup", (e) => { e.stopPropagation(); o.release?.(); stop(true); });
  btn.addEventListener("pointercancel", () => { o.release?.(); stop(false); });
  btn.addEventListener("contextmenu", (e) => e.preventDefault());
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (fired) { fired = false; return; }
    if (o.need()) { if (e.detail === 0) o.fire(); return; } // keyboard: Enter also confirms
    vibrate(8); o.fire();
  });
}

/* =====================================================================
 * Card styles
 * ===================================================================== */
const CSS = `
:host{display:block;height:100%}
ha-card{display:block;position:relative;height:100%;min-height:56px;overflow:hidden;isolation:isolate;border-radius:var(--ha-card-border-radius,12px);background:#14161c;border:1px solid rgba(255,255,255,.07);box-shadow:var(--ha-card-box-shadow,none);color:#fff;cursor:pointer;container-type:size;font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased;transition:transform .25s cubic-bezier(.2,.8,.2,1),border-color .6s;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;outline:none;--k:.15;--rgb:148,163,184}
.name:focus{outline:none}ha-card:has(.name:focus-visible){box-shadow:0 0 0 2px var(--acc)}
ha-card:active:not(.btnpress):not(.notap){transform:scale(.98)}
ha-card.notap{cursor:default}
ha-card.k-open,ha-card.k-alert,ha-card.k-moving{border-color:rgba(var(--rgb),.35)}
.bg{position:absolute;inset:0;background:linear-gradient(155deg,#1e212b 0%,#111318 100%);z-index:-4}
.glow{position:absolute;inset:-25%;background:radial-gradient(50% 55% at 50% 30%,rgba(var(--rgb),.55),transparent 70%),radial-gradient(45% 50% at 95% 105%,rgba(var(--rgb),.25),transparent 70%);opacity:var(--k);transition:opacity 1s,background .8s;z-index:-3}
.l-row .glow,.l-wide .glow{background:radial-gradient(45% 70% at 12% 50%,rgba(var(--rgb),.55),transparent 70%),radial-gradient(40% 60% at 100% 100%,rgba(var(--rgb),.22),transparent 70%)}
.k-alert .glow{animation:breathe 2.4s ease-in-out infinite}
.fg{position:absolute;inset:0;display:flex;min-width:0}
.art{position:relative;flex:none;aspect-ratio:1}
.dw{display:block;width:100%;height:100%}
.ob{position:absolute;right:-3px;bottom:2px;width:22px;height:22px;border-radius:50%;display:none;place-items:center;background:#2a2e39;color:rgba(255,255,255,.85);box-shadow:0 0 0 2px #14161c}
.ob .ico{width:13px;height:13px;stroke-width:2.2}
.k-off .ob{display:grid}
.k-off svg.door{filter:grayscale(1);opacity:.45}
.k-off .door .pn{stroke-dasharray:3 2.2}
.k-alert .door .lit{animation:litp 1.6s ease-in-out infinite}
.k-moving .door .pn,.k-moving .door .br{animation:mvp 1.1s ease-in-out infinite}
.ico{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;overflow:visible}
.ico .f{fill:currentColor;stroke:none}
.k-moving .i-up{animation:up 1s ease-in-out infinite}
.k-moving .i-dn{animation:dn 1s ease-in-out infinite}
.txt{min-width:0;display:flex;flex-direction:column}
.name{font-size:14.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.25}
.big{display:none;font-size:clamp(20px,26cqh,52px);font-weight:600;letter-spacing:-.02em;color:var(--acc);line-height:1.1;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sub{display:flex;align-items:center;gap:6px;font-size:12.5px;margin-top:4px;min-width:0;white-space:nowrap;line-height:1.3}
.chip{display:inline-flex;align-items:center;gap:4px;color:var(--acc);font-weight:600;flex:none;transition:color .6s}
.chip .ico{width:14px;height:14px;stroke-width:2.1}
.since{opacity:.65;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums;transition:opacity .2s}
.since.hot{opacity:1;color:var(--acc);font-weight:500}
.since.hint{opacity:1;color:rgb(var(--b,var(--rgb)));font-weight:500;animation:fadein .2s}
.lt .since.hint{color:color-mix(in srgb,rgb(var(--b,var(--rgb))) 72%,#000)}
.since.err{opacity:1;color:rgb(${RGB.alert});white-space:normal}
.extra{display:none;font-size:12px;opacity:.6;margin-top:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.act{all:unset;box-sizing:border-box;position:relative;cursor:pointer;flex:none;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:rgba(var(--b,var(--rgb)),.16);color:rgb(var(--b,var(--rgb)));transition:transform .15s,background .3s,color .3s;-webkit-tap-highlight-color:transparent;touch-action:none;z-index:1}
.act:hover{background:rgba(var(--b,var(--rgb)),.26)}
.act:active{transform:scale(.9)}
.act:focus-visible{box-shadow:0 0 0 2px rgb(var(--b,var(--rgb)))}
.act .ico{width:18px;height:18px;stroke-width:2.2}
.act .ai{position:relative;display:grid;place-items:center}
.act .al{display:none;position:relative;white-space:nowrap}
.act .fill{display:none;position:absolute;inset:0;border-radius:inherit;background:rgba(var(--b,var(--rgb)),.3);transform:scaleX(0);transform-origin:left;transition:transform .2s ease-out}
.act.holding .fill{transform:scaleX(1);transition:transform var(--hold,.6s) linear}
.act.nudge{animation:nudge .42s ease-in-out}
.act .ring{opacity:0;transition:opacity .2s;position:absolute;inset:-4px;width:calc(100% + 8px);height:calc(100% + 8px);transform:rotate(-90deg);pointer-events:none;overflow:visible}
.act .ring circle{fill:none;stroke:rgb(var(--b,var(--rgb)));stroke-width:2.6;stroke-linecap:round;stroke-dasharray:100;stroke-dashoffset:100;transition:stroke-dashoffset .2s ease-out}
.act.holding .ring{opacity:1}
.act.holding .ring circle{stroke-dashoffset:0;transition:stroke-dashoffset var(--hold,.6s) linear}
.act.done{animation:pop .45s cubic-bezier(.2,.9,.3,1.4)}
.act.hide{display:none !important}
/* tile layout (vertical): illustration and text scale with the card */
.l-tile .fg{flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:clamp(3px,3.2cqmin,18px);padding:clamp(10px,5cqmin,30px)}
.l-tile .art{height:clamp(38px,min(48cqh,64cqw),360px)}
.l-tile.tap .art{height:clamp(36px,min(40cqh,60cqw),330px)}
.l-tile .txt{align-items:center;max-width:100%}
.l-tile .name{font-size:clamp(13.5px,7cqmin,32px)}
.l-tile .sub{justify-content:center;max-width:100%;font-size:clamp(12px,5cqmin,22px);gap:.45em;margin-top:clamp(1px,1.2cqmin,8px)}
.l-tile .chip{gap:.3em}
.l-tile .chip .ico{width:1.12em;height:1.12em}
.l-tile .extra{font-size:clamp(11.5px,4cqmin,18px);margin-top:clamp(3px,1.5cqmin,10px)}
.l-tile .act{position:absolute;top:clamp(8px,2.5cqmin,16px);right:clamp(8px,2.5cqmin,16px);width:clamp(34px,9cqmin,52px);height:clamp(34px,9cqmin,52px)}
.l-tile .act .ico{width:clamp(17px,4.6cqmin,26px);height:clamp(17px,4.6cqmin,26px)}
@container (min-height:300px){.l-tile .extra{display:block}}
/* tap mode: the whole card acts as the button, so the button becomes a label */
.tap .act{pointer-events:none}
.l-tile.tap .act,.l-wide.tap .act{position:relative;top:auto;right:auto;width:auto;height:clamp(28px,8.5cqmin,50px);padding:0 1.05em;border-radius:999px;display:inline-flex;align-items:center;gap:.45em;font-size:clamp(12px,4.3cqmin,19px);font-weight:600;overflow:hidden}
.l-tile.tap .act .ico,.l-wide.tap .act .ico{width:1.2em;height:1.2em}
.l-tile.tap .act .al,.l-wide.tap .act .al,.l-tile.tap .act .fill,.l-wide.tap .act .fill{display:block}
.l-tile.tap .act .ring,.l-wide.tap .act .ring{display:none}
@container (max-height:150px){.l-tile.tap .act{position:absolute;top:8px;right:8px;width:32px;height:32px;padding:0;border-radius:50%;justify-content:center}.l-tile.tap .act .al,.l-tile.tap .act .fill{display:none}.l-tile.tap .act .ring{display:block}.l-tile.tap .art{height:clamp(36px,48cqh,112px)}}
/* row */
.l-row .fg{flex-direction:row;align-items:center;gap:12px;padding:6px 10px 6px 10px}
.l-row .art{height:min(64px,calc(100cqh - 12px))}
.l-row .txt{flex:1}
.l-row .name{font-size:clamp(14px,24cqh,18px)}
.l-row .sub{margin-top:1px;font-size:clamp(12px,20cqh,15px)}
/* wide */
.l-wide .fg{flex-direction:row;align-items:center;gap:clamp(12px,4cqw,26px);padding:12px 18px 14px 14px}
.l-wide .art{height:min(40cqw,calc(100cqh - 24px))}
.l-wide .txt{flex:1}
.l-wide .name{font-size:clamp(13px,11cqh,22px);font-weight:500;opacity:.75}
.l-wide .big,.l-wide .extra{display:block}
.l-wide .sub .chip{display:none}
.l-wide .sub{font-size:clamp(13px,10cqh,20px);margin-top:3px}
.l-wide .extra{font-size:clamp(12px,9cqh,17px)}
.l-wide .act{width:48px;height:48px}
.l-wide .act .ico{width:22px;height:22px}
@container (max-width:150px){.sub .since{display:none}}
@container (max-width:560px){.l-wide.tap .act{width:44px;height:44px;padding:0;border-radius:50%;justify-content:center}.l-wide.tap .act .al,.l-wide.tap .act .fill{display:none}.l-wide.tap .act .ring{display:block}}
/* light theme */
ha-card.lt{background:#fff;border-color:rgba(15,23,42,.08);color:#1b1f2a;box-shadow:var(--ha-card-box-shadow,0 1px 3px rgba(15,23,42,.06))}
ha-card.lt.k-open,ha-card.lt.k-alert,ha-card.lt.k-moving{border-color:rgba(var(--rgb),.4)}
.lt .bg{background:linear-gradient(155deg,#ffffff 0%,#f2f4f8 100%)}
.lt .glow{opacity:calc(var(--k) * .5)}
.lt .ob{background:#e7eaf0;color:rgba(15,23,42,.7);box-shadow:0 0 0 2px #fff}
.lt .act{background:rgba(var(--b,var(--rgb)),.14);color:color-mix(in srgb,rgb(var(--b,var(--rgb))) 72%,#000)}
.lt .act .ring circle{stroke:color-mix(in srgb,rgb(var(--b,var(--rgb))) 72%,#000)}
.lt .since.err{color:color-mix(in srgb,rgb(${RGB.alert}) 80%,#000)}
.paused,.paused *{animation-play-state:paused !important}
.noanim *,.noanim{animation:none !important}
.noanim svg.door{transition:none}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none !important}svg.door{transition-duration:.01s !important}}
@keyframes breathe{50%{opacity:calc(var(--k) * .55)}}
@keyframes litp{50%{opacity:.45}}
@keyframes mvp{50%{opacity:.55}}
@keyframes up{50%{transform:translateY(-2px)}}
@keyframes dn{50%{transform:translateY(2px)}}
@keyframes pop{40%{transform:scale(1.18)}}
@keyframes fadein{from{opacity:0}}
@keyframes nudge{20%,60%{transform:translateX(-4px)}40%,80%{transform:translateX(4px)}}
${DOOR_CSS}${INK_CSS}`;

/* =====================================================================
 * Card
 * ===================================================================== */
class DoorWowCard extends HTMLElement {
  constructor() { super(); this._uid = ++DWC_UID; this._visible = true; }
  static getStubConfig(hass) {
    const st = hass?.states || {}, ids = Object.keys(st), dc = (id) => st[id]?.attributes?.device_class || "";
    const e = ids.find((id) => id.startsWith("cover.") && /garage|gate/.test(dc(id)))
      || ids.find((id) => id.startsWith("binary_sensor.") && /door|garage_door|opening/.test(dc(id)))
      || ids.find((id) => id.startsWith("cover."));
    return { entity: e || "binary_sensor.front_door" };
  }
  static getConfigElement() { return document.createElement("door-wow-editor"); }
  setConfig(c) {
    if (!c || !c.entity) throw new Error(T(WI.lang(this._hass, c), "err_entity"));
    if (!/^(binary_sensor|cover|input_boolean|switch|button|input_button|script|lock)\./.test(c.entity)) throw new Error(T(WI.lang(this._hass, c), "err_domain"));
    const prev = this._config;
    this._config = { layout: "auto", door_type: "auto", confirm: "open", warn_after: 10, travel_time: 15, pulse_mode: "stop_opening", tap_action: "toggle", double_tap_action: "fullscreen", show_button: true, default_range: "24h", animations: true, ...c };
    this._config.animations = globalThis.__wowSettings.anim(this, c); // card > device > home > default
    if (prev && prev.entity !== c.entity) { this._rows = null; this._fetchedAt = 0; this._pend = this._run = this._halt = null; }
    this._build();
    if (this._hass) { this._update(); if (!this._fetchedAt) this._fetch(); }
  }
  get _dom() { return this._config.entity.split(".")[0]; }
  /* _lang: number and date locale · _tl: UI string language · _t(): translate */
  get _lang() { return WI.fmtLang(this._hass, this._config); }
  get _tl() { return WI.lang(this._hass, this._config); }
  _t(k, v) { return T(this._tl, k, v); }
  get _latch() { const m = this._config.mode; return m === "latch" || (m !== "sensor" && /^(switch|button|input_button|script|lock)\./.test(this._config.entity)); }
  get _ctl() {
    if (this._config.control_entity) return this._config.control_entity;
    if (this._latch) return /^binary_sensor\./.test(this._config.entity) ? null : this._config.entity;
    return this._dom === "cover" ? this._config.entity : null;
  }
  /* Entity whose history is tracked: the latch control in latch mode, otherwise the door */
  get _histId() { return this._latch ? this._ctl || this._config.entity : this._config.entity; }
  get _rowsDef() { const L = this._config?.layout; return L === "row" ? 1 : L === "wide" || L === "compact" ? 2 : 3; }
  getCardSize() { return this._rowsDef; }
  getGridOptions() { return { columns: this._config?.layout === "wide" ? 12 : 6, rows: this._rowsDef, min_columns: 3, min_rows: 1 }; }
  getLayoutOptions() { return { grid_columns: this._config?.layout === "wide" ? 4 : 2, grid_rows: this._rowsDef }; }

  set hass(h) {
    globalThis.__wowSettings.hass(h);
    const old = this._hass;
    this._hass = h;
    if (!this._card) this._build();
    this._theme();
    const id = this._config.entity, ids = [id, this._config.control_entity].filter(Boolean);
    if (old && this._latch) {
      // latch was triggered (from this card, another dashboard or the intercom): show it as released
      const ctl = this._ctl, a = old.states[ctl], b = h.states[ctl], d = ctl ? ctl.split(".")[0] : "";
      if (a && b && a.state !== b.state && !BAD.includes(b.state)) {
        const press = d === "button" || d === "input_button" ? !BAD.includes(a.state) : d === "lock" ? ["unlocked", "open", "opening", "unlocking"].includes(b.state) : b.state === "on";
        const lt = clamp(num(this._config.latch_time) ?? 5, 1, 60) * 1000;
        if (press && !(this._unlockAt && Date.now() - this._unlockAt < 1500)) this._unlocked(lt);
      }
    }
    if (!old || ids.some((x) => old.states[x] !== h.states[x])) {
      this._update();
      const hid = this._histId;
      if (old && (old.states[id]?.state !== h.states[id]?.state || old.states[hid]?.state !== h.states[hid]?.state)) { clearTimeout(this._refT2); this._refT2 = setTimeout(() => this._fetch(), 1500); }
    }
    if (!this._fetchedAt && this.isConnected) this._fetch();
    if (this._dlg) this._dlg.refresh();
  }

  connectedCallback() {
    this._io = new IntersectionObserver((en) => { this._visible = en[0].isIntersecting; this._pause(); });
    this._io.observe(this);
    this._onVis = () => { this._pause(); if (!document.hidden) this._update(); };
    document.addEventListener("visibilitychange", this._onVis);
    try { this._mq = window.matchMedia("(prefers-color-scheme: dark)"); this._onMq = () => this._theme(); this._mq.addEventListener("change", this._onMq); } catch (e) { /* matchMedia unavailable */ }
    this._tick = setInterval(() => { if (!document.hidden && this._visible) this._update(); }, 20e3);
    this._refT = setInterval(() => { if (!document.hidden) this._fetch(); }, 15 * MIN);
    if (this._card) this._observe();
    if (this._hass && !this._fetchedAt) this._fetch();
  }
  disconnectedCallback() {
    this._io?.disconnect(); this._ro?.disconnect();
    document.removeEventListener("visibilitychange", this._onVis);
    try { this._mq?.removeEventListener("change", this._onMq); } catch (e) { /* matchMedia unavailable */ }
    clearInterval(this._tick); clearInterval(this._refT); clearInterval(this._latchT); clearTimeout(this._pulseT); clearTimeout(this._runT); this._runT = null; clearTimeout(this._refT2); clearTimeout(this._msgT);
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

  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `<style>${CSS}</style>
<ha-card>
  <div class="bg"></div><div class="glow"></div>
  <div class="fg">
    <div class="art"><span class="dw"></span><span class="ob">${ico("off")}</span></div>
    <div class="txt"><div class="name" role="button" tabindex="0"></div><div class="big"></div><div class="sub"><span class="chip"></span><span class="since"></span></div><div class="extra"></div></div>
    <button class="act"><svg class="ring" viewBox="0 0 40 40"><circle cx="20" cy="20" r="18.5" pathLength="100"/></svg><span class="fill"></span><span class="ai"></span><span class="al"></span></button>
  </div>
</ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._card = $("ha-card");
    this._el = { dw: $(".dw"), name: $(".name"), big: $(".big"), chip: $(".chip"), since: $(".since"), extra: $(".extra"), act: $(".act"), ai: $(".ai"), al: $(".al") };
    this._bindCard();
    bindHold(this._el.act, {
      need: () => this._needHold(this.state().next),
      fire: () => this.act(this.state().next),
      hint: () => this._hint(),
      press: () => this._card.classList.add("btnpress"),
      release: () => setTimeout(() => this._card.classList.remove("btnpress"), 60),
    });
    this._typeKey = null; this._kind = null; this._dark = undefined; this._lay = null;
    this._card.classList.toggle("noanim", this._config?.animations === false);
    this._theme();
    this._observe();
  }
  get _tapMode() { return this._config.tap_action === "toggle"; }
  /* Tap mode: a tap toggles (opening requires a hold), a double tap opens the details */
  _bindCard() {
    const card = this._card;
    let hold = null, vis = null, fired = false, single = null, sx = 0, sy = 0;
    const cancel = () => { clearTimeout(hold); clearTimeout(vis); hold = vis = null; this._holdVis(false); };
    card.addEventListener("pointerdown", (e) => {
      if (e.button > 0 || !this._tapMode) return;
      fired = false; sx = e.clientX; sy = e.clientY;
      const S = this.state();
      if (!S.next || !this._needHold(S.next)) return;
      vis = setTimeout(() => { vis = null; this._holdVis(true, S); }, 90);
      hold = setTimeout(() => { hold = null; fired = true; this._holdVis(false, null, true); vibrate(18); this.act(S.next); }, HOLD_MS);
    });
    card.addEventListener("pointermove", (e) => { if (hold && Math.hypot(e.clientX - sx, e.clientY - sy) > 12) cancel(); });
    ["pointerup", "pointercancel", "pointerleave"].forEach((ev) => card.addEventListener(ev, () => { if (hold) cancel(); }));
    card.addEventListener("contextmenu", (e) => { if (this._tapMode) e.preventDefault(); });
    card.addEventListener("click", () => {
      if (!this._tapMode) { this._onTap(); return; }
      if (fired) { fired = false; return; }
      const S = this.state();
      if (!S.next) { clearTimeout(single); single = null; this._onDouble(true); return; }
      if (S.run || S.dir) { clearTimeout(single); single = null; vibrate(10); this.act(S.next); return; } // safety: no double-tap wait while it moves
      if (single) { clearTimeout(single); single = null; this._onDouble(); return; }
      single = setTimeout(() => {
        single = null;
        const T = this.state();
        if (!T.next) return;
        if (this._needHold(T.next)) { vibrate([6, 40, 6]); this._hint(); }
        else { vibrate(10); this.act(T.next); }
      }, DBL_MS);
    });
    /* The card holds its own button, so the keyboard reaches the card action through the name (no nested controls). */
    this._el.name.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      const S = this.state();
      if (this._tapMode && e.key === "Enter" && S.next) this.act(S.next); // no hold required from the keyboard
      else if (this._tapMode) this._onDouble(true);
      else this._onTap();
    });
  }
  /* While holding: the label fills up and the door opens slightly as a preview */
  _holdVis(on, S, done) {
    const a = this._el?.act, svg = this._el?.svg;
    if (!a) return;
    if (on) {
      a.style.setProperty("--hold", `${HOLD_MS - 90}ms`);
      a.classList.add("holding");
      this._card.classList.add("btnpress");
      vibrate(6);
      if (svg && S) { svg.style.transition = `--dp ${HOLD_MS - 90}ms ease-out`; svg.style.setProperty("--dp", S.next === "open" ? "0.14" : "0.86"); }
      return;
    }
    a.classList.remove("holding");
    this._card.classList.remove("btnpress");
    if (done) { a.classList.add("done"); setTimeout(() => a.classList.remove("done"), 450); }
    if (svg) { svg.style.transition = ""; if (!done) this._update(); }
  }
  _onDouble(single) {
    const a = this._config.double_tap_action || "fullscreen";
    if (a === "none" && !single) return;
    if (a === "more-info" || !this._hass?.states[this._config.entity]) {
      this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: this._config.entity } }));
      return;
    }
    this._openDlg();
  }
  _observe() {
    this._ro?.disconnect();
    this._ro = new ResizeObserver(() => {
      const h = this._card.clientHeight, w = this._card.clientWidth;
      if (!h || !w) return;
      const L = this._config.layout;
      const lay = L === "tile" || L === "row" || L === "wide" ? L : L === "compact" ? "tile" : h < 100 ? "row" : w >= 2.1 * h && w >= 440 ? "wide" : "tile";
      if (lay === this._lay) return;
      ["l-tile", "l-row", "l-wide"].forEach((c) => this._card.classList.toggle(c, c === `l-${lay}`));
      this._lay = lay;
    });
    this._ro.observe(this._card);
    if (!this._lay) this._card.classList.add("l-tile");
  }

  _type() {
    return normType(this._config.door_type) || guessType(this._hass?.states[this._config.entity], this._config.entity, this._config.name);
  }
  _cls(s) {
    if (BAD.includes(s) || s === undefined || s === null) return "off";
    if (this._dom === "cover") return s === "closed" ? "closed" : "open";
    let o = OPEN_STATES.includes(String(s).toLowerCase());
    if (this._config.invert) o = !o;
    return o ? "open" : "closed";
  }

  /* ---------- state ---------- */
  state() {
    const c = this._config, h = this._hass, id = c.entity, st = h?.states[id], now = Date.now(), type = this._type();
    const name = c.name ?? st?.attributes?.friendly_name ?? id, lang = this._lang;
    const travel = clamp(num(c.travel_time) ?? 15, 2, 120);
    if (!st) return { missing: true, unavail: true, kind: "off", label: this._t("unavailable"), name, type, lang, dp: 0, dur: 0, since: now, next: null, travel };
    if (this._latch) return this._latchState(c, h, st, now, type, name, lang, travel);
    const a = st.attributes || {}, dom = this._dom, unavail = BAD.includes(st.state);
    let open = false, moving = null, pos = null;
    if (dom === "cover") {
      open = st.state !== "closed";
      moving = st.state === "opening" ? "opening" : st.state === "closing" ? "closing" : null;
      pos = num(a.current_position);
    } else open = this._cls(st.state) === "open";
    const ctl = this._ctl, cdom = ctl ? ctl.split(".")[0] : null;
    const ctlOk = !!ctl && ctlUsable(ctl, h.states[ctl]);
    // pending cover command: considered done as soon as the state changes
    const p = this._pend;
    if (p) {
      if (st.last_changed !== p.lc || unavail) this._pend = null;
      else if (now - p.at > (travel + 25) * 1000) {
        this._pend = null;
        this._msg(this._t(type === "barrier" ? "no_reply_barrier" : "no_reply_door"), "err", 8000);
      }
    }
    const pend = this._pend;
    /* A momentary control (button, relay, script) only sends pulses, and a contact sensor only knows
       closed or open, so the card follows the travel itself: where the door is, which way it moves
       and what the next pulse does. This keeps a moving door stoppable. */
    const run = this._runNow(st, open, unavail, travel, type, now), halt = this._halt;
    if (halt && (st.last_changed !== halt.lc || unavail)) this._halt = null;
    const dir = run ? (run.dir === "open" ? "opening" : "closing") : moving || (pend && pend.dir !== "stop" ? (pend.dir === "open" ? "opening" : "closing") : null);
    const stopped = !dir && !!this._halt;
    const since = Date.parse(st.last_changed) || now, dur = now - since;
    const warn = num(c.warn_after) ?? 0;
    const alert = !unavail && open && !dir && warn > 0 && dur >= warn * MIN;
    const kind = unavail ? "off" : dir ? "moving" : alert ? "alert" : open ? "open" : "closed";
    const label = this._t(unavail ? "unavailable" : dir || (stopped ? "stopped" : open ? (dom === "cover" && pos !== null && pos > 0 && pos < 100 ? "ajar" : "open") : "closed"));
    // illustration position
    let dp, slow = false, left = travel;
    if (unavail) dp = this._lastDp ?? (this._lastKnown() === "open" ? 1 : 0);
    else if (run) { const at = this._runPos(run, travel, now); dp = run.dir === "open" ? 1 : 0; slow = true; left = Math.max(0.3, Math.abs(dp - at) * travel); }
    else if (stopped) dp = this._halt.dp;
    else if (pos !== null) dp = clamp(pos / 100, 0, 1);
    else if (dir) { dp = dir === "opening" ? 1 : 0; slow = !(dom !== "cover" && dir === "opening" && open); }
    else dp = open ? 1 : 0;
    if (!unavail) this._lastDp = dp;
    let next = null;
    if (ctlOk && !unavail) {
      if (cdom === "cover") next = dir ? "stop" : open ? "close" : "open";
      else if (run) next = this._pulseDoes(run.dir);
      else if (stopped) next = this._halt.last === "open" ? "close" : "open";
      else next = open ? "close" : "open";
    }
    return { st, a, dom, lang, name, type, unavail, open, moving, dir, pos, since, dur, warn, alert, kind, label, dp, slow, travel: left, ctl, cdom, next, pending: !!pend || !!run, run: !!run, stopped };
  }
  /* Pulse behaviour of the door's controller while it moves: "reverse" (each pulse changes direction,
     like most sliding gates), "stop_opening" (a pulse stops it while opening and reverses it while
     closing, like many up-and-over doors) or "stop" (step by step: open, stop, close, stop). */
  _pulseDoes(dir) {
    const m = this._config.pulse_mode;
    if (dir === "open") return m === "reverse" ? "close" : "stop";
    return m === "stop" ? "stop" : "open";
  }
  /* Estimated position (0 closed, 1 open) of a travel the card started */
  _runPos(r, travel, now) { return clamp(r.from + (r.dir === "open" ? 1 : -1) * ((now - r.at) / (travel * 1000)), 0, 1); }
  /* The travel in progress, if any: ends when the door gets there, and warns when the sensor never confirms it */
  _runNow(st, open, unavail, travel, type, now) {
    const r = this._run;
    if (!r) return null;
    const at = this._runPos(r, travel, now), there = r.dir === "open" ? at >= 1 : at <= 0;
    const ok = r.dir === "open" ? open : !open;
    const late = !ok && now - r.at > (Math.abs(r.end - r.from) * travel + 25) * 1000;
    const end = unavail || late || (r.dir === "open" && !open && st.last_changed !== r.lc) // closed by someone else
      || (ok && (there || (r.dir === "close" && st.last_changed !== r.lc)));
    if (end) {
      this._run = null; clearTimeout(this._runT); this._runT = null;
      if (late && !unavail) this._msg(this._t(type === "barrier" ? "no_reply_barrier" : "no_reply_door"), "err", 8000);
      return null;
    }
    if (!this._runT) this._runT = setTimeout(() => { this._runT = null; this._update(); this._dlg?.refresh(); }, Math.max(300, (there ? 1 : Math.abs(r.end - at) * travel) * 1000 + 200));
    return r;
  }
  /* What wow-alerts.js needs to tell a phone about a door left open. A latch has nothing to tell: its door is unknown. */
  _alertSpec() {
    const c = this._config, id = c.entity, S = this.state();
    if (this._latch || S.missing) return null;
    const cover = this._dom === "cover", on = c.invert ? "off" : "on", ctl = this._ctl, d = ctl?.split(".")[0];
    const how = { cover: "cover.close_cover", button: "button.press", input_button: "input_button.press", script: "script.turn_on", lock: null, automation: "automation.trigger" }, action = d in how ? how[d] : "homeassistant.toggle";
    return {
      kind: "door", key: `door_${id.replace(".", "_")}`, name: S.name, ids: [id], open: cover ? ["open", "opening", "closing"] : [on], to: cover ? "open" : on, closed: cover ? "closed" : on === "on" ? "off" : "on",
      after: num(c.warn_after) || 10, close: ctl && action && this._hass.states[ctl] ? { id: ctl, action, wait: Math.round(S.travel) + 25 } : null,
    };
  }
  /* Latch mode: there is no door sensor, so the card shows the latch rather than the door */
  _latchState(c, h, st, now, type, name, lang, travel) {
    const ctl = this._ctl, cdom = ctl ? ctl.split(".")[0] : null, cst = ctl ? h.states[ctl] : null;
    const unavail = ctl ? !ctlUsable(ctl, cst) : BAD.includes(st.state);
    const lt = clamp(num(c.latch_time) ?? 5, 1, 60) * 1000;
    const lockOpen = cdom === "lock" && !!cst && ["unlocked", "open", "opening", "unlocking"].includes(cst.state);
    const timer = !!this._unlockAt && now - this._unlockAt < lt;
    const active = !unavail && (timer || lockOpen);
    const hist = this._presses?.length ? this._presses[this._presses.length - 1] : 0;
    const last = Math.max(this._unlockAt || 0, hist);
    return {
      latch: true, st, a: st.attributes || {}, dom: this._dom, lang, name, type, unavail, open: active, moving: null, dir: null, pos: null,
      since: last || Date.parse(st.last_changed) || now, dur: last ? now - last : 0, warn: 0, alert: false,
      kind: unavail ? "off" : active ? "open" : "closed", label: this._t(unavail ? "unavailable" : active ? "latch_open" : "latched"),
      dp: active ? 0.32 : 0, slow: false, travel, ctl, cdom, next: !unavail && cst ? "open" : null, pending: false,
      last, left: timer ? Math.max(1, Math.ceil((lt - (now - this._unlockAt)) / 1000)) : 0, lt,
    };
  }
  _lastKnown() {
    const r = this._rows;
    if (!r) return null;
    for (let i = r.length - 1; i >= 0; i--) if (!BAD.includes(r[i].s)) return this._cls(r[i].s);
    return null;
  }
  _needHold(dir) {
    if (!dir || dir === "stop" || this._run) return false; // a moving door is stopped or turned back at once
    const m = this._config.confirm;
    return m === "always" || (m !== "never" && dir === "open");
  }
  _hint() {
    const S = this.state();
    if (!S.next || S.next === "stop") return;
    const a = this._el?.act;
    if (this._tapMode && a && !a.classList.contains("hide")) { a.classList.remove("nudge"); void a.offsetWidth; a.classList.add("nudge"); }
    if (!(this._tapMode && this._lay !== "row" && this._card.clientHeight > 150)) this._msg(this._t(`hold_${S.next}`), "hint", 2200);
    this._dlg?.hint();
  }
  _msg(text, kind, ms) {
    this._m = { text, kind, until: Date.now() + ms };
    clearTimeout(this._msgT);
    this._msgT = setTimeout(() => { this._m = null; this._update(); this._dlg?.refresh(); }, ms);
    this._update();
    this._dlg?.refresh();
  }
  /* open, close or stop */
  act(dir) {
    const S = this.state();
    if (!dir || !S.ctl || S.unavail) return;
    if (S.latch) { if (dir === "open") this._release(S); return; }
    const ctl = S.ctl, d = S.cdom;
    let call;
    if (d === "cover") call = ["cover", dir === "open" ? "open_cover" : dir === "close" ? "close_cover" : "stop_cover"];
    else if (d === "button" || d === "input_button") call = [d, "press"];
    else if (d === "script") call = ["script", "turn_on"];
    else if (d === "lock") call = ["lock", dir === "open" ? "open" : "lock"];
    else if (d === "automation") call = ["automation", "trigger"];
    else call = ["homeassistant", "toggle"];
    if (d === "cover") this._pend = dir === "stop" ? null : { dir, at: Date.now(), lc: S.st.last_changed };
    else {
      const now = Date.now(), travel = clamp(num(this._config.travel_time) ?? 15, 2, 120), r = this._run;
      const at = r ? this._runPos(r, travel, now) : this._halt ? this._halt.dp : S.open ? 1 : 0;
      clearTimeout(this._runT); this._runT = null;
      if (dir === "stop") { this._run = null; this._halt = { dp: at, last: r?.dir || "open", lc: S.st.last_changed }; }
      else { this._halt = null; this._run = { dir, from: at, end: dir === "open" ? 1 : 0, at: now, lc: S.st.last_changed }; }
    }
    this._m = null;
    this._update();
    this._dlg?.refresh();
    try {
      const r = this._hass.callService(call[0], call[1], { entity_id: ctl });
      if (r && r.catch) r.catch((e) => { console.warn("door-wow-card", e); this._pend = this._run = null; this._msg(this._t("send_fail_retry"), "err", 6000); });
    } catch (e) { console.warn("door-wow-card", e); this._pend = this._run = null; this._msg(this._t("send_fail"), "err", 6000); }
  }

  /* Releases the latch: pulses a relay (on then off), presses a button or unlocks a lock */
  _release(S) {
    const ctl = S.ctl, d = S.cdom, hass = this._hass;
    const fail = (e) => { console.warn("door-wow-card", e); this._unlockAt = null; clearInterval(this._latchT); this._msg(this._t("open_fail"), "err", 6000); };
    const call = (dm, sv) => { try { const r = hass.callService(dm, sv, { entity_id: ctl }); if (r && r.catch) r.catch(fail); return true; } catch (e) { fail(e); return false; } };
    let ok;
    if (d === "button" || d === "input_button") ok = call(d, "press");
    else if (d === "script") ok = call("script", "turn_on");
    else if (d === "automation") ok = call("automation", "trigger");
    else if (d === "cover") ok = call("cover", "open_cover");
    else if (d === "lock") ok = call("lock", (hass.states[ctl]?.attributes?.supported_features & 1) ? "open" : "unlock");
    else {
      ok = call("homeassistant", "turn_on");
      clearTimeout(this._pulseT);
      this._pulseT = setTimeout(() => { if (this._hass?.states[ctl]?.state === "on") call("homeassistant", "turn_off"); }, 1000);
    }
    if (!ok) return;
    this._unlocked(S.lt);
  }
  /* Marks the latch as released and runs the countdown (also when triggered elsewhere) */
  _unlocked(lt) {
    this._unlockAt = Date.now();
    this._m = null;
    clearInterval(this._latchT);
    this._latchT = setInterval(() => {
      this._update(); this._dlg?.refresh();
      if (!this._unlockAt || Date.now() - this._unlockAt > lt + 200) { clearInterval(this._latchT); setTimeout(() => { this._fetch(); this._dlg?._load(true); }, 800); }
    }, 1000);
    this._update();
    this._dlg?.refresh();
  }
  _sinceText(S) {
    if (this._m && Date.now() < this._m.until) return { t: this._m.text, cls: this._m.kind };
    if (S.missing) return { t: this._t("not_found", { id: this._config.entity }), cls: "" };
    if (S.latch && !S.unavail) return S.open ? { t: S.left ? this._t("push_s", { s: S.left }) : this._t("push"), cls: "hot" } : { t: S.last ? this._t("last_use", { ago: WI.ago(S.dur, this._tl) }) : "", cls: "" };
    if (S.dir) return { t: S.pos !== null && S.dom === "cover" ? `${Math.round(S.pos)} %` : S.pending ? this._t("cmd_sent") : "", cls: "" };
    return { t: WI.ago(S.dur, this._tl), cls: S.alert ? "hot" : "" };
  }
  _extraText(S) {
    if (S.latch) {
      if (S.unavail || !this._presses) return "";
      const n = this._presses.filter((t) => t >= startOfDay(Date.now())).length;
      return n ? this._t("today_n", { n }) : this._t("today_none");
    }
    if (S.unavail) { const k = this._lastKnown(); return k ? this._t(k === "open" ? "last_open" : "last_closed") : ""; }
    if (!this._rows) return "";
    const now = Date.now(), t0 = startOfDay(now), st = statsOf(segsOf(this._rows, t0, now, (s) => this._cls(s)), t0);
    if (!st.count && !st.total) return this._t("today_none");
    return this._t("today_n_open", { n: st.count, d: WI.dur(st.total, this._tl) });
  }

  _update() {
    if (!this._hass || !this._card) return;
    const c = this._config, e = this._el, S = this.state(), card = this._card;
    card.style.setProperty("--rgb", RGB[S.kind]);
    if (S.kind !== this._kind) { if (this._kind) card.classList.remove(`k-${this._kind}`); card.classList.add(`k-${S.kind}`); this._kind = S.kind; }
    card.style.setProperty("--k", { closed: ".14", open: ".55", alert: ".85", moving: ".5", off: ".04" }[S.kind]);
    if (S.type !== this._typeKey) {
      const first = this._typeKey === null;
      this._typeKey = S.type;
      e.dw.innerHTML = doorSvg(S.type, this._uid);
      e.svg = e.dw.querySelector("svg");
      if (first) { e.svg.classList.add("nt"); requestAnimationFrame(() => requestAnimationFrame(() => e.svg?.classList.remove("nt"))); }
    }
    e.svg.classList.toggle("slow", S.slow);
    e.svg.style.setProperty("--travel", `${S.travel}s`);
    e.svg.style.setProperty("--dp", S.dp.toFixed(3));
    e.name.textContent = S.name;
    e.big.textContent = S.label;
    const chipIc = S.kind === "off" ? "off" : S.latch ? (S.open ? "open" : "lock") : S.dir || (S.alert ? "alert" : S.open ? "open" : "closed");
    const ch = `${ico(chipIc)}${S.label}`;
    if (ch !== this._chH) { this._chH = ch; e.chip.innerHTML = ch; }
    const si = this._sinceText(S);
    e.since.textContent = si.t;
    e.since.className = `since ${si.cls}`;
    e.since.style.display = si.t ? "" : "none";
    e.extra.textContent = this._extraText(S);
    // button
    const showBtn = c.show_button !== false && !!S.next;
    e.act.classList.toggle("hide", !showBtn);
    e.act.tabIndex = this._tapMode ? -1 : 0;
    if (this._tapMode) e.act.setAttribute("aria-hidden", "true"); else e.act.removeAttribute("aria-hidden");
    if (showBtn) {
      card.style.setProperty("--b", S.next === "open" ? RGB.open : S.next === "close" ? RGB.closed : RGB.alert);
      if (this._aiK !== S.next) { this._aiK = S.next; e.ai.innerHTML = ico(ACT_IC[S.next]); }
      const need = this._needHold(S.next);
      e.al.textContent = this._t(need ? `hold_s_${S.next}` : `act_${S.next}`);
      const tl = `${this._t(`act_${S.next}`)} ${S.name}${need ? this._t("hold_suffix") : ""}`;
      e.act.setAttribute("aria-label", tl);
      e.act.title = tl;
    }
    card.classList.toggle("notap", c.tap_action === "none");
    card.classList.toggle("tap", this._tapMode);
    const how = this._tapMode && S.next ? this._t("kb_how", { a: this._t(`act_${S.next}`).toLowerCase() }) : "";
    const acts = c.tap_action !== "none";
    if (acts) { e.name.tabIndex = 0; e.name.setAttribute("role", "button"); } else { e.name.removeAttribute("tabindex"); e.name.removeAttribute("role"); }
    WA.describe(e.name, how);
    card.title = this._tapMode && S.next ? this._t("title_how", { a: this._t(`${this._needHold(S.next) ? "hold" : "tap"}_${S.next}`) }) : "";
  }
  async _fetch() {
    if (!this._hass || this._fetching || !this.isConnected || !this._hass.states[this._config.entity] || !this._hass.callWS) return;
    this._fetching = true;
    try {
      const now = Date.now();
      if (this._latch) {
        const hid = this._histId;
        const rows = this._hass.states[hid] ? await fetchRows(this._hass, hid, now - 24 * HR, now) : [];
        this._presses = pressesOf(rows, hid.split(".")[0], now - 24 * HR);
        this._rows = [];
      } else this._rows = await fetchRows(this._hass, this._config.entity, now - 24 * HR, now);
      this._fetchedAt = now;
      this._update();
    } catch (e) { console.warn("door-wow-card: history unavailable", e); this._fetchedAt = Date.now(); }
    this._fetching = false;
  }

  _onTap() {
    const ta = this._config.tap_action;
    if (ta === "none") return;
    if (ta === "more-info" || !this._hass?.states[this._config.entity]) {
      this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: this._config.entity } }));
      return;
    }
    this._openDlg();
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
    const d = document.createElement("door-wow-dialog");
    this._dlg = d;
    d.addEventListener("dwc-closed", () => {
      this._dlg = null; this._pause();
      const cb = this._onClose;
      this._origin = this._originRect = this._onClose = null;
      cb?.();
    });
    document.body.appendChild(d);
    this._pause();
    d.open(this, this._anchorRect());
  }
}

/* =====================================================================
 * Fullscreen dialog
 * ===================================================================== */
const RANGES = { "24h": 1, "7d": 1 };
const DLG_CSS = `
:host{position:fixed;inset:0;z-index:10000;display:block}
.ov{position:absolute;inset:0;background:#0a0c11;color:#fff;font-family:var(--ha-font-family-body,var(--primary-font-family,Roboto,-apple-system,"Segoe UI",sans-serif));-webkit-font-smoothing:antialiased;overflow:hidden}
.ov.closing{pointer-events:none}
.aur{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.aur i{position:absolute;border-radius:50%;filter:blur(80px);opacity:.3;animation:float 18s ease-in-out infinite alternate;transition:background 1s,opacity 1s}
.aur i:nth-child(1){width:70vmax;height:70vmax;left:-25vmax;top:-38vmax;background:rgb(var(--rgb))}
.aur i:nth-child(2){width:50vmax;height:50vmax;right:-26vmax;top:20vh;background:var(--c2);animation-duration:23s;opacity:.16}
.ov.k-closed .aur i{opacity:.14}.ov.k-off .aur i{opacity:.06}
.scroll{position:absolute;inset:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.in{max-width:720px;margin:0 auto;padding:calc(env(safe-area-inset-top,0px) + 14px) 16px calc(env(safe-area-inset-bottom,0px) + 30px);box-sizing:border-box;animation:fadein .45s .1s both}
.top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.nm{font-size:20px;font-weight:500}
.dt{font-size:13px;opacity:.65;margin-top:2px}
.x{all:unset;cursor:pointer;width:38px;height:38px;border-radius:50%;background:rgba(255,255,255,.1);display:grid;place-items:center;flex:none;transition:transform .2s,background .2s}
.x:hover{background:rgba(255,255,255,.18)}.x:active{transform:scale(.9)}.x:focus-visible{box-shadow:0 0 0 2px #fff}
.x svg{width:20px;height:20px}
.hero{display:flex;flex-direction:column;align-items:center;text-align:center;margin:0 0 6px;position:relative}
.hart{position:relative;width:min(240px,62vw);aspect-ratio:1;color:var(--acc)}
.hart .ob{width:34px;height:34px;right:8%;bottom:12%}
.hart .ob .ico{width:19px;height:19px}
.hst{display:inline-flex;align-items:center;gap:7px;margin-top:4px;padding:7px 15px;border-radius:999px;background:rgba(var(--rgb),.16);color:var(--acc);font-weight:600;font-size:15.5px;transition:background .6s,color .6s}
.hst .ico{width:17px;height:17px;stroke-width:2.1}
.hsince{font-size:14px;opacity:.72;margin-top:9px;font-variant-numeric:tabular-nums;min-height:19px}
.hsince.hot{opacity:1;color:var(--acc);font-weight:500}
.hsince.err{opacity:1;color:rgb(${RGB.alert})}
.bigact{all:unset;box-sizing:border-box;cursor:pointer;position:relative;overflow:hidden;margin-top:18px;min-width:230px;height:56px;padding:0 28px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;gap:10px;background:rgb(var(--b));color:#0b0d12;font-weight:600;font-size:16px;box-shadow:0 10px 30px rgba(var(--b),.32);transition:transform .15s,box-shadow .3s,background .4s;touch-action:none;-webkit-tap-highlight-color:transparent}
.bigact .fill{position:absolute;inset:0;background:rgba(255,255,255,.4);transform:scaleX(0);transform-origin:left;transition:transform .2s ease-out}
.bigact.holding .fill{transform:scaleX(1);transition:transform var(--hold,.6s) linear}
.bigact>*:not(.fill){position:relative}
.bigact:active{transform:scale(.97)}
.bigact:focus-visible{box-shadow:0 0 0 3px #fff,0 10px 30px rgba(var(--b),.32)}
.bigact .ico{width:21px;height:21px;stroke-width:2.3}
.bigact.done{animation:pop .45s cubic-bezier(.2,.9,.3,1.4)}
.bigact.hide{display:none}
.hhint{font-size:12.5px;opacity:.55;margin-top:9px;min-height:16px;transition:opacity .2s}
.hhint.on{opacity:1;color:rgb(var(--b))}
.rgs{position:sticky;top:0;z-index:3;display:flex;gap:6px;padding:10px 0;margin:14px 0 0}
.rgs::before{content:"";position:absolute;left:-16px;right:-16px;top:0;bottom:-16px;-webkit-mask-image:linear-gradient(#000 78%,transparent);mask-image:linear-gradient(#000 78%,transparent);background:rgba(10,12,17,.9);-webkit-backdrop-filter:blur(18px) saturate(1.3);backdrop-filter:blur(18px) saturate(1.3);opacity:0;transition:opacity .2s;z-index:-1}
.rgs.stuck::before{opacity:1}
.rg{all:unset;cursor:pointer;flex:1;text-align:center;padding:8px 0;border-radius:999px;background:rgba(255,255,255,.07);font-size:13.5px;font-weight:500;transition:background .3s,color .3s,transform .2s;-webkit-tap-highlight-color:transparent}
.rg:active{transform:scale(.95)}.rg:focus-visible{box-shadow:0 0 0 2px #fff}
.rg.on{background:rgb(var(--rgb));color:#0b0d12;box-shadow:0 0 20px rgba(var(--rgb),.4)}
.panel{margin-top:14px;min-height:50vh}
.card{background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.085);border-radius:20px;padding:14px 16px;margin-bottom:12px}
.card h3{margin:0 0 10px;font-size:11.5px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;opacity:.6;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.leg{margin-left:auto;display:flex;gap:10px;text-transform:none;letter-spacing:0;font-weight:500;font-size:11.5px;flex-wrap:wrap}
.leg span{display:flex;align-items:center;gap:4px;opacity:.9}
.leg b{display:inline-block;width:10px;height:10px;border-radius:3px}
.enter .card{animation:upin .55s cubic-bezier(.2,.8,.2,1) both}
.enter .card:nth-child(2){animation-delay:.06s}.enter .card:nth-child(3){animation-delay:.12s}.enter .card:nth-child(4){animation-delay:.18s}
.enter .seg{animation:grow .7s cubic-bezier(.2,.8,.2,1) both;transform-box:fill-box;transform-origin:left}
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
.tip{position:absolute;top:-6px;left:0;transform:translate(-50%,-100%);background:rgba(16,19,27,.92);border-radius:10px;padding:5px 10px;font-size:12.5px;white-space:nowrap;pointer-events:none;border:1px solid rgba(255,255,255,.14);line-height:1.35;z-index:2}
.tip b{font-weight:600}
.tip i{display:inline-block;width:8px;height:8px;border-radius:50%;margin:0 5px 0 8px}
.ev{display:flex;flex-direction:column}
.e{display:flex;align-items:center;gap:12px;padding:10px 2px;border-top:1px solid rgba(255,255,255,.06);font-size:14px}
.e:first-child{border-top:0}
.e .d{width:30px;height:30px;border-radius:50%;flex:none;display:grid;place-items:center;background:rgba(var(--c),.15);color:rgb(var(--c))}
.e .d .ico{width:16px;height:16px;stroke-width:2.1}
.e .w{flex:1;min-width:0}
.e .w small{display:block;font-size:12px;opacity:.6;margin-top:1px}
.e .r{font-variant-numeric:tabular-nums;opacity:.85;white-space:nowrap}
.e .r.now{color:rgb(var(--c));opacity:1;font-weight:600}
.skel{height:120px;border-radius:14px;background:linear-gradient(90deg,rgba(255,255,255,.04),rgba(255,255,255,.1),rgba(255,255,255,.04));background-size:200% 100%;animation:sk 1.2s linear infinite}
.skel.s{height:56px}
.empty{font-size:14px;opacity:.78;line-height:1.55}
.foot{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:6px;font-size:12px;opacity:.75;flex-wrap:wrap}
.btn{all:unset;cursor:pointer;padding:8px 14px;border-radius:999px;background:rgba(255,255,255,.1);font-size:13px;font-weight:500;display:inline-flex;align-items:center;gap:6px}
.btn:hover{background:rgba(255,255,255,.16)}.btn:focus-visible{box-shadow:0 0 0 2px #fff}
.btn .ico{width:15px;height:15px}
/* light theme */
.ov.lt{background:#f3f5f9;color:#1b1f2a}
.ov.lt .aur i{opacity:.18}.ov.lt.k-closed .aur i{opacity:.1}.ov.lt.k-off .aur i{opacity:.05}
.lt .x{background:rgba(15,23,42,.06)}.lt .x:hover{background:rgba(15,23,42,.1)}
.lt .hsince.err{color:color-mix(in srgb,rgb(${RGB.alert}) 80%,#000)}
.lt .hhint.on{color:color-mix(in srgb,rgb(var(--b)) 70%,#000)}
.lt .rgs::before{background:rgba(243,245,249,.88)}
.lt .rg{background:rgba(15,23,42,.06)}
.lt .rg.on{background:rgb(var(--rgb));color:#0b0d12;box-shadow:0 4px 16px rgba(var(--rgb),.3)}
.lt .card{background:rgba(255,255,255,.78);border-color:rgba(15,23,42,.07);box-shadow:0 1px 3px rgba(15,23,42,.05)}
.lt .st{background:rgba(15,23,42,.04)}
.lt .chart text{fill:#1b1f2a}
.lt .cur{stroke:rgba(15,23,42,.45)}
.lt .tip{background:rgba(255,255,255,.96);border-color:rgba(15,23,42,.1);color:#1b1f2a;box-shadow:0 4px 14px rgba(15,23,42,.12)}
.lt .e{border-top-color:rgba(15,23,42,.07)}
.lt .e .d{color:color-mix(in srgb,rgb(var(--c)) 72%,#000)}
.lt .e .r.now{color:color-mix(in srgb,rgb(var(--c)) 72%,#000)}
.lt .skel{background:linear-gradient(90deg,rgba(15,23,42,.04),rgba(15,23,42,.09),rgba(15,23,42,.04));background-size:200% 100%}
.lt .btn{background:rgba(15,23,42,.07)}.lt .btn:hover{background:rgba(15,23,42,.11)}
@keyframes float{to{transform:translate(8vmax,6vmax) scale(1.12)}}
@keyframes upin{from{opacity:0;transform:translateY(16px)}}
@keyframes grow{from{transform:scaleX(0)}}
@keyframes sk{from{background-position:200% 0}to{background-position:-200% 0}}
`;

class DoorWowDialog extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: "open" }); this._tok = 0; this._uid = ++DWC_UID; }
  get lang() { return this._card._lang; }
  get tl() { return this._card._tl; }
  _t(k, v) { return this._card._t(k, v); }
  /* Weekday inside a sentence: lower case except in English */
  _wd(t) { const s = fWd(t, this.lang); return this.tl === "en" ? s : s.toLowerCase(); }
  get ink() { return this._lt ? "15,23,42" : "255,255,255"; }
  theme() {
    if (!this._el) return;
    const lt = this._card?._dark === false;
    if (lt === this._lt) return;
    this._lt = lt;
    this._el.ov.classList.toggle("lt", lt);
    this._el.ov.classList.toggle("dk", !lt);
    this._mount();
  }
  open(card, rect) {
    this._card = card;
    const c = card._config, r = this.shadowRoot;
    this._r = RANGES[c.default_range] ? c.default_range : "24h";
    r.innerHTML = `<style>${CSS}${DLG_CSS}</style>
<div class="ov" role="dialog" aria-modal="true" aria-labelledby="dlg-name">
  <div class="aur"><i></i><i></i></div>
  <div class="scroll"><div class="in">
    <div class="top"><div><div class="nm" id="dlg-name"></div><div class="dt"></div></div>
      <button class="x" aria-label="${card._t("close")}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="hero">
      <div class="hart"><span class="dw"></span><span class="ob">${ico("off")}</span></div>
      <div class="hst"></div><div class="hsince"></div>
      <button class="bigact"><span class="fill"></span><span class="bi"></span><span class="bl"></span></button>
      <div class="hhint"></div>
    </div>
    <div><nav class="rgs">${Object.keys(RANGES).map((k) => `<button class="rg" data-r="${k}">${card._t(`r_${k}`)}</button>`).join("")}</nav>
    <div class="panel"></div></div><div class="alerts"></div>
    <div class="foot"><span class="upd"></span><button class="btn mi">${card._t("more_info")}</button></div>
  </div></div>
</div>`;
    const $ = (s) => r.querySelector(s);
    this._el = { ov: $(".ov"), scroll: $(".scroll"), panel: $(".panel"), nm: $(".nm"), dt: $(".dt"), dw: $(".hart .dw"), hst: $(".hst"), hsince: $(".hsince"), act: $(".bigact"), bi: $(".bi"), bl: $(".bl"), hhint: $(".hhint"), rgs: [...r.querySelectorAll(".rg")], nav: $(".rgs"), upd: $(".upd") };
    this._el.dw.innerHTML = doorSvg(card.state().type, this._uid);
    this._el.svg = this._el.dw.querySelector("svg");
    this._el.svg.classList.add("nt");
    $(".x").addEventListener("click", () => this.close());
    globalThis.__wowSwipe?.($(".ov"), $(".scroll"), () => this.close());
    $(".mi").addEventListener("click", () => { card.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: c.entity } })); this.close(); });
    bindHold(this._el.act, { need: () => card._needHold(card.state().next), fire: () => card.act(card.state().next), hint: () => card._hint() });
    // a contact that missed the door closing: mark it as closed, with confirmation
    this._fix = globalThis.__wowView.stuck(card._hass, c.entity, this.tl);
    if (this._fix) $(".hero").append(this._fix);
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
    this._lt = undefined;
    this.theme();
    this.refresh();
    // on open, the large illustration animates in from the opposite position
    const S = card.state();
    if (c.animations !== false) {
      this._el.svg.style.setProperty("--dp", S.dp > 0.5 ? "0" : "1");
      void this._el.svg.getBoundingClientRect();
      this._el.svg.classList.remove("nt");
      setTimeout(() => { if (!this._closing) { this._el.svg.style.transitionDuration = "1.1s"; this.refresh(); setTimeout(() => { if (this._el.svg) this._el.svg.style.transitionDuration = ""; }, 1200); } }, 260);
    } else { this._el.svg.classList.remove("nt"); this.refresh(); }
    this.setRange(this._r, true);
    if (card._alertSpec()) globalThis.__wowLoader?.load("alerts").then(() => !this._closing && globalThis.__wowAlerts.mount($(".alerts"), card)).catch(() => {});
    this._tick = setInterval(() => this.refresh(), 15e3);
    $(".x").focus({ preventScroll: true });
    if (rect && c.animations !== false && this._el.ov.animate) {
      const W = window.innerWidth, H = window.innerHeight;
      this._from = `inset(${Math.max(0, rect.top)}px ${Math.max(0, W - rect.right)}px ${Math.max(0, H - rect.bottom)}px ${Math.max(0, rect.left)}px round 14px)`;
      this._el.ov.animate([{ clipPath: this._from }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }], { duration: 480, easing: "cubic-bezier(.2,.85,.25,1)" });
    }
  }
  close(instant) {
    if (this._closing) return;
    this._closing = true;
    clearInterval(this._tick);
    const done = () => {
      this._ro?.disconnect();
      document.removeEventListener("keydown", this._onKey);
      document.documentElement.style.overflow = this._prevOverflow || "";
      this.remove();
      this.dispatchEvent(new CustomEvent("dwc-closed"));
    };
    if (instant || !this._from || !this._el.ov.animate) return done();
    this._el.ov.classList.add("closing");
    const rect = this._card?._anchorRect?.();
    let to = this._from;
    if (rect && rect.width) { const W = window.innerWidth, H = window.innerHeight; to = `inset(${Math.max(0, rect.top)}px ${Math.max(0, W - rect.right)}px ${Math.max(0, H - rect.bottom)}px ${Math.max(0, rect.left)}px round 14px)`; }
    const a = this._el.ov.animate([{ clipPath: "inset(0px 0px 0px 0px round 0px)", opacity: 1 }, { clipPath: to, opacity: 0.4 }], { duration: 340, easing: "cubic-bezier(.4,0,.6,1)", fill: "forwards" });
    a.onfinish = done;
  }
  hint() {
    const h = this._el?.hhint;
    if (!h) return;
    h.classList.add("on");
    clearTimeout(this._hT);
    this._hT = setTimeout(() => { h.classList.remove("on"); this.refresh(); }, 2200);
  }
  refresh() {
    if (!this._card || this._closing || !this._el) return;
    const card = this._card, S = card.state(), e = this._el, lang = this.lang;
    const ov = e.ov;
    ov.style.setProperty("--rgb", RGB[S.kind]);
    ov.style.setProperty("--c2", C2[S.kind]);
    ["closed", "open", "alert", "moving", "off"].forEach((k) => ov.classList.toggle(`k-${k}`, k === S.kind));
    e.nm.textContent = S.name;
    e.dt.textContent = `${typeLabel(this.tl, S.type)} · ${new Date().toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" })}`;
    if (S.st) e.upd.textContent = this._t("last_change", { t: fTime(S.since, lang) });
    e.svg.classList.toggle("slow", S.slow);
    e.svg.style.setProperty("--travel", `${S.travel}s`);
    if (!e.svg.classList.contains("nt")) e.svg.style.setProperty("--dp", S.dp.toFixed(3));
    const chipIc = S.kind === "off" ? "off" : S.latch ? (S.open ? "open" : "lock") : S.dir || (S.alert ? "alert" : S.open ? "open" : "closed");
    const hs = `${ico(chipIc)}${S.label}`;
    if (hs !== this._hsH) { this._hsH = hs; e.hst.innerHTML = hs; }
    // text below the state
    let st = "", cls = "";
    const m = card._m && Date.now() < card._m.until ? card._m : null;
    if (m && m.kind === "err") { st = m.text; cls = "err"; }
    else if (S.missing) st = this._t("not_found", { id: card._config.entity });
    else if (S.latch && !S.unavail) {
      if (S.open) { st = S.left ? this._t("push_now_s", { s: S.left }) : this._t("push_now"); cls = "hot"; }
      else st = S.last ? (S.dur > DAY ? this._t("last_use_d", { wd: this._wd(S.last), d: fDay(S.last, lang), t: fTime(S.last, lang) }) : this._t("last_use_t", { t: fTime(S.last, lang) })) : this._t("no_opens_24h");
    }
    else if (S.unavail) { const k = card._lastKnown(); st = this._t("no_data_since", { t: fTime(S.since, lang) }) + (k ? this._t(k === "open" ? "was_open" : "was_closed") : ""); }
    else if (S.dir) st = S.pos !== null && S.dom === "cover" ? this._t("pct_open", { n: Math.round(S.pos) }) : S.pending ? this._t("cmd_wait") : "";
    else if (S.open) { st = this._t("open_since", { t: fTime(S.since, lang), d: WI.dur(S.dur, this.tl) }); if (S.alert) { st += this._t("warns_after", { n: S.warn }); cls = "hot"; } }
    else st = S.dur > DAY ? this._t("closed_since_d", { wd: this._wd(S.since), d: fDay(S.since, lang), t: fTime(S.since, lang) }) : this._t("closed_since_t", { t: fTime(S.since, lang) });
    e.hsince.textContent = st;
    this._fix?.set(card._hass);
    e.hsince.className = `hsince ${cls}`;
    // large button
    const show = card._config.show_button !== false && !!S.next;
    e.act.classList.toggle("hide", !show);
    if (show) {
      e.act.style.setProperty("--b", S.next === "open" ? RGB.open : S.next === "close" ? RGB.closed : RGB.moving);
      const need = card._needHold(S.next);
      const k = `${S.next}${need}`;
      if (k !== this._bk) { this._bk = k; e.bi.innerHTML = ico(ACT_IC[S.next]); e.bl.textContent = this._t(`act_${S.next}`); }
      e.act.setAttribute("aria-label", `${this._t(`act_${S.next}`)} ${S.name}${need ? this._t("hold_suffix") : ""}`);
      if (!e.hhint.classList.contains("on")) e.hhint.textContent = S.latch ? this._t(need ? "hold_latch" : "tap_latch") : need ? this._t(`hold_${S.next}`) : S.next === "stop" ? this._t("tap_stop_it") : "";
      else e.hhint.textContent = this._t(`hold_m_${S.next === "open" ? "open" : "close"}`);
    } else e.hhint.textContent = S.unavail ? this._t("back_online") : "";
    // reload history when the state has changed
    const sig = S.st ? `${S.st.state}|${S.st.last_changed}` : "";
    if (this._sig && sig !== this._sig) { clearTimeout(this._relT); this._relT = setTimeout(() => this._load(true), 1500); }
    this._sig = sig;
  }

  setRange(k, first) {
    if (!RANGES[k]) k = "24h";
    if (k === this._r && !first) return;
    this._r = k;
    this._el.rgs.forEach((b) => { b.classList.toggle("on", b.dataset.r === k); b.setAttribute("aria-pressed", b.dataset.r === k); });
    if (!first) { const t = this._el.nav.offsetTop; if (this._el.scroll.scrollTop > t) this._el.scroll.scrollTo({ top: t, behavior: "smooth" }); }
    this._load();
  }
  async _load(quiet) {
    const tok = ++this._tok, card = this._card, p = this._el.panel, id = card._config.entity;
    if (!quiet) {
      p.classList.remove("enter");
      p.innerHTML = `<div class="card"><div class="skel s"></div></div><div class="card"><div class="skel"></div></div><div class="card"><div class="skel"></div></div>`; globalThis.__wowView.show(p, card._tl);
    }
    let out;
    try {
      const now = Date.now(), t0 = this._r === "7d" ? startOfDay(now) - 6 * DAY : now - 24 * HR;
      if (!card._hass.callWS) throw new Error("no websocket");
      const hid = card._histId;
      const rows = card._hass.states[hid] ? await fetchRows(card._hass, card._latch ? hid : id, t0, now) : [];
      if (tok !== this._tok || this._closing) return;
      out = card._latch ? this._buildLatch(pressesOf(rows, hid.split(".")[0], t0), t0, now) : this._build(rows, t0, now);
    } catch (e) {
      console.error("door-wow-card", e);
      out = { html: `<div class="card"><div class="empty">${this._t("hist_error")}</div><div style="margin-top:12px"><button class="btn retry">${ico("retry")}${this._t("retry")}</button></div></div>`, charts: [] };
    }
    if (tok !== this._tok || this._closing) return;
    p.innerHTML = out.html;
    p.querySelector(".retry")?.addEventListener("click", () => this._load());
    this._charts = out.charts;
    if (!quiet && card._config.animations !== false) { void p.offsetWidth; p.classList.add("enter"); }
    this._lw = p.clientWidth;
    this._mount();
  }
  _mount() { (this._charts || []).forEach((c) => { const h = this._el.panel.querySelector(c.sel); if (h) this._timeline(h, c.spec); }); }
  _box(title, body, extra = "") { return `<div class="card">${title ? `<h3>${title}${extra}</h3>` : ""}${body}</div>`; }

  _build(rows, t0, t1) {
    const card = this._card, lang = this.lang, tl = this.tl, T = (k, v) => this._t(k, v), D = (ms) => WI.dur(ms, tl), rg = T(`r_${this._r}_long`), S = card.state();
    const segs = segsOf(rows, t0, t1, (s) => card._cls(s));
    if (!segs.length) return { html: this._box("", `<div class="empty">${T("empty")}</div>`), charts: [] };
    const warn = num(card._config.warn_after) ?? 0;
    const st = statsOf(segs, t0), span = t1 - Math.max(t0, rows[0]?.t ?? t0);
    const when = (t) => (this._r === "24h" ? T("at_t", { t: fTime(t, lang) }) : T("on_wd_at", { wd: this._wd(t), t: fTime(t, lang) }));
    // summary sentence
    let ins;
    if (!st.count && !st.total) ins = T("ins_none", { r: rg });
    else {
      ins = T("ins_count", { r: rg, n: st.count, d: D(st.total) });
      if (st.longest && st.count > 1) ins += T("ins_longest", { w: when(st.longest.a), d: D(st.longest.b - st.longest.a) });
      const late = st.opens.filter((s) => warn > 0 && s.b - s.a > warn * MIN).length;
      if (late) ins += T("ins_late", { n: late, m: warn });
    }
    if (st.off > MIN) ins += T("ins_off", { d: D(st.off) });
    if (S.open && !S.unavail && !S.dir) ins += T("ins_now", { d: D(S.dur) });
    // timeline
    let days;
    if (this._r === "7d") { days = []; for (let i = 0; i < 7; i++) { const a = new Date(t0); a.setDate(a.getDate() + i); const b = new Date(a); b.setDate(b.getDate() + 1); days.push({ a: a.getTime(), b: b.getTime(), label: i === 6 ? this._t("today") : fWd(a, lang) }); } }
    else days = [{ a: t0, b: t1, label: "" }];
    const charts = [{ sel: ".tl", spec: { days, segs, warn, t1, week: this._r === "7d" } }];
    const leg = `<span class="leg"><span><b style="background:rgb(${RGB.open})"></b>${T("open")}</span>${warn > 0 ? `<span><b style="background:rgb(${RGB.alert})"></b>${T("more_than", { n: warn })}</span>` : ""}${st.off ? `<span><b style="background:rgba(${RGB.off},.55)"></b>${T("unavailable")}</span>` : ""}</span>`;
    // stats
    const stat = (l, v, s, c) => `<div class="st" style="--c:${c}"><div class="l">${l}</div><div class="v">${v}</div>${s ? `<div class="s">${s}</div>` : ""}</div>`;
    const stats = [
      stat(T("s_opens"), `${st.count}`, st.last ? T("s_last", { t: this._r === "24h" ? fTime(st.last.a, lang) : `${fWd(st.last.a, lang)} ${fTime(st.last.a, lang)}` }) : T("s_none"), RGB.open),
      stat(T("s_open_time"), D(st.total), T("s_pct", { n: Math.round((st.total / Math.max(span, 1)) * 100) }), st.total ? RGB.open : RGB.closed),
      st.count ? stat(T("s_avg"), D(st.total / Math.max(1, st.opens.length)), "", RGB.moving) : "",
      st.longest ? stat(T("s_longest"), D(st.longest.b - st.longest.a), this._r === "24h" ? fTime(st.longest.a, lang) : `${fWd(st.longest.a, lang)} ${fTime(st.longest.a, lang)}`, warn && st.longest.b - st.longest.a > warn * MIN ? RGB.alert : RGB.open) : "",
      st.off > MIN ? stat(T("unavailable"), D(st.off), "", RGB.off) : "",
    ].join("");
    // recent openings
    const evs = segs.filter((s) => s.k !== "closed" && (s.k === "open" || s.b - s.a > MIN)).slice(-12).reverse();
    const evH = evs.map((s) => {
      const live = s.b >= t1 - 2000, d = s.b - s.a;
      const c = s.k === "off" ? RGB.off : warn && d > warn * MIN ? RGB.alert : RGB.open;
      const day = this._r === "7d" || startOfDay(s.a) !== startOfDay(t1) ? `${fWd(s.a, lang)} ${fDay(s.a, lang)} · ` : "";
      const t = T(s.k === "off" ? "unavailable" : "open");
      const sub = `${day}${fTime(s.a, lang)}${live ? "" : ` – ${fTime(s.b, lang)}`}`;
      return `<div class="e" style="--c:${c}"><span class="d">${ico(s.k === "off" ? "off" : warn && d > warn * MIN ? "alert" : "open")}</span><span class="w">${t}<small>${sub}</small></span><span class="r${live ? " now" : ""}">${live ? T("now_d", { d: D(d) }) : D(d)}</span></div>`;
    }).join("");
    const html = this._box("", `<div class="ins">${ins}</div>`)
      + this._box(T(this._r === "7d" ? "each_day" : "timeline"), `<div class="chart tl"></div>`, leg)
      + this._box(T("summary"), `<div class="stats">${stats}</div>`)
      + (evH ? this._box(T("recent"), `<div class="ev">${evH}</div>`) : "");
    return { html, charts };
  }

  /* Latch mode: how many times and when the latch was released */
  _buildLatch(presses, t0, t1) {
    const lang = this.lang, T = (k, v) => this._t(k, v), rg = T(`r_${this._r}_long`), lt = this._card.state().lt || 5000;
    const n = presses.length, last = presses[n - 1];
    const ins = n
      ? T("ins_latch", { r: rg, n, w: this._r === "24h" || startOfDay(last) === startOfDay(t1) ? T("at_t", { t: fTime(last, lang) }) : T("on_wd_at", { wd: this._wd(last), t: fTime(last, lang) }) })
      : T("ins_latch_none", { r: rg });
    const segs = presses.map((t) => ({ a: t, b: Math.min(t + lt, t1), k: "open" }));
    let days;
    if (this._r === "7d") { days = []; for (let i = 0; i < 7; i++) { const a = new Date(t0); a.setDate(a.getDate() + i); const b = new Date(a); b.setDate(b.getDate() + 1); days.push({ a: a.getTime(), b: b.getTime(), label: i === 6 ? this._t("today") : fWd(a, lang) }); } }
    else days = [{ a: t0, b: t1, label: "" }];
    const charts = [{ sel: ".tl", spec: { days, segs, warn: 0, t1, week: this._r === "7d", latch: true } }];
    const leg = `<span class="leg"><span><b style="background:rgb(${RGB.open})"></b>${T("leg_opening")}</span></span>`;
    const byH = new Array(24).fill(0); presses.forEach((t) => byH[new Date(t).getHours()]++);
    const top = n ? byH.indexOf(Math.max(...byH)) : -1;
    const stat = (l, v, sb, c) => `<div class="st" style="--c:${c}"><div class="l">${l}</div><div class="v">${v}</div>${sb ? `<div class="s">${sb}</div>` : ""}</div>`;
    const stats = stat(T("s_opens"), `${n}`, this._r === "7d" ? T("per_day", { n: (n / 7).toLocaleString(lang, { maximumFractionDigits: 1 }) }) : "", RGB.open)
      + (last ? stat(T("s_last_one"), fTime(last, lang), this._r === "7d" ? `${fWd(last, lang)} ${fDay(last, lang)}` : WI.ago(t1 - last, this.tl), RGB.moving) : "")
      + (n > 2 && byH[top] > 1 ? stat(T("s_busiest"), `${top}–${top + 1} h`, T("times", { n: byH[top] }), RGB.closed) : "");
    const evH = presses.slice(-12).reverse().map((t) => {
      const day = this._r === "7d" || startOfDay(t) !== startOfDay(t1) ? `${fWd(t, lang)} ${fDay(t, lang)}` : T("today");
      return `<div class="e" style="--c:${RGB.open}"><span class="d">${ico("open")}</span><span class="w">${T("latch_open")}<small>${day}</small></span><span class="r">${fTime(t, lang)}</span></div>`;
    }).join("");
    const html = this._box("", `<div class="ins">${ins}</div>`)
      + this._box(T(this._r === "7d" ? "each_day" : "timeline"), `<div class="chart tl"></div>`, leg)
      + this._box(T("summary"), `<div class="stats">${stats}</div>`)
      + (evH ? this._box(T("recent"), `<div class="ev">${evH}</div>`) : "");
    return { html, charts };
  }

  /* ===== timeline (one row for 24 h, seven rows for the week) ===== */
  _timeline(host, spec) {
    const W = host.clientWidth;
    if (W < 80) return;
    const INK = this.ink, lang = this.lang, week = spec.week;
    const padL = week ? 40 : 4, padR = 4, rowH = week ? 20 : 46, gap = week ? 9 : 0, top = 6, bottom = 22;
    const n = spec.days.length, H = top + n * rowH + (n - 1) * gap + bottom, plotW = W - padL - padR;
    const hatch = `hz${this._uid}`;
    let s = `<defs><pattern id="${hatch}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="rgba(${RGB.off},.15)"/><line x1="0" y1="0" x2="0" y2="5" stroke="rgba(${RGB.off},.7)" stroke-width="1.6"/></pattern></defs>`;
    const rows = spec.days.map((d, i) => ({ ...d, y: top + i * (rowH + gap), X: (t) => padL + ((t - d.a) / (d.b - d.a)) * plotW }));
    rows.forEach((r, i) => {
      s += `<rect x="${padL}" y="${r.y}" width="${f1(plotW)}" height="${rowH}" rx="${week ? 5 : 9}" fill="rgba(${RGB.closed},${this._lt ? 0.16 : 0.12})"/>`;
      if (r.b > spec.t1) { const x = r.X(spec.t1); s += `<rect x="${f1(x)}" y="${r.y}" width="${f1(padL + plotW - x)}" height="${rowH}" fill="${this._lt ? "#f3f5f9" : "#101218"}" opacity=".85"/><line x1="${f1(x)}" x2="${f1(x)}" y1="${r.y - 2}" y2="${r.y + rowH + 2}" stroke="rgba(${INK},.5)"/>`; }
      if (week) s += `<text class="dl" x="0" y="${f1(r.y + rowH / 2 + 4)}">${r.label}</text>`;
      spec.segs.forEach((g) => {
        if (g.k === "closed" || g.b <= r.a || g.a >= r.b) return;
        const a = Math.max(g.a, r.a), b = Math.min(g.b, r.b), x0 = r.X(a), x1 = r.X(b), w = Math.max(spec.latch ? 2.6 : 1.6, x1 - x0);
        const dl = `style="animation-delay:${(i * 0.05).toFixed(2)}s"`;
        if (g.k === "off") { s += `<rect class="seg" ${dl} x="${f1(x0)}" y="${r.y}" width="${f1(w)}" height="${rowH}" fill="url(#${hatch})"/>`; return; }
        s += `<rect class="seg" ${dl} x="${f1(x0)}" y="${r.y}" width="${f1(w)}" height="${rowH}" rx="1.5" fill="rgb(${RGB.open})"/>`;
        if (spec.warn > 0 && g.b - g.a > spec.warn * MIN) {
          const wa = Math.max(g.a + spec.warn * MIN, r.a);
          if (wa < b) s += `<rect class="seg" ${dl} x="${f1(r.X(wa))}" y="${r.y}" width="${f1(Math.max(1.6, x1 - r.X(wa)))}" height="${rowH}" rx="1.5" fill="rgb(${RGB.alert})"/>`;
        }
      });
    });
    // hour axis
    const yb = H - 6, r0 = rows[0];
    if (week) [0, 6, 12, 18, 24].forEach((hh) => { const x = padL + (hh / 24) * plotW; s += `<text class="ax" x="${f1(x)}" y="${yb}" text-anchor="${hh === 0 ? "start" : hh === 24 ? "end" : "middle"}">${WI.hour(hh, lang)}</text>`; });
    else {
      const step = 3 * HR, d0 = new Date(r0.a); d0.setMinutes(0, 0, 0);
      let t = d0.getTime() + HR;
      while (new Date(t).getHours() % 3) t += HR;
      for (; t < r0.b - 30 * MIN; t += step) { const hh = new Date(t).getHours(), x = r0.X(t); if (x < padL + 12 || x > W - 52) continue; s += `<line x1="${f1(x)}" x2="${f1(x)}" y1="${r0.y + rowH}" y2="${r0.y + rowH + 4}" stroke="rgba(${INK},.3)"/><text class="ax" x="${f1(x)}" y="${yb}" text-anchor="middle">${hh === 0 ? fWd(t, lang) : WI.hour(t, lang)}</text>`; }
      s += `<text class="ax" x="${W - padR}" y="${yb}" text-anchor="end">${this._t("now")}</text>`;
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
      if (t > spec.t1) h = `<b>${fTime(t, lang)}</b> · ${this._t("not_yet")}`;
      else {
        const g = spec.segs.find((q) => t >= q.a && t < q.b);
        const k = g ? g.k : "closed", c = k === "off" ? RGB.off : k === "open" ? (spec.warn && g.b - g.a > spec.warn * MIN ? RGB.alert : RGB.open) : RGB.closed;
        const lab = this._t(spec.latch ? (k === "open" ? "latch_open" : "no_opens") : k === "off" ? "unavailable" : k);
        const rng = !g ? "" : spec.latch ? ` ${this._t("at_t", { t: fTime(g.a, lang) })}` : ` · ${fTime(g.a, lang)}–${g.b >= spec.t1 - 2000 ? this._t("now") : fTime(g.b, lang)} (${WI.dur(g.b - g.a, this.tl)})`;
        h = `<b>${week ? `${fWd(t, lang)} ` : ""}${fTime(t, lang)}</b><i style="background:rgb(${c})"></i>${lab}${rng}`;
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

/* =====================================================================
 * Visual editor
 * ===================================================================== */
const S_SEL = (opts) => ({ select: { mode: "dropdown", options: opts.map(([value, label]) => ({ value, label })) } });
const DOMS = ["binary_sensor", "cover", "switch", "button", "input_button", "script", "lock"];
/* Editor form, in the editor's language */
const dSchema = (lg) => {
  const O = (k) => T(lg, k);
  return [
    { name: "entity", required: true, selector: { entity: { domain: DOMS } } },
    { name: "mode", selector: S_SEL([["auto", O("o_auto")], ["sensor", O("o_mode_sensor")], ["latch", O("o_mode_latch")]]) },
    { name: "name", selector: { text: {} } },
    { name: "control_entity", selector: { entity: { domain: ["cover", "switch", "button", "input_button", "script", "input_boolean", "lock", "automation"] } } },
    { type: "grid", name: "", flatten: true, schema: [
      { name: "tap_action", selector: S_SEL([["toggle", O("o_toggle")], ["fullscreen", O("o_fullscreen")], ["more-info", O("o_more_info")], ["none", O("o_none")]]) },
      { name: "double_tap_action", selector: S_SEL([["fullscreen", O("o_fullscreen")], ["more-info", O("o_more_info")], ["none", O("o_none")]]) },
    ] },
    { type: "grid", name: "", flatten: true, schema: [
      { name: "layout", selector: S_SEL([["auto", O("o_auto_size")], ["compact", O("o_compact")], ["tile", O("o_tile")], ["row", O("o_row")], ["wide", O("o_wide")]]) },
      { name: "confirm", selector: S_SEL([["open", O("o_confirm_open")], ["always", O("o_confirm_always")], ["never", O("o_confirm_never")]]) },
    ] },
    { name: "warn_after", selector: { number: { min: 0, max: 240, step: 1, mode: "box", unit_of_measurement: "min" } } },
    { type: "expandable", name: "", flatten: true, title: O("advanced"), schema: [
      { name: "invert", selector: { boolean: {} } },
      { name: "latch_time", selector: { number: { min: 1, max: 60, step: 1, mode: "box", unit_of_measurement: "s" } } },
      { name: "travel_time", selector: { number: { min: 2, max: 120, step: 1, mode: "box", unit_of_measurement: "s" } } },
      { name: "pulse_mode", selector: S_SEL([["stop_opening", O("o_pulse_stop_opening")], ["reverse", O("o_pulse_reverse")], ["stop", O("o_pulse_stop")]]) },
      { name: "show_button", selector: { boolean: {} } },
      { name: "default_range", selector: S_SEL(Object.keys(RANGES).map((k) => [k, O(`r_${k}`)])) },
      { name: "theme", selector: S_SEL([["auto", O("o_auto_theme")], ["light", O("o_light")], ["dark", O("o_dark")]]) },
      { name: "language", selector: S_SEL([["auto", O("o_auto_lang")], ...["en", "es", "ca"].map((l) => [l, WI.NAMES[l]])]) },
      { name: "animations", selector: globalThis.__wowSettings.animSel(lg) },
    ] },
  ];
};
const ED_CSS = `
:host{display:block;margin-bottom:16px}
.tl{font-size:14px;font-weight:500;color:var(--primary-text-color);margin:2px 0 10px;display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.tl small{font-size:12px;font-weight:400;color:var(--secondary-text-color)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:8px;--rgb:${RGB.open}}
.o{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 4px 7px;border-radius:12px;border:1px solid var(--divider-color,rgba(127,127,127,.25));background:var(--card-background-color,transparent);color:var(--primary-text-color);font-size:12.5px;font-weight:500;transition:border-color .2s,background .2s,transform .15s;-webkit-tap-highlight-color:transparent}
.o:hover{border-color:var(--primary-color)}
.o:active{transform:scale(.96)}
.o:focus-visible{box-shadow:0 0 0 2px var(--primary-color)}
.o .pv{width:48px;height:48px}
.o:hover svg.door,.o:focus-visible svg.door{--dp:1}
.o.on{border-color:var(--primary-color);background:color-mix(in srgb,var(--primary-color) 12%,transparent);box-shadow:inset 0 0 0 1px var(--primary-color)}
.o small{font-size:10.5px;font-weight:400;color:var(--secondary-text-color);margin-top:-3px}
.desc{font-size:12px;color:var(--secondary-text-color);margin-top:8px;min-height:16px}
${DOOR_CSS}${INK_CSS}`;

const LATCH_HIDE = ["warn_after", "invert", "travel_time", "pulse_mode"];
const schemaFor = (latch, lg) => {
  const sc = dSchema(lg);
  return latch
    ? sc.filter((x) => !LATCH_HIDE.includes(x.name)).map((x) => (x.schema ? { ...x, schema: x.schema.filter((y) => !LATCH_HIDE.includes(y.name)).map((y) => (y.name === "confirm" ? { ...y, selector: S_SEL([["open", T(lg, "o_yes_open")], ["never", T(lg, "o_no")]]) } : y)) } : x))
    : sc.map((x) => (x.schema ? { ...x, schema: x.schema.filter((y) => y.name !== "latch_time") } : x));
};
const ED_DEF = { language: "auto", mode: "auto", latch_time: 5, layout: "auto", confirm: "open", warn_after: 10, travel_time: 15, pulse_mode: "stop_opening", show_button: true, animations: "auto", default_range: "24h", tap_action: "toggle", double_tap_action: "fullscreen", theme: "auto", invert: false };
class DoorWowEditor extends HTMLElement {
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
    const lg = WI.lang(this._hass, this._config);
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
      this._grid.addEventListener("click", (e) => { const b = e.target.closest(".o"); if (b) this._emit({ ...this._config, door_type: b.dataset.t === "auto" ? undefined : b.dataset.t }); });
      this.appendChild(this._pick);
    }
    const dark = isDark(this._hass, {});
    const guess = guessType(this._hass.states[this._config.entity], this._config.entity, this._config.name);
    const sel = normType(this._config.door_type) || "auto";
    const key = `${sel}|${guess}|${dark}|${lg}`;
    if (key !== this._pk) {
      this._pk = key;
      this._tt.textContent = T(lg, "door_type");
      this._tth.textContent = T(lg, "door_type_hint");
      this._grid.setAttribute("aria-label", T(lg, "door_type"));
      this._grid.className = `grid ${dark ? "dk" : "lt"}`;
      const opts = [["auto", { label: "Auto", hint: T(lg, "auto_hint", { t: typeLabel(lg, guess).toLowerCase() }) }], ...TYPES.map((k) => [k, { label: typeLabel(lg, k), hint: T(lg, `th_${k}`) }])];
      this._grid.innerHTML = opts.map(([k, v], i) => `<button class="o${k === sel ? " on" : ""}" role="radio" aria-checked="${k === sel}" data-t="${k}" title="${v.hint}"><span class="pv">${doorSvg(k === "auto" ? guess : k, `e${i}`)}</span>${v.label}${k === "auto" ? `<small>${typeLabel(lg, guess)}</small>` : ""}</button>`).join("");
      this._desc.textContent = opts.find(([k]) => k === sel)[1].hint;
    }
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => { const k = `l_${s.name}`, v = T(WI.lang(this._hass, this._config), k); return v === k ? s.name : v; };
      this._form.computeHelper = (s) => { const k = `h_${s.name}`, v = T(WI.lang(this._hass, this._config), k); return v === k ? undefined : v; };
      this._form.addEventListener("value-changed", (ev) => { ev.stopPropagation(); this._emit({ ...ev.detail.value }); });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    const m = this._config.mode, latch = m === "latch" || (m !== "sensor" && /^(switch|button|input_button|script|lock)\./.test(this._config.entity || ""));
    globalThis.__wowDevice.form(this._form, schemaFor(latch, lg), lg);
    this._form.data = globalThis.__wowSettings.edIn({ ...ED_DEF, ...this._config });
    globalThis.__wowSettings.edLink(this); // «WOW Cards settings» at the top of every editor
  }
}

if (!customElements.get("door-wow-editor")) customElements.define("door-wow-editor", DoorWowEditor);
if (!customElements.get("door-wow-dialog")) customElements.define("door-wow-dialog", DoorWowDialog);
if (!customElements.get("door-wow-card")) {
  globalThis.__wowDevice.card(DoorWowCard); // a format per device
  customElements.define("door-wow-card", DoorWowCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "door-wow-card", name: "Door WOW Card", description: T(WI.haLang(), "card_desc"), preview: true });
  console.info(`%c DOOR-WOW-CARD %c v${DWC_VERSION} `, "background:#34D399;color:#0b0d12;border-radius:3px 0 0 3px;padding:2px 4px", "background:#FB923C;color:#0b0d12;border-radius:0 3px 3px 0;padding:2px 4px");
}
})();