/*
 * Cover WOW Card for Home Assistant
 *   custom:cover-wow-card         shutters, blinds, venetian blinds, curtains and awnings (cover.*)
 *   custom:cover-wow-group-card   several covers drawn as one facade
 *
 * The window illustration is the control: dragging the cover sets a target, shown as a
 * ghost line, and the drawing then travels at the cover's real speed (learned from past
 * runs) with the remaining time. Venetian blinds tilt with a sideways drag; curtains
 * drag horizontally. Usual positions are learned from history and act as snap points
 * alongside 0 % and 100 %. Supported cover_type values: persiana, estor, veneciana,
 * cortina and toldo. Layouts: compact, row, tile and wide; layout: auto adapts. Tapping
 * opens a fullscreen dialog with a large control, history (24 h / 7 days) and habits.
 *
 * type: custom:cover-wow-card
 * entity: cover.office_shutter
 * cover_type: persiana
 *
 * The group card shows several windows on one facade. With linked mode on (linked: true,
 * toggled in the UI), dragging one moves them all and a single ghost line spans every window.
 *
 * type: custom:cover-wow-group-card
 * entities: [cover.left_blind, cover.right_blind]
 */
(() => {
const CWC_VERSION = "1.2.1";

const HR = 3600e3, MIN = 60e3, DAY = 864e5;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v) => (v === undefined || v === null || v === "" || isNaN(Number(v)) ? null : Number(v));
const f1 = (v) => (Math.round(v * 10) / 10).toString();
const fTime = (t, lang) => new Date(t).toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" });
const fWd = (t, lang) => { const s = new Date(t).toLocaleDateString(lang, { weekday: "short" }).replace(".", ""); return s.charAt(0).toUpperCase() + s.slice(1); };
const fDay = (t, lang) => new Date(t).toLocaleDateString(lang, { day: "numeric", month: "short" }).replace(".", "");
const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const vibrate = (ms) => { try { navigator.vibrate?.(ms); } catch (e) { /* vibration unsupported */ } };
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } },
};
function fDur(ms) {
  const m = Math.max(0, Math.round(ms / MIN));
  if (m < 1) return "menos de 1 min";
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 48) return m % 60 ? `${h} h ${String(m % 60).padStart(2, "0")} min` : `${h} h`;
  return `${Math.round(h / 24)} días`;
}
function fAgo(ms) {
  const m = Math.floor(ms / MIN);
  if (m < 1) return "ahora mismo";
  if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? "desde ayer" : `hace ${d} días`;
}
const capFirst = (s) => (s ? String(s).charAt(0).toUpperCase() + String(s).slice(1) : s);
const fMinOfDay = (m) => { const r = Math.round(m / 5) * 5; return `${Math.floor(r / 60) % 24}:${String(r % 60).padStart(2, "0")}`; };

/* Registered properties so the illustration can animate: --o actual opening, --g target, --t slat tilt */
["--o", "--g", "--t"].forEach((n) => { try { window.CSS.registerProperty({ name: n, syntax: "<number>", inherits: true, initialValue: n === "--t" ? "1" : "0" }); } catch (e) { /* already registered */ } });

/* ---------- colors ---------- */
const RGB = { open: "251,191,36", closed: "129,140,248", moving: "56,189,248", off: "148,163,184" };
const C2 = { open: "#F97316", closed: "#6366F1", moving: "#6366F1", off: "#475569" };
const BAD = ["unavailable", "unknown"];
const F = { OPEN: 1, CLOSE: 2, SET: 4, STOP: 8, TOPEN: 16, TCLOSE: 32, TSTOP: 64, TSET: 128 };

/* ---------- cover types ---------- */
const TYPES = {
  persiana: { label: "Persiana", hint: "Exterior, de lamas que se enrollan en un cajón", on: "Subida", off: "Bajada", ing: ["Subiendo…", "Bajando…"], a: { open: "Subir", close: "Bajar" }, v: ["subir", "bajar"], pr: "la", fab: "#b4bcc8", axis: "y", ic: { open: "up", close: "down" }, order: ["open", "stop", "close"] },
  estor: { label: "Estor", hint: "Tela enrollable por dentro de la ventana", on: "Subido", off: "Bajado", ing: ["Subiendo…", "Bajando…"], a: { open: "Subir", close: "Bajar" }, v: ["subir", "bajar"], pr: "lo", fab: "#d8cbb2", axis: "y", ic: { open: "up", close: "down" }, order: ["open", "stop", "close"] },
  veneciana: { label: "Veneciana", hint: "Lamas que suben, bajan y se giran", on: "Subida", off: "Bajada", ing: ["Subiendo…", "Bajando…"], a: { open: "Subir", close: "Bajar" }, v: ["subir", "bajar"], pr: "la", fab: "#e4dfd6", axis: "y", ic: { open: "up", close: "down" }, order: ["open", "stop", "close"] },
  cortina: { label: "Cortina", hint: "Tela que se recoge a los lados", on: "Abierta", off: "Cerrada", ing: ["Abriendo…", "Cerrando…"], a: { open: "Abrir", close: "Cerrar" }, v: ["abrir", "cerrar"], pr: "la", fab: "#c9b49e", axis: "x", ic: { open: "apart", close: "join" }, order: ["open", "stop", "close"] },
  toldo: { label: "Toldo", hint: "Lona exterior que da sombra", on: "Extendido", off: "Recogido", ing: ["Extendiendo…", "Recogiendo…"], a: { open: "Extender", close: "Recoger" }, v: ["extender", "recoger"], pr: "lo", fab: "#c8643a", axis: "y", ic: { open: "down", close: "up" }, order: ["close", "stop", "open"] },
};
const OPENINGS = { center: "Al centro (dos hojas)", left: "Se recoge a la izquierda", right: "Se recoge a la derecha" };
function guessType(st, id, name) {
  const s = `${name || ""} ${id || ""} ${st?.attributes?.friendly_name || ""}`.toLowerCase();
  if (/toldo|awning|pergol|parasol/.test(s)) return "toldo";
  if (/cortin|curtain|drape/.test(s)) return "cortina";
  if (/venec|venet|lama|slat/.test(s)) return "veneciana";
  if (/estor|\bstor|screen|roller blind|shade|blind/.test(s)) return "estor";
  if (/persian|shutter|rollo/.test(s)) return "persiana";
  const dc = st?.attributes?.device_class, feat = num(st?.attributes?.supported_features) || 0;
  if (dc === "awning") return "toldo";
  if (dc === "curtain") return "cortina";
  if (feat & (F.TSET | F.TOPEN)) return "veneciana";
  if (dc === "shade") return "estor";
  if (dc === "blind") return "estor";
  return "persiana";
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
 * Window illustration (viewBox 100). --o = actual opening (0-1), --g = target, --t = slat tilt
 * ===================================================================== */
const GEO = {
  win: { x: 21, y: 15, w: 58, h: 60 },
  toldo: { x: 29, y: 41, w: 42, h: 36 },
  aw: { top: 15, len: 52 },
  cur: { l: 15, r: 85, c: 50, min: 0.16 },
};
function winSvg(type, u, opening = "center") {
  const G = type === "toldo" ? GEO.toldo : GEO.win;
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
    case "estor":
      body = vert(`<rect class="fb tr" x="${G.x}" y="${G.y}" width="${G.w}" height="${G.h}"/><path class="tx" d="M${G.x} ${G.y + 20}h${G.w}M${G.x} ${G.y + 40}h${G.w}"/><rect class="bar" x="${G.x - 1}" y="${Y2 - 2.6}" width="${G.w + 2}" height="2.6" rx="1.3"/><rect class="bar" x="47" y="${Y2 - 1.2}" width="6" height="2.2" rx="1"/>`);
      head = `<rect class="box" x="${G.x - 2}" y="${G.y - 4.5}" width="${G.w + 4}" height="5" rx="2.5"/>`;
      break;
    case "veneciana": {
      let sl = "";
      for (let y = G.y + 2.6; y < Y2 - 3; y += 3.9) sl += `<rect class="sl2" x="${G.x}" y="${f1(y - 1.7)}" width="${G.w}" height="3.4" rx="1.1"/>`;
      body = vert(`<path class="ld" d="M33 ${G.y}v${G.h}M67 ${G.y}v${G.h}"/>${sl}<rect class="bar" x="${G.x}" y="${Y2 - 2.8}" width="${G.w}" height="2.8" rx="1"/>`);
      head = `<rect class="box" x="${G.x - 2}" y="${G.y - 4.5}" width="${G.w + 4}" height="5" rx="1.5"/>`;
      break;
    }
    case "cortina": {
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
    case "toldo": {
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
    default: { // persiana (roller shutter)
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
  if (type === "toldo") return clamp((y - GEO.aw.top - 3) / GEO.aw.len, 0, 1);
  if (type === "cortina") {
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
svg.win{display:block;width:100%;height:100%;overflow:visible;--x:var(--o);transition:--o var(--od,.6s) var(--oe,cubic-bezier(.4,0,.2,1)),--t .55s cubic-bezier(.4,0,.2,1)}
svg.win.nt{transition:none}
.win .sh{--x:var(--o)}
.win .gh,.win .ge{--x:var(--g)}
.win .frm{fill:var(--frame);stroke:var(--line);stroke-width:.8}
.win .mul{stroke:var(--frame);stroke-width:2.2}
.win .stars{fill:#fff;opacity:0;transition:opacity .8s}
.win.night .stars{opacity:.85}
.win .lp{opacity:calc(var(--o) * var(--sun,1) * .9)}
.win .fb{fill:var(--fab)}
.win .fb.tr{fill-opacity:.97}
.win .sl,.win .tx,.win .fold{fill:none;stroke:var(--ink);stroke-width:.7}
.win .tx{opacity:.5}
.win .fold{stroke-width:1.1}
.win .ld{fill:none;stroke:var(--ink);stroke-width:.5}
.win .sl2{fill:var(--fab);stroke:var(--ink);stroke-width:.35;transform-box:fill-box;transform-origin:center;transform:scaleY(calc(1 - var(--t) * .82))}
.win .bar{fill:var(--boxc);stroke:var(--line);stroke-width:.5}
.win .box{fill:var(--boxc);stroke:var(--line);stroke-width:.7}
.win .rod{stroke:var(--boxc);stroke-width:2.2;stroke-linecap:round}
.win .fin{fill:var(--boxc)}
.win .mvY{transform:translateY(calc(var(--x) * -60px))}
.win .cL{transform-origin:15px 0;transform:scaleX(calc(.16 + (1 - var(--x)) * .84))}
.win .cR{transform-origin:85px 0;transform:scaleX(calc(.16 + (1 - var(--x)) * .84))}
.win .cL1{transform-origin:15px 0;transform:scaleX(calc(.16 + (1 - var(--x)) * .84))}
.win .cR1{transform-origin:85px 0;transform:scaleX(calc(.16 + (1 - var(--x)) * .84))}
.win .eY{transform:translateY(calc(var(--g) * -60px))}
.win .eL{transform:translateX(calc((.16 + (1 - var(--g)) * .84) * 35px))}
.win .eR{transform:translateX(calc((.16 + (1 - var(--g)) * .84) * -35px))}
.win .eL1{transform:translateX(calc((.16 + (1 - var(--g)) * .84) * 70px))}
.win .eR1{transform:translateX(calc((.16 + (1 - var(--g)) * .84) * -70px))}
.win .wall{fill:var(--wallc)}
.win .stA{fill:var(--fab)}
.win .stB{fill:var(--cream)}
.win .awc{transform-origin:0 15px;transform:scaleY(calc(.02 + var(--x) * .98))}
.win .awl{fill:none;stroke:var(--ink);stroke-width:.5}
.win .awv{transform:translateY(calc(var(--x) * 52px))}
.win .awe{stroke:var(--ink);stroke-width:.4}
.win .eA{transform:translateY(calc(var(--g) * 52px))}
.win .shd{fill:#000;opacity:calc(var(--o) * .45)}
.win .gsh{fill:#000;opacity:calc(var(--o) * .28)}
.win .gw{opacity:0;transition:opacity .2s}
.win.g-on .gw{opacity:1}
.win .ghf{fill:rgba(var(--gc),.16)}
.win.t-cortina .ghf,.win.t-toldo .ghf{fill:rgba(var(--gc),.08)}
.win .ge{fill:none;stroke:rgb(var(--gc));stroke-width:1.6;stroke-dasharray:3 2.2;stroke-linecap:round}
.win.day{--sky1:#5aaef0;--sky2:#cfe8fb;--sun:1}
.win.night{--sky1:#070d24;--sky2:#22305c;--sun:0}
.win.t-toldo .lp{display:none}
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
  const r = await hass.callWS({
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
ha-card:focus-visible{box-shadow:0 0 0 2px var(--acc)}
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
@container (max-width:200px){.l-compact .eta{display:none}.l-compact .ctl{gap:4px}.l-compact .b{height:30px;border-radius:9px}}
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
      s.axis = S.type === "veneciana" && S.canTilt && Math.abs(dx) > Math.abs(dy) * 1.3 ? "tilt" : "pos";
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
    return { entity: e || "cover.persiana" };
  }
  static getConfigElement() { return document.createElement("cover-wow-editor"); }
  setConfig(c) {
    if (!c || !c.entity) throw new Error('Indica "entity" (cover.*)');
    if (!/^cover\./.test(c.entity)) throw new Error("La entidad tiene que ser un cover.*");
    const prev = this._config;
    this._config = { layout: "auto", cover_type: "auto", opening: "center", travel_time: 20, tap_action: "fullscreen", show_buttons: true, default_range: "24h", animations: true, ...c };
    if (!prev || prev.entity !== c.entity) {
      this._rows = null; this._fetchedAt = 0; this._target = null; this._mv = null;
      this._speed = store.get(`cwc-speed:${c.entity}`);
      this._hab = store.get(`cwc-hab:${c.entity}`) || null;
    }
    this._build();
    if (this._hass) { this._update(); if (!this._fetchedAt) this._fetch(); }
  }
  get _lang() { return this._hass?.locale?.language || this._hass?.language || "es"; }
  get _opening() { return OPENINGS[this._config.opening] ? this._config.opening : "center"; }
  get _rowsDef() { const L = this._config?.layout; return L === "row" ? 1 : L === "tile" ? 4 : 2; }
  getCardSize() { return this._rowsDef; }
  getGridOptions() { return { columns: this._config?.layout === "wide" ? 12 : 6, rows: this._rowsDef, min_columns: 3, min_rows: 1 }; }
  getLayoutOptions() { return { grid_columns: this._config?.layout === "wide" ? 4 : 2, grid_rows: this._rowsDef }; }

  set hass(h) {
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
<ha-card tabindex="0" role="button">
  <div class="bg"></div><div class="glow"></div>
  <div class="fg">
    <div class="art" tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="100"><span class="dw"></span><span class="ob">${ico("off")}</span><span class="bub"></span></div>
    <div class="main">
      <div class="txt"><div class="name"></div><div class="pct"></div><div class="sub"><span class="stl"></span><span class="eta"></span></div><div class="extra"></div></div>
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
    this._card.addEventListener("keydown", (e) => { if (e.target === this._card && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); this._onTap(); } });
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
    const t = this._config.cover_type;
    if (TYPES[t]) return t;
    return guessType(this._hass?.states[this._config.entity], this._config.entity, this._config.name);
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
    const c = this._config, h = this._hass, id = c.entity, st = h?.states[id], now = Date.now(), type = this._type(), T = TYPES[type];
    const name = c.name ?? capFirst(st?.attributes?.friendly_name ?? id), lang = this._lang, day = this._day();
    if (!st) return { missing: true, unavail: true, kind: "off", label: "Sin conexión", name, type, T, lang, pos: this._lastPos ?? 0, est: this._lastPos ?? 0, day, ctlOk: false, feat: 0 };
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
        if (st.last_updated === this._lastSentLu) setTimeout(() => this._msg(`No ha respondido. Revisa que nada ${type === "toldo" ? "lo" : "la"} bloquee.`, "err", 8000));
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
    const label = unavail ? "Sin conexión" : dir === "opening" ? T.ing[0] : dir === "closing" ? T.ing[1] : pos >= 99 ? T.on : pos <= 1 ? T.off : `${T.on} al ${pos} %`;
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
      if (r && r.catch) r.catch((e) => { console.warn("cover-wow-card", e); this._target = null; this._msg("No se ha podido enviar la orden. Inténtalo de nuevo.", "err", 6000); });
    } catch (e) { console.warn("cover-wow-card", e); this._target = null; this._msg("No se ha podido enviar la orden.", "err", 6000); }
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
      svg.style.setProperty("--o", o.toFixed(3));
    }
    const g = this._drag && this._drag.v !== null ? this._drag.v : S.dir && S.pending ? S.goal : null;
    svg.classList.toggle("g-on", g !== null && !S.unavail);
    if (g !== null) svg.style.setProperty("--g", (g / 100).toFixed(3));
    svg.style.setProperty("--t", ((S.tiltV ?? 100) / 100).toFixed(3));
  }
  _mkSvg(host, u, S) {
    host.innerHTML = winSvg(S.type, u, this._opening);
    const svg = host.querySelector("svg");
    const fab = /^#[0-9a-f]{3,8}$/i.test(this._config.fabric_color || "") ? this._config.fabric_color : S.T.fab;
    svg.style.setProperty("--fabc", fab);
    svg.classList.add("nt");
    svg.style.setProperty("--o", ((S.dir ? S.est : S.pos) / 100).toFixed(3));
    svg.style.setProperty("--t", ((S.tiltV ?? 100) / 100).toFixed(3));
    svg._k = "init";
    requestAnimationFrame(() => requestAnimationFrame(() => { svg.classList.remove("nt"); svg._k = null; this._update(); this._dlg?.refresh(); }));
    return svg;
  }

  _etaText(S) {
    if (this._m && Date.now() < this._m.until) return { t: this._m.text, cls: this._m.kind };
    if (S.missing) return { t: `No encuentro ${this._config.entity}`, cls: "" };
    if (this._drag && this._drag.v !== null) return { t: `→ ${this._drag.v} %`, cls: "go" };
    if (this._tiltDrag !== null && this._tiltDrag !== undefined) return { t: `Lamas ${tiltWord(this._tiltDrag)}`, cls: "go" };
    if (S.unavail) return { t: `desde las ${fTime(S.since, S.lang)}`, cls: "" };
    if (S.dir) {
      const to = S.goal === 100 ? "" : S.goal === 0 ? "" : ` al ${S.goal} %`;
      const e = S.eta === null ? "" : S.eta < 1 ? "llegando" : `≈ ${Math.ceil(S.eta)} s`;
      return { t: [S.goal !== null ? `→ ${S.goal} %` : "", e].filter(Boolean).join(" · "), cls: "" };
    }
    return { t: fAgo(Date.now() - S.since), cls: "" };
  }
  _extraText(S) {
    const hb = this._hab, T = S.T;
    if (hb?.closeAt != null) return `Sueles ${T.v[1]}${T.pr} sobre las ${fMinOfDay(hb.closeAt)}`;
    if (hb?.openAt != null) return `Sueles ${T.v[0]}${T.pr} sobre las ${fMinOfDay(hb.openAt)}`;
    if (S.canTilt) return `Lamas ${tiltWord(S.tiltV)} · desliza de lado para girarlas`;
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
    e.bub.textContent = dv != null ? `${dv} %` : this._tiltDrag != null ? `Lamas ${this._tiltDrag} %` : "";
    // buttons
    const showB = c.show_buttons !== false;
    e.ctl.style.display = showB ? "" : "none";
    if (showB) {
      const order = T.order.join();
      if (order !== this._ordK) { this._ordK = order; T.order.forEach((a) => e.ctl.appendChild(e.b[a])); }
      const lab = { open: T.a.open, close: T.a.close, stop: "Parar" };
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
    art.setAttribute("aria-label", `${S.name}. Arrastra o usa las flechas para moverla${S.canTilt ? ". Desliza de lado para girar las lamas" : ""}`);
    card.classList.toggle("notap", c.tap_action === "none");
    card.setAttribute("aria-label", `${S.name}: ${S.label}${et.t ? `, ${et.t}` : ""}. Intro: detalles`);
    card.title = S.ctlOk ? `Arrastra ${T.axis === "x" ? "de lado" : "arriba o abajo"} en el dibujo · toca para ver los detalles` : "";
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
    } catch (e) { console.warn("cover-wow-card: historial no disponible", e); this._fetchedAt = Date.now(); }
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
const tiltWord = (v) => (v <= 15 ? "cerradas" : v >= 85 ? "abiertas" : "entreabiertas");

/* =====================================================================
 * Fullscreen dialog
 * ===================================================================== */
const RANGES = { "24h": { label: "24 horas", long: "las últimas 24 horas" }, "7d": { label: "7 días", long: "los últimos 7 días" } };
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
<div class="ov" role="dialog" aria-modal="true">
  <div class="aur"><i></i><i></i></div>
  <div class="scroll"><div class="in">
    <div class="top"><div><div class="nm"></div><div class="dt"></div></div>
      <button class="x" aria-label="Cerrar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="hero">
      <div class="art hart" tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="100"><span class="dw"></span><span class="ob">${ico("off")}</span></div>
      <div class="hpct"></div>
      <div class="hst"></div><div class="hsub" aria-live="polite"></div>
      <div class="hctl">${hb("open")}${hb("stop")}${hb("close")}</div>
      <div class="pres"></div>
      <div class="tilt"><span>Lamas</span><button class="pr" data-t="0">Cerradas</button><button class="pr" data-t="50">A medias</button><button class="pr" data-t="100">Abiertas</button></div>
      <div class="phint"></div>
    </div>
    <nav class="rgs">${Object.entries(RANGES).map(([k, v]) => `<button class="rg" data-r="${k}">${v.label}</button>`).join("")}</nav>
    <div class="panel"></div>
    <div class="foot"><span class="upd"></span><button class="btn mi">Más información</button></div>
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
    if (S.st) e.upd.textContent = `Último cambio ${fTime(S.since, lang)}`;
    card.paint(e.svg, S);
    const dv = card._drag?.v;
    e.pct.innerHTML = S.unavail ? "–" : `${dv ?? Math.round(S.dir ? S.est : S.pos)}<small>%</small>`;
    e.pct.classList.toggle("go", dv != null);
    const hs = `${S.dir ? ico(S.dir === "opening" ? T.ic.open : T.ic.close) : ""}${S.label}`;
    if (hs !== this._hsH) { this._hsH = hs; e.hst.innerHTML = hs; }
    const et = card._etaText(S);
    let sub = et.t;
    if (!S.dir && !card._drag && !et.cls && !S.unavail) sub = `${S.pos <= 1 ? T.off : S.pos >= 99 ? T.on : "Así"} desde las ${fTime(S.since, lang)}`;
    if (S.dir && !et.cls) sub = `${S.goal === 100 ? `Hasta ${T.on.toLowerCase()}` : S.goal === 0 ? `Hasta ${T.off.toLowerCase()}` : `Hasta el ${S.goal} %`}${S.eta !== null ? ` · ${S.eta < 1 ? "llegando" : `faltan ≈ ${Math.ceil(S.eta)} s`}` : ""}`;
    e.hsub.textContent = sub;
    e.hsub.className = `hsub ${et.cls}`;
    // large buttons
    const order = T.order.join();
    if (order !== this._ordK) { this._ordK = order; T.order.forEach((a) => e.hctl.appendChild(e.hb[a])); }
    const lab = { open: T.a.open, close: T.a.close, stop: "Parar" };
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
      e.pres.innerHTML = pts.map((p) => `<button class="pr" data-p="${p}" ${favs.includes(p) ? 'title="Posición habitual"' : ""}>${favs.includes(p) ? ico("star") : ""}${p === 0 ? T.off : p === 100 ? T.on : `${p} %`}</button>`).join("");
    }
    e.pres.querySelectorAll(".pr").forEach((b) => { const p = +b.dataset.p, at = (S.goal ?? S.pos); b.classList.toggle("on", Math.abs(p - at) <= 2); b.toggleAttribute("disabled", !S.ctlOk); });
    e.tilt.classList.toggle("on", !!S.canTilt);
    if (S.canTilt) e.tilt.querySelectorAll(".pr").forEach((b) => b.classList.toggle("on", Math.abs(+b.dataset.t - S.tiltV) <= 15));
    e.phint.textContent = S.unavail ? "Cuando vuelva la conexión podrás moverla desde aquí." : S.canPos ? `Arrastra ${T.axis === "x" ? "de lado" : "arriba o abajo"} en el dibujo para dejarla donde quieras${S.canTilt ? " · de lado gira las lamas" : ""}` : "Toca el dibujo para abrir o cerrar";
    const art = e.art;
    art.classList.toggle("ax-x", T.axis === "x");
    art.setAttribute("aria-valuenow", String(S.pos));
    art.setAttribute("aria-valuetext", S.label);
    art.setAttribute("aria-label", `${S.name}. Arrastra o usa las flechas para moverla`);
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
      p.innerHTML = `<div class="card"><div class="skel s"></div></div><div class="card"><div class="skel"></div></div>`;
      if (!card._fetching) card._fetch().then(() => { if (!card._rows && !this._closing) p.innerHTML = `<div class="card"><div class="empty">No he podido cargar el historial. Puede que la conexión con Home Assistant se haya cortado un momento.</div><div style="margin-top:12px"><button class="btn retry">${ico("retry")}Reintentar</button></div></div>`; p.querySelector(".retry")?.addEventListener("click", () => { card._fetchedAt = 0; this._render(); }); });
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
    const card = this._card, lang = this.lang, rg = RANGES[this._r], S = card.state(), T = S.T;
    const now = Date.now(), t0 = this._r === "7d" ? startOfDay(now) - 6 * DAY : now - 24 * HR;
    this._span = { t0, t1: now };
    const A = analyze(rows, t0, now);
    this._A = A;
    if (!A.segs.length) return this._box("", `<div class="empty">Todavía no hay historial. En cuanto ${T.pr} muevas, verás aquí cuándo y hasta dónde.</div>`);
    const n = A.moves.length, hb = card._hab || {};
    let ins = n ? `En ${rg.long} se ha movido <b>${n} ${n === 1 ? "vez" : "veces"}</b>.` : `En ${rg.long} no se ha movido.`;
    const parts = [];
    if (A.closed > MIN) parts.push(`${T.off.toLowerCase()} <b>${fDur(A.closed)}</b>`);
    if (A.open > MIN) parts.push(`${T.on.toLowerCase()} del todo <b>${fDur(A.open)}</b>`);
    if (A.part > MIN) parts.push(`a medias <b>${fDur(A.part)}</b>`);
    if (parts.length) ins += ` Ha estado ${parts.length > 1 ? `${parts.slice(0, -1).join(", ")} y ${parts[parts.length - 1]}` : parts[0]}.`;
    const hab = [];
    if (hb.closeAt != null) hab.push(`${T.v[1]}${T.pr} sobre las <b>${fMinOfDay(hb.closeAt)}</b>`);
    if (hb.openAt != null) hab.push(`${T.v[0]}${T.pr} sobre las <b>${fMinOfDay(hb.openAt)}</b>`);
    if (hab.length) ins += ` Sueles ${hab.join(" y ")}.`;
    if (A.off > MIN) ins += ` Estuvo sin conexión ${fDur(A.off)}.`;
    const stat = (l, v, c) => `<div class="sx" style="--c:${c}"><div class="l">${l}</div><div class="v">${v}</div></div>`;
    const stats = [
      stat("Movimientos", `${n}`, RGB.moving),
      stat(`Tiempo ${T.off.toLowerCase()}`, fDur(A.closed), RGB.closed),
      stat(`${T.on} del todo`, fDur(A.open), RGB.open),
      A.avg !== null ? stat("Posición media", `${Math.round(A.avg)} %`, RGB.open) : "",
    ].join("");
    const evs = A.moves.slice(-12).reverse().map((m) => {
      const up = m.to > m.from, c = m.to <= 2 ? RGB.closed : RGB.open;
      const lab = m.to <= 1 ? T.off : m.to >= 99 ? T.on : `Al ${m.to} %`;
      const day = this._r === "7d" || startOfDay(m.t) !== startOfDay(now) ? `${fWd(m.t, lang)} ${fDay(m.t, lang)} · ` : "";
      return `<div class="e" style="--c:${c}"><span class="d">${ico(up ? T.ic.open : T.ic.close)}</span><span class="w">${lab}<small>${day}desde ${m.from} %</small></span><span class="r">${fTime(m.t, lang)}</span></div>`;
    }).join("");
    return this._box("", `<div class="ins">${ins}</div>`)
      + this._box("Posición", `<div class="chart ch"></div>`)
      + this._box("Resumen", `<div class="stats">${stats}</div>`)
      + (evs ? this._box("Movimientos", `<div class="ev">${evs}</div>`) : "");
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
      for (let d = startOfDay(t0); d < t1; d += DAY) { const x = X(d); if (x >= padL) s += `<line x1="${f1(x)}" x2="${f1(x)}" y1="${top}" y2="${top + ph}" stroke="rgba(${INK},.1)"/>`; const xm = X(Math.min(d + DAY / 2, t1 - HR)); s += `<text class="ax" x="${f1(xm)}" y="${H - 6}" text-anchor="middle">${startOfDay(d) === startOfDay(t1) ? "Hoy" : fWd(d, lang)}</text>`; }
    } else {
      const d0 = new Date(t0); d0.setMinutes(0, 0, 0);
      let t = d0.getTime() + HR;
      while (new Date(t).getHours() % 3) t += HR;
      for (; t < t1 - 40 * MIN; t += 3 * HR) { const x = X(t); if (x < padL + 12 || x > W - 52) continue; s += `<text class="ax" x="${f1(x)}" y="${H - 6}" text-anchor="middle">${new Date(t).getHours()}h</text>`; }
      s += `<text class="ax" x="${W - padR}" y="${H - 6}" text-anchor="end">ahora</text>`;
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
      tip.innerHTML = `<b>${week ? `${fWd(t, lang)} ` : ""}${fTime(t, lang)}</b> · ${!g ? "sin datos" : g.k === "off" ? "sin conexión" : g.k === "mv" ? "moviéndose" : `${g.p} %`}`;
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
const E_LABELS = {
  entity: "Persiana, estor, cortina o toldo", name: "Nombre", layout: "Formato", tap_action: "Al tocar la tarjeta", opening: "Cómo se abre la cortina",
  invert_position: "Invertir la posición", travel_time: "Lo que tarda de punta a punta", show_buttons: "Botones de subir, parar y bajar", fabric_color: "Color de la tela",
  sun_entity: "Sol (día y noche en el dibujo)", default_range: "Historial al abrir", theme: "Tema", animations: "Animaciones",
};
const E_HELP = {
  invert_position: "Para motores que dicen 100 % cuando está cerrada.",
  travel_time: "Solo hasta que la tarjeta aprenda la velocidad real con el primer recorrido largo.",
  fabric_color: "En hexadecimal, por ejemplo #2F6B5E. Vacío: el color de serie.",
  tap_action: "El dibujo siempre se arrastra; esto es para el resto de la tarjeta.",
};
const ED_DEF = { layout: "auto", tap_action: "fullscreen", opening: "center", travel_time: 20, show_buttons: true, animations: true, default_range: "24h", theme: "auto", invert_position: false };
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
.o svg.win{--o:.75 !important;transition:--o .9s cubic-bezier(.4,0,.2,1)}
.o:hover svg.win,.o:focus-visible svg.win{--o:.15 !important}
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
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: v }, bubbles: true, composed: true }));
    this._render();
  }
  async _render() {
    if (!this._hass || !this._config) return;
    if (!customElements.get("ha-form") && !this._loading) {
      this._loading = true;
      try { const h = await window.loadCardHelpers?.(); const e = await h?.createCardElement({ type: "entities", entities: [] }); await e?.constructor?.getConfigElement?.(); } catch (e) { /* card helpers unavailable */ }
    }
    if (!this._pick) {
      this._pick = document.createElement("div");
      const sr = this._pick.attachShadow({ mode: "open" });
      sr.innerHTML = `<style>${ED_CSS}</style><div class="tl">Tipo <small>Pasa por encima para verla moverse</small></div><div class="grid" role="radiogroup" aria-label="Tipo"></div><div class="desc"></div>`;
      this._grid = sr.querySelector(".grid");
      this._desc = sr.querySelector(".desc");
      this._grid.addEventListener("click", (e) => { const b = e.target.closest(".o"); if (b) this._emit({ ...this._config, cover_type: b.dataset.t === "auto" ? undefined : b.dataset.t }); });
      this.appendChild(this._pick);
    }
    const dark = isDark(this._hass, {});
    const guess = guessType(this._hass.states[this._config.entity], this._config.entity, this._config.name);
    const sel = TYPES[this._config.cover_type] ? this._config.cover_type : "auto";
    const eff = sel === "auto" ? guess : sel;
    const key = `${sel}|${guess}|${dark}|${this._config.opening}`;
    if (key !== this._pk) {
      this._pk = key;
      this._grid.className = `grid ${dark ? "dk" : "lt"}`;
      const opts = [["auto", { label: "Auto", hint: `Según el nombre y el tipo de dispositivo: ${TYPES[guess].label.toLowerCase()}` }], ...Object.entries(TYPES)];
      this._grid.innerHTML = opts.map(([k, v], i) => `<button class="o${k === sel ? " on" : ""}" role="radio" aria-checked="${k === sel}" data-t="${k}" title="${v.hint}"><span class="pv">${winSvg(k === "auto" ? guess : k, `e${i}`, this._config.opening || "center")}</span>${v.label}${k === "auto" ? `<small>${TYPES[guess].label}</small>` : ""}</button>`).join("");
      this._grid.querySelectorAll("svg.win").forEach((s, i) => { const k = opts[i][0] === "auto" ? guess : opts[i][0]; s.classList.add("day"); s.style.setProperty("--fabc", TYPES[k].fab); s.style.setProperty("--t", ".6"); });
      this._desc.textContent = (sel === "auto" ? opts[0][1] : TYPES[sel]).hint;
    }
    const schema = [
      { name: "entity", required: true, selector: { entity: { domain: "cover" } } },
      { name: "name", selector: { text: {} } },
      { type: "grid", name: "", flatten: true, schema: [
        { name: "layout", selector: S_SEL([["auto", "Automático (se adapta)"], ["compact", "Compacto · 6 × 2"], ["row", "Fila · 6 × 1"], ["tile", "Tarjeta · 6 × 4"], ["wide", "Ancho · 12 × 2"]]) },
        { name: "tap_action", selector: S_SEL([["fullscreen", "Pantalla completa"], ["toggle", "Abrir o cerrar"], ["more-info", "Más información de HA"], ["none", "Nada"]]) },
      ] },
      ...(eff === "cortina" ? [{ name: "opening", selector: S_SEL(Object.entries(OPENINGS)) }] : []),
      { type: "expandable", name: "", flatten: true, title: "Avanzado", schema: [
        { name: "fabric_color", selector: { text: {} } },
        { name: "invert_position", selector: { boolean: {} } },
        { name: "travel_time", selector: { number: { min: 2, max: 180, step: 1, mode: "box", unit_of_measurement: "s" } } },
        { name: "show_buttons", selector: { boolean: {} } },
        { name: "sun_entity", selector: { entity: { domain: "sun" } } },
        { name: "default_range", selector: S_SEL(Object.entries(RANGES).map(([k, v]) => [k, v.label])) },
        { name: "theme", selector: S_SEL([["auto", "Automático (como Home Assistant)"], ["light", "Claro"], ["dark", "Oscuro"]]) },
        { name: "animations", selector: { boolean: {} } },
      ] },
    ];
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => E_LABELS[s.name] ?? s.name;
      this._form.computeHelper = (s) => E_HELP[s.name];
      this._form.addEventListener("value-changed", (ev) => { ev.stopPropagation(); this._emit({ ...ev.detail.value }); });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    this._form.schema = schema;
    this._form.data = { ...ED_DEF, ...this._config };
  }
}

if (!customElements.get("cover-wow-editor")) customElements.define("cover-wow-editor", CoverWowEditor);
if (!customElements.get("cover-wow-dialog")) customElements.define("cover-wow-dialog", CoverWowDialog);
if (!customElements.get("cover-wow-card")) {
  customElements.define("cover-wow-card", CoverWowCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "cover-wow-card", name: "Cover WOW Card", description: "Persianas, estores, venecianas, cortinas y toldos: arrastra en el dibujo y la ventana viaja a su velocidad real.", preview: true });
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
    return { entities: ids.length ? ids : ["cover.persiana_1", "cover.persiana_2"] };
  }
  static getConfigElement() { return document.createElement("cover-wow-group-editor"); }
  setConfig(c) {
    if (!c || !Array.isArray(c.entities) || !c.entities.length) throw new Error('Indica "entities" con una o más covers');
    const list = c.entities.map((e) => (typeof e === "string" ? { entity: e } : e));
    if (list.some((e) => !/^cover\./.test(e?.entity || ""))) throw new Error("Todas las entidades tienen que ser cover.*");
    this._config = { layout: "auto", show_buttons: true, linked: true, animations: true, ...c };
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
      e.setConfig({ theme: this._config.theme, animations: this._config.animations, travel_time: this._config.travel_time, ...x });
      e._onChange = () => this._schedule();
      if (this._hass) e.hass = this._hass;
      return e;
    });
    this._build();
    if (this._hass) this._update();
  }
  getCardSize() { return 3; }
  getGridOptions() { return { columns: this._list?.length > 2 ? 12 : 6, rows: 3, min_columns: 6, min_rows: 2 }; }
  getLayoutOptions() { return { grid_columns: this._list?.length > 2 ? 4 : 2, grid_rows: 3 }; }
  set hass(h) {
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
      this._hint(this._linked ? "Juntas: arrastra una y se mueven todas" : "Por separado: cada una a su aire", 2600);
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
    e.name.textContent = c.name || names.common || "Ventanas";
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
      w._wp.textContent = S.unavail ? "Sin conexión" : dv != null ? `→ ${dv} %` : S.dir ? `${Math.round(S.est)} % ${S.dir === "opening" ? "↑" : "↓"}` : S.pos >= 99 ? S.T.on : S.pos <= 1 ? S.T.off : `${S.pos} %`;
      w._wp.classList.toggle("go", dv != null);
      w.style.setProperty("--c", S.unavail ? RGB.off : S.dir ? RGB.moving : S.pos <= 1 ? RGB.closed : RGB.open);
      w._bub.textContent = this._dragI === i && dv != null ? `${dv} %` : en._tiltDrag != null ? `Lamas ${en._tiltDrag} %` : "";
      const art = w._art;
      art.classList.toggle("ax-x", S.T.axis === "x");
      art.classList.toggle("ro", !S.ctlOk);
      art.setAttribute("aria-valuenow", String(S.pos));
      art.setAttribute("aria-valuetext", `${names.names[i]}: ${S.label}`);
      art.setAttribute("aria-label", `${S.name}. Arrastra para moverla${this._linked ? " (se mueven todas juntas)" : ""}. Intro: detalles`);
      art.title = S.ctlOk ? `${names.names[i]} · arrastra para moverla${this._linked ? " (y las demás)" : ""} · toca para ver detalles` : `${names.names[i]} · sin conexión`;
    });
    // summary
    let sum = "", cls = "";
    const err = this._E.find((en) => en._m && Date.now() < en._m.until && en._m.kind === "err");
    const dragE = this._dragI != null ? this._E[this._dragI] : null;
    if (err) { sum = `${shortNames([err.state().name]).names[0]}: ${err._m.text}`; cls = "err"; }
    else if (dragE && dragE._drag?.v != null) { sum = `→ ${dragE._drag.v} %${this._set && this._set.length > 1 ? ` · ${this._set.length === n ? "todas" : `${this._set.length} ventanas`}` : ""}`; cls = "go"; }
    else if (this._hm && Date.now() < this._hm.until) { sum = this._hm.text; cls = "go"; }
    else if (moving.length) {
      const eta = Math.max(0, ...moving.map((S) => S.eta || 0));
      sum = `${moving.length === n ? "Todas en marcha" : `${moving.length} de ${n} en marcha`}${eta >= 1 ? ` · listas en ≈ ${Math.ceil(eta)} s` : " · llegando"}`;
      cls = "mv";
    } else if (!ok.length) sum = "Sin conexión";
    else {
      const open = ok.filter((S) => S.pos > 1).length;
      sum = open === 0 ? (ok.length === n ? "Todas cerradas" : "Cerradas") : ok.every((S) => S.pos >= 99) ? "Todas abiertas" : `${open} de ${ok.length} abiertas · media ${Math.round(avg)} %`;
      if (ok.length < n) sum += ` · ${n - ok.length} sin conexión`;
    }
    e.sum.textContent = sum;
    e.sum.className = `sum ${cls}`;
    const fk = `${e.name.textContent}|${sum}|${c.show_buttons !== false}|${this._list.length > 1}`;
    if (fk !== this._fk) { this._fk = fk; requestAnimationFrame(() => this._fit()); }
    // link toggle
    e.lk.setAttribute("aria-pressed", String(this._linked));
    const lkH = `${ico(this._linked ? "link" : "unlink")}<span>${this._linked ? "Juntas" : "Separadas"}</span>`;
    if (lkH !== this._lkH) { this._lkH = lkH; e.lk.innerHTML = lkH; }
    e.lk.title = this._linked ? "Arrastrar una ventana mueve todas. Toca para moverlas por separado" : "Cada ventana se mueve sola. Toca para moverlas todas juntas";
    e.lk.style.display = n > 1 ? "" : "none";
    e.row.classList.toggle("linked", this._linked && n > 1);
    // group buttons
    const showB = c.show_buttons !== false;
    e.ctl.style.display = showB ? "" : "none";
    if (showB) {
      const same = SS.every((S) => S.T.a.open === SS[0].T.a.open);
      const lab = { open: `${same ? SS[0].T.a.open : "Abrir"} todas`, close: `${same ? SS[0].T.a.close : "Cerrar"} todas`, stop: "Parar todas" };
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
const GE_LABELS = { entities: "Ventanas", name: "Nombre", layout: "Formato", linked: "Empezar con «Juntas» activado", show_buttons: "Botones para todas", travel_time: "Lo que tardan de punta a punta", theme: "Tema", animations: "Animaciones" };
const GE_HELP = {
  name: "Vacío: la palabra que comparten todas, por ejemplo «Despacho».",
  entities: "En el orden en que están en la pared, de izquierda a derecha.",
  travel_time: "Solo hasta que la tarjeta aprenda la velocidad real de cada motor.",
};
class CoverWowGroupEditor extends HTMLElement {
  setConfig(c) { this._config = { ...c }; this._render(); }
  set hass(h) { this._hass = h; this._render(); }
  async _render() {
    if (!this._hass || !this._config) return;
    if (!customElements.get("ha-form") && !this._loading) {
      this._loading = true;
      try { const h = await window.loadCardHelpers?.(); const e = await h?.createCardElement({ type: "entities", entities: [] }); await e?.constructor?.getConfigElement?.(); } catch (e) { /* card helpers unavailable */ }
    }
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => GE_LABELS[s.name] ?? s.name;
      this._form.computeHelper = (s) => GE_HELP[s.name];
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
        this._config = v;
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: v }, bubbles: true, composed: true }));
      });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    this._form.schema = [
      { name: "entities", required: true, selector: { entity: { domain: "cover", multiple: true } } },
      { name: "name", selector: { text: {} } },
      { name: "layout", selector: S_SEL([["auto", "Automático (se adapta al tamaño)"], ["split", "Ventanas a un lado, mandos al otro"], ["stacked", "Mandos arriba, ventanas debajo"]]) },
      { type: "grid", name: "", flatten: true, schema: [
        { name: "linked", selector: { boolean: {} } },
        { name: "show_buttons", selector: { boolean: {} } },
      ] },
      { type: "expandable", name: "", flatten: true, title: "Avanzado", schema: [
        { name: "travel_time", selector: { number: { min: 2, max: 180, step: 1, mode: "box", unit_of_measurement: "s" } } },
        { name: "theme", selector: S_SEL([["auto", "Automático (como Home Assistant)"], ["light", "Claro"], ["dark", "Oscuro"]]) },
        { name: "animations", selector: { boolean: {} } },
      ] },
    ];
    this._form.data = { layout: "auto", linked: true, show_buttons: true, animations: true, theme: "auto", ...this._config, entities: (this._config.entities || []).map((x) => (typeof x === "string" ? x : x.entity)) };
  }
}
if (!customElements.get("cover-wow-group-editor")) customElements.define("cover-wow-group-editor", CoverWowGroupEditor);
if (!customElements.get("cover-wow-group-card")) {
  customElements.define("cover-wow-group-card", CoverWowGroupCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "cover-wow-group-card", name: "Cover WOW Group", description: "Todas las persianas, estores o cortinas de una habitación en una fachada. Con «Juntas», arrastras una y se mueven todas.", preview: true });
}
})();