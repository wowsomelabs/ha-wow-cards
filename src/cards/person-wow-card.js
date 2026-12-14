/*
 * Person WOW Card para Home Assistant
 *   custom:person-wow-card   quién está en casa, de un vistazo
 * Cada persona lleva un anillo alrededor de su foto: cerrado cuando está en casa y abierto cuando está fuera.
 * Cuanto más lejos está, más se abre. Si se acerca o se aleja, el anillo late hacia dentro o hacia fuera.
 * Al llegar a casa el anillo se cierra con un destello y la fila dice «Acaba de llegar».
 * Formatos: lista (como la tarjeta de entidades) y burbujas (avatares en fila). Con layout: auto se adapta al tamaño.
 * Al tocar a una persona: pantalla completa con su día (24 h y 7 días): tiempo en casa, lugares y movimientos.
 *
 * type: custom:person-wow-card
 * entities:            # opcional: sin entities muestra todas las personas
 *   - person.albert
 *   - person.lania
 */
(() => {
const PWC_VERSION = "1.0.0";

const HR = 3600e3, MIN = 60e3, DAY = 864e5;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v) => (v === undefined || v === null || v === "" || isNaN(Number(v)) ? null : Number(v));
const f1 = (v) => (Math.round(v * 10) / 10).toString();
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fTime = (t, lang) => new Date(t).toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" });
const fAt = (t, lang) => `${new Date(t).getHours() === 1 ? "la" : "las"} ${fTime(t, lang)}`;
const fWd = (t, lang) => { const s = new Date(t).toLocaleDateString(lang, { weekday: "short" }).replace(".", ""); return s.charAt(0).toUpperCase() + s.slice(1); };
const fWdLong = (t, lang) => new Date(t).toLocaleDateString(lang, { weekday: "long" });
const fDay = (t, lang) => new Date(t).toLocaleDateString(lang, { day: "numeric", month: "short" }).replace(".", "");
const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const vibrate = (ms) => { try { navigator.vibrate?.(ms); } catch (e) { /* sin vibración */ } };
function fDur(ms) {
  const m = Math.max(0, Math.round(ms / MIN));
  if (m < 1) return "menos de 1 min";
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 48) return m % 60 ? `${h} h ${String(m % 60).padStart(2, "0")} min` : `${h} h`;
  return `${Math.round(h / 24)} días`;
}
/* «desde las 18:40», «desde ayer a las 22:10», «desde el martes» */
function fSince(t, lang, now, long) {
  if (long) return "desde hace más de 3 días";
  const d0 = startOfDay(now);
  if (t >= d0) return `desde ${fAt(t, lang)}`;
  if (t >= d0 - DAY) return `desde ayer a ${fAt(t, lang)}`;
  if (t >= d0 - 6 * DAY) return `desde el ${fWdLong(t, lang)}`;
  return `desde el ${fDay(t, lang)}`;
}
function fKm(km, lang) {
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m`;
  return `${km.toLocaleString(lang, { maximumFractionDigits: km < 10 ? 1 : 0 })} km`;
}
function hav(la1, lo1, la2, lo2) {
  const r = Math.PI / 180, dLa = (la2 - la1) * r, dLo = (lo2 - lo1) * r;
  const x = Math.sin(dLa / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(dLo / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}
const initials = (n) => String(n || "?").trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join("") || "?";

/* ---------- colores ---------- */
const RGB = { home: "52,211,153", away: "251,146,60", off: "148,163,184", alert: "239,68,68" };
const C2 = { home: "#0EA5E9", away: "#F43F5E", zone: "#34D399", off: "#475569" };
const ZPAL = ["56,189,248", "244,114,182", "250,204,21", "45,212,191", "129,140,248", "163,230,53"];
const BAD = ["unavailable", "unknown"];
const zoneRgb = (k) => { let h = 0; for (const ch of String(k).toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return ZPAL[h % ZPAL.length]; };
const keyKind = (k) => (k === "home" ? "home" : k === "not_home" ? "away" : k == null || k === "off" || BAD.includes(k) ? "off" : "zone");
const keyRgb = (k) => ({ home: RGB.home, away: RGB.away, off: RGB.off }[keyKind(k)] || zoneRgb(k));
const keyLabel = (k) => ({ home: "En casa", away: "Fuera", off: "Sin ubicación" }[keyKind(k)] || k);
/* Anillo: cerrado en casa; abierto fuera, más cuanto más lejos (escala logarítmica, de 1 a 100 km) */
const arcOf = (kind, km) => (kind === "home" || kind === "off" ? 100 : km === null ? 74 : Math.round(100 - clamp(12 + (44 * Math.log10(1 + km)) / 2, 12, 56)));

/* ---------- iconos (viewBox 24) ---------- */
const IC = {
  home: '<path d="M3.8 11.2 12 4.5l8.2 6.7"/><path d="M6.3 9.4V19.5h11.4V9.4"/><path d="M10.1 19.5v-5h3.8v5"/>',
  away: '<path d="M12 3.2 19.2 20 12 16.3 4.8 20z"/>',
  pin: '<path d="M12 21s-6.6-6-6.6-11.1a6.6 6.6 0 0 1 13.2 0C18.6 15 12 21 12 21z"/><circle cx="12" cy="9.9" r="2.3"/>',
  off: '<path d="M7.1 5.6A6.6 6.6 0 0 1 18.6 9.9c0 1.9-.9 3.9-2.1 5.7M13.9 18.9C12.8 20.2 12 21 12 21s-6.6-6-6.6-11.1c0-.6.1-1.2.2-1.7"/><path d="M3 3l18 18"/>',
  bat: '<rect x="2.8" y="7.3" width="16.4" height="9.4" rx="2.3"/><path d="M21.6 10.6v2.8"/><rect class="f" x="4.9" y="9.4" width="3.2" height="5.2" rx=".8"/>',
  batok: '<rect x="2.8" y="7.3" width="16.4" height="9.4" rx="2.3"/><path d="M21.6 10.6v2.8"/><rect class="f" x="4.9" y="9.4" width="12.2" height="5.2" rx=".8"/>',
  bolt: '<path class="f" d="M13.2 2.5 5.4 13.6h5.3l-1 7.9 8-11.2h-5.3z"/>',
  in: '<path d="M19 12H6.5M11 7.2 6.2 12l4.8 4.8"/>',
  out: '<path d="M5 12h12.5M13 7.2l4.8 4.8-4.8 4.8"/>',
  ruler: '<path d="M4 18.5 18.5 4M7.5 15l1.6 1.6M10.5 12l1.6 1.6M13.5 9l1.6 1.6"/>',
  retry: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v3.8h3.8"/>',
  people: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="16.8" cy="9.3" r="2.5"/><path d="M15.6 14.6c2.6-.3 4.6 1.3 5 4.4"/>',
};
const ico = (k, cls = "ico") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[k] || ""}</svg>`;
const kindIco = (kind, z) => (kind === "zone" && z?.icon ? `<ha-icon class="ico hi" icon="${esc(z.icon)}"></ha-icon>` : ico(kind === "zone" ? "pin" : kind));

/* Avatar con anillo: se comparte entre tarjeta y pantalla completa */
const AV_HTML = `<span class="av"><svg class="ring" viewBox="0 0 48 48" aria-hidden="true"><circle class="trk" cx="24" cy="24" r="22.4" pathLength="100"/><circle class="rip" cx="24" cy="24" r="22.4"/><circle class="arc" cx="24" cy="24" r="22.4" pathLength="100"/></svg><span class="ph"><span class="ini"></span><img alt="" decoding="async"></span><span class="bd"></span></span>`;
function paintAv(av, P, cache) {
  av.style.setProperty("--c", P.rgb);
  const arc = av.querySelector(".arc"), a = arcOf(P.kind, P.km);
  arc.style.strokeDasharray = `${a} ${100 - a}`;
  arc.style.strokeDashoffset = `${-(100 - a) / 2}`;
  ["home", "away", "zone", "off"].forEach((k) => av.classList.toggle(`k-${k}`, k === P.kind));
  av.classList.toggle("tr-in", P.trend === "in");
  av.classList.toggle("tr-out", P.trend === "out");
  const img = av.querySelector("img"), ini = av.querySelector(".ini");
  ini.textContent = initials(P.name);
  if (P.pic !== cache.pic) {
    cache.pic = P.pic;
    av.classList.remove("hasimg");
    if (P.pic) {
      img.onload = () => av.classList.add("hasimg");
      img.onerror = () => av.classList.remove("hasimg");
      img.src = P.pic;
    } else img.removeAttribute("src");
  }
  const bd = av.querySelector(".bd"), low = P.bat && P.bat.low;
  const bk = low ? "low" : "";
  if (bk !== cache.bd) { cache.bd = bk; bd.innerHTML = low ? ico("bat") : ""; }
  bd.classList.toggle("on", !!low);
  bd.title = low ? `Móvil al ${Math.round(P.bat.lvl)} %` : "";
}

function isDark(hass, cfg) {
  const t = cfg?.theme;
  if (t === "dark") return true;
  if (t === "light") return false;
  const d = hass?.themes?.darkMode;
  if (typeof d === "boolean") return d;
  try { return window.matchMedia("(prefers-color-scheme: dark)").matches; } catch (e) { return true; }
}

/* ---------- historial ---------- */
async function fetchHist(hass, ids, t0, t1, attrs) {
  const r = await hass.callWS({
    type: "history/history_during_period", start_time: new Date(t0).toISOString(), end_time: new Date(t1).toISOString(),
    entity_ids: ids, minimal_response: !attrs, no_attributes: !attrs, significant_changes_only: false,
  });
  const out = {};
  ids.forEach((id) => {
    out[id] = (r?.[id] || []).map((e) => ({
      t: e.lc != null ? e.lc * 1000 : e.lu != null ? e.lu * 1000 : Date.parse(e.last_changed || e.last_updated),
      s: e.s !== undefined ? e.s : e.state,
      a: e.a || e.attributes,
    })).filter((x) => !isNaN(x.t)).sort((a, b) => a.t - b.t);
  });
  return out;
}
const keyOf = (s) => (s == null || BAD.includes(s) ? "off" : s);
/* Tramos {a, b, k} con k = home | not_home | nombre de zona | off */
function segsOf(rows, t0, t1) {
  const out = [];
  (rows || []).forEach((r, i) => {
    const a = Math.max(r.t, t0), b = Math.min(i + 1 < rows.length ? rows[i + 1].t : t1, t1);
    if (b <= a) return;
    const k = keyOf(r.s), l = out[out.length - 1];
    if (l && l.k === k && a - l.b < 1500) l.b = b; else out.push({ a, b, k });
  });
  return out;
}
/* Última vez que cambió de sitio de verdad (ignora reinicios y cortes) */
function realSince(rows) {
  let cur = null, since = null;
  for (const r of rows || []) {
    const k = keyOf(r.s);
    if (k === "off") continue;
    if (k !== cur) { cur = k; since = r.t; }
  }
  return { k: cur, t: since, first: rows?.length ? rows.find((r) => keyOf(r.s) !== "off")?.t : null };
}

/* =====================================================================
 * Estilos compartidos: avatar con anillo
 * ===================================================================== */
const AV_CSS = `
.ico{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;overflow:visible}
.ico .f{fill:currentColor;stroke:none}
.av{position:relative;display:block;flex:none;width:var(--as,46px);height:var(--as,46px);--c:${RGB.off}}
.ring{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg);overflow:visible}
.ring circle{fill:none;stroke-width:2.7;stroke-linecap:round}
.ring .trk{stroke:rgba(var(--ink),.08)}
.ring .arc{stroke:rgb(var(--c));transition:stroke-dasharray .9s cubic-bezier(.3,.9,.3,1),stroke-dashoffset .9s cubic-bezier(.3,.9,.3,1),stroke .6s}
.k-off .ring .arc{stroke-dasharray:2.2 3.2 !important;stroke-dashoffset:0 !important;opacity:.7}
.ring .rip{stroke:rgb(var(--c));stroke-width:2;opacity:0;transform-box:fill-box;transform-origin:center}
.tr-in .rip{animation:ripin 2.2s cubic-bezier(.4,0,.2,1) infinite}
.tr-out .rip{animation:ripout 2.2s cubic-bezier(.4,0,.2,1) infinite}
.ph{position:absolute;inset:13%;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:rgba(var(--c),.18);transition:filter .6s,opacity .6s}
.ini{font-weight:600;font-size:calc(var(--as,46px) * .3);letter-spacing:.02em;color:var(--acc)}
.ph img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .3s}
.hasimg .ph img{opacity:1}.hasimg .ini{visibility:hidden}
.k-off .ph{filter:grayscale(1);opacity:.55}
.bd{position:absolute;right:-1px;bottom:-1px;width:calc(var(--as,46px) * .4);height:calc(var(--as,46px) * .4);min-width:17px;min-height:17px;border-radius:50%;display:none;place-items:center;background:rgb(${RGB.alert});color:#fff;box-shadow:0 0 0 2px var(--cardbg)}
.bd.on{display:grid}
.bd .ico{width:70%;height:70%;stroke-width:2.2}
.arrive .ph{animation:pop .7s cubic-bezier(.2,.9,.3,1.5)}
.arrive .ring{animation:flash 1.1s ease-out}
@keyframes ripin{0%{opacity:0;transform:scale(1.5)}35%{opacity:.55}100%{opacity:0;transform:scale(1)}}
@keyframes ripout{0%{opacity:.6;transform:scale(1)}100%{opacity:0;transform:scale(1.5)}}
@keyframes pop{35%{transform:scale(1.12)}}
@keyframes flash{0%{filter:drop-shadow(0 0 0 rgba(var(--c),0))}30%{filter:drop-shadow(0 0 7px rgba(var(--c),.95))}100%{filter:drop-shadow(0 0 0 rgba(var(--c),0))}}
`;

/* =====================================================================
 * Estilos de la tarjeta
 * ===================================================================== */
const CSS = `
:host{display:block;height:100%}
ha-card{display:flex;flex-direction:column;position:relative;height:100%;min-height:56px;box-sizing:border-box;overflow:hidden;isolation:isolate;border-radius:var(--ha-card-border-radius,12px);background:#14161c;border:1px solid rgba(255,255,255,.07);box-shadow:var(--ha-card-box-shadow,none);color:#fff;container-type:inline-size;font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased;--ink:255,255,255;--cardbg:#16181f;--acc:rgb(var(--c));--k:.12;--g:${RGB.home}}
.bg{position:absolute;inset:0;background:linear-gradient(155deg,#1e212b 0%,#111318 100%);z-index:-4}
.glow{position:absolute;inset:-30%;background:radial-gradient(45% 40% at 18% 20%,rgba(var(--g),.5),transparent 70%),radial-gradient(40% 45% at 100% 110%,rgba(var(--g),.22),transparent 70%);opacity:var(--k);transition:opacity 1s,background .8s;z-index:-3}
.hd{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 16px 4px;min-width:0}
.hd.hide{display:none}
.tt{font-size:16px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:-.005em}
.sum{display:inline-flex;align-items:center;gap:6px;flex:none;margin-left:auto;padding:4px 10px 4px 8px;border-radius:999px;background:rgba(var(--g),.14);color:rgb(var(--g));font-size:12.5px;font-weight:600;white-space:nowrap;transition:background .6s,color .6s}
.sum.hide{display:none}
.sum .ico{width:15px;height:15px;stroke-width:2.1}
.sum small{font-weight:500;opacity:.8}
.ppl{flex:1;display:flex;flex-direction:column;justify-content:center;padding:4px 6px 8px;min-height:0;gap:2px}
.pb{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;gap:14px;width:100%;padding:6px 10px;border-radius:14px;min-width:0;transition:background .2s,transform .15s;-webkit-tap-highlight-color:transparent;--c:${RGB.off};--acc:rgb(var(--c))}
.pb:hover{background:rgba(var(--ink),.045)}
.pb:active{transform:scale(.985)}
.pb:focus-visible{box-shadow:inset 0 0 0 2px rgb(var(--c))}
.notap .pb{cursor:default}.notap .pb:hover{background:none}.notap .pb:active{transform:none}
.tx{flex:1;min-width:0;display:flex;flex-direction:column}
.nm{font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.3}
.sb{font-size:12.5px;opacity:.68;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.3;font-variant-numeric:tabular-nums;transition:opacity .2s}
.sb.hot{opacity:1;color:var(--acc);font-weight:600}
.sb .tr{color:var(--acc);font-weight:600;opacity:1}
.sb .lowb{color:rgb(${RGB.alert});font-weight:600}
.sh{display:none}
.ch{display:inline-flex;align-items:center;gap:5px;flex:none;max-width:45%;padding:5px 11px 5px 8px;border-radius:999px;background:rgba(var(--c),.13);color:var(--acc);font-size:13px;font-weight:600;white-space:nowrap;transition:background .6s,color .6s}
.ch span{overflow:hidden;text-overflow:ellipsis}
.ch .ico{width:15px;height:15px;stroke-width:2.1;flex:none;--mdc-icon-size:15px}
.ch ha-icon.ico{display:inline-flex}
.empty{display:none;padding:6px 18px 18px;font-size:14px;line-height:1.5;opacity:.8}
.empty.on{display:block}
.empty b{font-weight:600}
/* burbujas */
.bub .ppl{flex-direction:row;justify-content:space-evenly;align-items:center;padding:4px 8px 10px;gap:6px}
.bub .pb{flex-direction:column;justify-content:center;gap:6px;width:auto;flex:1 1 0;max-width:150px;padding:6px 4px;text-align:center}
.bub .av{--as:var(--bs,56px)}
.bub .tx{align-items:center;width:100%}
.bub .nm{font-size:clamp(13px,calc(var(--bs,56px) * .24),16px);max-width:100%}
.bub .sb{display:none}
.bub .sh{display:block;font-size:12px;margin-top:1px;color:var(--acc);font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.bub .ch{display:none}
.tiny .tx{display:none}
.nohd .hd{display:none}
.one .ppl{padding:2px 4px}
.one .pb{padding:4px 10px}
.tiny .ppl{padding:4px 8px}
/* tema claro */
ha-card.lt{background:#fff;border-color:rgba(15,23,42,.08);color:#1b1f2a;box-shadow:var(--ha-card-box-shadow,0 1px 3px rgba(15,23,42,.06));--ink:15,23,42;--cardbg:#fff;--acc:color-mix(in srgb,rgb(var(--c)) 70%,#000)}
.lt .bg{background:linear-gradient(155deg,#ffffff 0%,#f3f5f9 100%)}
.lt .glow{opacity:calc(var(--k) * .55)}
.lt .sum{color:color-mix(in srgb,rgb(var(--g)) 70%,#000)}
.lt .pb{--acc:color-mix(in srgb,rgb(var(--c)) 70%,#000)}
.lt .sb .lowb{color:color-mix(in srgb,rgb(${RGB.alert}) 82%,#000)}
.paused,.paused *{animation-play-state:paused !important}
.noanim,.noanim *{animation:none !important;transition:none !important}
@media (prefers-reduced-motion:reduce){*{animation:none !important}.ring .arc{transition-duration:.01s !important}}
${AV_CSS}`;

/* =====================================================================
 * Tarjeta
 * ===================================================================== */
let PWC_UID = 0;
class PersonWowCard extends HTMLElement {
  constructor() { super(); this._uid = ++PWC_UID; this._visible = true; this._trk = {}; this._prev = {}; this._real = {}; this._rowsC = {}; this._live = {}; }
  static getStubConfig() { return {}; }
  static getConfigElement() { return document.createElement("person-wow-editor"); }
  setConfig(c) {
    c = c || {};
    if (c.entities !== undefined && !Array.isArray(c.entities)) throw new Error("«entities» tiene que ser una lista de personas (person.*)");
    const bad = (c.entities || []).map((e) => (typeof e === "string" ? e : e?.entity)).find((id) => !id || !/^(person|device_tracker)\./.test(id));
    if (bad !== undefined) throw new Error(`«${bad || "?"}» no es una persona. Usa entidades person.*`);
    const prev = this._config;
    this._config = { title: "Personas", layout: "auto", tap_action: "details", show_summary: true, show_distance: true, show_battery: true, battery_warn: 20, just_minutes: 10, default_range: "24h", animations: true, ...c };
    if (prev && JSON.stringify(prev.entities) !== JSON.stringify(c.entities)) { this._real = {}; this._fetchedAt = 0; }
    this._build();
    if (this._hass) { this._update(); if (!this._fetchedAt) this._fetch(); }
  }
  get _lang() { return this._hass?.locale?.language || this._hass?.language || "es"; }
  get _n() { return this._config?.entities?.length || this._lastN || 2; }
  get _hasHd() { const c = this._config; return c.title !== "" || (c.show_summary !== false && this._n > 1); }
  get _rowsDef() {
    const hd = this._hasHd ? 46 : 8;
    if (this._config?.layout === "bubbles") return hd > 8 ? 3 : 2;
    return Math.max(1, Math.ceil((hd + this._n * 56 + 14 + 8) / 64));
  }
  getCardSize() { return this._rowsDef; }
  getGridOptions() { return { columns: 6, rows: this._rowsDef, min_columns: 3, min_rows: 1 }; }
  getLayoutOptions() { return { grid_columns: 2, grid_rows: this._rowsDef }; }

  set hass(h) {
    const old = this._hass;
    this._hass = h;
    if (!this._card) this._build();
    this._theme();
    const ids = this._list().map((i) => i.entity);
    const extra = (id) => { const s = h.states[id]?.attributes?.source; return s ? [s] : []; };
    if (!old || ids.some((id) => old.states[id] !== h.states[id] || extra(id).some((x) => old.states[x] !== h.states[x]))) {
      // cambios de sitio: recarga el historial para que «desde» sea exacto
      if (old) ids.forEach((id) => { if (old.states[id] && h.states[id] && old.states[id].state !== h.states[id].state) this._live[id] = Date.now(); });
      if (old && ids.some((id) => old.states[id]?.state !== h.states[id]?.state)) { clearTimeout(this._refT2); this._refT2 = setTimeout(() => this._fetch(), 1500); }
      this._update();
    }
    if (!this._fetchedAt && this.isConnected) this._fetch();
    if (this._dlg) this._dlg.refresh();
  }

  connectedCallback() {
    this._io = new IntersectionObserver((en) => { this._visible = en[0].isIntersecting; this._pause(); });
    this._io.observe(this);
    this._onVis = () => { this._pause(); if (!document.hidden) this._update(); };
    document.addEventListener("visibilitychange", this._onVis);
    try { this._mq = window.matchMedia("(prefers-color-scheme: dark)"); this._onMq = () => this._theme(); this._mq.addEventListener("change", this._onMq); } catch (e) { /* sin matchMedia */ }
    this._tick = setInterval(() => { if (!document.hidden && this._visible) this._update(); }, 30e3);
    this._refT = setInterval(() => { if (!document.hidden) this._fetch(); }, 15 * MIN);
    if (this._card) this._observe();
    if (this._hass && !this._fetchedAt) this._fetch();
  }
  disconnectedCallback() {
    this._io?.disconnect(); this._ro?.disconnect();
    document.removeEventListener("visibilitychange", this._onVis);
    try { this._mq?.removeEventListener("change", this._onMq); } catch (e) { /* sin matchMedia */ }
    clearInterval(this._tick); clearInterval(this._refT); clearTimeout(this._refT2);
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
  <div class="hd"><div class="tt"></div><div class="sum" role="status"></div></div>
  <div class="ppl" role="list"></div>
  <div class="empty"></div>
</ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._card = $("ha-card");
    this._el = { hd: $(".hd"), tt: $(".tt"), sum: $(".sum"), ppl: $(".ppl"), empty: $(".empty") };
    this._rowsEl = {}; this._sig = null; this._dark = undefined; this._lay = null; this._rowsC = {};
    this._card.classList.toggle("noanim", this._config?.animations === false);
    this._theme();
    this._observe();
  }
  _list() {
    const c = this._config, h = this._hass;
    const src = c.entities && c.entities.length ? c.entities
      : Object.keys(h?.states || {}).filter((id) => id.startsWith("person.")).sort((a, b) => (h.states[a].attributes.friendly_name || a).localeCompare(h.states[b].attributes.friendly_name || b));
    return src.map((e) => (typeof e === "string" ? { entity: e } : e && e.entity ? e : null)).filter(Boolean);
  }
  _zones() {
    const h = this._hass, now = Date.now();
    if (this._zc && this._zh === h.states["zone.home"] && now - this._zt < 60e3) return this._zc;
    const by = {}; let home = null;
    for (const id in h.states) {
      if (!id.startsWith("zone.")) continue;
      const a = h.states[id].attributes || {};
      const z = { id, name: a.friendly_name || id.slice(5), icon: a.icon, lat: num(a.latitude), lon: num(a.longitude), r: num(a.radius) };
      by[z.name.toLowerCase()] = z; by[id.slice(5)] = z;
      if (id === "zone.home") home = z;
    }
    this._zc = { by, home }; this._zh = h.states["zone.home"]; this._zt = now;
    return this._zc;
  }

  /* ---------- una persona ---------- */
  person(it, now = Date.now()) {
    const h = this._hass, c = this._config, id = it.entity, st = h?.states[id], Z = this._zones(), lang = this._lang;
    const a = st?.attributes || {};
    const name = it.name ?? a.friendly_name ?? id.split(".")[1];
    const pic = it.image ?? a.entity_picture ?? null;
    const k = !st ? "off" : keyOf(st.state), kind = keyKind(k);
    const z = kind === "home" ? Z.home : kind === "zone" ? Z.by[String(st.state).toLowerCase()] : null;
    const label = !st ? "No encontrada" : kind === "zone" ? z?.name || st.state : keyLabel(k);
    // «desde» que sobrevive a reinicios: del historial si coincide con el estado actual
    const R = this._real[id];
    let since = st ? Date.parse(st.last_changed) || now : now, real = false, long = false;
    if (R && kind !== "off") {
      if (R.k === k && R.t) { since = Math.min(since, R.t); real = true; if (R.t === R.first && R.first <= R.t0 + 60e3) long = true; }
    }
    if (kind === "off" && R?.lastOk) since = R.lastOk;
    if (this._live[id] && st && Math.abs(Date.parse(st.last_changed) - this._live[id]) < 120e3) real = true; // lo hemos visto cambiar en directo
    const dur = now - since;
    // distancia a casa
    let km = null;
    const lat = num(a.latitude), lon = num(a.longitude);
    if (kind !== "home" && kind !== "off" && lat !== null && lon !== null && Z.home?.lat != null) {
      km = hav(lat, lon, Z.home.lat, Z.home.lon);
      if (Z.home.r && km * 1000 < Z.home.r) km = null;
    }
    const trend = this._trend(id, km, now, kind);
    const bat = this._battery(it, a);
    const jm = num(c.just_minutes) ?? 10;
    const just = !!st && kind !== "off" && jm > 0 && real && !long && dur < jm * MIN ? (kind === "away" ? "left" : "arrived") : null;
    return { id, it, st, a, name, pic, k, kind, z, label, rgb: kind === "off" ? RGB.off : keyRgb(k), since, dur, long, km, trend, bat, just, lang, lat, lon };
  }
  _trend(id, km, now, kind) {
    if (km === null || kind === "home" || kind === "off") { delete this._trk[id]; return null; }
    let t = this._trk[id];
    if (!t) t = this._trk[id] = { d: km, dir: null, at: 0 };
    const step = Math.max(0.15, t.d * 0.04);
    if (Math.abs(km - t.d) >= step) { t.dir = km < t.d ? "in" : "out"; t.at = now; t.d = km; }
    if (t.dir && now - t.at > 15 * MIN) t.dir = null;
    return t.dir;
  }
  _battery(it, a) {
    const h = this._hass, c = this._config;
    const take = (id) => { const s = id && h.states[id]; return !s || BAD.includes(s.state) ? null : num(s.state); };
    const obj = a.source ? String(a.source).split(".")[1] : null, trk = a.source ? h.states[a.source] : null;
    let lvl = take(it.battery_entity);
    if (lvl === null && trk) lvl = num(trk.attributes?.battery_level) ?? num(trk.attributes?.battery);
    if (lvl === null && obj) lvl = take(`sensor.${obj}_battery_level`);
    if (lvl === null) return null;
    let chg = false;
    if (obj) {
      const bs = String(h.states[`sensor.${obj}_battery_state`]?.state || "");
      chg = (/charg|cargando/i.test(bs) && !/not|discharg|no /i.test(bs)) || h.states[`binary_sensor.${obj}_is_charging`]?.state === "on";
    }
    const warn = num(c.battery_warn) ?? 20;
    return { lvl, chg, low: c.show_battery !== false && warn > 0 && lvl <= warn && !chg };
  }
  _subHtml(P) {
    const c = this._config;
    if (!P.st) return { h: `No encuentro ${esc(P.id)}`, cls: "" };
    if (P.kind === "off") return { h: esc(P.since && this._real[P.id]?.lastOk ? `Última señal ${fSince(P.since, P.lang, Date.now()).replace("desde ", "")}` : "El móvil no envía su ubicación"), cls: "" };
    if (P.just) return { h: P.just === "left" ? "Acaba de salir" : P.kind === "zone" ? `Acaba de llegar a ${esc(P.label)}` : "Acaba de llegar", cls: "hot" };
    const parts = [];
    if (P.km !== null && c.show_distance !== false) parts.push(`a ${fKm(P.km, P.lang)}`);
    if (P.trend) parts.push(`<span class="tr">${P.trend === "in" ? "se acerca" : "se aleja"}</span>`);
    else parts.push(esc(fSince(P.since, P.lang, Date.now(), P.long)));
    return { h: parts.join(" · "), cls: "" };
  }
  _short(P) {
    if (!P.st) return "Sin datos";
    if (P.just) return P.just === "left" ? "Acaba de salir" : "Acaba de llegar";
    if (P.kind === "away" && P.km !== null && this._config.show_distance !== false) return `a ${fKm(P.km, P.lang)}`;
    return P.label;
  }

  _observe() {
    this._ro?.disconnect();
    this._ro = new ResizeObserver(() => this._fit());
    this._ro.observe(this._card);
  }
  /* Lista si cabe; si no, burbujas. En vista de secciones la tarjeta tiene alto fijo. */
  _fit() {
    const card = this._card, H = card.clientHeight, W = card.clientWidth;
    if (!H || !W) return;
    const L = this._config.layout, n = Math.max(1, this._lastN || 1);
    const hdH = this._el.hd.classList.contains("hide") ? 0 : this._el.hd.offsetHeight || 44;
    const need = hdH + n * 54 + (n === 1 ? 2 : 14);
    let lay = L === "list" || L === "bubbles" ? L : H + 6 >= need ? "list" : "bubbles";
    const noHd = lay === "bubbles" && H < 150;
    card.classList.toggle("nohd", noHd);
    const avail = H - (noHd ? 0 : hdH) - 16;
    const tiny = lay === "bubbles" && avail < 74;
    if (lay === "bubbles") {
      const bs = clamp(Math.min(tiny ? avail - 4 : avail - 46, W / n - 26), 30, 104);
      card.style.setProperty("--bs", `${Math.round(bs)}px`);
    }
    card.classList.toggle("bub", lay === "bubbles");
    card.classList.toggle("tiny", tiny);
    this._lay = lay;
  }

  _update() {
    if (!this._hass || !this._card) return;
    const c = this._config, e = this._el, list = this._list(), now = Date.now(), card = this._card;
    this._lastN = list.length;
    const sig = list.map((i) => i.entity).join("|");
    // vacío
    e.empty.classList.toggle("on", !list.length);
    if (!list.length) {
      e.ppl.innerHTML = ""; this._sig = sig;
      e.empty.innerHTML = "Todavía no hay personas en Home Assistant. Créalas en <b>Ajustes → Personas</b>, asígnales su móvil y aparecerán aquí solas.";
    }
    if (sig !== this._sig) {
      this._sig = sig;
      e.ppl.innerHTML = list.map((it, i) => `<div role="listitem" style="display:contents"><button class="pb" data-i="${i}">${AV_HTML}<span class="tx"><span class="nm"></span><span class="sb"></span><span class="sh"></span></span><span class="ch"></span></button></div>`).join("");
      this._rowsEl = {}; this._rowsC = {};
      [...e.ppl.querySelectorAll(".pb")].forEach((b, i) => {
        const id = list[i].entity;
        this._rowsEl[id] = { b, av: b.querySelector(".av"), nm: b.querySelector(".nm"), sb: b.querySelector(".sb"), sh: b.querySelector(".sh"), ch: b.querySelector(".ch") };
        this._rowsC[id] = {};
        b.addEventListener("click", () => this._tap(i));
      });
      requestAnimationFrame(() => this._fit());
    }
    card.classList.toggle("notap", c.tap_action === "none");
    card.classList.toggle("one", list.length === 1);
    // personas
    const P = list.map((it) => this.person(it, now));
    P.forEach((p) => {
      const r = this._rowsEl[p.id];
      if (!r) return;
      const C = this._rowsC[p.id];
      r.b.style.setProperty("--c", p.rgb);
      paintAv(r.av, p, C);
      r.nm.textContent = p.name;
      const sb = this._subHtml(p);
      if (sb.h !== C.sb) { C.sb = sb.h; r.sb.innerHTML = sb.h; }
      r.sb.className = `sb ${sb.cls}`;
      r.sh.textContent = this._short(p);
      const chH = `${kindIco(p.kind, p.z)}<span>${esc(p.label)}</span>`;
      if (chH !== C.ch) { C.ch = chH; r.ch.innerHTML = chH; }
      r.b.setAttribute("aria-label", `${p.name}: ${p.label}${p.km !== null ? `, a ${fKm(p.km, p.lang)}` : ""}${p.trend ? (p.trend === "in" ? ", se acerca" : ", se aleja") : ""}. ${p.kind === "off" ? "" : fSince(p.since, p.lang, now, p.long)}${p.bat?.low ? `. Móvil al ${Math.round(p.bat.lvl)} %` : ""}`);
      r.b.title = c.tap_action === "none" ? "" : "Ver su día";
      // llegada: el anillo se cierra con un destello
      const prev = this._prev[p.id];
      if (prev !== undefined && prev !== p.k && p.kind !== "off" && c.animations !== false && this._visible && !document.hidden) {
        r.av.classList.remove("arrive"); void r.av.offsetWidth; r.av.classList.add("arrive");
        clearTimeout(C.arT); C.arT = setTimeout(() => r.av.classList.remove("arrive"), 1300);
        if (p.kind === "home") vibrate(12);
      }
      this._prev[p.id] = p.k;
    });
    // cabecera y resumen
    const known = P.filter((p) => p.st && p.kind !== "off"), home = P.filter((p) => p.kind === "home");
    e.tt.textContent = c.title ?? "";
    e.tt.style.display = c.title === "" ? "none" : "";
    let sum = "", g = RGB.home, k = 0.12;
    if (P.length > 1 && c.show_summary !== false) {
      if (home.length === P.length) { sum = `${ico("home")}Todos en casa`; k = 0.16; }
      else if (!home.length && known.length === P.length) {
        const left = Math.max(...known.map((p) => p.since));
        sum = `${ico("away")}Casa vacía${left >= startOfDay(now) ? ` <small>· desde ${fAt(left, this._lang)}</small>` : ""}`;
        g = RGB.away; k = 0.1;
      } else if (!home.length) { sum = `${ico("home")}Nadie en casa`; g = RGB.away; k = 0.08; }
      else sum = `${ico("home")}${home.length} de ${P.length} en casa`;
    } else if (P.length === 1) { g = P[0].rgb; k = P[0].kind === "home" ? 0.14 : 0.1; }
    if (sum !== this._sumH) { this._sumH = sum; e.sum.innerHTML = sum; }
    e.sum.classList.toggle("hide", !sum);
    e.hd.classList.toggle("hide", c.title === "" && !sum);
    card.style.setProperty("--g", g);
    card.style.setProperty("--k", k);
    if (this._lastHd !== e.hd.className) { this._lastHd = e.hd.className; requestAnimationFrame(() => this._fit()); }
  }

  async _fetch() {
    const h = this._hass;
    if (!h || this._fetching || !this.isConnected || !h.callWS) return;
    const ids = this._list().map((i) => i.entity).filter((id) => h.states[id]);
    if (!ids.length) return;
    this._fetching = true;
    try {
      const now = Date.now(), t0 = now - 3 * DAY;
      const r = await fetchHist(h, ids, t0, now, false);
      ids.forEach((id) => {
        const rows = r[id] || [], rs = realSince(rows);
        const lastOk = [...rows].reverse().find((x) => keyOf(x.s) !== "off");
        this._real[id] = { ...rs, t0, lastOk: lastOk ? (rows[rows.indexOf(lastOk) + 1]?.t ?? null) : null };
      });
      // tendencia inicial: dónde estaba hace 20 minutos
      if (!this._seeded) {
        this._seeded = true;
        const away = ids.filter((id) => { const k = keyKind(keyOf(h.states[id]?.state)); return k === "away" || k === "zone"; });
        if (away.length) {
          const r2 = await fetchHist(h, away, now - 20 * MIN, now, true).catch(() => ({}));
          const Z = this._zones();
          away.forEach((id) => {
            const rows = (r2[id] || []).filter((x) => num(x.a?.latitude) !== null);
            if (rows.length < 2 || !Z.home || Z.home.lat == null || this._trk[id]) return;
            const d0 = hav(num(rows[0].a.latitude), num(rows[0].a.longitude), Z.home.lat, Z.home.lon);
            this._trk[id] = { d: d0, dir: null, at: rows[rows.length - 1].t };
          });
        }
      }
      this._fetchedAt = now;
      this._update();
    } catch (e) { console.warn("person-wow-card: historial no disponible", e); this._fetchedAt = Date.now(); }
    this._fetching = false;
  }

  _tap(i) {
    const c = this._config, it = this._list()[i];
    if (!it || c.tap_action === "none") return;
    if (c.tap_action === "more-info" || !this._hass?.states[it.entity]) {
      this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: it.entity } }));
      return;
    }
    vibrate(8);
    this._openDlg(i);
  }
  _openDlg(i) {
    if (this._dlg) return;
    const d = document.createElement("person-wow-dialog");
    this._dlg = d;
    d.addEventListener("pwc-closed", () => { this._dlg = null; this._pause(); });
    document.body.appendChild(d);
    this._pause();
    const row = this._rowsEl[this._list()[i]?.entity]?.b;
    d.open(this, i, (row || this._card).getBoundingClientRect());
  }
}

/* =====================================================================
 * Pantalla completa
 * ===================================================================== */
const RANGES = {
  "24h": { label: "24 horas", long: "las últimas 24 horas" },
  "7d": { label: "7 días", long: "los últimos 7 días" },
};
const DLG_CSS = `
:host{position:fixed;inset:0;z-index:10000;display:block}
.ov{position:absolute;inset:0;background:#0a0c11;color:#fff;font-family:var(--ha-font-family-body,var(--primary-font-family,Roboto,-apple-system,"Segoe UI",sans-serif));-webkit-font-smoothing:antialiased;overflow:hidden;--ink:255,255,255;--cardbg:#0a0c11;--acc:rgb(var(--c))}
.ov.closing{pointer-events:none}
.aur{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.aur i{position:absolute;border-radius:50%;filter:blur(80px);opacity:.26;animation:float 18s ease-in-out infinite alternate;transition:background 1s,opacity 1s}
.aur i:nth-child(1){width:70vmax;height:70vmax;left:-25vmax;top:-38vmax;background:rgb(var(--c))}
.aur i:nth-child(2){width:50vmax;height:50vmax;right:-26vmax;top:20vh;background:var(--c2);animation-duration:23s;opacity:.14}
.ov.k-off .aur i{opacity:.06}
.scroll{position:absolute;inset:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.in{max-width:720px;margin:0 auto;padding:calc(env(safe-area-inset-top,0px) + 14px) 16px calc(env(safe-area-inset-bottom,0px) + 30px);box-sizing:border-box;animation:fadein .45s .1s both}
.top{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:40px}
.sw{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:2px}
.sw::-webkit-scrollbar{display:none}
.sp{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:7px;padding:4px 12px 4px 4px;border-radius:999px;background:rgba(var(--ink),.07);font-size:13.5px;font-weight:500;white-space:nowrap;transition:background .25s,transform .15s;--as:28px;-webkit-tap-highlight-color:transparent}
.sp .av{--as:28px}
.sp .ring circle{stroke-width:3.4}
.sp:hover{background:rgba(var(--ink),.12)}.sp:active{transform:scale(.95)}
.sp:focus-visible{box-shadow:0 0 0 2px rgb(var(--ink))}
.sp.on{background:rgba(var(--c),.2);color:var(--acc);font-weight:600}
.x{all:unset;cursor:pointer;width:38px;height:38px;border-radius:50%;background:rgba(var(--ink),.1);display:grid;place-items:center;flex:none;margin-left:auto;transition:transform .2s,background .2s}
.x:hover{background:rgba(var(--ink),.18)}.x:active{transform:scale(.9)}.x:focus-visible{box-shadow:0 0 0 2px rgb(var(--ink))}
.x svg{width:20px;height:20px}
.hero{display:flex;flex-direction:column;align-items:center;text-align:center;margin:14px 0 6px;touch-action:pan-y}
.hero .av{--as:min(150px,40vw)}
.hero .ring circle{stroke-width:1.9}
.hero .ini{font-size:calc(min(150px,40vw) * .3)}
.hero .bd{box-shadow:0 0 0 3px var(--cardbg)}
.hn{font-size:24px;font-weight:600;margin-top:14px;letter-spacing:-.01em}
.hst{display:inline-flex;align-items:center;gap:7px;margin-top:8px;padding:7px 15px 7px 12px;border-radius:999px;background:rgba(var(--c),.16);color:var(--acc);font-weight:600;font-size:15.5px;transition:background .6s,color .6s}
.hst .ico{width:17px;height:17px;stroke-width:2.1;--mdc-icon-size:17px}
.hst ha-icon.ico{display:inline-flex}
.hsince{font-size:14px;opacity:.72;margin-top:9px;font-variant-numeric:tabular-nums;min-height:19px}
.hsince.hot{opacity:1;color:var(--acc);font-weight:600}
.pills{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:14px;min-height:0}
.pl{display:inline-flex;align-items:center;gap:6px;padding:6px 12px 6px 9px;border-radius:12px;background:rgba(var(--ink),.07);font-size:13.5px;font-variant-numeric:tabular-nums;--pc:var(--ink)}
.pl .ico{width:16px;height:16px;stroke-width:2;color:rgb(var(--pc))}
.pl.tr{background:rgba(var(--c),.14);color:var(--acc);font-weight:600}
.pl.tr .ico{color:currentColor}
.pl.low{background:rgba(${RGB.alert},.15);color:rgb(${RGB.alert});font-weight:600}
.pl.low .ico{color:currentColor}
.pl.ok .ico{color:rgb(${RGB.home})}
.rgs{position:sticky;top:0;z-index:3;display:flex;gap:6px;padding:10px 0;margin:16px 0 0}
.rgs::before{content:"";position:absolute;left:-16px;right:-16px;top:0;bottom:-16px;-webkit-mask-image:linear-gradient(#000 78%,transparent);mask-image:linear-gradient(#000 78%,transparent);background:rgba(10,12,17,.9);-webkit-backdrop-filter:blur(18px) saturate(1.3);backdrop-filter:blur(18px) saturate(1.3);opacity:0;transition:opacity .2s;z-index:-1}
.rgs.stuck::before{opacity:1}
.rg{all:unset;cursor:pointer;flex:1;text-align:center;padding:8px 0;border-radius:999px;background:rgba(var(--ink),.07);font-size:13.5px;font-weight:500;transition:background .3s,color .3s,transform .2s;-webkit-tap-highlight-color:transparent}
.rg:active{transform:scale(.95)}.rg:focus-visible{box-shadow:0 0 0 2px rgb(var(--ink))}
.rg.on{background:rgb(var(--c));color:#0b0d12;box-shadow:0 0 20px rgba(var(--c),.4)}
.panel{margin-top:14px;min-height:50vh}
.card{background:rgba(var(--ink),.045);border:1px solid rgba(var(--ink),.085);border-radius:20px;padding:14px 16px;margin-bottom:12px}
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
.st{background:rgba(var(--ink),.06);border-radius:14px;padding:10px 12px;min-width:0;position:relative;overflow:hidden}
.st::after{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:rgb(var(--sc));opacity:.75}
.st .l{font-size:12px;opacity:.65}
.st .v{font-size:20px;font-weight:500;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.st .s{font-size:12px;opacity:.65;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.chart{position:relative;touch-action:pan-y;user-select:none;-webkit-user-select:none;cursor:crosshair}
.chart svg{display:block;width:100%;overflow:visible}
.chart text{fill:rgb(var(--ink));font-family:inherit}
.ax{font-size:10.5px;opacity:.5}
.dl{font-size:11.5px;opacity:.75}
.cur{stroke:rgba(var(--ink),.6);stroke-width:1;stroke-dasharray:3 3}
.tip{position:absolute;top:-6px;left:0;transform:translate(-50%,-100%);background:rgba(16,19,27,.94);color:#fff;border-radius:10px;padding:5px 10px;font-size:12.5px;white-space:nowrap;pointer-events:none;border:1px solid rgba(255,255,255,.14);line-height:1.35;z-index:2}
.tip b{font-weight:600}
.tip i{display:inline-block;width:8px;height:8px;border-radius:50%;margin:0 5px 0 8px}
.ev{display:flex;flex-direction:column}
.e{display:flex;align-items:center;gap:12px;padding:10px 2px;border-top:1px solid rgba(var(--ink),.06);font-size:14px}
.e:first-child{border-top:0}
.e .d{width:30px;height:30px;border-radius:50%;flex:none;display:grid;place-items:center;background:rgba(var(--ec),.15);color:rgb(var(--ec))}
.e .d .ico{width:16px;height:16px;stroke-width:2.1;--mdc-icon-size:16px}
.e .d ha-icon.ico{display:inline-flex}
.e .w{flex:1;min-width:0}
.e .w small{display:block;font-size:12px;opacity:.6;margin-top:1px}
.e .r{font-variant-numeric:tabular-nums;opacity:.85;white-space:nowrap}
.e .r.now{color:rgb(var(--ec));opacity:1;font-weight:600}
.skel{height:120px;border-radius:14px;background:linear-gradient(90deg,rgba(var(--ink),.04),rgba(var(--ink),.1),rgba(var(--ink),.04));background-size:200% 100%;animation:sk 1.2s linear infinite}
.skel.s{height:56px}
.empty{font-size:14px;opacity:.78;line-height:1.55}
.foot{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:6px;font-size:12px;opacity:.75;flex-wrap:wrap}
.btn{all:unset;cursor:pointer;padding:8px 14px;border-radius:999px;background:rgba(var(--ink),.1);font-size:13px;font-weight:500;display:inline-flex;align-items:center;gap:6px}
.btn:hover{background:rgba(var(--ink),.16)}.btn:focus-visible{box-shadow:0 0 0 2px rgb(var(--ink))}
.btn .ico{width:15px;height:15px}
.hero.swap{animation:swap .35s cubic-bezier(.2,.8,.2,1)}
/* tema claro */
.ov.lt{background:#f3f5f9;color:#1b1f2a;--ink:15,23,42;--cardbg:#f3f5f9;--acc:color-mix(in srgb,rgb(var(--c)) 70%,#000)}
.ov.lt .aur i{opacity:.16}.ov.lt.k-off .aur i{opacity:.05}
.lt .rgs::before{background:rgba(243,245,249,.88)}
.lt .rg.on{box-shadow:0 4px 16px rgba(var(--c),.3)}
.lt .card{background:rgba(255,255,255,.8);border-color:rgba(15,23,42,.07);box-shadow:0 1px 3px rgba(15,23,42,.05)}
.lt .pl{background:rgba(255,255,255,.8);box-shadow:0 1px 2px rgba(15,23,42,.06)}
.lt .pl.tr{background:rgba(var(--c),.16)}
.lt .pl.low{background:rgba(${RGB.alert},.12);color:color-mix(in srgb,rgb(${RGB.alert}) 82%,#000)}
.lt .tip{background:rgba(255,255,255,.97);border-color:rgba(15,23,42,.1);color:#1b1f2a;box-shadow:0 4px 14px rgba(15,23,42,.12)}
.lt .e .d,.lt .e .r.now{color:color-mix(in srgb,rgb(var(--ec)) 70%,#000)}
.paused,.paused *{animation-play-state:paused !important}
.noanim,.noanim *{animation:none !important;transition:none !important}
@media (prefers-reduced-motion:reduce){*{animation:none !important}.ring .arc{transition-duration:.01s !important}}
@keyframes float{to{transform:translate(8vmax,6vmax) scale(1.12)}}
@keyframes fadein{from{opacity:0}}
@keyframes upin{from{opacity:0;transform:translateY(16px)}}
@keyframes grow{from{transform:scaleX(0)}}
@keyframes sk{from{background-position:200% 0}to{background-position:-200% 0}}
@keyframes swap{from{opacity:.2;transform:translateX(var(--sx,0))}}
${AV_CSS}`;

class PersonWowDialog extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: "open" }); this._tok = 0; this._uid = ++PWC_UID; this._avC = {}; this._swC = []; }
  get lang() { return this._card._lang; }
  get items() { return this._card._list(); }
  get it() { return this.items[this._i] || this.items[0]; }
  theme() {
    if (!this._el) return;
    const lt = this._card?._dark === false;
    if (lt === this._lt) return;
    this._lt = lt;
    this._el.ov.classList.toggle("lt", lt);
    this._mount();
  }
  open(card, i, rect) {
    this._card = card; this._i = i;
    const c = card._config, r = this.shadowRoot, items = this.items;
    this._r = RANGES[c.default_range] ? c.default_range : "24h";
    r.innerHTML = `<style>${DLG_CSS}</style>
<div class="ov" role="dialog" aria-modal="true">
  <div class="aur"><i></i><i></i></div>
  <div class="scroll"><div class="in">
    <div class="top">
      <div class="sw" role="tablist" aria-label="Personas">${items.length > 1 ? items.map((_, j) => `<button class="sp" role="tab" data-j="${j}">${AV_HTML}<span class="spn"></span></button>`).join("") : ""}</div>
      <button class="x" aria-label="Cerrar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    </div>
    <div class="hero">${AV_HTML}<div class="hn"></div><div class="hst"></div><div class="hsince"></div><div class="pills"></div></div>
    <nav class="rgs">${Object.entries(RANGES).map(([k, v]) => `<button class="rg" data-r="${k}">${v.label}</button>`).join("")}</nav>
    <div class="panel"></div>
    <div class="foot"><span class="upd"></span><button class="btn mi">Más información</button></div>
  </div></div>
</div>`;
    const $ = (s) => r.querySelector(s);
    this._el = { ov: $(".ov"), scroll: $(".scroll"), panel: $(".panel"), hero: $(".hero"), av: $(".hero .av"), hn: $(".hn"), hst: $(".hst"), hsince: $(".hsince"), pills: $(".pills"), rgs: [...r.querySelectorAll(".rg")], nav: $(".rgs"), upd: $(".upd"), sps: [...r.querySelectorAll(".sp")] };
    this._el.ov.classList.toggle("noanim", c.animations === false);
    $(".x").addEventListener("click", () => this.close());
    $(".mi").addEventListener("click", () => { card.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: this.it.entity } })); this.close(); });
    this._el.sps.forEach((b) => b.addEventListener("click", () => this.setPerson(Number(b.dataset.j))));
    this._el.rgs.forEach((b) => b.addEventListener("click", () => this.setRange(b.dataset.r)));
    // deslizar: en la cabecera cambia de persona, en el panel cambia de rango
    const swipe = (el, fn) => {
      let sx = null, sy = 0;
      el.addEventListener("pointerdown", (e) => { if (e.target.closest(".chart")) { sx = null; return; } sx = e.clientX; sy = e.clientY; });
      el.addEventListener("pointerup", (e) => { if (sx === null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null; if (Math.abs(dx) > 70 && Math.abs(dy) < 45) fn(dx < 0 ? 1 : -1); });
    };
    swipe(this._el.hero, (d) => { const n = this.items.length; if (n > 1) this.setPerson((this._i + d + n) % n, d); });
    swipe(this._el.panel, (d) => this.setRange(d > 0 ? "7d" : "24h"));
    this._onKey = (e) => {
      if (e.key === "Escape") this.close();
      else if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && !e.target.closest?.(".chart") && this.items.length > 1) { const n = this.items.length, d = e.key === "ArrowRight" ? 1 : -1; this.setPerson((this._i + d + n) % n, d); }
    };
    document.addEventListener("keydown", this._onKey);
    this._el.scroll.addEventListener("scroll", () => this._el.nav.classList.toggle("stuck", this._el.scroll.scrollTop > this._el.nav.offsetTop - 2), { passive: true });
    this._ro = new ResizeObserver(() => { const w = this._el.panel.clientWidth; if (w && w !== this._lw) { this._lw = w; this._mount(); } });
    this._ro.observe(this._el.panel);
    this._prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    this._lt = undefined;
    this.theme();
    // el anillo grande se dibuja al entrar
    const arc = this._el.av.querySelector(".arc");
    if (c.animations !== false) { arc.style.transition = "none"; arc.style.strokeDasharray = "0 100"; void arc.getBoundingClientRect(); arc.style.transition = ""; }
    setTimeout(() => this.refresh(), c.animations !== false ? 120 : 0);
    this.refresh(true);
    this.setRange(this._r, true);
    this._tick = setInterval(() => this.refresh(), 30e3);
    $(".x").focus({ preventScroll: true, focusVisible: false });
    if (rect && c.animations !== false && this._el.ov.animate) {
      const W = window.innerWidth, H = window.innerHeight;
      this._from = `inset(${Math.max(0, rect.top)}px ${Math.max(0, W - rect.right)}px ${Math.max(0, H - rect.bottom)}px ${Math.max(0, rect.left)}px round 14px)`;
      this._el.ov.animate([{ clipPath: this._from }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }], { duration: 460, easing: "cubic-bezier(.2,.85,.25,1)" });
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
      this.dispatchEvent(new CustomEvent("pwc-closed"));
    };
    if (instant || !this._from || !this._el.ov.animate) return done();
    this._el.ov.classList.add("closing");
    const a = this._el.ov.animate([{ clipPath: "inset(0px 0px 0px 0px round 0px)", opacity: 1 }, { clipPath: this._from, opacity: 0.4 }], { duration: 320, easing: "cubic-bezier(.4,0,.6,1)", fill: "forwards" });
    a.onfinish = done;
  }
  setPerson(j, dir) {
    if (j === this._i || !this.items[j]) return;
    this._i = j;
    const h = this._el.hero;
    if (this._card._config.animations !== false) { h.style.setProperty("--sx", `${(dir || 1) * 40}px`); h.classList.remove("swap"); void h.offsetWidth; h.classList.add("swap"); }
    this._sig = null;
    this.refresh();
    this._load();
  }
  refresh(first) {
    if (!this._card || this._closing || !this._el) return;
    const card = this._card, c = card._config, e = this._el, lang = this.lang, now = Date.now();
    const P = card.person(this.it, now);
    const ov = e.ov;
    ov.style.setProperty("--c", P.rgb);
    ov.style.setProperty("--c2", C2[P.kind] || C2.zone);
    ov.classList.toggle("k-off", P.kind === "off");
    if (!first) paintAv(e.av, P, this._avC);
    else { e.av.style.setProperty("--c", P.rgb); e.av.querySelector(".ini").textContent = initials(P.name); }
    // selector de personas
    this.items.forEach((it, j) => {
      const b = e.sps[j];
      if (!b) return;
      const Q = j === this._i ? P : card.person(it, now);
      this._swC[j] = this._swC[j] || {};
      b.style.setProperty("--c", Q.rgb);
      paintAv(b.querySelector(".av"), Q, this._swC[j]);
      b.querySelector(".spn").textContent = Q.name;
      b.classList.toggle("on", j === this._i);
      b.setAttribute("aria-selected", j === this._i);
    });
    e.hn.textContent = P.name;
    const hs = `${kindIco(P.kind, P.z)}<span>${esc(P.label)}</span>`;
    if (hs !== this._hsH) { this._hsH = hs; e.hst.innerHTML = hs; }
    // texto bajo el estado
    let st, cls = "";
    if (!P.st) st = `No encuentro ${P.id}`;
    else if (P.kind === "off") st = card._real[P.id]?.lastOk ? `Última señal ${fSince(P.since, lang, now).replace("desde ", "")}` : "El móvil no está enviando su ubicación";
    else if (P.just) { st = `${P.just === "left" ? "Acaba de salir" : "Acaba de llegar"} · ${fAt(P.since, lang)}`; cls = "hot"; }
    else st = `${fSince(P.since, lang, now, P.long).replace(/^d/, "D")}${P.long ? "" : ` · ${fDur(P.dur)}`}`;
    e.hsince.textContent = st;
    e.hsince.className = `hsince ${cls}`;
    // datos rápidos
    const pills = [];
    if (P.trend) pills.push(`<span class="pl tr">${ico(P.trend)}${P.trend === "in" ? "Se acerca a casa" : "Se aleja de casa"}</span>`);
    if (P.km !== null && c.show_distance !== false) pills.push(`<span class="pl">${ico("ruler")}a ${fKm(P.km, lang)} de casa</span>`);
    if (P.bat && c.show_battery !== false) pills.push(`<span class="pl ${P.bat.low ? "low" : P.bat.chg ? "ok" : ""}">${ico(P.bat.chg ? "bolt" : P.bat.low ? "bat" : "batok")}Móvil ${Math.round(P.bat.lvl)} %${P.bat.chg ? " · cargando" : ""}</span>`);
    const ph = pills.join("");
    if (ph !== this._plH) { this._plH = ph; e.pills.innerHTML = ph; }
    if (P.st) e.upd.textContent = `Actualizado ${fAt(Date.parse(P.st.last_updated) || now, lang)}`;
    // recarga el historial si cambia de sitio
    const sig = P.st ? `${P.id}|${P.st.state}|${P.st.last_changed}` : "";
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
    const tok = ++this._tok, card = this._card, p = this._el.panel, id = this.it.entity;
    if (!quiet) {
      p.classList.remove("enter");
      p.innerHTML = `<div class="card"><div class="skel s"></div></div><div class="card"><div class="skel"></div></div><div class="card"><div class="skel"></div></div>`;
    }
    let out;
    try {
      const now = Date.now(), t0 = this._r === "7d" ? startOfDay(now) - 6 * DAY : now - 24 * HR;
      if (!card._hass.callWS) throw new Error("sin websocket");
      const r = await fetchHist(card._hass, [id], t0, now, false);
      if (tok !== this._tok || this._closing) return;
      out = this._build(r[id] || [], t0, now);
    } catch (e) {
      console.error("person-wow-card", e);
      out = { html: `<div class="card"><div class="empty">No he podido cargar el historial. Puede que la conexión con Home Assistant se haya cortado un momento.</div><div style="margin-top:12px"><button class="btn retry">${ico("retry")}Reintentar</button></div></div>`, charts: [] };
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
    const card = this._card, lang = this.lang, rg = RANGES[this._r], P = card.person(this.it, t1), Z = card._zones();
    const segs = segsOf(rows, t0, t1);
    if (!segs.length) return { html: this._box("", `<div class="empty">Todavía no hay historial de ${esc(P.name)}. En cuanto su móvil envíe la ubicación, verás aquí su día.</div>`), charts: [] };
    const sum = (f) => segs.filter(f).reduce((x, s) => x + s.b - s.a, 0);
    const home = sum((s) => s.k === "home"), away = sum((s) => s.k !== "home" && s.k !== "off"), off = sum((s) => s.k === "off");
    const span = t1 - Math.max(t0, segs[0].a);
    // salidas y llegadas (sin contar los cortes de señal)
    const real = segs.filter((s) => s.k !== "off");
    const exits = [], arrivals = [];
    real.forEach((s, i) => { if (!i || s.a <= t0 + 1000) return; const p = real[i - 1]; if (p.k === "home" && s.k !== "home") exits.push(s); if (s.k === "home" && p.k !== "home") arrivals.push(s); });
    const places = {};
    segs.forEach((s) => { if (keyKind(s.k) === "zone") places[s.k] = (places[s.k] || 0) + s.b - s.a; });
    const plist = Object.entries(places).sort((a, b) => b[1] - a[1]);
    const zname = (k) => Z.by[String(k).toLowerCase()]?.name || k;
    const when = (t) => (this._r === "24h" && startOfDay(t) === startOfDay(t1) ? `a ${fAt(t, lang)}` : startOfDay(t) === startOfDay(t1) - DAY ? `ayer a ${fAt(t, lang)}` : `el ${fWdLong(t, lang)} a ${fAt(t, lang)}`);
    // frase
    let ins;
    if (!away && home) ins = `En ${rg.long} no ha salido de casa.`;
    else if (!home && away) ins = `En ${rg.long} no ha pasado por casa: lleva <b>${fDur(away)}</b> fuera.`;
    else {
      ins = `En ${rg.long} ha pasado <b>${fDur(home)}</b> en casa y <b>${fDur(away)}</b> fuera.`;
      if (this._r === "7d") { const days = Math.max(1, span / DAY); ins += ` Una media de <b>${fDur(home / days)}</b> al día en casa.`; }
    }
    if (plist.length) ins += ` También estuvo en ${plist.slice(0, 3).map(([k, v]) => `${esc(zname(k))} (${fDur(v)})`).join(", ").replace(/, ([^,]*)$/, " y $1")}.`;
    if (P.kind === "home" && arrivals.length) ins += ` Llegó ${when(arrivals[arrivals.length - 1].a)}.`;
    else if (P.kind !== "home" && P.kind !== "off" && exits.length) ins += ` Salió ${when(exits[exits.length - 1].a)}.`;
    if (off > 10 * MIN) ins += ` Su móvil estuvo ${fDur(off)} sin enviar ubicación.`;
    // línea de tiempo
    let days;
    if (this._r === "7d") { days = []; for (let i = 0; i < 7; i++) { const a = new Date(t0); a.setDate(a.getDate() + i); const b = new Date(a); b.setDate(b.getDate() + 1); days.push({ a: a.getTime(), b: b.getTime(), label: i === 6 ? "Hoy" : fWd(a, lang) }); } }
    else days = [{ a: t0, b: t1, label: "" }];
    const charts = [{ sel: ".tl", spec: { days, segs, t1, week: this._r === "7d", zname } }];
    const ord = (k) => ({ home: 0, away: 1, zone: 2, off: 3 }[keyKind(k)]);
    const keys = [...new Set(segs.map((s) => s.k))].sort((a, b) => ord(a) - ord(b));
    const leg = `<span class="leg">${keys.map((k) => `<span><b style="background:${k === "off" ? `rgba(${RGB.off},.55)` : `rgb(${keyRgb(k)})`}"></b>${esc(keyKind(k) === "zone" ? zname(k) : keyLabel(k))}</span>`).join("")}</span>`;
    // resumen
    const stat = (l, v, s, col) => `<div class="st" style="--sc:${col}"><div class="l">${l}</div><div class="v">${v}</div>${s ? `<div class="s">${s}</div>` : ""}</div>`;
    const tShort = (t) => (startOfDay(t) === startOfDay(t1) ? fTime(t, lang) : `${fWd(t, lang)} ${fTime(t, lang)}`);
    const stats = [
      stat("En casa", fDur(home), `${Math.round((home / Math.max(span, 1)) * 100)} % del tiempo`, RGB.home),
      stat("Fuera", fDur(away), plist.length ? `${plist.length} ${plist.length === 1 ? "lugar" : "lugares"}` : "", RGB.away),
      stat("Salidas de casa", `${exits.length}`, exits.length ? `última ${tShort(exits[exits.length - 1].a)}` : "ninguna", RGB.away),
      arrivals.length ? stat("Llegada a casa", tShort(arrivals[arrivals.length - 1].a), arrivals.length > 1 ? `${arrivals.length} llegadas` : "", RGB.home) : "",
      off > 10 * MIN ? stat("Sin ubicación", fDur(off), "", RGB.off) : "",
    ].join("");
    // movimientos
    const evs = segs.filter((s) => s.k !== "off" || s.b - s.a > 10 * MIN).slice(-14).reverse();
    const evH = evs.map((s) => {
      const live = s.b >= t1 - 2000, d = s.b - s.a, kind = keyKind(s.k), z = kind === "zone" ? Z.by[String(s.k).toLowerCase()] : null;
      const day = this._r === "7d" || startOfDay(s.a) !== startOfDay(t1) ? `${fWd(s.a, lang)} ${fDay(s.a, lang)} · ` : "";
      const from = s.a <= t0 + 1000 ? "antes de " : "";
      const t = kind === "zone" ? zname(s.k) : keyLabel(s.k);
      const sub = `${day}${from}${fTime(s.a, lang)}${live ? "" : ` – ${fTime(s.b, lang)}`}`;
      return `<div class="e" style="--ec:${keyRgb(s.k)}"><span class="d">${kindIco(kind, z)}</span><span class="w">${esc(t)}<small>${sub}</small></span><span class="r${live ? " now" : ""}">${live ? `ahora · ${fDur(d)}` : fDur(d)}</span></div>`;
    }).join("");
    const html = this._box("", `<div class="ins">${ins}</div>`)
      + this._box(this._r === "7d" ? "Cada día" : "Línea de tiempo", `<div class="chart tl"></div>`, leg)
      + this._box("Resumen", `<div class="stats">${stats}</div>`)
      + (evH ? this._box("Dónde ha estado", `<div class="ev">${evH}</div>`) : "");
    return { html, charts };
  }

  /* ===== línea de tiempo (una fila para 24 h, siete para la semana) ===== */
  _timeline(host, spec) {
    const W = host.clientWidth;
    if (W < 80) return;
    const INK = this._lt ? "15,23,42" : "255,255,255", lang = this.lang, week = spec.week;
    const padL = week ? 40 : 4, padR = 4, rowH = week ? 20 : 46, gap = week ? 9 : 0, top = 6, bottom = 22;
    const n = spec.days.length, H = top + n * rowH + (n - 1) * gap + bottom, plotW = W - padL - padR;
    const hatch = `hz${this._uid}`;
    let s = `<defs><pattern id="${hatch}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="rgba(${RGB.off},.15)"/><line x1="0" y1="0" x2="0" y2="5" stroke="rgba(${RGB.off},.7)" stroke-width="1.6"/></pattern></defs>`;
    const rows = spec.days.map((d, i) => ({ ...d, y: top + i * (rowH + gap), X: (t) => padL + ((t - d.a) / (d.b - d.a)) * plotW }));
    rows.forEach((r, i) => {
      s += `<rect x="${padL}" y="${r.y}" width="${f1(plotW)}" height="${rowH}" rx="${week ? 5 : 9}" fill="rgba(${INK},.06)"/>`;
      if (week) s += `<text class="dl" x="0" y="${f1(r.y + rowH / 2 + 4)}">${r.label}</text>`;
      const dl = `style="animation-delay:${(i * 0.05).toFixed(2)}s"`;
      spec.segs.forEach((g) => {
        if (g.b <= r.a || g.a >= r.b) return;
        const a = Math.max(g.a, r.a), b = Math.min(g.b, r.b), x0 = r.X(a), w = Math.max(1.6, r.X(b) - x0);
        s += g.k === "off"
          ? `<rect class="seg" ${dl} x="${f1(x0)}" y="${r.y}" width="${f1(w)}" height="${rowH}" fill="url(#${hatch})"/>`
          : `<rect class="seg" ${dl} x="${f1(x0)}" y="${r.y}" width="${f1(w)}" height="${rowH}" rx="1.5" fill="rgb(${keyRgb(g.k)})" opacity="${g.k === "home" ? 0.9 : 1}"/>`;
      });
      if (r.b > spec.t1) { const x = r.X(spec.t1); s += `<rect x="${f1(x)}" y="${r.y}" width="${f1(padL + plotW - x)}" height="${rowH}" fill="${this._lt ? "#f3f5f9" : "#101218"}" opacity=".85"/><line x1="${f1(x)}" x2="${f1(x)}" y1="${r.y - 2}" y2="${r.y + rowH + 2}" stroke="rgba(${INK},.5)"/>`; }
    });
    const yb = H - 6, r0 = rows[0];
    if (week) [0, 6, 12, 18, 24].forEach((hh) => { const x = padL + (hh / 24) * plotW; s += `<text class="ax" x="${f1(x)}" y="${yb}" text-anchor="${hh === 0 ? "start" : hh === 24 ? "end" : "middle"}">${hh}h</text>`; });
    else {
      const d0 = new Date(r0.a); d0.setMinutes(0, 0, 0);
      let t = d0.getTime() + HR;
      while (new Date(t).getHours() % 3) t += HR;
      for (; t < r0.b - 30 * MIN; t += 3 * HR) { const hh = new Date(t).getHours(), x = r0.X(t); if (x < padL + 12 || x > W - 52) continue; s += `<line x1="${f1(x)}" x2="${f1(x)}" y1="${r0.y + rowH}" y2="${r0.y + rowH + 4}" stroke="rgba(${INK},.3)"/><text class="ax" x="${f1(x)}" y="${yb}" text-anchor="middle">${hh === 0 ? fWd(t, lang) : `${hh}h`}</text>`; }
      s += `<text class="ax" x="${W - padR}" y="${yb}" text-anchor="end">ahora</text>`;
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
      if (t > spec.t1) h = `<b>${fTime(t, lang)}</b> · todavía no ha llegado`;
      else {
        const g = spec.segs.find((q) => t >= q.a && t < q.b);
        if (!g) h = `<b>${fTime(t, lang)}</b> · sin datos`;
        else {
          const lab = keyKind(g.k) === "zone" ? spec.zname(g.k) : keyLabel(g.k);
          h = `<b>${week ? `${fWd(t, lang)} ` : ""}${fTime(t, lang)}</b><i style="background:rgb(${keyRgb(g.k)})"></i>${esc(lab)} · ${fTime(g.a, lang)}–${g.b >= spec.t1 - 2000 ? "ahora" : fTime(g.b, lang)} (${fDur(g.b - g.a)})`;
        }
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
 * Editor visual
 * ===================================================================== */
const S_SEL = (opts) => ({ select: { mode: "dropdown", options: opts.map(([value, label]) => ({ value, label })) } });
const P_SCHEMA = [
  { name: "title", selector: { text: {} } },
  { name: "entities", selector: { entity: { domain: "person", multiple: true } } },
  { type: "grid", name: "", flatten: true, schema: [
    { name: "layout", selector: S_SEL([["auto", "Automático (se adapta al tamaño)"], ["list", "Lista"], ["bubbles", "Burbujas"]]) },
    { name: "tap_action", selector: S_SEL([["details", "Ver su día"], ["more-info", "Más información de HA"], ["none", "Nada"]]) },
  ] },
  { type: "expandable", name: "", flatten: true, title: "Qué mostrar", schema: [
    { name: "show_summary", selector: { boolean: {} } },
    { name: "show_distance", selector: { boolean: {} } },
    { name: "show_battery", selector: { boolean: {} } },
    { type: "grid", name: "", flatten: true, schema: [
      { name: "battery_warn", selector: { number: { min: 0, max: 50, step: 5, mode: "box", unit_of_measurement: "%" } } },
      { name: "just_minutes", selector: { number: { min: 0, max: 60, step: 1, mode: "box", unit_of_measurement: "min" } } },
    ] },
  ] },
  { type: "expandable", name: "", flatten: true, title: "Avanzado", schema: [
    { name: "default_range", selector: S_SEL(Object.entries(RANGES).map(([k, v]) => [k, v.label])) },
    { name: "theme", selector: S_SEL([["auto", "Automático (como Home Assistant)"], ["light", "Claro"], ["dark", "Oscuro"]]) },
    { name: "animations", selector: { boolean: {} } },
  ] },
];
const P_LABELS = {
  title: "Título", entities: "Personas", layout: "Formato", tap_action: "Al tocar a una persona", show_summary: "Resumen de la casa («Todos en casa»)",
  show_distance: "Distancia a casa", show_battery: "Aviso de batería del móvil", battery_warn: "Avisar con batería por debajo de", just_minutes: "«Acaba de llegar» durante",
  default_range: "Historial al abrir", theme: "Tema", animations: "Animaciones",
};
const P_HELP = {
  title: "Déjalo vacío para quitar la cabecera.",
  entities: "Si no eliges ninguna, se muestran todas las personas de Home Assistant.",
  layout: "Automático: lista si cabe, burbujas si la tarjeta es baja.",
  show_battery: "Usa la batería del móvil de la app de Home Assistant.",
  just_minutes: "0 = no mostrarlo.",
};
const ED_DEF = { title: "Personas", layout: "auto", tap_action: "details", show_summary: true, show_distance: true, show_battery: true, battery_warn: 20, just_minutes: 10, default_range: "24h", theme: "auto", animations: true };
class PersonWowEditor extends HTMLElement {
  setConfig(c) { this._config = { ...c }; this._render(); }
  set hass(h) { this._hass = h; this._render(); }
  _emit(v) {
    // conserva los ajustes por persona (name, image, battery_entity) al cambiar la lista
    if (Array.isArray(v.entities)) {
      const old = {};
      (this._config.entities || []).forEach((e) => { if (e && typeof e === "object") old[e.entity] = e; });
      v.entities = v.entities.map((id) => old[id] || id);
      if (!v.entities.length) delete v.entities;
    }
    Object.keys(v).forEach((k) => { if (k !== "title" && (v[k] === "" || v[k] === undefined || v[k] === null)) delete v[k]; if (ED_DEF[k] === v[k]) delete v[k]; });
    if (v.title === undefined && this._config.title === "") v.title = "";
    this._config = v;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: v }, bubbles: true, composed: true }));
  }
  async _render() {
    if (!this._hass || !this._config) return;
    if (!customElements.get("ha-form") && !this._loading) {
      this._loading = true;
      try { const h = await window.loadCardHelpers?.(); const e = await h?.createCardElement({ type: "entities", entities: [] }); await e?.constructor?.getConfigElement?.(); } catch (e) { /* sin ayuda */ }
    }
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => P_LABELS[s.name] ?? s.name;
      this._form.computeHelper = (s) => P_HELP[s.name];
      this._form.addEventListener("value-changed", (ev) => { ev.stopPropagation(); this._emit({ ...ev.detail.value }); });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    this._form.schema = P_SCHEMA;
    const ents = (this._config.entities || []).map((e) => (typeof e === "string" ? e : e?.entity)).filter(Boolean);
    this._form.data = { ...ED_DEF, ...this._config, entities: ents };
  }
}

if (!customElements.get("person-wow-editor")) customElements.define("person-wow-editor", PersonWowEditor);
if (!customElements.get("person-wow-dialog")) customElements.define("person-wow-dialog", PersonWowDialog);
if (!customElements.get("person-wow-card")) {
  customElements.define("person-wow-card", PersonWowCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "person-wow-card", name: "Person WOW Card", description: "Quién está en casa de un vistazo: un anillo que se cierra al llegar y se abre con la distancia, con el día de cada persona.", preview: true });
  console.info(`%c PERSON-WOW-CARD %c v${PWC_VERSION} `, "background:#34D399;color:#0b0d12;border-radius:3px 0 0 3px;padding:2px 4px", "background:#FB923C;color:#0b0d12;border-radius:0 3px 3px 0;padding:2px 4px");
}
})();