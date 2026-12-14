/*
 * Weather WOW Card para Home Assistant
 * Tarjeta del tiempo animada: escena viva, ahora / por horas / semana.
 * Pensada para la vista de secciones (se ajusta a la cuadricula) y para masonry.
 *
 * type: custom:weather-wow-card
 * entity: weather.casa
 * layout: auto | compact | full | large   (auto elige segun el alto; 2, 3 o 4 filas)
 * layout_phone / layout_tablet / layout_desktop: lo mismo por dispositivo
 * theme:  auto | light | dark       (auto sigue el tema de Home Assistant)
 * solid:  true | false              (superficies solidas o cristal translucido)
 */
const WWC_VERSION = "1.7.0";

const COND_ES = {
  "clear-night": "Despejado", cloudy: "Nublado", exceptional: "Excepcional", fog: "Niebla",
  hail: "Granizo", lightning: "Tormenta eléctrica", "lightning-rainy": "Tormenta con lluvia",
  partlycloudy: "Parcialmente nublado", pouring: "Lluvia intensa", rainy: "Lluvia",
  snowy: "Nieve", "snowy-rainy": "Aguanieve", sunny: "Soleado", windy: "Viento",
  "windy-variant": "Viento y nubes",
};
const KIND = {
  sunny: "clear", "clear-night": "clear", partlycloudy: "partly", cloudy: "cloudy", fog: "fog",
  hail: "hail", lightning: "storm", "lightning-rainy": "storm", pouring: "pour", rainy: "rain",
  snowy: "snow", "snowy-rainy": "sleet", windy: "wind", "windy-variant": "wind", exceptional: "cloudy",
};
const SKY = {
  clear: { d: ["#1660C4", "#3F8FDB"], n: ["#040A20", "#1B2A5A"] },
  partly: { d: ["#245DA8", "#4F86C2"], n: ["#09122E", "#293A64"] },
  cloudy: { d: ["#465568", "#6C7B8E"], n: ["#131925", "#374155"] },
  rain: { d: ["#334253", "#56677A"], n: ["#0E141F", "#2A3443"] },
  pour: { d: ["#25313F", "#4D5B6B"], n: ["#0A0F17", "#222B38"] },
  storm: { d: ["#1A1F2E", "#4A4460"], n: ["#080B14", "#272A3F"] },
  snow: { d: ["#4F6584", "#7489A6"], n: ["#273045", "#536079"] },
  sleet: { d: ["#4A596C", "#6E7D90"], n: ["#1D2433", "#444E62"] },
  hail: { d: ["#424E5E", "#677486"], n: ["#131822", "#333B4A"] },
  fog: { d: ["#4F5A65", "#76818B"], n: ["#262B32", "#4B525A"] },
  wind: { d: ["#2A64A6", "#5A8DC0"], n: ["#0D162F", "#2D3C62"] },
};
const TWILIGHT = ["#2F3C7E", "#F39A5C"];
// Modo claro: cielos pastel con texto oscuro
const SKY_L = {
  clear: { d: ["#B7DBFF", "#E6F3FF"], n: ["#C5CDEE", "#E5E9F7"] },
  partly: { d: ["#C2DBF5", "#E9F2FB"], n: ["#CAD0EA", "#E7EAF5"] },
  cloudy: { d: ["#D0D8E2", "#EDF1F5"], n: ["#CBD1DC", "#E6E9EF"] },
  rain: { d: ["#BCC8D5", "#E0E6ED"], n: ["#BFC6D2", "#DEE2E9"] },
  pour: { d: ["#AEB9C7", "#D6DDE6"], n: ["#ABB4C2", "#D2D8E1"] },
  storm: { d: ["#B6B2CA", "#DCDAE8"], n: ["#B0AEC4", "#D7D5E3"] },
  snow: { d: ["#D3DFEE", "#F2F6FB"], n: ["#CCD4E4", "#EAEEF5"] },
  sleet: { d: ["#CBD4DF", "#ECF0F5"], n: ["#C6CEDA", "#E7EBF1"] },
  hail: { d: ["#C5CEDA", "#E8ECF1"], n: ["#C1C8D4", "#E4E8EE"] },
  fog: { d: ["#D6DCE2", "#F0F2F4"], n: ["#CDD2D8", "#E8EBEE"] },
  wind: { d: ["#BDD9F2", "#E8F2FB"], n: ["#C7CFEC", "#E6EAF6"] },
};
const TWILIGHT_L = ["#D6D2F0", "#FAD6BE"];
const DEFAULT_COVER = { clear: 0, partly: 40, cloudy: 90, rain: 90, pour: 100, storm: 100, snow: 90, sleet: 95, hail: 95, fog: 70, wind: 30 };
const CARD16 = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO"];
const UV_LEVELS = [[3, "Bajo", "#4ADE80"], [6, "Moderado", "#FACC15"], [8, "Alto", "#FB923C"], [11, "Muy alto", "#EF4444"], [99, "Extremo", "#C084FC"]];
const TSTOPS = [[-10, [139, 125, 240]], [0, [96, 165, 250]], [10, [52, 211, 153]], [18, [250, 214, 60]], [26, [251, 146, 60]], [36, [239, 68, 68]]];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LAYOUT_ROWS = { compact: 2, full: 3, large: 4 };
// Tipo de dispositivo por ancho de pantalla y tipo de puntero
function wwcDevice() {
  const w = window.innerWidth || 1024;
  const coarse = !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  if (w < 600) return "phone";
  if (coarse || w < 1024) return "tablet";
  return "desktop";
}
// Diseño automático según el alto real de la tarjeta
const layoutForHeight = (h) => (h < 150 ? "compact" : h < 216 ? "full" : "large");
// Color de las superficies solidas: derivado del cielo de cada momento
const _rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const _mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function surfaceColor(c1, c2, light) {
  const mid = _mix(_rgb(c1), _rgb(c2), 0.5);
  const lum = (0.2126 * mid[0] + 0.7152 * mid[1] + 0.0722 * mid[2]) / 255;
  const out = light ? _mix(mid, [255, 255, 255], 0.72) : lum < 0.12 ? _mix(mid, [255, 255, 255], 0.09) : _mix(mid, [0, 0, 0], 0.3);
  return `rgb(${out.map(Math.round).join(",")})`;
}
const num = (v) => (v === undefined || v === null || v === "" || isNaN(Number(v)) ? null : Number(v));

function tempColor(t) {
  if (t <= TSTOPS[0][0]) return `rgb(${TSTOPS[0][1]})`;
  for (let i = 1; i < TSTOPS.length; i++) {
    if (t <= TSTOPS[i][0]) {
      const [t0, c0] = TSTOPS[i - 1], [t1, c1] = TSTOPS[i];
      const k = (t - t0) / (t1 - t0);
      return `rgb(${c0.map((c, j) => Math.round(c + (c1[j] - c) * k)).join(",")})`;
    }
  }
  return `rgb(${TSTOPS[TSTOPS.length - 1][1]})`;
}

/* ---------- Iconos (viewBox 32x32) ---------- */
function sunSvg(cx, cy, r, spin = true) {
  let rays = "";
  for (let a = 0; a < 360; a += 45) {
    const rad = (a * Math.PI) / 180, r1 = r + 2.4, r2 = r + 5.2;
    rays += `<line x1="${(cx + r1 * Math.cos(rad)).toFixed(2)}" y1="${(cy + r1 * Math.sin(rad)).toFixed(2)}" x2="${(cx + r2 * Math.cos(rad)).toFixed(2)}" y2="${(cy + r2 * Math.sin(rad)).toFixed(2)}"/>`;
  }
  return `<g stroke="#FFC83D" stroke-width="2" stroke-linecap="round" class="${spin ? "rays" : ""}" style="transform-origin:${cx}px ${cy}px">${rays}</g><circle cx="${cx}" cy="${cy}" r="${r}" fill="#FFC83D"/>`;
}
const moonSvg = (s = 1, tx = 0, ty = 0) =>
  `<path transform="translate(${tx} ${ty}) scale(${s})" d="M19 7.5A9 9 0 1 0 24.5 21A8 8 0 0 1 19 7.5Z" fill="#EEF2FA"/>`;
const cloudSvg = (col, tx = 0, ty = 0, s = 1) =>
  `<g transform="translate(${tx} ${ty}) scale(${s})" fill="${col}"><circle cx="11" cy="19" r="6"/><circle cx="17" cy="14" r="8"/><circle cx="23" cy="19" r="6"/><rect x="11" y="19" width="12" height="6"/></g>`;
const dropsSvg = (n, col = "#7CC0FF", y = 23) => {
  const xs = n === 2 ? [13, 20] : n === 3 ? [11, 16.5, 22] : [9, 13.5, 18, 22.5];
  return xs.map((x, i) => `<line class="dr" style="animation-delay:${i * 0.25}s" x1="${x}" y1="${y + (i % 2) * 2}" x2="${x - 1.6}" y2="${y + 4 + (i % 2) * 2}" stroke="${col}" stroke-width="2" stroke-linecap="round"/>`).join("");
};
const flakesSvg = (xs, y = 25) => xs.map((x, i) => `<circle class="dr" style="animation-delay:${i * 0.3}s" cx="${x}" cy="${y + (i % 2) * 3}" r="1.7" fill="#FFFFFE"/>`).join("");
const boltSvg = `<path d="M17 18l-4 7h3.5l-2 6 6-8.5h-3.5l2-4.5z" fill="#FFD43B"/>`;

function wIcon(cond, night) {
  const W = "#F4F7FB", G = "#C7D1DD", D = "#8E9AAB";
  let b = "";
  switch (cond) {
    case "sunny": b = night ? moonSvg() : sunSvg(16, 16, 6.5); break;
    case "clear-night": b = moonSvg(); break;
    case "partlycloudy": b = (night ? moonSvg(0.72, 1, -1) : sunSvg(12, 11, 4.8)) + cloudSvg(W, 3, 4, 0.88); break;
    case "cloudy": b = cloudSvg(G, -3, -3, 0.85) + cloudSvg(W, 3, 3, 0.85); break;
    case "fog": b = cloudSvg(G, 0, -5) + `<path d="M6 24h20M9 28h15" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".85"/>`; break;
    case "rainy": b = cloudSvg(W, 0, -5) + dropsSvg(3); break;
    case "pouring": b = cloudSvg(D, 0, -6) + dropsSvg(4, "#5AB0FF", 21); break;
    case "snowy": b = cloudSvg(W, 0, -5) + flakesSvg([11, 16.5, 22]); break;
    case "snowy-rainy": b = cloudSvg(W, 0, -5) + dropsSvg(2) + flakesSvg([16.5], 26); break;
    case "hail": b = cloudSvg(G, 0, -5) + `<g fill="#FFFFFE" stroke="#9FD4FF" stroke-width=".8">${[11, 16.5, 22].map((x, i) => `<circle class="dr" style="animation-delay:${i * .2}s" cx="${x}" cy="${25 + (i % 2) * 3}" r="2"/>`).join("")}</g>`; break;
    case "lightning": b = cloudSvg(D, 0, -6) + boltSvg; break;
    case "lightning-rainy": b = cloudSvg(D, 0, -6) + boltSvg + dropsSvg(2, "#7CC0FF", 22); break;
    case "windy": b = `<g fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M4 12h15a3.5 3.5 0 1 0-3.5-3.5"/><path d="M4 17h20a3.5 3.5 0 1 1-3.5 3.5"/><path d="M4 22h9"/></g>`; break;
    case "windy-variant": b = cloudSvg(W, 0, -6) + `<g fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M5 24h16a3 3 0 1 1-3 3"/><path d="M5 28.5h8"/></g>`; break;
    default: b = `<circle cx="16" cy="16" r="10" fill="none" stroke="#FFD43B" stroke-width="2"/><path d="M16 10v7" stroke="#FFD43B" stroke-width="2.4" stroke-linecap="round"/><circle cx="16" cy="21.5" r="1.5" fill="#FFD43B"/>`;
  }
  return b;
}

/* Iconos de los chips (viewBox 24) */
const IC = {
  humidity: (h) => `<svg class="ic" viewBox="0 0 24 24"><path d="M12 3.5c3.5 4.2 6 7.6 6 10.6a6 6 0 0 1-12 0c0-3 2.5-6.4 6-10.6z" fill="rgba(124,192,255,${(0.15 + (h || 0) / 130).toFixed(2)})" stroke="#fff" stroke-width="1.8"/></svg>`,
  uv: (uv, col) => {
    const p = clamp((uv || 0) / 11, 0, 1), c = 2 * Math.PI * 9;
    return `<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="2.4"/><circle cx="12" cy="12" r="9" fill="none" stroke="${col}" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 12 12)"/><circle cx="12" cy="12" r="3.4" fill="${col}"/></svg>`;
  },
  rain: `<svg class="ic" viewBox="0 0 24 24"><path d="M3 12a9 9 0 0 1 18 0z" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 12v6a2 2 0 0 0 4 0" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  fog: (o) => `<svg class="ic" viewBox="0 0 24 24"><path d="M4 7h16M2 12h20M5 17h14" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity="${o}"/></svg>`,
  sunrise: (up) => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 19h18"/><path d="M7 19a5 5 0 0 1 10 0" stroke="#FFC83D"/>${up ? '<path d="M12 11V4M9.5 6.5L12 4l2.5 2.5"/>' : '<path d="M12 4v7M9.5 8.5L12 11l2.5-2.5"/>'}</svg>`,
  wind: (deg) => `<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1.5"/><g class="needle" style="transform:rotate(${deg}deg)"><path d="M12 4.5l4 12-4-2.6-4 2.6z" fill="#fff"/></g></svg>`,
  pressure: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 13l4-4"/></svg>`,
};

const CSS = `
:host{display:block;height:100%}
ha-card{display:block;height:100%;min-height:176px;overflow:hidden;position:relative;border:none;isolation:isolate;background:#2B6FC2;border-radius:var(--ha-card-border-radius,12px);box-shadow:var(--ha-card-box-shadow,none)}
.wwc{position:absolute;inset:0;container-type:size;color:#fff;-webkit-font-smoothing:antialiased;font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));user-select:none;-webkit-user-select:none}
.bg,.bg>*{position:absolute;inset:0;pointer-events:none}
.sky{transition:background 1.6s ease}
.glow{transition:opacity 1.6s}
.cel{inset:auto}
.cel.sun{right:-9%;top:-34%;width:82cqh;height:82cqh}
.cel.moon{right:5%;top:7%;width:36cqh;height:36cqh;filter:drop-shadow(0 0 14px rgba(220,230,255,.55))}
.cel svg{width:100%;height:100%;overflow:visible}
.rays{animation:spin 40s linear infinite}
.cel .rays{animation-duration:60s}
.halo{animation:pulse 6s ease-in-out infinite;transform-origin:center;transform-box:fill-box}
.star{position:absolute;border-radius:50%;background:#fff;animation:tw 3s ease-in-out infinite}
.cl{position:absolute;left:0;animation:drift linear infinite;will-change:transform}
.cl svg{width:100%;height:auto;display:block}
.fb{position:absolute;left:-40%;width:180%;height:34%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.14) 25%,rgba(255,255,255,.22) 50%,rgba(255,255,255,.14) 75%,transparent);filter:blur(10px);animation:fogm ease-in-out infinite alternate;border-radius:50%}
.wind svg{width:100%;height:100%}
.wl{fill:none;stroke:rgba(255,255,255,.45);stroke-width:1.4;stroke-linecap:round;stroke-dasharray:70 700;animation:windm linear infinite}
canvas.fx{width:100%;height:100%}
.flash{background:rgba(230,235,255,.9);opacity:0}
.flash.go{animation:flash .9s ease-out}
.flash svg{position:absolute;top:0;height:70%;width:auto;opacity:.95}
.shade{background:linear-gradient(90deg,rgba(0,0,0,.3),rgba(0,0,0,.12) 50%,rgba(0,0,0,.06)),linear-gradient(180deg,rgba(0,0,0,0) 40%,rgba(0,0,0,.12))}
.fg{position:absolute;inset:0;display:flex;flex-direction:column}
.head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 10px 0 14px;height:24px;flex:none}
.title{font-size:12.5px;font-weight:500;opacity:.95;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 3px rgba(0,0,0,.3);min-width:0}
.title small{font-weight:400;opacity:.75;margin-left:5px;font-size:11.5px}
.tabs{display:flex;gap:2px;background:rgba(0,0,0,.26);border-radius:999px;padding:2px;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);flex:none}
.tabs button{all:unset;cursor:pointer;font-size:11px;font-weight:500;padding:3px 9px;border-radius:999px;opacity:.8;transition:background .3s,color .3s,opacity .3s;-webkit-tap-highlight-color:transparent}
.tabs button.on{background:rgba(255,255,255,.92);color:#1B2A44;opacity:1}
.notabs .tabs{display:none}
.pages{flex:1;display:flex;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch}
.pages::-webkit-scrollbar{display:none}
.page{flex:0 0 100%;scroll-snap-align:start;scroll-snap-stop:always;box-sizing:border-box;padding:4px 12px 10px 14px;position:relative;min-width:0;overflow:hidden}
.page{cursor:pointer}
.chip{transition:transform .2s,background .2s}.chip:active{transform:scale(.95);background:rgba(10,20,40,.36)}
.now{display:grid;grid-template-columns:minmax(0,.78fr) minmax(0,1.4fr);gap:8px;align-items:center;cursor:pointer}
.main{min-width:0;text-shadow:0 1px 2px rgba(0,0,0,.25),0 2px 12px rgba(0,0,0,.25)}
.temp{font-size:clamp(38px,32cqh,110px);font-weight:300;line-height:.92;letter-spacing:-.04em;display:flex;align-items:flex-start;white-space:nowrap}
.temp .td,.temp .tu{font-size:.4em;margin-top:.16em;letter-spacing:0;font-weight:400}
.temp .tu{opacity:.85;margin-left:1px}
.cond{font-size:13px;font-weight:500;margin-top:5px;line-height:1.2;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.sub{font-size:11.5px;opacity:.85;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.range{display:flex;align-items:center;gap:6px;font-size:11.5px;margin-top:7px;font-weight:500}
.range .lo{opacity:.8}
.rbar{flex:1;height:5px;border-radius:3px;background:rgba(255,255,255,.22);position:relative;min-width:24px}
.rfill{position:absolute;top:0;bottom:0;border-radius:3px;transition:left 1s,width 1s}
.rdot{position:absolute;top:50%;width:9px;height:9px;border-radius:50%;background:#fff;transform:translate(-50%,-50%);box-shadow:0 0 0 3px rgba(255,255,255,.3),0 1px 3px rgba(0,0,0,.3);transition:left 1s}
.chips{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;align-content:center;min-width:0}
.chip{background:rgba(10,20,40,.24);border:1px solid rgba(255,255,255,.16);text-shadow:0 1px 2px rgba(0,0,0,.2);border-radius:12px;padding:5px 7px;-webkit-backdrop-filter:blur(12px) saturate(1.4);backdrop-filter:blur(12px) saturate(1.4);min-width:0;line-height:1.2}
.anim .chip{animation:pop .7s cubic-bezier(.2,.9,.3,1.2) both}
.chip .l{display:flex;align-items:center;gap:4px;font-size:10.5px;opacity:.85;white-space:nowrap;overflow:hidden}
.chip .l span{overflow:hidden;text-overflow:ellipsis}
.chip .v{font-size:13.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px}
.ic{width:14px;height:14px;flex:none}
.needle{transform-origin:12px 12px;transition:transform 1.8s cubic-bezier(.3,1.4,.5,1)}
@container (max-width:300px){.now{grid-template-columns:1fr}.chips{display:none}}
@container (min-width:470px){.chips{grid-template-columns:repeat(3,minmax(0,1fr))}.now{grid-template-columns:minmax(0,.8fr) minmax(0,1.5fr)}}
@container (min-height:280px){.chip{padding:8px 10px}.chip .v{font-size:16px}.chip .l{font-size:12px}.ic{width:16px;height:16px}.cond{font-size:15px}.sub,.range{font-size:13px}}
svg.chart{width:100%;height:100%;display:block;overflow:visible}
.lfg .lnow{flex:0 0 auto;height:45%;box-sizing:border-box;padding:4px 12px 4px 14px;min-height:0}
.large .temp{font-size:clamp(36px,18cqh,90px)}
.large .cond{margin-top:2px}.large .range{margin-top:4px}
.large .chips{gap:5px}
.lpages{border-top:1px solid rgba(255,255,255,.14);margin:0 10px}
.lpages .page{padding:6px 2px 8px 4px}
.large .chips{align-content:center}
@container (max-width:469px){.large .chip:nth-child(n+5){display:none}}
.cfg{padding:9px 12px 9px 14px;box-sizing:border-box;gap:5px;cursor:pointer}
.chead{display:flex;align-items:center;justify-content:space-between;gap:8px;height:22px;flex:none;min-width:0}
.minis{display:flex;gap:4px;flex:none}
.compact .chip.mini{display:flex;align-items:center;gap:4px;padding:3px 8px;border-radius:999px;font-size:11.5px;font-weight:600;white-space:nowrap;animation:none}
.cbody{flex:1;display:grid;grid-template-columns:minmax(0,.85fr) minmax(0,1.4fr);gap:10px;align-items:center;min-height:0}
.cmain{min-width:0;text-shadow:0 1px 2px rgba(0,0,0,.25),0 2px 12px rgba(0,0,0,.25)}
.compact .temp{font-size:clamp(30px,36cqh,80px)}
.compact .cond{font-size:12.5px;margin-top:3px;-webkit-line-clamp:1}
.cline{font-size:11.5px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:500}
.cline .lo{opacity:.75}.cline .sep{opacity:.5;margin:0 2px}
.cline .sub{display:inline;margin-left:7px;font-size:inherit;font-weight:400}
.cstrip{position:relative;height:100%;max-height:96px;min-width:0;background:rgba(10,20,40,.22);border:1px solid rgba(255,255,255,.14);border-radius:14px;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);overflow:hidden;box-sizing:border-box}
.cstrip .pages{height:100%}
.cstrip .sp{flex:0 0 100%;scroll-snap-align:start;display:flex;align-items:center;min-width:0;padding-bottom:6px;box-sizing:border-box}
.hstrip,.dstrip{display:flex;width:100%;justify-content:space-around;padding:0 2px;box-sizing:border-box}
.si{display:flex;flex-direction:column;align-items:center;gap:1px;font-size:10.5px;min-width:0;animation:popin .5s cubic-bezier(.2,.9,.3,1.3) both}
.si svg{width:22px;height:22px;overflow:visible;margin:1px 0}
.si b{font-size:12.5px;font-weight:600}
.si .st{opacity:.8;white-space:nowrap}
.si .slo{opacity:.65;font-size:11px;line-height:1}
.si.now .st{opacity:1;font-weight:600}
.dots{position:absolute;bottom:4px;left:50%;transform:translateX(-50%);display:flex;gap:4px}
.dots i{width:4px;height:4px;border-radius:2px;background:rgba(255,255,255,.4);transition:width .3s,background .3s}
.dots i.on{background:#fff;width:10px}
@container (min-height:150px){.compact .cond{font-size:14px}.cline{font-size:13px}.si svg{width:28px;height:28px}.si b{font-size:14px}.cstrip{max-height:130px}}
@container (max-width:330px){.cstrip{display:none}.cbody{grid-template-columns:1fr}}
@container (max-width:250px){.minis{display:none}}
svg.chart text{fill:#fff;font-family:inherit}
.t-time{font-size:10.5px;opacity:.8}
.t-temp{font-size:12px;font-weight:600}
.t-min{font-size:11.5px;opacity:.75;font-weight:500}
.t-pp{font-size:10px;fill:#A9DBFF !important;font-weight:500}
.anim .crv{animation:draw 1.6s cubic-bezier(.4,0,.2,1) both}
.anim .area{animation:fade 1.4s .3s both}
.anim .pt,.anim .lab,.anim .ico{animation:popin .6s cubic-bezier(.2,.9,.3,1.3) both;transform-box:fill-box;transform-origin:center}
.anim .bar{animation:grow .9s cubic-bezier(.2,.8,.2,1) both;transform-box:fill-box;transform-origin:center}
.anim .pbar{animation:growb .8s cubic-bezier(.2,.8,.2,1) both;transform-box:fill-box;transform-origin:bottom}
.dr{animation:dr 1.4s ease-in-out infinite}
.paused *,.paused *::before{animation-play-state:paused !important}
@media (prefers-reduced-motion:reduce){.bg *{animation:none !important}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes pulse{50%{transform:scale(1.08);opacity:.85}}
@keyframes tw{0%,100%{opacity:.25}50%{opacity:1}}
@keyframes drift{from{transform:translateX(-45cqw)}to{transform:translateX(115cqw)}}
@keyframes fogm{from{transform:translateX(-12%)}to{transform:translateX(12%)}}
@keyframes windm{from{stroke-dashoffset:770}to{stroke-dashoffset:0}}
@keyframes flash{0%{opacity:0}6%{opacity:.75}12%{opacity:.1}20%{opacity:.55}100%{opacity:0}}
@keyframes pop{from{opacity:0;transform:translateY(8px) scale(.94)}}
@keyframes popin{from{opacity:0;transform:scale(.4)}}
@keyframes draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes fade{from{opacity:0}}
@keyframes grow{from{transform:scaleY(0);opacity:0}}
@keyframes growb{from{transform:scaleY(0)}}
@keyframes dr{0%,100%{transform:translateY(0);opacity:1}50%{transform:translateY(1.5px);opacity:.6}}
.wwc,.chip,.tabs,.cstrip,.rbar{transition:color .3s ease,background-color .3s ease,border-color .3s ease}
.wwc.light{color:#13233D}
.light .shade{background:linear-gradient(90deg,rgba(255,255,255,.45),rgba(255,255,255,.12) 55%,transparent 85%)}
.light .main,.light .cmain,.light .title{text-shadow:0 1px 0 rgba(255,255,255,.6)}
.light .chip{background:rgba(255,255,255,.66);border-color:rgba(19,35,61,.08);text-shadow:none;box-shadow:0 1px 3px rgba(19,35,61,.08)}
.light .chip:active{background:rgba(255,255,255,.85)}
.light .tabs{background:rgba(19,35,61,.08)}
.light .tabs button.on{background:#13233D;color:#fff}
.light .rbar{background:rgba(19,35,61,.12)}
.light .rdot{box-shadow:0 0 0 3px rgba(19,35,61,.12),0 1px 3px rgba(19,35,61,.3)}
.light .cstrip{background:rgba(255,255,255,.58);border-color:rgba(19,35,61,.08)}
.light .dots i{background:rgba(19,35,61,.25)}.light .dots i.on{background:#13233D}
.light .lpages{border-top-color:rgba(19,35,61,.1)}
.light svg.chart text{fill:#13233D}
.light .t-pp{fill:#2A73C0 !important}
.light [stroke="#fff"]{stroke:#13233D}
.light [fill="#fff"]{fill:#13233D}
.light [stroke^="rgba(255,255,255"]{stroke:rgba(19,35,61,.18)}
.light [fill^="rgba(255,255,255"]{fill:rgba(19,35,61,.06)}
.light [stop-color="#fff"]{stop-color:#3B6EA8}
.light .ico,.light .si svg,.light .ic{filter:drop-shadow(0 0 .6px rgba(19,35,61,.55)) drop-shadow(0 1px 1.5px rgba(19,35,61,.3))}
.light [fill="#F4F7FB"]{fill:#EEF2F8}.light [fill="#C7D1DD"]{fill:#A3B0C1}.light [fill="#8E9AAB"]{fill:#77859A}
.light .crv,.light .bar,.light .rfill{filter:saturate(1.3) brightness(.85)}
.light .wl{stroke:rgba(19,35,61,.22)}
.light .star{background:#7C86B8}
.light .cel.moon{filter:drop-shadow(0 1px 4px rgba(19,35,61,.35))}
.light .flash{background:rgba(255,251,230,.9)}
.wwc{--surf-b:rgba(255,255,255,.09);--surf-sh:0 1px 2px rgba(0,0,0,.18),0 4px 12px rgba(0,0,0,.12)}
.wwc.light{--surf-b:rgba(19,35,61,.07);--surf-sh:0 1px 2px rgba(19,35,61,.08),0 3px 10px rgba(19,35,61,.06)}
.solid .chip,.solid .tabs,.solid .cstrip{background:var(--surf);-webkit-backdrop-filter:none;backdrop-filter:none;border-color:var(--surf-b);box-shadow:var(--surf-sh);text-shadow:none}
.solid .tabs{border:1px solid var(--surf-b)}
.solid .chip:active{background:var(--surf);filter:brightness(1.12)}
`;

let WWC_UID = 0;

class WeatherWowCard extends HTMLElement {
  constructor() {
    super();
    this._uid = ++WWC_UID;
    this._fc = { hourly: null, daily: null };
    this._page = 0;
    this._visible = true;
    this._parts = [];
  }

  static getStubConfig(hass) {
    const w = Object.keys(hass?.states || {}).find((e) => e.startsWith("weather."));
    return { entity: w || "weather.home" };
  }

  setConfig(config) {
    if (!config || !config.entity) throw new Error('Indica "entity" (por ejemplo weather.casa)');
    const prevEntity = this._config?.entity;
    this._config = { sun_entity: "sun.sun", layout: "auto", solid: true, show_tabs: true, animations: true, default_page: "now", autoplay: 0, ...config };
    if (prevEntity && prevEntity !== this._config.entity) { this._unsubscribe(); this._fc = { hourly: null, daily: null }; }
    this._sceneKey = null;
    this._mode = this._resolveMode();
    this._setStartPage();
    if (this.shadowRoot) this._build();
    if (this._hass) { this._subscribe(); this._update(true); }
  }

  set hass(hass) {
    const old = this._hass;
    this._hass = hass;
    if (!this.shadowRoot) this._build();
    this._subscribe();
    const e = this._config.entity, s = this._config.sun_entity;
    const ex = (id) => id && old?.states[id] !== hass.states[id];
    if (!old || ex(e) || ex(s) || ex(this._config.uv_entity) || ex(this._config.visibility_entity) || old.themes?.darkMode !== hass.themes?.darkMode) this._update();
  }

  // Preferencia de diseño para el dispositivo actual: "auto" o un diseño fijo
  get _pref() {
    const c = this._config || {}, dev = c.device || wwcDevice();
    const v = c[`layout_${dev}`] ?? c.layout ?? "auto";
    return LAYOUT_ROWS[v] ? v : "auto";
  }
  _resolveMode() {
    const p = this._pref;
    if (p !== "auto") return p;
    return this._hostH ? layoutForHeight(this._hostH) : "full";
  }
  _setStartPage() {
    const dp = this._config.default_page;
    this._page = this._mode === "full" ? ({ now: 0, hourly: 1, daily: 2 }[dp] ?? 0) : dp === "daily" ? 1 : 0;
  }
  _applyMode() {
    const m = this._resolveMode();
    if (m === this._mode) return;
    this._mode = m;
    this._setStartPage();
    if (this.shadowRoot) { this._build(); if (this._hass) this._update(true); }
  }
  get _compact() { return this._mode === "compact"; }
  get _large() { return this._mode === "large"; }
  get _rows() { return LAYOUT_ROWS[this._mode] || 3; }
  getCardSize() { return this._rows; }
  // Vista de secciones (HA 2024.11+): 12 columnas x 3 filas por defecto
  getGridOptions() {
    const p = this._pref;
    if (p === "auto") return { columns: 12, rows: 3, min_columns: 6, min_rows: 2, max_rows: 6 };
    const r = LAYOUT_ROWS[p];
    return { columns: 12, rows: r, min_columns: 6, min_rows: r };
  }
  // Compatibilidad con versiones anteriores de secciones
  getLayoutOptions() { const p = this._pref, r = p === "auto" ? 3 : LAYOUT_ROWS[p]; return { grid_columns: 4, grid_rows: r, grid_min_columns: 2, grid_min_rows: p === "auto" ? 2 : r }; }
  static getConfigElement() { return document.createElement("weather-wow-card-editor"); }

  connectedCallback() {
    if (this._hass) { this._subscribe(); this._update(true); }
    this._io = new IntersectionObserver((en) => { this._visible = en[0].isIntersecting; this._applyPause(); });
    // Alto real de la tarjeta y cambios de ventana: elige el diseño en modo automático
    this._hostRo = new ResizeObserver((en) => {
      const h = Math.round(en[0].contentRect.height);
      if (!h || h === this._hostH) return;
      this._hostH = h;
      this._applyMode();
    });
    this._hostRo.observe(this);
    this._onWin = () => { clearTimeout(this._winT); this._winT = setTimeout(() => this._applyMode(), 200); };
    window.addEventListener("resize", this._onWin);
    this._io.observe(this);
    this._onVis = () => this._applyPause();
    this._mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    this._onMq = () => this._update();
    this._mq?.addEventListener?.("change", this._onMq);
    document.addEventListener("visibilitychange", this._onVis);
    this._startAutoplay();
  }

  disconnectedCallback() {
    this._unsubscribe();
    this._io?.disconnect();
    this._hostRo?.disconnect();
    window.removeEventListener("resize", this._onWin);
    this._ro?.disconnect();
    document.removeEventListener("visibilitychange", this._onVis);
    this._mq?.removeEventListener?.("change", this._onMq);
    this._stopFx();
    clearTimeout(this._boltT);
    clearInterval(this._autoT);
    if (this._dlg) this._dlg.close(true);
  }

  /* ---------- Datos ---------- */
  _subscribe() {
    if (!this._hass || !this.isConnected || this._subs) return;
    const conn = this._hass.connection;
    if (!conn?.subscribeMessage) return;
    const entity = this._config.entity;
    this._subs = ["hourly", "daily"].map((t) =>
      conn.subscribeMessage((ev) => { this._fc[t] = ev.forecast || []; this._update(true); },
        { type: "weather/subscribe_forecast", forecast_type: t, entity_id: entity })
        .catch(() => { this._fc[t] = this._fc[t] || []; return null; })
    );
  }

  _unsubscribe() {
    if (!this._subs) return;
    this._subs.forEach((p) => Promise.resolve(p).then((u) => typeof u === "function" && u()).catch(() => {}));
    this._subs = null;
  }

  get _lang() { return this._hass?.locale?.language || this._hass?.language || "es"; }
  _fmt(v, d = 0) { if (v === null || v === undefined || isNaN(v)) return "–"; if (Math.abs(v) < 0.5 / Math.pow(10, d)) v = 0; return Number(v).toLocaleString(this._lang, { maximumFractionDigits: d, minimumFractionDigits: d }); }
  _time(d) { return new Date(d).toLocaleTimeString(this._lang, { hour: "2-digit", minute: "2-digit" }); }

  _sun() {
    const s = this._hass.states[this._config.sun_entity];
    if (!s) { const h = new Date().getHours(); return { night: h < 8 || h >= 19, elev: null, rise: null, set: null }; }
    return { night: s.state === "below_horizon", elev: num(s.attributes.elevation), rise: s.attributes.next_rising ? new Date(s.attributes.next_rising) : null, set: s.attributes.next_setting ? new Date(s.attributes.next_setting) : null };
  }

  _isNightAt(t, sun) {
    if (!sun.rise || !sun.set) { const h = new Date(t).getHours(); return h < 8 || h >= 19; }
    const x = new Date(t).getTime(), r = sun.rise.getTime(), s = sun.set.getTime(), D = 864e5;
    if (r < s) return x < r || (x >= s && x < r + D);
    return x >= s && x < r;
  }

  _windMs(v) {
    const u = (this._st?.attributes.wind_speed_unit || "km/h").toLowerCase();
    if (v === null) return null;
    if (u.includes("km")) return v / 3.6;
    if (u.includes("mph")) return v * 0.44704;
    if (u.includes("kn")) return v * 0.5144;
    return v;
  }

  _apparent(t, rh, wsMs) {
    if (t === null) return null;
    if (rh === null) rh = 60;
    if (wsMs === null) wsMs = 0;
    const e = (rh / 100) * 6.105 * Math.exp((17.27 * t) / (237.7 + t));
    return t + 0.33 * e - 0.7 * wsMs - 4.0;
  }

  /* ---------- Construccion ---------- */
  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const tabs = this._config?.show_tabs === false ? " notabs" : "";
    const compact = this._compact;
    this._chipsHtml = null; this._fcKey = null; this._initScrolled = false; this._sceneKey = null;
    const fg = compact ? `
    <div class="fg cfg">
      <div class="chead"><div class="title"></div><div class="chips minis"></div></div>
      <div class="cbody">
        <div class="cmain">
          <div class="temp"><span class="ti">–</span><span class="td"></span><span class="tu">°</span></div>
          <div class="cond"></div>
          <div class="cline"><span class="lo"></span><span class="sep">/</span><span class="hi"></span><span class="sub"></span></div>
        </div>
        <div class="cstrip">
          <div class="pages"><section class="sp"><div class="hstrip"></div></section><section class="sp"><div class="dstrip"></div></section></div>
          <div class="dots"><i></i><i></i></div>
        </div>
      </div>
    </div>` : this._large ? `
    <div class="fg lfg">
      <div class="head"><div class="title"></div>
        <div class="tabs" role="tablist"><button data-p="0" role="tab">Horas</button><button data-p="1" role="tab">Semana</button></div>
      </div>
      <section class="now lnow anim">
        <div class="main">
          <div class="temp"><span class="ti">–</span><span class="td"></span><span class="tu">°</span></div>
          <div class="cond"></div><div class="sub"></div>
          <div class="range"><span class="lo"></span><div class="rbar"><i class="rfill"></i><b class="rdot"></b></div><span class="hi"></span></div>
        </div>
        <div class="chips"></div>
      </section>
      <div class="pages lpages">
        <section class="page hourly"><svg class="chart hsvg"></svg></section>
        <section class="page daily"><svg class="chart dsvg"></svg></section>
      </div>
    </div>` : `
    <div class="fg">
      <div class="head"><div class="title"></div>
        <div class="tabs" role="tablist"><button data-p="0" role="tab">Ahora</button><button data-p="1" role="tab">Horas</button><button data-p="2" role="tab">Semana</button></div>
      </div>
      <div class="pages">
        <section class="page now">
          <div class="main">
            <div class="temp"><span class="ti">–</span><span class="td"></span><span class="tu">°</span></div>
            <div class="cond"></div><div class="sub"></div>
            <div class="range"><span class="lo"></span><div class="rbar"><i class="rfill"></i><b class="rdot"></b></div><span class="hi"></span></div>
          </div>
          <div class="chips"></div>
        </section>
        <section class="page hourly"><svg class="chart hsvg"></svg></section>
        <section class="page daily"><svg class="chart dsvg"></svg></section>
      </div>
    </div>`;
    this.shadowRoot.innerHTML = `<style>${CSS}</style>
<ha-card>
  <div class="wwc${tabs}">
    <div class="bg">
      <div class="sky"></div><div class="glow"></div><div class="stars"></div><div class="cel"></div>
      <div class="clouds"></div><div class="fog"></div><div class="wind"></div>
      <canvas class="fx"></canvas><div class="flash"></div><div class="shade"></div>
    </div>${fg}
  </div>
</ha-card>`;
    if (compact) {
      this.shadowRoot.querySelector(".wwc").classList.add("compact");
      this.shadowRoot.querySelector("ha-card").style.minHeight = "112px";
    }
    if (this._large) {
      this.shadowRoot.querySelector(".wwc").classList.add("large");
      this.shadowRoot.querySelector("ha-card").style.minHeight = "240px";
    }
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._el = {
      wwc: $(".wwc"), sky: $(".sky"), glow: $(".glow"), stars: $(".stars"), cel: $(".cel"), clouds: $(".clouds"),
      fog: $(".fog"), wind: $(".wind"), fx: $("canvas.fx"), flash: $(".flash"), title: $(".title"),
      pages: $(".pages"), tabs: [...this.shadowRoot.querySelectorAll(".tabs button")],
      ti: $(".ti"), td: $(".td"), cond: $(".cond"), sub: $(".sub"), lo: $(".lo"), hi: $(".hi"),
      rfill: $(".rfill"), rdot: $(".rdot"), chips: $(".chips"), now: $(".now"),
      hsvg: $(".hsvg"), dsvg: $(".dsvg"), pageEls: compact ? [$(".cfg")] : [...this.shadowRoot.querySelectorAll(".page")],
      hstrip: $(".hstrip"), dstrip: $(".dstrip"), dots: [...this.shadowRoot.querySelectorAll(".dots i")],
    };
    this._el.tabs.forEach((b) => b.addEventListener("click", (ev) => { ev.stopPropagation(); this._goto(+b.dataset.p, true); this._startAutoplay(); }));
    this._el.pages.addEventListener("scroll", () => {
      clearTimeout(this._scT);
      this._scT = setTimeout(() => {
        const w = this._el.pages.clientWidth || 1;
        const i = Math.round(this._el.pages.scrollLeft / w);
        if (i !== this._page) { this._page = i; this._markTabs(); this._animatePage(i); }
      }, 90);
    }, { passive: true });
    const tapTargets = this._large ? [...this._el.pageEls, this._el.now] : this._el.pageEls;
    tapTargets.forEach((pg) => pg.addEventListener("click", (ev) => {
      const ta = this._config.tap_action || "fullscreen";
      if (ta === "none") return;
      if (ta === "more-info") {
        this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: this._config.entity } }));
        return;
      }
      const chip = ev.target.closest && ev.target.closest(".chip");
      const k = chip ? chip.dataset.k : ev.target.closest && ev.target.closest(".sub") ? "sensacion" : "general";
      this._openDialog(k);
    }));
    this._ro?.disconnect();
    this._ro = new ResizeObserver(() => {
      const r = this._el.wwc.getBoundingClientRect();
      if (!r.width) return;
      this._sizeCanvas();
      this._renderHourly(false);
      this._renderDaily(false);
      this._renderStrip();
      this._el.pages.scrollLeft = this._page * this._el.pages.clientWidth;
    });
    this._ro.observe(this._el.wwc);
    this._markTabs();
    this._first = true;
  }

  _markTabs() {
    this._el.tabs.forEach((b, i) => { b.classList.toggle("on", i === this._page); b.setAttribute("aria-selected", i === this._page); });
    (this._el.dots || []).forEach((d, i) => d.classList.toggle("on", i === this._page));
  }

  _goto(i, smooth) {
    this._page = i;
    this._markTabs();
    this._el.pages.scrollTo({ left: i * this._el.pages.clientWidth, behavior: smooth ? "smooth" : "auto" });
    this._animatePage(i);
  }

  _animatePage(i) {
    const p = this._el.pageEls[i];
    if (!p || this._config.animations === false) return;
    p.classList.remove("anim"); void p.offsetWidth; p.classList.add("anim");
  }

  _startAutoplay() {
    clearInterval(this._autoT);
    const s = Number(this._config?.autoplay) || 0;
    if (s > 0) this._autoT = setInterval(() => { if (this._visible && !document.hidden && !this._dlg) this._goto((this._page + 1) % (this._compact || this._large ? 2 : 3), true); }, s * 1000);
  }

  _applyPause() {
    const paused = !this._visible || document.hidden || !!this._dlg;
    this._el?.wwc.classList.toggle("paused", paused);
    if (paused) this._stopFx(); else if (this._fxKind) this._startFx();
  }

  /* ---------- Actualizacion ---------- */
  _update(force) {
    if (!this._hass || !this._el) return;
    const st = this._hass.states[this._config.entity];
    this._st = st;
    if (!st) { this._el.title.textContent = `Entidad no encontrada: ${this._config.entity}`; return; }
    const a = st.attributes, sun = this._sun();
    const cond = st.state;
    const night = cond === "clear-night" || sun.night;
    const twilight = !night && sun.elev !== null && sun.elev < 7 && (cond === "sunny" || cond === "partlycloudy");
    const t = num(a.temperature), rh = num(a.humidity), ws = num(a.wind_speed), wb = num(a.wind_bearing);
    const dew = num(a.dew_point);
    const uv = num(this._config.uv_entity ? this._hass.states[this._config.uv_entity]?.state : a.uv_index);
    const hourly = (this._fc.hourly || []).filter((f) => new Date(f.datetime).getTime() > Date.now() - 45 * 60e3);
    const daily = this._fc.daily || [];

    // Riesgo de niebla: diferencia temperatura - punto de rocio, humedad y viento
    const spread = t !== null && dew !== null ? t - dew : null;
    const wsKmh = ws === null ? 0 : this._windMs(ws) * 3.6;
    let fogLvl = 0;
    if (cond === "fog") fogLvl = 3;
    else if (spread !== null) fogLvl = spread <= 1.2 && wsKmh < 12 ? 2 : spread <= 2.5 && (rh ?? 0) >= 85 ? 1 : 0;
    const visEnt = this._config.visibility_entity && this._hass.states[this._config.visibility_entity];

    // Escena de fondo
    const kind = KIND[cond] || "cloudy";
    const cover = num(a.cloud_coverage) ?? DEFAULT_COVER[kind];
    const windy = kind === "wind" || wsKmh >= 35;
    const light = !this._isDark();
    this._light = light;
    this._el.wwc.classList.toggle("light", light);
    this._el.wwc.classList.toggle("solid", this._config.solid !== false);
    const sceneKey = [kind, night, twilight, Math.round(cover / 20), fogLvl >= 2, windy, light].join("|");
    if (sceneKey !== this._sceneKey) { this._sceneKey = sceneKey; this._buildScene(kind, night, twilight, cover, fogLvl >= 2, windy, wsKmh); }

    // Cabecera
    const name = this._config.name ?? "Tiempo";
    const now = new Date();
    const dstr = now.toLocaleDateString(this._lang, { weekday: "long", day: "numeric" });
    this._el.title.innerHTML = "";
    this._el.title.append(document.createTextNode(name));
    const sm = document.createElement("small"); sm.textContent = dstr; this._el.title.append(sm);

    // Temperatura principal
    if (t !== null) {
      const neg = t < 0, abs = Math.abs(t);
      const ip = Math.floor(abs + 1e-9), dp = Math.round((abs - ip) * 10) % 10;
      const ipFix = Math.round((abs - ip) * 10) === 10 ? ip + 1 : ip;
      const dec = (0.5).toLocaleString(this._lang).charAt(1) || ",";
      const target = (neg ? -1 : 1) * ipFix;
      this._el.td.textContent = dp ? `${dec}${dp}` : "";
      if (this._first && this._config.animations !== false) this._countUp(target);
      else this._el.ti.textContent = String(target);
    }
    this._first = false;

    const SHORT = { partlycloudy: "Algo nublado", "lightning-rainy": "Tormenta", lightning: "Tormenta", "windy-variant": "Viento y nubes" };
    this._el.cond.textContent = (this._compact && SHORT[cond]) || (this._hass.formatEntityState && this._hass.formatEntityState(st)) || COND_ES[cond] || cond;
    const at = this._apparent(t, rh, this._windMs(ws));
    this._el.sub.textContent = at !== null ? `${this._compact ? "Sens." : "Sensación"} ${this._fmt(at)}°` : "";

    // Rango del dia (min/max) sobre la escala de la semana
    const today = daily[0];
    const hi = num(today?.temperature), lo = num(today?.templow);
    if (hi !== null) {
      const lo2 = lo ?? Math.min(...hourly.slice(0, 24).map((h) => num(h.temperature)).filter((v) => v !== null), t ?? hi);
      const wk = daily.slice(0, 7);
      const wMin = Math.min(lo2, ...wk.map((d) => num(d.templow) ?? num(d.temperature)).filter((v) => v !== null));
      const wMax = Math.max(hi, ...wk.map((d) => num(d.temperature)).filter((v) => v !== null));
      const span = Math.max(1, wMax - wMin);
      const l = ((lo2 - wMin) / span) * 100, w = ((hi - lo2) / span) * 100;
      this._el.lo.textContent = `${this._fmt(lo2)}°`;
      this._el.hi.textContent = `${this._fmt(hi)}°`;
      if (this._el.rfill) {
        this._el.rfill.style.left = `${l}%`;
        this._el.rfill.style.width = `${Math.max(w, 4)}%`;
        this._el.rfill.style.background = `linear-gradient(90deg,${tempColor(lo2)},${tempColor(hi)})`;
        const cur = t === null ? (lo2 + hi) / 2 : t;
        this._el.rdot.style.left = `${clamp(((cur - wMin) / span) * 100, 0, 100)}%`;
        this._el.rdot.style.display = "";
      }
    } else {
      this._el.lo.textContent = ""; this._el.hi.textContent = "";
      if (this._el.rdot) this._el.rdot.style.display = "none";
    }

    // Chips
    const chips = [];
    const card = wb === null ? "" : CARD16[Math.round(wb / 22.5) % 16];
    const gust = num(a.wind_gust_speed);
    chips.push({ k: "viento", ic: IC.wind(wb === null ? 0 : (wb + 180) % 360), l: `Viento ${card}`, v: ws === null ? "–" : `${this._fmt(ws)} ${a.wind_speed_unit || "km/h"}`, title: gust ? `Rachas ${this._fmt(gust)}` : "" });
    chips.push({ k: "humedad", ic: IC.humidity(rh), l: "Humedad", title: dew !== null ? `Punto de rocío ${this._fmt(dew)}°` : "", v: rh === null ? "–" : `${this._fmt(rh)} %` });
    const uvl = UV_LEVELS.find((x) => (uv ?? 0) < x[0]) || UV_LEVELS[4];
    chips.push({ k: "uv", ic: IC.uv(uv, uvl[2]), l: `UV · ${uvl[1]}`, v: uv === null ? "–" : this._fmt(uv) });
    // Lluvia proxima
    const rain = this._rainInfo(hourly, cond);
    chips.push({ k: "lluvia", ic: IC.rain, l: rain.l, v: rain.v, title: rain.title });
    // Niebla / visibilidad
    if (visEnt) {
      chips.push({ k: "niebla", ic: IC.fog(0.9), l: "Visibilidad", v: `${this._fmt(num(visEnt.state), 1)} ${visEnt.attributes.unit_of_measurement || "km"}` });
    } else {
      chips.push({ k: "niebla", ic: IC.fog([0.45, 0.7, 0.9, 1][fogLvl]), l: "Niebla", v: ["Baja", "Media", "Alta", "Ahora"][fogLvl] });
    }
    // Sol
    if (sun.rise && sun.set) {
      const up = sun.rise < sun.set;
      chips.push({ k: "sol", ic: IC.sunrise(up), l: up ? "Amanecer" : "Ocaso", v: this._time(up ? sun.rise : sun.set) });
    } else if (num(a.pressure) !== null) {
      chips.push({ k: "presion", ic: IC.pressure, l: "Presión", v: `${this._fmt(num(a.pressure))} ${a.pressure_unit || "hPa"}` });
    }
    const html = this._compact
      ? ["viento", fogLvl >= 2 ? "niebla" : "humedad", "lluvia"].map((k) => chips.find((c) => c.k === k)).filter(Boolean)
          .map((c) => `<span class="chip mini" data-k="${c.k}"${c.title ? ` title="${c.title}"` : ""}>${c.ic}${c.v}</span>`).join("")
      : chips.map((c, i) => `<div class="chip" data-k="${c.k}" style="animation-delay:${0.08 * i + 0.1}s"${c.title ? ` title="${c.title}"` : ""}><div class="l">${c.ic}<span>${c.l}</span></div><div class="v">${c.v}</div></div>`).join("");
    if (html !== this._chipsHtml) { this._chipsHtml = html; this._el.chips.innerHTML = html; }

    this._sun_ = sun;
    this._hourly = hourly;
    this._daily = daily;
    this._curT = t;
    const fcKey = JSON.stringify([hourly.slice(0, 12).map((h) => [h.datetime, h.temperature, h.condition, h.precipitation]), daily.slice(0, 7).map((d) => [d.datetime, d.temperature, d.templow, d.condition]), t]);
    if (force || fcKey !== this._fcKey) {
      this._fcKey = fcKey;
      this._renderHourly(false);
      this._renderDaily(false);
      this._renderStrip();
      if (!this._initScrolled) {
        this._initScrolled = true;
        requestAnimationFrame(() => { this._el.pages.scrollLeft = this._page * this._el.pages.clientWidth; this._animatePage(this._page); });
      }
    }
    if (this._dlg) this._dlg.refresh();
  }

  _model() {
    const st = this._st, a = st.attributes;
    return {
      card: this, hass: this._hass, config: this._config, st, a, cond: st.state, sun: this._sun(),
      hourly: this._hourly || [], daily: this._daily || [], t: num(a.temperature), lang: this._lang,
      fmt: (v, d) => this._fmt(v, d), time: (d) => this._time(d), wd: (d) => this._wd(d),
      windMs: (v) => this._windMs(v), apparent: (t, rh, w) => this._apparent(t, rh, w),
      isNightAt: (t, sun) => this._isNightAt(t, sun), scene: this._scene || {},
      fxKind: this._fxKind, fxWind: this._fxWind, light: !!this._light,
    };
  }

  _openDialog(k) {
    if (!this._st) return;
    if (this._dlg) { this._dlg.show(k); return; }
    const d = document.createElement("weather-wow-dialog");
    this._dlg = d;
    d.addEventListener("wwc-closed", () => { this._dlg = null; this._applyPause(); });
    document.body.appendChild(d);
    this._stopFx();
    d.open(this, k, this.shadowRoot.querySelector("ha-card").getBoundingClientRect());
  }

  _rainInfo(hourly, cond) {
    const wet = ["rainy", "pouring", "lightning-rainy", "snowy", "snowy-rainy", "hail"];
    const isSnow = (c) => c === "snowy" || c === "snowy-rainy";
    if (wet.includes(cond)) return { l: isSnow(cond) ? "Nieve" : "Lluvia", v: "Ahora" };
    const h = hourly.slice(0, 12);
    const idx = h.findIndex((f) => (num(f.precipitation) ?? 0) >= 0.1 || (num(f.precipitation_probability) ?? 0) >= 50 || wet.includes(f.condition));
    if (idx === -1) {
      return { l: "Lluvia 12 h", v: "No" };
    }
    const f = h[idx];
    const word = isSnow(f.condition) ? "Nieve" : "Lluvia";
    if (idx === 0 && new Date(f.datetime).getTime() <= Date.now()) return { l: word, v: "Ahora" };
    const tot = h.reduce((s, x) => s + (num(x.precipitation) ?? 0), 0);
    return { l: word, v: this._time(f.datetime), title: tot >= 0.1 ? `${this._fmt(tot, 1)} mm en 12 h` : "" };
  }

  _countUp(target) {
    const el = this._el.ti, t0 = performance.now(), dur = 1100, from = target - Math.min(Math.abs(target), 15) * Math.sign(target || 1);
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = String(Math.round(from + (target - from) * e));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ---------- Escena ---------- */
  // Tema: auto sigue a Home Assistant (y si no lo indica, al sistema)
  _isDark() {
    const t = this._config?.theme || "auto";
    if (t === "dark") return true;
    if (t === "light") return false;
    const d = this._hass?.themes?.darkMode;
    if (typeof d === "boolean") return d;
    return !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
  }

  _buildScene(kind, night, twilight, cover, fog, windy, wsKmh) {
    const e = this._el, L = this._light;
    const [c1, c2] = twilight ? (L ? TWILIGHT_L : TWILIGHT) : (L ? SKY_L : SKY)[kind][night ? "n" : "d"];
    e.sky.style.background = `linear-gradient(160deg,${c1} 0%,${c2} 100%)`;
    e.wwc.style.setProperty("--surf", surfaceColor(c1, c2, L));
    this.shadowRoot.querySelector("ha-card").style.background = c1;

    // Sol / luna y resplandor
    const celestialVisible = kind === "clear" || kind === "partly" || kind === "wind" || (kind === "cloudy" && cover < 80);
    e.cel.className = "cel";
    e.cel.innerHTML = "";
    e.glow.style.background = "none";
    if (celestialVisible) {
      if (night) {
        e.cel.classList.add("moon");
        e.cel.innerHTML = `<svg viewBox="0 0 32 32">${moonSvg()}<circle cx="11" cy="14" r="1.3" fill="#D5DCEA"/><circle cx="14" cy="20" r="1.8" fill="#D5DCEA"/><circle cx="9" cy="19.5" r=".9" fill="#D5DCEA"/></svg>`;
        e.glow.style.background = "radial-gradient(circle at 86% 26%,rgba(200,215,255,.28),transparent 38%)";
      } else {
        e.cel.classList.add("sun");
        let rays = "";
        for (let i = 0; i < 12; i++) rays += `<path d="M50 4 L53 20 L47 20Z" fill="rgba(255,236,170,.55)" transform="rotate(${i * 30} 50 50)"/>`;
        e.cel.innerHTML = `<svg viewBox="0 0 100 100"><circle class="halo" cx="50" cy="50" r="34" fill="rgba(255,226,140,.22)"/><g class="rays" style="transform-origin:50px 50px">${rays}</g><circle cx="50" cy="50" r="22" fill="${twilight ? "#FFB86B" : "#FFD25A"}"/><circle cx="50" cy="50" r="22" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.5"/></svg>`;
        e.glow.style.background = twilight
          ? "radial-gradient(circle at 82% 6%,rgba(255,170,90,.6),transparent 55%)"
          : "radial-gradient(circle at 84% 4%,rgba(255,232,150,.55),transparent 50%)";
      }
    }

    // Estrellas
    let stars = "";
    if (night && (kind === "clear" || kind === "partly" || kind === "wind")) {
      for (let i = 0; i < 26; i++) {
        const s = Math.random() * 1.6 + 0.8;
        stars += `<i class="star" style="left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 75).toFixed(1)}%;width:${s.toFixed(1)}px;height:${s.toFixed(1)}px;animation-delay:${(-Math.random() * 3).toFixed(2)}s;animation-duration:${(2 + Math.random() * 3).toFixed(1)}s"></i>`;
      }
    }
    e.stars.innerHTML = stars;

    // Nubes
    const n = cover < 12 ? 0 : cover < 35 ? 2 : cover < 60 ? 3 : cover < 85 ? 4 : 5;
    const heavy = ["cloudy", "rain", "pour", "storm", "sleet", "hail", "snow", "fog"].includes(kind);
    const col = L ? (heavy ? (kind === "pour" || kind === "storm" ? "#9AA5B4" : "#B7C1CE") : "#FFFFFF")
      : night ? (heavy ? "#2E3748" : "#4A5878") : heavy ? (kind === "pour" || kind === "storm" ? "#4E5868" : "#8E9AAA") : "#FFFFFF";
    const col2 = L ? (heavy ? "#D3DAE3" : "#FFFFFF") : night ? "#3A4560" : heavy ? "#A9B4C2" : "#FFFFFF";
    let clouds = "";
    for (let i = 0; i < n; i++) {
      const w = 30 + Math.random() * 30, top = -14 + Math.random() * 38, dur = 70 + Math.random() * 60;
      const op = L ? 0.5 + Math.random() * 0.3 : heavy ? 0.3 + Math.random() * 0.25 : 0.35 + Math.random() * 0.3;
      clouds += `<div class="cl" style="top:${top.toFixed(1)}%;width:${w.toFixed(1)}%;opacity:${op.toFixed(2)};animation-duration:${dur.toFixed(0)}s;animation-delay:${(-Math.random() * dur).toFixed(1)}s;color:${i % 2 ? col2 : col}"><svg viewBox="0 0 200 100"><g fill="currentColor"><circle cx="60" cy="62" r="30"/><circle cx="102" cy="44" r="40"/><circle cx="146" cy="62" r="28"/><rect x="60" y="62" width="86" height="30" rx="4"/></g></svg></div>`;
    }
    e.clouds.innerHTML = clouds;

    // Niebla
    e.fog.innerHTML = fog
      ? [22, 48, 72].map((tp, i) => `<div class="fb" style="top:${tp}%;animation-duration:${18 + i * 6}s;animation-delay:${-i * 5}s;opacity:${0.75 - i * 0.12}"></div>`).join("")
      : "";

    // Viento
    if (windy) {
      const paths = [40, 85, 130, 160].map((y, i) => `<path class="wl" style="animation-duration:${(3.2 - Math.min(1.5, wsKmh / 40) + i * 0.4).toFixed(1)}s;animation-delay:${-i * 0.9}s" d="M-20 ${y} C 80 ${y - 18}, 160 ${y + 18}, 260 ${y} S 380 ${y - 12}, 440 ${y}"/>`).join("");
      e.wind.innerHTML = `<svg viewBox="0 0 400 200" preserveAspectRatio="none">${paths}</svg>`;
    } else e.wind.innerHTML = "";

    // Particulas (lluvia, nieve, granizo) y rayos
    this._scene = { kind, night, twilight, storm: kind === "storm" };
    const fx = { rain: "rain", pour: "pour", storm: "pour", snow: "snow", sleet: "sleet", hail: "hail" }[kind] || null;
    this._fxKind = this._config.animations === false ? null : fx;
    this._fxWind = clamp(wsKmh / 60, 0.05, 0.6);
    this._stopFx();
    this._particles = null;
    if (this._fxKind) { this._sizeCanvas(); this._startFx(); }
    else { const ctx = e.fx.getContext("2d"); ctx && ctx.clearRect(0, 0, e.fx.width, e.fx.height); }

    clearTimeout(this._boltT);
    if (kind === "storm" && this._config.animations !== false) this._scheduleBolt();
  }

  _scheduleBolt() {
    this._boltT = setTimeout(() => {
      if (this._visible && !document.hidden) {
        const f = this._el.flash;
        const x = 15 + Math.random() * 70;
        f.innerHTML = `<svg viewBox="0 0 40 120" style="left:${x}%"><path d="M22 0 L10 52 L20 52 L8 120 L32 40 L21 40 L30 0Z" fill="#fff" opacity=".9"/></svg>`;
        f.classList.remove("go"); void f.offsetWidth; f.classList.add("go");
      }
      this._scheduleBolt();
    }, 3500 + Math.random() * 7000);
  }

  _sizeCanvas() {
    const c = this._el?.fx;
    if (!c) return;
    const r = c.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!r.width) return;
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; this._particles = null; }
    this._dpr = dpr;
  }

  _initParticles() {
    const c = this._el.fx, W = c.width, H = c.height, d = this._dpr || 1, k = this._fxKind;
    const area = (W * H) / (d * d) / 60000;
    const count = Math.round(({ rain: 70, pour: 150, snow: 60, sleet: 80, hail: 50 }[k] || 0) * clamp(area, 0.6, 2.2));
    const ps = [];
    for (let i = 0; i < count; i++) {
      const snow = k === "snow" || (k === "sleet" && i % 2 === 0);
      const hail = k === "hail";
      ps.push({
        x: Math.random() * W, y: Math.random() * H,
        type: snow ? "s" : hail ? "h" : "r",
        v: (snow ? 0.5 + Math.random() * 0.8 : hail ? 7 + Math.random() * 4 : (k === "pour" ? 11 : 8) + Math.random() * 5) * d,
        len: (10 + Math.random() * (k === "pour" ? 14 : 9)) * d,
        r: (snow ? 1 + Math.random() * 2.2 : 1.4 + Math.random() * 1.3) * d,
        a: 0.25 + Math.random() * 0.5, ph: Math.random() * 6.28,
      });
    }
    this._particles = ps;
  }

  _startFx() {
    if (!this._fxKind || this._raf || !this._visible || document.hidden) return;
    const c = this._el.fx, ctx = c.getContext("2d");
    let last = performance.now();
    const loop = (now) => {
      this._raf = requestAnimationFrame(loop);
      const dt = Math.min(3, (now - last) / 16.7); last = now;
      if (!this._particles) this._initParticles();
      const W = c.width, H = c.height, wind = this._fxWind, d = this._dpr || 1;
      ctx.clearRect(0, 0, W, H);
      ctx.lineCap = "round";
      for (const p of this._particles) {
        if (p.type === "r") {
          p.y += p.v * dt; p.x += p.v * wind * dt;
          ctx.strokeStyle = this._light ? `rgba(62,98,145,${p.a + 0.1})` : `rgba(205,228,255,${p.a})`; ctx.lineWidth = 1.2 * d;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.len * wind, p.y - p.len); ctx.stroke();
          if (p.y > H + p.len) { p.y = -Math.random() * 40; p.x = Math.random() * (W + 80) - 80; }
        } else if (p.type === "s") {
          p.ph += 0.02 * dt; p.y += p.v * dt; p.x += (Math.sin(p.ph) * 0.6 + wind * 1.5) * d * dt;
          ctx.fillStyle = this._light ? `rgba(128,150,182,${p.a + 0.3})` : `rgba(255,255,255,${p.a + 0.25})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
          if (p.y > H + 5) { p.y = -5; p.x = Math.random() * W; }
          if (p.x > W + 5) p.x = -5;
        } else {
          p.y += p.v * dt; p.x += p.v * wind * 0.5 * dt;
          ctx.fillStyle = this._light ? `rgba(120,142,175,${p.a + 0.3})` : `rgba(240,248,255,${p.a + 0.3})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
          if (p.y > H + 5) { p.y = -5; p.x = Math.random() * W; }
        }
      }
    };
    this._raf = requestAnimationFrame(loop);
  }

  _stopFx() { if (this._raf) cancelAnimationFrame(this._raf); this._raf = null; }

  /* ---------- Graficos ---------- */
  _box(svg) {
    const p = svg.parentElement, cs = getComputedStyle(p);
    const W = p.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const H = p.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    return { W: Math.max(0, W), H: Math.max(0, H) };
  }

  _smooth(pts) {
    if (pts.length < 2) return "";
    let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
      const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
      d += ` C${c1x.toFixed(1)} ${c1y.toFixed(1)},${c2x.toFixed(1)} ${c2y.toFixed(1)},${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
    }
    return d;
  }

  _empty(svg, W, H, msg) {
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" class="t-time">${msg}</text>`;
  }

  _renderHourly() {
    const svg = this._el?.hsvg;
    if (!svg) return;
    const { W, H } = this._box(svg);
    if (W < 50 || H < 60) return;
    const hourly = this._hourly || [];
    if (!hourly.length) return this._empty(svg, W, H, this._fc.hourly ? "Sin previsión por horas" : "Cargando previsión…");
    const n = clamp(Math.floor(W / 44), 4, Math.min(12, hourly.length));
    const hrs = hourly.slice(0, n);
    const cw = W / n, sun = this._sun_ || this._sun();
    const iconS = clamp(Math.min(cw * 0.62, H * 0.17), H < 120 ? 16 : 18, 30);
    const small = H < 120;
    const iconY = 14, curveTop = iconY + iconS + (small ? 15 : 18);
    const temps = hrs.map((h) => num(h.temperature) ?? 0);
    const pp = hrs.map((h) => num(h.precipitation) ?? 0);
    const prob = hrs.map((h) => num(h.precipitation_probability));
    const anyP = pp.some((v) => v >= 0.1) || prob.some((v) => v !== null && v >= 20);
    const curveBot = H - (anyP ? (small ? 24 : 32) : 8);
    let tmin = Math.min(...temps), tmax = Math.max(...temps);
    if (tmax - tmin < 3) { const m = (tmax + tmin) / 2; tmin = m - 1.5; tmax = m + 1.5; }
    const y = (t) => curveBot - ((t - tmin) / (tmax - tmin)) * (curveBot - curveTop);
    const pts = temps.map((t, i) => [cw * (i + 0.5), y(t)]);
    const line = this._smooth(pts);
    const area = `${line} L${pts[pts.length - 1][0].toFixed(1)} ${curveBot + 6} L${pts[0][0].toFixed(1)} ${curveBot + 6}Z`;
    const id = `w${this._uid}`;
    const stops = temps.map((t, i) => `<stop offset="${n > 1 ? (i / (n - 1)).toFixed(3) : 0}" stop-color="${tempColor(t)}"/>`).join("");
    let s = `<defs><linearGradient id="${id}s" gradientUnits="userSpaceOnUse" x1="${pts[0][0]}" x2="${pts[pts.length - 1][0]}" y1="0" y2="0">${stops}</linearGradient>
      <linearGradient id="${id}a" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>`;
    s += `<rect x="2" y="0" width="${(cw - 4).toFixed(1)}" height="${H}" rx="10" fill="rgba(255,255,255,.12)"/>`;
    s += `<path class="area" d="${area}" fill="url(#${id}a)"/>`;
    s += `<path class="crv" d="${line}" pathLength="1" stroke-dasharray="1" fill="none" stroke="url(#${id}s)" stroke-width="3" stroke-linecap="round"/>`;
    hrs.forEach((h, i) => {
      const cx = cw * (i + 0.5), dt = new Date(h.datetime), hh = dt.getHours();
      const lbl = i === 0 ? "Ahora" : hh === 0 ? this._wd(dt) : `${hh}h`;
      const night = this._isNightAt(dt, sun);
      const dl = `style="animation-delay:${(0.15 + i * 0.06).toFixed(2)}s"`;
      s += `<text x="${cx}" y="10" text-anchor="middle" class="t-time" ${i === 0 ? 'style="opacity:1;font-weight:600"' : ""}>${lbl}</text>`;
      s += `<svg class="ico" ${dl} x="${(cx - iconS / 2).toFixed(1)}" y="${iconY}" width="${iconS.toFixed(1)}" height="${iconS.toFixed(1)}" viewBox="0 0 32 32" overflow="visible">${wIcon(h.condition, night)}</svg>`;
      s += `<circle class="pt" ${dl} cx="${cx.toFixed(1)}" cy="${pts[i][1].toFixed(1)}" r="3" fill="#fff"/>`;
      s += `<text class="t-temp lab" ${dl} x="${cx.toFixed(1)}" y="${(pts[i][1] - 8).toFixed(1)}" text-anchor="middle">${this._fmt(temps[i])}°</text>`;
      if (anyP) {
        const v = pp[i], pr = prob[i];
        const bmax = small ? 7 : 12, bh = v > 0 ? clamp((v / 3) * bmax, 2, bmax) : 0;
        if (bh) s += `<rect class="pbar" ${dl} x="${(cx - 5).toFixed(1)}" y="${(H - 13 - bh).toFixed(1)}" width="10" height="${bh.toFixed(1)}" rx="2" fill="#7CC0FF" opacity=".9"/>`;
        const txt = pr !== null ? `${Math.round(pr)}%` : v >= 0.1 ? this._fmt(v, 1) : "";
        if (txt) s += `<text class="t-pp" x="${cx.toFixed(1)}" y="${H - 1}" text-anchor="middle">${txt}</text>`;
      }
    });
    svg.setAttribute("viewBox", `0 0 ${W.toFixed(1)} ${H.toFixed(1)}`);
    svg.innerHTML = s;
  }

  _renderStrip() {
    const hs = this._el?.hstrip, ds = this._el?.dstrip;
    if (!hs || !ds) return;
    const w = hs.parentElement.clientWidth;
    if (!w) return;
    const n = clamp(Math.floor(w / 44), 3, 9), sun = this._sun_ || this._sun();
    const hrs = (this._hourly || []).slice(0, n);
    hs.innerHTML = hrs.length ? hrs.map((h, i) => {
      const dt = new Date(h.datetime), hh = dt.getHours();
      return `<div class="si${i === 0 ? " now" : ""}" style="animation-delay:${(i * 0.05).toFixed(2)}s"><span class="st">${i === 0 ? "Ahora" : hh === 0 ? this._wd(dt) : `${hh}h`}</span><svg viewBox="0 0 32 32" overflow="visible">${wIcon(h.condition, this._isNightAt(dt, sun))}</svg><b>${this._fmt(num(h.temperature))}°</b></div>`;
    }).join("") : `<span class="st">${this._fc.hourly ? "Sin previsión" : "Cargando…"}</span>`;
    const days = (this._daily || []).slice(0, n);
    ds.innerHTML = days.length ? days.map((d, i) => `<div class="si${i === 0 ? " now" : ""}" style="animation-delay:${(i * 0.05).toFixed(2)}s"><span class="st">${i === 0 ? "Hoy" : this._wd(d.datetime)}</span><svg viewBox="0 0 32 32" overflow="visible">${wIcon(d.condition, false)}</svg><b>${this._fmt(num(d.temperature))}°</b><span class="slo">${this._fmt(num(d.templow))}°</span></div>`).join("") : "";
  }

  _wd(d) {
    const s = new Date(d).toLocaleDateString(this._lang, { weekday: "short" }).replace(".", "");
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  _renderDaily() {
    const svg = this._el?.dsvg;
    if (!svg) return;
    const { W, H } = this._box(svg);
    if (W < 50 || H < 60) return;
    const daily = this._daily || [];
    if (!daily.length) return this._empty(svg, W, H, this._fc.daily ? "Sin previsión diaria" : "Cargando previsión…");
    const n = clamp(Math.floor(W / 42), 4, Math.min(7, daily.length));
    const days = daily.slice(0, n), cw = W / n;
    const iconS = clamp(Math.min(cw * 0.6, H * 0.17), H < 120 ? 16 : 18, 30), iconY = 14;
    const hi = days.map((d) => num(d.temperature) ?? 0);
    const lo = days.map((d, i) => num(d.templow) ?? hi[i]);
    const pp = days.map((d) => num(d.precipitation) ?? 0);
    const anyP = pp.some((v) => v >= 0.1);
    const barTop = iconY + iconS + 17, barBot = Math.max(barTop + 12, H - (anyP ? 30 : 17));
    let wMin = Math.min(...lo), wMax = Math.max(...hi);
    if (wMax - wMin < 4) { const m = (wMax + wMin) / 2; wMin = m - 2; wMax = m + 2; }
    const y = (t) => barBot - ((t - wMin) / (wMax - wMin)) * (barBot - barTop);
    const id = `w${this._uid}d`;
    let defs = "", s = "";
    s += `<rect x="2" y="0" width="${(cw - 4).toFixed(1)}" height="${H}" rx="10" fill="rgba(255,255,255,.12)"/>`;
    const todayStr = new Date().toDateString();
    days.forEach((d, i) => {
      const cx = cw * (i + 0.5), dt = new Date(d.datetime);
      const lbl = dt.toDateString() === todayStr || i === 0 ? "Hoy" : this._wd(dt);
      const y1 = y(hi[i]), y2 = Math.max(y(lo[i]), y1 + 6);
      const dl = (0.1 + i * 0.07).toFixed(2);
      defs += `<linearGradient id="${id}${i}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${tempColor(hi[i])}"/><stop offset="1" stop-color="${tempColor(lo[i])}"/></linearGradient>`;
      s += `<text x="${cx}" y="10" text-anchor="middle" class="t-time" ${i === 0 ? 'style="opacity:1;font-weight:600"' : ""}>${lbl}</text>`;
      s += `<svg class="ico" style="animation-delay:${dl}s" x="${(cx - iconS / 2).toFixed(1)}" y="${iconY}" width="${iconS.toFixed(1)}" height="${iconS.toFixed(1)}" viewBox="0 0 32 32" overflow="visible">${wIcon(d.condition, false)}</svg>`;
      s += `<rect x="${(cx - 4).toFixed(1)}" y="${barTop - 2}" width="8" height="${Math.max(0, barBot - barTop + 4).toFixed(1)}" rx="4" fill="rgba(255,255,255,.1)"/>`;
      s += `<rect class="bar" style="animation-delay:${dl}s" x="${(cx - 4).toFixed(1)}" y="${y1.toFixed(1)}" width="8" height="${(y2 - y1).toFixed(1)}" rx="4" fill="url(#${id}${i})"/>`;
      if (i === 0 && this._curT !== null && this._curT !== undefined) {
        const yc = clamp(y(this._curT), barTop, barBot);
        s += `<circle class="pt" style="animation-delay:.9s" cx="${cx.toFixed(1)}" cy="${yc.toFixed(1)}" r="4.2" fill="#fff" stroke="rgba(0,0,0,.25)" stroke-width="1"/>`;
      }
      s += `<text class="t-temp lab" style="animation-delay:${dl}s" x="${cx.toFixed(1)}" y="${(y1 - 5).toFixed(1)}" text-anchor="middle">${this._fmt(hi[i])}°</text>`;
      s += `<text class="t-min lab" style="animation-delay:${dl}s" x="${cx.toFixed(1)}" y="${(y2 + 13).toFixed(1)}" text-anchor="middle">${this._fmt(lo[i])}°</text>`;
      if (anyP && pp[i] >= 0.1) {
        s += `<g transform="translate(${(cx - 13).toFixed(1)} ${H - 9})"><path d="M3.5 0c1.8 2.2 3 3.8 3 5.3a3 3 0 0 1-6 0c0-1.5 1.2-3.1 3-5.3z" fill="#7CC0FF"/></g>`;
        s += `<text class="t-pp" x="${(cx + 3).toFixed(1)}" y="${H - 1}" text-anchor="middle">${this._fmt(pp[i], pp[i] < 10 ? 1 : 0)}</text>`;
      }
    });
    svg.setAttribute("viewBox", `0 0 ${W.toFixed(1)} ${H.toFixed(1)}`);
    svg.innerHTML = `<defs>${defs}</defs>${s}`;
  }
}


/* =====================================================================
 * Vista a pantalla completa
 * ===================================================================== */
const RAD = Math.PI / 180, J1970 = 2440588, J2000 = 2451545, DAYMS = 864e5, OBL = RAD * 23.4397;
const _toDays = (d) => d.valueOf() / DAYMS - 0.5 + J1970 - J2000;
const _fromJ = (j) => new Date((j + 0.5 - J1970) * DAYMS);
const _sMA = (d) => RAD * (357.5291 + 0.98560028 * d);
const _eclL = (M) => M + RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) + RAD * 102.9372 + Math.PI;
const _decl = (L) => Math.asin(Math.sin(OBL) * Math.sin(L));
function sunTimes(date, lat, lon) {
  const lw = RAD * -lon, phi = RAD * lat, d = _toDays(date), n = Math.round(d - 0.0009 - lw / (2 * Math.PI));
  const ds = 0.0009 + lw / (2 * Math.PI) + n, M = _sMA(ds), L = _eclL(M), dec = _decl(L);
  const Jnoon = J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
  const cw = (Math.sin(-0.833 * RAD) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec));
  if (cw < -1 || cw > 1) return { noon: _fromJ(Jnoon) };
  const w = Math.acos(cw), a = 0.0009 + (w + lw) / (2 * Math.PI) + n;
  const Jset = J2000 + a + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
  return { rise: _fromJ(Jnoon - (Jset - Jnoon)), set: _fromJ(Jset), noon: _fromJ(Jnoon) };
}
function sunAlt(date, lat, lon) {
  const lw = RAD * -lon, phi = RAD * lat, d = _toDays(date), M = _sMA(d), L = _eclL(M), dec = _decl(L);
  const ra = Math.atan2(Math.sin(L) * Math.cos(OBL), Math.cos(L));
  const H = RAD * (280.16 + 360.9856235 * d) - lw - ra;
  return Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H)) / RAD;
}
function niceTicks(min, max, count = 4) {
  if (min === max) { min -= 1; max += 1; }
  const raw = (max - min) / count, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
  const step = (m < 1.5 ? 1 : m < 2.25 ? 2 : m < 3.5 ? 2.5 : m < 7.5 ? 5 : 10) * p;
  const lo = Math.floor(min / step + 1e-9) * step, hi = Math.ceil(max / step - 1e-9) * step, ticks = [];
  for (let v = lo; v <= hi + step / 1e3; v += step) ticks.push(+v.toFixed(6));
  return { lo, hi, ticks };
}
const uvInfo = (uv) => UV_LEVELS.find((x) => (uv ?? 0) < x[0]) || UV_LEVELS[4];
const BEAUFORT = [[1, "Calma"], [6, "Ventolina"], [12, "Brisa muy débil"], [20, "Brisa débil"], [29, "Brisa moderada"], [39, "Brisa fresca"], [50, "Brisa fuerte"], [62, "Viento fuerte"], [75, "Temporal"], [89, "Temporal fuerte"], [103, "Temporal muy duro"], [118, "Borrasca"], [1e9, "Huracán"]];
const windColor = (k) => (k < 12 ? "#9FE1CB" : k < 29 ? "#5DCAA5" : k < 50 ? "#FACC15" : k < 75 ? "#FB923C" : "#EF4444");
const COND_UV = { sunny: 1, "clear-night": 1, partlycloudy: 0.85, cloudy: 0.55, fog: 0.5, rainy: 0.45, pouring: 0.35, "lightning-rainy": 0.35, lightning: 0.45, snowy: 0.5, "snowy-rainy": 0.45, hail: 0.4, windy: 1, "windy-variant": 0.8 };
const FOG_TXT = ["Baja", "Media", "Alta", "Niebla"];
const FOG_COL = ["rgba(255,255,255,.35)", "#FACC15", "#FB923C", "#E2E8F0"];
const dewFrom = (t, rh) => { if (t === null || rh === null || rh <= 0) return null; const a = 17.27, b = 237.7, al = Math.log(rh / 100) + (a * t) / (b + t); return (b * al) / (a - al); };

const TABS = [
  ["general", "General", '<path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z"/>'],
  ["viento", "Viento", '<path d="M3 8h10a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7"/>'],
  ["lluvia", "Lluvia", '<path d="M3 12a9 9 0 0 1 18 0zM12 12v6a2 2 0 0 0 4 0"/>'],
  ["uv", "UV", '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'],
  ["niebla", "Niebla", '<path d="M4 8h16M2 12h20M5 16h14"/>'],
  ["humedad", "Humedad", '<path d="M12 3.5c3.5 4.2 6 7.6 6 10.6a6 6 0 0 1-12 0c0-3 2.5-6.4 6-10.6z"/>'],
  ["sensacion", "Sensación", '<path d="M9 14.8V5a2 2 0 0 1 4 0v9.8a4 4 0 1 1-4 0z"/><path d="M17 6h4M17 10h3"/>'],
  ["presion", "Presión", '<circle cx="12" cy="13" r="8"/><path d="M12 13l4-4M12 5v1"/>'],
  ["sol", "Sol", '<path d="M3 19h18M7 19a5 5 0 0 1 10 0M12 4v5M9.5 6.5L12 4l2.5 2.5"/>'],
];
const tabIcon = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;

const DLG_CSS = `
:host{position:fixed;inset:0;z-index:10000;display:block;height:auto}
.ov{position:absolute;inset:0;color:#fff;font-family:var(--ha-font-family-body,var(--primary-font-family,Roboto,-apple-system,"Segoe UI",sans-serif));-webkit-font-smoothing:antialiased;overflow:hidden;background:#16305A}
.ov.closing{pointer-events:none}
.bgwrap{position:absolute;inset:0;container-type:size;overflow:hidden}
.bgwrap .cel.sun{width:56cqmin;height:56cqmin;right:-16cqmin;top:-26cqmin;opacity:.9}
.bgwrap .clouds{opacity:.38}
.bgwrap .cl{max-width:340px}
.bgwrap .cel.moon{width:22cqmin;height:22cqmin;right:6%;top:3%}
.dim{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0) 0%,rgba(0,0,0,.18) 40%,rgba(0,0,0,.38) 100%)}
.scroll{position:absolute;inset:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.in{max-width:780px;margin:0 auto;padding:calc(env(safe-area-inset-top,0px) + 14px) 16px calc(env(safe-area-inset-bottom,0px) + 30px);box-sizing:border-box}
.fadein{animation:fade .5s .15s both}
.top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.nm{font-size:20px;font-weight:500;text-shadow:0 1px 4px rgba(0,0,0,.25)}
.dt{font-size:13px;opacity:.8;margin-top:2px}
.x{all:unset;cursor:pointer;width:38px;height:38px;border-radius:50%;background:rgba(0,0,0,.28);display:grid;place-items:center;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);flex:none;transition:transform .2s}
.x:active{transform:scale(.9)}
.x svg{width:20px;height:20px}
.hero{display:flex;align-items:center;gap:14px;margin:6px 0 12px;text-shadow:0 2px 10px rgba(0,0,0,.2)}
.hero .bt{font-size:clamp(56px,14vw,84px);font-weight:200;line-height:.95;letter-spacing:-.04em}
.hero .hi{width:64px;height:64px;flex:none}
.hero .hc{font-size:16px;font-weight:500}
.hero .hs{font-size:13.5px;opacity:.85;margin-top:2px}
.mtabs{position:sticky;top:0;z-index:3;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:10px 16px;margin:0 -16px;-webkit-backdrop-filter:blur(18px) saturate(1.3);backdrop-filter:blur(18px) saturate(1.3);background:rgba(10,18,35,.22)}
.mtabs::-webkit-scrollbar{display:none}
.mt{all:unset;cursor:pointer;display:flex;align-items:center;gap:6px;padding:7px 13px;border-radius:999px;background:rgba(255,255,255,.14);font-size:13.5px;font-weight:500;white-space:nowrap;flex:none;transition:background .3s,color .3s,transform .2s;-webkit-tap-highlight-color:transparent}
.mt:active{transform:scale(.94)}
.mt.on{background:#fff;color:#1B2A44}
.mt svg{width:16px;height:16px}
.panel{margin-top:14px;min-height:60vh}
.card{background:rgba(14,24,44,.26);border:1px solid rgba(255,255,255,.16);border-radius:20px;padding:14px 16px;-webkit-backdrop-filter:blur(18px) saturate(1.3);backdrop-filter:blur(18px) saturate(1.3);margin-bottom:12px}
.card h3{margin:0 0 10px;font-size:11.5px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;opacity:.72;display:flex;align-items:center;gap:6px}
.card h3 svg{width:14px;height:14px}
.enter .card{animation:up .6s cubic-bezier(.2,.8,.2,1) both}
.enter .card:nth-child(2){animation-delay:.07s}.enter .card:nth-child(3){animation-delay:.14s}.enter .card:nth-child(4){animation-delay:.21s}.enter .card:nth-child(5){animation-delay:.28s}.enter .card:nth-child(6){animation-delay:.35s}
.big{display:flex;align-items:center;gap:18px;flex-wrap:wrap}
.gauge{width:180px;max-width:46%;flex:none}
.gauge svg{width:100%;height:auto;display:block;overflow:visible}
.gauge text{fill:#fff}
.bigt{flex:1;min-width:150px}
.bv{font-size:46px;font-weight:300;line-height:1;letter-spacing:-.02em}
.bu{font-size:18px;opacity:.8;margin-left:4px;letter-spacing:0}
.bd{font-size:17px;font-weight:500;margin-top:6px}
.bi{font-size:14px;opacity:.88;margin-top:6px;line-height:1.45}
.rot{transition:transform 1.6s cubic-bezier(.3,1.3,.5,1)}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}
.st{background:rgba(255,255,255,.1);border-radius:14px;padding:10px 12px;min-width:0}
.st .l{font-size:12px;opacity:.75;display:flex;align-items:center;gap:5px}
.st .l svg{width:14px;height:14px}
.st .v{font-size:20px;font-weight:500;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.st .s{font-size:12px;opacity:.75;margin-top:1px}
.st.link{cursor:pointer;transition:background .2s,transform .2s}
.st.link:hover{background:rgba(255,255,255,.18)}
.st.link:active{transform:scale(.96)}
.chart{position:relative;touch-action:pan-y;user-select:none;-webkit-user-select:none;cursor:crosshair}
.chart svg{display:block;width:100%;overflow:visible}
.chart text{fill:#fff;font-family:inherit}
.chart .ax{font-size:10.5px;opacity:.65}
.chart .xl{font-size:11px;opacity:.8}
.chart .bl{font-size:10px;opacity:.75}
.chart .cur{stroke:rgba(255,255,255,.7);stroke-width:1;stroke-dasharray:3 3}
.chart .cd{stroke:#fff;stroke-width:2;transition:cy .12s}
.crv{stroke-dasharray:1;stroke-dashoffset:0}
.enter .crv{animation:draw 1.4s cubic-bezier(.4,0,.2,1) both}
.enter .area{animation:fade 1.2s .3s both}
.enter .pbar{animation:growb .8s cubic-bezier(.2,.8,.2,1) both;transform-box:fill-box;transform-origin:bottom}
.tip{position:absolute;top:0;left:0;transform:translateX(-50%);background:rgba(12,18,32,.8);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);border-radius:10px;padding:5px 10px;font-size:12.5px;white-space:nowrap;pointer-events:none;border:1px solid rgba(255,255,255,.16);line-height:1.35}
.tip b{font-weight:600}
.tip i{display:inline-block;width:8px;height:8px;border-radius:50%;margin:0 4px 0 8px;vertical-align:0}
.rows{display:flex;flex-direction:column}
.row{display:grid;grid-template-columns:46px 28px minmax(0,1fr);align-items:center;gap:10px;padding:9px 0;border-top:1px solid rgba(255,255,255,.12);font-size:14.5px}
.row:first-child{border-top:none}
.rd{font-weight:500}
.ri svg{width:28px;height:28px;display:block;overflow:visible}
.rc{display:flex;align-items:center;gap:10px;min-width:0}
.rb{flex:1;height:6px;border-radius:3px;background:rgba(255,255,255,.18);position:relative;min-width:40px}
.rb i{position:absolute;top:0;bottom:0;border-radius:3px}
.enter .rb i{animation:growx .9s cubic-bezier(.2,.8,.2,1) both;transform-origin:left}
.rl,.rh{min-width:40px;font-variant-numeric:tabular-nums;white-space:nowrap}
.rl{opacity:.75;text-align:right}
.rx{font-size:12.5px;color:#A9DBFF;min-width:44px;text-align:right;white-space:nowrap}
.note{font-size:13px;opacity:.85;line-height:1.55}
.note b{font-weight:600}
.scale{display:flex;gap:4px;margin-top:10px;flex-wrap:wrap}
.scale span{flex:1;min-width:60px;border-radius:8px;padding:5px 7px;font-size:11.5px;background:rgba(255,255,255,.1);border-top:3px solid}
.scale span b{display:block;font-size:12.5px}
.est{display:inline-block;font-size:11px;padding:2px 8px;border-radius:999px;background:rgba(255,255,255,.18);margin-left:6px;text-transform:none;letter-spacing:0;font-weight:500}
.foot{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:6px;font-size:12px;opacity:.85;flex-wrap:wrap}
.btn{all:unset;cursor:pointer;padding:8px 14px;border-radius:999px;background:rgba(255,255,255,.16);font-size:13px;font-weight:500}
.empty{font-size:13.5px;opacity:.8;padding:6px 0}
.ov.light{color:#13233D}
.ov.light .dim{background:linear-gradient(180deg,rgba(255,255,255,0),rgba(255,255,255,.35))}
.ov.light .nm,.ov.light .hero{text-shadow:none}
.ov.light .x{background:rgba(19,35,61,.08)}
.ov.light .mtabs{background:rgba(255,255,255,.5)}
.ov.light .mt{background:rgba(19,35,61,.07)}
.ov.light .mt.on{background:#13233D;color:#fff}
.ov.light .card{background:rgba(255,255,255,.66);border-color:rgba(19,35,61,.08);box-shadow:0 1px 3px rgba(19,35,61,.06)}
.ov.light .st{background:rgba(19,35,61,.05)}
.ov.light .st.link:hover{background:rgba(19,35,61,.09)}
.ov.light .chart text,.ov.light .gauge text{fill:#13233D}
.ov.light .chart .cur{stroke:rgba(19,35,61,.5)}
.ov.light .tip{background:rgba(255,255,255,.96);color:#13233D;border-color:rgba(19,35,61,.1);box-shadow:0 2px 8px rgba(19,35,61,.12)}
.ov.light .row{border-top-color:rgba(19,35,61,.08)}
.ov.light .rb{background:rgba(19,35,61,.1)}
.ov.light .rx{color:#2A73C0}
.ov.light .scale span,.ov.light .est,.ov.light .btn{background:rgba(19,35,61,.07)}
.ov.light [stroke="#fff"]{stroke:#13233D}
.ov.light [fill="#fff"]{fill:#13233D}
.ov.light [stroke^="rgba(255,255,255"]{stroke:rgba(19,35,61,.18)}
.ov.light [fill^="rgba(255,255,255"]{fill:rgba(19,35,61,.06)}
.ov.light [fill^="rgba(10,20,40"]{fill:rgba(255,255,255,.9)}
.ov.light [stop-color="#fff"]{stop-color:#3B6EA8}
.ov.light .chart svg svg,.ov.light .ri svg,.ov.light .hero .hi{filter:drop-shadow(0 0 .6px rgba(19,35,61,.55)) drop-shadow(0 1px 1.5px rgba(19,35,61,.3))}
.ov.light [style*="color:#fff"]{color:#13233D !important}
.ov.light .bd[style*="color:#"]{filter:brightness(.62) saturate(1.4)}
.ov.light .crv{filter:saturate(1.3) brightness(.85)}
.ov{--surf-b:rgba(255,255,255,.09);--surf-sh:0 1px 2px rgba(0,0,0,.18),0 6px 16px rgba(0,0,0,.14)}
.ov.light{--surf-b:rgba(19,35,61,.07);--surf-sh:0 1px 2px rgba(19,35,61,.08),0 4px 12px rgba(19,35,61,.06)}
.ov.solid .card,.ov.solid .x,.ov.solid .tip{background:var(--surf);-webkit-backdrop-filter:none;backdrop-filter:none;border-color:var(--surf-b);box-shadow:var(--surf-sh)}
.ov.solid .mtabs{background:var(--surf);-webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:0 1px 0 var(--surf-b)}
@keyframes up{from{opacity:0;transform:translateY(18px)}}
@keyframes growx{from{transform:scaleX(0)}}
`;

let WWC_GID = 0;

class WeatherWowDialog extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._visible = true;
    this._k = "general";
  }

  open(card, k, rect) {
    this._card = card;
    this.m = card._model();
    const r = this.shadowRoot;
    r.innerHTML = `<style>${CSS}${DLG_CSS}</style>
<div class="ov" role="dialog" aria-modal="true" aria-label="Tiempo">
  <div class="bgwrap"><div class="bg">
    <div class="sky"></div><div class="glow"></div><div class="stars"></div><div class="cel"></div>
    <div class="clouds"></div><div class="fog"></div><div class="wind"></div>
    <canvas class="fx"></canvas><div class="flash"></div>
  </div><div class="dim"></div></div>
  <div class="scroll"><div class="in fadein">
    <div class="top"><div><div class="nm"></div><div class="dt"></div></div>
      <button class="x" aria-label="Cerrar"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="hero"></div>
    <nav class="mtabs">${TABS.map(([key, label, ic]) => `<button class="mt" data-k="${key}">${tabIcon(ic)}${label}</button>`).join("")}</nav>
    <div class="panel"></div>
    <div class="foot"><span>Datos: ${this.m.a.attribution ? "Met.no" : "integración del tiempo"} · actualizado ${this.m.time(this.m.st.last_updated || Date.now())}</span><button class="btn mi">Más información</button></div>
  </div></div>
</div>`;
    const $ = (s) => r.querySelector(s);
    this._el = { ov: $(".ov"), scroll: $(".scroll"), panel: $(".panel"), hero: $(".hero"), nm: $(".nm"), dt: $(".dt"), tabs: [...r.querySelectorAll(".mt")], fx: $("canvas.fx"), flash: $(".flash"), mtabs: $(".mtabs") };
    this._syncScene();
    if (this.m.scene.storm && this.m.config.animations !== false) this._scheduleBolt();

    $(".x").addEventListener("click", () => this.close());
    $(".mi").addEventListener("click", () => {
      card.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: this.m.config.entity } }));
      this.close();
    });
    this._el.tabs.forEach((b) => b.addEventListener("click", () => this.show(b.dataset.k)));
    this._el.panel.addEventListener("click", (ev) => {
      const go = ev.target.closest && ev.target.closest("[data-go]");
      if (go) this.show(go.dataset.go);
    });
    // Deslizar a izquierda/derecha para cambiar de panel
    let sx = null, sy = 0;
    this._el.panel.addEventListener("pointerdown", (e) => { if (e.target.closest(".chart")) { sx = null; return; } sx = e.clientX; sy = e.clientY; });
    this._el.panel.addEventListener("pointerup", (e) => {
      if (sx === null) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      sx = null;
      if (Math.abs(dx) > 70 && Math.abs(dy) < 45) {
        const i = TABS.findIndex((t) => t[0] === this._k), j = clamp(i + (dx < 0 ? 1 : -1), 0, TABS.length - 1);
        if (j !== i) this.show(TABS[j][0]);
      }
    });
    this._onKey = (e) => { if (e.key === "Escape") this.close(); };
    document.addEventListener("keydown", this._onKey);
    this._ro = new ResizeObserver(() => {
      const w = this._el.panel.clientWidth;
      this._sizeCanvas();
      if (w !== this._lastW) { this._lastW = w; this._mountCharts(false); }
    });
    this._ro.observe(this._el.panel);
    this._prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";

    this._renderHead();
    this.show(k || "general", true);

    // Animacion de apertura desde la tarjeta
    if (rect && this.m.config.animations !== false && this._el.ov.animate) {
      const W = window.innerWidth, H = window.innerHeight;
      const from = `inset(${Math.max(0, rect.top)}px ${Math.max(0, W - rect.right)}px ${Math.max(0, H - rect.bottom)}px ${Math.max(0, rect.left)}px round 14px)`;
      this._from = from;
      this._el.ov.animate([{ clipPath: from }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }], { duration: 520, easing: "cubic-bezier(.2,.85,.25,1)" });
    }
  }

  // Copia la escena animada de la tarjeta (tambien al cambiar de tema con la vista abierta)
  _syncScene() {
    const src = this._card._el, r = this.shadowRoot;
    ["sky", "glow", "stars", "cel", "clouds", "fog", "wind"].forEach((n) => {
      const d = r.querySelector(`.bg .${n}`);
      d.innerHTML = src[n].innerHTML;
      d.style.cssText = src[n].style.cssText;
      if (n === "cel") d.className = src.cel.className;
    });
    this._el.ov.style.background = src.sky.style.background;
    this._light = !!this.m.light;
    this._el.ov.classList.toggle("light", this._light);
    this._el.ov.classList.toggle("solid", this.m.config.solid !== false);
    this._el.ov.style.setProperty("--surf", src.wwc.style.getPropertyValue("--surf"));
    this._stopFx();
    this._particles = null;
    this._fxKind = this.m.fxKind;
    this._fxWind = this.m.fxWind;
    if (this._fxKind) requestAnimationFrame(() => { this._sizeCanvas(); this._startFx(); });
  }

  close(instant) {
    if (this._closing) return;
    this._closing = true;
    const done = () => {
      this._stopFx();
      clearTimeout(this._boltT);
      this._ro?.disconnect();
      document.removeEventListener("keydown", this._onKey);
      document.documentElement.style.overflow = this._prevOverflow || "";
      this.remove();
      this.dispatchEvent(new CustomEvent("wwc-closed"));
    };
    if (instant || !this._from || !this._el.ov.animate) return done();
    this._el.ov.classList.add("closing");
    const rect = this._card?.shadowRoot?.querySelector("ha-card")?.getBoundingClientRect();
    let to = this._from;
    if (rect && rect.width) {
      const W = window.innerWidth, H = window.innerHeight;
      to = `inset(${Math.max(0, rect.top)}px ${Math.max(0, W - rect.right)}px ${Math.max(0, H - rect.bottom)}px ${Math.max(0, rect.left)}px round 14px)`;
    }
    const a = this._el.ov.animate([{ clipPath: "inset(0px 0px 0px 0px round 0px)", opacity: 1 }, { clipPath: to, opacity: 0.4 }], { duration: 380, easing: "cubic-bezier(.4,0,.6,1)", fill: "forwards" });
    a.onfinish = done;
  }

  refresh() {
    if (!this._card || this._closing) return;
    const m = this._card._model();
    const key = JSON.stringify([m.st.last_updated, m.st.state, m.a.temperature, m.hourly.length && m.hourly[0].datetime, m.hourly.length, m.daily.length, m.daily[0] && m.daily[0].temperature]);
    this.m = m;
    if (!!m.light !== this._light) { this._syncScene(); this._renderHead(); this._renderPanel(false); return; }
    if (key === this._dataKey) return;
    this._dataKey = key;
    this._renderHead();
    this._renderPanel(false);
  }

  show(k, first) {
    if (!TABS.some((t) => t[0] === k)) k = "general";
    this._k = k;
    this._el.tabs.forEach((b) => {
      const on = b.dataset.k === k;
      b.classList.toggle("on", on);
      if (on) b.scrollIntoView({ behavior: first ? "auto" : "smooth", inline: "center", block: "nearest" });
    });
    if (!first) {
      const t = this._el.mtabs.offsetTop;
      if (this._el.scroll.scrollTop > t) this._el.scroll.scrollTo({ top: t, behavior: "smooth" });
    }
    this._renderPanel(true);
  }

  /* ---------- utilidades de datos ---------- */
  get H() { return this.m.hourly.slice(0, 24); }
  col(key, list) { return (list || this.H).map((h) => num(h[key])); }
  has(key, list) { const c = this.col(key, list).filter((v) => v !== null); return c.length >= Math.min(3, (list || this.H).length) && c.length > 0; }
  f(v, d = 0) { return v === null || v === undefined || isNaN(v) ? "–" : this.m.fmt(v, d); }
  dayKey(d) { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`; }
  dayLabel(d, i) { return i === 0 || new Date(d).toDateString() === new Date().toDateString() ? "Hoy" : this.m.wd(d); }
  // Valor diario: campo de la prevision diaria o agregado de la horaria
  dayVal(day, key, mode) {
    const v = num(day[key]);
    if (v !== null) return v;
    const k = this.dayKey(day.datetime);
    const vals = this.m.hourly.filter((h) => this.dayKey(h.datetime) === k).map((h) => num(h[key])).filter((x) => x !== null);
    if (!vals.length) return null;
    if (mode === "max") return Math.max(...vals);
    if (mode === "min") return Math.min(...vals);
    if (mode === "sum") return vals.reduce((a, b) => a + b, 0);
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  }
  get wsUnit() { return this.m.a.wind_speed_unit || "km/h"; }
  kmh(v) { return v === null ? null : this.m.windMs(v) * 3.6; }
  get latlon() { const c = this.m.hass.config || {}; return num(c.latitude) !== null && num(c.longitude) !== null ? [num(c.latitude), num(c.longitude)] : null; }
  hourLabel(d, i) { if (i === 0) return "Ahora"; const x = new Date(d); return x.getHours() === 0 ? this.m.wd(x) : `${x.getHours()}h`; }
  tipLabel(d, i) { if (i === 0) return "Ahora"; const x = new Date(d); return `${this.m.wd(x)} ${this.m.time(x)}`; }
  argMax(arr) { let b = -1, bv = -Infinity; arr.forEach((v, i) => { if (v !== null && v > bv) { bv = v; b = i; } }); return b; }
  argMin(arr) { let b = -1, bv = Infinity; arr.forEach((v, i) => { if (v !== null && v < bv) { bv = v; b = i; } }); return b; }

  /* ---------- cabecera ---------- */
  _renderHead() {
    const m = this.m, a = m.a;
    this._el.nm.textContent = m.config.name ?? "Tiempo";
    this._el.dt.textContent = new Date().toLocaleDateString(m.lang, { weekday: "long", day: "numeric", month: "long" });
    const d0 = m.daily[0];
    const hi = d0 ? num(d0.temperature) : null, lo = d0 ? num(d0.templow) : null;
    const at = m.apparent(m.t, num(a.humidity), m.windMs(num(a.wind_speed)));
    const cond = (m.hass.formatEntityState && m.hass.formatEntityState(m.st)) || COND_ES[m.cond] || m.cond;
    this._el.hero.innerHTML = `<div class="bt">${this.f(m.t, 1)}°</div>
      <svg class="hi" viewBox="0 0 32 32" overflow="visible">${wIcon(m.cond, m.cond === "clear-night" || m.sun.night)}</svg>
      <div><div class="hc">${cond}</div><div class="hs">${hi !== null ? `Máx ${this.f(hi)}° · Mín ${this.f(lo)}°` : ""}</div><div class="hs">${at !== null ? `Sensación ${this.f(at)}°` : ""}</div></div>`;
  }

  /* ---------- paneles ---------- */
  _renderPanel(animate) {
    const fn = this["_p_" + this._k];
    let out;
    try { out = fn.call(this); } catch (e) { console.error("weather-wow-card", e); out = { html: `<div class="card"><div class="empty">No se pudo mostrar este panel.</div></div>`, charts: [] }; }
    const p = this._el.panel;
    p.classList.remove("enter");
    p.innerHTML = out.html;
    this._charts = out.charts || [];
    if (animate && this.m.config.animations !== false) { void p.offsetWidth; p.classList.add("enter"); }
    this._lastW = p.clientWidth;
    this._mountCharts(true);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      p.querySelectorAll("[data-rot]").forEach((g) => { g.style.transform = `rotate(${g.dataset.rot}deg)`; });
    }));
  }

  _mountCharts() {
    if (!this._charts) return;
    this._charts.forEach((c) => { const host = this._el.panel.querySelector(c.sel); if (host) this._chart(host, c.spec); });
  }

  _card2(title, body, ic, extra = "") { return `<div class="card">${title ? `<h3>${ic ? tabIcon(ic) : ""}${title}${extra}</h3>` : ""}${body}</div>`; }
  _stats(items) { return `<div class="stats">${items.filter(Boolean).map((s) => `<div class="st${s.go ? " link" : ""}"${s.go ? ` data-go="${s.go}"` : ""}><div class="l">${s.ic ? tabIcon(s.ic) : ""}${s.l}</div><div class="v">${s.v}</div>${s.s ? `<div class="s">${s.s}</div>` : ""}</div>`).join("")}</div>`; }
  _rows(items) {
    if (!items.length) return `<div class="empty">Sin previsión diaria.</div>`;
    return `<div class="rows">${items.map((it) => `<div class="row"><span class="rd">${it.d}</span><span class="ri">${it.ic || ""}</span><div class="rc">${it.c}</div></div>`).join("")}</div>`;
  }
  _range(lo, hi, min, max, c1, c2, tl, th, delay = 0) {
    const span = Math.max(1e-6, max - min);
    const l = clamp(((lo - min) / span) * 100, 0, 100), w = clamp(((hi - lo) / span) * 100, 3, 100 - l);
    return `<span class="rl">${tl}</span><div class="rb"><i style="left:${l.toFixed(1)}%;width:${w.toFixed(1)}%;background:linear-gradient(90deg,${c1},${c2});animation-delay:${delay}s"></i></div><span class="rh">${th}</span>`;
  }
  _bar(v, max, color, txt, delay = 0, extra = "") {
    const w = v === null ? 0 : clamp((v / Math.max(max, 1e-6)) * 100, v > 0 ? 3 : 0, 100);
    return `<div class="rb"><i style="left:0;width:${w.toFixed(1)}%;background:${color};animation-delay:${delay}s"></i></div><span class="rh">${txt}</span>${extra}`;
  }
  _icon(c, night) { return `<svg viewBox="0 0 32 32" overflow="visible">${wIcon(c, night)}</svg>`; }
  _arrowSvg(deg, size = 22) { return `<svg viewBox="0 0 24 24" width="${size}" height="${size}"><g style="transform:rotate(${deg}deg);transform-origin:12px 12px"><path d="M12 4l5 15-5-3.2L7 19z" fill="#fff"/></g></svg>`; }

  // Medio indicador semicircular con franjas de color
  _semi(val, min, max, bands, label, sub) {
    const cx = 100, cy = 100, r = 80, ang = (v) => 180 - (clamp((v - min) / (max - min), 0, 1)) * 180;
    const pt = (a, rr) => [cx + rr * Math.cos(a * RAD), cy - rr * Math.sin(a * RAD)];
    const arc = (a0, a1, rr) => { const p0 = pt(a0, rr), p1 = pt(a1, rr); return `M${p0[0].toFixed(2)} ${p0[1].toFixed(2)} A${rr} ${rr} 0 0 1 ${p1[0].toFixed(2)} ${p1[1].toFixed(2)}`; };
    let s = `<path d="${arc(180, 0, r)}" fill="none" stroke="rgba(255,255,255,.15)" stroke-width="14" stroke-linecap="round"/>`;
    bands.forEach(([f, t, c]) => { s += `<path d="${arc(ang(f), ang(Math.min(t, max)), r)}" fill="none" stroke="${c}" stroke-width="14"/>`; });
    const a = ang(val ?? min);
    s += `<g class="rot" style="transform:rotate(-90deg);transform-origin:${cx}px ${cy}px" data-rot="${(90 - a).toFixed(1)}"><path d="M${cx - 4} ${cy} L${cx} ${cy - r + 16} L${cx + 4} ${cy}Z" fill="#fff"/></g><circle cx="${cx}" cy="${cy}" r="7" fill="#fff"/>`;
    s += `<text x="${cx}" y="${cy + 28}" text-anchor="middle" font-size="22" font-weight="500">${label}</text>`;
    if (sub) s += `<text x="${cx}" y="${cy + 44}" text-anchor="middle" font-size="12" opacity=".75">${sub}</text>`;
    return `<div class="gauge"><svg viewBox="0 0 200 150">${s}</svg></div>`;
  }

  /* ---------- grafico interactivo ---------- */
  _chart(host, spec) {
    const W = host.clientWidth;
    if (W < 80) return;
    const n = spec.x.length;
    if (!n) { host.innerHTML = `<div class="empty">Sin datos de previsión.</div>`; return; }
    const gid = `g${++WWC_GID}`;
    const H = spec.h || 210, padL = 34, padR = spec.right ? 34 : 10;
    const tipH = 32, iconRow = spec.icons ? 28 : 0, top = tipH + iconRow + 10;
    const bottom = 22 + (spec.dirs ? 24 : 0), plotH = H - top - bottom;
    const colW = (W - padL - padR) / n, X = (i) => padL + colW * (i + 0.5);
    const left = spec.series.filter((s) => s.axis !== "r");
    const allL = left.flatMap((s) => s.v).filter((v) => v !== null);
    let mn = spec.min ?? Math.min(...allL), mx = spec.max ?? Math.max(...allL);
    if (spec.minSpan && mx - mn < spec.minSpan) { const c = (mx + mn) / 2; mn = c - spec.minSpan / 2; mx = c + spec.minSpan / 2; }
    const tk = niceTicks(mn, mx, spec.ticks || 4);
    const lo = spec.min ?? tk.lo, hi = spec.max ?? tk.hi;
    const Y = (v) => top + (1 - (v - lo) / (hi - lo || 1)) * plotH;
    let YR = null, tkr = null;
    if (spec.right) { const rl = spec.right.min, rh = spec.right.max; tkr = niceTicks(rl, rh, 2); YR = (v) => top + (1 - (v - rl) / (rh - rl || 1)) * plotH; }
    let defs = "", s = "";
    (spec.bands || []).forEach(([f, t, c, lab]) => {
      const y1 = Y(Math.min(t, hi)), y2 = Y(Math.max(f, lo));
      if (y2 - y1 <= 0) return;
      s += `<rect x="${padL}" y="${y1.toFixed(1)}" width="${W - padL - padR}" height="${(y2 - y1).toFixed(1)}" fill="${c}" opacity=".13"/>`;
      if (lab && y2 - y1 > 12) s += `<text class="bl" x="${W - padR - 4}" y="${(y1 + 11).toFixed(1)}" text-anchor="end">${lab}</text>`;
    });
    tk.ticks.filter((v) => v >= lo - 1e-9 && v <= hi + 1e-9).forEach((v) => {
      s += `<line x1="${padL}" x2="${W - padR}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="rgba(255,255,255,.12)"/>`;
      s += `<text class="ax" x="${padL - 6}" y="${(Y(v) + 3.5).toFixed(1)}" text-anchor="end">${spec.yfmt ? spec.yfmt(v) : this.f(v, v % 1 ? 1 : 0)}</text>`;
    });
    if (tkr) tkr.ticks.filter((v) => v >= spec.right.min && v <= spec.right.max).forEach((v) => {
      s += `<text class="ax" x="${W - padR + 6}" y="${(YR(v) + 3.5).toFixed(1)}">${spec.right.fmt ? spec.right.fmt(v) : this.f(v)}</text>`;
    });
    const k = Math.max(1, Math.ceil(n / Math.max(1, (W - padL - padR) / 50)));
    for (let i = 0; i < n; i += k) {
      const lab = spec.daily ? this.dayLabel(spec.x[i], i) : this.hourLabel(spec.x[i], i);
      s += `<text class="xl" x="${X(i).toFixed(1)}" y="${H - 5}" text-anchor="middle"${i === 0 ? ' font-weight="600" opacity="1"' : ""}>${lab}</text>`;
      if (spec.icons) s += `<svg x="${(X(i) - 12).toFixed(1)}" y="${tipH}" width="24" height="24" viewBox="0 0 32 32" overflow="visible">${spec.icons[i] || ""}</svg>`;
      if (spec.dirs && spec.dirs[i] !== null && spec.dirs[i] !== undefined) {
        s += `<g transform="translate(${X(i).toFixed(1)} ${(H - bottom + 13).toFixed(1)}) rotate(${((spec.dirs[i] + 180) % 360).toFixed(0)})"><path d="M0 -7 L4.5 5.5 L0 3 L-4.5 5.5Z" fill="#fff" opacity=".9"/></g>`;
      }
    }
    const lineSeries = [];
    spec.series.forEach((se, si) => {
      const yf = se.axis === "r" ? YR : Y;
      if (se.kind === "bar") {
        const bw = Math.min(colW * 0.62, 18), base = yf(se.axis === "r" ? spec.right.min : Math.max(lo, 0));
        se.v.forEach((v, i) => {
          if (v === null || v <= 0) return;
          const y = Math.min(yf(v), base - 2);
          const col = se.colorFn ? se.colorFn(v) : se.color;
          s += `<rect class="pbar" style="animation-delay:${(i * 0.02).toFixed(2)}s" x="${(X(i) - bw / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${(base - y).toFixed(1)}" rx="3" fill="${col}" opacity="${se.opacity ?? 0.9}"/>`;
        });
        return;
      }
      // Lineas: tramos continuos sin huecos
      const runs = [];
      let cur = [];
      se.v.forEach((v, i) => { if (v === null) { if (cur.length) runs.push(cur); cur = []; } else cur.push([X(i), yf(v), v]); });
      if (cur.length) runs.push(cur);
      let stroke = se.color || "#fff";
      if (se.colorFn) {
        const vals = se.v.map((v) => (v === null ? null : v));
        const stops = vals.map((v, i) => (v === null ? "" : `<stop offset="${n > 1 ? (i / (n - 1)).toFixed(3) : 0}" stop-color="${se.colorFn(v)}"/>`)).join("");
        defs += `<linearGradient id="${gid}s${si}" gradientUnits="userSpaceOnUse" x1="${X(0)}" x2="${X(n - 1)}" y1="0" y2="0">${stops}</linearGradient>`;
        stroke = `url(#${gid}s${si})`;
      }
      if (se.kind === "area") defs += `<linearGradient id="${gid}a${si}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${se.fill || se.color || "#fff"}" stop-opacity=".38"/><stop offset="1" stop-color="${se.fill || se.color || "#fff"}" stop-opacity="0"/></linearGradient>`;
      runs.forEach((pts) => {
        if (pts.length === 1) { s += `<circle cx="${pts[0][0]}" cy="${pts[0][1]}" r="2.5" fill="${se.color || "#fff"}"/>`; return; }
        const d = this._card._smooth(pts);
        if (se.kind === "area") s += `<path class="area" d="${d} L${pts[pts.length - 1][0].toFixed(1)} ${top + plotH} L${pts[0][0].toFixed(1)} ${top + plotH}Z" fill="url(#${gid}a${si})"/>`;
        s += `<path class="${se.kind === "dash" ? "" : "crv"}" d="${d}" ${se.kind === "dash" ? 'stroke-dasharray="4 4"' : 'pathLength="1"'} fill="none" stroke="${stroke}" stroke-width="${se.width || (se.kind === "dash" ? 1.6 : 2.8)}" stroke-linecap="round" opacity="${se.opacity ?? 1}"/>`;
      });
      lineSeries.push({ se, yf });
    });
    s += `<line class="cur" x1="0" x2="0" y1="${tipH + 2}" y2="${top + plotH}"/>`;
    lineSeries.forEach((l, j) => { s += `<circle class="cd" data-j="${j}" r="4.5" cx="0" cy="0" fill="${l.se.dotColor || l.se.color || "#fff"}"/>`; });
    host.innerHTML = `<svg viewBox="0 0 ${W.toFixed(1)} ${H}" height="${H}"><defs>${defs}</defs>${s}</svg><div class="tip"></div>`;
    const svg = host.querySelector("svg"), tip = host.querySelector(".tip"), curL = host.querySelector(".cur"), dots = [...host.querySelectorAll(".cd")];
    const setIdx = (i) => {
      const x = X(i);
      curL.setAttribute("x1", x); curL.setAttribute("x2", x);
      lineSeries.forEach((l, j) => {
        const v = l.se.v[i];
        dots[j].style.display = v === null ? "none" : "";
        if (v !== null) { dots[j].setAttribute("cx", x); dots[j].setAttribute("cy", l.yf(v)); }
      });
      const lab = spec.daily ? this.dayLabel(spec.x[i], i) : this.tipLabel(spec.x[i], i);
      tip.innerHTML = `<b>${lab}</b>` + spec.series.map((se) => {
        const v = se.v[i];
        if (v === null || se.noTip) return "";
        const col = se.colorFn ? se.colorFn(v) : se.color || "#fff";
        return `<i style="background:${col}"></i>${se.name ? se.name + " " : ""}<b>${se.fmt ? se.fmt(v, i) : this.f(v, 1)}</b>`;
      }).join("") + (spec.tipExtra ? spec.tipExtra(i) : "");
      const tw = tip.offsetWidth;
      tip.style.left = `${clamp(x, tw / 2, W - tw / 2)}px`;
    };
    const fromEvt = (e) => { const r = svg.getBoundingClientRect(); return clamp(Math.floor((e.clientX - r.left - padL) / colW), 0, n - 1); };
    host.onpointermove = (e) => setIdx(fromEvt(e));
    host.onpointerdown = (e) => setIdx(fromEvt(e));
    host.onpointerleave = (e) => { if (e.pointerType === "mouse") setIdx(0); };
    setIdx(0);
  }

  /* ===== General ===== */
  _p_general() {
    const m = this.m, H = this.H, sun = m.sun;
    const temps = this.col("temperature"), pp = this.col("precipitation");
    const hasP = pp.some((v) => v !== null && v >= 0.1);
    const charts = [{ sel: ".c1", spec: {
      x: H.map((h) => h.datetime), h: 230, minSpan: 4,
      icons: H.map((h) => wIcon(h.condition, m.isNightAt(h.datetime, sun))),
      series: [
        { name: "", v: temps, kind: "area", colorFn: tempColor, fill: "#fff", dotColor: "#fff", fmt: (v) => `${this.f(v, 1)}°` },
        ...(hasP ? [{ name: "Lluvia", v: pp, kind: "bar", axis: "r", color: "#7CC0FF", opacity: 0.75, fmt: (v) => `${this.f(v, 1)} mm` }] : []),
      ],
      right: hasP ? { min: 0, max: Math.max(2, ...pp.filter((v) => v !== null)), fmt: (v) => `${this.f(v)}mm` } : null,
      yfmt: (v) => `${this.f(v)}°`,
    } }];
    const days = m.daily.slice(0, 10);
    const his = days.map((d) => num(d.temperature)), los = days.map((d, i) => num(d.templow) ?? his[i]);
    const wMin = Math.min(...los.filter((v) => v !== null)), wMax = Math.max(...his.filter((v) => v !== null));
    const rows = days.map((d, i) => {
      const p = num(d.precipitation);
      return { d: this.dayLabel(d.datetime, i), ic: this._icon(d.condition, false),
        c: `<span class="rx">${p !== null && p >= 0.1 ? `${this.f(p, 1)} mm` : ""}</span>${this._range(los[i], his[i], wMin, wMax, tempColor(los[i]), tempColor(his[i]), `${this.f(los[i])}°`, `${this.f(his[i])}°`, i * 0.05)}` };
    });
    const a = m.a, ws = num(a.wind_speed), rh = num(a.humidity), uv = num(a.uv_index), pr = num(a.pressure);
    const at = m.apparent(m.t, rh, m.windMs(ws));
    const stats = this._stats([
      { l: "Sensación", v: `${this.f(at)}°`, go: "sensacion", ic: TABS[6][2] },
      { l: "Viento", v: `${this.f(ws)} ${this.wsUnit}`, s: num(a.wind_bearing) !== null ? `del ${CARD16[Math.round(num(a.wind_bearing) / 22.5) % 16]}` : "", go: "viento", ic: TABS[1][2] },
      { l: "Humedad", v: `${this.f(rh)} %`, go: "humedad", ic: TABS[5][2] },
      { l: "Índice UV", v: this.f(uv), s: uvInfo(uv)[1], go: "uv", ic: TABS[3][2] },
      { l: "Presión", v: `${this.f(pr)} hPa`, go: "presion", ic: TABS[7][2] },
      { l: "Nubosidad", v: num(a.cloud_coverage) !== null ? `${this.f(num(a.cloud_coverage))} %` : "–", go: "niebla", ic: '<path d="M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 18z"/>' },
    ]);
    return { html: this._card2("Próximas 24 horas", `<div class="chart c1"></div>`, TABS[0][2]) + this._card2(`Próximos ${days.length} días`, this._rows(rows), '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>') + this._card2("Ahora", stats, '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'), charts };
  }

  /* ===== Viento ===== */
  _p_viento() {
    const m = this.m, a = m.a, H = this.H, u = this.wsUnit;
    const ws = num(a.wind_speed), wb = num(a.wind_bearing), gust = num(a.wind_gust_speed);
    const kmh = this.kmh(ws) ?? 0, bf = BEAUFORT.find((b) => kmh < b[0])[1];
    const sp = this.col("wind_speed"), gu = this.col("wind_gust_speed"), dirs = this.col("wind_bearing");
    const hasG = this.has("wind_gust_speed");
    const iMax = this.argMax(hasG ? gu : sp);
    const card = wb === null ? "" : CARD16[Math.round(wb / 22.5) % 16];
    // Brujula
    let ticks = "";
    for (let d = 0; d < 360; d += 10) {
      const big = d % 90 === 0, r1 = big ? 64 : d % 30 === 0 ? 68 : 71;
      ticks += `<line x1="${(100 + r1 * Math.sin(d * RAD)).toFixed(1)}" y1="${(100 - r1 * Math.cos(d * RAD)).toFixed(1)}" x2="${(100 + 76 * Math.sin(d * RAD)).toFixed(1)}" y2="${(100 - 76 * Math.cos(d * RAD)).toFixed(1)}" stroke="rgba(255,255,255,${big ? 0.9 : 0.4})" stroke-width="${big ? 2 : 1}"/>`;
    }
    const lab = [["N", 0], ["E", 90], ["S", 180], ["O", 270]].map(([t, d]) => `<text x="${(100 + 52 * Math.sin(d * RAD)).toFixed(1)}" y="${(100 - 52 * Math.cos(d * RAD) + 5).toFixed(1)}" text-anchor="middle" font-size="14" font-weight="600">${t}</text>`).join("");
    const rot = wb === null ? 0 : (wb + 180) % 360;
    const compass = `<div class="gauge"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="88" fill="rgba(255,255,255,.08)" stroke="rgba(255,255,255,.25)"/>${ticks}${lab}
      <g class="rot" style="transform:rotate(0deg);transform-origin:100px 100px" data-rot="${rot}"><path d="M100 30 L110 62 L100 56 L90 62Z" fill="#fff"/><path d="M100 170 L104 140 L96 140Z" fill="rgba(255,255,255,.55)"/><line x1="100" y1="58" x2="100" y2="140" stroke="rgba(255,255,255,.55)" stroke-width="2"/></g>
      <circle cx="100" cy="100" r="30" fill="rgba(10,20,40,.55)"/><text x="100" y="101" text-anchor="middle" font-size="22" font-weight="600">${this.f(ws)}</text><text x="100" y="117" text-anchor="middle" font-size="11" opacity=".8">${u}</text></svg></div>`;
    const big = `<div class="big">${compass}<div class="bigt"><div class="bv">${this.f(ws)}<span class="bu">${u}</span></div><div class="bd">${bf}</div>
      <div class="bi">${wb !== null ? `Sopla del ${card} (${this.f(wb)}°).` : ""} ${gust !== null ? `Rachas de ${this.f(gust)} ${u}.` : ""} ${iMax >= 0 ? `Máximo en 24 h: <b>${this.f((hasG ? gu : sp)[iMax])} ${u}</b> ${iMax === 0 ? "ahora" : `a las ${m.time(H[iMax].datetime)}`}.` : ""}</div></div></div>`;
    const avg = sp.filter((v) => v !== null);
    const stats = this._stats([
      { l: "Ahora", v: `${this.f(ws)} ${u}`, s: card ? `del ${card}` : "" },
      hasG || gust !== null ? { l: "Rachas", v: `${this.f(gust ?? gu[0])} ${u}` } : null,
      { l: "Máx. 24 h", v: `${this.f(Math.max(...avg))} ${u}`, s: iMax >= 0 ? m.time(H[this.argMax(sp)].datetime) : "" },
      { l: "Media 24 h", v: `${this.f(avg.reduce((x, y) => x + y, 0) / (avg.length || 1))} ${u}` },
    ]);
    const charts = [{ sel: ".c1", spec: {
      x: H.map((h) => h.datetime), h: 230, min: 0, dirs,
      series: [
        { name: "Viento", v: sp, kind: "area", color: "#5DCAA5", fill: "#5DCAA5", colorFn: (v) => windColor(this.kmh(v)), fmt: (v) => `${this.f(v)} ${u}` },
        ...(hasG ? [{ name: "Rachas", v: gu, kind: "dash", color: "#fff", fmt: (v) => `${this.f(v)} ${u}` }] : []),
      ],
      tipExtra: (i) => (dirs[i] !== null ? `<i style="background:transparent"></i>${CARD16[Math.round(dirs[i] / 22.5) % 16]}` : ""),
    } }];
    const days = m.daily.slice(0, 10);
    const dv = days.map((d) => this.dayVal(d, "wind_speed", "max"));
    const dmax = Math.max(1, ...dv.filter((v) => v !== null));
    const rows = days.map((d, i) => {
      const b = num(d.wind_bearing);
      return { d: this.dayLabel(d.datetime, i), ic: b !== null ? this._arrowSvg((b + 180) % 360, 24) : "", c: this._bar(dv[i], dmax, windColor(this.kmh(dv[i]) ?? 0), dv[i] === null ? "–" : `${this.f(dv[i])} ${u}`, i * 0.05, b !== null ? `<span class="rx" style="color:#fff;opacity:.75;min-width:34px">${CARD16[Math.round(b / 22.5) % 16]}</span>` : "") };
    });
    const scale = `<div class="scale">${[["#9FE1CB", "Flojo", "< 12"], ["#5DCAA5", "Moderado", "12–29"], ["#FACC15", "Fresco", "29–50"], ["#FB923C", "Fuerte", "50–75"], ["#EF4444", "Temporal", "> 75"]].map(([c, t, r]) => `<span style="border-color:${c}"><b>${t}</b>${r} km/h</span>`).join("")}</div>`;
    return { html: this._card2("", big) + this._card2("Próximas 24 horas", `<div class="chart c1"></div>`, TABS[1][2], hasG ? `<span class="est">línea discontinua: rachas</span>` : "") + this._card2("Días", this._rows(rows), TABS[1][2]) + this._card2("Resumen", stats + scale), charts };
  }

  /* ===== Lluvia ===== */
  _p_lluvia() {
    const m = this.m, H = this.H;
    const pp = this.col("precipitation"), pb = this.col("precipitation_probability");
    const hasPb = this.has("precipitation_probability");
    const wet = ["rainy", "pouring", "lightning-rainy", "snowy", "snowy-rainy", "hail"];
    const tot = pp.reduce((s, v) => s + (v ?? 0), 0);
    const hrs = pp.filter((v) => v !== null && v >= 0.1).length;
    const iMax = this.argMax(pp);
    const iNext = H.findIndex((h, i) => (pp[i] ?? 0) >= 0.1 || (pb[i] ?? 0) >= 50 || wet.includes(h.condition));
    const nowWet = wet.includes(m.cond);
    let headline, detail;
    if (nowWet) { headline = "Está lloviendo"; const iEnd = H.findIndex((h, i) => i > 0 && (pp[i] ?? 0) < 0.1 && !wet.includes(h.condition)); detail = iEnd > 0 ? `Debería parar hacia las <b>${m.time(H[iEnd].datetime)}</b>.` : "Seguirá lloviendo las próximas horas."; }
    else if (iNext >= 0) { headline = `Lluvia hacia las ${m.time(H[iNext].datetime)}`; detail = `Se esperan <b>${this.f(tot, 1)} mm</b> en las próximas 24 h.`; }
    else { headline = "Sin lluvia prevista"; detail = "No se espera precipitación en las próximas 24 horas."; }
    const inten = (v) => (v < 2 ? "débil" : v < 15 ? "moderada" : v < 30 ? "fuerte" : "muy fuerte");
    const drop = `<div class="gauge"><svg viewBox="0 0 200 170"><defs><clipPath id="dc${WWC_GID}"><path d="M100 12c32 38 56 70 56 98a56 56 0 0 1-112 0c0-28 24-60 56-98z"/></clipPath></defs>
      <path d="M100 12c32 38 56 70 56 98a56 56 0 0 1-112 0c0-28 24-60 56-98z" fill="rgba(255,255,255,.1)" stroke="rgba(255,255,255,.6)" stroke-width="2"/>
      <g clip-path="url(#dc${WWC_GID})"><rect class="rot" x="30" y="${(166 - clamp(tot / 20, 0.04, 1) * 150).toFixed(1)}" width="140" height="170" fill="#5AB0FF" opacity=".75" style="transform:translateY(160px)" data-rot="0"/></g>
      <text x="100" y="118" text-anchor="middle" font-size="26" font-weight="600">${this.f(tot, 1)}</text><text x="100" y="136" text-anchor="middle" font-size="12" opacity=".85">mm en 24 h</text></svg></div>`;
    const big = `<div class="big">${drop}<div class="bigt"><div class="bd" style="font-size:22px;margin:0">${headline}</div><div class="bi">${detail}${iMax >= 0 && pp[iMax] >= 0.1 ? ` Hora más intensa: <b>${m.time(H[iMax].datetime)}</b> (${this.f(pp[iMax], 1)} mm, ${inten(pp[iMax])}).` : ""}</div></div></div>`;
    const stats = this._stats([
      { l: "Total 24 h", v: `${this.f(tot, 1)} mm` },
      { l: "Horas con lluvia", v: String(hrs) },
      { l: "Máx. en 1 h", v: `${this.f(iMax >= 0 ? pp[iMax] : 0, 1)} mm`, s: iMax >= 0 && pp[iMax] > 0 ? m.time(H[iMax].datetime) : "" },
      hasPb ? { l: "Prob. máxima", v: `${this.f(Math.max(...pb.filter((v) => v !== null)))} %` } : null,
    ]);
    const pmax = Math.max(2, ...pp.filter((v) => v !== null));
    const charts = [{ sel: ".c1", spec: {
      x: H.map((h) => h.datetime), h: 220, min: 0, max: niceTicks(0, pmax, 4).hi,
      icons: H.map((h) => wIcon(h.condition, m.isNightAt(h.datetime, m.sun))),
      series: [
        { name: "", v: pp.map((v) => v ?? 0), kind: "bar", colorFn: (v) => (v < 2 ? "#7CC0FF" : v < 15 ? "#3B8FF0" : "#7F77DD"), fmt: (v) => `${this.f(v, 1)} mm` },
        ...(hasPb ? [{ name: "Prob.", v: pb, kind: "line", axis: "r", color: "#fff", width: 1.8, fmt: (v) => `${this.f(v)} %` }] : []),
      ],
      right: hasPb ? { min: 0, max: 100, fmt: (v) => `${this.f(v)}%` } : null,
      yfmt: (v) => this.f(v, v % 1 ? 1 : 0),
    } }];
    const days = m.daily.slice(0, 10);
    const dv = days.map((d) => this.dayVal(d, "precipitation", "sum") ?? 0);
    const dmax = Math.max(2, ...dv);
    const rows = days.map((d, i) => {
      const pr = num(d.precipitation_probability);
      return { d: this.dayLabel(d.datetime, i), ic: this._icon(d.condition, false), c: this._bar(dv[i], dmax, "linear-gradient(90deg,#7CC0FF,#3B8FF0)", `${this.f(dv[i], 1)} mm`, i * 0.05, pr !== null ? `<span class="rx">${this.f(pr)} %</span>` : "") };
    });
    const scale = `<div class="scale">${[["#7CC0FF", "Débil", "< 2"], ["#3B8FF0", "Moderada", "2–15"], ["#7F77DD", "Fuerte", "15–30"], ["#C084FC", "Muy fuerte", "> 30"]].map(([c, t, r]) => `<span style="border-color:${c}"><b>${t}</b>${r} mm/h</span>`).join("")}</div>`;
    return { html: this._card2("", big) + this._card2("Próximas 24 horas", `<div class="chart c1"></div>`, TABS[2][2]) + this._card2("Días", this._rows(rows), TABS[2][2]) + this._card2("Resumen", stats + scale), charts };
  }

  /* ===== UV ===== */
  _uvEstimate(date, cond, cc) {
    const ll = this.latlon;
    if (!ll) return null;
    const el = sunAlt(new Date(date), ll[0], ll[1]);
    if (el <= 0) return 0;
    const clear = 12.5 * Math.pow(Math.sin(el * RAD), 2.42);
    const f = cc !== null && cc !== undefined ? 1 - 0.7 * Math.pow(cc / 100, 1.6) : COND_UV[cond] ?? 0.7;
    return Math.round(clear * f * 10) / 10;
  }
  _p_uv() {
    const m = this.m, H = this.H, a = m.a;
    const uvNow = num(m.config.uv_entity ? m.hass.states[m.config.uv_entity]?.state : a.uv_index);
    const real = this.has("uv_index");
    const est = !real;
    const uv = real ? this.col("uv_index") : H.map((h) => this._uvEstimate(h.datetime, h.condition, num(h.cloud_coverage)));
    const can = uv.some((v) => v !== null);
    const info = uvInfo(uvNow);
    const tips = { Bajo: "No hace falta protección especial. Puedes estar al aire libre sin problema.", Moderado: "Usa gafas de sol y crema SPF 30+ si vas a estar fuera mucho rato. Busca sombra al mediodía.", Alto: "Crema SPF 30+, sombrero y gafas. Reduce la exposición entre las 12:00 y las 16:00.", "Muy alto": "Protección extra: SPF 50+, ropa que cubra y evita el sol del mediodía.", Extremo: "Evita la exposición al sol. Protección máxima imprescindible." };
    const bands = UV_LEVELS.map((l, i) => [i === 0 ? 0 : UV_LEVELS[i - 1][0], Math.min(l[0], 12), l[2]]);
    const gauge = this._semi(uvNow ?? 0, 0, 12, bands, this.f(uvNow), info[1]);
    const iMax = this.argMax(uv);
    const prot = uv.map((v, i) => ((v ?? 0) >= 3 ? i : -1)).filter((i) => i >= 0);
    const big = `<div class="big">${gauge}<div class="bigt"><div class="bv">${this.f(uvNow)}</div><div class="bd" style="color:${info[2]}">${info[1]}</div><div class="bi">${tips[info[1]]}</div></div></div>`;
    const stats = this._stats([
      { l: "Ahora", v: this.f(uvNow), s: info[1] },
      can ? { l: est ? "Máx. estimado" : "Máx. 24 h", v: this.f(uv[iMax], 1), s: iMax >= 0 && uv[iMax] > 0 ? m.time(H[iMax].datetime) : "" } : null,
      can ? { l: "Protección", v: prot.length ? `${m.time(H[prot[0]].datetime)}–${m.time(new Date(new Date(H[prot[prot.length - 1]].datetime).getTime() + 3600e3))}` : "No necesaria", s: prot.length ? "UV 3 o más" : "UV por debajo de 3" } : null,
    ]);
    const charts = can ? [{ sel: ".c1", spec: {
      x: H.map((h) => h.datetime), h: 220, min: 0, max: Math.max(4, Math.ceil(Math.max(...uv.filter((v) => v !== null)) + 1)),
      bands: bands.map(([f, t, c], i) => [f, t, c, UV_LEVELS[i][1]]),
      series: [{ name: est ? "UV est." : "UV", v: uv, kind: "area", colorFn: (v) => uvInfo(v)[2], fill: "#FACC15", fmt: (v) => `${this.f(v, 1)} · ${uvInfo(v)[1]}` }],
    } }] : [];
    const days = m.daily.slice(0, 10);
    const ll = this.latlon;
    const dv = days.map((d) => {
      const v = num(d.uv_index);
      if (v !== null) return v;
      if (!ll) return null;
      const dd = new Date(d.datetime), st = sunTimes(new Date(dd.getFullYear(), dd.getMonth(), dd.getDate(), 12), ll[0], ll[1]);
      return st.noon ? this._uvEstimate(st.noon, d.condition, num(d.cloud_coverage)) : null;
    });
    const dEst = days.some((d) => num(d.uv_index) === null);
    const rows = days.map((d, i) => ({ d: this.dayLabel(d.datetime, i), ic: this._icon(d.condition, false), c: this._bar(dv[i], 12, uvInfo(dv[i])[2], dv[i] === null ? "–" : `${this.f(dv[i], 1)}`, i * 0.05, `<span class="rx" style="color:#fff;opacity:.75;min-width:70px">${dv[i] === null ? "" : uvInfo(dv[i])[1]}</span>`) }));
    const note = est ? `<div class="note" style="margin-top:10px">Met.no no da previsión del índice UV por horas. La curva es una <b>estimación</b> a partir de la altura del sol en tu ubicación y la nubosidad prevista.</div>` : "";
    const scale = `<div class="scale">${UV_LEVELS.map((l, i) => `<span style="border-color:${l[2]}"><b>${l[1]}</b>${i === 0 ? "0–2" : i === 4 ? "11+" : `${UV_LEVELS[i - 1][0]}–${l[0] - 1}`}</span>`).join("")}</div>`;
    return { html: this._card2("", big) + (can ? this._card2("Próximas 24 horas", `<div class="chart c1"></div>${note}`, TABS[3][2], est ? `<span class="est">estimado</span>` : "") : this._card2("Próximas 24 horas", `<div class="empty">Sin previsión UV. Añade <b>uv_entity</b> o configura la ubicación de Home Assistant.</div>`)) + this._card2("Máximo diario", this._rows(rows), TABS[3][2], dEst ? `<span class="est">estimado</span>` : "") + this._card2("Escala", stats + scale), charts };
  }

  /* ===== Niebla ===== */
  _fogRisk(cond, t, dew, rh, wsKmh) {
    if (cond === "fog") return 3;
    if (t === null || dew === null) return 0;
    const sp = t - dew;
    if (sp <= 0.8 && (wsKmh ?? 0) < 10 && (rh ?? 100) >= 95) return 2.6;
    if (sp <= 1.2 && (wsKmh ?? 0) < 12) return 2;
    if (sp <= 2.5 && (rh ?? 0) >= 85) return 1;
    return 0;
  }
  _p_niebla() {
    const m = this.m, H = this.H, a = m.a;
    const t = m.t, rh = num(a.humidity), dew = num(a.dew_point) ?? dewFrom(t, rh), ws = this.kmh(num(a.wind_speed));
    const temps = this.col("temperature"), hum = this.col("humidity"), dews0 = this.col("dew_point"), wsx = this.col("wind_speed");
    const dews = dews0.map((d, i) => d ?? dewFrom(temps[i], hum[i]));
    const hasDew = dews.some((v) => v !== null);
    const risk = H.map((h, i) => this._fogRisk(h.condition, temps[i], dews[i], hum[i], this.kmh(wsx[i])));
    const rNow = Math.round(this._fogRisk(m.cond, t, dew, rh, ws));
    const lvl = Math.min(3, Math.floor(rNow));
    const visEnt = m.config.visibility_entity && m.hass.states[m.config.visibility_entity];
    const iMax = this.argMax(risk);
    const sp = t !== null && dew !== null ? t - dew : null;
    const gauge = this._semi(Math.min(3, rNow), 0, 3, [[0, 1, "#5DCAA5"], [1, 2, "#FACC15"], [2, 3, "#FB923C"]], FOG_TXT[lvl], "riesgo");
    const insight = risk.some((r) => r >= 1) ? `Mayor riesgo hacia las <b>${m.time(H[iMax].datetime)}</b> (${FOG_TXT[Math.min(3, Math.floor(risk[iMax]))].toLowerCase()}).` : "Sin riesgo de niebla en las próximas 24 horas.";
    const big = `<div class="big">${gauge}<div class="bigt"><div class="bd" style="font-size:22px;margin:0">${lvl === 3 ? "Hay niebla ahora" : `Riesgo ${FOG_TXT[lvl].toLowerCase()}`}</div>
      <div class="bi">${sp !== null ? `Temperatura ${this.f(t, 1)}° y punto de rocío ${this.f(dew, 1)}°: <b>${this.f(sp, 1)}°</b> de diferencia.` : ""} ${insight}</div></div></div>`;
    const stats = this._stats([
      visEnt ? { l: "Visibilidad", v: `${this.f(num(visEnt.state), 1)} ${visEnt.attributes.unit_of_measurement || "km"}` } : null,
      { l: "Humedad", v: `${this.f(rh)} %`, go: "humedad" },
      { l: "Punto de rocío", v: `${this.f(dew, 1)}°` },
      { l: "Diferencia", v: `${this.f(sp, 1)}°`, s: sp !== null && sp <= 2.5 ? "cerca de saturar" : "aire seco" },
      { l: "Viento", v: `${this.f(num(a.wind_speed))} ${this.wsUnit}`, go: "viento", s: (ws ?? 0) < 10 ? "en calma: favorece la niebla" : "dispersa la niebla" },
    ]);
    const charts = [{ sel: ".c1", spec: {
      x: H.map((h) => h.datetime), h: 150, min: 0, max: 3, ticks: 3, yfmt: (v) => ["", "Media", "Alta", "Niebla"][v] ?? "",
      series: [{ name: "Riesgo", v: risk.map((r) => Math.max(0.15, r)), kind: "bar", colorFn: (v) => FOG_COL[Math.min(3, Math.floor(v))], fmt: (v) => FOG_TXT[Math.min(3, Math.floor(v))] }],
    } }];
    if (hasDew) charts.push({ sel: ".c2", spec: {
      x: H.map((h) => h.datetime), h: 210, minSpan: 4,
      series: [
        { name: "Temp.", v: temps, kind: "line", color: "#FACC15", fmt: (v) => `${this.f(v, 1)}°` },
        { name: "Rocío", v: dews, kind: "area", color: "#7CC0FF", fill: "#7CC0FF", fmt: (v) => `${this.f(v, 1)}°` },
      ],
      yfmt: (v) => `${this.f(v)}°`,
      tipExtra: (i) => (temps[i] !== null && dews[i] !== null ? `<i style="background:transparent"></i>Δ <b>${this.f(temps[i] - dews[i], 1)}°</b>` : ""),
    } });
    const note = `<div class="note">La niebla se forma cuando el aire se enfría hasta el <b>punto de rocío</b>. Cuanto más se juntan las dos líneas, y con poco viento, más probable es. Met.no no da visibilidad: el riesgo se estima con temperatura, rocío, humedad y viento.</div>`;
    return { html: this._card2("", big) + this._card2("Riesgo por horas", `<div class="chart c1"></div>`, TABS[4][2]) + (hasDew ? this._card2("Temperatura y punto de rocío", `<div class="chart c2"></div>`, TABS[5][2]) : "") + this._card2("Condiciones", stats) + this._card2("Cómo se calcula", note), charts };
  }

  /* ===== Humedad ===== */
  _p_humedad() {
    const m = this.m, H = this.H, a = m.a;
    const rh = num(a.humidity), dew = num(a.dew_point) ?? dewFrom(m.t, rh);
    const hum = this.col("humidity");
    const comfort = dew === null ? ["–", ""] : dew < 10 ? ["Seco y agradable", "El aire está seco; la sensación es fresca."] : dew < 16 ? ["Confortable", "Humedad agradable para la mayoría de la gente."] : dew < 20 ? ["Algo húmedo", "Se empieza a notar la humedad en el ambiente."] : dew < 24 ? ["Bochornoso", "Ambiente pegajoso e incómodo."] : ["Muy bochornoso", "Sensación opresiva; cuidado con el esfuerzo físico."];
    const c = 2 * Math.PI * 70, p = clamp((rh ?? 0) / 100, 0, 1);
    const ring = `<div class="gauge"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="70" fill="none" stroke="rgba(255,255,255,.15)" stroke-width="16"/>
      <circle class="rot" cx="100" cy="100" r="70" fill="none" stroke="#7CC0FF" stroke-width="16" stroke-linecap="round" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" style="transform:rotate(-450deg);transform-origin:100px 100px" data-rot="-90"/>
      <text x="100" y="104" text-anchor="middle" font-size="34" font-weight="500">${this.f(rh)}<tspan font-size="16" dx="2">%</tspan></text><text x="100" y="126" text-anchor="middle" font-size="12" opacity=".8">humedad</text></svg></div>`;
    const big = `<div class="big">${ring}<div class="bigt"><div class="bd" style="font-size:22px;margin:0">${comfort[0]}</div><div class="bi">${comfort[1]} Punto de rocío: <b>${this.f(dew, 1)}°</b>.</div></div></div>`;
    const hv = hum.filter((v) => v !== null);
    const stats = this._stats([
      { l: "Ahora", v: `${this.f(rh)} %` },
      hv.length ? { l: "Máx. 24 h", v: `${this.f(Math.max(...hv))} %`, s: m.time(H[this.argMax(hum)].datetime) } : null,
      hv.length ? { l: "Mín. 24 h", v: `${this.f(Math.min(...hv))} %`, s: m.time(H[this.argMin(hum)].datetime) } : null,
      { l: "Punto de rocío", v: `${this.f(dew, 1)}°`, go: "niebla" },
    ]);
    const charts = hv.length ? [{ sel: ".c1", spec: { x: H.map((h) => h.datetime), h: 210, min: 0, max: 100, series: [{ name: "Humedad", v: hum, kind: "area", color: "#7CC0FF", fill: "#7CC0FF", fmt: (v) => `${this.f(v)} %` }], yfmt: (v) => `${this.f(v)}%` } }] : [];
    const days = m.daily.slice(0, 10);
    const dv = days.map((d) => this.dayVal(d, "humidity", "avg"));
    const rows = days.filter((d, i) => dv[i] !== null).map((d) => { const i = days.indexOf(d); return { d: this.dayLabel(d.datetime, i), ic: this._icon(d.condition, false), c: this._bar(dv[i], 100, "linear-gradient(90deg,#9FD4FF,#3B8FF0)", `${this.f(dv[i])} %`, i * 0.05) }; });
    const scale = `<div class="scale">${[["#5DCAA5", "Seco", "< 10°"], ["#9FE1CB", "Confortable", "10–16°"], ["#FACC15", "Húmedo", "16–20°"], ["#FB923C", "Bochorno", "> 20°"]].map(([cc, t, r]) => `<span style="border-color:${cc}"><b>${t}</b>rocío ${r}</span>`).join("")}</div>`;
    return { html: this._card2("", big) + (hv.length ? this._card2("Próximas 24 horas", `<div class="chart c1"></div>`, TABS[5][2]) : "") + (rows.length ? this._card2("Media diaria", this._rows(rows), TABS[5][2]) : "") + this._card2("Confort", stats + scale), charts };
  }

  /* ===== Sensacion termica ===== */
  _p_sensacion() {
    const m = this.m, H = this.H, a = m.a;
    const rhN = num(a.humidity), wsN = num(a.wind_speed);
    const at = m.apparent(m.t, rhN, m.windMs(wsN));
    const temps = this.col("temperature"), hum = this.col("humidity"), wsx = this.col("wind_speed");
    const ats = temps.map((t, i) => (t === null ? null : m.apparent(t, hum[i] ?? rhN, m.windMs(wsx[i] ?? wsN))));
    const diff = at !== null && m.t !== null ? at - m.t : 0;
    const why = Math.abs(diff) < 1 ? "Se nota prácticamente igual que la temperatura real." : diff < 0 ? `Se nota <b>${this.f(-diff)}° más fría</b>${(this.kmh(wsN) ?? 0) > 10 ? " sobre todo por el viento" : ""}.` : `Se nota <b>${this.f(diff)}° más cálida</b> por la humedad.`;
    const th = `<div class="gauge"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="80" fill="${tempColor(at ?? 0)}" opacity=".25"/><circle cx="100" cy="100" r="62" fill="${tempColor(at ?? 0)}" opacity=".35"/>
      <text x="100" y="108" text-anchor="middle" font-size="40" font-weight="300">${this.f(at)}°</text><text x="100" y="132" text-anchor="middle" font-size="12" opacity=".85">real ${this.f(m.t, 1)}°</text></svg></div>`;
    const big = `<div class="big">${th}<div class="bigt"><div class="bv">${this.f(at)}<span class="bu">°</span></div><div class="bd">Sensación térmica</div><div class="bi">${why}</div></div></div>`;
    const av = ats.filter((v) => v !== null);
    const stats = this._stats([
      { l: "Ahora", v: `${this.f(at)}°`, s: `real ${this.f(m.t, 1)}°` },
      av.length ? { l: "Mín. 24 h", v: `${this.f(Math.min(...av))}°`, s: m.time(H[this.argMin(ats)].datetime) } : null,
      av.length ? { l: "Máx. 24 h", v: `${this.f(Math.max(...av))}°`, s: m.time(H[this.argMax(ats)].datetime) } : null,
      { l: "Viento", v: `${this.f(wsN)} ${this.wsUnit}`, go: "viento" },
      { l: "Humedad", v: `${this.f(rhN)} %`, go: "humedad" },
    ]);
    const charts = [{ sel: ".c1", spec: {
      x: H.map((h) => h.datetime), h: 230, minSpan: 4,
      icons: H.map((h) => wIcon(h.condition, m.isNightAt(h.datetime, m.sun))),
      series: [
        { name: "Sensación", v: ats, kind: "area", colorFn: tempColor, fill: "#fff", dotColor: "#fff", fmt: (v) => `${this.f(v)}°` },
        { name: "Real", v: temps, kind: "dash", color: "#fff", fmt: (v) => `${this.f(v, 1)}°` },
      ],
      yfmt: (v) => `${this.f(v)}°`,
    } }];
    const days = m.daily.slice(0, 10);
    const rows0 = days.map((d) => {
      const hi = num(d.temperature), lo = num(d.templow) ?? hi;
      const rh = this.dayVal(d, "humidity", "avg") ?? rhN, ws = this.dayVal(d, "wind_speed", "avg") ?? wsN;
      return [m.apparent(lo, rh, m.windMs(ws)), m.apparent(hi, rh, m.windMs(ws))];
    });
    const all = rows0.flat().filter((v) => v !== null);
    const mn = Math.min(...all), mx = Math.max(...all);
    const rows = days.map((d, i) => ({ d: this.dayLabel(d.datetime, i), ic: this._icon(d.condition, false), c: this._range(rows0[i][0], rows0[i][1], mn, mx, tempColor(rows0[i][0]), tempColor(rows0[i][1]), `${this.f(rows0[i][0])}°`, `${this.f(rows0[i][1])}°`, i * 0.05) }));
    const note = `<div class="note">Se calcula con la fórmula de <b>temperatura aparente</b> (Steadman), que combina temperatura, humedad y viento. El viento enfría la sensación y la humedad alta la hace más bochornosa.</div>`;
    return { html: this._card2("", big) + this._card2("Próximas 24 horas", `<div class="chart c1"></div>`, TABS[6][2], `<span class="est">discontinua: temperatura real</span>`) + this._card2("Días (mín. y máx. de sensación)", this._rows(rows), TABS[6][2]) + this._card2("Factores", stats) + this._card2("Cómo se calcula", note), charts };
  }

  /* ===== Presion ===== */
  _p_presion() {
    const m = this.m, H = this.H, a = m.a, u = a.pressure_unit || "hPa";
    const p = num(a.pressure), ps = this.col("pressure");
    const has = ps.some((v) => v !== null);
    const i3 = Math.min(3, ps.length - 1);
    const d3 = has && p !== null && ps[i3] !== null ? ps[i3] - p : null;
    const trend = d3 === null ? null : d3 >= 1 ? ["Subiendo", "↗", "Tiempo estable o mejorando."] : d3 <= -1 ? ["Bajando", "↘", d3 <= -3 ? "Bajada rápida: posible empeoramiento y viento." : "Puede llegar tiempo más inestable."] : ["Estable", "→", "Sin cambios importantes a la vista."];
    const lvl = p === null ? "" : p < 1000 ? "Presión baja: tiempo inestable" : p > 1020 ? "Presión alta: tiempo estable" : "Presión normal";
    const gauge = this._semi(p ?? 1013, 970, 1050, [[970, 1000, "#7CC0FF"], [1000, 1020, "#5DCAA5"], [1020, 1050, "#FACC15"]], this.f(p), u);
    const big = `<div class="big">${gauge}<div class="bigt"><div class="bv">${this.f(p)}<span class="bu">${u}</span></div><div class="bd">${trend ? `${trend[1]} ${trend[0]}` : lvl}</div>
      <div class="bi">${lvl}.${trend ? ` ${trend[2]} (${d3 > 0 ? "+" : ""}${this.f(d3, 1)} ${u} en 3 h)` : ""}</div></div></div>`;
    const pv = ps.filter((v) => v !== null);
    const stats = this._stats([
      { l: "Ahora", v: `${this.f(p)} ${u}` },
      trend ? { l: "Tendencia 3 h", v: `${trend[1]} ${d3 > 0 ? "+" : ""}${this.f(d3, 1)}`, s: trend[0] } : null,
      pv.length ? { l: "Máx. 24 h", v: `${this.f(Math.max(...pv))}`, s: m.time(H[this.argMax(ps)].datetime) } : null,
      pv.length ? { l: "Mín. 24 h", v: `${this.f(Math.min(...pv))}`, s: m.time(H[this.argMin(ps)].datetime) } : null,
    ]);
    const charts = has ? [{ sel: ".c1", spec: { x: H.map((h) => h.datetime), h: 210, minSpan: 6, series: [{ name: "Presión", v: ps, kind: "area", color: "#C4B5FD", fill: "#C4B5FD", fmt: (v) => `${this.f(v, 1)} ${u}` }], yfmt: (v) => this.f(v) } }] : [];
    const days = m.daily.slice(0, 10);
    const dv = days.map((d) => this.dayVal(d, "pressure", "avg"));
    const dvv = dv.filter((v) => v !== null);
    const lo = Math.min(...dvv, p ?? 1013) - 2, hi = Math.max(...dvv, p ?? 1013) + 2;
    const rows = days.filter((d, i) => dv[i] !== null).map((d) => { const i = days.indexOf(d); return { d: this.dayLabel(d.datetime, i), ic: this._icon(d.condition, false), c: this._bar(dv[i] - lo, hi - lo, "linear-gradient(90deg,#A5B4FC,#C4B5FD)", `${this.f(dv[i])} ${u}`, i * 0.05) }; });
    const scale = `<div class="scale">${[["#7CC0FF", "Baja", "< 1000"], ["#5DCAA5", "Normal", "1000–1020"], ["#FACC15", "Alta", "> 1020"]].map(([c, t, r]) => `<span style="border-color:${c}"><b>${t}</b>${r} hPa</span>`).join("")}</div>`;
    return { html: this._card2("", big) + (has ? this._card2("Próximas 24 horas", `<div class="chart c1"></div>`, TABS[7][2]) : this._card2("Próximas 24 horas", `<div class="empty">La integración no da previsión de presión por horas.</div>`)) + (rows.length ? this._card2("Media diaria", this._rows(rows), TABS[7][2]) : "") + this._card2("Resumen", stats + scale), charts };
  }

  /* ===== Sol ===== */
  _p_sol() {
    const m = this.m, ll = this.latlon, now = new Date();
    const dur = (ms) => { const mm = Math.round(ms / 60000); return `${Math.floor(mm / 60)} h ${String(mm % 60).padStart(2, "0")} min`; };
    let rise, set, noon, elevMax = null;
    if (ll) {
      const t = sunTimes(new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12), ll[0], ll[1]);
      rise = t.rise; set = t.set; noon = t.noon; elevMax = sunAlt(noon, ll[0], ll[1]);
    } else {
      rise = m.sun.rise; set = m.sun.set;
      if (rise && set && rise > set) rise = new Date(rise.getTime() - DAYMS);
      noon = rise && set ? new Date((rise.getTime() + set.getTime()) / 2) : null;
    }
    if (!rise || !set) return { html: this._card2("", `<div class="empty">No hay datos del sol. Comprueba la entidad sun.sun o la ubicación de Home Assistant.</div>`), charts: [] };
    const len = set - rise;
    const f = clamp((now - rise) / len, 0, 1), isDay = now >= rise && now <= set;
    // Arco solar
    const W = 320, cx = 160, cy = 130, rx = 130, ry = 100;
    const pos = (fr) => { const ang = Math.PI * (1 - fr); return [cx + rx * Math.cos(ang), cy - ry * Math.sin(ang)]; };
    const [sx, sy] = pos(f);
    const arcFull = `M${cx - rx} ${cy} A${rx} ${ry} 0 0 1 ${cx + rx} ${cy}`;
    let arcDone = "";
    if (f > 0.001) arcDone = `M${cx - rx} ${cy} A${rx} ${ry} 0 0 1 ${sx.toFixed(1)} ${sy.toFixed(1)}`;
    const gold = new Date(set.getTime() - 45 * 60e3);
    const svg = `<svg viewBox="0 0 ${W} 170" style="width:100%;max-width:520px;display:block;margin:0 auto;overflow:visible">
      <defs><radialGradient id="sg${WWC_GID}"><stop offset="0" stop-color="#FFE08A" stop-opacity=".9"/><stop offset="1" stop-color="#FFE08A" stop-opacity="0"/></radialGradient></defs>
      <path d="${arcFull}" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="2" stroke-dasharray="4 5"/>
      ${arcDone ? `<path class="crv" pathLength="1" d="${arcDone}" fill="none" stroke="#FFC83D" stroke-width="3" stroke-linecap="round"/>` : ""}
      <line x1="8" x2="${W - 8}" y1="${cy}" y2="${cy}" stroke="rgba(255,255,255,.5)" stroke-width="1.5"/>
      ${isDay ? `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="24" fill="url(#sg${WWC_GID})"/><circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="10" fill="#FFD25A" stroke="#fff" stroke-width="2"/>` : `<g transform="translate(${cx - 14} ${cy + 4}) scale(.9)">${moonSvg()}</g>`}
      <text x="${cx - rx}" y="${cy + 22}" text-anchor="middle" fill="#fff" font-size="13" font-weight="600">${m.time(rise)}</text><text x="${cx - rx}" y="${cy + 37}" text-anchor="middle" fill="#fff" font-size="11" opacity=".75">amanecer</text>
      <text x="${cx + rx}" y="${cy + 22}" text-anchor="middle" fill="#fff" font-size="13" font-weight="600">${m.time(set)}</text><text x="${cx + rx}" y="${cy + 37}" text-anchor="middle" fill="#fff" font-size="11" opacity=".75">ocaso</text>
    </svg>`;
    let status;
    if (isDay) status = `Quedan <b>${dur(set - now)}</b> de luz.`;
    else if (now < rise) status = `Amanece en <b>${dur(rise - now)}</b>.`;
    else {
      const nr = ll ? sunTimes(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12), ll[0], ll[1]).rise : m.sun.rise;
      status = nr ? `Amanece mañana a las <b>${m.time(nr)}</b>, en ${dur(nr - now)}.` : "Es de noche.";
    }
    let vsY = "";
    if (ll) {
      const y = sunTimes(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12), ll[0], ll[1]);
      if (y.rise && y.set) { const ds = Math.round((len - (y.set - y.rise)) / 1000); vsY = `${ds >= 0 ? "+" : "−"}${Math.floor(Math.abs(ds) / 60)} min ${Math.abs(ds) % 60} s respecto a ayer.`; }
    }
    const big = `${svg}<div style="text-align:center;margin-top:6px"><div class="bd" style="font-size:20px">${dur(len)} de luz</div><div class="bi">${status} ${vsY}</div></div>`;
    const stats = this._stats([
      { l: "Amanecer", v: m.time(rise) },
      { l: "Mediodía solar", v: noon ? m.time(noon) : "–", s: elevMax !== null ? `sol a ${this.f(elevMax)}° de altura` : "" },
      { l: "Ocaso", v: m.time(set) },
      { l: "Hora dorada", v: `${m.time(gold)}–${m.time(set)}`, s: "luz cálida para fotos" },
    ]);
    let rows = "";
    if (ll) {
      const items = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, 12), t = sunTimes(d, ll[0], ll[1]);
        if (!t.rise) continue;
        const d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, 0).getTime();
        const l = ((t.rise - d0) / DAYMS) * 100, w = ((t.set - t.rise) / DAYMS) * 100;
        items.push({ d: this.dayLabel(d, i), ic: "", c: `<span class="rl">${m.time(t.rise)}</span><div class="rb"><i style="left:${l.toFixed(1)}%;width:${w.toFixed(1)}%;background:linear-gradient(90deg,#FB923C,#FFD25A 50%,#FB923C);animation-delay:${i * 0.05}s"></i></div><span class="rh">${m.time(t.set)}</span><span class="rx" style="color:#fff;opacity:.75;min-width:62px">${dur(t.set - t.rise).replace(" min", "′").replace(" h ", "h ")}</span>` });
      }
      rows = this._card2("Próximos días", this._rows(items), TABS[8][2]);
    }
    return { html: this._card2("", big) + this._card2("Hoy", stats, TABS[3][2]) + rows, charts: [] };
  }
}

/* Reutiliza las particulas y rayos de la tarjeta */
["_sizeCanvas", "_initParticles", "_startFx", "_stopFx", "_scheduleBolt"].forEach((fn) => { WeatherWowDialog.prototype[fn] = WeatherWowCard.prototype[fn]; });
if (!customElements.get("weather-wow-dialog")) customElements.define("weather-wow-dialog", WeatherWowDialog);


/* =====================================================================
 * Editor visual (Editar panel → Añadir tarjeta → Weather WOW Card)
 * ===================================================================== */
const LAYOUT_OPTS = [
  { value: "auto", label: "Automático" },
  { value: "compact", label: "Compacta · 2 filas" },
  { value: "full", label: "Completa · 3 filas" },
  { value: "large", label: "Grande · 4 filas" },
];
const WWC_DEFAULTS = { layout_phone: "auto", layout_tablet: "auto", layout_desktop: "auto", theme: "auto", solid: true, sun_entity: "sun.sun", show_tabs: true, animations: true, default_page: "now", autoplay: 0, tap_action: "fullscreen" };
const WWC_LABELS = {
  entity: "Entidad del tiempo", layout_phone: "Diseño en el teléfono", layout_tablet: "En la tablet", layout_desktop: "En el ordenador", name: "Nombre", theme: "Tema", solid: "Superficies sólidas",
  tap_action: "Al tocar la tarjeta", default_page: "Página inicial", autoplay: "Cambio automático de página",
  show_tabs: "Mostrar pestañas", animations: "Animaciones",
  sun_entity: "Entidad del sol", uv_entity: "Sensor UV (opcional)", visibility_entity: "Sensor de visibilidad (opcional)",
};
const WWC_HELPERS = {
  layout_phone: "Automático elige el diseño según el alto de la tarjeta. Un diseño fijo ajusta el alto solo en ese dispositivo.",
  autoplay: "Segundos entre páginas. 0 lo desactiva.",
  theme: "Automático cambia entre claro y oscuro con el tema de Home Assistant.",
  solid: "Recuadros opacos con el tono del cielo: más contraste y más fluidez. Desactívalo para el efecto cristal translúcido.",
  visibility_entity: "Si lo indicas, sustituye al riesgo de niebla estimado.",
};

class WeatherWowCardEditor extends HTMLElement {
  setConfig(config) { this._config = { ...config }; this._render(); }
  set hass(hass) { this._hass = hass; if (this._form) this._form.hass = hass; else this._render(); }

  _schema() {
    const sel = (options, mode = "dropdown") => ({ select: { mode, options } });
    return [
      { name: "entity", required: true, selector: { entity: { domain: "weather" } } },
      { type: "grid", name: "layouts", flatten: true, schema: ["phone", "tablet", "desktop"].map((d) => ({ name: `layout_${d}`, selector: sel(LAYOUT_OPTS) })) },
      { name: "theme", selector: sel([{ value: "auto", label: "Automático" }, { value: "light", label: "Siempre claro" }, { value: "dark", label: "Siempre oscuro" }]) },
      { name: "solid", selector: { boolean: {} } },
      { name: "name", selector: { text: {} } },
      { type: "expandable", name: "behavior", title: "Comportamiento", flatten: true, schema: [
        { name: "tap_action", selector: sel([{ value: "fullscreen", label: "Abrir pantalla completa" }, { value: "more-info", label: "Más información de Home Assistant" }, { value: "none", label: "Nada" }]) },
        { name: "default_page", selector: sel([{ value: "now", label: "Ahora" }, { value: "hourly", label: "Horas" }, { value: "daily", label: "Semana" }]) },
        { name: "autoplay", selector: { number: { min: 0, max: 30, step: 1, mode: "slider", unit_of_measurement: "s" } } },
        { type: "grid", name: "toggles", flatten: true, schema: [{ name: "show_tabs", selector: { boolean: {} } }, { name: "animations", selector: { boolean: {} } }] },
      ] },
      { type: "expandable", name: "sensors", title: "Sensores opcionales", flatten: true, schema: [
        { name: "sun_entity", selector: { entity: { domain: "sun" } } },
        { name: "uv_entity", selector: { entity: { domain: "sensor" } } },
        { name: "visibility_entity", selector: { entity: { domain: "sensor" } } },
      ] },
    ];
  }

  _render() {
    if (!this._hass || !this._config) return;
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => WWC_LABELS[s.name] ?? s.name;
      this._form.computeHelper = (s) => WWC_HELPERS[s.name];
      this._form.addEventListener("value-changed", (ev) => {
        ev.stopPropagation();
        const prev = this._config;
        const cfg = { ...prev, ...ev.detail.value };
        Object.keys(cfg).forEach((k) => {
          if (cfg[k] === "" || cfg[k] === undefined || cfg[k] === null) delete cfg[k];
          else if (k in WWC_DEFAULTS && cfg[k] === WWC_DEFAULTS[k]) delete cfg[k];
        });
        // Diseño por dispositivo: el alto lo decide la tarjeta en cada dispositivo,
        // asi que se quita el alto fijo de la cuadricula (se conserva el ancho)
        const devKeys = ["layout_phone", "layout_tablet", "layout_desktop"];
        if (devKeys.some((k) => (ev.detail.value[k] ?? "auto") !== (this._devVals?.[k] ?? "auto"))) {
          delete cfg.layout;
          if (cfg.grid_options) {
            const { rows, ...rest } = cfg.grid_options;
            if (Object.keys(rest).length) cfg.grid_options = rest; else delete cfg.grid_options;
          }
        }
        this._config = cfg;
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: cfg }, bubbles: true, composed: true }));
      });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    // Configuraciones antiguas con "layout" se muestran en los tres dispositivos
    const c = this._config, base = c.layout || "auto";
    this._devVals = { layout_phone: c.layout_phone ?? base, layout_tablet: c.layout_tablet ?? base, layout_desktop: c.layout_desktop ?? base };
    this._form.data = { ...WWC_DEFAULTS, ...this._config, ...this._devVals };
    this._form.schema = this._schema();
  }
}
if (!customElements.get("weather-wow-card-editor")) customElements.define("weather-wow-card-editor", WeatherWowCardEditor);

if (!customElements.get("weather-wow-card")) {
  customElements.define("weather-wow-card", WeatherWowCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "weather-wow-card",
    name: "Weather WOW Card",
    description: "Tiempo animado con escena viva. Diseño automático o de 2, 3 o 4 filas por dispositivo, y pantalla completa con 9 paneles.",
    preview: true,
    documentationURL: "",
  });
  console.info(`%c WEATHER-WOW-CARD %c v${WWC_VERSION} `, "background:#2B6FC2;color:#fff;border-radius:3px 0 0 3px;padding:2px 4px", "background:#FFC83D;color:#1B2A44;border-radius:0 3px 3px 0;padding:2px 4px");
}
