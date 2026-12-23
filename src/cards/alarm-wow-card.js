/*
 * Alarm WOW Card for Home Assistant
 *   custom:alarm-wow-card   (also defines alarm-wow-dialog and alarm-wow-editor)
 *
 * Controls any alarm_control_panel entity (Alarmo, Manual, Verisure, Ajax, Risco,
 * Paradox, Envisalink, ...). Layouts: compact (6x1), small (6x2), medium (6x3) and
 * full (6x8). While arming, the ring drains with the exit (or entry) delay and the
 * remaining seconds are shown inside the shield. With an Alarmo master entity, the
 * other areas are shown as tabs. The keypad is only shown when the panel requires a
 * code; invalid codes, open sensors and "arm anyway" are handled.
 *
 * type: custom:alarm-wow-card
 * entity: alarm_control_panel.alarmo_master
 * layout: medium
 */
(() => {
const AWC_VERSION = "1.2.0";
const WI = globalThis.__wowI18n; // from wow-core.js (deps: ["core"])

const num = (v) => (v === undefined || v === null || v === "" || isNaN(Number(v)) ? null : Number(v));
const vibrate = (p) => { try { navigator.vibrate?.(p); } catch (e) { /* vibration not supported */ } };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const fNum = (s) => { s = Math.max(0, Math.ceil(s)); return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : `${s}`; };
const fLong = (s) => { s = Math.max(0, Math.ceil(s)); return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} min` : `${s} s`; };
function joinNames(a, lg) {
  if (a.length <= 1) return a[0] || "";
  if (a.length > 3) return T(lg, "and_more", { a: a.slice(0, 2).join(", "), n: a.length - 2 });
  return T(lg, "and", { a: a.slice(0, -1).join(", "), b: a[a.length - 1] });
}

/* ---------- colours by state ---------- */
const RGB = { off: "148,163,184", armed: "52,211,153", arming: "251,191,36", pending: "251,146,60", triggered: "239,68,68", disarming: "56,189,248", na: "100,116,139" };
const GLOW = { off: ".06", armed: ".2", arming: ".45", pending: ".7", triggered: ".95", disarming: ".3", na: ".02" };

/* ---------- modes ---------- */
const MODES = {
  away: { st: "armed_away", svc: "alarm_arm_away", f: 2, ic: "away", alarmo: "away" },
  home: { st: "armed_home", svc: "alarm_arm_home", f: 1, ic: "home", alarmo: "home" },
  night: { st: "armed_night", svc: "alarm_arm_night", f: 4, ic: "night", alarmo: "night" },
  vacation: { st: "armed_vacation", svc: "alarm_arm_vacation", f: 32, ic: "vacation", alarmo: "vacation" },
  custom: { st: "armed_custom_bypass", svc: "alarm_arm_custom_bypass", f: 16, ic: "custom", alarmo: "custom" },
};
const MODE_OF = Object.fromEntries(Object.entries(MODES).map(([k, v]) => [v.st, k]));
const isAlarmo = (st) => !!st && "arm_mode" in (st.attributes || {}) && "next_state" in (st.attributes || {});

/* ---------- UI strings (en · es · ca); shared ones live in wow-core.js ---------- */
const A_I18N = {
  en: {
    and: "{a} and {b}", and_more: "{a} and {n} more",
    m_away: "Away", m_home: "Home", m_night: "Night", m_vacation: "Vacation", m_custom: "Custom",
    alarm: "Alarm", whole_home: "Whole home",
    st_off: "Disarmed", st_armed: "Armed · {m}", st_arming_m: "Arming · {m}", st_arming: "Arming…", st_pending: "Entry detected", st_triggered: "Alarm triggered!", st_disarming: "Disarming…",
    sh_armed: "Armed", sh_arming: "Arming", sh_triggered: "Triggered!", sh_disarming: "Disarming",
    missing: "Can't find {id}", na_hint: "Check the alarm integration",
    arming_in: "Arms in {t}", arming_calm: "Arming now. Take your time leaving",
    pending_in: "Disarm within {t} or it will sound", pending_now: "Disarm now or it will sound",
    trig_by: "Set off by: {s}", trig: "The alarm went off", one_moment: "One moment…", moment: "a moment",
    since: "Since {t}", bypassed: { one: "{n} sensor bypassed", other: "{n} sensors bypassed" },
    not_closed: "Still open: {s}", ready: "Ready to arm", blocked: "Something still open prevents arming: {m}", ready_all: "All closed. Ready to arm",
    bad_code: "Wrong code. Try again.", failed: "That didn't work: {msg}", unknown_err: "unknown error",
    no_change: "The alarm hasn't changed. Is the code right?", no_reply: "The alarm didn't respond. Try again.",
    not_armed: "Not armed. Still open: {s}.", skip_fail: "The delay couldn't be skipped.", mode_unavail: "That mode can't be turned on right now.",
    cancel: "Cancel", disarm: "Disarm", arm_m: "Arm · {m}", arm_now: "Arm now", arm_anyway: "Arm anyway",
    type_code: "Enter your code", back: "Back", code: "Code", del: "Delete", confirm: "Confirm", checking: "Checking",
    modes_aria: "Alarm mode", nr_aria: ". Something is still open", nr_title: " · something is still open",
    aria_cmp: "{n}: {l}. Open", aria_open_l: "Open {n}: {l}", aria_open: "Open {n}",
    foot: "Last change on {d} at {t}",
    l_entity: "Alarm", l_areas: "Areas (optional)", l_modes: "Modes shown", l_default_mode: "Quick button in the compact layout",
    l_sensors: "Doors and windows to watch (optional)", l_exit_delay: "Exit delay", l_entry_delay: "Entry delay", l_show_areas: "Show areas",
    h_areas: "Detected automatically with an Alarmo master. Add them here if you use another alarm with several zones.",
    h_modes: "Only these buttons, plus Disarm. Empty: the ones your alarm supports and the active one.",
    h_default_mode: "Which mode the compact button arms. If you pick several modes above, the compact layout shows one button for each (up to 3).",
    h_sensors: "Before arming, it warns you about anything left open.",
    h_exit_delay: "Only if your alarm doesn't report the countdown (Alarmo does).",
    h_entry_delay: "Same as the exit delay, for the countdown when you come in.",
    lay_compact: "Compact", lay_compact_d: "6 × 1 · one line with a quick button",
    lay_small: "Low", lay_small_d: "6 × 2 · status and buttons",
    lay_medium: "Medium", lay_medium_d: "6 × 3 · status, modes and areas",
    lay_full: "Full", lay_full_d: "6 × 8 · areas, warnings and keypad",
    err_entity: "Set \"entity\" (alarm_control_panel.*)", err_domain: "The entity must be alarm_control_panel.*",
    card_desc: "Alarm panel with a countdown on the shield, every area in one card and a keypad only when needed. Compact, low, medium and full sizes.",
  },
  es: {
    and: "{a} y {b}", and_more: "{a} y {n} más",
    m_away: "Ausente", m_home: "En casa", m_night: "Noche", m_vacation: "Viaje", m_custom: "Personal",
    alarm: "Alarma", whole_home: "Toda la casa",
    st_off: "Desarmada", st_armed: "Armada · {m}", st_arming_m: "Armando · {m}", st_arming: "Armando…", st_pending: "Entrada detectada", st_triggered: "¡Alarma disparada!", st_disarming: "Desarmando…",
    sh_armed: "Armada", sh_arming: "Armando", sh_triggered: "¡Disparada!", sh_disarming: "Desarmando",
    missing: "No encuentro {id}", na_hint: "Revisa la integración de la alarma",
    arming_in: "Se activa en {t}", arming_calm: "Se está activando. Sal con calma",
    pending_in: "Desarma en {t} o sonará", pending_now: "Desarma ahora o sonará",
    trig_by: "Ha saltado: {s}", trig: "Ha saltado la alarma", one_moment: "Un momento…", moment: "un momento",
    since: "Desde las {t}", bypassed: { one: "{n} sensor ignorado", other: "{n} sensores ignorados" },
    not_closed: "Sin cerrar: {s}", ready: "Lista para armar", blocked: "Algo sin cerrar impide armar en {m}", ready_all: "Todo cerrado. Lista para armar",
    bad_code: "Código incorrecto. Prueba otra vez.", failed: "No se ha podido: {msg}", unknown_err: "error desconocido",
    no_change: "La alarma no ha cambiado. ¿Es el código correcto?", no_reply: "La alarma no ha respondido. Inténtalo de nuevo.",
    not_armed: "No se ha armado. Sin cerrar: {s}.", skip_fail: "No se ha podido saltar la espera.", mode_unavail: "Ese modo no se puede activar ahora.",
    cancel: "Cancelar", disarm: "Desarmar", arm_m: "Armar · {m}", arm_now: "Armar ya", arm_anyway: "Armar igualmente",
    type_code: "Escribe tu código", back: "Volver", code: "Código", del: "Borrar", confirm: "Confirmar", checking: "Comprobando",
    modes_aria: "Modo de la alarma", nr_aria: ". Hay algo sin cerrar", nr_title: " · hay algo sin cerrar",
    aria_cmp: "{n}: {l}. Abrir", aria_open_l: "Abrir {n}: {l}", aria_open: "Abrir {n}",
    foot: "Último cambio el {d} a las {t}",
    l_entity: "Alarma", l_areas: "Áreas (opcional)", l_modes: "Modos que se muestran", l_default_mode: "Botón rápido de la compacta",
    l_sensors: "Puertas y ventanas a vigilar (opcional)", l_exit_delay: "Tiempo de salida", l_entry_delay: "Tiempo de entrada", l_show_areas: "Mostrar áreas",
    h_areas: "Con Alarmo master se detectan solas. Añádelas aquí si usas otra alarma con varias zonas.",
    h_modes: "Solo estos botones, además de Desarmar. Vacío: los que admite tu alarma y el que esté activo.",
    h_default_mode: "Qué modo arma el botón de la compacta. Si eliges varios modos arriba, la compacta muestra un botón por cada uno (hasta 3).",
    h_sensors: "Antes de armar te avisa de lo que se ha quedado abierto.",
    h_exit_delay: "Solo si tu alarma no informa de la cuenta atrás (Alarmo sí lo hace).",
    h_entry_delay: "Igual que el de salida, para la cuenta atrás al entrar.",
    lay_compact: "Compacta", lay_compact_d: "6 × 1 · una línea con botón rápido",
    lay_small: "Baja", lay_small_d: "6 × 2 · estado y botones",
    lay_medium: "Mediana", lay_medium_d: "6 × 3 · estado, modos y áreas",
    lay_full: "Completa", lay_full_d: "6 × 8 · áreas, aviso y teclado",
    err_entity: "Indica \"entity\" (alarm_control_panel.*)", err_domain: "La entidad tiene que ser alarm_control_panel.*",
    card_desc: "Alarma con cuenta atrás en el escudo, todas las áreas en una tarjeta y teclado solo cuando hace falta. Compacta, baja, mediana y completa.",
  },
  ca: {
    and: "{a} i {b}", and_more: "{a} i {n} més",
    m_away: "Fora", m_home: "A casa", m_night: "Nit", m_vacation: "Viatge", m_custom: "Personalitzat",
    alarm: "Alarma", whole_home: "Tota la casa",
    st_off: "Desarmada", st_armed: "Armada · {m}", st_arming_m: "Armant · {m}", st_arming: "Armant…", st_pending: "Entrada detectada", st_triggered: "Alarma disparada!", st_disarming: "Desarmant…",
    sh_armed: "Armada", sh_arming: "Armant", sh_triggered: "Disparada!", sh_disarming: "Desarmant",
    missing: "No trobo {id}", na_hint: "Revisa la integració de l'alarma",
    arming_in: "S'activa d'aquí a {t}", arming_calm: "S'està activant. Surt amb calma",
    pending_in: "Desarma-la d'aquí a {t} o sonarà", pending_now: "Desarma-la ara o sonarà",
    trig_by: "Ha saltat: {s}", trig: "Ha saltat l'alarma", one_moment: "Un moment…", moment: "un moment",
    since: "Des de les {t}", bypassed: { one: "{n} sensor ignorat", other: "{n} sensors ignorats" },
    not_closed: "Sense tancar: {s}", ready: "A punt per armar", blocked: "Alguna cosa sense tancar impedeix armar en {m}", ready_all: "Tot tancat. A punt per armar",
    bad_code: "Codi incorrecte. Torna-ho a provar.", failed: "No s'ha pogut: {msg}", unknown_err: "error desconegut",
    no_change: "L'alarma no ha canviat. És correcte el codi?", no_reply: "L'alarma no ha respost. Torna-ho a provar.",
    not_armed: "No s'ha armat. Sense tancar: {s}.", skip_fail: "No s'ha pogut saltar l'espera.", mode_unavail: "Aquest mode no es pot activar ara.",
    cancel: "Cancel·la", disarm: "Desarma", arm_m: "Arma · {m}", arm_now: "Arma ara", arm_anyway: "Arma igualment",
    type_code: "Escriu el teu codi", back: "Torna", code: "Codi", del: "Esborra", confirm: "Confirma", checking: "Comprovant",
    modes_aria: "Mode de l'alarma", nr_aria: ". Hi ha alguna cosa sense tancar", nr_title: " · hi ha alguna cosa sense tancar",
    aria_cmp: "{n}: {l}. Obre", aria_open_l: "Obre {n}: {l}", aria_open: "Obre {n}",
    foot: "Últim canvi el {d} a les {t}",
    l_entity: "Alarma", l_areas: "Àrees (opcional)", l_modes: "Modes que es mostren", l_default_mode: "Botó ràpid de la compacta",
    l_sensors: "Portes i finestres a vigilar (opcional)", l_exit_delay: "Temps de sortida", l_entry_delay: "Temps d'entrada", l_show_areas: "Mostra les àrees",
    h_areas: "Amb Alarmo master es detecten soles. Afegeix-les aquí si fas servir una altra alarma amb diverses zones.",
    h_modes: "Només aquests botons, a més de Desarma. Buit: els que admet la teva alarma i el que estigui actiu.",
    h_default_mode: "Quin mode arma el botó de la compacta. Si tries diversos modes a dalt, la compacta mostra un botó per a cadascun (fins a 3).",
    h_sensors: "Abans d'armar t'avisa del que s'ha quedat obert.",
    h_exit_delay: "Només si la teva alarma no informa del compte enrere (Alarmo sí que ho fa).",
    h_entry_delay: "Igual que el de sortida, per al compte enrere en entrar.",
    lay_compact: "Compacta", lay_compact_d: "6 × 1 · una línia amb botó ràpid",
    lay_small: "Baixa", lay_small_d: "6 × 2 · estat i botons",
    lay_medium: "Mitjana", lay_medium_d: "6 × 3 · estat, modes i àrees",
    lay_full: "Completa", lay_full_d: "6 × 8 · àrees, avís i teclat",
    err_entity: "Indica \"entity\" (alarm_control_panel.*)", err_domain: "L'entitat ha de ser alarm_control_panel.*",
    card_desc: "Alarma amb compte enrere a l'escut, totes les àrees en una targeta i teclat només quan cal. Compacta, baixa, mitjana i completa.",
  },
};
const T = (lg, k, v) => WI.t(A_I18N, lg, k, v);
const modeLabel = (lg, k) => T(lg, `m_${k}`);

/* ---------- icons (24px viewBox) ---------- */
const SH = "M12 3 5 5.8v5.4c0 4.4 3 8.2 7 9.8 4-1.6 7-5.4 7-9.8V5.8z";
const IC = {
  shield: `<path d="${SH}"/>`,
  disarm: `<path d="${SH}"/><path d="M3.5 3.5l17 17"/>`,
  home: '<path d="M4.5 11 12 4.8l7.5 6.2"/><path d="M6.5 9.6V19h11V9.6"/><path d="M10.4 19v-4.6h3.2V19"/>',
  away: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2.2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/><circle class="f" cx="12" cy="15.2" r="1.3"/>',
  night: '<path d="M19.5 14.6A7.8 7.8 0 1 1 9.4 4.5a6.2 6.2 0 0 0 10.1 10.1z"/>',
  vacation: '<rect x="4.5" y="8" width="15" height="11.5" rx="2.2"/><path d="M9 8V6.2c0-.7.5-1.2 1.2-1.2h3.6c.7 0 1.2.5 1.2 1.2V8M9 11.5v4.5M15 11.5v4.5"/>',
  custom: '<path d="M5 8h8M17 8h2M5 16h2M11 16h8"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>',
  alert: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.2"/><circle class="f" cx="12" cy="16.9" r="1.1"/>',
  off: '<path d="M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 5.2-2.7M19 12.9a10 10 0 0 0-2-1.5M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8a15 15 0 0 0-11.3-3.8M2 2l20 20"/><circle class="f" cx="12" cy="20" r="1.3"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  del: '<path d="M9.2 6H19a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9.2L4 12z"/><path d="m11.5 9.5 5 5M16.5 9.5l-5 5"/>',
  ok: '<path d="m5.5 12.5 4.2 4.2 8.8-9.4"/>',
  skip: '<path d="M5 6.5 11 12l-6 5.5zM12.5 6.5l6 5.5-6 5.5z"/>',
  chev: '<path d="m9.5 6 6 6-6 6"/>',
  dots: '<circle class="f" cx="6" cy="12" r="1.6"/><circle class="f" cx="12" cy="12" r="1.6"/><circle class="f" cx="18" cy="12" r="1.6"/>',
  sealed: `<path d="${SH}"/><path d="m8.8 12 2.3 2.3 4.3-4.4"/>`,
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
:host{display:block;height:100%}
ha-card{position:relative;display:block;height:100%;box-sizing:border-box;overflow:hidden;overflow:clip;isolation:isolate;border-radius:var(--ha-card-border-radius,12px);border:1px solid rgba(255,255,255,.07);box-shadow:var(--ha-card-box-shadow,none);font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased;container-type:inline-size;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;transition:border-color .5s;--rgb:${RGB.off};--k:.06}
ha-card.dk{background:#14161c;color:#fff;--ink:255,255,255;--acc:rgb(var(--rgb));--chip:rgba(255,255,255,.06);--chip2:rgba(255,255,255,.11);--mut:rgba(255,255,255,.62);--cardbg:#16181f;--onc:#0b0d12}
ha-card.lt{background:#fff;color:#1b1f2a;border-color:rgba(15,23,42,.08);box-shadow:var(--ha-card-box-shadow,0 1px 3px rgba(15,23,42,.06));--ink:15,23,42;--acc:color-mix(in srgb,rgb(var(--rgb)) 68%,#000);--chip:rgba(15,23,42,.05);--chip2:rgba(15,23,42,.09);--mut:rgba(15,23,42,.6);--cardbg:#fff;--onc:#0b0d12}
ha-card.k-arming,ha-card.k-pending,ha-card.k-triggered{border-color:rgba(var(--rgb),.4)}
.bg{position:absolute;inset:0;z-index:-2;background:linear-gradient(155deg,#1e212b 0%,#111318 100%)}
.lt .bg{background:linear-gradient(155deg,#fff 0%,#f3f5f9 100%)}
.glow{position:absolute;inset:-30%;z-index:-1;background:radial-gradient(45% 50% at 50% 28%,rgba(var(--rgb),.55),transparent 70%);opacity:var(--k);transition:opacity .8s,background .6s}
.lt .glow{opacity:calc(var(--k) * .45)}
.L-compact .glow,.L-small .glow,.L-medium .glow{background:radial-gradient(40% 70% at 10% 30%,rgba(var(--rgb),.55),transparent 70%)}
.k-triggered .glow{animation:breathe 1.2s ease-in-out infinite}
.ico{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;overflow:visible;flex:none}
.ico .f{fill:currentColor;stroke:none}
button{font:inherit}
.ib{all:unset;box-sizing:border-box;cursor:pointer;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;flex:none;color:inherit;transition:background .2s,transform .15s}
.ib:hover{background:var(--chip2)}.ib:active{transform:scale(.9)}
.ib.sp{visibility:hidden}
:is(.ib,.m,.qa,.tab,.am,.cta,.key,.msg button,[role=button]):focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.name{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.25;min-width:0}
.lab{color:var(--acc);font-weight:600;transition:color .5s}
.sub{color:var(--mut);font-variant-numeric:tabular-nums}

/* ----- ring ----- */
.ring{--rs:64px;--rw:6;position:relative;flex:none;width:var(--rs);height:var(--rs);display:grid;place-items:center;color:var(--acc);transition:color .5s}
.ring>svg{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg);overflow:visible}
.ring .trk{fill:rgba(var(--rgb),.12);stroke:rgba(var(--rgb),.22);stroke-width:var(--rw);transition:fill .5s,stroke .5s}
.ring .prg{fill:none;stroke:rgb(var(--rgb));stroke-width:var(--rw);stroke-linecap:round;stroke-dasharray:100;stroke-dashoffset:var(--off,0);transition:stroke-dashoffset .7s cubic-bezier(.2,.8,.2,1),stroke .5s}
.ring .prg[data-end]{transition:stroke-dashoffset .3s linear,stroke .5s}
.k-off .ring .trk,.k-na .ring .trk{stroke-dasharray:4 6}
.ring.spin .prg{stroke-dasharray:26 74}
.ring.spin>svg{animation:spin 1.1s linear infinite}
.core{position:relative;display:grid;place-items:center}
.core .ico{width:calc(var(--rs) * .44);height:calc(var(--rs) * .44);stroke-width:1.8}
.cd{font-weight:650;font-size:calc(var(--rs) * .36);letter-spacing:-.03em;line-height:1;font-variant-numeric:tabular-nums}
.rip{position:absolute;inset:0;border-radius:50%;border:2px solid rgb(var(--rgb));opacity:0;pointer-events:none}
.k-triggered .rip{animation:rip 1.6s cubic-bezier(.2,.6,.3,1) infinite}
.k-triggered .rip.r2{animation-delay:.8s}
.k-pending .rip{animation:rip 2.2s cubic-bezier(.2,.6,.3,1) infinite}
.k-triggered .core{animation:beat 1s ease-in-out infinite}
.ring.seal .core{animation:seal .7s cubic-bezier(.2,.9,.3,1.4)}
.ring.seal::after{content:"";position:absolute;inset:-6px;border-radius:50%;box-shadow:0 0 0 0 rgba(var(--rgb),.55);animation:sealr .8s ease-out forwards}

/* ----- compact ----- */
.cmp{display:flex;align-items:center;gap:12px;height:100%;min-height:56px;padding:8px 9px 8px 10px;box-sizing:border-box;cursor:pointer;outline:none}
.cmp .ring{--rs:40px;--rw:7}
.cmp .txt{flex:1;min-width:0}
.cmp .name{font-size:14.5px;display:flex;align-items:center;gap:8px}
.cmp .name>span{overflow:hidden;text-overflow:ellipsis}
.cmp .ln{display:flex;align-items:center;gap:6px;margin-top:2px;font-size:12.5px;white-space:nowrap;min-width:0}
.cmp .ln .lab{overflow:hidden;text-overflow:ellipsis}
.cmp .ln .sub{overflow:hidden;text-overflow:ellipsis}
.dots{display:inline-flex;gap:3px;flex:none}
.dots i{width:7px;height:7px;border-radius:50%;background:rgb(var(--c));transition:background .5s}
.qa{all:unset;box-sizing:border-box;cursor:pointer;flex:none;width:42px;height:42px;border-radius:13px;display:grid;place-items:center;background:rgba(var(--b),.16);color:rgb(var(--b));transition:transform .15s,background .3s}
.lt .qa{color:color-mix(in srgb,rgb(var(--b)) 68%,#000)}
.qa:hover{background:rgba(var(--b),.26)}.qa:active{transform:scale(.9)}
.qa .ico{width:21px;height:21px}
.qa.busy .ico{animation:pulse 1s ease-in-out infinite}
.qa:disabled{opacity:.4;cursor:default}
.qas{display:flex;gap:6px;flex:none}
.qas .qa{width:40px;height:40px;border-radius:12px}
@container (max-width:300px){.qas .qa:not(.def){display:none}}
.lab.err{color:rgb(${RGB.triggered})}.lt .lab.err{color:color-mix(in srgb,rgb(${RGB.triggered}) 80%,#000)}
.lab.warn{color:rgb(${RGB.pending})}.lt .lab.warn{color:color-mix(in srgb,rgb(${RGB.pending}) 70%,#000)}

/* ----- medium ----- */
.med{display:flex;flex-direction:column;gap:12px;padding:14px;box-sizing:border-box;height:100%}
.hd{display:flex;align-items:center;gap:14px;cursor:pointer;min-width:0;border-radius:14px;outline:none}
.hd .txt{flex:1;min-width:0}
.med .name{font-size:13px;font-weight:500;color:var(--mut)}
.med .lab{font-size:19px;letter-spacing:-.01em;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.med .sub{font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.chev{color:var(--mut);display:grid;place-items:center;transition:transform .2s}
.hd:hover .chev{transform:translateX(2px)}
.amini{display:flex;gap:6px;flex-wrap:wrap}
.am{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;gap:6px;padding:5px 11px 5px 9px;border-radius:999px;background:var(--chip);font-size:12px;font-weight:500;transition:background .2s,transform .15s}
.am:hover{background:var(--chip2)}.am:active{transform:scale(.95)}
.am i{width:7px;height:7px;border-radius:50%;background:rgb(var(--c));flex:none}
.am small{color:var(--mut);font-size:11.5px;font-weight:400}

/* ----- small (6x2) ----- */
.sml{display:flex;flex-direction:column;justify-content:space-between;gap:8px;padding:10px 12px 11px;box-sizing:border-box;height:100%;min-height:116px}
.sml .hd{gap:12px}
.sml .ring{--rs:44px;--rw:7}
.sml .name{font-size:12.5px;font-weight:500;color:var(--mut);display:flex;align-items:center;gap:8px}
.sml .name>span:first-child{overflow:hidden;text-overflow:ellipsis}
.sml .lab{font-size:16.5px;letter-spacing:-.01em;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sml .lab .sub{font-weight:500}
.sml .modes{padding:3px;border-radius:14px}
.sml .m{flex-direction:row;gap:6px;padding:0 6px;height:38px;border-radius:11px;font-size:12.5px}
.sml .m .ico{width:18px;height:18px}
.sml .m .rd{top:5px;left:auto;right:6px}
.sml .cta{max-width:none;height:44px;font-size:15px;flex:none;width:100%}
.mini{all:unset;cursor:pointer;flex:none;padding:2px 9px;border-radius:999px;background:rgb(${RGB.pending});color:#0b0d12;font-weight:600;font-size:11.5px}
@container (max-width:420px){.sml .many .m:not(.on)>span{display:none}.sml .many .m.on{flex:2.4 1 0}}
@container (max-width:300px){.sml .many .m>span{display:none}.sml .many .m.on{flex:1 1 0}}

/* ----- mode buttons ----- */
.modes{display:flex;gap:4px;padding:4px;border-radius:16px;background:var(--chip)}
.m{all:unset;box-sizing:border-box;cursor:pointer;flex:1 1 0;min-width:0;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:9px 2px 8px;border-radius:12px;font-size:12px;font-weight:500;color:inherit;transition:background .25s,color .25s,transform .15s,box-shadow .25s}
.m>span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.m:hover:not(:disabled):not(.on){background:var(--chip2)}
.m:active:not(:disabled){transform:scale(.95)}
.m.on{background:rgb(var(--rgb));color:var(--onc);box-shadow:0 4px 14px rgba(var(--rgb),.28)}
.m.tgt{box-shadow:inset 0 0 0 1.5px rgb(var(--rgb));color:var(--acc);animation:tgt 1.4s ease-in-out infinite}
.m:disabled{opacity:.38;cursor:default}
.m .rd{position:absolute;top:6px;left:calc(50% + 9px);width:7px;height:7px;border-radius:50%;background:rgb(${RGB.pending});box-shadow:0 0 0 2px var(--cardbg)}
.m.nudge{animation:nudge .35s ease-in-out}
@container (max-width:330px){.m{font-size:11px}.m .ico{width:18px;height:18px}}

/* ----- notices and large buttons ----- */
.msg{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;background:rgba(var(--mc),.13);font-size:13px;line-height:1.4;animation:fadein .25s}
.msg>.ico{color:rgb(var(--mc));width:18px;height:18px}
.msg span{flex:1;min-width:0}
.msg button{all:unset;cursor:pointer;flex:none;padding:7px 13px;border-radius:999px;background:rgb(var(--mc));color:#0b0d12;font-weight:600;font-size:12.5px;white-space:nowrap;transition:transform .15s}
.msg button:active{transform:scale(.95)}
.ctas{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
.cta{all:unset;box-sizing:border-box;cursor:pointer;flex:1;max-width:320px;height:50px;padding:0 22px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;gap:9px;background:rgb(var(--b));color:#0b0d12;font-weight:600;font-size:15.5px;box-shadow:0 8px 24px rgba(var(--b),.3);transition:transform .15s}
.cta:active{transform:scale(.97)}
.cta .ico{width:20px;height:20px;stroke-width:2.2}
.cta.ghost{background:var(--chip2);color:inherit;box-shadow:none}
.med .cta{max-width:none;height:46px;font-size:15px}

/* ----- full ----- */
.full{display:flex;flex-direction:column;gap:14px;padding:14px 16px 16px;box-sizing:border-box;min-height:440px;height:100%}
.top{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:36px}
.full .name{font-size:15.5px}
.top .ib{margin-right:-8px;color:var(--mut)}
.tabs{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(130px,40%),1fr));gap:6px}
.tab{all:unset;box-sizing:border-box;cursor:pointer;padding:8px 10px;border-radius:14px;background:var(--chip);display:flex;flex-direction:column;gap:1px;min-width:0;box-shadow:inset 0 0 0 1.5px transparent;transition:background .25s,box-shadow .25s,transform .15s}
.tab:hover{background:var(--chip2)}.tab:active{transform:scale(.97)}
.tab b{font-size:13px;font-weight:600;display:flex;align-items:center;gap:6px;white-space:nowrap;min-width:0}
.tab b span{overflow:hidden;text-overflow:ellipsis}
.tab b i{width:8px;height:8px;border-radius:50%;background:rgb(var(--c));flex:none;transition:background .5s}
.tab small{font-size:11.5px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-left:14px;font-variant-numeric:tabular-nums}
.tab.on{background:rgba(var(--c),.13);box-shadow:inset 0 0 0 1.5px rgba(var(--c),.8)}
.hero{display:flex;flex-direction:column;align-items:center;text-align:center;padding:4px 0 0}
.full .ring{--rs:clamp(120px,40cqw,164px);--rw:4.5}
.full .lab{font-size:clamp(21px,6.6cqw,28px);letter-spacing:-.02em;margin-top:14px;line-height:1.2}
.full .sub{font-size:13.5px;margin-top:5px;line-height:1.4;min-height:19px}
.ready{display:flex;align-items:center;justify-content:center;gap:7px;font-size:13px;color:var(--mut);text-align:center}
.ready .ico{width:16px;height:16px}
.ready.ok .ico{color:rgb(${RGB.armed})}
.ready.warn{color:var(--wc)}
ha-card.dk{--wc:rgb(${RGB.pending})}ha-card.lt{--wc:color-mix(in srgb,rgb(${RGB.pending}) 70%,#000)}
.wtxt{color:var(--wc);font-weight:500}
.full .modes{padding:5px;border-radius:18px}
.full .m{padding:12px 2px 10px;font-size:13px;border-radius:13px}
.full .m .ico{width:22px;height:22px}
.foot{margin-top:auto;text-align:center;font-size:12px;color:var(--mut)}
.full .grow{flex:1}

/* ----- keypad ----- */
.kp{position:absolute;inset:0;z-index:5;background:var(--cardbg);display:flex;flex-direction:column;padding:12px 16px 18px;box-sizing:border-box;gap:6px;animation:kpin .26s cubic-bezier(.2,.8,.2,1)}
.kp.out{animation:kpout .18s ease-in forwards}
.kp-h{display:flex;align-items:center;gap:6px}
.kp-h .ib{margin-left:-6px}
.kp-h .t{flex:1;text-align:center;font-size:15px;font-weight:600;line-height:1.3}
.kp-h .t small{display:block;font-size:12.5px;font-weight:400;color:var(--mut)}
.disp{height:52px;display:flex;align-items:center;justify-content:center;gap:12px;margin-top:4px}
.disp .dd{display:flex;gap:12px;align-items:center}
.disp .dd i{width:13px;height:13px;border-radius:50%;background:rgb(var(--ink));animation:dotin .16s cubic-bezier(.2,.9,.3,1.4)}
.disp .ph{color:var(--mut);font-size:14px}
.disp .caret{width:2px;height:22px;background:var(--acc);animation:blink 1s steps(1) infinite;border-radius:2px}
.disp input{all:unset;box-sizing:border-box;width:min(240px,100%);text-align:center;font-size:22px;letter-spacing:.25em;padding:8px 0;border-bottom:2px solid var(--chip2);user-select:text;-webkit-user-select:text}
.disp input:focus{border-bottom-color:var(--acc)}
.disp.shake{animation:shake .4s}
.disp.good .dd i{background:rgb(${RGB.armed})}
.kerr{min-height:18px;text-align:center;font-size:13px;font-weight:500;color:rgb(${RGB.triggered})}
.lt .kerr{color:color-mix(in srgb,rgb(${RGB.triggered}) 80%,#000)}
.keys{display:grid;grid-template-columns:repeat(3,minmax(0,84px));gap:10px;justify-content:center;margin:auto 0}
.key{all:unset;box-sizing:border-box;cursor:pointer;height:clamp(48px,13cqw,60px);border-radius:18px;font-size:24px;font-weight:500;display:grid;place-items:center;background:var(--chip);transition:transform .1s,background .15s;font-variant-numeric:tabular-nums;touch-action:manipulation}
.key:hover{background:var(--chip2)}
.key:active,.key.hit{transform:scale(.92);background:var(--chip2)}
.key .ico{width:24px;height:24px}
.key.fn{background:transparent;color:var(--mut)}
.key.ok{background:rgb(var(--b));color:#0b0d12}
.key.ok:disabled{opacity:.3;cursor:default}
.key.ok.busy .ico{animation:pulse .9s ease-in-out infinite}

/* ----- performance and accessibility states ----- */
.paused,.paused *{animation-play-state:paused !important}
.noanim,.noanim *{animation:none !important;transition:none !important}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01s !important;animation-iteration-count:1 !important;transition-duration:.01s !important}.ring.spin>svg{animation:none !important}}
@keyframes breathe{50%{opacity:calc(var(--k) * .5)}}
@keyframes spin{from{transform:rotate(-90deg)}to{transform:rotate(270deg)}}
@keyframes rip{0%{transform:scale(1);opacity:.7}100%{transform:scale(1.55);opacity:0}}
@keyframes beat{50%{transform:scale(1.1)}}
@keyframes seal{0%{transform:scale(.6)}60%{transform:scale(1.15)}100%{transform:scale(1)}}
@keyframes sealr{0%{box-shadow:0 0 0 0 rgba(var(--rgb),.55)}100%{box-shadow:0 0 0 18px rgba(var(--rgb),0)}}
@keyframes tgt{50%{box-shadow:inset 0 0 0 1.5px rgba(var(--rgb),.35)}}
@keyframes nudge{25%,75%{transform:translateX(-3px)}50%{transform:translateX(3px)}}
@keyframes fadein{from{opacity:0;transform:translateY(4px)}}
@keyframes pulse{50%{opacity:.35}}
@keyframes kpin{from{opacity:0;transform:translateY(24px)}}
@keyframes kpout{to{opacity:0;transform:translateY(24px)}}
@keyframes dotin{from{transform:scale(0)}}
@keyframes blink{50%{opacity:0}}
@keyframes shake{20%,60%{transform:translateX(-8px)}40%,80%{transform:translateX(8px)}}
`;

/* =====================================================================
 * Card
 * ===================================================================== */
class AlarmWowCard extends HTMLElement {
  constructor() { super(); this._ready = {}; this._kind = {}; this._visible = true; }

  static getStubConfig(hass) {
    const st = hass?.states || {};
    const ids = Object.keys(st).filter((i) => i.startsWith("alarm_control_panel."));
    const master = ids.find((i) => /master|maestr/i.test(`${i} ${st[i]?.attributes?.friendly_name || ""}`));
    return { entity: master || ids[0] || "alarm_control_panel.alarmo", layout: "medium" };
  }
  static getConfigElement() { return document.createElement("alarm-wow-editor"); }

  setConfig(c) {
    if (!c || !c.entity) throw new Error(T(WI.lang(this._hass, c), "err_entity"));
    if (!/^alarm_control_panel\./.test(c.entity)) throw new Error(T(WI.lang(this._hass, c), "err_domain"));
    this._config = { layout: "medium", show_areas: true, animations: true, ...c };
    this._config.animations = globalThis.__wowSettings.anim(this, c); // card > device > home > default
    this._sel = c._sel || c.entity;
    if (c._kp) this._kpReq = c._kp;
    this._build();
    if (this._hass) this._render();
  }
  /* _lang: number and date locale · _tl: UI string language · _t(): translate */
  get _lang() { return WI.fmtLang(this._hass, this._config); }
  get _tl() { return WI.lang(this._hass, this._config); }
  _t(k, v) { return T(this._tl, k, v); }
  _ml(k) { return modeLabel(this._tl, k); }
  get _lay() { const L = this._config?.layout; return ["compact", "small", "full"].includes(L) ? L : "medium"; }
  getCardSize() { return { compact: 1, small: 2, medium: 3, full: 8 }[this._lay]; }
  getGridOptions() {
    const L = this._lay;
    if (L === "compact") return { columns: 6, rows: 1, min_columns: 3, min_rows: 1 };
    if (L === "small") return { columns: 6, rows: 2, min_columns: 4, min_rows: 2 };
    // the full card has a row of six modes: at half a section their names get cut
    return { columns: 12, min_columns: 6 };
  }

  set hass(h) {
    globalThis.__wowSettings.hass(h);
    const old = this._hass;
    this._hass = h;
    if (!this._card) this._build();
    this._theme();
    if (!this._subd && this.isConnected) this._subscribe();
    const ids = [this._config.entity, ...this._areas(), ...(this._config.sensors || [])];
    if (!old || ids.some((i) => old.states[i] !== h.states[i]) || this._ul !== this._tl) { this._ul = this._tl; this._checkPend(); this._render(); }
    if (this._dlg) this._dlg.hass = h;
  }

  connectedCallback() {
    this._io = new IntersectionObserver((en) => { this._visible = en[0].isIntersecting; this._pause(); });
    this._io.observe(this);
    this._onVis = () => { this._pause(); if (!document.hidden) this._render(); };
    document.addEventListener("visibilitychange", this._onVis);
    try { this._mq = window.matchMedia("(prefers-color-scheme: dark)"); this._onMq = () => this._theme(); this._mq.addEventListener("change", this._onMq); } catch (e) { /* matchMedia not available */ }
    this._onKey = (e) => this._key(e);
    document.addEventListener("keydown", this._onKey);
    this._slow = setInterval(() => { if (!document.hidden && this._visible) this._render(); }, 30e3);
    if (this._hass && !this._subd) this._subscribe();
    this._render();
  }
  disconnectedCallback() {
    this._io?.disconnect();
    document.removeEventListener("visibilitychange", this._onVis);
    document.removeEventListener("keydown", this._onKey);
    try { this._mq?.removeEventListener("change", this._onMq); } catch (e) { /* matchMedia not available */ }
    clearInterval(this._slow); clearInterval(this._fast); this._fast = null;
    clearTimeout(this._pendT); clearTimeout(this._msgT);
    this._unsubs?.forEach((u) => { try { u(); } catch (e) { /* already closed */ } });
    this._unsubs = null; this._subd = false;
    if (this._dlg) this._dlg.close(true);
  }
  _pause() { this._card?.classList.toggle("paused", !this._visible || document.hidden); }
  _theme() {
    if (!this._card) return;
    const dark = isDark(this._hass, this._config);
    if (dark === this._dark) return;
    this._dark = dark;
    this._card.classList.toggle("lt", !dark);
    this._card.classList.toggle("dk", dark);
  }

  _build() {
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.addEventListener("click", (e) => this._click(e));
      this.shadowRoot.addEventListener("keydown", (e) => {
        const t = e.target;
        if ((e.key === "Enter" || e.key === " ") && t?.getAttribute?.("role") === "button") { e.preventDefault(); t.click(); }
      });
      this.shadowRoot.addEventListener("input", (e) => {
        if (e.target.matches?.(".disp input") && this._kp) { this._kp.code = e.target.value; this._kp.err = ""; this._kpUpd(true); }
      });
    }
    this.shadowRoot.innerHTML = `<style>${CSS}</style><ha-card class="L-${this._lay}"><div class="bg"></div><div class="glow"></div><div class="main"></div><div class="kph"></div></ha-card>`;
    this._card = this.shadowRoot.querySelector("ha-card");
    this._el = { main: this.shadowRoot.querySelector(".main"), kph: this.shadowRoot.querySelector(".kph") };
    this._card.classList.toggle("noanim", this._config?.animations === false);
    this._html = null; this._dark = undefined; this._kp = null;
    this._theme();
  }

  /* ---------- data ---------- */
  _areas() {
    const c = this._config, h = this._hass;
    if (!c || c.show_areas === false) return [];
    if (Array.isArray(c.areas) && c.areas.length) return c.areas.filter((i) => i !== c.entity && /^alarm_control_panel\./.test(i));
    if (!h) return [];
    const st = h.states[c.entity];
    if (!isAlarmo(st) || !/master|maestr/i.test(`${c.entity} ${st.attributes.friendly_name || ""}`)) return [];
    return Object.keys(h.states).filter((i) => i !== c.entity && i.startsWith("alarm_control_panel.") && isAlarmo(h.states[i]));
  }
  _pretty(id) {
    const st = this._hass?.states[id];
    let n = String(st?.attributes?.friendly_name || id.split(".")[1].replace(/_/g, " "));
    n = n.replace(/^alarm[oa]?\s*/i, "").trim();
    if (!n || /^(master|maestra?|alarm[oa]?)$/i.test(n)) return null;
    return cap(n);
  }
  _name(id) {
    const c = this._config;
    if (id === c.entity && this._areasList?.length) return this._t("whole_home");
    return this._pretty(id) || this._t("alarm");
  }
  get _title() {
    const c = this._config;
    if (c.name) return c.name;
    if (this._areasList?.length) return this._t("alarm");
    return this._pretty(c.entity) || this._t("alarm");
  }
  info(id) {
    const h = this._hass, c = this._config, st = h?.states[id], now = Date.now();
    const base = { id, name: this._name(id) };
    if (!st) return { ...base, missing: true, na: true, kind: "na", label: this._t("unavailable"), short: this._t("unavailable"), modes: [], open: [], bypass: [] };
    const a = st.attributes || {}, s = st.state;
    const na = s === "unavailable" || s === "unknown";
    const mode = MODE_OF[s] || null;
    const kind = na ? "na" : s === "triggered" ? "triggered" : s === "pending" ? "pending" : s === "arming" ? "arming" : s === "disarming" ? "disarming" : mode ? "armed" : "off";
    let target = null;
    if (kind === "arming") target = MODE_OF[a.next_state] || MODE_OF[a.arm_mode] || (this._pend?.id === id && MODES[this._pend.action] ? this._pend.action : null) || this._lastTarget?.[id] || null;
    if (kind === "pending" || kind === "triggered") target = MODE_OF[a.arm_mode] || null;
    const f = num(a.supported_features);
    let modes = Object.keys(MODES).filter((k) => (f === null ? ["away", "home", "night"].includes(k) : f & MODES[k].f));
    if (Array.isArray(c.modes) && c.modes.length) modes = c.modes.filter((k) => MODES[k]);
    // Without an explicit list, always include the active mode: the Alarmo master only advertises modes common to all areas.
    else [mode, MODE_OF[a.next_state], MODE_OF[a.arm_mode]].forEach((k) => { if (k && !modes.includes(k)) modes.push(k); });
    modes.sort((x, y) => Object.keys(MODES).indexOf(x) - Object.keys(MODES).indexOf(y));
    const since = Date.parse(st.last_changed) || now;
    let cd = null;
    if (kind === "arming" || kind === "pending") {
      const total = num(a.delay) || num(kind === "arming" ? c.exit_delay : c.entry_delay);
      if (total) cd = { total, end: since + total * 1000 };
    }
    const open = a.open_sensors && typeof a.open_sensors === "object" ? Object.keys(a.open_sensors) : [];
    const bypass = Array.isArray(a.bypassed_sensors) ? a.bypassed_sensors : [];
    const ml = mode ? this._ml(mode) : "", t = (k, v) => this._t(k, v);
    const label = { off: t("st_off"), armed: t("st_armed", { m: ml }), arming: target ? t("st_arming_m", { m: this._ml(target) }) : t("st_arming"), pending: t("st_pending"), triggered: t("st_triggered"), disarming: t("st_disarming"), na: t("unavailable") }[kind];
    const short = { off: t("st_off"), armed: ml || t("sh_armed"), arming: t("sh_arming"), pending: t("st_pending"), triggered: t("sh_triggered"), disarming: t("sh_disarming"), na: t("unavailable") }[kind];
    return { ...base, st, a, s, na, alarmo: isAlarmo(st), mode, kind, target, modes, since, cd, open, bypass, label, short, codeFmt: a.code_format || null, codeArm: a.code_arm_required !== false, by: a.changed_by || null };
  }
  _sensorName(id) { const n = this._hass?.states[id]?.attributes?.friendly_name; return n || id.split(".")[1].replace(/_/g, " "); }
  _needCode(I, action) { if (!I.codeFmt) return false; return action === "disarm" ? true : I.codeArm; }
  _defMode(I) { const d = this._config.default_mode; if (d && I.modes.includes(d)) return d; return I.modes.includes("away") ? "away" : I.modes[0] || null; }

  _sub(I) {
    // Returns HTML: translated strings are static and every Home Assistant value is escaped.
    const now = Date.now(), lang = this._lang, tl = this._tl, T2 = (k, v) => this._t(k, v);
    if (I.missing) return T2("missing", { id: esc(I.id) });
    switch (I.kind) {
      case "na": return T2("na_hint");
      case "arming": return I.cd ? T2("arming_in", { t: `<span class="cds" data-end="${I.cd.end}"></span>` }) : T2("arming_calm");
      case "pending": return I.cd ? T2("pending_in", { t: `<span class="cds" data-end="${I.cd.end}"></span>` }) : T2("pending_now");
      case "triggered": return `${I.open.length ? T2("trig_by", { s: esc(joinNames(I.open.map((s) => this._sensorName(s)), tl)) }) : T2("trig")} · ${WI.ago(now - I.since, tl)}`;
      case "disarming": return T2("one_moment");
      default: {
        let t = T2("since", { t: WI.time(I.since, lang) });
        if (now - I.since > 20 * 3600e3) t = cap(WI.ago(now - I.since, tl));
        if (I.by) t += ` · ${esc(I.by)}`;
        if (I.kind === "armed" && I.bypass.length) t += ` · ${T2("bypassed", { n: I.bypass.length })}`;
        return t;
      }
    }
  }
  _readiness(I) {
    if (I.kind !== "off") return null;
    const c = this._config, h = this._hass;
    const openCfg = (c.sensors || []).filter((i) => ["on", "open"].includes(h.states[i]?.state));
    if (openCfg.length) return { warn: true, text: this._t("not_closed", { s: joinNames(openCfg.map((s) => this._sensorName(s)), this._tl) }) };
    const rd = this._ready[I.id];
    if (rd) {
      const bad = I.modes.filter((k) => rd[MODES[k].st] === false);
      if (!bad.length) return { ok: true, text: this._t("ready") };
      return { warn: true, text: this._t("blocked", { m: joinNames(bad.map((k) => this._ml(k).toLowerCase()), this._tl) }) };
    }
    if (c.sensors?.length) return { ok: true, text: this._t("ready_all") };
    return null;
  }
  _msgFor(id) { const m = this._m; return m && (!id || m.id === id) && Date.now() < m.until ? m : null; }
  _msg(m, ms = 7000) {
    this._m = { ...m, until: Date.now() + ms };
    clearTimeout(this._msgT);
    this._msgT = setTimeout(() => { this._m = null; this._render(); }, ms);
    this._render();
  }

  /* ---------- actions ---------- */
  async run(id, action, code, opts = {}) {
    const I = this.info(id);
    if (I.missing || I.na || !this._hass) return false;
    const data = { entity_id: id };
    if (code) data.code = code;
    let dom = "alarm_control_panel", svc;
    if (action === "disarm") svc = "alarm_disarm";
    else if (opts.force && I.alarmo) { dom = "alarmo"; svc = "arm"; data.mode = MODES[action].alarmo; data.force = true; }
    else svc = MODES[action]?.svc;
    if (!svc) return false;
    this._pend = { id, action, at: Date.now(), lc: I.st.last_changed, s: I.s, code: !!code };
    if (MODES[action]) (this._lastTarget = this._lastTarget || {})[id] = action;
    this._m = null;
    vibrate(10);
    this._render();
    try { await this._hass.callService(dom, svc, data); }
    catch (e) {
      this._pend = null;
      const msg = String(e?.message || e || "");
      const bad = /code|c[oó]digo|pin|usercode/i.test(msg); // lang-allow: matches Home Assistant error messages in any language
      this._fail(bad ? this._t("bad_code") : this._t("failed", { msg: msg || this._t("unknown_err") }), bad ? "code" : "err", id);
      return false;
    }
    clearTimeout(this._pendT);
    if (this._pend) this._pendT = setTimeout(() => this._pendTimeout(), 6000);
    return true;
  }
  _checkPend() {
    const p = this._pend;
    if (!p || !this._hass) return;
    const st = this._hass.states[p.id];
    if (!st) return;
    if (st.last_changed !== p.lc || st.state !== p.s) { this._pend = null; clearTimeout(this._pendT); this._ok(p); return; }
    const o = st.attributes?.open_sensors;
    if (MODES[p.action] && o && Object.keys(o).length && Date.now() - p.at > 300) { this._pend = null; clearTimeout(this._pendT); this._armFail(p, Object.keys(o)); }
  }
  _pendTimeout() {
    const p = this._pend;
    if (!p) return;
    this._pend = null;
    const o = this._hass?.states[p.id]?.attributes?.open_sensors;
    if (MODES[p.action] && o && Object.keys(o).length) this._armFail(p, Object.keys(o));
    else if (p.code) this._fail(this._t("no_change"), "code", p.id);
    else this._fail(this._t("no_reply"), "err", p.id);
  }
  _ok(p) {
    vibrate([10, 40, 14]);
    if (this._kp) {
      const d = this.shadowRoot.querySelector(".disp");
      d?.classList.add("good");
      setTimeout(() => this._closeKp(true), 260);
    } else this._render();
    if (this._dlgAuto(p)) setTimeout(() => this.dispatchEvent(new CustomEvent("awc-close", { bubbles: true, composed: true })), 650);
  }
  _dlgAuto() { return !!this._config._autoClose; }
  _armFail(p, sensors) {
    vibrate([30, 60, 30]);
    const I = this.info(p.id);
    const names = joinNames(sensors.map((s) => this._sensorName(s)), this._tl);
    if (this._kp) this._closeKp();
    this._msg({ id: p.id, kind: "warn", text: this._t("not_armed", { s: names }), force: I.alarmo ? { id: p.id, action: p.action } : null }, 15000);
  }
  _fail(text, type, id) {
    vibrate([30, 60, 30]);
    if (this._kp && type === "code") {
      const K = this._kp;
      K.busy = false; K.code = ""; K.err = text;
      const inp = this.shadowRoot.querySelector(".disp input");
      if (inp) inp.value = "";
      this._kpUpd();
      const d = this.shadowRoot.querySelector(".disp");
      if (d) { d.classList.remove("shake"); void d.offsetWidth; d.classList.add("shake"); }
      return;
    }
    if (this._kp) { this._kp.busy = false; this._kp.err = text; this._kpUpd(); return; }
    this._msg({ id: id || this._sel, kind: "err", text }, 8000);
  }

  _tapMode(k, btn) {
    const I = this.info(this._lay === "full" ? this._sel : this._config.entity);
    if (I.na || I.missing || this._pend) return;
    const cur = I.kind === "off" ? "disarm" : I.kind === "armed" ? I.mode : null;
    if (k === cur) { if (btn) { btn.classList.remove("nudge"); void btn.offsetWidth; btn.classList.add("nudge"); } return; }
    if (this._tooSoon(I)) return;
    if (this._needCode(I, k)) { this.openKp(I.id, k); return; }
    this.run(I.id, k);
  }
  /* The buttons change with the state: for a second after acting, a second tap on the same spot is not another order. */
  _tooSoon(I) {
    if (I.kind !== "pending" && I.kind !== "triggered" && Date.now() - (this._actAt || 0) < 1000) return true;
    this._actAt = Date.now();
    return false;
  }
  _quick() {
    const I = this.info(this._config.entity), q = this._quickAct(I);
    if (!q || this._pend || this._tooSoon(I)) return;
    if (this._needCode(I, q.a)) { this.openKp(I.id, q.a); return; }
    this.run(I.id, q.a);
  }
  _quickAct(I) {
    if (I.na || I.missing || I.kind === "disarming") return null;
    if (["armed", "arming", "pending", "triggered"].includes(I.kind)) return { a: "disarm", ic: "disarm", l: this._t(I.kind === "arming" ? "cancel" : "disarm"), rgb: I.kind === "pending" || I.kind === "triggered" ? RGB.triggered : RGB.off };
    const m = this._defMode(I);
    return m ? { a: m, ic: MODES[m].ic, l: this._t("arm_m", { m: this._ml(m) }), rgb: RGB.armed } : null;
  }

  _click(e) {
    const t = e.target.closest("[data-a],[data-k]");
    if (!t) {
      if (this._lay === "compact" && !this._config._dlg && e.target.closest(".cmp")) this._openDlg();
      return;
    }
    e.stopPropagation();
    if (t.dataset.k) { this._kpKey(t.dataset.k, t); return; }
    const [cmd, arg] = t.dataset.a.split("|");
    switch (cmd) {
      case "open": if (!this._config._dlg) this._openDlg(arg || this._config.entity); break;
      case "m": this._tapMode(arg, t); break;
      case "q": this._quick(); break;
      case "sel": if (arg !== this._sel) { this._sel = arg; vibrate(5); this._render(); } break;
      case "kp-x": this._closeKp(); if (this._config._autoClose) this.dispatchEvent(new CustomEvent("awc-close", { bubbles: true, composed: true })); break;
      case "force": {
        const f = this._m?.force;
        if (!f) break;
        const code = this._codeMem && Date.now() - this._codeMem.at < 60e3 ? this._codeMem.code : null;
        const I = this.info(f.id);
        if (!code && this._needCode(I, f.action)) { this._forceNext = true; this.openKp(f.id, f.action); break; }
        this.run(f.id, f.action, code, { force: true });
        break;
      }
      case "skip": this._hass?.callService("alarmo", "skip_delay", { entity_id: this._sel }).catch?.(() => this._msg({ id: this._sel, kind: "err", text: this._t("skip_fail") })); vibrate(10); break;
      case "close": this.dispatchEvent(new CustomEvent("awc-close", { bubbles: true, composed: true })); break;
      case "mi": this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: this._sel } })); break;
    }
  }

  /* ---------- keypad ---------- */
  openKp(id, action) {
    if (this._lay !== "full") { this._openDlg(id, { id, action }); return; }
    const I = this.info(id);
    this._kp = { id, action, code: "", busy: false, err: "", text: I.codeFmt === "text" };
    const isDis = action === "disarm";
    const title = isDis ? this._t("disarm") : this._t("arm_m", { m: this._ml(action) });
    const sub = `${this._areasList.length ? `${esc(I.name)} · ` : ""}${this._t("type_code")}`;
    this._el.kph.innerHTML = `<div class="kp" role="dialog" aria-label="${title}" style="--b:${isDis ? RGB.disarming : RGB.armed}">
  <div class="kp-h"><button class="ib" data-a="kp-x" aria-label="${this._t("back")}">${ico("back")}</button><div class="t">${title}<small>${sub}</small></div><span class="ib sp"></span></div>
  <div class="disp">${this._kp.text ? '<input type="password" autocomplete="one-time-code" aria-label="${this._t("code")}">' : '<span class="dd" aria-hidden="true"></span>'}</div>
  <div class="kerr" aria-live="assertive"></div>
  <div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button class="key" data-k="${n}">${n}</button>`).join("")}<button class="key fn" data-k="del" aria-label="${this._t("del")}">${ico("del")}</button><button class="key" data-k="0">0</button><button class="key ok" data-k="ok" aria-label="${this._t("confirm")}">${ico("ok")}</button></div>
</div>`;
    this._kpUpd();
    if (this._kp.text) setTimeout(() => this.shadowRoot.querySelector(".disp input")?.focus(), 50);
    else setTimeout(() => this.shadowRoot.querySelector(".key[data-k='1']")?.focus({ preventScroll: true }), 50);
  }
  _closeKp(ok) {
    this._kp = null;
    const k = this._el.kph.firstElementChild;
    if (!k) return;
    k.classList.add("out");
    setTimeout(() => { if (!this._kp) this._el.kph.innerHTML = ""; this._render(); }, ok ? 180 : 160);
  }
  _kpUpd(fromInput) {
    const K = this._kp, r = this.shadowRoot;
    if (!K) return;
    const dd = r.querySelector(".disp .dd");
    if (dd) {
      const have = dd.querySelectorAll("i").length;
      if (!K.code.length) { dd.innerHTML = '<span class="ph"></span><span class="caret"></span>'; dd.firstChild.textContent = this._t("code"); }
      else if (have !== K.code.length) dd.innerHTML = "<i></i>".repeat(K.code.length);
    }
    if (!fromInput) { const inp = r.querySelector(".disp input"); if (inp && inp.value !== K.code) inp.value = K.code; }
    r.querySelector(".kerr").textContent = K.err || "";
    const ok = r.querySelector(".key.ok");
    ok.disabled = !K.code.length || K.busy;
    ok.classList.toggle("busy", K.busy);
    ok.setAttribute("aria-label", this._t(K.busy ? "checking" : "confirm"));
  }
  _kpKey(k, btn) {
    const K = this._kp;
    if (!K || K.busy) return;
    if (btn) { btn.classList.remove("hit"); void btn.offsetWidth; btn.classList.add("hit"); setTimeout(() => btn.classList.remove("hit"), 120); }
    if (k === "ok") { this._kpSubmit(); return; }
    if (k === "del") K.code = K.code.slice(0, -1);
    else if (K.code.length < 16) K.code += k;
    K.err = "";
    vibrate(4);
    this._kpUpd();
  }
  async _kpSubmit() {
    const K = this._kp;
    if (!K || !K.code || K.busy) return;
    K.busy = true; K.err = "";
    this._kpUpd();
    this._codeMem = { code: K.code, at: Date.now() };
    const force = !!this._forceNext;
    this._forceNext = false;
    await this.run(K.id, K.action, K.code, { force });
  }
  _key(e) {
    if (this._kp) {
      const inInput = e.composedPath?.()[0]?.tagName === "INPUT";
      if (e.key === "Escape") { e.preventDefault(); this._click({ target: this.shadowRoot.querySelector("[data-a='kp-x']"), stopPropagation() {} }); return; }
      if (e.key === "Enter") { e.preventDefault(); this._kpSubmit(); return; }
      if (inInput) return;
      if (/^[0-9]$/.test(e.key)) { e.preventDefault(); this._kpKey(e.key, this.shadowRoot.querySelector(`.key[data-k='${e.key}']`)); }
      else if (e.key === "Backspace") { e.preventDefault(); this._kpKey("del", this.shadowRoot.querySelector(".key[data-k='del']")); }
      return;
    }
    if (e.key === "Escape" && this._config?._dlg) this.dispatchEvent(new CustomEvent("awc-close", { bubbles: true, composed: true }));
  }

  /* ---------- Alarmo: ready-to-arm and arm-failure events (admin users only) ---------- */
  async _subscribe() {
    this._subd = true;
    const h = this._hass, conn = h?.connection;
    if (!conn?.subscribeEvents || !h.user?.is_admin) return;
    const mine = (id) => id === this._config.entity || this._areas().includes(id);
    try {
      const u1 = await conn.subscribeEvents((ev) => {
        const d = ev.data || {};
        if (!mine(d.entity_id)) return;
        const r = {};
        Object.values(MODES).forEach((m) => { if (m.st in d) r[m.st] = !!d[m.st]; });
        this._ready[d.entity_id] = r;
        this._html = null; this._render();
      }, "alarmo_ready_to_arm_modes_updated");
      const u2 = await conn.subscribeEvents((ev) => {
        const d = ev.data || {}, p = this._pend;
        if (!p || d.entity_id !== p.id) return;
        this._pend = null; clearTimeout(this._pendT);
        if (d.reason === "open_sensors") this._armFail(p, d.sensors || []);
        else if (d.reason === "invalid_code") this._fail(this._t("bad_code"), "code", p.id);
        else this._fail(this._t("mode_unavail"), "err", p.id);
      }, "alarmo_failed_to_arm");
      this._unsubs = [u1, u2];
      if (!this.isConnected) { this._unsubs.forEach((u) => u()); this._unsubs = null; this._subd = false; }
    } catch (e) { /* not permitted: ignore */ }
  }

  /* ---------- rendering ---------- */
  _ring(I) {
    const spin = (I.kind === "arming" && !I.cd) || I.kind === "disarming";
    let core;
    if (I.cd) core = `<span class="cd cdn" data-end="${I.cd.end}"></span>`;
    else {
      const k = I.kind === "off" ? "disarm" : I.kind === "na" ? "off" : I.kind === "triggered" || I.kind === "pending" ? "alert" : I.kind === "arming" ? MODES[I.target]?.ic || "shield" : I.kind === "disarming" ? "disarm" : MODES[I.mode]?.ic || "sealed";
      core = ico(k);
    }
    const off = I.kind === "off" || I.kind === "na" ? 100 : 0;
    const prg = I.cd ? `data-end="${I.cd.end}" data-total="${I.cd.total}"` : `style="--off:${off}"`;
    return `<div class="ring${spin ? " spin" : ""}"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="trk" cx="50" cy="50" r="45"/><circle class="prg" cx="50" cy="50" r="45" pathLength="100" ${prg}/></svg><span class="rip"></span><span class="rip r2"></span><span class="core">${core}</span></div>`;
  }
  _modesH(I) {
    const dis = I.na || I.missing || I.kind === "disarming" || !!this._pend;
    const cur = I.kind === "off" ? "disarm" : I.kind === "armed" ? I.mode : null;
    const rd = this._ready[I.id];
    // Disarmed, a Disarm button would do nothing; armed, the active mode stays, marked, to see which one it is
    const items = [...(I.kind === "off" ? [] : [["disarm", this._t("disarm"), "disarm"]]), ...I.modes.map((k) => [k, I.kind === "off" && I.modes.length === 1 ? this._t("arm_m", { m: this._ml(k) }) : this._ml(k), MODES[k].ic])];
    return `<div class="modes${items.length >= 4 ? " many" : ""}" role="group" aria-label="${this._t("modes_aria")}">${items.map(([k, l, ic]) => {
      const on = k === cur, tgt = (I.kind === "arming" && k === I.target) || (this._pend?.id === I.id && this._pend.action === k);
      const nr = rd && k !== "disarm" && rd[MODES[k].st] === false;
      const lab = l;
      return `<button class="m${on ? " on" : ""}${tgt ? " tgt" : ""}" data-a="m|${k}" aria-pressed="${on}" aria-label="${lab}${nr ? this._t("nr_aria") : ""}" title="${lab}${nr ? this._t("nr_title") : ""}"${dis && !on ? " disabled" : ""}>${ico(ic)}<span>${lab}</span>${nr ? '<i class="rd"></i>' : ""}</button>`;
    }).join("")}</div>`;
  }
  _msgH(m) {
    return `<div class="msg" role="alert" style="--mc:${m.kind === "err" ? RGB.triggered : RGB.pending}">${ico("alert")}<span>${esc(m.text)}</span>${m.force ? `<button data-a="force">${this._t("arm_anyway")}</button>` : ""}</div>`;
  }
  _hCompact(I) {
    const q = this._quickAct(I), m = this._msgFor(I.id);
    const dots = this._areasList.map((id) => { const A = this.info(id); return `<i style="--c:${RGB[A.kind]}" title="${esc(A.name)}: ${esc(A.short)}"></i>`; }).join("");
    const ln = m ? `<span class="lab ${m.kind}">${esc(m.text)}</span>` : `<span class="lab">${esc(I.label)}</span>`;
    const busy = this._pend?.id === I.id;
    // Disarmed with several modes configured: one button per mode (up to 3).
    const chosen = Array.isArray(this._config.modes) && this._config.modes.length > 1;
    if (q && q.a !== "disarm" && chosen && I.modes.length > 1) {
      const def = this._defMode(I), list = [def, ...I.modes.filter((k) => k !== def)].slice(0, 3)
        .sort((x, y) => I.modes.indexOf(x) - I.modes.indexOf(y));
      const btns = list.map((k) => { const l = this._t("arm_m", { m: this._ml(k) }), pb = busy && this._pend.action === k; return `<button class="qa${pb ? " busy" : ""}${k === def ? " def" : ""}" data-a="m|${k}" style="--b:${RGB.armed}" aria-label="${l}" title="${l}"${this._pend ? " disabled" : ""}>${ico(MODES[k].ic)}</button>`; }).join("");
      return `<div class="cmp" role="button" tabindex="0" aria-label="${this._t("aria_cmp", { n: esc(this._title), l: esc(I.label) })}">${this._ring(I)}
<div class="txt"><div class="name"><span>${esc(this._title)}</span>${dots ? `<span class="dots" aria-hidden="true">${dots}</span>` : ""}</div><div class="ln">${ln}</div></div>
<div class="qas">${btns}</div></div>`;
    }
    return `<div class="cmp" role="button" tabindex="0" aria-label="${this._t("aria_cmp", { n: esc(this._title), l: esc(I.label) })}">${this._ring(I)}
<div class="txt"><div class="name"><span>${esc(this._title)}</span>${dots ? `<span class="dots" aria-hidden="true">${dots}</span>` : ""}</div><div class="ln">${ln}</div></div>
${q ? `<button class="qa${busy ? " busy" : ""}" data-a="q" style="--b:${q.rgb}" aria-label="${q.l}" title="${q.l}">${ico(q.ic)}</button>` : ""}</div>`;
  }
  _hSmall(I) {
    const urgent = I.kind === "pending" || I.kind === "triggered", m = this._msgFor(I.id), rd = this._readiness(I);
    const dots = this._areasList.map((id) => { const A = this.info(id); return `<i style="--c:${RGB[A.kind]}" title="${esc(A.name)}: ${esc(A.short)}"></i>`; }).join("");
    const top = m ? `<span class="lab ${m.kind}">${esc(m.text)}</span>${m.force ? `<button class="mini" data-a="force">${this._t("arm_anyway")}</button>` : ""}`
      : rd?.warn ? `<span class="wtxt">${esc(rd.text)}</span>`
      : `<span>${esc(this._title)}</span>${dots ? `<span class="dots" aria-hidden="true">${dots}</span>` : ""}`;
    const sub = I.cd ? `<span class="sub"> · <span class="cds" data-end="${I.cd.end}"></span></span>` : "";
    return `<div class="sml">
<span id="hd-desc" hidden>${this._t("aria_open", { n: esc(this._title) })}</span><div class="hd" data-a="open" role="button" tabindex="0" aria-describedby="hd-desc">${this._ring(I)}<div class="txt"><div class="name">${top}</div><div class="lab">${esc(I.label)}${sub}</div></div><span class="chev">${ico("chev")}</span></div>
${urgent ? `<button class="cta" data-a="m|disarm" style="--b:${RGB.triggered}">${ico("disarm")}${this._t("disarm")}</button>` : this._modesH(I)}
</div>`;
  }
  _hMedium(I) {
    const urgent = I.kind === "pending" || I.kind === "triggered", m = this._msgFor(I.id), rd = this._readiness(I);
    const sub = rd?.warn ? `<span class="wtxt">${esc(rd.text)}</span>` : this._sub(I);
    const areas = this._areasList.length ? `<div class="amini">${this._areasList.map((id) => { const A = this.info(id); return `<button class="am" data-a="open|${id}" style="--c:${RGB[A.kind]}"><i></i>${esc(A.name)} <small>${A.cd ? `<span class="cds" data-end="${A.cd.end}"></span>` : esc(A.short)}</small></button>`; }).join("")}</div>` : "";
    return `<div class="med">
<span id="hd-desc" hidden>${this._t("aria_open", { n: esc(this._title) })}</span><div class="hd" data-a="open" role="button" tabindex="0" aria-describedby="hd-desc">${this._ring(I)}<div class="txt"><div class="name">${esc(this._title)}</div><div class="lab">${esc(I.label)}</div><div class="sub">${sub}</div></div><span class="chev">${ico("chev")}</span></div>
${urgent ? `<div class="ctas"><button class="cta" data-a="m|disarm" style="--b:${RGB.triggered}">${ico("disarm")}${this._t("disarm")}</button></div>` : this._modesH(I)}
${m ? this._msgH(m) : ""}${areas}</div>`;
  }
  _hFull(I) {
    const c = this._config, A = this._areasList, m = this._msgFor(I.id), rd = this._readiness(I);
    const lang = this._lang;
    const tabs = A.length ? `<div class="tabs" role="tablist">${[c.entity, ...A].map((id) => {
      const X = this.info(id), on = id === I.id;
      return `<button class="tab${on ? " on" : ""}" role="tab" aria-selected="${on}" data-a="sel|${id}" style="--c:${RGB[X.kind]}"><b><i></i><span>${esc(X.name)}</span></b><small>${X.cd ? `${esc(X.short)} · <span class="cds" data-end="${X.cd.end}"></span>` : esc(X.short)}</small></button>`;
    }).join("")}</div>` : "";
    let ctas = "";
    if (I.kind === "pending" || I.kind === "triggered") ctas = `<div class="ctas"><button class="cta" data-a="m|disarm" style="--b:${RGB.triggered}">${ico("disarm")}${this._t("disarm")}</button></div>`;
    else if (I.kind === "arming") ctas = `<div class="ctas"><button class="cta ghost" data-a="m|disarm">${ico("x")}${this._t("cancel")}</button>${I.alarmo ? `<button class="cta" data-a="skip" style="--b:${RGB.armed}">${ico("skip")}${this._t("arm_now")}</button>` : ""}</div>`;
    const foot = I.st ? `${this._t("foot", { d: new Date(I.since).toLocaleDateString(lang, { day: "numeric", month: "short" }).replace(".", ""), t: WI.time(I.since, lang) })}${I.by ? ` · ${esc(I.by)}` : ""}` : "";
    const urgent = I.kind === "pending" || I.kind === "triggered";
    return `<div class="full">
<div class="top"><div class="name">${esc(this._title)}</div>${c._dlg ? `<button class="ib" data-a="close" aria-label="${this._t("close")}">${ico("x")}</button>` : `<button class="ib" data-a="mi" aria-label="${this._t("more_info")}" title="${this._t("more_info")}">${ico("dots")}</button>`}</div>
${tabs}
<div class="hero">${this._ring(I)}<div class="lab" aria-live="polite">${esc(I.label)}</div><div class="sub">${this._sub(I)}</div></div>
${ctas}
${rd ? `<div class="ready ${rd.warn ? "warn" : "ok"}">${ico(rd.warn ? "alert" : "ok")}<span>${esc(rd.text)}</span></div>` : ""}
${m ? this._msgH(m) : ""}
<div class="grow"></div>
${urgent ? "" : this._modesH(I)}
<div class="foot">${foot}</div>
</div>`;
  }

  _render() {
    if (!this._hass || !this._card || !this._config) return;
    const c = this._config, L = this._lay;
    this._areasList = this._areas();
    if (this._sel !== c.entity && !this._areasList.includes(this._sel)) this._sel = c.entity;
    const I = this.info(L === "full" ? this._sel : c.entity);
    const card = this._card;
    card.style.setProperty("--rgb", RGB[I.kind]);
    card.style.setProperty("--k", GLOW[I.kind]);
    ["off", "armed", "arming", "pending", "triggered", "disarming", "na"].forEach((k) => card.classList.toggle(`k-${k}`, k === I.kind));
    const html = L === "compact" ? this._hCompact(I) : L === "small" ? this._hSmall(I) : L === "medium" ? this._hMedium(I) : this._hFull(I);
    if (html !== this._html) {
      const foc = this.shadowRoot.activeElement?.dataset?.a;
      this._el.main.innerHTML = html;
      this._html = html;
      if (foc) this._el.main.querySelector(`[data-a="${foc}"]`)?.focus({ preventScroll: true });
    }
    // Seal animation shown when arming completes.
    const prev = this._kind[I.id];
    this._kind[I.id] = I.kind;
    if (prev && prev !== "armed" && I.kind === "armed") {
      const r = this._el.main.querySelector(".ring");
      r?.classList.add("seal");
      setTimeout(() => r?.classList.remove("seal"), 900);
    }
    this._tick();
    const needFast = !!this._el.main.querySelector("[data-end]");
    if (needFast && !this._fast) this._fast = setInterval(() => this._tick(), 250);
    if (!needFast && this._fast) { clearInterval(this._fast); this._fast = null; }
    if (this._kpReq && L === "full") { const r = this._kpReq; this._kpReq = null; setTimeout(() => this.openKp(r.id, r.action), 120); }
  }
  _tick() {
    const now = Date.now();
    this._el.main.querySelectorAll("[data-end]").forEach((e) => {
      const left = Math.max(0, (Number(e.dataset.end) - now) / 1000);
      if (e.classList.contains("prg")) {
        const tot = Number(e.dataset.total) || 1;
        e.style.setProperty("--off", Math.min(100, (1 - left / tot) * 100).toFixed(2));
      } else if (e.classList.contains("cdn")) e.textContent = fNum(left);
      else e.textContent = left > 0 ? fLong(left) : this._t("moment");
    });
  }

  _openDlg(sel, kp) {
    if (this._dlg || this._config._dlg) return;
    const d = document.createElement("alarm-wow-dialog");
    this._dlg = d;
    d.addEventListener("awc-closed", () => { this._dlg = null; });
    d.open(this, { ...this._config, layout: "full", _dlg: true, _sel: sel || this._config.entity, _kp: kp || null, _autoClose: !!kp });
  }
}

/* =====================================================================
 * Dialog: full view opened from the compact or medium layouts
 * ===================================================================== */
const DLG_CSS = `
:host{position:fixed;inset:0;z-index:10000;display:block}
.scrim{position:absolute;inset:0;background:rgba(6,8,12,.55);animation:fade .2s ease-out}
.pan{position:absolute;left:50%;top:50%;width:min(440px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;transform:translate(-50%,-50%);border-radius:22px;box-shadow:0 30px 80px rgba(0,0,0,.45);animation:pop .26s cubic-bezier(.2,.85,.25,1);--ha-card-border-radius:22px}
.pan alarm-wow-card{height:auto}
:host(.out) .scrim{animation:fade .18s reverse forwards}
:host(.out) .pan{animation:pop .18s reverse forwards}
@media (max-width:520px){
  .pan{top:auto;bottom:0;transform:translateX(-50%);width:100vw;max-height:calc(100dvh - 40px);border-radius:24px 24px 0 0;animation:sheet .3s cubic-bezier(.2,.85,.25,1);padding-bottom:env(safe-area-inset-bottom,0px);--ha-card-border-radius:24px 24px 0 0}
  :host(.out) .pan{animation:sheet .2s reverse forwards}
}
@keyframes fade{from{opacity:0}}
@keyframes pop{from{opacity:0;transform:translate(-50%,-48%) scale(.96)}}
@keyframes sheet{from{transform:translate(-50%,100%)}}
@media (prefers-reduced-motion:reduce){.scrim,.pan{animation:none !important}}
`;
class AlarmWowDialog extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: "open" }); }
  set hass(h) { if (this._c) this._c.hass = h; }
  open(parent, cfg) {
    this._p = parent;
    this.shadowRoot.innerHTML = `<style>${DLG_CSS}</style><div class="scrim"></div><div class="pan" role="dialog" aria-modal="true"></div>`;
    this.shadowRoot.querySelector(".pan").setAttribute("aria-label", T(parent._tl, "alarm"));
    const c = document.createElement("alarm-wow-card");
    c.setConfig(cfg);
    this._c = c;
    this.shadowRoot.querySelector(".pan").appendChild(c);
    this.shadowRoot.querySelector(".scrim").addEventListener("click", () => this.close());
    c.addEventListener("awc-close", () => this.close());
    globalThis.__wowSwipe?.(this.shadowRoot.querySelector(".pan"), this.shadowRoot.querySelector(".pan"), () => this.close(), "translate(-50%,-50%)");
    this._prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.appendChild(this);
    c.hass = parent._hass;
  }
  close(instant) {
    if (this._closing) return;
    this._closing = true;
    const done = () => { document.documentElement.style.overflow = this._prev || ""; this.remove(); this.dispatchEvent(new CustomEvent("awc-closed")); };
    if (instant || this._p?._config?.animations === false) return done();
    this.classList.add("out");
    setTimeout(done, 190);
  }
}

/* =====================================================================
 * Visual editor
 * ===================================================================== */
const SEL = (opts, multiple) => ({ select: { mode: multiple ? "list" : "dropdown", multiple: !!multiple, options: opts.map(([value, label]) => ({ value, label })) } });
/* Editor form, in the editor's language */
const eSchema = (lg) => {
  const O = (k) => T(lg, k), ML = Object.keys(MODES).map((k) => [k, modeLabel(lg, k)]);
  return [
  { name: "entity", required: true, selector: { entity: { domain: "alarm_control_panel" } } },
  { name: "name", selector: { text: {} } },
  { name: "areas", selector: { entity: { domain: "alarm_control_panel", multiple: true } } },
  { name: "modes", selector: SEL(ML, true) },
  { name: "default_mode", selector: SEL([["", `${O("o_auto")} (${modeLabel(lg, "away")})`], ...ML]) },
  { name: "sensors", selector: { entity: { domain: "binary_sensor", multiple: true } } },
  { type: "expandable", name: "", flatten: true, title: O("advanced"), schema: [
    { type: "grid", name: "", flatten: true, schema: [
      { name: "exit_delay", selector: { number: { min: 0, max: 600, step: 1, mode: "box", unit_of_measurement: "s" } } },
      { name: "entry_delay", selector: { number: { min: 0, max: 600, step: 1, mode: "box", unit_of_measurement: "s" } } },
    ] },
    { name: "show_areas", selector: { boolean: {} } },
    { name: "theme", selector: SEL([["auto", O("o_auto_theme")], ["light", O("o_light")], ["dark", O("o_dark")]]) },
    { name: "language", selector: SEL([["auto", O("o_auto_lang")], ...["en", "es", "ca"].map((l) => [l, WI.NAMES[l]])]) },
    { name: "animations", selector: globalThis.__wowSettings.animSel(lg) },
  ] },
  ];
};
const LAYOUTS = [
  ["compact", '<rect x="2" y="13" width="44" height="12" rx="3"/><circle class="a" cx="8.5" cy="19" r="3.4"/><rect class="t" x="14" y="16.5" width="14" height="2" rx="1"/><rect class="a" x="14" y="20.5" width="10" height="2" rx="1"/><rect class="b" x="37" y="15.5" width="7" height="7" rx="2"/>'],
  ["small", '<rect x="2" y="9" width="44" height="20" rx="3"/><circle class="a" cx="8.5" cy="15.5" r="3.6"/><rect class="t" x="15" y="12.6" width="12" height="2" rx="1"/><rect class="a" x="15" y="16.4" width="16" height="2.2" rx="1"/><rect class="b" x="5" y="21.5" width="38" height="5" rx="2"/>'],
  ["medium", '<rect x="2" y="6" width="44" height="26" rx="3"/><circle class="a" cx="10" cy="14" r="4.6"/><rect class="t" x="18" y="11" width="12" height="2" rx="1"/><rect class="a" x="18" y="15" width="17" height="2.4" rx="1"/><rect class="b" x="5" y="22" width="38" height="7" rx="2.5"/>'],
  ["full", '<rect x="8" y="2" width="32" height="34" rx="3"/><rect class="t" x="11" y="5" width="8" height="1.8" rx=".9"/><rect class="b" x="11" y="8.5" width="26" height="4" rx="1.5"/><circle class="a" cx="24" cy="19.5" r="5"/><rect class="a" x="16" y="26.2" width="16" height="2" rx="1"/><rect class="b" x="11" y="30" width="26" height="4" rx="1.5"/>'],
];
const ED_CSS = `
:host{display:block;margin-bottom:16px}
.tl{font-size:14px;font-weight:500;color:var(--primary-text-color);margin:2px 0 10px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:8px}
.o{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 6px 9px;border-radius:12px;border:1px solid var(--divider-color,rgba(127,127,127,.25));color:var(--primary-text-color);font-size:13px;font-weight:500;text-align:center;transition:border-color .2s,background .2s,transform .15s}
.o:hover{border-color:var(--primary-color)}.o:active{transform:scale(.97)}
.o:focus-visible{box-shadow:0 0 0 2px var(--primary-color)}
.o.on{border-color:var(--primary-color);background:color-mix(in srgb,var(--primary-color) 12%,transparent);box-shadow:inset 0 0 0 1px var(--primary-color)}
.o small{font-size:11px;font-weight:400;color:var(--secondary-text-color);line-height:1.3}
.o svg{width:64px;height:48px}
.o svg rect:first-child{fill:color-mix(in srgb,var(--primary-text-color) 6%,transparent);stroke:color-mix(in srgb,var(--primary-text-color) 30%,transparent);stroke-width:1}
.o .a{fill:#34D399}.o .t{fill:color-mix(in srgb,var(--primary-text-color) 45%,transparent)}.o .b{fill:color-mix(in srgb,var(--primary-text-color) 16%,transparent)}
`;
const ED_DEF = { language: "auto", layout: "medium", show_areas: true, animations: "auto", theme: "auto" };
class AlarmWowEditor extends HTMLElement {
  setConfig(c) { this._config = { ...c }; this._render(); }
  set hass(h) { this._hass = h; this._render(); }
  _emit(v) {
    Object.keys(v).forEach((k) => { const x = v[k]; if (x === "" || x === undefined || x === null || (Array.isArray(x) && !x.length) || ED_DEF[k] === x) delete v[k]; });
    this._config = v;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: globalThis.__wowSettings.edOut(v) }, bubbles: true, composed: true }));
    this._render();
  }
  async _render() {
    if (!this._hass || !this._config) return;
    const lg = WI.lang(this._hass, this._config);
    if (!customElements.get("ha-form") && !this._loading) {
      this._loading = true;
      try { const h = await window.loadCardHelpers?.(); const e = await h?.createCardElement({ type: "entities", entities: [] }); await e?.constructor?.getConfigElement?.(); } catch (e) { /* card helpers not available */ }
    }
    if (!this._pick) {
      this._pick = document.createElement("div");
      const sr = this._pick.attachShadow({ mode: "open" });
      sr.innerHTML = `<style>${ED_CSS}</style><div class="tl"></div><div class="grid" role="radiogroup"></div>`;
      this._tt = sr.querySelector(".tl");
      this._grid = sr.querySelector(".grid");
      this._grid.addEventListener("click", (e) => { const b = e.target.closest(".o"); if (b) this._emit({ ...this._config, layout: b.dataset.l }); });
      this.appendChild(this._pick);
    }
    const sel = ["compact", "small", "full"].includes(this._config.layout) ? this._config.layout : "medium";
    if (`${sel}|${lg}` !== this._pk) {
      this._pk = `${sel}|${lg}`;
      this._tt.textContent = T(lg, "l_layout");
      this._grid.setAttribute("aria-label", T(lg, "l_layout"));
      this._grid.innerHTML = LAYOUTS.map(([k, svg]) => `<button class="o${k === sel ? " on" : ""}" role="radio" aria-checked="${k === sel}" data-l="${k}"><svg viewBox="0 0 48 38" aria-hidden="true">${svg}</svg>${T(lg, `lay_${k}`)}<small>${T(lg, `lay_${k}_d`)}</small></button>`).join("");
    }
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => { const k = `l_${s.name}`, v = T(WI.lang(this._hass, this._config), k); return v === k ? s.name : v; };
      this._form.computeHelper = (s) => { const k = `h_${s.name}`, v = T(WI.lang(this._hass, this._config), k); return v === k ? undefined : v; };
      this._form.addEventListener("value-changed", (ev) => { ev.stopPropagation(); this._emit({ ...ev.detail.value }); });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    globalThis.__wowDevice.form(this._form, eSchema(lg), lg, LAYOUTS.map(([k]) => [k, T(lg, `lay_${k}`)]));
    this._form.data = globalThis.__wowSettings.edIn({ ...ED_DEF, ...this._config });
    globalThis.__wowSettings.edLink(this); // «WOW Cards settings» at the top of every editor
  }
}

if (!customElements.get("alarm-wow-editor")) customElements.define("alarm-wow-editor", AlarmWowEditor);
if (!customElements.get("alarm-wow-dialog")) customElements.define("alarm-wow-dialog", AlarmWowDialog);
if (!customElements.get("alarm-wow-card")) {
  globalThis.__wowDevice.card(AlarmWowCard); // a format per device
  customElements.define("alarm-wow-card", AlarmWowCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "alarm-wow-card", name: "Alarm WOW Card", description: T(WI.haLang(), "card_desc"), preview: true });
  console.info(`%c ALARM-WOW-CARD %c v${AWC_VERSION} `, "background:#34D399;color:#0b0d12;border-radius:3px 0 0 3px;padding:2px 4px", "background:#EF4444;color:#fff;border-radius:0 3px 3px 0;padding:2px 4px");
}
})();