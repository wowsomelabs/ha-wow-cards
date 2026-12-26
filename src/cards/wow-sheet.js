/*
 * WOW sheet · the fullscreen view the newer cards open on a tap (loaded through `deps: ["sheet"]`).
 * The same view the older cards draw on their own: it grows out of the card, with the card's colour
 * as an aurora, a big value, range buttons (swipe sideways to change them), and the story of the
 * chosen range in boxes: a plain-language summary, charts you can scrub with a finger, figures and
 * lists. Escape, the close button or the back of the card close it.
 *
 * globalThis.__wowSheet
 *   open(card)      opens the view of a card. The card gives `_sheet()`, which returns
 *                   { name, sub, rgb, light, big, unit, chips, ranges, range, entity, art, control, build }:
 *                   build(range, t0, t1) resolves to the boxes to show, in order.
 *                   art() gives a drawing for the top, which the card keeps alive; control: true adds
 *                   the entity's own control (a slider, a list, a switch) and, for a door sensor that
 *                   stayed open, closing it by hand (wow-view.js).
 *                   card._sheetView is the open view; its refresh() redraws the head.
 *   tap(card, e)    the card's click: opens it unless tap_action says otherwise, or the click was on
 *                   one of the card's own controls.
 *                   A chip is [text or nodes, class, colour]; big: false leaves the value out.
 *                   rewind: { ids, mean, to(hass, t) } adds the time slider: moving it (or a finger on a
 *                   chart) gives `to` the home as it was at t, to draw it, and it returns the card that tells
 *                   the head; to(null) goes back to now. ids and mean are the entities it needs, from hist and mean.
 *   box, stats, ins, list, leg, empty, line, bars, lanes   DOM pieces for build(), which resolves to
 *                   an array of them. Texts only ever go in as text; <b>…</b> in a translation is bold.
 *   hist(hass, ids, t0, t1)             history as { id: [{ t, v, s }] } (v is the number, s the state).
 *   stat(hass, ids, t0, t1, period)     long-term statistics (hour, day, week or month).
 *   mean(hass, ids, t0, t1)             the same shape as hist, from the statistics (every 5 minutes up to
 *                   8 days, every hour beyond), for sensors that report every few seconds: { t, v, lo, hi },
 *                   where v holds from t. The ones without statistics come from their history.
 *   day(t)          the start of that day.
 *   tapSel(lang)    the selector for the editors' tap_action.
 */
(() => {
  const WI = globalThis.__wowI18n, V = globalThis.__wowView; // from wow-core.js and wow-view.js
  const MIN = 60e3, HR = 3600e3, DAY = 864e5;
  const RG = { "24h": DAY, "7d": 7 * DAY, "30d": 30 * DAY, "90d": 90 * DAY, "1y": 365 * DAY };
  const I18N = {
    en: { rw: "Slide back in time", play: "Play", pause: "Pause", now: "Now", r_30d_long: "the last 30 days", r_90d_long: "the last 90 days", r_1y_long: "the last year", r_30d: "30 days", r_90d: "90 days", r_1y: "1 year", no_data: "Nothing recorded in this period yet.", chart: "Chart. Move across it to see each value." },
    es: { rw: "Desliza para volver atrás", play: "Reproducir", pause: "Pausa", now: "Ahora", r_30d_long: "los últimos 30 días", r_90d_long: "los últimos 90 días", r_1y_long: "el último año", r_30d: "30 días", r_90d: "90 días", r_1y: "1 año", no_data: "Aún no hay nada guardado en este periodo.", chart: "Gráfica. Pasa el dedo por encima para ver cada valor." },
    ca: { rw: "Llisca per tornar enrere", play: "Reprodueix", pause: "Pausa", now: "Ara", r_30d_long: "els últims 30 dies", r_90d_long: "els últims 90 dies", r_1y_long: "l'últim any", r_30d: "30 dies", r_90d: "90 dies", r_1y: "1 any", no_data: "Encara no hi ha res desat en aquest període.", chart: "Gràfic. Passa-hi el dit per sobre per veure cada valor." },
    de: { rw: "Zurück in der Zeit schieben", play: "Abspielen", pause: "Pause", now: "Jetzt", r_30d_long: "den letzten 30 Tagen", r_90d_long: "den letzten 90 Tagen", r_1y_long: "dem letzten Jahr", r_30d: "30 Tage", r_90d: "90 Tage", r_1y: "1 Jahr", no_data: "Für diesen Zeitraum ist noch nichts gespeichert.", chart: "Diagramm. Fahre darüber, um jeden Wert zu sehen." },
    nl: { rw: "Schuif terug in de tijd", play: "Afspelen", pause: "Pauze", now: "Nu", r_30d_long: "de laatste 30 dagen", r_90d_long: "de laatste 90 dagen", r_1y_long: "het laatste jaar", r_30d: "30 dagen", r_90d: "90 dagen", r_1y: "1 jaar", no_data: "Voor deze periode is nog niets bewaard.", chart: "Grafiek. Beweeg erover om elke waarde te zien." },
    "zh-Hans": { rw: "滑动回到过去", play: "播放", pause: "暂停", now: "现在", r_30d_long: "过去 30 天", r_90d_long: "过去 90 天", r_1y_long: "过去一年", r_30d: "30 天", r_90d: "90 天", r_1y: "1 年", no_data: "这段时间还没有记录。", chart: "图表。在上面移动即可查看每个数值。" },
  };
  const T = (lg, k, v) => WI.t(I18N, lg, k, v);
  const f1 = (x) => (Math.round(x * 10) / 10).toString();
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const day = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  let GID = 0;

  const CSS = `
:host{position:fixed;inset:0;z-index:10000;display:block}
.ov{position:absolute;inset:0;background:#0a0c11;color:#fff;font-family:var(--ha-font-family-body,var(--primary-font-family,Roboto,-apple-system,"Segoe UI",sans-serif));-webkit-font-smoothing:antialiased;overflow:hidden}
.ov.closing{pointer-events:none}
.aur{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.aur i{position:absolute;border-radius:50%;filter:blur(80px);opacity:.3;animation:float 18s ease-in-out infinite alternate}
.aur i:nth-child(1){width:70vmax;height:70vmax;left:-25vmax;top:-35vmax;background:rgb(var(--rgb))}
.aur i:nth-child(2){width:55vmax;height:55vmax;right:-28vmax;top:15vh;background:rgb(var(--rgb));animation-duration:23s;opacity:.16}
.grid{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.025) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.025) 1px,transparent 1px);background-size:32px 32px;-webkit-mask-image:linear-gradient(180deg,#000,transparent 70%);mask-image:linear-gradient(180deg,#000,transparent 70%)}
.scroll{position:absolute;inset:0;overflow-y:auto;overscroll-behavior:contain}
.in{max-width:820px;margin:0 auto;padding:calc(env(safe-area-inset-top,0px) + 14px) 16px calc(env(safe-area-inset-bottom,0px) + 30px);box-sizing:border-box;animation:fadein .5s .12s both}
.top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.nm{font-size:20px;font-weight:500}
.dt{font-size:13px;opacity:.65;margin-top:2px}
.x{all:unset;cursor:pointer;width:38px;height:38px;border-radius:50%;background:rgba(255,255,255,.1);display:grid;place-items:center;flex:none;transition:transform .2s,background .2s}
.x:hover{background:rgba(255,255,255,.18)}.x:active{transform:scale(.9)}.x:focus-visible,.rg:focus-visible,.btn:focus-visible{outline:2px solid rgb(var(--rgb));outline-offset:2px}
.x svg{width:20px;height:20px}
.hero{display:flex;flex-direction:column;align-items:center;margin:18px 0 6px;text-align:center}
.big{display:flex;align-items:flex-start;font-size:clamp(60px,18vw,112px);font-weight:300;letter-spacing:-.045em;line-height:.95;font-variant-numeric:tabular-nums;text-shadow:0 0 40px rgba(var(--rgb),.55)}
.big.w{font-size:clamp(34px,9vw,58px);letter-spacing:-.02em;font-weight:400}
.big .u{font-size:.36em;margin:.12em 0 0 .12em;font-weight:400;color:rgb(var(--rgb));letter-spacing:0}
.hero.pic{margin-top:4px}.hero.pic .big{font-size:clamp(48px,12vw,76px)}
.chipsx{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:14px}
.pill{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:999px;background:rgba(255,255,255,.08);font-size:13px;font-weight:500;font-variant-numeric:tabular-nums}
.pill.c{background:rgba(var(--rgb),.16);color:rgb(var(--rgb));font-weight:600}
.pill.warn{background:rgba(245,158,11,.18);color:rgb(251,191,36);font-weight:600}
.rw{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:4px 12px;align-items:center;margin-top:14px}
.rw output{grid-column:1/-1;text-align:center;font-size:13px;line-height:20px;opacity:.65;font-variant-numeric:tabular-nums}
.past .rw output{opacity:1;font-weight:600;font-size:15px;color:rgb(251,191,36)}.lt.past .rw output{color:#92400e}
.rw input{all:unset;height:38px;cursor:pointer;touch-action:pan-y;--f:calc(var(--p,1)*100%);background:linear-gradient(90deg,rgb(var(--rgb)) var(--f),rgba(128,136,150,.3) 0) center/100% 5px no-repeat}
.rw input::-webkit-slider-thumb{-webkit-appearance:none;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 0 0 4px rgba(var(--rgb),.4),0 2px 8px rgba(0,0,0,.4)}
.rw input::-moz-range-thumb{width:22px;height:22px;border:0;border-radius:50%;background:#fff;box-shadow:0 0 0 4px rgba(var(--rgb),.4)}
.rw input:focus-visible{outline:2px solid rgb(var(--rgb));outline-offset:2px;border-radius:12px}
.rw .btn{visibility:hidden}.past .rw .btn{visibility:visible}
.aur{transition:filter .5s}.past .aur{filter:saturate(.35) brightness(.8)}
.rgs{position:sticky;top:8px;z-index:3;display:flex;gap:6px;padding:5px;margin:18px -5px 0;border-radius:999px;-webkit-backdrop-filter:blur(18px) saturate(1.3);backdrop-filter:blur(18px) saturate(1.3);background:rgba(10,12,17,.5)}
.rg{all:unset;cursor:pointer;flex:1;text-align:center;padding:8px 0;border-radius:999px;background:rgba(255,255,255,.07);font-size:13.5px;font-weight:500;transition:background .3s,color .3s,transform .2s}
.rg:active{transform:scale(.95)}
.rg.on{background:rgb(var(--rgb));color:var(--on,#0b0d12);box-shadow:0 0 20px rgba(var(--rgb),.45)}
.panel{margin-top:14px;min-height:60vh}
.card{background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.085);border-radius:20px;padding:14px 16px;margin-bottom:12px}
.card h3{margin:0 0 10px;font-size:11.5px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;opacity:.6;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.leg{margin-left:auto;display:flex;gap:10px;text-transform:none;letter-spacing:0;font-weight:500;font-size:11.5px;flex-wrap:wrap}
.leg span{display:flex;align-items:center;gap:4px;opacity:.85}
.leg b{display:inline-block;width:12px;height:3px;border-radius:2px}
.leg b.dash{background:repeating-linear-gradient(90deg,currentColor 0 3px,transparent 3px 5px)!important;opacity:.6}
.leg b.blk{height:9px;width:9px;border-radius:3px}
.enter .card{animation:upin .6s cubic-bezier(.2,.8,.2,1) both}
.enter .card:nth-child(2){animation-delay:.07s}.enter .card:nth-child(3){animation-delay:.14s}.enter .card:nth-child(4){animation-delay:.21s}.enter .card:nth-child(n+5){animation-delay:.28s}
.ins{font-size:15.5px;line-height:1.55;opacity:.95}
.ins b{font-weight:600;color:rgb(var(--rgb))}
.ins .warn{color:rgb(251,191,36)}.ins .ok{color:rgb(74,222,128)}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}
.st{background:rgba(255,255,255,.06);border-radius:14px;padding:10px 12px;min-width:0;position:relative;overflow:hidden}
.st::after{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:rgb(var(--c,var(--rgb)));opacity:.75}
.st .l{font-size:12px;opacity:.65}
.st .v{font-size:20px;font-weight:500;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.st .s{font-size:12px;opacity:.65;margin-top:1px}
.lst{display:flex;flex-direction:column}
.li{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:2px 12px;align-items:center;padding:9px 0;border-top:1px solid rgba(255,255,255,.07)}
.li:first-child{border-top:0}
.li i{width:10px;height:10px;border-radius:50%;background:rgb(var(--c,var(--rgb)));box-shadow:0 0 10px rgba(var(--c,var(--rgb)),.6);grid-row:1/3}
.li b{font-weight:500;font-size:14px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.li span{font-size:12.5px;opacity:.65;grid-column:2}
.li em{font-style:normal;font-size:14px;font-weight:500;font-variant-numeric:tabular-nums;grid-column:3;grid-row:1/3;text-align:right}
.lx{grid-column:2/-1;font-size:12.5px;line-height:1.5}
.li em small{display:block;font-size:12px;font-weight:400;opacity:.65}
.chart{position:relative;touch-action:pan-y;user-select:none;-webkit-user-select:none;cursor:crosshair}
.chart svg{display:block;width:100%;overflow:visible}
.chart text{fill:currentColor;font-family:inherit}
.ax{font-size:10.5px;opacity:.5}
.xl{font-size:11px;opacity:.65}
.cur{stroke:currentColor;opacity:.5;stroke-width:1;stroke-dasharray:3 3}
.crv{stroke-dasharray:1;stroke-dashoffset:0}
.enter .crv{animation:drawc 1.5s cubic-bezier(.4,0,.2,1) both}
.enter .area,.enter .band{animation:fadein 1.2s .35s both}
.enter .bar{animation:growb .8s cubic-bezier(.2,.8,.2,1) both;transform-box:fill-box;transform-origin:bottom}
.bar{transition:opacity .2s}
.chart.hov .bar{opacity:.4}.chart.hov .bar.hl{opacity:1}
.tip{position:absolute;top:0;left:0;transform:translateX(-50%);background:rgba(16,19,27,.92);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);border-radius:10px;padding:5px 10px;font-size:12.5px;white-space:nowrap;pointer-events:none;border:1px solid rgba(255,255,255,.14);line-height:1.35;z-index:2}
.tip b{font-weight:600}
.tip i{display:inline-block;width:8px;height:8px;border-radius:50%;margin:0 4px 0 9px}
.skel{height:200px;border-radius:14px;background:linear-gradient(90deg,rgba(255,255,255,.04),rgba(255,255,255,.1),rgba(255,255,255,.04));background-size:200% 100%;animation:sk 1.2s linear infinite}
.skel.s{height:60px}
.empty{font-size:13.5px;opacity:.75;padding:6px 0;line-height:1.5}
.foot{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:6px;font-size:12px;opacity:.75;flex-wrap:wrap}
.btn{all:unset;cursor:pointer;padding:8px 14px;border-radius:999px;background:rgba(255,255,255,.1);font-size:13px;font-weight:500}
.btn:hover{background:rgba(255,255,255,.16)}
.ov.lt{background:#f3f5f9;color:#1b1f2a}
.lt .aur i{opacity:.2}.lt .aur i:nth-child(2){opacity:.12}
.lt .grid{background-image:linear-gradient(rgba(15,23,42,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(15,23,42,.035) 1px,transparent 1px)}
.lt .x,.lt .rg,.lt .btn{background:rgba(15,23,42,.06)}
.lt .big{text-shadow:0 0 34px rgba(var(--rgb),.3)}
.lt .big .u,.lt .pill.c,.lt .ins b{color:var(--acc)}
.lt .pill{background:rgba(255,255,255,.75);box-shadow:0 1px 2px rgba(15,23,42,.06)}
.lt .pill.c{background:rgba(var(--rgb),.16);box-shadow:none}
.lt .pill.warn{color:#92400e}.lt .ins .warn{color:#b45309}.lt .ins .ok{color:#15803d}
.lt .rgs{background:rgba(243,245,249,.7)}
.lt .rg.on{background:rgb(var(--rgb));color:var(--on,#0b0d12)}
.lt .card{background:rgba(255,255,255,.72);border-color:rgba(15,23,42,.07);box-shadow:0 1px 3px rgba(15,23,42,.05)}
.lt .st{background:rgba(15,23,42,.04)}
.lt .li{border-color:rgba(15,23,42,.08)}
.lt .tip{background:rgba(255,255,255,.96);border-color:rgba(15,23,42,.1);color:#1b1f2a;box-shadow:0 4px 14px rgba(15,23,42,.12)}
.lt .skel{background:linear-gradient(90deg,rgba(15,23,42,.04),rgba(15,23,42,.09),rgba(15,23,42,.04));background-size:200% 100%}
.still *{animation:none!important}
@keyframes float{to{transform:translate(8vmax,6vmax) scale(1.12)}}
@keyframes upin{from{opacity:0;transform:translateY(18px)}}
@keyframes fadein{from{opacity:0}}
@keyframes drawc{from{stroke-dashoffset:1}}
@keyframes growb{from{transform:scaleY(0)}}
@keyframes sk{from{background-position:200% 0}to{background-position:-200% 0}}
`;

  /* DOM helpers: every text goes in through textContent, never as HTML. */
  function E(tag, cls, kids, attrs) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
    for (const x of [].concat(kids ?? [])) if (x != null && x !== false) e.append(x instanceof Node ? x : String(x));
    return e;
  }
  const NS = "http://www.w3.org/2000/svg";
  function S(tag, at, parent) { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (parent) parent.append(e); return e; }
  function stext(parent, at, txt) { const e = S("text", at, parent); e.textContent = txt; return e; }
  /* Text with <b>…</b> marks (from the cards' own translations) as bold, the rest as plain text. */
  function rich(str) {
    const out = [];
    String(str).split(/(<b>.*?<\/b>|<w>.*?<\/w>|<o>.*?<\/o>)/).forEach((p) => {
      const m = p.match(/^<([bwo])>(.*)<\/\1>$/);
      if (m) out.push(E("b", m[1] === "w" ? "warn" : m[1] === "o" ? "ok" : "", m[2])); else if (p) out.push(p);
    });
    return out;
  }
  const leg = (items) => E("span", "leg", items.map(([c, t, cls]) => E("span", null, [E("b", cls || "", null, { style: `background:${c}` }), t])));
  const box = (title, body, legend) => E("div", "card", [title ? E("h3", null, [title, legend || null]) : null, ...[].concat(body)]);
  const stats = (items) => E("div", "stats", items.filter(Boolean).map((x) => E("div", "st", [E("div", "l", x.l), E("div", "v", x.v), x.s ? E("div", "s", x.s) : null], x.c ? { style: `--c:${x.c}` } : null)));
  const list = (rows) => E("div", "lst", rows.map((r) => E("div", "li", [r.icon || E("i"), E("b", null, r.b), E("span", null, r.s || ""), E("em", null, [r.v || "", r.v2 ? E("small", null, r.v2) : null]), r.x ? E("div", "lx", r.x) : null], r.c ? { style: `--c:${r.c}` } : null)));
  const ins = (str) => box("", E("div", "ins", rich(str)));
  const empty = (lg) => box("", E("div", "empty", T(lg, "no_data")));
  const chart = (kind, spec) => { const d = E("div", "chart"); d._chart = [kind, spec]; return d; };
  const line = (spec) => chart("line", spec), bars = (spec) => chart("bars", spec), lanes = (spec) => chart("lanes", spec);

  async function hist(hass, ids, t0, t1) {
    const r = await V.ws(hass, { type: "history/history_during_period", start_time: new Date(t0).toISOString(), end_time: new Date(t1).toISOString(), entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false });
    const out = {};
    for (const id of ids) {
      out[id] = (r?.[id] || []).map((x) => {
        const st = x.s ?? x.state, n = Number(st);
        return { t: x.lu != null ? x.lu * 1000 : Date.parse(x.last_updated || x.last_changed), s: st, v: st === "" || st == null || isNaN(n) ? null : n };
      }).filter((q) => !isNaN(q.t)).sort((a, b) => a.t - b.t);
    }
    return out;
  }
  const stat = (hass, ids, t0, t1, period, extra) => V.ws(hass, { type: "recorder/statistics_during_period", start_time: new Date(t0).toISOString(), end_time: new Date(t1).toISOString(), statistic_ids: ids, period, types: ["mean", "min", "max", "change"], ...(extra || {}) });
  async function mean(hass, ids, t0, t1, types = ["mean", "min", "max"]) {
    const short = t1 - t0 <= 8 * DAY, num = (x) => (x == null ? null : Number(x)), out = {};
    const r = ids.length ? await stat(hass, ids, t0, t1, short ? "5minute" : "hour", { types }).catch(() => ({})) : {};
    for (const id of ids) {
      out[id] = (r[id] || []).map((x) => { const v = num(x.mean ?? x.state); return { t: typeof x.start === "number" ? x.start : Date.parse(x.start), v, lo: num(x.min) ?? v, hi: num(x.max) ?? v, s: String(v) }; }).filter((x) => x.v !== null);
    }
    const rest = ids.filter((id) => !out[id].length); // no statistics
    if (rest.length) { const h = await hist(hass, rest, t0, t1); for (const id of rest) out[id] = h[id].map((p) => ({ ...p, lo: p.v, hi: p.v })); }
    return out;
  }

  /* Axis ticks: about n round numbers between lo and hi. */
  function ticks(lo, hi, n, int, cap) {
    const nice = (k) => {
      const raw = (hi - lo) / k || 1, mag = Math.pow(10, Math.floor(Math.log10(raw)));
      return Math.max(int ? 1 : 0, [1, 2, ...(int ? [] : [2.5]), 5, 10].map((m) => m * mag).find((x) => x >= raw) || raw);
    };
    const make = (step, top) => {
      const a = Math.floor(lo / step) * step, b = top ?? Math.ceil(hi / step) * step, out = [];
      for (let v = a; v <= b + 1e-9 * step; v += step) out.push(+v.toFixed(6));
      return { lo: a, hi: b, step, ticks: out };
    };
    if (!cap) return make(nice(n));
    // A hard top (a tank's capacity): the axis ends there, with round steps that reach it if they can.
    for (const k of [n, n + 1, n - 1, n + 2]) {
      const st = nice(k), q = hi / st;
      if (k > 1 && Math.abs(q - Math.round(q)) < 1e-9) return make(st);
    }
    return make(nice(n), hi);
  }
  /* Smooth line through points that never overshoots. */
  function mono(p) {
    if (p.length < 3) return `M${p.map((q) => `${f1(q[0])} ${f1(q[1])}`).join(" L")}`;
    let d = `M${f1(p[0][0])} ${f1(p[0][1])}`;
    const lim = (y, a, b) => clamp(y, Math.min(a, b), Math.max(a, b));
    for (let i = 0; i < p.length - 1; i++) {
      const [x0, y0] = p[i], [x1, y1] = p[i + 1], dx = (x1 - x0) / 3;
      const m0 = i ? (y1 - p[i - 1][1]) / (x1 - p[i - 1][0] || 1) : (y1 - y0) / (x1 - x0 || 1);
      const m1 = i + 2 < p.length ? (p[i + 2][1] - y0) / (p[i + 2][0] - x0 || 1) : (y1 - y0) / (x1 - x0 || 1);
      d += ` C${f1(x0 + dx)} ${f1(lim(y0 + m0 * dx, y0, y1))} ${f1(x1 - dx)} ${f1(lim(y1 - m1 * dx, y0, y1))} ${f1(x1)} ${f1(y1)}`;
    }
    return d;
  }

  /* The view's frame: aurora, head, range buttons, the panel and the foot. */
  function shell() {
    const x = E("button", "x"), ic = S("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 2.2, "stroke-linecap": "round" }, x);
    S("path", { d: "M6 6l12 12M18 6L6 18" }, ic);
    const top = E("div", "top", [E("div", null, [E("div", "nm", null, { id: "sh-nm" }), E("div", "dt")]), x]);
    const inner = E("div", "in", [top, E("div", "hero", [E("div", "big"), E("div", "chipsx")]), E("div", "rw"), E("div", null, [E("nav", "rgs"), E("div", "panel")]), E("div", "alerts"), E("div", "foot", [E("span", "upd"), E("button", "btn mi")])]);
    return E("div", "ov", [E("div", "aur", [E("i"), E("i")]), E("div", "grid"), E("div", "scroll", inner)], { role: "dialog", "aria-modal": "true", "aria-labelledby": "sh-nm" });
  }

  class WowSheet extends HTMLElement {
    constructor() { super(); this.attachShadow({ mode: "open" }); this._tok = 0; }
    get lg() { return this._card._lg; }
    open(card) {
      this._card = card;
      const Sp = card._sheet(), r = this.shadowRoot, lg = this.lg, still = card._config.animations === false || !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      this._ranges = Sp.ranges;
      this._r = Sp.ranges.includes(Sp.range) ? Sp.range : Sp.ranges[0];
      r.append(E("style", null, CSS));
      r.append(shell());
      const $ = (q) => r.querySelector(q);
      const rgs = Sp.ranges.map((k) => E("button", "rg", WI.t(I18N, lg, `r_${k}`), { "data-r": k }));
      $(".rgs").append(...rgs);
      $(".x").setAttribute("aria-label", WI.t({}, lg, "close"));
      $(".mi").textContent = WI.t({}, lg, "more_info");
      $(".mi").hidden = !Sp.entity;
      this._e = { ov: $(".ov"), scroll: $(".scroll"), panel: $(".panel"), nm: $(".nm"), dt: $(".dt"), big: $(".big"), chips: $(".chipsx"), rgs, nav: $(".rgs"), upd: $(".upd") };
      this._e.ov.classList.toggle("still", still);
      $(".x").addEventListener("click", () => this.close());
      globalThis.__wowSwipe?.($(".ov"), $(".scroll"), () => this.close());
      $(".mi").addEventListener("click", () => { card.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: card._sheet().entity } })); this.close(); });
      rgs.forEach((b) => b.addEventListener("click", () => this.range(b.dataset.r)));
      let sx = null, sy = 0;
      this._e.panel.addEventListener("pointerdown", (e) => { sx = e.target.closest(".chart") ? null : e.clientX; sy = e.clientY; });
      this._e.panel.addEventListener("pointerup", (e) => {
        if (sx === null) return;
        const dx = e.clientX - sx, dy = e.clientY - sy, i = this._ranges.indexOf(this._r), j = clamp(i + (dx < 0 ? 1 : -1), 0, this._ranges.length - 1);
        sx = null;
        if (Math.abs(dx) > 70 && Math.abs(dy) < 45 && j !== i) this.range(this._ranges[j]);
      });
      this._onKey = (e) => { if (e.key === "Escape") this.close(); };
      document.addEventListener("keydown", this._onKey);
      this._ro = new ResizeObserver(() => { const w = this._e.panel.clientWidth; if (w && w !== this._lw) { this._lw = w; this._mount(); } });
      this._ro.observe(this._e.panel);
      this._prev = document.documentElement.style.overflow;
      document.documentElement.style.overflow = "hidden";
      const art = Sp.art?.(), ctl = Sp.control && Sp.entity ? [V.control(card._hass, Sp.entity, lg), V.stuck(card._hass, Sp.entity, lg)].filter(Boolean) : [];
      if (art) { $(".hero").classList.add("pic"); $(".hero").prepend(art); }
      $(".hero").append(...ctl);
      this._ctl = ctl;
      if (Sp.rewind) this._rwUI($(".rw")); else $(".rw").remove();
      this.refresh();
      this.range(this._r, true);
      // Alerts and actions load here, the first time a view that offers them opens.
      if (card._alertSpec) globalThis.__wowLoader?.load("alerts").then(() => !this._closing && globalThis.__wowAlerts.mount($(".alerts"), card)).catch(() => {});
      setTimeout(() => $(".x")?.focus({ preventScroll: true }), 60);
      const rect = card._card?.getBoundingClientRect();
      if (rect && !still && this._e.ov.animate) {
        this._from = this._inset(rect);
        const a = this._e.ov.animate([{ clipPath: this._from }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }], { duration: 520, easing: "cubic-bezier(.2,.85,.25,1)" });
        setTimeout(() => a.playState === "running" && a.finish(), 700); // never left half open if the browser holds the animation back
      }
    }
    _inset(r) { const W = innerWidth, H = innerHeight; return `inset(${Math.max(0, r.top)}px ${Math.max(0, W - r.right)}px ${Math.max(0, H - r.bottom)}px ${Math.max(0, r.left)}px round 14px)`; }
    close() {
      if (this._closing) return;
      this._closing = true;
      if (this._rw) this.now();
      const done = () => {
        this._ro?.disconnect();
        document.removeEventListener("keydown", this._onKey);
        document.documentElement.style.overflow = this._prev || "";
        this.remove();
        if (this._card._sheetView === this) this._card._sheetView = null;
        try { this._card._card?.focus({ preventScroll: true }); } catch (e) { /* not focusable */ }
      };
      const rect = this._card._card?.getBoundingClientRect();
      if (!this._from || !this._e.ov.animate) return done();
      this._e.ov.classList.add("closing");
      this._e.ov.animate([{ clipPath: "inset(0px 0px 0px 0px round 0px)", opacity: 1 }, { clipPath: rect?.width ? this._inset(rect) : this._from, opacity: 0.4 }], { duration: 360, easing: "cubic-bezier(.4,0,.6,1)", fill: "forwards" }).onfinish = done;
    }
    /* The head: name, value, chips and colours, from the card as it is now. */
    refresh() {
      if (this._closing) return;
      const Sp = (this.past || this._card)._sheet(), e = this._e, lg = this.lg;
      const [cr, cg, cb] = Sp.rgb.split(",").map(Number);
      e.ov.style.setProperty("--rgb", Sp.rgb);
      e.ov.style.setProperty("--acc", `rgb(${Math.round(cr * 0.6)},${Math.round(cg * 0.6)},${Math.round(cb * 0.6)})`);
      e.ov.style.setProperty("--on", 0.2126 * cr + 0.7152 * cg + 0.0722 * cb > 118 ? "#0b0d12" : "#fff");
      e.ov.classList.toggle("lt", !!Sp.light);
      e.nm.textContent = Sp.name;
      e.dt.textContent = [Sp.sub, new Date(this._t || Date.now()).toLocaleDateString(lg, { weekday: "long", day: "numeric", month: "long" })].filter(Boolean).join(" · ");
      e.big.style.display = Sp.big === false ? "none" : "";
      e.big.classList.toggle("w", !Sp.unit && String(Sp.big ?? "").length > 4);
      e.big.replaceChildren(Sp.big || "–", ...(Sp.unit ? [E("span", "u", Sp.unit)] : []));
      e.chips.replaceChildren(...(Sp.chips || []).filter((x) => x && x[0]).map(([t, cls, rgb]) => E("span", `pill ${rgb ? "c" : cls || ""}`, t, rgb ? { style: `--rgb:${rgb};--acc:color-mix(in srgb,rgb(${rgb}) 45%,#000)` } : null)));
      e.upd.textContent = Sp.foot || "";
      this._ctl.forEach((c) => c.set(this._card._hass));
    }
    /* ---------- the time slider ---------- */
    _rwUI(el) {
      const lg = this.lg, play = E("button", "x"), out = E("output"), now = E("button", "btn", T(lg, "now")), max = 2000;
      const inp = E("input", "", null, { type: "range", min: 0, max, value: max, "aria-label": T(lg, "rw") });
      const icon = S("path", {}, S("svg", { viewBox: "0 0 24 24", fill: "currentColor" }, play));
      el.append(out, play, inp, now);
      const u = (this._rw = { inp, out, held: null, max, show: (on) => { icon.setAttribute("d", on ? "M7 5h3.5v14H7zM13.5 5H17v14h-3.500z" : "M8 5l11 7-11 7z"); play.setAttribute("aria-label", T(lg, on ? "pause" : "play")); } });
      u.show(false);
      out.textContent = T(lg, "rw");
      const at = () => u.t0 + (inp.value / max) * (u.t1 - u.t0);
      inp.addEventListener("input", () => { this._stop(); u.held = +inp.value >= max ? null : at(); this._to(u.held); });
      now.addEventListener("click", () => { this.now(); inp.focus({ preventScroll: true }); });
      play.addEventListener("click", () => {
        if (u.run) { this._stop(); return; }
        if (!u.H) return;
        // The whole range in fourteen seconds, from where it is or from the start
        let last = performance.now(), t = u.held ?? u.t0;
        const step = (n) => {
          t += ((n - last) / 14e3) * (u.t1 - u.t0); last = n;
          if (t >= u.t1 || this._closing) { this.now(); return; }
          this._to((u.held = t));
          u.run = requestAnimationFrame(step);
        };
        u.show(true);
        u.run = requestAnimationFrame(step);
      });
    }
    _stop() { const u = this._rw; cancelAnimationFrame(u.run); u.run = 0; u.show(false); }
    now() { this._stop(); this._rw.held = null; this._to(null); }
    /* A finger on a chart: that moment while it is there, then back to where the slider was. */
    _peek(t) { const u = this._rw; if (u?.H && !u.run) this._to(t === null || t > u.t1 ? u.held : Math.max(t, u.t0)); }
    async _rwLoad(t0, t1) {
      const u = this._rw, R = this._card._sheet().rewind, h = this._card._hass, tok = this._tok, has = (l) => [...new Set(l)].filter((x) => h.states[x]);
      this.now();
      u.H = null;
      const [a, b] = await Promise.all([hist(h, has(R.ids), t0, t1), mean(h, has(R.mean || []), t0, t1, ["mean"])]).catch(() => []);
      if (!a || tok !== this._tok || this._closing) return;
      Object.assign(u, { H: { ...a, ...b }, t0, t1 });
    }
    /* The home as it was at t, or null for now. After a minute untouched it goes back to now by itself. */
    _to(t) {
      const u = this._rw, R = this._card._sheet().rewind;
      clearTimeout(u.idle);
      if (t !== null && !u.H) { t = u.held = null; u.inp.value = u.max; }
      if (t === null && !this.past) { u.inp.style.setProperty("--p", 1); return; }
      this._t = t;
      this.past = t === null ? (R.to(null), null) : R.to(this._then(t), t);
      const txt = t === null ? T(this.lg, "rw") : this._when(t, 2 * DAY), p = t === null ? 1 : (t - u.t0) / (u.t1 - u.t0);
      u.inp.value = Math.round(p * u.max);
      u.inp.style.setProperty("--p", p.toFixed(4));
      u.inp.setAttribute("aria-valuetext", t === null ? T(this.lg, "now") : txt);
      u.out.textContent = txt;
      this._e.ov.classList.toggle("past", t !== null);
      this.refresh();
      if (t !== null) u.idle = setTimeout(() => this.now(), 6e4);
    }
    _then(t) {
      const h = this._card._hass, states = { ...h.states }, H = this._rw.H;
      for (const id in H) {
        const L = H[id];
        let a = 0, b = L.length;
        while (a < b) { const i = (a + b) >> 1; if (L[i].t > t) b = i; else a = i + 1; }
        let i = Math.max(0, a - 1);
        const s = L[i]?.s ?? "unknown";
        while (i && L[i - 1].s === s) i--;
        const when = new Date(L[i]?.t || t).toISOString();
        states[id] = { ...h.states[id], state: s, last_changed: when, last_updated: when, first: !i }; // first: since before the range
      }
      return { ...h, states };
    }
    range(k, first) {
      this._r = k;
      this._e.rgs.forEach((b) => { b.classList.toggle("on", b.dataset.r === k); b.setAttribute("aria-pressed", b.dataset.r === k); });
      if (!first) { const t = this._e.nav.offsetTop; if (this._e.scroll.scrollTop > t) this._e.scroll.scrollTo({ top: t, behavior: "smooth" }); }
      this._load();
    }
    /* quiet: the same range again, because something changed while it is open. */
    async _load(quiet) {
      const tok = ++this._tok, p = this._e.panel, now = Date.now(), lg = this.lg, sk = (c) => E("div", "card", E("div", c));
      p.classList.remove("enter");
      if (!quiet) { p.replaceChildren(sk("skel s"), sk("skel"), sk("skel s")); V.show(p, lg); }
      let out;
      try {
        out = await this._card._sheet().build(this._r, now - RG[this._r], now);
      } catch (e) {
        console.error("wow-sheet", e);
        out = [box("", E("div", "empty", WI.t({}, lg, "hist_error")))];
      }
      if (tok !== this._tok || this._closing) return;
      p.replaceChildren(...out.filter(Boolean));
      if (!quiet && this._card._config.animations !== false) { void p.offsetWidth; p.classList.add("enter"); }
      this._lw = p.clientWidth;
      this._mount();
      if (this._rw && !(quiet && this.past)) this._rwLoad(now - RG[this._r], now);
    }
    _mount() {
      for (const h of this._e.panel.querySelectorAll(".chart")) {
        const [k, sp] = h._chart || [];
        if (k) this[`_${k}`](h, sp);
      }
    }
    _svg(host, W, H) {
      const svg = S("svg", { viewBox: `0 0 ${f1(W)} ${H}`, height: H, role: "img", "aria-label": T(this.lg, "chart") });
      const tip = E("div", "tip");
      tip.hidden = true;
      host.replaceChildren(svg, tip);
      return { svg, tip, defs: S("defs", {}, svg) };
    }
    /* The tip: a bold first line, then [colour, text] pairs. */
    _tipAt(tip, head, items, x, W) {
      tip.replaceChildren(E("b", null, head), ...items.flatMap(([c, t]) => (c ? [E("i", null, null, { style: `background:rgb(${c})` }), t] : [E("br"), t])));
      tip.hidden = false;
      const tw = tip.offsetWidth; tip.style.left = `${clamp(x, tw / 2, W - tw / 2)}px`;
    }
    _hover(host, show, hide) {
      host.onpointermove = show; host.onpointerdown = show; host.onpointerleave = hide;
      host.onpointerup = (e) => { if (e.pointerType !== "mouse") setTimeout(hide, 1800); };
    }
    _grid(svg, pl, W, pr, Y, tk, fmt) {
      tk.ticks.forEach((v) => {
        S("line", { x1: pl, x2: W - pr, y1: f1(Y(v)), y2: f1(Y(v)), stroke: "currentColor", opacity: ".08" }, svg);
        stext(svg, { class: "ax", x: pl - 6, y: f1(Y(v) + 3.5), "text-anchor": "end" }, fmt(v, true));
      });
    }
    _xAxis(svg, t0, t1, X, top, ph, H) {
      const lg = this.lg, span = t1 - t0, tick = (t, lbl) => {
        S("line", { x1: f1(X(t)), x2: f1(X(t)), y1: top, y2: top + ph, stroke: "currentColor", opacity: ".07" }, svg);
        stext(svg, { class: "xl", x: f1(X(t)), y: H - 5, "text-anchor": "middle" }, lbl);
      };
      if (span <= 26 * HR) { for (let t = day(t0) + 3 * HR; t < t1; t += 3 * HR) if (t > t0) tick(t, WI.hour(t, lg)); return; }
      if (span <= 3 * DAY) { for (let t = Math.ceil(t0 / (6 * HR)) * 6 * HR; t < t1; t += 6 * HR) tick(t, WI.hour(t, lg)); return; }
      const every = span <= 8 * DAY ? 1 : span <= 31 * DAY ? 7 : span <= 92 * DAY ? 14 : 61;
      let i = 0;
      for (let t = day(t0) + DAY; t < t1; t = day(t + DAY + 2 * HR), i++) {
        if (!(i % every)) tick(t, every === 1 ? new Date(t).toLocaleDateString(lg, { weekday: "short" }) : new Date(t).toLocaleDateString(lg, { day: "numeric", month: "short" }));
      }
    }
    _when(t, span) { const lg = this.lg; return span <= 26 * HR ? WI.time(t, lg) : `${new Date(t).toLocaleDateString(lg, { weekday: "short", day: "numeric", month: "short" })} ${WI.time(t, lg)}`; }

    /* Lines over time: series [{ pts: [[t, v]], rgb, area, dash, step, name }], fmt(v), bands [{ a, b, rgb }], marks [{ t, v, rgb, tip }]. */
    _line(host, sp) {
      const W = host.clientWidth;
      if (W < 80) return;
      const H = sp.h || 230, pl = 46, pr = 10, top = 14, bot = 22, ph = H - top - bot, pw = W - pl - pr, { t0, t1 } = sp;
      const X = (t) => pl + ((clamp(t, t0, t1) - t0) / (t1 - t0)) * pw;
      const vals = sp.series.flatMap((x) => x.pts.map((q) => q[1])).filter((v) => v !== null && isFinite(v));
      if (!vals.length) { host.replaceChildren(E("div", "empty", T(this.lg, "no_data"))); return; }
      let mn = sp.min ?? Math.min(...vals), mx = Math.max(sp.max ?? -Infinity, ...vals);
      if (mx - mn < 1e-9) { mn -= 1; mx += 1; }
      const cap = sp.max != null && mx <= sp.max, tk = ticks(mn, cap ? sp.max : mx + (mx - mn) * 0.06, 4, false, cap), Y = (v) => top + (1 - (v - tk.lo) / (tk.hi - tk.lo || 1)) * ph, gid = `s${++GID}`;
      const { svg, tip, defs } = this._svg(host, W, H);
      for (const b of sp.bands || []) {
        const ya = Y(clamp(b.b, tk.lo, tk.hi)), yb = Y(clamp(b.a, tk.lo, tk.hi));
        if (yb - ya > 1) S("rect", { class: "band", x: pl, y: f1(ya), width: f1(pw), height: f1(yb - ya), fill: `rgb(${b.rgb})`, opacity: ".09" }, svg);
      }
      this._grid(svg, pl, W, pr, Y, tk, sp.fmt);
      this._xAxis(svg, t0, t1, X, top, ph, H);
      sp.series.forEach((se, k) => {
        let P = se.pts.filter((q) => q[1] !== null && q[0] <= t1).map((q) => [X(q[0]), Y(q[1])]);
        if (se.step) { const q = []; P.forEach((pt, i) => { if (i) q.push([pt[0], P[i - 1][1]]); q.push(pt); }); if (q.length) q.push([X(t1), q.at(-1)[1]]); P = q; }
        if (P.length < 2) return;
        const d = se.step ? `M${P.map((q) => `${f1(q[0])} ${f1(q[1])}`).join(" L")}` : mono(P);
        if (se.area) {
          const g = S("linearGradient", { id: `${gid}${k}`, x1: 0, x2: 0, y1: 0, y2: 1 }, defs);
          S("stop", { offset: 0, "stop-color": `rgb(${se.rgb})`, "stop-opacity": ".4" }, g);
          S("stop", { offset: 1, "stop-color": `rgb(${se.rgb})`, "stop-opacity": "0" }, g);
          S("path", { class: "area", d: `${d} L${f1(P.at(-1)[0])} ${top + ph} L${f1(P[0][0])} ${top + ph}Z`, fill: `url(#${gid}${k})` }, svg);
        }
        S("path", se.dash
          ? { class: "band", d, fill: "none", stroke: `rgb(${se.rgb})`, "stroke-width": 1.5, "stroke-dasharray": "4 4", opacity: ".6" }
          : { class: "crv", d, pathLength: 1, fill: "none", stroke: `rgb(${se.rgb})`, "stroke-width": 2.6, "stroke-linecap": "round", style: `filter:drop-shadow(0 0 5px rgba(${se.rgb},.5))` }, svg);
      });
      for (const m of sp.marks || []) S("circle", { cx: f1(X(m.t)), cy: f1(m.v == null ? top + 6 : Y(m.v)), r: 5, fill: `rgb(${m.rgb})`, stroke: "currentColor", "stroke-opacity": ".6", "stroke-width": 1.5 }, svg);
      const cur = S("line", { class: "cur", x1: 0, x2: 0, y1: top - 4, y2: top + ph, visibility: "hidden" }, svg);
      const show = (e) => {
        const r = svg.getBoundingClientRect(), x = clamp(e.clientX - r.left, pl, W - pr), t = t0 + ((x - pl) / pw) * (t1 - t0);
        this._peek(t);
        cur.setAttribute("x1", f1(x)); cur.setAttribute("x2", f1(x)); cur.setAttribute("visibility", "visible");
        const items = [];
        sp.series.forEach((se) => {
          if (se.dash) return;
          let v = null;
          for (const q of se.pts) { if (q[0] > t) break; v = q[1]; }
          if (v !== null) items.push([se.rgb, `${sp.fmt(v)}${se.name ? ` ${se.name}` : ""}`]);
        });
        const m = (sp.marks || []).find((q) => Math.abs(X(q.t) - x) < 8);
        if (m) items.push([null, m.tip]);
        this._tipAt(tip, this._when(t, t1 - t0), items, x, W);
      };
      this._hover(host, show, () => { cur.setAttribute("visibility", "hidden"); tip.hidden = true; this._peek(null); });
    }

    /* Bars: cats [{ l, v, rgb, tip, parts }] in order (parts [[v, rgb]] stacks it); fmt(v) for the axis; avg, a dashed line. */
    _bars(host, sp) {
      const W = host.clientWidth, n = sp.cats.length;
      if (W < 80) return;
      if (!n) { host.replaceChildren(E("div", "empty", T(this.lg, "no_data"))); return; }
      const H = sp.h || 190, pl = 46, pr = 10, top = 18, bot = 22, ph = H - top - bot, pw = W - pl - pr;
      const cw = pw / n, bw = Math.max(3, Math.min(cw * 0.62, 28)), mx = Math.max(...sp.cats.map((c) => c.v), 1e-9);
      const tk = ticks(0, mx, 4, sp.cats.every((c) => Number.isInteger(c.v))), Y = (v) => top + (1 - v / (tk.hi || 1)) * ph, every = Math.ceil(sp.cats.filter((c) => c.l !== "").length / Math.max(1, Math.floor(pw / 40)));
      let nth = 0; // some bars come without a label: only those with one are thinned out
      const { svg, tip } = this._svg(host, W, H);
      this._grid(svg, pl, W, pr, Y, tk, sp.fmt);
      const els = sp.cats.map((c, i) => {
        const x = pl + cw * i + (cw - bw) / 2, y = Y(c.v);
        if (c.l !== "" && !(nth++ % every)) stext(svg, { class: "xl", x: f1(x + bw / 2), y: H - 5, "text-anchor": "middle" }, c.l);
        if (c.parts?.length > 1) { // one piece on top of the other, with its colour
          const g = S("g", { class: "bar", style: `animation-delay:${Math.min(0.9, i * 0.03).toFixed(2)}s` }, svg);
          let a = 0;
          c.parts.forEach(([v, rgb]) => { const b = Y(a), t = Y((a += v)); S("rect", { x: f1(x), y: f1(t), width: f1(bw), height: f1(Math.max(1, b - t - 1)), rx: 2, fill: `rgb(${rgb})` }, g); });
          return g;
        }
        return S("rect", { class: "bar", style: `animation-delay:${Math.min(0.9, i * 0.03).toFixed(2)}s`, x: f1(x), y: f1(y), width: f1(bw), height: f1(Math.max(c.v > 0 ? 2 : 0, top + ph - y)), rx: f1(Math.min(6, bw / 2)), fill: `rgb(${c.parts?.[0]?.[1] || c.rgb || sp.rgb})` }, svg);
      });
      if (sp.avg) S("line", { x1: pl, x2: W - pr, y1: f1(Y(sp.avg)), y2: f1(Y(sp.avg)), stroke: "currentColor", "stroke-dasharray": "4 4", opacity: ".45" }, svg);
      const show = (e) => {
        const r = svg.getBoundingClientRect(), i = clamp(Math.floor((e.clientX - r.left - pl) / cw), 0, n - 1), [head, ...rest] = String(sp.cats[i].tip).split(" · ");
        host.classList.add("hov"); els.forEach((b, j) => b.classList.toggle("hl", j === i));
        this._tipAt(tip, head, rest.length ? [[null, rest.join(" · ")]] : [], pl + cw * (i + 0.5), W);
      };
      this._hover(host, show, () => { host.classList.remove("hov"); els.forEach((b) => b.classList.remove("hl")); tip.hidden = true; });
    }

    /* A timeline: rows [{ name, segs: [{ a, b, rgb, tip }] }], one lane each. */
    _lanes(host, sp) {
      const W = host.clientWidth;
      if (W < 80) return;
      const { t0, t1 } = sp, n = sp.rows.length, lh = sp.lh || 30, by = (lh - 14) / 2, top = 4, H = top + n * lh + 22, pl = Math.min(150, W * 0.34), pr = 8, pw = W - pl - pr;
      const X = (t) => pl + ((clamp(t, t0, t1) - t0) / (t1 - t0)) * pw;
      const { svg, tip } = this._svg(host, W, H);
      this._xAxis(svg, t0, t1, X, top, n * lh, H);
      sp.rows.forEach((r, i) => {
        const y = top + i * lh;
        stext(svg, { class: "xl", x: 0, y: y + lh / 2 + 4 }, r.name.length > 22 ? `${r.name.slice(0, 21)}…` : r.name);
        S("rect", { x: pl, y: y + by, width: f1(pw), height: 14, rx: 7, fill: "currentColor", opacity: ".06" }, svg);
        r.segs.forEach((g) => S("rect", { class: "bar", x: f1(X(g.a)), y: y + by, width: f1(Math.max(5, X(g.b) - X(g.a))), height: 14, rx: f1(clamp((X(g.b) - X(g.a)) / 2, 2.5, 7)), fill: `rgb(${g.rgb})` }, svg));
      });
      const show = (e) => {
        const r = svg.getBoundingClientRect(), x = e.clientX - r.left, row = sp.rows[Math.floor((e.clientY - r.top - top) / lh)];
        if (row && x >= pl) this._peek(t0 + ((x - pl) / pw) * (t1 - t0) - (row.off || 0)); // off: a day drawn on top of another
        const g = row?.segs.find((q) => x >= X(q.a) - 5 && x <= Math.max(X(q.b), X(q.a) + 5) + 5);
        if (!g) { tip.hidden = true; return; }
        this._tipAt(tip, row.name, [[g.rgb, g.tip]], x, W);
      };
      this._hover(host, show, () => { tip.hidden = true; this._peek(null); });
    }
  }
  if (!customElements.get("wow-sheet")) customElements.define("wow-sheet", WowSheet);

  /* The card's tap: its own controls keep their clicks. */
  function tap(card, e) {
    const ta = card._config.tap_action || "fullscreen";
    if (ta === "none" || card._sheetView) return;
    if (e && e.composedPath().some((n) => n instanceof Element && n.matches?.("button,a,input,select,[data-id],[data-k],[data-own]"))) return;
    if (ta === "more-info") { const id = card._sheet().entity; if (id) card.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: id } })); return; }
    const v = document.createElement("wow-sheet");
    card._sheetView = v;
    document.body.append(v);
    v.open(card);
  }
  /* Makes the card open its view by click, Enter or Space, and say so to screen readers. */
  function bind(card, el) {
    el.addEventListener("click", (e) => tap(card, e));
    el.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target === el) { e.preventDefault(); tap(card); } });
    el.tabIndex = 0;
    el.style.cursor = "pointer";
  }
  /* «the last 30 days» and the like, for sentences. */
  const rl = (lg, k) => (I18N.en[`r_${k}_long`] ? T(lg, `r_${k}_long`) : WI.t({}, lg, `r_${k}_long`));
  const tapSel = (lg) => ({ select: { mode: "dropdown", options: ["fullscreen", "more-info", "none"].map((k) => ({ value: k, label: WI.t({}, lg, `o_${k.replace("-", "_")}`) })) } });

  /* Detectors and leak sensors: when each one went off over the range, offline gaps and, for water, the valve closing. The card gives the w_* texts. */
  async function watch(card, k, t0, t1, o) {
    const h = card._hass, lg = card._lg, fl = WI.fmtLang(h, card._config), t = (x, v) => card._t(x, v);
    const items = card._model().filter((i) => h.states[i.id]);
    if (!items.length) return [empty(lg)];
    const H = await hist(h, items.map((i) => i.id).concat(o.valve ? [o.valve.id] : []), t0, t1);
    const segs = (id, test) => {
      const out = [];
      let a = null;
      for (const p of H[id] || []) { const on = test(p.s); if (on && a === null) a = Math.max(p.t, t0); else if (!on && a !== null) { out.push([a, p.t]); a = null; } }
      if (a !== null) out.push([a, t1]);
      return out;
    };
    const when = (x) => `${new Date(x).toLocaleDateString(fl, { weekday: "short", day: "numeric", month: "short" })} ${WI.time(x, fl)}`, GREY = "148,163,184";
    const al = [], twice = (it) => items.filter((x) => x.place === it.place).length > 1;
    const rows = items.map((it) => {
      const on = segs(it.id, (s) => s === "on"), off = segs(it.id, (s) => s === "unavailable" || s === "unknown");
      on.forEach(([a, b]) => al.push({ a, b, it }));
      // Two in one room (smoke and gas in the kitchen): the kind tells their rows apart.
      return { name: twice(it) && o.kind ? `${it.place} · ${o.kind(it)}` : it.place, off: off.reduce((m, [a, b]) => m + b - a, 0),
        segs: [...off.map(([a, b]) => ({ a, b, rgb: GREY, tip: `${t("w_offline")} · ${WI.dur(b - a, lg)}` })), ...on.map(([a, b]) => ({ a, b, rgb: o.rgb, tip: `${when(a)} · ${WI.dur(b - a, lg)}` }))] };
    });
    const vc = o.valve ? segs(o.valve.id, o.valve.closed) : [];
    if (o.valve) rows.push({ name: o.valve.name, off: 0, segs: vc.map(([a, b]) => ({ a, b, rgb: "125,211,252", tip: `${t("w_closed")} · ${WI.dur(b - a, lg)}` })) });
    al.sort((x, y) => x.a - y.a);
    const last = al.at(-1), offN = rows.filter((r) => r.off > HR).length, r = rl(lg, k);
    let txt = al.length ? t("w_some", { n: al.length, r }) + t("w_last", { where: last.it.place, when: when(last.a), d: WI.dur(last.b - last.a, lg) }) : t("w_none", { n: items.length, r });
    if (offN) txt += t("w_off", { n: offN });
    if (vc.length) txt += t("w_valve", { n: vc.length });
    const out = [ins(txt), box(t("w_lanes"), lanes({ t0, t1, rows }), leg([[`rgb(${o.rgb})`, t("w_list")], [`rgb(${GREY})`, t("w_offline")], ...(o.valve ? [["rgb(125,211,252)", t("w_closed")]] : [])]))];
    const long = al.reduce((m, x) => (x.b - x.a > (m ? m.b - m.a : 0) ? x : m), null), offT = rows.reduce((m, x) => m + x.off, 0);
    out.push(box(t("w_sum"), stats([
      { l: t("w_s_n"), v: String(al.length), c: al.length ? o.rgb : "74,222,128" },
      long ? { l: t("w_s_long"), v: WI.dur(long.b - long.a, lg), s: long.it.place } : null,
      { l: t("w_s_watch"), v: String(items.length) },
      offT ? { l: t("w_s_off"), v: WI.dur(offT, lg), c: GREY } : null,
      o.valve ? { l: t("w_s_valve"), v: String(vc.length) } : null,
    ])));
    if (al.length) out.push(box(t("w_list"), list(al.slice(-15).reverse().map((x) => ({ b: x.it.place, s: when(x.a), v: WI.dur(x.b - x.a, lg), v2: o.kind ? o.kind(x.it) : "", c: o.rgb })))));
    return out;
  }

  globalThis.__wowSheet = { v: 1, open: (card) => tap(card), tap, bind, E, box, stats, ins, list, leg, empty, line, bars, lanes, watch, rich, rl, hist, stat, mean, day, tapSel, MIN, HR, DAY };
})();
