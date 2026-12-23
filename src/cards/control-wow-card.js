/*
 * Control WOW Card for Home Assistant
 *   custom:control-wow-card     switches, buttons, scripts, scenes and timers in a single list
 *   custom:control-wow-button   a single control filling the card: large button, row or wide
 *                               (adapts to the card size)
 *
 * Timers count down live: the whole row acts as the progress bar. They turn amber in the
 * last minute, red in the last 10 seconds, and the row signals when it reaches zero.
 * Tap runs the primary action (toggle, press, start/pause); double tap or right click
 * opens a detail dialog with history and stats; long press opens HA's more-info dialog.
 * Rows that look safety-related (alarm, police, fire, leak...) require a press-and-hold,
 * configurable per row with confirm.
 *
 * type: custom:control-wow-card
 * title: Alarm
 * entities:
 *   - input_boolean.alarm_triggered
 *   - input_button.alarm_lights_off
 *   - script.reset_speaker_volume
 *   - entity: timer.alarm_first_warning
 *     duration: "0:05:00"
 */
(() => {
const CWC_VERSION = "1.2.0";
const WI = globalThis.__wowI18n; // from wow-core.js (deps: ["core"])
const WA = globalThis.__wowA11y; // from wow-core.js: accessible names and descriptions
const LAYS = ["button", "row", "wide"];

const MIN = 60e3, HR = 3600e3, DAY = 864e5, HOLD_MS = 700, LONG_MS = 550, PEND_MS = 8000;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pad = (n) => String(n).padStart(2, "0");
const vibrate = (p) => { try { navigator.vibrate?.(p); } catch (e) { /* vibration unsupported */ } };
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fTime = (t, lang) => WI.time(t, lang);
const fWd = (t, lang) => new Date(t).toLocaleDateString(lang, { weekday: "long" });
/* ---------- UI strings (en · es · ca); shared ones live in wow-core.js ---------- */
const C_I18N = {
  en: {
    yday: "yesterday", and: "{a} and {b}",
    w_light_on: "On", w_light_off: "Off", w_fan_on: "On", w_fan_off: "Off", w_switch_on: "On", w_switch_off: "Off",
    w_automation_on: "Enabled", w_automation_off: "Disabled", w_siren_on: "Sounding", w_siren_off: "Silent", w_def_on: "On", w_def_off: "Off",
    v_on_l: "turn on", v_on: "activate", v_off_l: "turn off", v_off: "deactivate", v_run: "run", v_confirm: "confirm",
    v_start: "start", v_pause: "pause", v_stop: "stop", v_cancel: "cancel",
    empty: "Add switches, buttons or timers from the editor.", cancel_timer: "Cancel timer", cancel: "Cancel",
    hold_to: "Hold to {v}", tap_to: "Tap to {v}", tap_details: "Tap to see details",
    det_stats: "double tap or right click: stats", det_info: "double tap or right click: details",
    aria_enter: ". Enter: {v}", aria_del: ". Delete: cancel the timer", aria_shift: ". Shift + Enter: stats", aria_slide: ". Left and right arrows: {v}", sl_fan: "speed", sl_hum: "target humidity",
    osc: "oscillating", target_h: "target {v} %", now_h: "now {v} %", drying: "drying", humidifying: "humidifying",
    send_fail: "Couldn't send it. Try again.", no_change: "It hasn't changed. Check the device.", no_reply: "No response. Try again.",
    missing: "Can't find {id}", one_moment: "One moment…", since_t: "since {t}",
    activate: "Activate", press: "Press", sending: "Sending…", done: "Done", scene_on: "Scene activated", pressed_now: "Pressed just now",
    never_act: "Not activated yet", never_press: "Not pressed yet", act_ago: "Activated {ago}", press_ago: "Pressed {ago}",
    stop: "Stop", run: "Run", running_d: "Running…", finished_now: "Finished just now", never_run: "Not run yet", last_run: "Last run {ago}",
    ends_at: "Ends at {t}", paused_left: "Paused · {d} left", reached_zero: "Reached zero!", cancelled: "Cancelled", ready_d: "Ready · {d}", idle: "Idle",
    rings_at: "Goes off at {t}", rings_on: "Goes off on {wd} at {t}", no_cd: "No countdown", ended_ago: "Ended {ago}", changed_ago: "Changed {ago}",
    left: "Left", running: "Running", n_running: "{n} running",
    c_blue: "Blue", c_green: "Green", c_yellow: "Yellow", c_amber: "Orange", c_red: "Red", c_pink: "Pink", c_teal: "Turquoise",
    o_conf_auto: "Automatic (alarms and warnings)", o_never: "Never", o_conf_on: "To turn on or start", o_always: "Always",
    o_dbl_full: "Stats panel", o_dbl_none: "Nothing (taps respond instantly)",
    l_title: "Title (optional)", l_entity: "Entity", l_icon: "Icon", l_color: "Colour", l_confirm: "Hold to confirm",
    l_duration: "Duration when started from here", l_double_tap_action: "Double tap and right click", l_default_range: "History when the panel opens",
    h_confirm: "Prevents turning it on with an accidental tap. “Automatic” asks for it on alarms, police, fire, leaks…",
    h_duration: "Empty: the duration set in the timer.", h_title: "With a title, the time left on the next timer is shown at the top.",
    h_double_tap_action: "A long press always opens Home Assistant's more info.",
    k_toggle: "Switch", k_button: "Button", k_script: "Script", k_timer: "Timer", k_countdown: "Countdown", k_info: "Read only",
    not_found_s: " · not found", hold_s: " · hold to turn on",
    controls: "Controls", controls_hint: "Tap one to customise it", add: "Add a switch, button or timer",
    none: "No controls yet. Add the first one below: a switch, a button, a script or a timer.",
    up: "Move up", down: "Move down", remove: "Remove", appearance: "Appearance", what_controls: "What it controls",
    lay_auto: "Auto", lay_auto_d: "Adapts to the size you give it", lay_button: "Button", lay_button_d: "Large icon and name. The whole card is the button",
    lay_row: "Row", lay_row_d: "One line, for lists and narrow gaps", lay_wide: "Wide", lay_wide_d: "Large and horizontal, full width",
    err_entities: "Set \"entities\": switches, buttons or timers", err_entity: "Set \"entity\": a switch, button, script or timer",
    ready_start: "ready to start", of_total: "of {t}", not_found: "Not found", paused: "Paused", stopped: "Stopped",
    pause_b: "Pause", resume: "Resume", start_b: "Start", hold_p: " (hold)",
    back_online: "You'll be able to use it from here once the connection is back.", last_change: "Last change {t}",
    no_hist: "No history yet. As soon as you use it, you'll see here when and how much.", off_txt: " It was offline for {d}.",
    times: { one: "{n} time", other: "{n} times" },
    p_on_l: "turned on", p_on: "activated", p_run: "run", p_act: "activated", p_press: "pressed", on_run: "running",
    ins_none: "In {rg} it hasn't been {p} once.", ins_script: "In {rg} it has run <b>{x}</b>", ins_avg: " and on average it takes <b>{d}</b>.",
    ins_toggle: "In {rg} it has been {p} <b>{x}</b> and has been {on} for <b>{d}</b> in total.",
    ins_long_day: " The longest started on {wd} at {t} and lasted {d}.", ins_long: " The longest started at {t} and lasted {d}.",
    ins_now: " It has been {on} for {d} now.",
    s_runs: "Runs", s_times: "Times", last_f: "last {w}", none_f: "none", s_runtime: "Running time", s_time_on: "Time {on}", pct_time: "{p} % of the time",
    s_avg_dur: "Average duration", s_avg_each: "Average each time", s_longest: "Longest", ran: "Ran", now_d: "now · {d}",
    summary: "Summary", last_runs: "Latest runs", last_times: "Latest times",
    u_press1: "press", u_pressN: "presses", u_act1: "activation", u_actN: "activations", u_start1: "start", u_startN: "starts", none_of: "no {u}",
    ins_btn: "In {rg} it has been {p} <b>{x}</b>.", ins_btn_none: "In {rg} it hasn't been {p} once.", habit: " It's usually used around <b>{t}</b>.",
    per_day: "{n} a day", s_last: "Last", s_habit: "Usual time", ev_act: "Activated", ev_press: "Pressed", per_day_b: "Per day", per_hour: "Per hour",
    ins_tmr: "In {rg} it has been started <b>{x}</b>", ins_tmr_none: "In {rg} it hasn't been started once.",
    reached_n: { one: "{n} reached zero", other: "{n} reached zero" }, cancelled_n: { one: "{n} was cancelled", other: "{n} were cancelled" },
    s_started: "Started", last_m: "last {w}", never_f: "never", s_reached: "Reached zero", from_before: "From earlier",
    starts_day: "Starts per day", starts_hour: "Starts per hour",
    no_changes: "In {rg} it hasn't changed.", sched: "Scheduled for {t}", ins_ch: "In {rg} it has changed <b>{x}</b>.", changes: "Changes", tl_off: "Off",
    card_desc: "Switches, buttons, scripts and timers that drain live down to zero.",
    btn_desc: "A single switch, button, script or timer at full size: large button, row or wide.",
  },
  es: {
    yday: "ayer", and: "{a} y {b}",
    w_light_on: "Encendida", w_light_off: "Apagada", w_fan_on: "Encendido", w_fan_off: "Apagado", w_switch_on: "Encendido", w_switch_off: "Apagado",
    w_automation_on: "Activada", w_automation_off: "Desactivada", w_siren_on: "Sonando", w_siren_off: "En silencio", w_def_on: "Activado", w_def_off: "Desactivado",
    v_on_l: "encender", v_on: "activar", v_off_l: "apagar", v_off: "desactivar", v_run: "ejecutar", v_confirm: "confirmar",
    v_start: "iniciar", v_pause: "pausar", v_stop: "parar", v_cancel: "cancelar",
    empty: "Añade interruptores, botones o temporizadores desde el editor.", cancel_timer: "Cancelar temporizador", cancel: "Cancelar",
    hold_to: "Mantén pulsado para {v}", tap_to: "Toca para {v}", tap_details: "Toca para ver detalles",
    det_stats: "doble toque o clic derecho: estadísticas", det_info: "doble toque o clic derecho: detalles",
    aria_enter: ". Intro: {v}", aria_del: ". Supr: cancelar el temporizador", aria_shift: ". Mayúsculas + Intro: estadísticas", aria_slide: ". Flechas izquierda y derecha: {v}", sl_fan: "velocidad", sl_hum: "humedad objetivo",
    osc: "oscila", target_h: "objetivo {v} %", now_h: "ahora {v} %", drying: "secando", humidifying: "humidificando",
    send_fail: "No se ha podido enviar. Inténtalo de nuevo.", no_change: "No ha cambiado. Revisa el dispositivo.", no_reply: "No ha respondido. Inténtalo de nuevo.",
    missing: "No encuentro {id}", one_moment: "Un momento…", since_t: "desde las {t}",
    activate: "Activar", press: "Pulsar", sending: "Enviando…", done: "Hecho", scene_on: "Escena activada", pressed_now: "Pulsado ahora mismo",
    never_act: "Sin activar todavía", never_press: "Sin pulsar todavía", act_ago: "Activada {ago}", press_ago: "Pulsado {ago}",
    stop: "Parar", run: "Ejecutar", running_d: "En marcha…", finished_now: "Terminado ahora mismo", never_run: "Sin ejecutar todavía", last_run: "Última vez {ago}",
    ends_at: "Termina a las {t}", paused_left: "En pausa · quedan {d}", reached_zero: "¡Ha llegado a cero!", cancelled: "Cancelado", ready_d: "Listo · {d}", idle: "Inactivo",
    rings_at: "Suena a las {t}", rings_on: "Suena el {wd} a las {t}", no_cd: "Sin cuenta atrás", ended_ago: "Terminó {ago}", changed_ago: "Cambió {ago}",
    left: "Queda", running: "En marcha", n_running: "{n} en marcha",
    c_blue: "Azul", c_green: "Verde", c_yellow: "Amarillo", c_amber: "Naranja", c_red: "Rojo", c_pink: "Rosa", c_teal: "Turquesa",
    o_conf_auto: "Automático (alarmas y avisos)", o_never: "Nunca", o_conf_on: "Para activar o iniciar", o_always: "Siempre",
    o_dbl_full: "Panel con estadísticas", o_dbl_none: "Nada (el toque responde al instante)",
    l_title: "Título (opcional)", l_entity: "Entidad", l_icon: "Icono", l_color: "Color", l_confirm: "Mantener pulsado para confirmar",
    l_duration: "Duración al iniciar desde aquí", l_double_tap_action: "Doble toque y clic derecho", l_default_range: "Historial al abrir el panel",
    h_confirm: "Evita activarlo con un toque sin querer. «Automático» lo pide en alarmas, policía, fuego, fugas…",
    h_duration: "Vacío: la duración configurada en el temporizador.", h_title: "Con título verás arriba cuánto queda al temporizador más próximo.",
    h_double_tap_action: "Mantener pulsado abre siempre la información de Home Assistant.",
    k_toggle: "Interruptor", k_button: "Botón", k_script: "Script", k_timer: "Temporizador", k_countdown: "Cuenta atrás", k_info: "Solo lectura",
    not_found_s: " · no encontrada", hold_s: " · mantener para activar",
    controls: "Controles", controls_hint: "Toca uno para personalizarlo", add: "Añadir interruptor, botón o temporizador",
    none: "Todavía no hay controles. Añade el primero aquí debajo: un interruptor, un botón, un script o un temporizador.",
    up: "Subir", down: "Bajar", remove: "Quitar", appearance: "Apariencia", what_controls: "Qué controla",
    lay_auto: "Auto", lay_auto_d: "Se adapta al tamaño que le des", lay_button: "Botón", lay_button_d: "Icono grande y nombre. Toda la tarjeta es el botón",
    lay_row: "Fila", lay_row_d: "Una línea, para listas y huecos estrechos", lay_wide: "Ancho", lay_wide_d: "Grande y horizontal, a todo lo ancho",
    err_entities: "Indica \"entities\": interruptores, botones o temporizadores", err_entity: "Indica \"entity\": un interruptor, botón, script o temporizador",
    ready_start: "listo para empezar", of_total: "de {t}", not_found: "No encontrada", paused: "En pausa", stopped: "Parado",
    pause_b: "Pausar", resume: "Reanudar", start_b: "Iniciar", hold_p: " (mantén pulsado)",
    back_online: "Cuando vuelva la conexión podrás usarlo desde aquí.", last_change: "Último cambio {t}",
    no_hist: "Todavía no hay historial. En cuanto lo uses, verás aquí cuándo y cuánto.", off_txt: " Estuvo sin conexión {d}.",
    times: { one: "{n} vez", other: "{n} veces" },
    p_on_l: "encendido", p_on: "activado", p_run: "ejecutado", p_act: "activado", p_press: "pulsado", on_run: "en marcha",
    ins_none: "En {rg} no se ha {p} ni una vez.", ins_script: "En {rg} se ha ejecutado <b>{x}</b>", ins_avg: " y de media tarda <b>{d}</b>.",
    ins_toggle: "En {rg} se ha {p} <b>{x}</b> y ha estado {on} <b>{d}</b> en total.",
    ins_long_day: " La vez más larga empezó el {wd} a las {t} y duró {d}.", ins_long: " La vez más larga empezó a las {t} y duró {d}.",
    ins_now: " Ahora lleva {on} {d}.",
    s_runs: "Ejecuciones", s_times: "Veces", last_f: "última {w}", none_f: "ninguna", s_runtime: "Tiempo en marcha", s_time_on: "Tiempo {on}", pct_time: "{p} % del tiempo",
    s_avg_dur: "Duración media", s_avg_each: "Media por vez", s_longest: "La más larga", ran: "Ejecutado", now_d: "ahora · {d}",
    summary: "Resumen", last_runs: "Últimas ejecuciones", last_times: "Últimas veces",
    u_press1: "pulsación", u_pressN: "pulsaciones", u_act1: "activación", u_actN: "activaciones", u_start1: "inicio", u_startN: "inicios", none_of: "sin {u}",
    ins_btn: "En {rg} se ha {p} <b>{x}</b>.", ins_btn_none: "En {rg} no se ha {p} ninguna vez.", habit: " Suele usarse sobre las <b>{t}</b>.",
    per_day: "{n} al día", s_last: "La última", s_habit: "Hora habitual", ev_act: "Activada", ev_press: "Pulsado", per_day_b: "Por día", per_hour: "Por hora",
    ins_tmr: "En {rg} se ha iniciado <b>{x}</b>", ins_tmr_none: "En {rg} no se ha iniciado ninguna vez.",
    reached_n: { one: "{n} llegó a cero", other: "{n} llegaron a cero" }, cancelled_n: { one: "{n} se canceló", other: "{n} se cancelaron" },
    s_started: "Iniciado", last_m: "último {w}", never_f: "ninguna vez", s_reached: "Llegó a cero", from_before: "Desde antes",
    starts_day: "Inicios por día", starts_hour: "Inicios por hora",
    no_changes: "En {rg} no ha cambiado.", sched: "Programado para las {t}", ins_ch: "En {rg} ha cambiado <b>{x}</b>.", changes: "Cambios", tl_off: "Apagado",
    card_desc: "Interruptores, botones, scripts y temporizadores que se vacían en directo hasta llegar a cero.",
    btn_desc: "Un interruptor, botón, script o temporizador a tamaño completo: botón grande, fila o ancho.",
  },
  ca: {
    yday: "ahir", and: "{a} i {b}",
    w_light_on: "Encesa", w_light_off: "Apagada", w_fan_on: "Encès", w_fan_off: "Apagat", w_switch_on: "Encès", w_switch_off: "Apagat",
    w_automation_on: "Activada", w_automation_off: "Desactivada", w_siren_on: "Sonant", w_siren_off: "En silenci", w_def_on: "Activat", w_def_off: "Desactivat",
    v_on_l: "encendre", v_on: "activar", v_off_l: "apagar", v_off: "desactivar", v_run: "executar", v_confirm: "confirmar",
    v_start: "iniciar", v_pause: "posar en pausa", v_stop: "aturar", v_cancel: "cancel·lar",
    empty: "Afegeix interruptors, botons o temporitzadors des de l'editor.", cancel_timer: "Cancel·la el temporitzador", cancel: "Cancel·la",
    hold_to: "Mantén premut per {v}", tap_to: "Toca per {v}", tap_details: "Toca per veure'n els detalls",
    det_stats: "doble toc o clic dret: estadístiques", det_info: "doble toc o clic dret: detalls",
    aria_enter: ". Retorn: {v}", aria_del: ". Supr: cancel·la el temporitzador", aria_shift: ". Majúscules + Retorn: estadístiques", aria_slide: ". Fletxes esquerra i dreta: {v}", sl_fan: "velocitat", sl_hum: "humitat objectiu",
    osc: "oscil·la", target_h: "objectiu {v} %", now_h: "ara {v} %", drying: "assecant", humidifying: "humidificant",
    send_fail: "No s'ha pogut enviar. Torna-ho a provar.", no_change: "No ha canviat. Revisa el dispositiu.", no_reply: "No ha respost. Torna-ho a provar.",
    missing: "No trobo {id}", one_moment: "Un moment…", since_t: "des de les {t}",
    activate: "Activa", press: "Prem", sending: "Enviant…", done: "Fet", scene_on: "Escena activada", pressed_now: "Premut ara mateix",
    never_act: "Encara sense activar", never_press: "Encara sense prémer", act_ago: "Activada {ago}", press_ago: "Premut {ago}",
    stop: "Atura", run: "Executa", running_d: "En marxa…", finished_now: "Acabat ara mateix", never_run: "Encara sense executar", last_run: "Última vegada {ago}",
    ends_at: "Acaba a les {t}", paused_left: "En pausa · en queden {d}", reached_zero: "Ha arribat a zero!", cancelled: "Cancel·lat", ready_d: "A punt · {d}", idle: "Inactiu",
    rings_at: "Sona a les {t}", rings_on: "Sona el {wd} a les {t}", no_cd: "Sense compte enrere", ended_ago: "Va acabar {ago}", changed_ago: "Ha canviat {ago}",
    left: "Queda", running: "En marxa", n_running: "{n} en marxa",
    c_blue: "Blau", c_green: "Verd", c_yellow: "Groc", c_amber: "Taronja", c_red: "Vermell", c_pink: "Rosa", c_teal: "Turquesa",
    o_conf_auto: "Automàtic (alarmes i avisos)", o_never: "Mai", o_conf_on: "Per activar o iniciar", o_always: "Sempre",
    o_dbl_full: "Tauler amb estadístiques", o_dbl_none: "Res (el toc respon a l'instant)",
    l_title: "Títol (opcional)", l_entity: "Entitat", l_icon: "Icona", l_color: "Color", l_confirm: "Mantenir premut per confirmar",
    l_duration: "Durada en iniciar des d'aquí", l_double_tap_action: "Doble toc i clic dret", l_default_range: "Historial en obrir el tauler",
    h_confirm: "Evita activar-lo amb un toc sense voler. «Automàtic» ho demana en alarmes, policia, foc, fuites…",
    h_duration: "Buit: la durada configurada al temporitzador.", h_title: "Amb títol veuràs a dalt quant li queda al temporitzador més proper.",
    h_double_tap_action: "Mantenir premut obre sempre la informació de Home Assistant.",
    k_toggle: "Interruptor", k_button: "Botó", k_script: "Script", k_timer: "Temporitzador", k_countdown: "Compte enrere", k_info: "Només lectura",
    not_found_s: " · no trobada", hold_s: " · mantenir per activar",
    controls: "Controls", controls_hint: "Toca'n un per personalitzar-lo", add: "Afegeix un interruptor, botó o temporitzador",
    none: "Encara no hi ha controls. Afegeix el primer aquí sota: un interruptor, un botó, un script o un temporitzador.",
    up: "Puja", down: "Baixa", remove: "Treu", appearance: "Aparença", what_controls: "Què controla",
    lay_auto: "Auto", lay_auto_d: "S'adapta a la mida que li donis", lay_button: "Botó", lay_button_d: "Icona gran i nom. Tota la targeta és el botó",
    lay_row: "Fila", lay_row_d: "Una línia, per a llistes i espais estrets", lay_wide: "Ample", lay_wide_d: "Gran i horitzontal, a tota l'amplada",
    err_entities: "Indica \"entities\": interruptors, botons o temporitzadors", err_entity: "Indica \"entity\": un interruptor, botó, script o temporitzador",
    ready_start: "a punt per començar", of_total: "de {t}", not_found: "No trobada", paused: "En pausa", stopped: "Aturat",
    pause_b: "Pausa", resume: "Reprèn", start_b: "Inicia", hold_p: " (mantén premut)",
    back_online: "Quan torni la connexió el podràs fer servir des d'aquí.", last_change: "Últim canvi {t}",
    no_hist: "Encara no hi ha historial. Tan bon punt el facis servir, veuràs aquí quan i quant.", off_txt: " Va estar sense connexió {d}.",
    times: { one: "{n} vegada", other: "{n} vegades" },
    p_on_l: "encès", p_on: "activat", p_run: "executat", p_act: "activat", p_press: "premut", on_run: "en marxa",
    ins_none: "En {rg} no s'ha {p} ni una vegada.", ins_script: "En {rg} s'ha executat <b>{x}</b>", ins_avg: " i de mitjana triga <b>{d}</b>.",
    ins_toggle: "En {rg} s'ha {p} <b>{x}</b> i ha estat {on} <b>{d}</b> en total.",
    ins_long_day: " La vegada més llarga va començar el {wd} a les {t} i va durar {d}.", ins_long: " La vegada més llarga va començar a les {t} i va durar {d}.",
    ins_now: " Ara fa {d} que està {on}.",
    s_runs: "Execucions", s_times: "Vegades", last_f: "última {w}", none_f: "cap", s_runtime: "Temps en marxa", s_time_on: "Temps {on}", pct_time: "{p} % del temps",
    s_avg_dur: "Durada mitjana", s_avg_each: "Mitjana per vegada", s_longest: "La més llarga", ran: "Executat", now_d: "ara · {d}",
    summary: "Resum", last_runs: "Últimes execucions", last_times: "Últimes vegades",
    u_press1: "pulsació", u_pressN: "pulsacions", u_act1: "activació", u_actN: "activacions", u_start1: "inici", u_startN: "inicis", none_of: "sense {u}",
    ins_btn: "En {rg} s'ha {p} <b>{x}</b>.", ins_btn_none: "En {rg} no s'ha {p} cap vegada.", habit: " Se sol fer servir cap a les <b>{t}</b>.",
    per_day: "{n} al dia", s_last: "L'última", s_habit: "Hora habitual", ev_act: "Activada", ev_press: "Premut", per_day_b: "Per dia", per_hour: "Per hora",
    ins_tmr: "En {rg} s'ha iniciat <b>{x}</b>", ins_tmr_none: "En {rg} no s'ha iniciat cap vegada.",
    reached_n: { one: "{n} va arribar a zero", other: "{n} van arribar a zero" }, cancelled_n: { one: "{n} es va cancel·lar", other: "{n} es van cancel·lar" },
    s_started: "Iniciat", last_m: "últim {w}", never_f: "cap vegada", s_reached: "Ha arribat a zero", from_before: "Des d'abans",
    starts_day: "Inicis per dia", starts_hour: "Inicis per hora",
    no_changes: "En {rg} no ha canviat.", sched: "Programat per a les {t}", ins_ch: "En {rg} ha canviat <b>{x}</b>.", changes: "Canvis", tl_off: "Apagat",
    card_desc: "Interruptors, botons, scripts i temporitzadors que es buiden en directe fins a arribar a zero.",
    btn_desc: "Un interruptor, botó, script o temporitzador a mida completa: botó gran, fila o ample.",
  },
};
const T = (lg, k, v) => WI.t(C_I18N, lg, k, v);
/* Relative time with this card's thresholds ("yesterday" instead of "since yesterday") */
function fAgo(ms, lg) {
  const s = Math.floor(ms / 1000);
  if (s < 45) return T(lg, "ago_now");
  const m = Math.round(s / 60);
  if (m < 60) return T(lg, "ago_m", { n: m });
  const h = Math.floor(m / 60);
  if (h < 24) return T(lg, "ago_h", { h });
  const d = Math.floor(h / 24);
  return d === 1 ? T(lg, "yday") : T(lg, "ago_d", { n: d });
}
function fDurW(ms) {
  const t = Math.max(0, Math.round(ms / 1000));
  if (t < 60) return `${t} s`;
  const m = Math.floor(t / 60), s = t % 60;
  if (m < 60) return s && m < 10 ? `${m} min ${s} s` : `${m} min`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
}
function fClock(ms) {
  const t = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}
/* "0:05:00", "1 day, 2:00:00", 300 (seconds) or {hours, minutes, seconds} -> ms */
function parseDur(v) {
  if (v === undefined || v === null || v === "") return null;
  if (typeof v === "number") return v * 1000;
  if (typeof v === "object") return (((v.days || 0) * 24 + (v.hours || 0)) * 3600 + (v.minutes || 0) * 60 + (v.seconds || 0)) * 1000;
  let s = String(v), d = 0;
  const m = s.match(/^(\d+)\s*days?,\s*/);
  if (m) { d = +m[1]; s = s.slice(m[0].length); }
  const p = s.split(":").map(Number);
  if (!p.length || p.some(isNaN)) return null;
  while (p.length < 3) p.unshift(0);
  return ((d * 24 + p[0]) * 3600 + p[1] * 60 + p[2]) * 1000;
}

/* ---------- colors ---------- */
const TONE = { blue: "56,189,248", green: "52,211,153", yellow: "250,204,21", amber: "251,146,60", red: "239,68,68", pink: "244,114,182", teal: "45,212,191", grey: "148,163,184" };
function toneOf(c) {
  if (!c || c === "auto") return null;
  if (TONE[c]) return TONE[c];
  const m = /^#?([0-9a-f]{6})$/i.exec(c);
  if (m) { const n = parseInt(m[1], 16); return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`; }
  return null;
}
const DANGER = /alarm|disparad|intrus|polic|fuego|incendi|humo|smoke|fuga|leak|p[aá]nico|panic|\bsos\b|emergenc|sirena|siren/i;

/* ---------- row types ---------- */
const TOGGLE_D = ["input_boolean", "switch", "light", "fan", "automation", "siren", "humidifier"];
const BUTTON_D = ["button", "input_button", "scene"];
function kindOf(id, st) {
  const d = String(id).split(".")[0];
  if (d === "timer") return "timer";
  if (d === "script") return "script";
  if (BUTTON_D.includes(d)) return "button";
  if (TOGGLE_D.includes(d)) return "toggle";
  if (d === "sensor" && st?.attributes?.device_class === "timestamp") return "countdown";
  return "info";
}
/* On and off words per domain, and the verb key of each action */
const W_D = ["light", "fan", "switch", "automation", "siren"];
const words = (lg, d) => { const g = W_D.includes(d) ? d : "def"; return [T(lg, `w_${g}_on`), T(lg, `w_${g}_off`)]; };
const LIT = ["light", "switch", "fan", "humidifier"];
/* Fans and humidifiers draw their own icon (spinning blades, mist) and slide to set their level */
const OWN_IC = ["fan", "humidifier"];
const VERB = { on: (d) => (LIT.includes(d) ? "v_on_l" : "v_on"), off: (d) => (LIT.includes(d) ? "v_off_l" : "v_off"), press: (d) => (d === "scene" ? "v_on" : d === "script" ? "v_run" : "v_confirm"), start: () => "v_start", pause: () => "v_pause", stop: () => "v_stop", cancel: () => "v_cancel" };

const ROW_KEYS = ["name", "icon", "color", "confirm", "duration"];
function normRows(c) {
  if (!Array.isArray(c?.entities) && c?.entity) {
    // standalone control: row options live at the root of the config
    const r = { entity: c.entity };
    ROW_KEYS.forEach((k) => { if (c[k] !== undefined && c[k] !== null && c[k] !== "") r[k] = c[k]; });
    return [r];
  }
  const list = Array.isArray(c?.entities) ? c.entities : [];
  return list.map((e) => (typeof e === "string" ? { entity: e } : e && typeof e === "object" && e.entity ? { ...e } : null)).filter(Boolean);
}
const sigOf = (st) => (st ? `${st.state}|${st.last_changed}|${st.last_updated}` : "");

/* ---------- icons (viewBox 24) ---------- */
const IC = {
  play: '<path class="f" d="M8.5 5.8v12.4a.8.8 0 0 0 1.2.7l9.6-6.2a.8.8 0 0 0 0-1.4L9.7 5.1a.8.8 0 0 0-1.2.7z"/>',
  pause: '<rect class="f" x="6.5" y="5.5" width="4" height="13" rx="1.3"/><rect class="f" x="13.5" y="5.5" width="4" height="13" rx="1.3"/>',
  x: '<path d="M7.5 7.5l9 9M16.5 7.5l-9 9"/>',
  check: '<path d="m5.5 12.5 4.2 4.2 8.8-9.4"/>',
  stop: '<rect class="f" x="7" y="7" width="10" height="10" rx="2.2"/>',
  off: '<path d="M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 5.2-2.7M19 12.9a10 10 0 0 0-2-1.5M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8a15 15 0 0 0-11.3-3.8M2 2l20 20"/>',
  toggle: '<rect x="2.5" y="7" width="19" height="10" rx="5"/><circle class="f" cx="16.5" cy="12" r="3"/>',
  button: '<circle cx="12" cy="12" r="8"/><circle class="f" cx="12" cy="12" r="3.6"/>',
  timer: '<circle cx="12" cy="13.5" r="7.2"/><path d="M12 13.5V9.8M9.8 3.5h4.4M18.2 6.8l1.3-1.3"/>',
  script: '<path d="M8.5 5.8v12.4l9.8-6.2z"/>',
  countdown: '<path d="M12 4.5a7.5 7.5 0 1 0 7.5 7.5"/><path d="M12 8v4l2.6 1.6"/><path class="f" d="m19.5 4.5.6 2.4 2.4.6-2.4.6-.6 2.4-.6-2.4-2.4-.6 2.4-.6z"/>',
  info: '<circle cx="12" cy="12" r="8"/><path d="M12 11v5"/><circle class="f" cx="12" cy="8" r="1.1"/>',
  up: '<path d="m7 14 5-5 5 5"/>', down: '<path d="m7 10 5 5 5-5"/>',
  trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>', chev: '<path d="m9.5 6 6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  fan: '<g class="bl"><path class="f" d="M12 11.2c-.6-3.4.4-7.3 3.3-7.7 2.2-.3 3.1 2.2 1.5 4-1.3 1.5-3 2.6-4.8 3.7z"/><path class="f" d="M12 11.2c-.6-3.4.4-7.3 3.3-7.7 2.2-.3 3.1 2.2 1.5 4-1.3 1.5-3 2.6-4.8 3.7z" transform="rotate(120 12 12)"/><path class="f" d="M12 11.2c-.6-3.4.4-7.3 3.3-7.7 2.2-.3 3.1 2.2 1.5 4-1.3 1.5-3 2.6-4.8 3.7z" transform="rotate(240 12 12)"/></g><circle cx="12" cy="12" r="1.9"/>',
  humidifier: '<path d="M12 8.5c2.4 2.8 4.3 5.1 4.3 7.4a4.3 4.3 0 0 1-8.6 0c0-2.3 1.9-4.6 4.3-7.4z"/><circle class="f ms" cx="8.5" cy="5.5" r="1.3"/><circle class="f ms" cx="12" cy="3.6" r="1.5"/><circle class="f ms" cx="15.5" cy="5.5" r="1.3"/>',
};
const ico = (k, cls = "ico") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[k] || ""}</svg>`;

function isDark(hass, cfg) {
  const t = cfg?.theme;
  if (t === "dark") return true;
  if (t === "light") return false;
  const d = hass?.themes?.darkMode;
  if (typeof d === "boolean") return d;
  try { return window.matchMedia("(prefers-color-scheme: dark)").matches; } catch (e) { return true; }
}

/* =====================================================================
 * Styles
 * ===================================================================== */
const CSS = `
:host{display:block}
:host([solo]){height:100%}
ha-card{display:block;position:relative;overflow:hidden;isolation:isolate;border-radius:var(--ha-card-border-radius,12px);background:#14161c;border:1px solid rgba(255,255,255,.07);box-shadow:var(--ha-card-box-shadow,none);color:#fff;padding:6px;font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased;--rgb:${TONE.blue}}
.bg{position:absolute;inset:0;background:linear-gradient(160deg,#1c1f28 0%,#121419 100%);z-index:-2}
.hd{display:none;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px 6px}
.hd.on{display:flex}
.tt{font-size:15.5px;font-weight:600;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sum{display:none;align-items:center;gap:6px;font-size:12.5px;font-weight:600;color:rgb(var(--srgb,${TONE.blue}));font-variant-numeric:tabular-nums;white-space:nowrap}
.sum.on{display:inline-flex;animation:fadein .25s}
.sum i{width:7px;height:7px;border-radius:50%;background:currentColor;animation:blink 1.4s ease-in-out infinite}
.list{display:flex;flex-direction:column;gap:2px}
.row{position:relative;display:flex;align-items:center;gap:12px;min-height:56px;padding:7px 10px 7px 8px;box-sizing:border-box;border-radius:14px;cursor:pointer;outline:none;overflow:hidden;isolation:isolate;transition:background .2s,transform .15s;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;touch-action:manipulation;--acc:rgb(var(--rgb))}
.row:hover{background:rgba(255,255,255,.04)}
.row:active{transform:scale(.985)}
.row:focus-visible{box-shadow:inset 0 0 0 2px var(--acc)}
.row.ro{cursor:default}
.fl{position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,rgba(var(--rgb),.22),rgba(var(--rgb),.12));box-shadow:inset -2px 0 0 rgba(var(--rgb),.7);transform-origin:left center;transform:scaleX(0);opacity:0;transition:opacity .3s}
.row.k-timer.on .fl{opacity:1}
.hl{position:absolute;inset:0;z-index:-1;background:rgba(var(--rgb),.24);transform-origin:left center;transform:scaleX(0);transition:transform .18s ease-out}
.row.holding .hl{transform:scaleX(1);transition:transform var(--hold,.7s) linear}
.ic{flex:none;position:relative;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.06);color:rgba(255,255,255,.6);transition:background .3s,color .3s,box-shadow .4s;--mdc-icon-size:22px}
.ic .ico{width:21px;height:21px}
.fi{display:grid;place-items:center;width:100%;height:100%}
.row.on .ic{background:rgba(var(--rgb),.18);color:var(--acc);box-shadow:0 0 20px rgba(var(--rgb),.28)}
.row.off .ic{opacity:.45}
.ob{position:absolute;right:-3px;bottom:-2px;width:18px;height:18px;border-radius:50%;display:none;place-items:center;background:#2a2e39;color:rgba(255,255,255,.85);box-shadow:0 0 0 2px #14161c}
.ob .ico{width:11px;height:11px;stroke-width:2.4}
.row.off .ob{display:grid}
.tx{flex:1;min-width:0;display:flex;flex-direction:column}
.nm{font-size:14.5px;font-weight:500;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sb{font-size:12.5px;line-height:1.3;opacity:.58;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums;transition:opacity .2s,color .2s}
.row.on .sb{opacity:.82}
.sb.hint{opacity:1;color:var(--acc);font-weight:500;animation:fadein .2s}
.sb.err{opacity:1;color:rgb(${TONE.red});font-weight:500;white-space:normal}
.sb.ok{opacity:1;color:var(--acc);font-weight:600}
.ctl{flex:none;display:flex;align-items:center;gap:8px}
.ico{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;overflow:visible}
.ico .f{fill:currentColor;stroke:none}
/* switch */
.sw{position:relative;width:48px;height:28px;border-radius:999px;background:rgba(255,255,255,.14);transition:background .25s,box-shadow .3s}
.sw i{position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.35);transition:transform .28s cubic-bezier(.3,1.35,.5,1)}
.row.on .sw{background:rgb(var(--rgb));box-shadow:0 0 16px rgba(var(--rgb),.38)}
.row.on .sw i{transform:translateX(20px)}
.row.pending .sw i{animation:pulse .8s ease-in-out infinite}
.row.off .sw{opacity:.35}
/* button */
.pill{position:relative;display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 15px;border-radius:999px;background:rgba(var(--rgb),.16);color:var(--acc);font-weight:600;font-size:13.5px;white-space:nowrap;overflow:hidden;transition:background .25s,color .25s}
.row:hover .pill{background:rgba(var(--rgb),.27)}
.pill .pi{display:none}
.pill .pi:not(:empty){display:inline-grid}
.pill .ico{width:16px;height:16px;stroke-width:2.6}
.pill.busy::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(var(--rgb),.4),transparent);animation:sweep 1s linear infinite}
.pill.done,.row:hover .pill.done{background:rgb(var(--rgb));color:#0b0d12;animation:pop .45s cubic-bezier(.2,.9,.3,1.4)}
.row.off .pill{opacity:.35}
/* timer */
.clk{font-size:18px;font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:-.01em;opacity:.42;text-align:right;transition:color .3s,opacity .3s}
.row.on .clk{opacity:1;color:var(--acc)}
.row.ph-last .clk{animation:beat 1s ease-in-out infinite}
.row.ph-done{animation:flashbg 1.1s ease-in-out 4}
.row.ph-done .clk{animation:beat .55s ease-in-out 8}
.tb{all:unset;box-sizing:border-box;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:rgba(var(--rgb),.16);color:var(--acc);cursor:pointer;transition:background .2s,transform .15s,opacity .2s;-webkit-tap-highlight-color:transparent}
.tb .ico{width:16px;height:16px;stroke-width:2.6}
.tb.main{pointer-events:none}
.row:hover .tb.main{background:rgba(var(--rgb),.27)}
.tb.x{width:32px;height:32px;background:rgba(255,255,255,.07);color:rgba(255,255,255,.72);animation:fadein .2s}
.tb.x:hover{background:rgba(255,255,255,.14)}
.tb.x:active{transform:scale(.9)}
.tb.x:focus-visible{box-shadow:0 0 0 2px var(--acc)}
.tb.hide{display:none}
.row.off .tb{opacity:.35}
.val{font-size:14px;opacity:.82;font-variant-numeric:tabular-nums;white-space:nowrap}
.row.nudge{animation:nudge .42s ease-in-out}
.empty{display:none;flex-direction:column;align-items:center;gap:8px;padding:26px 16px;text-align:center;font-size:14px;opacity:.7;line-height:1.45}
.empty.on{display:flex}
.empty .ico{width:28px;height:28px;opacity:.7}
/* light theme */
ha-card.lt{background:#fff;border-color:rgba(15,23,42,.08);color:#1b1f2a;box-shadow:var(--ha-card-box-shadow,0 1px 3px rgba(15,23,42,.06))}
.lt .bg{background:linear-gradient(160deg,#ffffff 0%,#f4f6f9 100%)}
.lt .row{--acc:color-mix(in srgb,rgb(var(--rgb)) 72%,#000)}
.lt .row:hover{background:rgba(15,23,42,.035)}
.lt .ic{background:rgba(15,23,42,.05);color:rgba(15,23,42,.5)}
.lt .row.on .ic{background:rgba(var(--rgb),.17);box-shadow:none}
.lt .ob{background:#e7eaf0;color:rgba(15,23,42,.7);box-shadow:0 0 0 2px #fff}
.lt .sw{background:rgba(15,23,42,.16)}
.lt .row.on .sw{box-shadow:0 2px 10px rgba(var(--rgb),.35)}
.lt .tb.x{background:rgba(15,23,42,.06);color:rgba(15,23,42,.65)}
.lt .tb.x:hover{background:rgba(15,23,42,.1)}
.lt .sb.err{color:#b91c1c}
.lt .sum{color:color-mix(in srgb,rgb(var(--srgb,${TONE.blue})) 72%,#000)}
.lt .fl{background:linear-gradient(90deg,rgba(var(--rgb),.2),rgba(var(--rgb),.09))}
.fi .bl{transform-box:view-box;transform-origin:12px 12px}
.row.fan.on .fi .bl{animation:spin var(--spd,1s) linear infinite}
.row.fan.rev .fi .bl{animation-direction:reverse}
.row.fan.osc.on .fi{animation:sway 3.6s ease-in-out infinite}
.fi .ms{opacity:0;transform-box:fill-box;transform-origin:center}
.row.hum.on .fi .ms{opacity:.7;animation:mist var(--mist,2.4s) ease-out infinite}
.row.hum.on .fi .ms:nth-of-type(2){animation-delay:calc(var(--mist,2.4s) * -.33)}
.row.hum.on .fi .ms:nth-of-type(3){animation-delay:calc(var(--mist,2.4s) * -.66)}
.row.hum.dry.on .fi .ms{animation-direction:reverse}
.row.lv{touch-action:pan-y}
.row.lv.on .fl,.row.lv.sliding .fl{opacity:1}
.row.lv .fl{transition:opacity .3s,transform .35s cubic-bezier(.3,.7,.3,1)}
.row.sliding .fl{transition:none}
.row.sliding{transform:none !important}
.row.lv .fl{box-shadow:inset -2px 0 0 rgba(var(--rgb),.5)}
.ic .fi.own .ico{width:27px;height:27px}
.l-button .solo .ic .fi.own .ico{width:70%;height:70%}
.row.solo.lv .fl{inset:auto 14px 9px;height:5px;border-radius:3px;box-shadow:none;background:rgb(var(--rgb))}
.row.solo.lv::after{content:"";position:absolute;inset:auto 14px 9px;height:5px;border-radius:3px;background:rgba(127,127,127,.18);z-index:-2;opacity:0;transition:opacity .3s}
.row.solo.lv.on::after,.row.solo.lv.sliding::after{opacity:1}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes sway{0%,100%{transform:perspective(80px) rotateY(-32deg)}50%{transform:perspective(80px) rotateY(32deg)}}
@keyframes mist{0%{opacity:0;transform:translateY(3px) scale(.5)}35%{opacity:.85}100%{opacity:0;transform:translateY(-4px) scale(1.35)}}
.paused,.paused *{animation-play-state:paused !important}
.noanim *{animation:none !important}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none !important}.sw i,.hl{transition-duration:.01s !important}}
/* tap ripple: the highlight radiates from the touch point */
.fx{position:absolute;inset:0;z-index:-1;pointer-events:none;overflow:hidden;border-radius:inherit}
.fx i{position:absolute;left:var(--px,50%);top:var(--py,50%);width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;background:rgba(var(--rgb),.4);transform:scale(0);opacity:0}
.fx.go i{animation:flood .55s cubic-bezier(.2,.7,.3,1)}
/* ===== standalone control ===== */
ha-card.solo{padding:0;height:100%;box-sizing:border-box;container-type:size;min-height:56px}
ha-card.solo:not(.grid).l-button{min-height:132px}
ha-card.solo:not(.grid).l-wide{min-height:112px}
.solo .list{height:100%}
.row.solo{height:100%;min-height:0;border-radius:inherit}
.row.solo:hover{background:rgba(255,255,255,.025)}
.row.solo:active{transform:scale(.975)}
.row.solo::before{content:"";position:absolute;inset:-25%;z-index:-2;background:radial-gradient(42% 52% at var(--gx,50%) var(--gy,42%),rgba(var(--rgb),.34),transparent 72%);opacity:0;transition:opacity .4s}
.row.solo.on::before{opacity:1}
.row.solo.on .ic{box-shadow:0 0 28px rgba(var(--rgb),.35)}
/* button */
.l-button .row.solo{flex-direction:column;justify-content:center;text-align:center;gap:clamp(4px,4cqmin,14px);padding:clamp(10px,6cqmin,26px)}
.l-button .solo .ic{width:clamp(38px,36cqmin,132px);height:clamp(38px,36cqmin,132px);--mdc-icon-size:clamp(21px,19cqmin,70px)}
.l-button .solo .ic .ico{width:52%;height:52%}
.l-button .solo .ob{width:clamp(18px,9cqmin,30px);height:clamp(18px,9cqmin,30px)}
.l-button .solo .tx{flex:none;align-items:center;max-width:100%}
.l-button .solo .nm{font-size:clamp(14px,8cqmin,26px);font-weight:600;white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;line-height:1.2}
.l-button .solo .sb{font-size:clamp(12px,5.2cqmin,17px);max-width:100%}
.l-button .k-toggle.solo .ctl,.l-button .k-button.solo .ctl,.l-button .k-script.solo .ctl{display:none}
.l-button .solo .tb.main{display:none}
.l-button .solo .clk{font-size:clamp(18px,13cqmin,46px)}
.l-button .solo .tb.x{position:absolute;top:clamp(6px,3cqmin,14px);right:clamp(6px,3cqmin,14px)}
@container (max-height:104px),(max-width:150px){.l-button .solo .sb{display:none}}
@container (max-height:118px){.l-button .k-timer.solo .ic,.l-button .k-countdown.solo .ic{display:none}}
/* row */
.l-row .row.solo{padding:6px 12px 6px 8px;--gx:9%;--gy:50%}
@container (max-width:270px){.l-row .row.solo{gap:9px;padding:6px 10px 6px 7px}.l-row .solo .ic{width:34px;height:34px;--mdc-icon-size:20px}.l-row .solo .sb{display:none}.l-row .solo .nm{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;line-height:1.2;font-size:14px}.l-row .solo .sw{width:44px}.l-row .row.solo.on .sw i{transform:translateX(16px)}}
@container (min-height:80px){.l-row .solo .ic{width:46px;height:46px}}
/* wide */
.l-wide .row.solo{gap:clamp(12px,4cqw,26px);padding:12px 20px 12px 16px;--gx:10%;--gy:50%}
.l-wide .solo .ic{width:clamp(44px,min(52cqh,16cqw),96px);height:clamp(44px,min(52cqh,16cqw),96px);--mdc-icon-size:clamp(24px,27cqh,48px)}
.l-wide .solo .ic .ico{width:50%;height:50%}
.l-wide .solo .nm{font-size:clamp(15px,13cqh,24px);font-weight:600}
.l-wide .solo .sb{font-size:clamp(12.5px,9.5cqh,17px);margin-top:3px}
.l-wide .solo .clk{font-size:clamp(20px,24cqh,44px)}
.l-wide .solo .sw{transform:scale(1.15);transform-origin:right center;margin-left:6px}
.l-wide .solo .pill{height:clamp(34px,30cqh,44px);padding:0 clamp(15px,6cqw,22px);font-size:clamp(13.5px,10cqh,16px)}
.l-wide .solo .tb{width:clamp(36px,32cqh,46px);height:clamp(36px,32cqh,46px)}
.lt .row.solo:hover{background:rgba(15,23,42,.025)}
.lt .row.solo.on::before{opacity:.55}
.lt .row.solo.on .ic{box-shadow:none}
@keyframes flood{0%{transform:scale(0);opacity:1}100%{transform:scale(var(--fs,60));opacity:0}}
@keyframes fadein{from{opacity:0}}
@keyframes blink{50%{opacity:.35}}
@keyframes pulse{50%{transform:translateX(10px) scale(.86)}}
@keyframes sweep{from{transform:translateX(-100%)}to{transform:translateX(100%)}}
@keyframes pop{40%{transform:scale(1.12)}}
@keyframes beat{50%{transform:scale(1.1)}}
@keyframes flashbg{50%{background:rgba(var(--rgb),.26)}}
@keyframes nudge{20%,60%{transform:translateX(-4px)}40%,80%{transform:translateX(4px)}}
`;

/* =====================================================================
 * Card
 * ===================================================================== */
class ControlWowCard extends HTMLElement {
  constructor() { super(); this._visible = true; this._pend = {}; this._msg = {}; this._flash = {}; this._slide = {}; this._S = []; }
  static getStubConfig(hass) {
    const ids = Object.keys(hass?.states || {}), pick = (re) => ids.find((i) => re.test(i));
    const e = [pick(/^input_boolean\./) || pick(/^switch\./), pick(/^(input_button|button|script)\./), pick(/^timer\./)].filter(Boolean);
    return { entities: e.length ? e : ["input_boolean.example"] };
  }
  static getConfigElement() { return document.createElement("control-wow-editor"); }
  setConfig(c) {
    if (!c || (!Array.isArray(c.entities) && !c.entity)) throw new Error(T(WI.lang(this._hass, c), "err_entities"));
    this._solo = !Array.isArray(c.entities) && !!c.entity;
    this._config = { animations: true, layout: "auto", ...c };
    this._config.animations = globalThis.__wowSettings.anim(this, c); // card > device > home > default
    this._rows = normRows(c);
    this.toggleAttribute("solo", this._solo);
    this._pend = {}; this._msg = {}; this._flash = {}; this._slide = {};
    this._build();
    if (this._hass) this._update();
  }
  /* _lang: number and date locale · _tl: UI string language · _t(): translate */
  get _lang() { return WI.fmtLang(this._hass, this._config); }
  get _tl() { return WI.lang(this._hass, this._config); }
  _t(k, v) { return T(this._tl, k, v); }
  _verb(act, d) { return this._t(VERB[act](d)); }
  getCardSize() {
    if (this._solo) return this._config.layout === "row" ? 1 : this._config.layout === "wide" ? 2 : 3;
    return 1 + (this._rows?.length || 1) + (this._config?.title ? 1 : 0);
  }
  getGridOptions() {
    // a list needs the width for names and buttons, like Home Assistant's entities card
    if (!this._solo) return { columns: 12, min_columns: 6 };
    const L = this._config.layout;
    if (L === "row") return { columns: 6, rows: 1, min_columns: 3, min_rows: 1 };
    if (L === "wide") return { columns: 12, rows: 2, min_columns: 6, min_rows: 1 };
    return { columns: 6, rows: 2, min_columns: 2, min_rows: 1 };
  }
  /* In the sections view HA sets layout = "grid": the card fills its cell */
  set layout(v) { this._grid = v === "grid"; this._card?.classList.toggle("grid", this._grid); }
  get layout() { return this._grid ? "grid" : undefined; }

  set hass(h) {
    globalThis.__wowSettings.hass(h);
    const old = this._hass;
    this._hass = h;
    if (!this._card || this._bl !== this._tl) this._build();
    this._theme();
    let changed = !old || this._ul !== this._tl;
    this._ul = this._tl;
    if (old) this._rows.forEach((r, i) => { const a = old.states[r.entity], b = h.states[r.entity]; if (a !== b) { changed = true; this._detect(i, a, b); } });
    if (changed) this._update();
  }
  connectedCallback() {
    this._io = new IntersectionObserver((en) => { this._visible = en[0].isIntersecting; this._pause(); if (this._visible) this._update(); });
    this._io.observe(this);
    this._onVis = () => { this._pause(); if (!document.hidden) this._update(); };
    document.addEventListener("visibilitychange", this._onVis);
    try { this._mq = window.matchMedia("(prefers-color-scheme: dark)"); this._onMq = () => this._theme(); this._mq.addEventListener("change", this._onMq); } catch (e) { /* matchMedia unavailable */ }
    let n = 0;
    this._tick = setInterval(() => { if (document.hidden || !this._visible) return; if (this._fast || ++n % 20 === 0) this._update(); }, 1000);
    this._observe();
  }
  disconnectedCallback() {
    this._io?.disconnect(); this._ro?.disconnect(); cancelAnimationFrame(this._roRaf); this._roRaf = 0;
    this._dlg?.close(true);
    document.removeEventListener("visibilitychange", this._onVis);
    try { this._mq?.removeEventListener("change", this._onMq); } catch (e) { /* matchMedia unavailable */ }
    clearInterval(this._tick);
  }
  _pause() { this._card?.classList.toggle("paused", !this._visible || document.hidden); }
  _theme() {
    if (!this._card) return;
    const dark = isDark(this._hass, this._config);
    if (dark === this._dark) return;
    this._dark = dark;
    this._card.classList.toggle("lt", !dark);
  }

  /* Detects what happened between two states so feedback is shown even for changes made elsewhere */
  _detect(i, a, b) {
    const r = this._rows[i], k = kindOf(r.entity, b || a);
    if (!a || !b) return;
    if (k === "timer" && a.state === "active" && b.state === "idle") {
      const fin = Date.parse(a.attributes.finishes_at);
      if (fin && fin - Date.now() < 3000) { this._setFlash(i, "finished", 6000); vibrate([40, 80, 40]); }
      else this._setFlash(i, "cancelled", 2500);
    } else if (k === "button" && a.state !== b.state && b.state !== "unavailable" && a.state !== "unavailable") this._setFlash(i, "done", 1800);
    else if (k === "script" && a.state === "on" && b.state === "off") this._setFlash(i, "done", 1800);
  }
  _setFlash(i, k, ms) {
    this._flash[i] = { k, until: Date.now() + ms };
    setTimeout(() => this._update(), ms + 30);
  }
  _setMsg(i, text, cls, ms, silent) {
    this._msg[i] = { text, cls, until: Date.now() + ms };
    setTimeout(() => this._update(), ms + 30);
    if (!silent) this._update();
  }

  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._bl = this._tl;
    this.shadowRoot.innerHTML = `<style>${CSS}</style>
<ha-card><div class="bg"></div>
  <div class="hd"><span class="tt"></span><span class="sum"><i></i><span></span></span></div>
  <div class="list"></div>
  <div class="empty">${ico("plus")}<span>${this._t("empty")}</span></div>
</ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._card = $("ha-card");
    this._el = { hd: $(".hd"), tt: $(".tt"), sum: $(".sum"), sumT: $(".sum span"), list: $(".list"), empty: $(".empty") };
    this._rowEls = (this._rows || []).map((r, i) => this._makeRow(i, kindOf(r.entity, this._hass?.states[r.entity])));
    this._rowEls.forEach((el) => this._el.list.appendChild(el));
    this._card.classList.toggle("noanim", this._config?.animations === false);
    this._card.classList.toggle("solo", !!this._solo);
    this._card.classList.toggle("grid", !!this._grid);
    this._dark = undefined;
    this._theme();
    this._observe();
  }
  /* Standalone control layout: button, row or wide; auto picks one from the card size */
  _observe() {
    this._ro?.disconnect(); this._ro = null; this._lay = null;
    cancelAnimationFrame(this._roRaf); this._roRaf = 0;
    if (!this._solo || !this._card) return;
    const L = this._config.layout, fixed = LAYS.includes(L);
    const set = (lay) => { if (lay === this._lay) return; LAYS.forEach((k) => this._card.classList.toggle(`l-${k}`, k === lay)); this._lay = lay; };
    set(fixed ? L : "button");
    // Applied on the next frame and only when the size really changed: writing --fs or the layout
    // class inside the callback resizes the card and re-triggers the observer in the same frame.
    let lw = 0, lh = 0;
    const apply = () => {
      this._roRaf = 0;
      const w = this._card.clientWidth, h = this._card.clientHeight;
      if (!w || !h || (w === lw && h === lh)) return;
      lw = w; lh = h;
      this._card.style.setProperty("--fs", (Math.hypot(w, h) / 4.5).toFixed(1));
      if (!fixed) set(h < 100 ? "row" : w >= 2.2 * h && w >= 420 ? "wide" : "button");
    };
    this._ro = new ResizeObserver(() => { if (!this._roRaf) this._roRaf = requestAnimationFrame(apply); });
    this._ro.observe(this._card);
  }
  _flood(el) {
    const fx = el?.q?.fx;
    if (!fx || this._config.animations === false) return;
    const r = el.getBoundingClientRect();
    fx.style.setProperty("--px", `${el._px ?? r.width / 2}px`);
    fx.style.setProperty("--py", `${el._py ?? r.height / 2}px`);
    fx.classList.remove("go"); void fx.offsetWidth; fx.classList.add("go");
    el._px = el._py = null;
  }

  _makeRow(i, kind) {
    const el = document.createElement("div");
    el.className = `row k-${kind}${this._solo ? " solo" : ""}`;
    el.tabIndex = 0;
    el.kind = kind;
    el._i = i;
    let ctl = "";
    if (kind === "toggle") ctl = '<span class="sw"><i></i></span>';
    else if (kind === "button" || kind === "script") ctl = '<span class="pill"><span class="pi"></span><span class="pl"></span></span>';
    else if (kind === "timer") ctl = `<span class="clk"></span><span class="tb x hide" aria-hidden="true" title="${this._t("cancel")}">${ico("x")}</span><span class="tb main"></span>`;
    else if (kind === "countdown") ctl = '<span class="clk"></span>';
    else ctl = '<span class="val"></span>';
    el.innerHTML = `<span class="fx"><i></i></span><span class="fl"></span><span class="hl"></span><span class="ic"><span class="ob">${ico("off")}</span></span><span class="tx"><span class="nm"></span><span class="sb"></span></span><span class="ctl">${ctl}</span>`;
    const q = (s) => el.querySelector(s);
    el.q = { fx: q(".fx"), fl: q(".fl"), ic: q(".ic"), nm: q(".nm"), sb: q(".sb"), pill: q(".pill"), pi: q(".pi"), pl: q(".pl"), clk: q(".clk"), x: q(".tb.x"), main: q(".tb.main"), val: q(".val") };
    // icon: Home Assistant's (honours custom icons), or a built-in one outside HA
    const r = this._rows?.[i] || {}, own = !r.icon && OWN_IC.includes(String(r.entity).split(".")[0]) ? String(r.entity).split(".")[0] : null;
    if (!own && customElements.get("ha-state-icon")) el.q.icon = document.createElement("ha-state-icon");
    else { el.q.icon = document.createElement("span"); el.q.icon.innerHTML = ico(own || kind); el.q.icon.className = own ? "fi own" : "fi"; }
    el.q.ic.prepend(el.q.icon);
    this._bindRow(el);
    return el;
  }

  get _dblMode() { const m = this._config?.double_tap_action; return m === "more-info" || m === "none" ? m : "fullscreen"; }
  /* Primary row action (tap) */
  _primary(i, kb) {
    const S = this._S[i];
    if (!S) return;
    if (!S.act) { this._secondary(i, true); return; }
    if (this._needHold(S)) { if (kb) this._do(i, S.act); else { vibrate([6, 40, 6]); this._hint(i); } return; }
    vibrate(8);
    this._do(i, S.act);
  }
  /* Double tap or right click: detail dialog (or whatever double_tap_action specifies) */
  _secondary(i, fromTap) {
    const m = this._dblMode;
    if (m === "fullscreen" && this._hass?.states[this._rows[i]?.entity]) { vibrate(12); this._openDlg(i); }
    else if (m === "more-info" || fromTap || !this._hass?.states[this._rows[i]?.entity]) this._moreInfo(i);
  }
  _openDlg(i) {
    if (this._dlg) return;
    const d = document.createElement("control-wow-dialog");
    this._dlg = d;
    d.addEventListener("cwc-closed", () => { this._dlg = null; this._rowEls[i]?.focus?.({ preventScroll: true }); });
    document.body.appendChild(d);
    d.open(this, i, this._rowEls[i].getBoundingClientRect());
  }
  _bindRow(el) {
    let hold = null, long = null, fired = false, sx = 0, sy = 0, single = null, lastType = "mouse", lastDown = 0, sliding = false, box = null;
    const clear = () => { clearTimeout(hold); clearTimeout(long); hold = long = null; el.classList.remove("holding"); };
    el.addEventListener("pointerdown", (e) => {
      lastType = e.pointerType; lastDown = Date.now();
      if (e.button > 0 || e.target.closest(".tb.x")) return;
      fired = false; sliding = false; sx = e.clientX; sy = e.clientY;
      const rc = el.getBoundingClientRect(); el._px = e.clientX - rc.left; el._py = e.clientY - rc.top; box = rc;
      const i = el._i, S = this._S[i];
      if (!S) return;
      if (S.act && this._needHold(S)) {
        el.style.setProperty("--hold", `${HOLD_MS}ms`);
        el.classList.add("holding");
        vibrate(6);
        hold = setTimeout(() => { hold = null; fired = true; el.classList.remove("holding"); vibrate(20); this._do(i, this._S[i]?.act); }, HOLD_MS);
      } else long = setTimeout(() => { long = null; fired = true; vibrate(10); this._moreInfo(i); }, LONG_MS);
    });
    el.addEventListener("pointermove", (e) => {
      const S = this._S[el._i];
      if (!sliding && e.buttons && box && S?.lv != null && !S.unavail && Math.abs(e.clientX - sx) > 8 && Math.abs(e.clientX - sx) > Math.abs(e.clientY - sy) * 1.2) {
        sliding = true; fired = true; clear(); el.classList.add("sliding");
        try { el.setPointerCapture(e.pointerId); } catch (err) { /* capture unavailable */ }
      }
      if (sliding) { this._slideTo(el._i, (e.clientX - box.left) / box.width); return; }
      if ((hold || long) && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) clear();
    });
    const endSlide = () => { if (!sliding) return; sliding = false; el.classList.remove("sliding"); this._slideSend(el._i); };
    el.addEventListener("pointerup", () => { clear(); endSlide(); });
    el.addEventListener("pointercancel", () => { clear(); endSlide(); });
    el.addEventListener("pointerleave", () => { if (hold || long) clear(); });
    el.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      // on touch, long press already opens more-info, so the system context menu is not treated as a right click
      if (lastType === "touch" && Date.now() - lastDown < 1500) return;
      clear();
      this._secondary(el._i);
    });
    el.addEventListener("click", (e) => {
      if (e.target.closest(".tb.x")) return;
      if (fired) { fired = false; return; }
      const i = el._i;
      if (e.detail === 0) { this._primary(i, true); return; } // keyboard
      if (this._dblMode === "none") { this._primary(i); return; }
      if (single) { clearTimeout(single); single = null; this._secondary(i); return; }
      single = setTimeout(() => { single = null; this._primary(i); }, DBL_MS);
    });
    el.addEventListener("keydown", (e) => {
      if (e.target !== el) return;
      if ((e.key === "Enter" && e.shiftKey) || e.key === "i") { e.preventDefault(); this._secondary(el._i, true); return; }
      // The cancel button lives inside the row, out of the Tab order: Delete does the same from the keyboard
      if ((e.key === "Delete" || e.key === "Backspace") && this._S[el._i]?.canCancel) { e.preventDefault(); vibrate(8); this._do(el._i, "cancel"); return; }
      const S = this._S[el._i], dir = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (dir && S?.lv != null && !S.unavail) {
        e.preventDefault();
        const cur = this._slide[el._i]?.v ?? S.lo + S.lv * (S.hi - S.lo), by = S.d === "fan" ? Math.max(S.step, 10) : 5;
        this._slideTo(el._i, 0, cur + dir * by);
        clearTimeout(el._kb); el._kb = setTimeout(() => this._slideSend(el._i), 450);
        return;
      }
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      this._primary(el._i, true);
    });
    el.q.x?.addEventListener("click", (e) => { e.stopPropagation(); vibrate(8); this._do(el._i, "cancel"); });
    el.q.x?.addEventListener("pointerdown", (e) => e.stopPropagation());
  }

  _needHold(S) {
    if (!S?.act) return false;
    let m = S.r.confirm;
    if (m === true) m = "on";
    if (m === false) m = "never";
    if (m === undefined || m === null || m === "auto") m = S.danger ? "on" : "never";
    if (m === "always") return true;
    return m === "on" && ["on", "press", "start"].includes(S.act);
  }
  _hint(i) {
    const S = this._S[i], el = this._rowEls[i];
    if (!S?.act) return;
    el.classList.remove("nudge"); void el.offsetWidth; el.classList.add("nudge");
    this._setMsg(i, this._t("hold_to", { v: this._verb(S.act, S.d) }), "hint", 2200);
  }
  _moreInfo(i) {
    const r = this._rows[i];
    if (r) this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: r.entity } }));
  }

  _do(i, act) {
    const S = this._S[i];
    if (!act || !S || S.unavail) return;
    const r = this._rows[i], id = r.entity, d = S.d;
    let call, data = { entity_id: id };
    switch (act) {
      case "on": case "off": call = [d, act === "on" ? "turn_on" : "turn_off"]; break;
      case "press": call = d === "scene" ? ["scene", "turn_on"] : d === "script" ? ["script", "turn_on"] : [d, "press"]; break;
      case "stop": call = ["script", "turn_off"]; break;
      case "start": call = ["timer", "start"]; if (S.ts === "idle" && durStr(r.duration)) data.duration = durStr(r.duration); break;
      case "pause": call = ["timer", "pause"]; break;
      case "cancel": call = ["timer", "cancel"]; break;
      default: return;
    }
    this._pend[i] = { act, at: Date.now(), sig: sigOf(S.st) };
    this._msg[i] = null;
    if (this._solo && act !== "cancel") this._flood(this._rowEls[i]);
    this._update();
    const fail = (e) => { console.warn("control-wow-card", e); this._pend[i] = null; this._setMsg(i, this._t("send_fail"), "err", 6000); };
    try {
      const p = this._hass.callService(call[0], call[1], data);
      if (p && p.catch) p.catch(fail);
    } catch (e) { fail(e); }
  }

  /* ---------- per-row state ---------- */
  _rowState(i, now) {
    const r = this._rows[i], h = this._hass, st = h?.states[r.entity], d = r.entity.split(".")[0], lang = this._lang, tl = this._tl, t = (k, v) => T(tl, k, v);
    const kind = kindOf(r.entity, st);
    const name = r.name ?? st?.attributes?.friendly_name ?? r.entity;
    const danger = !toneOf(r.color) && DANGER.test(`${name} ${r.entity}`);
    const base = toneOf(r.color) || (danger ? TONE.red : d === "light" ? TONE.yellow : d === "fan" ? TONE.teal : d === "humidifier" ? TONE.blue : kind === "toggle" ? TONE.green : TONE.blue);
    const S = { i, r, st, d, kind, name, danger, tone: base, act: null, sub: "", right: "" };
    const p = this._pend[i];
    if (p) {
      if (sigOf(st) !== p.sig) this._pend[i] = null;
      else if (now - p.at > PEND_MS) { this._pend[i] = null; this._setMsg(i, t(kind === "toggle" ? "no_change" : "no_reply"), "err", 6000, true); }
    }
    S.pending = this._pend[i];
    const fl = this._flash[i]; S.flash = fl && now < fl.until ? fl.k : null;
    const m = this._msg[i]; S.msg = m && now < m.until ? m : null;
    if (!st) { S.missing = S.unavail = true; S.tone = TONE.grey; S.sub = t("missing", { id: r.entity }); return S; }
    const unav = st.state === "unavailable" || (st.state === "unknown" && ["toggle", "timer", "script"].includes(kind));
    if (unav) { S.unavail = true; S.tone = TONE.grey; S.sub = t("unavailable"); if (kind === "timer") S.right = "–:––"; return this._withMsg(S); }
    const since = Date.parse(st.last_changed) || now;
    switch (kind) {
      case "toggle": {
        let on = st.state === "on";
        if (S.pending && (S.pending.act === "on" || S.pending.act === "off")) on = S.pending.act === "on";
        const W = words(tl, d);
        S.on = S.active = on;
        S.act = on ? "off" : "on";
        let extra = "";
        if (on && d === "light" && st.attributes.brightness != null) extra = ` · ${Math.round(st.attributes.brightness / 2.55)} %`;
        if (d === "fan" || d === "humidifier") extra = this._level(S, st, on, now);
        // a fan's speed or a humidifier's target says more than when it was switched
        S.sub = S.pending ? t("one_moment") : extra && on && S.lv != null ? `${W[0]}${extra}` : `${on ? W[0] : W[1]}${extra} · ${on && now - since < 20 * HR ? t("since_t", { t: fTime(since, lang) }) : fAgo(now - since, tl)}`;
        break;
      }
      case "button": {
        const last = Date.parse(st.state), scene = d === "scene";
        S.act = "press";
        S.pill = t(scene ? "activate" : "press");
        if (S.pending) { S.pillSt = "busy"; S.sub = t("sending"); }
        else if (S.flash === "done") { S.pillSt = "done"; S.pill = t("done"); S.active = true; S.sub = t(scene ? "scene_on" : "pressed_now"); S.subCls = "ok"; }
        else S.sub = isNaN(last) ? t(scene ? "never_act" : "never_press") : t(scene ? "act_ago" : "press_ago", { ago: fAgo(now - last, tl) });
        break;
      }
      case "script": {
        const run = st.state === "on", lt = Date.parse(st.attributes.last_triggered);
        S.active = run;
        S.act = run ? "stop" : "press";
        S.pill = t(run ? "stop" : "run");
        if (run) { S.pillSt = "run"; S.sub = t("running_d"); }
        else if (S.pending) { S.pillSt = "busy"; S.sub = t("sending"); }
        else if (S.flash === "done") { S.pillSt = "done"; S.pill = t("done"); S.active = true; S.sub = t("finished_now"); S.subCls = "ok"; }
        else S.sub = isNaN(lt) ? t("never_run") : t("last_run", { ago: fAgo(now - lt, tl) });
        break;
      }
      case "timer": {
        const a = st.attributes, ts = st.state, dur = parseDur(a.duration) || 0;
        let rem;
        if (ts === "active") {
          rem = Date.parse(a.finishes_at) - now;
          if (isNaN(rem)) rem = (parseDur(a.remaining) || 0) - (now - (Date.parse(st.last_updated) || now));
        } else if (ts === "paused") rem = parseDur(a.remaining) || 0;
        else rem = parseDur(r.duration) || dur;
        rem = Math.max(0, rem || 0);
        const total = ts === "idle" ? rem : dur || rem;
        Object.assign(S, { ts, rem, total, p: total ? clamp(rem / total, 0, 1) : 0, active: ts !== "idle", act: ts === "active" ? "pause" : "start", canCancel: ts !== "idle", right: fClock(rem) });
        if (ts === "active") {
          S.sub = t("ends_at", { t: fTime(now + rem, lang) });
          if (rem <= 10e3) S.phase = "last";
          else if (rem <= Math.min(60e3, total * 0.25)) S.phase = "soon";
        } else if (ts === "paused") S.sub = t("paused_left", { d: fDurW(rem) });
        else if (S.flash === "finished") { S.sub = t("reached_zero"); S.subCls = "ok"; S.right = "0:00"; S.active = true; S.phase = "done"; }
        else if (S.flash === "cancelled") S.sub = t("cancelled");
        else S.sub = rem ? t("ready_d", { d: fDurW(rem) }) : t("idle");
        if (!toneOf(r.color) && !danger) S.tone = S.phase === "last" || S.phase === "done" ? TONE.red : S.phase === "soon" ? TONE.amber : base;
        if (S.pending) S.sub = t("one_moment");
        break;
      }
      case "countdown": {
        const t = Date.parse(st.state), rem = isNaN(t) ? 0 : t - now;
        if (rem > 0) {
          S.active = true; S.rem = rem; S.right = fClock(rem);
          S.sub = rem > 20 * HR ? T(tl, "rings_on", { wd: fWd(t, lang), t: fTime(t, lang) }) : T(tl, "rings_at", { t: fTime(t, lang) });
          if (rem <= 10e3) S.phase = "last"; else if (rem <= 60e3) S.phase = "soon";
          if (!toneOf(r.color) && !danger) S.tone = S.phase === "last" ? TONE.red : S.phase === "soon" ? TONE.amber : base;
        } else { S.right = "–:––"; S.sub = isNaN(t) ? T(tl, "no_cd") : T(tl, "ended_ago", { ago: fAgo(-rem, tl) }); }
        break;
      }
      default:
        S.right = h.formatEntityState ? h.formatEntityState(st) : `${st.state}${st.attributes.unit_of_measurement ? ` ${st.attributes.unit_of_measurement}` : ""}`;
        S.sub = t("changed_ago", { ago: fAgo(now - since, tl) });
    }
    return this._withMsg(S);
  }
  /* A fan's speed or a humidifier's target: the level the row fills to and slides to change.
   * While sliding, and until Home Assistant reports it, the row shows the value just chosen. */
  _level(S, st, on, now) {
    const a = st.attributes, i = S.i, t = (k, v) => T(this._tl, k, v), sl = this._slide[i];
    const real = S.d === "fan" ? a.percentage : a.humidity;
    if (sl && !sl.drag && (real === sl.v || now - sl.at > PEND_MS)) delete this._slide[i];
    const cur = this._slide[i];
    if (S.d === "fan") {
      S.fan = true; S.osc = a.oscillating === true; S.rev = a.direction === "reverse";
      const canSet = typeof real === "number" || (Number(a.supported_features) & 1) === 1;
      const p = cur ? cur.v : typeof real === "number" ? real : null;
      if (canSet) Object.assign(S, { lv: on || cur ? (p ?? 0) / 100 : 0, lo: 0, hi: 100, step: Number(a.percentage_step) > 0 ? Number(a.percentage_step) : 1, slideOff: true });
      // from a lazy turn (25 %, 1.3 s a turn) to full speed (0.3 s)
      S.spd = `${(1.55 - 1.25 * ((p ?? 60) / 100)).toFixed(2)}s`;
      let x = "";
      if ((on || cur) && p != null && p > 0) x += ` · ${Math.round(p)} %`;
      else if (on && a.preset_mode) x += ` · ${a.preset_mode}`;
      if (on && S.osc) x += ` · ${t("osc")}`;
      return x;
    }
    S.hum = true; S.dry = a.device_class === "dehumidifier";
    S.busy = a.action ? ["humidifying", "drying"].includes(a.action) : on;
    const tg = cur ? cur.v : real, lo = Number.isFinite(a.min_humidity) ? a.min_humidity : 0, hi = Number.isFinite(a.max_humidity) && a.max_humidity > lo ? a.max_humidity : 100;
    if (typeof tg === "number") Object.assign(S, { lv: Math.min(1, Math.max(0, (tg - lo) / (hi - lo))), lo, hi, step: 1 });
    let x = "";
    if (on && S.busy && a.action) x += ` · ${t(S.dry ? "drying" : "humidifying")}`;
    if (typeof tg === "number") x += ` · ${t("target_h", { v: Math.round(tg) })}`;
    if (Number.isFinite(a.current_humidity)) x += ` · ${t("now_h", { v: Math.round(a.current_humidity) })}`;
    return x;
  }
  /* f: 0..1 across the row while sliding; or a value from the keyboard */
  _slideTo(i, f, val) {
    const S = this._S[i];
    if (!S || S.lv == null || S.unavail) return;
    let v = val ?? S.lo + f * (S.hi - S.lo);
    v = Math.min(S.hi, Math.max(S.lo, Math.round(v / S.step) * S.step));
    if (S.d === "fan" && v > 0 && v < S.step) v = S.step;
    const prev = this._slide[i]?.v;
    this._slide[i] = { v, at: Date.now(), drag: true };
    if (prev !== undefined && prev !== v && v % (S.step >= 10 ? S.step : 10) === 0) vibrate(4);
    this._update();
  }
  _slideSend(i) {
    const S = this._S[i], sl = this._slide[i];
    if (!S || !sl) return;
    sl.drag = false; sl.at = Date.now();
    const fail = (e) => { console.warn("control-wow-card", e); delete this._slide[i]; this._setMsg(i, this._t("send_fail"), "err", 6000); };
    try {
      const p = S.d === "fan"
        ? this._hass.callService("fan", "set_percentage", { entity_id: S.r.entity, percentage: sl.v })
        : this._hass.callService("humidifier", "set_humidity", { entity_id: S.r.entity, humidity: sl.v });
      if (p && p.catch) p.catch(fail);
    } catch (e) { fail(e); }
    this._update();
  }
  _withMsg(S) { if (S.msg) { S.sub = S.msg.text; S.subCls = S.msg.cls; } return S; }

  _update() {
    if (!this._hass || !this._card) return;
    const now = Date.now(), c = this._config, e = this._el;
    this._S = this._rows.map((r, i) => this._rowState(i, now));
    this._S.forEach((S, i) => this._paint(i, S));
    // fast tick while something is counting down or moving
    this._fast = this._S.some((S) => (S.kind === "timer" && S.ts === "active") || (S.kind === "countdown" && S.active && S.rem < 2 * HR) || S.pending);
    // header
    e.hd.classList.toggle("on", !!c.title && !this._solo);
    e.tt.textContent = c.title || "";
    const run = this._S.filter((S) => (S.kind === "timer" && S.ts === "active") || (S.kind === "script" && S.pillSt === "run"));
    e.sum.classList.toggle("on", !!c.title && run.length > 0);
    if (run.length) {
      const t = run.filter((S) => S.kind === "timer").sort((a, b) => a.rem - b.rem)[0];
      e.sum.style.setProperty("--srgb", (t || run[0]).tone);
      e.sumT.textContent = t ? (run.length === 1 ? `${t.name.length > 22 ? this._t("left") : t.name} · ${t.right}` : `${t.right} · ${this._t("n_running", { n: run.length })}`) : run.length === 1 ? this._t("running") : this._t("n_running", { n: run.length });
    }
    e.empty.classList.toggle("on", !this._rows.length);
    this._dlg?.refresh();
  }

  _paint(i, S) {
    let el = this._rowEls[i];
    if (el.kind !== S.kind) { const n = this._makeRow(i, S.kind); el.replaceWith(n); this._rowEls[i] = n; el = n; }
    const q = el.q;
    el.style.setProperty("--rgb", S.tone);
    el.classList.toggle("on", !!S.active && !S.unavail);
    el.classList.toggle("off", !!S.unavail);
    el.classList.toggle("pending", !!S.pending);
    el.classList.toggle("ro", !S.act && !S.st);
    el.classList.toggle("fan", !!S.fan); el.classList.toggle("osc", !!S.osc); el.classList.toggle("rev", !!S.rev);
    el.classList.toggle("hum", !!S.hum); el.classList.toggle("dry", !!S.dry);
    el.classList.toggle("lv", S.lv != null && !S.unavail);
    if (S.spd) el.style.setProperty("--spd", S.spd);
    if (S.hum) el.style.setProperty("--mist", S.busy ? "2.2s" : "4.8s");
    if (S.lv != null && !S.unavail && el.kind !== "timer") q.fl.style.transform = `scaleX(${S.lv.toFixed(3)})`;
    ["soon", "last", "done"].forEach((p) => el.classList.toggle(`ph-${p}`, S.phase === p));
    if (q.icon.tagName !== "SPAN") {
      q.icon.hass = this._hass;
      q.icon.stateObj = S.st;
      if (S.r.icon) q.icon.icon = S.r.icon;
    } else if (S.r.icon && window.customElements.get("ha-icon")) q.icon.innerHTML = `<ha-icon icon="${esc(S.r.icon)}"></ha-icon>`;
    q.nm.textContent = S.name;
    q.sb.textContent = S.sub;
    q.sb.className = `sb ${S.subCls || ""}`;
    if (S.kind === "toggle") {
      el.setAttribute("role", "switch");
      el.setAttribute("aria-checked", S.on ? "true" : "false");
    } else el.setAttribute("role", "button");
    if (q.pill) {
      q.pl.textContent = S.pill || "";
      const pk = S.pillSt || "";
      if (pk !== el._pk) { el._pk = pk; q.pill.className = `pill ${pk}`; q.pi.innerHTML = pk === "done" ? ico("check") : pk === "run" ? ico("stop") : ""; }
    }
    if (q.clk) q.clk.textContent = S.right;
    if (q.val) q.val.textContent = S.right;
    if (q.main) {
      const mk = S.unavail ? "play" : S.act === "pause" ? "pause" : "play";
      if (mk !== el._mk) { el._mk = mk; q.main.innerHTML = ico(mk); }
      q.x.classList.toggle("hide", !S.canCancel || !!S.unavail);
      this._paintFill(el, S);
    }
    const need = this._needHold(S);
    const verb = S.act ? this._verb(S.act, S.d) : "";
    const det = this._dblMode === "fullscreen" ? this._t("det_stats") : this._dblMode === "more-info" ? this._t("det_info") : "";
    el.title = S.act ? `${this._t(need ? "hold_to" : "tap_to", { v: verb })}${det ? ` · ${det}` : ""}` : this._t("tap_details");
    WA.describe(el, `${S.act ? this._t("aria_enter", { v: verb }) : ""}${S.lv != null && !S.unavail ? this._t("aria_slide", { v: this._t(S.fan ? "sl_fan" : "sl_hum") }) : ""}${S.canCancel && !S.unavail ? this._t("aria_del") : ""}${det ? this._t("aria_shift") : ""}`);
  }

  /* The whole row is the bar: it drains with a linear transition from the remaining time to 0 */
  _paintFill(el, S) {
    const fl = el.q.fl, a = S.st?.attributes || {};
    const key = S.unavail ? "x" : `${S.ts}|${a.finishes_at}|${a.remaining}|${S.flash}`;
    if (key === el._fk) return;
    el._fk = key;
    fl.style.transition = "none";
    if (S.unavail || S.ts === "idle") { fl.style.transform = "scaleX(0)"; return; }
    fl.style.transform = `scaleX(${S.p.toFixed(4)})`;
    if (S.ts === "active" && S.rem > 0) {
      void fl.offsetWidth;
      fl.style.transition = `transform ${(S.rem / 1000).toFixed(2)}s linear, opacity .3s`;
      fl.style.transform = "scaleX(0)";
    }
  }
}

/* =====================================================================
 * Visual editor
 * ===================================================================== */
const S_SEL = (opts) => ({ select: { mode: "dropdown", options: opts.map(([value, label]) => ({ value, label })) } });
const ED_DOMS = [...TOGGLE_D, ...BUTTON_D, "script", "timer"];
/* Editor options and forms, in the editor's language */
const COLORS = (lg) => [["auto", T(lg, "o_auto")], ...["blue", "green", "yellow", "amber", "red", "pink", "teal"].map((k) => [k, T(lg, `c_${k}`)])];
const CONF = (lg) => [["auto", T(lg, "o_conf_auto")], ["never", T(lg, "o_never")], ["on", T(lg, "o_conf_on")], ["always", T(lg, "o_always")]];
const DBL_SEL = (lg) => S_SEL([["fullscreen", T(lg, "o_dbl_full")], ["more-info", T(lg, "o_more_info")], ["none", T(lg, "o_dbl_none")]]);
const THEME_SEL = (lg) => S_SEL([["auto", T(lg, "o_auto_theme")], ["light", T(lg, "o_light")], ["dark", T(lg, "o_dark")]]);
const LANG_SEL = (lg) => S_SEL([["auto", T(lg, "o_auto_lang")], ...["en", "es", "ca"].map((l) => [l, WI.NAMES[l]])]);
const topSchema = (lg) => [
  { name: "title", selector: { text: {} } },
  { name: "double_tap_action", selector: DBL_SEL(lg) },
  { type: "grid", name: "", flatten: true, schema: [
    { name: "theme", selector: THEME_SEL(lg) },
    { name: "language", selector: LANG_SEL(lg) },
    { name: "animations", selector: globalThis.__wowSettings.animSel(lg) },
  ] },
];
const rowSchema = (kind, lg) => [
  { name: "entity", required: true, selector: { entity: {} } },
  { name: "name", selector: { text: {} } },
  { type: "grid", name: "", flatten: true, schema: [{ name: "icon", selector: { icon: {} } }, { name: "color", selector: S_SEL(COLORS(lg)) }] },
  ...(kind === "countdown" || kind === "info" ? [] : [{ name: "confirm", selector: S_SEL(CONF(lg)) }]),
  ...(kind === "timer" ? [{ name: "duration", selector: { duration: {} } }] : []),
];
/* Form label and helper callbacks: l_<name> and h_<name> in the current language */
const edLabel = (ed) => (s) => { const k = `l_${s.name}`, v = T(WI.lang(ed._hass, ed._config), k); return v === k ? s.name : v; };
const edHelp = (ed) => (s) => { const k = `h_${s.name}`, v = T(WI.lang(ed._hass, ed._config), k); return v === k ? undefined : v; };
const kindL = (lg, k) => T(lg, `k_${k}`);
const durObj = (v) => { const ms = parseDur(v); if (!ms) return undefined; const t = ms / 1000; return { hours: Math.floor(t / 3600), minutes: Math.floor((t % 3600) / 60), seconds: t % 60 }; };
const durStr = (o) => { const ms = parseDur(o); if (!ms) return undefined; const t = ms / 1000; return `${Math.floor(t / 3600)}:${pad(Math.floor((t % 3600) / 60))}:${pad(t % 60)}`; };
const compact = (r) => (Object.keys(r).length === 1 ? r.entity : r);

const ED_CSS = `
:host{display:block}
.ed{display:flex;flex-direction:column;gap:14px}
.lbl{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:14px;font-weight:500;color:var(--primary-text-color);margin-top:4px}
.lbl small{font-size:12px;font-weight:400;color:var(--secondary-text-color)}
.items{display:flex;flex-direction:column;gap:8px}
.it{border:1px solid var(--divider-color,rgba(127,127,127,.25));border-radius:12px;overflow:hidden;background:var(--card-background-color,transparent);transition:border-color .2s}
.it.open{border-color:var(--primary-color)}
.ih{display:flex;align-items:center;gap:10px;padding:7px 6px 7px 10px;cursor:pointer}
.kb{flex:none;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:rgba(var(--rgb),.16);color:rgb(var(--rgb))}
.kb .ico{width:17px;height:17px}
.in{flex:1;min-width:0;font-size:14px;color:var(--primary-text-color)}
.in span,.in small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.in small{font-size:12px;color:var(--secondary-text-color)}
.ib{all:unset;cursor:pointer;flex:none;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;color:var(--secondary-text-color)}
.ib:hover{background:rgba(127,127,127,.14);color:var(--primary-text-color)}
.ib:focus-visible{box-shadow:0 0 0 2px var(--primary-color)}
.ib[disabled]{opacity:.25;pointer-events:none}
.ib.del:hover{color:var(--error-color,#db4437)}
.chev{flex:none;display:grid;color:var(--secondary-text-color);transition:transform .2s}
.it.open .chev{transform:rotate(90deg)}
.bd{display:none;padding:4px 12px 12px}
.it.open .bd{display:block}
.none{font-size:13px;color:var(--secondary-text-color);padding:16px;border:1px dashed var(--divider-color,rgba(127,127,127,.35));border-radius:12px;text-align:center;line-height:1.45}
.ico{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.ico .f{fill:currentColor;stroke:none}
`;
const ED_DEF = { language: "auto", theme: "auto", animations: "auto", double_tap_action: "fullscreen" };

class ControlWowEditor extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: "open" }); this._open = new Set(); }
  setConfig(c) { this._config = { ...c }; this._render(); }
  set hass(h) { this._hass = h; this._render(); }
  _emit(cfg) {
    const v = { ...cfg };
    Object.keys(v).forEach((k) => { if (v[k] === "" || v[k] === undefined || v[k] === null || ED_DEF[k] === v[k]) delete v[k]; });
    if (!v.entities) v.entities = [];
    this._config = v;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: globalThis.__wowSettings.edOut(v) }, bubbles: true, composed: true }));
    this._render();
  }
  _setRows(rows) { const c = { ...this._config, entities: rows.map(compact) }; delete c.entity; this._emit(c); }
  async _render() {
    if (!this._hass || !this._config) return;
    if (!customElements.get("ha-form") && !this._loading) {
      this._loading = true;
      try { const h = await window.loadCardHelpers?.(); const e = await h?.createCardElement({ type: "entities", entities: [] }); await e?.constructor?.getConfigElement?.(); } catch (e) { /* card helpers unavailable */ }
    }
    const sr = this.shadowRoot, lg = WI.lang(this._hass, this._config);
    if (!this._top) {
      sr.innerHTML = `<style>${ED_CSS}</style><div class="ed"><div class="topf"></div><div class="lbl"><span></span> <small></small></div><div class="items"></div><div class="addw"></div></div>`;
      this._top = document.createElement("ha-form");
      this._top.computeLabel = edLabel(this);
      this._top.computeHelper = edHelp(this);
      this._top.addEventListener("value-changed", (ev) => { ev.stopPropagation(); this._emit({ ...this._config, ...ev.detail.value }); });
      sr.querySelector(".topf").appendChild(this._top);
      this._items = sr.querySelector(".items");
      this._add = document.createElement("ha-selector");
      this._add.selector = { entity: { filter: [{ domain: ED_DOMS }, { domain: "sensor", device_class: "timestamp" }] } };
      this._add.addEventListener("value-changed", (ev) => {
        ev.stopPropagation();
        const id = ev.detail.value;
        if (!id) return;
        const rows = normRows(this._config);
        rows.push({ entity: id });
        this._add.value = "";
        this._setRows(rows);
      });
      sr.querySelector(".addw").appendChild(this._add);
    }
    sr.querySelector(".lbl span").textContent = T(lg, "controls");
    sr.querySelector(".lbl small").textContent = T(lg, "controls_hint");
    this._add.label = T(lg, "add");
    this._top.hass = this._hass;
    this._top.schema = topSchema(lg);
    this._top.data = globalThis.__wowSettings.edIn({ ...ED_DEF, title: this._config.title ?? "", theme: this._config.theme ?? "auto", language: this._config.language ?? "auto", animations: this._config.animations, double_tap_action: this._config.double_tap_action ?? "fullscreen" });
    globalThis.__wowSettings.edLink(this); // «WOW Cards settings» at the top of every editor
    this._add.hass = this._hass;
    if (this._add.value === undefined) this._add.value = "";
    const rows = normRows(this._config);
    const sig = `${rows.map((r) => r.entity).join(",")}|${[...this._open].join(",")}|${lg}`;
    if (sig !== this._sig) { this._sig = sig; this._buildItems(rows); }
    else this._forms?.forEach((f, i) => { f.hass = this._hass; f.data = this._rowData(rows[i]); this._paintHead(i, rows[i]); });
  }
  _rowData(r) {
    const conf = r.confirm === true ? "on" : r.confirm === false ? "never" : r.confirm ?? "auto";
    return { ...r, color: r.color ?? "auto", confirm: conf, duration: durObj(r.duration) };
  }
  _fromData(v, old) {
    const o = { entity: v.entity || old.entity };
    if (v.name) o.name = v.name;
    if (v.icon) o.icon = v.icon;
    if (v.color && v.color !== "auto") o.color = v.color;
    if (v.confirm && v.confirm !== "auto") o.confirm = v.confirm;
    if (kindOf(o.entity, this._hass.states[o.entity]) === "timer" && durStr(v.duration)) o.duration = durStr(v.duration);
    Object.keys(old).forEach((k) => { if (!(k in v) && !(k in o)) o[k] = old[k]; }); // keep YAML-only keys
    return o;
  }
  _paintHead(i, r) {
    const it = this._itemEls?.[i];
    if (!it) return;
    const st = this._hass.states[r.entity], kind = kindOf(r.entity, st);
    const name = r.name ?? st?.attributes?.friendly_name ?? r.entity;
    const danger = !toneOf(r.color) && DANGER.test(`${name} ${r.entity}`);
    it.style.setProperty("--rgb", toneOf(r.color) || (danger ? TONE.red : kind === "toggle" ? TONE.green : TONE.blue));
    it.querySelector(".in span").textContent = name;
    const lg = WI.lang(this._hass, this._config);
    it.querySelector(".in small").textContent = `${kindL(lg, kind)}${st ? "" : T(lg, "not_found_s")}${danger && (r.confirm ?? "auto") === "auto" ? T(lg, "hold_s") : ""}`;
  }
  _buildItems(rows) {
    this._items.innerHTML = "";
    this._forms = []; this._itemEls = [];
    const lg = WI.lang(this._hass, this._config);
    if (!rows.length) { const n = document.createElement("div"); n.className = "none"; n.textContent = T(lg, "none"); this._items.appendChild(n); return; }
    rows.forEach((r, i) => {
      const kind = kindOf(r.entity, this._hass.states[r.entity]);
      const it = document.createElement("div");
      it.className = `it${this._open.has(i) ? " open" : ""}`;
      it.innerHTML = `<div class="ih"><span class="kb">${ico(kind)}</span><span class="in"><span></span><small></small></span>
<button class="ib up" aria-label="${T(lg, "up")}" ${i === 0 ? "disabled" : ""}>${ico("up")}</button><button class="ib dn" aria-label="${T(lg, "down")}" ${i === rows.length - 1 ? "disabled" : ""}>${ico("down")}</button><button class="ib del" aria-label="${T(lg, "remove")}">${ico("trash")}</button><span class="chev">${ico("chev")}</span></div><div class="bd"></div>`;
      const mv = (j) => { const rs = normRows(this._config); [rs[i], rs[j]] = [rs[j], rs[i]]; const a = this._open.has(i), b = this._open.has(j); this._open.delete(i); this._open.delete(j); if (a) this._open.add(j); if (b) this._open.add(i); this._setRows(rs); };
      it.querySelector(".ih").addEventListener("click", (e) => {
        const b = e.target.closest(".ib");
        if (b?.classList.contains("up")) return mv(i - 1);
        if (b?.classList.contains("dn")) return mv(i + 1);
        if (b?.classList.contains("del")) { const rs = normRows(this._config); rs.splice(i, 1); this._open.clear(); return this._setRows(rs); }
        if (this._open.has(i)) this._open.delete(i); else this._open.add(i);
        this._render();
      });
      const f = document.createElement("ha-form");
      f.hass = this._hass;
      f.schema = rowSchema(kind, lg);
      f.data = this._rowData(r);
      f.computeLabel = edLabel(this);
      f.computeHelper = edHelp(this);
      f.addEventListener("value-changed", (ev) => { ev.stopPropagation(); const rs = normRows(this._config); rs[i] = this._fromData(ev.detail.value, rs[i]); this._setRows(rs); });
      it.querySelector(".bd").appendChild(f);
      this._items.appendChild(it);
      this._forms.push(f); this._itemEls.push(it);
      this._paintHead(i, r);
    });
  }
}


/* =====================================================================
 * Standalone control: custom:control-wow-button
 * ===================================================================== */
class ControlWowButton extends ControlWowCard {
  static getStubConfig(hass) {
    const ids = Object.keys(hass?.states || {}), pick = (re) => ids.find((i) => re.test(i));
    return { entity: pick(/^input_boolean\./) || pick(/^switch\./) || pick(/^light\./) || pick(/^(input_button|button|script)\./) || pick(/^timer\./) || "input_boolean.example", layout: "button" };
  }
  static getConfigElement() { return document.createElement("control-wow-button-editor"); }
  setConfig(c) {
    if (!c || !c.entity) throw new Error(T(WI.lang(this._hass, c), "err_entity"));
    const cfg = { ...c };
    delete cfg.entities;
    super.setConfig(cfg);
  }
}

const LAY_OPTS = ["auto", "button", "row", "wide"];
const BTN_ED_CSS = `
:host{display:block}
.tl{font-size:14px;font-weight:500;color:var(--primary-text-color);margin:2px 0 10px}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.o{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 4px 8px;border-radius:12px;border:1px solid var(--divider-color,rgba(127,127,127,.25));color:var(--primary-text-color);font-size:12.5px;font-weight:500;transition:border-color .2s,background .2s,transform .15s;-webkit-tap-highlight-color:transparent}
.o:hover{border-color:var(--primary-color)}
.o:active{transform:scale(.96)}
.o:focus-visible{box-shadow:0 0 0 2px var(--primary-color)}
.o.on{border-color:var(--primary-color);background:color-mix(in srgb,var(--primary-color) 12%,transparent);box-shadow:inset 0 0 0 1px var(--primary-color)}
.pv{height:34px;display:grid;place-items:center}
.m{position:relative;border-radius:6px;border:1.5px solid currentColor;opacity:.75;display:flex;align-items:center;gap:3px;box-sizing:border-box}
.m i{display:block;border-radius:50%;background:var(--primary-color)}
.m b{display:block;height:3px;border-radius:2px;background:currentColor;opacity:.6}
.m u{display:block;margin-left:auto;width:9px;height:5px;border-radius:3px;background:var(--primary-color)}
.mb{width:34px;height:30px;flex-direction:column;justify-content:center}
.mb i{width:11px;height:11px}.mb b{width:16px}
.mr{width:44px;height:14px;padding:0 3px}
.mr i{width:7px;height:7px}.mr b{width:16px}
.mw{width:52px;height:26px;padding:0 4px}
.mw i{width:13px;height:13px}.mw b{width:18px;height:4px}
.ma{width:34px;height:30px;justify-content:center;border-style:dashed}
.ma i{width:10px;height:10px}
.desc{font-size:12px;color:var(--secondary-text-color);margin:8px 0 16px;min-height:16px}
`;
const BTN_SCHEMA = (kind, lg) => [
  { name: "entity", required: true, selector: { entity: { filter: [{ domain: ED_DOMS }, { domain: "sensor", device_class: "timestamp" }] } } },
  { name: "name", selector: { text: {} } },
  { type: "grid", name: "", flatten: true, schema: [{ name: "icon", selector: { icon: {} } }, { name: "color", selector: S_SEL(COLORS(lg)) }] },
  ...(kind === "countdown" || kind === "info" ? [] : [{ name: "confirm", selector: S_SEL(CONF(lg)) }]),
  ...(kind === "timer" ? [{ name: "duration", selector: { duration: {} } }] : []),
  { name: "double_tap_action", selector: DBL_SEL(lg) },
  { type: "expandable", name: "", flatten: true, title: T(lg, "appearance"), schema: [
    { name: "default_range", selector: S_SEL([["24h", T(lg, "r_24h")], ["7d", T(lg, "r_7d")]]) },
    { name: "theme", selector: THEME_SEL(lg) },
    { name: "language", selector: LANG_SEL(lg) },
    { name: "animations", selector: globalThis.__wowSettings.animSel(lg) },
  ] },
];
class ControlWowButtonEditor extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: "open" }); }
  setConfig(c) { this._config = { ...c }; this._render(); }
  set hass(h) { this._hass = h; this._render(); }
  _emit(v) {
    const o = { ...v };
    if (o.color === "auto") delete o.color;
    if (o.confirm === "auto") delete o.confirm;
    if (o.layout === "auto") delete o.layout;
    if (o.theme === "auto") delete o.theme;
    if (o.language === "auto") delete o.language;
    if (o.animations === true) delete o.animations;
    if (o.double_tap_action === "fullscreen") delete o.double_tap_action;
    if (o.default_range === "24h") delete o.default_range;
    const k = kindOf(o.entity, this._hass?.states[o.entity]);
    if (k === "timer" && durStr(o.duration)) o.duration = durStr(o.duration); else delete o.duration;
    Object.keys(o).forEach((x) => { if (o[x] === "" || o[x] === undefined || o[x] === null) delete o[x]; });
    this._config = o;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: globalThis.__wowSettings.edOut(o) }, bubbles: true, composed: true }));
    this._render();
  }
  async _render() {
    if (!this._hass || !this._config) return;
    if (!customElements.get("ha-form") && !this._loading) {
      this._loading = true;
      try { const h = await window.loadCardHelpers?.(); const e = await h?.createCardElement({ type: "entities", entities: [] }); await e?.constructor?.getConfigElement?.(); } catch (e) { /* card helpers unavailable */ }
    }
    const sr = this.shadowRoot, lg = WI.lang(this._hass, this._config);
    if (!this._form) {
      const mini = { auto: '<span class="m ma"><i></i></span>', button: '<span class="m mb"><i></i><b></b></span>', row: '<span class="m mr"><i></i><b></b><u></u></span>', wide: '<span class="m mw"><i></i><b></b><u></u></span>' };
      sr.innerHTML = `<style>${BTN_ED_CSS}</style><div class="tl"></div><div class="grid" role="radiogroup">${LAY_OPTS.map((k) => `<button class="o" role="radio" data-l="${k}"><span class="pv">${mini[k]}</span><span class="ol"></span></button>`).join("")}</div><div class="desc"></div>`;
      this._opts = [...sr.querySelectorAll(".o")];
      this._desc = sr.querySelector(".desc");
      sr.querySelector(".grid").addEventListener("click", (e) => { const b = e.target.closest(".o"); if (b) this._emit({ ...this._config, layout: b.dataset.l }); });
      this._form = document.createElement("ha-form");
      const lab = edLabel(this);
      this._form.computeLabel = (s) => (s.name === "entity" ? T(WI.lang(this._hass, this._config), "what_controls") : lab(s));
      this._form.computeHelper = edHelp(this);
      this._form.addEventListener("value-changed", (ev) => { ev.stopPropagation(); this._emit({ ...this._config, ...ev.detail.value }); });
      sr.appendChild(this._form);
    }
    const lay = LAYS.includes(this._config.layout) ? this._config.layout : "auto";
    if (lg !== this._lg) {
      this._lg = lg;
      sr.querySelector(".tl").textContent = T(lg, "l_layout");
      sr.querySelector(".grid").setAttribute("aria-label", T(lg, "l_layout"));
      this._opts.forEach((b) => { b.querySelector(".ol").textContent = T(lg, `lay_${b.dataset.l}`); });
    }
    this._opts.forEach((b) => { const on = b.dataset.l === lay; b.classList.toggle("on", on); b.setAttribute("aria-checked", on); });
    this._desc.textContent = T(lg, `lay_${lay}_d`);
    const kind = kindOf(this._config.entity, this._hass.states[this._config.entity]);
    this._form.hass = this._hass;
    globalThis.__wowDevice.form(this._form, BTN_SCHEMA(kind, lg), lg, LAY_OPTS.map((k) => [k, T(lg, `lay_${k}`)]));
    const c = this._config;
    this._form.data = globalThis.__wowSettings.edIn({ ...c, color: c.color ?? "auto", confirm: c.confirm === true ? "on" : c.confirm === false ? "never" : c.confirm ?? "auto", duration: durObj(c.duration), theme: c.theme ?? "auto", language: c.language ?? "auto", animations: c.animations ?? true, double_tap_action: c.double_tap_action ?? "fullscreen", default_range: c.default_range ?? "24h" });
    globalThis.__wowSettings.edLink(this); // «WOW Cards settings» at the top of every editor
  }
}


/* =====================================================================
 * Detail dialog: double tap or right click
 * ===================================================================== */
const BAD = ["unavailable", "unknown"];
const DBL_MS = 250;
let DLG_UID = 0;
const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const fWdS = (t, lang) => { const s = new Date(t).toLocaleDateString(lang, { weekday: "short" }).replace(".", ""); return s.charAt(0).toUpperCase() + s.slice(1); };
const fDay = (t, lang) => new Date(t).toLocaleDateString(lang, { day: "numeric", month: "short" }).replace(".", "");
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const RANGES = { "24h": 1, "7d": 1 };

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
/* history rows -> spans {a, b, k} */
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
/* hourly (24 h) or daily (7 days) buckets */
function buckets(range, t1, lang, tl) {
  const out = [];
  if (range === "7d") {
    const d0 = startOfDay(t1) - 6 * DAY;
    for (let i = 0; i < 7; i++) { const a = new Date(d0); a.setDate(a.getDate() + i); const b = new Date(a); b.setDate(b.getDate() + 1); out.push({ a: a.getTime(), b: b.getTime(), label: i === 6 ? T(tl, "today") : fWdS(a, lang), tip: i === 6 ? T(tl, "today") : `${fWdS(a, lang)} ${fDay(a, lang)}`, n: 0 }); }
  } else {
    const h = new Date(t1); h.setMinutes(0, 0, 0);
    const last = h.getTime();
    for (let i = 23; i >= 0; i--) { const a = last - i * HR; out.push({ a, b: a + HR, hour: new Date(a).getHours(), tip: `${WI.time(a, lang)} – ${WI.time(a + HR, lang)}`, n: 0 }); }
  }
  return out;
}

const DLG_CSS = `
:host{position:fixed;inset:0;z-index:10000;display:block}
.ov{position:absolute;inset:0;background:#0b0c10;color:#fff;font-family:var(--ha-font-family-body,var(--primary-font-family,Roboto,-apple-system,"Segoe UI",sans-serif));-webkit-font-smoothing:antialiased;overflow:hidden;--acc:rgb(var(--rgb));--rgb:${TONE.blue}}
.ov.closing{pointer-events:none}
.ov::before{content:"";position:absolute;inset:0;background:radial-gradient(80% 50% at 50% -5%,rgba(var(--rgb),.26),transparent 70%);opacity:.5;transition:opacity .6s,background .6s;pointer-events:none}
.ov.on::before{opacity:1}
.ov.off::before{opacity:.15}
.scroll{position:absolute;inset:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.in{position:relative;max-width:720px;margin:0 auto;padding:calc(env(safe-area-inset-top,0px) + 14px) 16px calc(env(safe-area-inset-bottom,0px) + 30px);box-sizing:border-box;animation:fadein .4s .08s both}
.top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.nm{font-size:20px;font-weight:600;line-height:1.25}
.dt{font-size:13px;opacity:.6;margin-top:3px}
.x{all:unset;cursor:pointer;width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.1);display:grid;place-items:center;flex:none;transition:transform .2s,background .2s}
.x:hover{background:rgba(255,255,255,.18)}.x:active{transform:scale(.9)}.x:focus-visible{box-shadow:0 0 0 2px #fff}
.x .ico{width:20px;height:20px;stroke-width:2.2}
.hero{display:flex;flex-direction:column;align-items:center;text-align:center;padding:18px 0 6px}
.hic{position:relative;width:min(132px,36vw);aspect-ratio:1;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.06);color:rgba(255,255,255,.55);--mdc-icon-size:min(60px,16vw);transition:background .4s,color .4s,box-shadow .5s}
.hic .ico{width:46%;height:46%}
.hic .fi{width:100%;height:100%}
.ov.on .hic{background:rgba(var(--rgb),.2);color:var(--acc);box-shadow:0 0 70px rgba(var(--rgb),.4)}
.ov.off .hic{opacity:.5}
.ring{position:relative;width:min(240px,64vw);aspect-ratio:1}
.ring svg{width:100%;height:100%;transform:rotate(-90deg);overflow:visible}
.ring .tr{fill:none;stroke:rgba(255,255,255,.08);stroke-width:6}
.ring .pr{fill:none;stroke:rgb(var(--rgb));stroke-width:6;stroke-linecap:round;stroke-dasharray:100;stroke-dashoffset:100;filter:drop-shadow(0 0 6px rgba(var(--rgb),.55));transition:stroke .4s}
.ring .ct{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}
.ring .big{font-size:clamp(40px,13vw,62px);font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:-.02em;line-height:1;opacity:.5;transition:color .4s,opacity .4s}
.ov.on .ring .big{opacity:1;color:var(--acc)}
.ov.ph-last .ring .big{animation:beat 1s ease-in-out infinite}
.ring .sm{font-size:13px;opacity:.6;font-variant-numeric:tabular-nums}
.hst{display:inline-flex;align-items:center;gap:7px;margin-top:14px;padding:7px 15px;border-radius:999px;background:rgba(255,255,255,.08);font-weight:600;font-size:15px;transition:background .4s,color .4s}
.hst:empty{display:none}
.ov.on .hst{background:rgba(var(--rgb),.16);color:var(--acc)}
.hsub{font-size:14px;opacity:.72;margin-top:9px;min-height:19px;font-variant-numeric:tabular-nums}
.hsub.err{opacity:1;color:rgb(${TONE.red})}
.hsub.ok{opacity:1;color:var(--acc);font-weight:600}
.acts{display:flex;gap:10px;margin-top:18px;justify-content:center;flex-wrap:wrap}
.ba{all:unset;box-sizing:border-box;cursor:pointer;position:relative;overflow:hidden;min-width:190px;height:56px;padding:0 26px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;gap:9px;background:rgb(var(--rgb));color:#0b0d12;font-weight:600;font-size:16px;box-shadow:0 10px 30px rgba(var(--rgb),.3);transition:transform .15s,background .3s,box-shadow .3s,color .3s;touch-action:manipulation;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
.ba.neutral{background:rgba(255,255,255,.1);color:#fff;box-shadow:none}
.ba.sm{min-width:0;padding:0 22px}
.ba .hf{position:absolute;inset:0;background:rgba(255,255,255,.38);transform:scaleX(0);transform-origin:left;transition:transform .18s ease-out}
.ba.holding .hf{transform:scaleX(1);transition:transform var(--hold,.7s) linear}
.ba>*:not(.hf){position:relative}
.ba:active{transform:scale(.97)}
.ba:focus-visible{outline:3px solid #fff;outline-offset:3px}
.ba .ico{width:20px;height:20px;stroke-width:2.4}
.ba.hide{display:none}
.ba.busy::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.35),transparent);animation:sweep 1s linear infinite}
.ba.done{animation:pop .45s cubic-bezier(.2,.9,.3,1.4)}
.ba.nudge{animation:nudge .42s ease-in-out}
.hint{font-size:12.5px;opacity:.55;margin-top:10px;min-height:16px;transition:opacity .2s}
.hint.on{opacity:1;color:var(--acc)}
.rgs{position:sticky;top:0;z-index:3;display:flex;gap:6px;padding:10px 0;margin:16px 0 0}
.rgs::before{content:"";position:absolute;left:-16px;right:-16px;top:0;bottom:-14px;background:linear-gradient(#0b0c10 75%,transparent);opacity:0;transition:opacity .2s;z-index:-1}
.rgs.stuck::before{opacity:1}
.rg{all:unset;cursor:pointer;flex:1;text-align:center;padding:9px 0;border-radius:999px;background:rgba(255,255,255,.07);font-size:13.5px;font-weight:500;transition:background .3s,color .3s,transform .2s;-webkit-tap-highlight-color:transparent}
.rg:active{transform:scale(.95)}.rg:focus-visible{box-shadow:0 0 0 2px #fff}
.rg.on{background:rgb(var(--rgb));color:#0b0d12}
.panel{margin-top:12px;min-height:40vh}
.card{background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.08);border-radius:20px;padding:14px 16px;margin-bottom:12px}
.card h3{margin:0 0 10px;font-size:11.5px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;opacity:.6;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.leg{margin-left:auto;display:flex;gap:10px;text-transform:none;letter-spacing:0;font-weight:500;font-size:11.5px}
.leg span{display:flex;align-items:center;gap:4px}
.leg b{display:inline-block;width:10px;height:10px;border-radius:3px}
.enter .card{animation:upin .5s cubic-bezier(.2,.8,.2,1) both}
.enter .card:nth-child(2){animation-delay:.05s}.enter .card:nth-child(3){animation-delay:.1s}.enter .card:nth-child(4){animation-delay:.15s}
.enter .seg{animation:grow .65s cubic-bezier(.2,.8,.2,1) both;transform-box:fill-box;transform-origin:left}
.enter .bar{animation:growy .6s cubic-bezier(.2,.8,.2,1) both;transform-box:fill-box;transform-origin:bottom}
.ins{font-size:15.5px;line-height:1.55}
.ins b{font-weight:600;color:var(--acc)}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}
.st{background:rgba(255,255,255,.06);border-radius:14px;padding:10px 12px;min-width:0;position:relative;overflow:hidden}
.st::after{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:rgb(var(--c));opacity:.8}
.st .l{font-size:12px;opacity:.65}
.st .v{font-size:20px;font-weight:500;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.st .s{font-size:12px;opacity:.65;margin-top:1px}
.chart{position:relative;touch-action:pan-y;user-select:none;-webkit-user-select:none;cursor:crosshair}
.chart svg{display:block;width:100%;overflow:visible}
.chart text{fill:#fff;font-family:inherit}
.ax{font-size:10.5px;opacity:.5}
.dl{font-size:11.5px;opacity:.75}
.nv{font-size:10.5px;font-weight:600;opacity:.8}
.cur{stroke:rgba(255,255,255,.6);stroke-width:1;stroke-dasharray:3 3}
.tip{position:absolute;top:0;left:0;transform:translate(-50%,-100%);background:rgba(16,19,27,.94);border-radius:10px;padding:5px 10px;font-size:12.5px;white-space:nowrap;pointer-events:none;border:1px solid rgba(255,255,255,.14);line-height:1.35;z-index:2}
.tip b{font-weight:600}
.ev{display:flex;flex-direction:column}
.e{display:flex;align-items:center;gap:12px;padding:10px 2px;border-top:1px solid rgba(255,255,255,.06);font-size:14px}
.e:first-child{border-top:0}
.e .d{width:30px;height:30px;border-radius:50%;flex:none;display:grid;place-items:center;background:rgba(var(--c),.15);color:rgb(var(--c))}
.e .d .ico{width:15px;height:15px;stroke-width:2.3}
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
.ico{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;overflow:visible}
.ico .f{fill:currentColor;stroke:none}
.fi{display:grid;place-items:center}
/* light theme */
.ov.lt{background:#f3f5f9;color:#1b1f2a;--acc:color-mix(in srgb,rgb(var(--rgb)) 72%,#000)}
.ov.lt::before{opacity:.35}.ov.lt.on::before{opacity:.7}
.lt .x{background:rgba(15,23,42,.06)}.lt .x:hover{background:rgba(15,23,42,.1)}
.lt .hic{background:rgba(15,23,42,.05);color:rgba(15,23,42,.5)}
.lt.on .hic{box-shadow:0 0 50px rgba(var(--rgb),.3)}
.lt .ring .tr{stroke:rgba(15,23,42,.08)}
.lt .hst{background:rgba(15,23,42,.06)}
.lt .ba.neutral{background:rgba(15,23,42,.08);color:#1b1f2a}
.lt .ba:focus-visible{outline-color:#1b1f2a}
.lt .hsub.err{color:#b91c1c}
.lt .rgs::before{background:linear-gradient(#f3f5f9 75%,transparent)}
.lt .rg{background:rgba(15,23,42,.06)}
.lt .rg.on{background:rgb(var(--rgb));color:#0b0d12}
.lt .card{background:rgba(255,255,255,.8);border-color:rgba(15,23,42,.07);box-shadow:0 1px 3px rgba(15,23,42,.05)}
.lt .st{background:rgba(15,23,42,.04)}
.lt .chart text{fill:#1b1f2a}
.lt .cur{stroke:rgba(15,23,42,.45)}
.lt .tip{background:rgba(255,255,255,.97);border-color:rgba(15,23,42,.1);color:#1b1f2a;box-shadow:0 4px 14px rgba(15,23,42,.12)}
.lt .e{border-top-color:rgba(15,23,42,.07)}
.lt .e .d,.lt .e .r.now{color:color-mix(in srgb,rgb(var(--c)) 72%,#000)}
.lt .skel{background:linear-gradient(90deg,rgba(15,23,42,.04),rgba(15,23,42,.09),rgba(15,23,42,.04));background-size:200% 100%}
.lt .btn{background:rgba(15,23,42,.07)}.lt .btn:hover{background:rgba(15,23,42,.11)}
.noanim *{animation:none !important}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none !important}}
@keyframes fadein{from{opacity:0}}
@keyframes upin{from{opacity:0;transform:translateY(14px)}}
@keyframes grow{from{transform:scaleX(0)}}
@keyframes growy{from{transform:scaleY(0)}}
@keyframes sk{from{background-position:200% 0}to{background-position:-200% 0}}
@keyframes sweep{from{transform:translateX(-100%)}to{transform:translateX(100%)}}
@keyframes pop{40%{transform:scale(1.08)}}
@keyframes beat{50%{transform:scale(1.06)}}
@keyframes nudge{20%,60%{transform:translateX(-5px)}40%,80%{transform:translateX(5px)}}
`;

class ControlWowDialog extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: "open" }); this._tok = 0; this._uid = ++DLG_UID; }
  get S() { return this._card._S[this._i]; }
  get lang() { return this._card._lang; }
  get tl() { return this._card._tl; }
  _t(k, v) { return this._card._t(k, v); }
  get ink() { return this._lt ? "15,23,42" : "255,255,255"; }
  open(card, i, rect) {
    this._card = card; this._i = i;
    const c = card._config, S = this.S, r = this.shadowRoot, t = (k) => this._t(k);
    this._r = c.default_range === "7d" ? "7d" : "24h";
    this._kind = S.kind;
    const vis = S.kind === "timer"
      ? '<div class="ring"><svg viewBox="0 0 100 100"><circle class="tr" cx="50" cy="50" r="46"/><circle class="pr" cx="50" cy="50" r="46" pathLength="100"/></svg><div class="ct"><span class="big"></span><span class="sm"></span></div></div>'
      : '<div class="hic"></div>';
    r.innerHTML = `<style>${DLG_CSS}</style>
<div class="ov" role="dialog" aria-modal="true" lang="${this.tl}">
  <div class="scroll"><div class="in">
    <div class="top"><div><div class="nm"></div><div class="dt"></div></div><button class="x" aria-label="${t("close")}">${ico("x")}</button></div>
    <div class="hero">
      ${vis}
      <div class="hst"></div><div class="hsub"></div>
      <div class="acts"><button class="ba main"><span class="hf"></span><span class="bi"></span><span class="bl"></span></button><button class="ba neutral sm cancel hide">${ico("x")}<span>${t("cancel")}</span></button></div>
      <div class="hint"></div>
    </div>
    <nav class="rgs">${Object.keys(RANGES).map((k) => `<button class="rg" data-r="${k}">${t(`r_${k}`)}</button>`).join("")}</nav>
    <div class="panel"></div>
    <div class="foot"><span class="upd"></span><button class="btn mi">${t("more_info")}</button></div>
  </div></div>
</div>`;
    const $ = (s) => r.querySelector(s);
    this._el = { ov: $(".ov"), scroll: $(".scroll"), panel: $(".panel"), nm: $(".nm"), dt: $(".dt"), hic: $(".hic"), big: $(".big"), sm: $(".sm"), pr: $(".pr"), hst: $(".hst"), hsub: $(".hsub"), main: $(".ba.main"), bi: $(".bi"), bl: $(".bl"), cancel: $(".cancel"), hint: $(".hint"), rgs: [...r.querySelectorAll(".rg")], nav: $(".rgs"), upd: $(".upd") };
    const e = this._el;
    if (e.hic) {
      if (customElements.get("ha-state-icon")) e.icon = document.createElement("ha-state-icon");
      else { e.icon = document.createElement("span"); e.icon.className = "fi"; e.icon.innerHTML = ico(S.kind); }
      e.hic.appendChild(e.icon);
    }
    e.ov.classList.toggle("noanim", c.animations === false);
    $(".x").addEventListener("click", () => this.close());
    globalThis.__wowSwipe?.($(".ov"), $(".scroll"), () => this.close());
    $(".mi").addEventListener("click", () => { card._moreInfo(i); this.close(); });
    e.cancel.addEventListener("click", () => { vibrate(8); card._do(i, "cancel"); });
    this._bindMain();
    e.rgs.forEach((b) => b.addEventListener("click", () => this.setRange(b.dataset.r)));
    let sx = null, sy = 0;
    e.panel.addEventListener("pointerdown", (ev) => { if (ev.target.closest(".chart")) { sx = null; return; } sx = ev.clientX; sy = ev.clientY; });
    e.panel.addEventListener("pointerup", (ev) => { if (sx === null) return; const dx = ev.clientX - sx, dy = ev.clientY - sy; sx = null; if (Math.abs(dx) > 70 && Math.abs(dy) < 45) this.setRange(dx < 0 ? "7d" : "24h"); });
    this._onKey = (ev) => { if (ev.key === "Escape") this.close(); };
    document.addEventListener("keydown", this._onKey);
    e.scroll.addEventListener("scroll", () => e.nav.classList.toggle("stuck", e.scroll.scrollTop > e.nav.offsetTop - 2), { passive: true });
    this._ro = new ResizeObserver(() => { const w = e.panel.clientWidth; if (w && w !== this._lw) { this._lw = w; this._mount(); } });
    this._ro.observe(e.panel);
    this._prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    this.refresh();
    this.setRange(this._r, true);
    $(".x").focus({ preventScroll: true });
    if (rect && c.animations !== false && e.ov.animate) {
      const W = window.innerWidth, H = window.innerHeight;
      this._from = `inset(${Math.max(0, rect.top)}px ${Math.max(0, W - rect.right)}px ${Math.max(0, H - rect.bottom)}px ${Math.max(0, rect.left)}px round 14px)`;
      e.ov.animate([{ clipPath: this._from }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }], { duration: 440, easing: "cubic-bezier(.2,.85,.25,1)" });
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
    const e = this._el;
    if (instant || !this._from || !e?.ov.animate) return done();
    e.ov.classList.add("closing");
    const rc = this._card._rowEls?.[this._i]?.getBoundingClientRect();
    let to = this._from;
    if (rc && rc.width) { const W = window.innerWidth, H = window.innerHeight; to = `inset(${Math.max(0, rc.top)}px ${Math.max(0, W - rc.right)}px ${Math.max(0, H - rc.bottom)}px ${Math.max(0, rc.left)}px round 14px)`; }
    const a = e.ov.animate([{ clipPath: "inset(0px 0px 0px 0px round 0px)", opacity: 1 }, { clipPath: to, opacity: 0.4 }], { duration: 320, easing: "cubic-bezier(.4,0,.6,1)", fill: "forwards" });
    a.onfinish = done;
  }
  _bindMain() {
    const b = this._el.main, card = this._card;
    let t = null, fired = false;
    const stop = () => { clearTimeout(t); t = null; b.classList.remove("holding"); };
    b.addEventListener("pointerdown", () => {
      fired = false;
      const S = this.S;
      if (!S?.act || !card._needHold(S)) return;
      b.style.setProperty("--hold", `${HOLD_MS}ms`);
      b.classList.add("holding");
      vibrate(6);
      t = setTimeout(() => { t = null; fired = true; b.classList.remove("holding"); b.classList.add("done"); setTimeout(() => b.classList.remove("done"), 450); vibrate(20); card._do(this._i, this.S?.act); }, HOLD_MS);
    });
    b.addEventListener("pointerup", stop);
    b.addEventListener("pointerleave", stop);
    b.addEventListener("pointercancel", stop);
    b.addEventListener("contextmenu", (ev) => ev.preventDefault());
    b.addEventListener("click", (ev) => {
      if (fired) { fired = false; return; }
      const S = this.S;
      if (!S?.act) return;
      if (card._needHold(S) && ev.detail !== 0) {
        vibrate([6, 40, 6]);
        b.classList.remove("nudge"); void b.offsetWidth; b.classList.add("nudge");
        const h = this._el.hint; h.classList.add("on"); clearTimeout(this._hT); this._hT = setTimeout(() => h.classList.remove("on"), 2200);
        return;
      }
      vibrate(8);
      card._do(this._i, S.act);
    });
  }

  refresh() {
    if (!this._card || this._closing || !this._el) return;
    const S = this.S, e = this._el, card = this._card, lang = this.lang, t = (k, v) => this._t(k, v);
    if (!S) return;
    const lt = card._dark === false;
    if (lt !== this._lt) { this._lt = lt; e.ov.classList.toggle("lt", lt); this._mount(); }
    if (!S.unavail) this._tone = S.kind === "timer" ? (toneOf(S.r.color) || (S.danger ? TONE.red : TONE.blue)) : S.tone;
    e.ov.style.setProperty("--rgb", S.tone);
    e.ov.classList.toggle("on", !!S.active && !S.unavail);
    e.ov.classList.toggle("off", !!S.unavail);
    e.ov.classList.toggle("ph-last", S.phase === "last");
    e.ov.setAttribute("aria-label", S.name);
    e.nm.textContent = S.name;
    e.dt.textContent = `${kindL(this.tl, S.kind)} · ${new Date().toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" })}`;
    // icon and big readout
    if (e.icon && e.icon.tagName !== "SPAN") { e.icon.hass = card._hass; e.icon.stateObj = S.st; if (S.r.icon) e.icon.icon = S.r.icon; }
    if (e.big) {
      e.big.textContent = S.right || "–:––";
      e.sm.textContent = S.ts === "idle" ? (S.flash === "finished" ? "" : t("ready_start")) : S.total ? t("of_total", { t: fClock(S.total) }) : "";
      this._ring(S);
    }
    // state
    let chip = "";
    const W = words(this.tl, S.d);
    if (S.unavail) chip = t(S.missing ? "not_found" : "unavailable");
    else if (S.kind === "toggle") chip = S.on ? W[0] : W[1];
    else if (S.kind === "script") chip = S.pillSt === "run" ? t("running") : "";
    else if (S.kind === "timer") chip = t(S.flash === "finished" ? "reached_zero" : S.ts === "active" ? "running" : S.ts === "paused" ? "paused" : "stopped");
    else if (S.kind === "countdown") chip = S.active ? t("k_countdown") : "";
    e.hst.textContent = chip;
    let sub = S.kind === "timer" && S.flash === "finished" ? "" : S.sub;
    if (S.kind === "toggle" && !S.msg && !S.pending && sub.includes(" · ")) sub = cap(sub.split(" · ").slice(1).join(" · ")); // the state is already shown in the label
    e.hsub.textContent = sub;
    e.hsub.className = `hsub ${S.subCls === "err" ? "err" : S.subCls === "ok" && S.kind !== "timer" ? "ok" : ""}`;
    // actions
    let label = "", icon = "", neutral = false;
    if (S.act && !S.unavail) {
      if (S.kind === "toggle") { label = cap(card._verb(S.act, S.d)); neutral = S.on; icon = S.on ? "" : ""; }
      else if (S.kind === "button" || S.kind === "script") { label = S.pill; icon = S.pillSt === "done" ? "check" : S.pillSt === "run" ? "stop" : ""; neutral = S.pillSt === "run"; }
      else if (S.kind === "timer") { label = t(S.ts === "active" ? "pause_b" : S.ts === "paused" ? "resume" : "start_b"); icon = S.ts === "active" ? "pause" : "play"; neutral = S.ts === "active"; }
    }
    e.main.classList.toggle("hide", !label);
    e.main.classList.toggle("neutral", neutral);
    e.main.classList.toggle("busy", !!S.pending);
    const k = `${label}|${icon}`;
    if (k !== this._bk) { this._bk = k; e.bi.innerHTML = icon ? ico(icon) : ""; e.bl.textContent = label; }
    const need = card._needHold(S);
    e.main.setAttribute("aria-label", `${label} ${S.name}${need ? t("hold_p") : ""}`);
    e.cancel.classList.toggle("hide", !(S.kind === "timer" && S.canCancel && !S.unavail));
    if (!e.hint.classList.contains("on")) e.hint.textContent = need && label ? t("hold_to", { v: card._verb(S.act, S.d) }) : S.unavail ? t("back_online") : "";
    e.upd.textContent = S.st ? t("last_change", { t: fTime(Date.parse(S.st.last_changed), lang) }) : "";
    // reload history when the state changes
    const sig = S.st ? `${S.st.state}|${S.st.last_changed}` : "";
    if (this._sig && sig !== this._sig) { clearTimeout(this._relT); this._relT = setTimeout(() => this._load(true), 1500); }
    this._sig = sig;
  }
  /* The ring drains with a linear transition from the remaining time to 0 */
  _ring(S) {
    const pr = this._el.pr, a = S.st?.attributes || {};
    const key = S.unavail ? "x" : `${S.ts}|${a.finishes_at}|${a.remaining}|${S.flash}`;
    if (key === this._rk) return;
    this._rk = key;
    pr.style.transition = "none";
    const p = S.unavail ? 0 : S.flash === "finished" ? 0 : S.ts === "idle" ? 1 : S.p;
    pr.style.strokeDashoffset = ((1 - p) * 100).toFixed(2);
    if (S.ts === "active" && S.rem > 0) {
      void pr.getBoundingClientRect();
      pr.style.transition = `stroke-dashoffset ${(S.rem / 1000).toFixed(2)}s linear, stroke .4s`;
      pr.style.strokeDashoffset = "100";
    }
    pr.style.opacity = S.ts === "idle" && S.flash !== "finished" ? ".25" : "1";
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
    const tok = ++this._tok, card = this._card, p = this._el.panel, S = this.S;
    if (!quiet) {
      p.classList.remove("enter");
      p.innerHTML = `<div class="card"><div class="skel s"></div></div><div class="card"><div class="skel"></div></div><div class="card"><div class="skel"></div></div>`; globalThis.__wowView.show(p, card._tl);
    }
    let out;
    try {
      const now = Date.now(), t0 = this._r === "7d" ? startOfDay(now) - 6 * DAY : now - 24 * HR;
      if (!card._hass.callWS) throw new Error("no websocket");
      const rows = await fetchRows(card._hass, S.r.entity, t0, now);
      if (tok !== this._tok || this._closing) return;
      out = this._build(rows, t0, now);
    } catch (err) {
      console.error("control-wow-card", err);
      out = { html: `<div class="card"><div class="empty">${this._t("hist_error")}</div><div style="margin-top:12px"><button class="btn retry">${this._t("retry")}</button></div></div>`, charts: [] };
    }
    if (tok !== this._tok || this._closing) return;
    p.innerHTML = out.html;
    p.querySelector(".retry")?.addEventListener("click", () => this._load());
    this._charts = out.charts;
    if (!quiet && card._config.animations !== false) { void p.offsetWidth; p.classList.add("enter"); }
    this._lw = p.clientWidth;
    this._mount();
  }
  _mount() { (this._charts || []).forEach((c) => { const h = this._el?.panel.querySelector(c.sel); if (h) this[c.type === "bars" ? "_bars" : "_timeline"](h, c.spec); }); }
  _box(title, body, extra = "") { return `<div class="card">${title ? `<h3>${title}${extra}</h3>` : ""}${body}</div>`; }
  _stat(l, v, s, c) { return `<div class="st" style="--c:${c}"><div class="l">${l}</div><div class="v">${v}</div>${s ? `<div class="s">${s}</div>` : ""}</div>`; }
  _ev(c, icn, title, sub, right, live) { return `<div class="e" style="--c:${c}"><span class="d">${ico(icn)}</span><span class="w">${title}<small>${sub}</small></span><span class="r${live ? " now" : ""}">${right}</span></div>`; }
  _when(t) { const lang = this.lang; return this._r === "24h" && startOfDay(t) === startOfDay(Date.now()) ? fTime(t, lang) : `${fWdS(t, lang)} ${fTime(t, lang)}`; }
  _empty(txt) { return { html: this._box("", `<div class="empty">${txt}</div>`), charts: [] }; }

  _build(rows, t0, t1) {
    // Returns HTML: translated strings are static; history states go through esc().
    const S = this.S, tone = this._tone || TONE.blue, lang = this.lang, tl = this.tl, t = (k, v) => this._t(k, v);
    const rg = t(`r_${this._r}_long`), X = (n) => t("times", { n });
    if (!rows.length) return this._empty(t("no_hist"));
    const offSegs = segsOf(rows, t0, t1, (s) => (BAD.includes(s) ? "off" : "x")).filter((g) => g.k === "off");
    const offMs = offSegs.reduce((x, g) => x + g.b - g.a, 0);
    const offTxt = offMs > MIN ? t("off_txt", { d: fDurW(offMs) }) : "";
    const days = this._r === "7d" ? buckets("7d", t1, lang, tl).map((b) => ({ a: b.a, b: b.b, label: b.label })) : [{ a: t0, b: t1, label: "" }];

    /* ----- switches and scripts: on/off timeline ----- */
    if (S.kind === "toggle" || S.kind === "script") {
      const segs = segsOf(rows, t0, t1, (s) => (BAD.includes(s) ? "off" : s === "on" ? "on" : "idle"));
      const ons = segs.filter((g) => g.k === "on"), started = ons.filter((g) => g.a > t0 + 1000);
      const total = ons.reduce((x, g) => x + g.b - g.a, 0);
      const longest = ons.reduce((m, g) => (!m || g.b - g.a > m.b - m.a ? g : m), null);
      const span = t1 - Math.max(t0, rows[0].t);
      const script = S.kind === "script";
      const part = script ? t("p_run") : t(VERB.on(S.d) === "v_on_l" ? "p_on_l" : "p_on");
      const onW = script ? t("on_run") : words(tl, S.d)[0].toLowerCase();
      let ins;
      if (!started.length && !total) ins = t("ins_none", { rg, p: part });
      else if (script) {
        ins = t("ins_script", { rg, x: X(started.length) });
        ins += started.length ? t("ins_avg", { d: fDurW(total / Math.max(1, ons.length)) }) : ".";
      } else {
        ins = t("ins_toggle", { rg, p: part, x: X(started.length), on: onW, d: fDurW(total) });
        if (longest && started.length > 1) {
          const w = this._when(longest.a), sp = w.indexOf(" "), d = fDurW(longest.b - longest.a);
          ins += sp > 0 ? t("ins_long_day", { wd: tl === "en" ? w.slice(0, sp) : w.slice(0, sp).toLowerCase(), t: w.slice(sp + 1), d }) : t("ins_long", { t: w, d });
        }
      }
      if (S.on && !S.unavail && !script) ins += t("ins_now", { on: onW, d: fDurW(t1 - (Date.parse(S.st.last_changed) || t1)) });
      ins += offTxt;
      const leg = `<span class="leg"><span><b style="background:rgb(${tone})"></b>${cap(onW)}</span>${offMs ? `<span><b style="background:rgba(${TONE.grey},.55)"></b>${t("unavailable")}</span>` : ""}</span>`;
      const stats = [
        this._stat(t(script ? "s_runs" : "s_times"), `${started.length}`, started.length ? t("last_f", { w: this._when(started[started.length - 1].a) }) : t("none_f"), tone),
        this._stat(script ? t("s_runtime") : t("s_time_on", { on: onW }), fDurW(total), script ? "" : t("pct_time", { p: Math.round((total / Math.max(span, 1)) * 100) }), tone),
        ons.length ? this._stat(t(script ? "s_avg_dur" : "s_avg_each"), fDurW(total / ons.length), "", TONE.teal) : "",
        longest ? this._stat(t("s_longest"), fDurW(longest.b - longest.a), this._when(longest.a), TONE.amber) : "",
      ].join("");
      const evs = ons.slice(-12).reverse().map((g) => {
        const live = g.b >= t1 - 2000;
        const same = fTime(g.a, lang) === fTime(g.b, lang);
        return this._ev(tone, script ? "script" : "toggle", script ? t(live ? "running" : "ran") : cap(onW), `${this._when(g.a)}${live || same ? "" : ` – ${fTime(g.b, lang)}`}`, live ? t("now_d", { d: fDurW(g.b - g.a) }) : fDurW(g.b - g.a), live);
      }).join("");
      return {
        html: this._box("", `<div class="ins">${ins}</div>`) + this._box(t(this._r === "7d" ? "each_day" : "timeline"), '<div class="chart tl"></div>', leg)
          + this._box(t("summary"), `<div class="stats">${stats}</div>`) + (evs ? this._box(t(script ? "last_runs" : "last_times"), `<div class="ev">${evs}</div>`) : ""),
        charts: [{ sel: ".tl", type: "tl", spec: { days, segs, t1, week: this._r === "7d", tone, onLabel: cap(onW) } }],
      };
    }

    /* ----- buttons and scenes: presses per hour or per day ----- */
    if (S.kind === "button") {
      const scene = S.d === "scene", one = t(scene ? "u_act1" : "u_press1"), many = t(scene ? "u_actN" : "u_pressN"), pp = t(scene ? "p_act" : "p_press");
      const presses = rows.filter((r) => r.t > t0 + 1000 && !BAD.includes(r.s)).map((r) => r.t);
      const bk = buckets(this._r, t1, lang, tl);
      presses.forEach((t) => { const b = bk.find((x) => t >= x.a && t < x.b); if (b) b.n++; });
      const hours = new Array(24).fill(0);
      presses.forEach((t) => hours[new Date(t).getHours()]++);
      const top = hours.indexOf(Math.max(...hours));
      const today = presses.filter((t) => t >= startOfDay(t1)).length;
      let ins = presses.length ? t("ins_btn", { rg, p: pp, x: X(presses.length) }) : t("ins_btn_none", { rg, p: pp });
      const habit = presses.length >= 3 && hours[top] >= 2;
      if (habit) ins += t("habit", { t: `${pad(top)}:00` });
      ins += offTxt;
      const last = presses[presses.length - 1];
      const stats = [
        this._stat(cap(many), `${presses.length}`, this._r === "7d" ? t("per_day", { n: (presses.length / 7).toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) }) : "", tone),
        this._stat(t("today"), `${today}`, "", TONE.teal),
        last ? this._stat(t("s_last"), fTime(last, lang), fAgo(t1 - last, tl), TONE.amber) : "",
        habit ? this._stat(t("s_habit"), `${pad(top)}:00`, `${hours[top]} ${hours[top] === 1 ? one : many}`, TONE.pink) : "",
      ].join("");
      const evs = presses.slice(-12).reverse().map((x) => this._ev(tone, "check", t(scene ? "ev_act" : "ev_press"), this._when(x), fAgo(t1 - x, tl), false)).join("");
      return {
        html: this._box("", `<div class="ins">${ins}</div>`) + this._box(t(this._r === "7d" ? "per_day_b" : "per_hour"), '<div class="chart bc"></div>')
          + this._box(t("summary"), `<div class="stats">${stats}</div>`) + (evs ? this._box(t("last_times"), `<div class="ev">${evs}</div>`) : ""),
        charts: [{ sel: ".bc", type: "bars", spec: { bk, tone, unit: [one, many], week: this._r === "7d" } }],
      };
    }

    /* ----- timers: started, finished and cancelled counts ----- */
    if (S.kind === "timer") {
      const dur = parseDur(S.st?.attributes?.duration) || 0;
      const runs = [];
      let cur = null, prev = null, prevT = null;
      rows.forEach((r) => {
        if (cur && prev === "active" && prevT != null) cur.act += r.t - prevT;
        if (r.s === "active" && (prev === "idle" || prev === null || BAD.includes(prev)) && !cur) cur = { a: r.t, act: 0, known: r.t > t0 + 1000 };
        if (r.s === "idle" && cur) { cur.b = r.t; cur.done = dur ? cur.act >= dur - 3000 : true; runs.push(cur); cur = null; }
        prev = r.s; prevT = r.t;
      });
      if (cur) { if (prev === "active") cur.act += t1 - prevT; cur.live = true; runs.push(cur); }
      const counted = runs.filter((x) => x.known);
      const done = counted.filter((x) => x.done && !x.live).length, cancelled = counted.filter((x) => !x.done && !x.live).length;
      const activeMs = runs.reduce((x, r) => x + r.act, 0);
      const bk = buckets(this._r, t1, lang, tl);
      counted.forEach((x) => { const b = bk.find((q) => x.a >= q.a && x.a < q.b); if (b) b.n++; });
      let ins = counted.length ? t("ins_tmr", { rg, x: X(counted.length) }) : t("ins_tmr_none", { rg });
      if (counted.length) {
        const parts = [];
        if (done) parts.push(t("reached_n", { n: done }));
        if (cancelled) parts.push(t("cancelled_n", { n: cancelled }));
        ins += parts.length ? `: ${parts.length > 1 ? t("and", { a: parts[0], b: parts[1] }) : parts[0]}.` : ".";
      }
      ins += offTxt;
      const stats = [
        this._stat(t("s_started"), `${counted.length}`, counted.length ? t("last_m", { w: this._when(counted[counted.length - 1].a) }) : t("never_f"), tone),
        this._stat(t("s_reached"), `${done}`, "", TONE.green),
        this._stat(t("cancelled"), `${cancelled}`, "", TONE.amber),
        this._stat(t("s_runtime"), fDurW(activeMs), "", TONE.teal),
      ].join("");
      const evs = runs.slice(-12).reverse().map((x) => {
        const c = x.live ? tone : x.done ? TONE.green : TONE.amber;
        return this._ev(c, x.live ? "play" : x.done ? "check" : "x", t(x.live ? "running" : x.done ? "s_reached" : "cancelled"), `${x.known ? this._when(x.a) : t("from_before")}${x.b ? ` – ${fTime(x.b, lang)}` : ""}`, fDurW(x.act), x.live);
      }).join("");
      return {
        html: this._box("", `<div class="ins">${ins}</div>`) + this._box(t(this._r === "7d" ? "starts_day" : "starts_hour"), '<div class="chart bc"></div>')
          + this._box(t("summary"), `<div class="stats">${stats}</div>`) + (evs ? this._box(t("last_times"), `<div class="ev">${evs}</div>`) : ""),
        charts: [{ sel: ".bc", type: "bars", spec: { bk, tone, unit: [t("u_start1"), t("u_startN")], week: this._r === "7d" } }],
      };
    }

    /* ----- countdowns and read-only entities: change list ----- */
    const ch = rows.filter((r) => r.t > t0 + 1000).slice(-15).reverse();
    if (!ch.length) return this._empty(t("no_changes", { rg }));
    const evs = ch.map((r) => {
      const ts = Date.parse(r.s);
      const s = S.kind === "countdown" ? (BAD.includes(r.s) ? t("no_cd") : !isNaN(ts) ? t("sched", { t: fTime(ts, lang) }) : r.s) : BAD.includes(r.s) ? t("unavailable") : r.s;
      return this._ev(BAD.includes(r.s) ? TONE.grey : tone, S.kind === "countdown" ? "countdown" : "info", esc(s), this._when(r.t), fAgo(t1 - r.t, tl), false);
    }).join("");
    return { html: this._box("", `<div class="ins">${t("ins_ch", { rg, x: X(ch.length) })}${offTxt}</div>`) + this._box(t("changes"), `<div class="ev">${evs}</div>`), charts: [] };
  }

  /* ===== timeline (one row for 24 h, seven rows for the week) ===== */
  _timeline(host, spec) {
    const W = host.clientWidth;
    if (W < 80) return;
    const INK = this.ink, lang = this.lang, week = spec.week, tone = spec.tone;
    const padL = week ? 40 : 4, padR = 4, rowH = week ? 20 : 46, gap = week ? 9 : 0, top = 6, bottom = 22;
    const n = spec.days.length, H = top + n * rowH + (n - 1) * gap + bottom, plotW = W - padL - padR;
    const hatch = `cz${this._uid}`;
    let s = `<defs><pattern id="${hatch}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="rgba(${TONE.grey},.15)"/><line x1="0" y1="0" x2="0" y2="5" stroke="rgba(${TONE.grey},.7)" stroke-width="1.6"/></pattern></defs>`;
    const rows = spec.days.map((d, i) => ({ ...d, y: top + i * (rowH + gap), X: (t) => padL + ((t - d.a) / (d.b - d.a)) * plotW }));
    rows.forEach((r, i) => {
      s += `<rect x="${padL}" y="${r.y}" width="${plotW.toFixed(1)}" height="${rowH}" rx="${week ? 5 : 9}" fill="rgba(${INK},.06)"/>`;
      if (r.b > spec.t1) { const x = r.X(spec.t1); s += `<line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${r.y - 2}" y2="${r.y + rowH + 2}" stroke="rgba(${INK},.45)"/>`; }
      if (week) s += `<text class="dl" x="0" y="${(r.y + rowH / 2 + 4).toFixed(1)}">${r.label}</text>`;
      spec.segs.forEach((g) => {
        if ((g.k !== "on" && g.k !== "off") || g.b <= r.a || g.a >= r.b) return;
        const a = Math.max(g.a, r.a), b = Math.min(g.b, r.b), x0 = r.X(a), w = Math.max(1.6, r.X(b) - x0);
        const dl = `style="animation-delay:${(i * 0.05).toFixed(2)}s"`;
        s += `<rect class="seg" ${dl} x="${x0.toFixed(1)}" y="${r.y}" width="${w.toFixed(1)}" height="${rowH}" rx="1.5" fill="${g.k === "off" ? `url(#${hatch})` : `rgb(${tone})`}"/>`;
      });
    });
    const yb = H - 6, r0 = rows[0];
    if (week) [0, 6, 12, 18, 24].forEach((hh) => { const x = padL + (hh / 24) * plotW; s += `<text class="ax" x="${x.toFixed(1)}" y="${yb}" text-anchor="${hh === 0 ? "start" : hh === 24 ? "end" : "middle"}">${WI.hour(hh, lang)}</text>`; });
    else {
      const d0 = new Date(r0.a); d0.setMinutes(0, 0, 0);
      let t = d0.getTime() + HR;
      while (new Date(t).getHours() % 3) t += HR;
      for (; t < r0.b - 30 * MIN; t += 3 * HR) { const hh = new Date(t).getHours(), x = r0.X(t); if (x < padL + 12 || x > W - 52) continue; s += `<text class="ax" x="${x.toFixed(1)}" y="${yb}" text-anchor="middle">${hh === 0 ? fWdS(t, lang) : WI.hour(t, lang)}</text>`; }
      s += `<text class="ax" x="${W - padR}" y="${yb}" text-anchor="end">${this._t("now")}</text>`;
    }
    s += '<line class="cur" x1="0" x2="0" y1="0" y2="0" style="display:none"/>';
    host.innerHTML = `<svg viewBox="0 0 ${W.toFixed(1)} ${H}" height="${H}">${s}</svg><div class="tip" style="display:none"></div>`;
    const svg = host.querySelector("svg"), tip = host.querySelector(".tip"), cur = host.querySelector(".cur");
    const show = (ev) => {
      const rc = svg.getBoundingClientRect(), x = clamp(ev.clientX - rc.left, padL, W - padR), y = ev.clientY - rc.top;
      const i = week ? clamp(Math.floor((y - top + gap / 2) / (rowH + gap)), 0, n - 1) : 0, r = rows[i];
      const t = r.a + ((x - padL) / plotW) * (r.b - r.a);
      cur.style.display = ""; cur.setAttribute("x1", x.toFixed(1)); cur.setAttribute("x2", x.toFixed(1)); cur.setAttribute("y1", r.y - 3); cur.setAttribute("y2", r.y + rowH + 3);
      let h;
      if (t > spec.t1) h = `<b>${fTime(t, lang)}</b> · ${this._t("not_yet")}`;
      else {
        const g = spec.segs.find((q) => t >= q.a && t < q.b), k = g ? g.k : "idle";
        const lab = k === "off" ? this._t("unavailable") : k === "on" ? spec.onLabel : this._t("tl_off");
        h = `<b>${week ? `${fWdS(t, lang)} ` : ""}${fTime(t, lang)}</b> · ${lab}${g && k !== "idle" ? ` (${fDurW(g.b - g.a)})` : ""}`;
      }
      tip.innerHTML = h; tip.style.display = ""; tip.style.top = `${r.y - 4}px`;
      const tw = tip.offsetWidth; tip.style.left = `${clamp(x, tw / 2, W - tw / 2)}px`;
    };
    const hide = () => { cur.style.display = "none"; tip.style.display = "none"; };
    host.onpointermove = show; host.onpointerdown = show; host.onpointerleave = hide;
    host.onpointerup = (ev) => { if (ev.pointerType !== "mouse") setTimeout(hide, 1800); };
  }

  /* ===== bars: per hour (24) or per day (7) ===== */
  _bars(host, spec) {
    const W = host.clientWidth;
    if (W < 80) return;
    const INK = this.ink, bk = spec.bk, n = bk.length, H = 150, padT = 16, padB = 22;
    const gap = n > 12 ? 3 : 10, bw = (W - gap * (n - 1)) / n, max = Math.max(1, ...bk.map((b) => b.n)), ph = H - padT - padB;
    let s = "";
    bk.forEach((b, i) => {
      const x = i * (bw + gap), h = b.n ? Math.max(5, (b.n / max) * ph) : 3, y = H - padB - h;
      s += `<rect class="bar" style="animation-delay:${(i * 0.015).toFixed(3)}s" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(5, bw / 2).toFixed(1)}" fill="${b.n ? `rgb(${spec.tone})` : `rgba(${INK},.08)`}"/>`;
      if (b.n && bw >= 13) s += `<text class="nv" x="${(x + bw / 2).toFixed(1)}" y="${(y - 4).toFixed(1)}" text-anchor="middle">${b.n}</text>`;
      const lab = spec.week ? b.label : b.hour % 6 === 0 ? WI.hour(b.a, this.lang) : i === n - 1 ? this._t("now") : "";
      if (lab && (spec.week || i < n - 2 || i === n - 1)) s += `<text class="ax" x="${(x + bw / 2).toFixed(1)}" y="${H - 6}" text-anchor="${i === n - 1 && !spec.week ? "end" : "middle"}">${lab}</text>`;
    });
    host.innerHTML = `<svg viewBox="0 0 ${W.toFixed(1)} ${H}" height="${H}">${s}</svg><div class="tip" style="display:none"></div>`;
    const svg = host.querySelector("svg"), tip = host.querySelector(".tip");
    const show = (ev) => {
      const rc = svg.getBoundingClientRect(), x = clamp(ev.clientX - rc.left, 0, W - 1);
      const i = clamp(Math.floor(x / (bw + gap)), 0, n - 1), b = bk[i];
      tip.innerHTML = `<b>${b.tip}</b> · ${b.n ? `${b.n} ${b.n === 1 ? spec.unit[0] : spec.unit[1]}` : this._t("none_of", { u: spec.unit[1] })}`;
      tip.style.display = "";
      const bx = i * (bw + gap) + bw / 2, h = b.n ? Math.max(5, (b.n / max) * ph) : 3;
      tip.style.top = `${H - padB - h - 8}px`;
      const tw = tip.offsetWidth; tip.style.left = `${clamp(bx, tw / 2, W - tw / 2)}px`;
    };
    const hide = () => { tip.style.display = "none"; };
    host.onpointermove = show; host.onpointerdown = show; host.onpointerleave = hide;
    host.onpointerup = (ev) => { if (ev.pointerType !== "mouse") setTimeout(hide, 1800); };
  }
}

if (!customElements.get("control-wow-editor")) customElements.define("control-wow-editor", ControlWowEditor);
if (!customElements.get("control-wow-dialog")) customElements.define("control-wow-dialog", ControlWowDialog);
if (!customElements.get("control-wow-button-editor")) customElements.define("control-wow-button-editor", ControlWowButtonEditor);
globalThis.__wowDevice.card(ControlWowButton); // a format per device
if (!customElements.get("control-wow-button")) customElements.define("control-wow-button", ControlWowButton);
if (!customElements.get("control-wow-card")) {
  customElements.define("control-wow-card", ControlWowCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "control-wow-card", name: "Control WOW Card", description: T(WI.haLang(), "card_desc"), preview: true });
  window.customCards.push({ type: "control-wow-button", name: "Control WOW Button", description: T(WI.haLang(), "btn_desc"), preview: true });
  console.info(`%c CONTROL-WOW-CARD %c v${CWC_VERSION} `, "background:#38BDF8;color:#0b0d12;border-radius:3px 0 0 3px;padding:2px 4px", "background:#34D399;color:#0b0d12;border-radius:0 3px 3px 0;padding:2px 4px");
}
})();