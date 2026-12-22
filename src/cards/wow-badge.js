/*
 * WOW Badge
 * WOW moment: the badges at the top of a view and next to the section headings stop being grey
 * pills. Each one knows what it shows and draws it: a battery fills in its colour and turns red
 * when it runs low, a thermometer takes the colour of its temperature, power flows faster the more
 * it draws, a car drives while the range is shown, a door or a motion sensor glows while it is on.
 * Behind the value, a faint line of the last 24 hours, and an arrow when it is rising or falling.
 * A tap opens its fullscreen view, like the cards.
 *
 * The same element works in a view's badges (a pill) and in a heading's badges (inline, no pill).
 * The DOM is built with createElement and textContent.
 */
(() => {
  const BADGE_VERSION = "1.0.0";
  const WI = globalThis.__wowI18n; // from wow-core.js (deps: ["core"])
  const WS = globalThis.__wowSettings;
  const WA = globalThis.__wowA11y;
  const SHV = globalThis.__wowSheet; // from wow-sheet.js (deps: ["sheet"])
  const MIN = 60e3, HR = 36e5, DAY = 864e5;
  const NS = "http://www.w3.org/2000/svg";
  const GREEN = "74,222,128", AMBER = "251,191,36", RED = "248,113,113", ORANGE = "251,146,60", BLUE = "56,189,248", VIOLET = "196,181,253", GREY = "148,163,184", TEAL = "45,212,191";
  const TONE = { blue: BLUE, green: GREEN, yellow: AMBER, amber: ORANGE, red: RED, pink: "244,114,182", teal: TEAL, violet: VIOLET, grey: GREY };

  const I18N = {
    en: {
      card_desc: "A badge that draws what it shows: a battery that fills, a thermometer in its colour, power that flows, with the last 24 hours behind. For views and section headings.",
      none: "Choose an entity", missing: "Not found", l_entity: "Entity", l_kind: "Drawing", l_show_name: "Show the name", l_graph: "Last 24 hours behind the value", l_color: "Colour", l_charging_entity: "Charging (optional)",
      k_auto: "Automatic (from the sensor)", k_battery: "Battery", k_temperature: "Temperature", k_humidity: "Humidity", k_power: "Power", k_energy: "Energy", k_electric: "Current or voltage", k_distance: "Range or distance", k_binary: "On and off", k_value: "Any value",
      c_auto: "Automatic", up: "rising", down: "falling", charging: "charging",
      r_ins: "Between <b>{a}</b> and <b>{b}</b>, <b>{m}</b> on average.", r_ins_bin: "On <b>{n}</b> times, <b>{d}</b> in total.", r_ins_none: "It was off the whole time.",
      r_hist: "History", r_sum: "Summary", r_min: "Lowest", r_max: "Highest", r_avg: "Average", r_chg: "Change", r_times: "Times on", r_total: "Time on", r_long: "Longest", r_lanes: "When it was on",
    },
    es: {
      card_desc: "Una insignia que dibuja lo que muestra: una batería que se llena, un termómetro con su color, la potencia que fluye, con las últimas 24 horas de fondo. Para vistas y títulos de sección.",
      none: "Elige una entidad", missing: "No encontrada", l_entity: "Entidad", l_kind: "Dibujo", l_show_name: "Mostrar el nombre", l_graph: "Últimas 24 horas detrás del valor", l_color: "Color", l_charging_entity: "Cargando (opcional)",
      k_auto: "Automático (según el sensor)", k_battery: "Batería", k_temperature: "Temperatura", k_humidity: "Humedad", k_power: "Potencia", k_energy: "Energía", k_electric: "Corriente o tensión", k_distance: "Autonomía o distancia", k_binary: "Encendido y apagado", k_value: "Cualquier valor",
      c_auto: "Automático", up: "subiendo", down: "bajando", charging: "cargando",
      r_ins: "Entre <b>{a}</b> y <b>{b}</b>, con <b>{m}</b> de media.", r_ins_bin: "Se activó <b>{n}</b> veces, <b>{d}</b> en total.", r_ins_none: "Estuvo apagado todo el tiempo.",
      r_hist: "Historial", r_sum: "Resumen", r_min: "Mínimo", r_max: "Máximo", r_avg: "Media", r_chg: "Cambio", r_times: "Veces", r_total: "Tiempo activo", r_long: "La más larga", r_lanes: "Cuándo estuvo activo",
    },
    ca: {
      card_desc: "Una insígnia que dibuixa el que mostra: una bateria que s'omple, un termòmetre amb el seu color, la potència que flueix, amb les últimes 24 hores al fons. Per a vistes i títols de secció.",
      none: "Tria una entitat", missing: "No trobada", l_entity: "Entitat", l_kind: "Dibuix", l_show_name: "Mostra el nom", l_graph: "Últimes 24 hores darrere del valor", l_color: "Color", l_charging_entity: "Carregant (opcional)",
      k_auto: "Automàtic (segons el sensor)", k_battery: "Bateria", k_temperature: "Temperatura", k_humidity: "Humitat", k_power: "Potència", k_energy: "Energia", k_electric: "Corrent o tensió", k_distance: "Autonomia o distància", k_binary: "Encès i apagat", k_value: "Qualsevol valor",
      c_auto: "Automàtic", up: "pujant", down: "baixant", charging: "carregant",
      r_ins: "Entre <b>{a}</b> i <b>{b}</b>, amb <b>{m}</b> de mitjana.", r_ins_bin: "S'ha activat <b>{n}</b> vegades, <b>{d}</b> en total.", r_ins_none: "Ha estat apagat tot el temps.",
      r_hist: "Historial", r_sum: "Resum", r_min: "Mínim", r_max: "Màxim", r_avg: "Mitjana", r_chg: "Canvi", r_times: "Vegades", r_total: "Temps actiu", r_long: "La més llarga", r_lanes: "Quan ha estat actiu",
    },
    de: {
      card_desc: "Ein Badge, das zeigt, was es misst: ein Akku, der sich füllt, ein Thermometer in seiner Farbe, fließende Leistung, dahinter die letzten 24 Stunden. Für Ansichten und Abschnittsüberschriften.",
      none: "Wähle eine Entität", missing: "Nicht gefunden", l_entity: "Entität", l_kind: "Zeichnung", l_show_name: "Namen anzeigen", l_graph: "Letzte 24 Stunden hinter dem Wert", l_color: "Farbe", l_charging_entity: "Lädt (optional)",
      k_auto: "Automatisch (nach dem Sensor)", k_battery: "Akku", k_temperature: "Temperatur", k_humidity: "Luftfeuchte", k_power: "Leistung", k_energy: "Energie", k_electric: "Strom oder Spannung", k_distance: "Reichweite oder Strecke", k_binary: "An und aus", k_value: "Beliebiger Wert",
      c_auto: "Automatisch", up: "steigend", down: "fallend", charging: "lädt",
      r_ins: "Zwischen <b>{a}</b> und <b>{b}</b>, im Mittel <b>{m}</b>.", r_ins_bin: "<b>{n}</b> Mal an, insgesamt <b>{d}</b>.", r_ins_none: "Die ganze Zeit aus.",
      r_hist: "Verlauf", r_sum: "Übersicht", r_min: "Tiefstwert", r_max: "Höchstwert", r_avg: "Mittel", r_chg: "Änderung", r_times: "Mal an", r_total: "Zeit an", r_long: "Am längsten", r_lanes: "Wann es an war",
    },
    nl: {
      card_desc: "Een badge die tekent wat hij toont: een batterij die zich vult, een thermometer in zijn kleur, vermogen dat stroomt, met de laatste 24 uur erachter. Voor weergaven en sectiekoppen.",
      none: "Kies een entiteit", missing: "Niet gevonden", l_entity: "Entiteit", l_kind: "Tekening", l_show_name: "Naam tonen", l_graph: "Laatste 24 uur achter de waarde", l_color: "Kleur", l_charging_entity: "Laden (optioneel)",
      k_auto: "Automatisch (volgens de sensor)", k_battery: "Batterij", k_temperature: "Temperatuur", k_humidity: "Luchtvochtigheid", k_power: "Vermogen", k_energy: "Energie", k_electric: "Stroom of spanning", k_distance: "Actieradius of afstand", k_binary: "Aan en uit", k_value: "Elke waarde",
      c_auto: "Automatisch", up: "stijgend", down: "dalend", charging: "laadt",
      r_ins: "Tussen <b>{a}</b> en <b>{b}</b>, gemiddeld <b>{m}</b>.", r_ins_bin: "<b>{n}</b> keer aan, <b>{d}</b> in totaal.", r_ins_none: "Stond de hele tijd uit.",
      r_hist: "Geschiedenis", r_sum: "Overzicht", r_min: "Laagste", r_max: "Hoogste", r_avg: "Gemiddeld", r_chg: "Verschil", r_times: "Keer aan", r_total: "Tijd aan", r_long: "Langste", r_lanes: "Wanneer het aan stond",
    },
    "zh-Hans": {
      card_desc: "会画出自身数据的徽章：电池会充满，温度计显示对应颜色，功率在流动，背景是最近 24 小时。适用于视图和分区标题。",
      none: "选择一个实体", missing: "未找到", l_entity: "实体", l_kind: "图形", l_show_name: "显示名称", l_graph: "数值背后显示最近 24 小时", l_color: "颜色", l_charging_entity: "充电中（可选）",
      k_auto: "自动（根据传感器）", k_battery: "电池", k_temperature: "温度", k_humidity: "湿度", k_power: "功率", k_energy: "能量", k_electric: "电流或电压", k_distance: "续航或距离", k_binary: "开和关", k_value: "任意数值",
      c_auto: "自动", up: "上升", down: "下降", charging: "充电中",
      r_ins: "在 <b>{a}</b> 到 <b>{b}</b> 之间，平均 <b>{m}</b>。", r_ins_bin: "开启 <b>{n}</b> 次，共 <b>{d}</b>。", r_ins_none: "一直是关闭的。",
      r_hist: "历史", r_sum: "摘要", r_min: "最低", r_max: "最高", r_avg: "平均", r_chg: "变化", r_times: "开启次数", r_total: "开启时长", r_long: "最长一次", r_lanes: "开启时段",
    },
  };
  const T = (lg, k, v) => WI.t(I18N, lg, k, v);

  /* Temperature colours: the scales of the temperature card, chosen by the name like there */
  const SCALES = {
    room: [[14, [96, 165, 250]], [18, [56, 189, 248]], [20, [52, 211, 153]], [22, [163, 230, 53]], [24.5, [250, 204, 21]], [27, [251, 146, 60]], [30, [239, 68, 68]]],
    outdoor: [[-5, [167, 139, 250]], [0, [96, 165, 250]], [8, [56, 189, 248]], [15, [52, 211, 153]], [22, [163, 230, 53]], [28, [250, 204, 21]], [33, [251, 146, 60]], [40, [239, 68, 68]]],
    water: [[20, [56, 189, 248]], [32, [52, 211, 153]], [40, [250, 204, 21]], [50, [251, 146, 60]], [62, [239, 68, 68]]],
  };
  const scaleOf = (s, v) => (/exterior|outdoor|outside|fuera|calle|terraza|jard[ií]n|balc[oó]n/.test(s) ? "outdoor" : /\bacs\b|dhw|agua|water|dep[oó]sito|boiler|\btermo\b|impuls|retorno|suelo|radiant|flow|caldera|inercia/.test(s) || v > 34 ? "water" : "room");
  const stopRgb = (stops, v) => {
    v = Math.min(stops.at(-1)[0], Math.max(stops[0][0], v));
    for (let i = 1; i < stops.length; i++) if (v <= stops[i][0]) { const [a, ca] = stops[i - 1], [b, cb] = stops[i], k = (v - a) / (b - a || 1); return ca.map((c, j) => Math.round(c + (cb[j] - c) * k)).join(","); }
    return stops.at(-1)[1].join(",");
  };

  /* What a sensor is, from what Home Assistant knows about it: class first, then the unit */
  const KINDS = ["battery", "temperature", "humidity", "power", "energy", "electric", "distance", "binary", "value"];
  function kindOf(id, st) {
    const d = id.split(".")[0], a = st?.attributes || {}, dc = a.device_class, u = a.unit_of_measurement;
    if (["binary_sensor", "input_boolean", "switch", "light", "fan", "lock", "cover"].includes(d)) return "binary";
    if (dc === "battery" || (u === "%" && /battery|bater|soc\b|state_of_charge|charge_level|akku|accu/i.test(`${id} ${a.friendly_name || ""}`))) return "battery";
    if (dc === "temperature" || u === "°C" || u === "°F") return "temperature";
    if (dc === "humidity" || dc === "moisture") return "humidity";
    if (dc === "power" || ["W", "kW", "MW"].includes(u)) return "power";
    if (dc === "energy" || ["Wh", "kWh", "MWh"].includes(u)) return "energy";
    if (["current", "voltage"].includes(dc) || ["A", "mA", "V", "mV"].includes(u)) return "electric";
    if (dc === "distance" || ["km", "mi", "m"].includes(u)) return "distance";
    return "value";
  }
  /* How much it must move in an hour to show an arrow */
  const TREND = { temperature: 0.3, humidity: 2, battery: 1, distance: 2, electric: Infinity, power: Infinity, energy: Infinity, value: Infinity };

  const svg = (tag, attrs, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) n.setAttribute(k, v);
    if (parent) parent.appendChild(n);
    return n;
  };
  const el = (tag, cls, parent, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  };

  /* The drawings, 24 × 24. Each returns the parts the update moves. */
  let UID = 0;
  const DRAW = {
    battery(g) {
      const id = `bc${++UID}`;
      const cp = svg("clipPath", { id }, svg("defs", {}, g));
      svg("rect", { x: 7, y: 5, width: 10, height: 16, rx: 2.2 }, cp);
      const fill = svg("rect", { class: "lq", x: 7, y: 21, width: 10, height: 0, "clip-path": `url(#${id})` }, g);
      svg("rect", { class: "ln", x: 7, y: 5, width: 10, height: 16, rx: 2.2 }, g);
      svg("rect", { class: "fc", x: 9.8, y: 2.6, width: 4.4, height: 2.4, rx: 0.8 }, g);
      const bolt = svg("path", { class: "bolt", d: "M12.9 8.2 9.8 13.4h2.4l-1.1 4.6 3.4-5.6h-2.5z" }, g);
      return { fill, bolt };
    },
    temperature(g) {
      svg("rect", { class: "ln", x: 9.6, y: 2.5, width: 4.8, height: 13.5, rx: 2.4 }, g);
      svg("circle", { class: "ln", cx: 12, cy: 18.2, r: 3.6 }, g);
      const fill = svg("rect", { class: "fc", x: 11, y: 10, width: 2, height: 8 }, g);
      svg("circle", { class: "fc", cx: 12, cy: 18.2, r: 2.3 }, g);
      return { fill };
    },
    humidity(g) {
      const id = `hc${++UID}`, d = "M12 3c3.6 4.3 6 7.6 6 10.8a6 6 0 0 1-12 0C6 10.6 8.4 7.3 12 3z";
      svg("path", { d }, svg("clipPath", { id }, svg("defs", {}, g)));
      const fill = svg("rect", { class: "lq", x: 4, y: 20, width: 16, height: 0, "clip-path": `url(#${id})` }, g);
      svg("path", { class: "ln", d }, g);
      return { fill };
    },
    power(g) {
      svg("path", { class: "fc glow", d: "M13.6 2.5 5.8 13.4h5.4l-1.4 8.1 8.4-11.6h-5.5z" }, g);
      const flow = svg("path", { class: "flow", d: "M3 20.5h18" }, g);
      return { flow };
    },
    energy(g) {
      svg("path", { class: "ln", d: "M13.6 2.5 5.8 13.4h5.4l-1.4 8.1 8.4-11.6h-5.5z" }, g);
      return {};
    },
    electric(g) {
      svg("path", { class: "ln wave", d: "M2 12c2.5-6 5-6 7.5 0s5 6 7.5 0 3.5-4.5 5-2.5" }, g);
      return {};
    },
    distance(g) {
      const car = svg("g", { class: "car" }, g);
      svg("path", { class: "fc", d: "M2.5 15.2c0-1.2.7-2 1.9-2.3l3.1-.8 2.7-2.6c.5-.5 1.1-.7 1.8-.7h4.1c.8 0 1.5.3 2 .9l2.1 2.4 1.9.5c1 .3 1.6 1.1 1.6 2.1v.8c0 .5-.4.9-.9.9H3.4c-.5 0-.9-.4-.9-.9z" }, car);
      svg("path", { class: "win", d: "M8.9 12.3 10.7 10.6c.3-.3.7-.4 1.1-.4h3.4c.5 0 .9.2 1.2.5l1.6 1.6z" }, car);
      svg("circle", { class: "wh", cx: 8, cy: 16.6, r: 1.9 }, car);
      svg("circle", { class: "wh", cx: 16, cy: 16.6, r: 1.9 }, car);
      svg("path", { class: "ln road", d: "M1.5 20.5h21" }, g);
      return {};
    },
    binary(g) {
      const halo = svg("circle", { class: "halo", cx: 12, cy: 12, r: 8 }, g);
      const dot = svg("circle", { class: "dot", cx: 12, cy: 12, r: 4.5 }, g);
      return { halo, dot };
    },
  };

  const CSS = `
:host{display:inline-block;--rgb:${GREY};-webkit-tap-highlight-color:transparent;max-width:100%}
.b{position:relative;display:inline-flex;align-items:center;gap:8px;height:var(--ha-badge-size,36px);padding:0 13px 0 5px;box-sizing:border-box;border-radius:var(--ha-badge-border-radius,18px);overflow:hidden;isolation:isolate;cursor:pointer;outline:none;
  background:linear-gradient(135deg,rgba(var(--rgb),.10),rgba(255,255,255,.02) 55%),#16181f;border:1px solid rgba(255,255,255,.08);box-shadow:0 2px 10px rgba(0,0,0,.25);color:#f3f4f6;
  font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased;transition:border-color .3s,box-shadow .3s,transform .15s;white-space:nowrap;max-width:100%}
.b:hover{border-color:rgba(var(--rgb),.4)}
.b:active{transform:scale(.97)}
.b:focus-visible{box-shadow:0 0 0 2px rgb(var(--rgb))}
.b.on{border-color:rgba(var(--rgb),.35);box-shadow:0 2px 14px rgba(var(--rgb),.18)}
.lt .b{background:linear-gradient(135deg,rgba(var(--rgb),.13),rgba(255,255,255,.6) 55%),#fff;border-color:rgba(15,23,42,.09);box-shadow:0 1px 6px rgba(15,23,42,.07);color:#0f172a}
.sp{position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;-webkit-mask-image:linear-gradient(90deg,transparent 18%,#000 55%);mask-image:linear-gradient(90deg,transparent 18%,#000 55%)}
.sp .a{fill:url(#g);stroke:none}
.sp .l{fill:none;stroke:rgba(var(--rgb),.6);stroke-width:1.2;vector-effect:non-scaling-stroke;stroke-linejoin:round}
.ic{flex:none;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:rgba(var(--rgb),.16);color:rgb(var(--rgb))}
.ic svg{width:19px;height:19px;overflow:visible}
.ic ha-state-icon{--mdc-icon-size:17px}
.ln{fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.fc{fill:currentColor}
.lq{fill:currentColor;transition:y .9s cubic-bezier(.3,.7,.3,1),height .9s cubic-bezier(.3,.7,.3,1)}
.bolt{fill:#fff;opacity:0;stroke:rgba(0,0,0,.25);stroke-width:.6}
.chg .bolt{opacity:1}
.chg .lq{animation:breathe 2.4s ease-in-out infinite}
.glow{transform-box:fill-box;transform-origin:center}
.on .glow{animation:zap var(--spd,2s) ease-in-out infinite}
.flow{fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-dasharray:2 3.2;opacity:0}
.on .flow{opacity:.8;animation:dash var(--spd,2s) linear infinite}
.rev .flow{animation-direction:reverse}
.wave{stroke-dasharray:30;animation:dash2 2.6s linear infinite}
.car{animation:drive 1.8s ease-in-out infinite}
.win{fill:#16181f;opacity:.55}
.lt .win{fill:#fff}
.wh{fill:#16181f;stroke:currentColor;stroke-width:1.2}
.lt .wh{fill:#fff}
.road{stroke-dasharray:3 3;animation:dash 0.9s linear infinite;opacity:.6}
.dot{fill:currentColor;opacity:.45;transition:opacity .3s}
.halo{fill:currentColor;opacity:0;transform-box:fill-box;transform-origin:center}
.on .dot{opacity:1}
.on .halo{animation:ping 2s ease-out infinite}
.tx{display:flex;flex-direction:column;justify-content:center;min-width:0;line-height:1.1}
.nm{font-size:10.5px;font-weight:500;opacity:.62;overflow:hidden;text-overflow:ellipsis}
.v{display:flex;align-items:baseline;gap:2px;font-size:14px;font-weight:600;letter-spacing:-.01em;font-variant-numeric:tabular-nums;overflow:hidden;text-overflow:ellipsis}
.u{font-size:11px;font-weight:500;opacity:.6}
.tr{font-style:normal;font-size:11px;font-weight:700;color:rgb(var(--rgb));margin-left:3px}
.tr:empty{display:none}
/* In a section heading: no pill, the size of Home Assistant's heading badges */
:host(.inline) .b{height:auto;padding:2px 4px;gap:5px;background:none;border:none;box-shadow:none;border-radius:8px;color:var(--primary-text-color,#e5e7eb)}
:host(.inline) .b:hover{background:rgba(var(--rgb),.08)}
:host(.inline) .ic{width:20px;height:20px;background:none}
:host(.inline) .ic svg{width:18px;height:18px}
:host(.inline) .sp,:host(.inline) .nm{display:none}
:host(.inline) .v{font-size:var(--ha-font-size-m,14px);font-weight:500}
.still *,.paused *{animation-play-state:paused !important}
.still *{animation:none !important}
@keyframes breathe{50%{opacity:.6}}
@keyframes zap{0%,100%{transform:scale(1);filter:none}50%{transform:scale(1.12);filter:drop-shadow(0 0 3px rgb(var(--rgb)))}}
@keyframes dash{to{stroke-dashoffset:-10.4}}
@keyframes dash2{to{stroke-dashoffset:-60}}
@keyframes drive{0%,100%{transform:translateX(-1px)}50%{transform:translateX(1px) translateY(-.4px)}}
@keyframes ping{0%{opacity:.45;transform:scale(.55)}100%{opacity:0;transform:scale(1.25)}}
@media (prefers-reduced-motion:reduce){*{animation:none !important}}
`;

  const isDark = (h, c) => (c?.theme === "dark" ? true : c?.theme === "light" ? false : typeof h?.themes?.darkMode === "boolean" ? h.themes.darkMode : true);

  class WowBadge extends HTMLElement {
    static getConfigElement() { return document.createElement("wow-badge-editor"); }
    static getStubConfig(h) {
      const ids = Object.keys(h?.states || {});
      return { entity: ids.find((i) => h.states[i].attributes?.device_class === "battery") || ids.find((i) => i.startsWith("sensor.")) || "" };
    }
    setConfig(c) {
      if (!c) throw new Error("wow-badge: no config");
      this._config = { tap_action: "fullscreen", graph: true, ...c };
      this._config.animations = WS.anim(this, c);
      this._pts = null; this._ptsFor = null;
      if (this._hass) this._update();
    }
    set hass(h) {
      WS.hass(h);
      const old = this._hass;
      this._hass = h;
      const id = this._config?.entity, ch = this._config?.charging_entity;
      if (old && old.states[id] === h.states[id] && (!ch || old.states[ch] === h.states[ch]) && old.themes?.darkMode === h.themes?.darkMode && old.language === h.language) return;
      // A new reading goes onto the line straight away
      const st = h.states[id], v = parseFloat(st?.state);
      if (this._pts && Number.isFinite(v) && st !== old?.states[id]) { this._pts.push([Date.now(), v]); if (this._pts.length > 2000) this._pts.splice(0, 500); }
      this._update();
    }
    get hass() { return this._hass; }
    connectedCallback() {
      // A heading's badges are drawn inline, without the pill
      this.classList.toggle("inline", this._config?.style === "inline" || (this._config?.style !== "pill" && this.parentElement?.tagName === "HUI-HEADING-BADGE"));
      this._io = new IntersectionObserver((en) => { this._visible = en[0].isIntersecting; this._pause(); if (this._visible) this._loadLine(); });
      this._io.observe(this);
      this._tick = setInterval(() => { if (this._visible && !document.hidden) this._loadLine(true); }, 10 * MIN);
      if (this._hass) this._update();
    }
    disconnectedCallback() { this._io?.disconnect(); clearInterval(this._tick); }
    _pause() { this._b?.classList.toggle("paused", !this._visible || document.hidden); }
    get _lg() { return WI.lang(this._hass, this._config); }
    _t(k, v) { return T(this._lg, k, v); }

    _build(kind) {
      if (!this.shadowRoot) this.attachShadow({ mode: "open" });
      const r = this.shadowRoot;
      r.replaceChildren();
      el("style", null, r, CSS);
      const wrap = el("div", "w", r);
      const b = el("div", "b", wrap);
      b.tabIndex = 0;
      b.setAttribute("role", "button");
      // The last 24 hours, behind the value
      const sp = svg("svg", { class: "sp", viewBox: "0 0 100 36", preserveAspectRatio: "none", "aria-hidden": "true" }, b);
      const gr = svg("linearGradient", { id: "g", x1: 0, y1: 0, x2: 0, y2: 1 }, svg("defs", {}, sp));
      svg("stop", { offset: 0, "stop-color": "rgb(var(--rgb))", "stop-opacity": 0.26 }, gr);
      svg("stop", { offset: 1, "stop-color": "rgb(var(--rgb))", "stop-opacity": 0 }, gr);
      const area = svg("path", { class: "a" }, sp), line = svg("path", { class: "l" }, sp);
      const ic = el("span", "ic", b);
      ic.setAttribute("aria-hidden", "true");
      let parts = {};
      if (DRAW[kind] && !this._config.icon) {
        const s = svg("svg", { viewBox: "0 0 24 24" }, ic);
        parts = DRAW[kind](s);
      } else if (customElements.get("ha-state-icon")) {
        parts.icon = el("ha-state-icon", null, ic);
      } else parts.icon = svg("circle", { cx: 12, cy: 12, r: 5, class: "fc" }, svg("svg", { viewBox: "0 0 24 24" }, ic));
      const tx = el("span", "tx", b), nm = el("span", "nm", tx), v = el("span", "v", tx);
      const num = el("span", "n", v), u = el("span", "u", v), tr = el("i", "tr", v);
      tr.setAttribute("aria-hidden", "true");
      SHV.bind(this, b);
      this._wrap = wrap;
      this._b = b;
      this._e = { sp, area, line, nm, num, u, tr, parts };
      this._kind = kind;
      this._icon = this._config.icon;
    }

    _model() {
      const h = this._hass, c = this._config, id = c.entity, st = h?.states[id];
      if (!id || !st) return { missing: true, id };
      const kind = c.kind && KINDS.includes(c.kind) ? c.kind : kindOf(id, st);
      const a = st.attributes || {}, name = c.name || a.friendly_name || id;
      const raw = parseFloat(st.state), bad = ["unavailable", "unknown"].includes(st.state);
      return { id, st, a, kind, name, v: bad || !Number.isFinite(raw) ? null : raw, bad, u: a.unit_of_measurement || "" };
    }

    _update() {
      const h = this._hass, c = this._config;
      if (!h || !c) return;
      const m = this._model(), kind = m.missing ? "value" : m.kind;
      if (!this._b || this._kind !== kind || this._icon !== c.icon) this._build(kind);
      const E = this._e, b = this._b, fl = WI.fmtLang(h, c);
      this._wrap.classList.toggle("lt", !isDark(h, c));
      b.classList.toggle("still", c.animations === false);
      E.nm.textContent = c.show_name ? (m.missing ? "" : m.name) : "";
      E.nm.hidden = !c.show_name;
      if (m.missing) {
        b.style.setProperty("--rgb", GREY);
        E.num.textContent = c.entity ? this._t("missing") : this._t("none");
        E.u.textContent = ""; E.tr.textContent = "";
        WA.describe(b, c.entity || "");
        return;
      }
      const { st, a, v } = m;
      let rgb, on = false, txt = null, unit = m.u, dec = null;
      const prec = h.entities?.[m.id]?.display_precision;
      switch (kind) {
        case "battery": {
          rgb = v === null ? GREY : v < 15 ? RED : v < 30 ? ORANGE : GREEN;
          const chg = c.charging_entity ? ["on", "charging", "true"].includes(String(h.states[c.charging_entity]?.state).toLowerCase()) : a.battery_charging === true || st.attributes?.charging === true;
          b.classList.toggle("chg", !!chg);
          on = !!chg;
          const lvl = Math.max(0, Math.min(100, v ?? 0)), hh = (16 * lvl) / 100;
          E.parts.fill?.setAttribute("y", (21 - hh).toFixed(2));
          E.parts.fill?.setAttribute("height", hh.toFixed(2));
          dec = 0;
          break;
        }
        case "temperature": {
          const s = `${m.id} ${m.name}`.toLowerCase(), cel = m.u === "°F" ? ((v ?? 0) - 32) / 1.8 : v ?? 20;
          const sc = SCALES[scaleOf(s, cel)];
          rgb = v === null ? GREY : stopRgb(sc, cel);
          const k = Math.max(0, Math.min(1, (cel - sc[0][0]) / (sc.at(-1)[0] - sc[0][0]))), hh = 2 + 12 * k;
          E.parts.fill?.setAttribute("y", (17 - hh).toFixed(2));
          E.parts.fill?.setAttribute("height", hh.toFixed(2));
          dec = 1;
          break;
        }
        case "humidity": {
          rgb = v === null ? GREY : v < 30 ? ORANGE : v > 70 ? "129,140,248" : BLUE;
          const hh = (17 * Math.max(0, Math.min(100, v ?? 0))) / 100;
          E.parts.fill?.setAttribute("y", (20 - hh).toFixed(2));
          E.parts.fill?.setAttribute("height", hh.toFixed(2));
          dec = 0;
          break;
        }
        case "power": {
          const w = (v ?? 0) * (m.u === "kW" ? 1e3 : m.u === "MW" ? 1e6 : 1);
          on = Math.abs(w) >= 5;
          rgb = !on ? GREY : w < 0 ? GREEN : AMBER;
          b.classList.toggle("rev", w < 0);
          // faster with more power: 2.4 s a pulse at 10 W, 0.5 s from 5 kW
          b.style.setProperty("--spd", `${Math.max(0.5, 2.4 - 0.5 * Math.log10(Math.max(10, Math.abs(w)) / 10)).toFixed(2)}s`);
          // W from a kW and up, read as kW
          if (Math.abs(w) >= 1000 && m.u === "W") { unit = "kW"; txt = new Intl.NumberFormat(fl, { maximumFractionDigits: 2, minimumFractionDigits: Math.abs(w) < 1e4 ? 2 : 1 }).format(w / 1e3); }
          else dec = m.u === "W" ? 0 : 2;
          break;
        }
        case "energy": rgb = AMBER; dec = 1; break;
        case "electric": rgb = TEAL; dec = 1; break;
        case "distance": rgb = (v ?? 0) < 50 && /range|autonom|reichw|bereik/i.test(`${m.id} ${m.name}`) ? ORANGE : BLUE; dec = 0; break;
        case "binary": {
          on = ["on", "open", "opening", "unlocked", "home", "playing", "heat", "cool"].includes(st.state);
          const dc = a.device_class;
          rgb = !on ? GREY : ["door", "window", "opening", "garage_door"].includes(dc) ? ORANGE : ["motion", "occupancy", "presence"].includes(dc) ? VIOLET : ["smoke", "gas", "moisture", "problem", "safety", "carbon_monoxide"].includes(dc) ? RED : st.entity_id.startsWith("light.") ? AMBER : GREEN;
          txt = h.formatEntityState ? h.formatEntityState(st) : st.state;
          unit = "";
          break;
        }
        default:
          rgb = BLUE;
          if (v === null) { txt = h.formatEntityState ? h.formatEntityState(st) : st.state; unit = ""; }
      }
      if (c.color && c.color !== "auto") rgb = TONE[c.color] || (/^#?[0-9a-f]{6}$/i.test(c.color) ? ((n) => `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`)(parseInt(c.color.replace("#", ""), 16)) : rgb);
      if (m.bad) { rgb = GREY; txt = h.formatEntityState ? h.formatEntityState(st) : st.state; unit = ""; }
      b.style.setProperty("--rgb", rgb);
      b.classList.toggle("on", on);
      if (txt === null) {
        const d = Number.isInteger(prec) ? prec : dec ?? (Math.abs(v) >= 100 ? 0 : 1);
        txt = new Intl.NumberFormat(fl, { maximumFractionDigits: d, minimumFractionDigits: Number.isInteger(prec) ? prec : 0 }).format(v);
      }
      E.num.textContent = txt;
      E.u.textContent = unit ? (unit === "%" ? " %" : ` ${unit}`) : "";
      if (E.parts.icon?.tagName === "HA-STATE-ICON") { E.parts.icon.hass = h; E.parts.icon.stateObj = st; if (c.icon) E.parts.icon.icon = c.icon; }
      // The arrow: how much it moved in the last hour
      let tr = "", trw = "";
      if (this._pts?.length && v !== null && Number.isFinite(TREND[kind])) {
        const t1 = Date.now() - HR, past = [...this._pts].reverse().find((p) => p[0] <= t1);
        const dv = past ? v - past[1] : 0;
        if (Math.abs(dv) >= TREND[kind]) { tr = dv > 0 ? "↑" : "↓"; trw = this._t(dv > 0 ? "up" : "down"); }
      }
      E.tr.textContent = tr;
      this._drawLine();
      WA.describe(b, [c.show_name ? "" : m.name, trw, b.classList.contains("chg") ? this._t("charging") : ""].filter(Boolean).join(", "));
      this._kindNow = kind;
      this._sheetView?.refresh();
    }

    /* The line behind: 24 h of history, loaded when the badge is first seen and every 10 minutes */
    async _loadLine(force) {
      const h = this._hass, c = this._config;
      if (!h || !c?.entity || c.graph === false || this.classList.contains("inline") || this._kindNow === "binary") return;
      if (this._ptsFor === c.entity && !force) return;
      if (this._loading) return;
      this._loading = true;
      try {
        const t1 = Date.now(), H = await SHV.hist(h, [c.entity], t1 - DAY, t1);
        this._pts = (H[c.entity] || []).filter((p) => p.v !== null).map((p) => [p.t, p.v]);
        this._ptsFor = c.entity;
        this._update();
      } catch (e) { /* no history: the badge works without its line */ } finally { this._loading = false; }
    }
    _drawLine() {
      const E = this._e, P = this._pts;
      if (!P || P.length < 2 || this._config.graph === false) { E.area.setAttribute("d", ""); E.line.setAttribute("d", ""); return; }
      const t1 = Date.now(), t0 = t1 - DAY, pts = P.filter((p) => p[0] >= t0);
      const first = [...P].reverse().find((p) => p[0] < t0);
      if (first) pts.unshift([t0, first[1]]);
      if (pts.length < 2) return;
      let lo = Math.min(...pts.map((p) => p[1])), hi = Math.max(...pts.map((p) => p[1]));
      if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
      // the line keeps to the lower two thirds, under the text
      // the line keeps to the lower band, under the text, joined smoothly
      const x = (t) => (((t - t0) / DAY) * 100).toFixed(2), y = (v) => (33.5 - ((v - lo) / (hi - lo)) * 11).toFixed(2);
      const B = 48, step = DAY / B, seg = [];
      // the value at each half hour, read between the two readings around it
      for (let k = 0, j = 0; k <= B; k++) {
        const tb = t0 + k * step;
        while (j < pts.length - 1 && pts[j + 1][0] <= tb) j++;
        const p = pts[j], q = pts[j + 1];
        seg.push([tb, !q || tb <= p[0] ? p[1] : p[1] + ((q[1] - p[1]) * (tb - p[0])) / (q[0] - p[0])]);
      }
      let d = `M${x(seg[0][0])} ${y(seg[0][1])}`;
      for (let k = 1; k < seg.length; k++) { const [a, b] = [seg[k - 1], seg[k]], mx = x((a[0] + b[0]) / 2); d += `C${mx} ${y(a[1])} ${mx} ${y(b[1])} ${x(b[0])} ${y(b[1])}`; }
      E.line.setAttribute("d", d);
      E.area.setAttribute("d", `${d}L100 36L0 36Z`);
    }

    /* The fullscreen view: the history of the chosen range, with its lowest, highest and average */
    _sheet() {
      const h = this._hass, c = this._config, m = this._model();
      return {
        name: m.missing ? c.entity : m.name, sub: "", rgb: this._b?.style.getPropertyValue("--rgb") || GREY, light: !isDark(h, c),
        big: this._e?.num.textContent || "", unit: this._e?.u.textContent.trim() || "",
        ranges: ["24h", "7d", "30d"], range: "24h", entity: m.missing ? null : m.id, build: (k, t0, t1) => this._sheetBuild(k, t0, t1),
      };
    }
    async _sheetBuild(k, t0, t1) {
      const h = this._hass, c = this._config, lg = this._lg, fl = WI.fmtLang(h, c), m = this._model(), t = (x, v) => this._t(x, v);
      if (m.missing) return [SHV.empty(lg)];
      const H = await SHV.hist(h, [m.id], t0, t1), P = H[m.id] || [], rgb = this._b.style.getPropertyValue("--rgb") || GREY;
      if (m.kind === "binary" || m.v === null) {
        const ON = ["on", "open", "opening", "unlocked", "home", "playing", "heat", "cool"];
        const sp = [];
        let a = null;
        for (const p of P) { const y = ON.includes(p.s); if (y && a === null) a = Math.max(p.t, t0); else if (!y && a !== null) { sp.push([a, p.t]); a = null; } }
        if (a !== null) sp.push([a, t1]);
        if (!P.length) return [SHV.empty(lg)];
        const tot = sp.reduce((s, [x, y]) => s + y - x, 0), lng = sp.reduce((s, [x, y]) => Math.max(s, y - x), 0), D = (ms) => WI.dur(ms, lg);
        return [
          SHV.ins(sp.length ? t("r_ins_bin", { n: sp.length, d: D(tot) }) : t("r_ins_none")),
          SHV.box(t("r_lanes"), SHV.lanes({ t0, t1, rows: [{ name: m.name, segs: sp.map(([x, y]) => ({ a: x, b: y, rgb, tip: `${WI.time(x, fl)} · ${D(y - x)}` })) }] })),
          SHV.box(t("r_sum"), SHV.stats([{ l: t("r_times"), v: String(sp.length), c: rgb }, { l: t("r_total"), v: D(tot) }, { l: t("r_long"), v: D(lng) }])),
        ];
      }
      const pts = P.filter((p) => p.v !== null).map((p) => [p.t, p.v]);
      if (pts.length < 2) return [SHV.empty(lg)];
      const u = this._e.u.textContent.trim(), scale = u === "kW" && m.u === "W" ? 1e-3 : 1;
      const d = Math.abs(m.v ?? 0) >= 100 || u === "%" ? 0 : 1, nf = (v) => `${new Intl.NumberFormat(fl, { maximumFractionDigits: d }).format(v * scale)}${u ? (u === "%" ? " %" : ` ${u}`) : ""}`;
      // the time-weighted average: each reading counts for as long as it held
      let sum = 0, span = 0;
      pts.forEach((p, i) => { const a = Math.max(p[0], t0), b = Math.min(pts[i + 1]?.[0] ?? t1, t1); if (b > a) { sum += p[1] * (b - a); span += b - a; } });
      const vals = pts.map((p) => p[1]), lo = Math.min(...vals), hi = Math.max(...vals), avg = span ? sum / span : vals[0], chg = vals.at(-1) - vals[0];
      return [
        SHV.ins(t("r_ins", { a: nf(lo), b: nf(hi), m: nf(avg) })),
        SHV.box(t("r_hist"), SHV.line({ t0, t1, series: [{ pts, rgb, area: true }], fmt: nf, h: 200, ...(m.kind === "battery" || m.kind === "humidity" ? { min: 0, max: 100 } : {}) })),
        SHV.box(t("r_sum"), SHV.stats([
          { l: t("r_min"), v: nf(lo), c: rgb }, { l: t("r_max"), v: nf(hi), c: rgb }, { l: t("r_avg"), v: nf(avg) },
          { l: t("r_chg"), v: `${chg > 0 ? "+" : chg < 0 ? "−" : ""}${nf(Math.abs(chg))}` },
        ])),
      ];
    }
  }

  /* Editor: the standard Home Assistant form */
  const ED_DEF = { kind: "auto", color: "auto", tap_action: "fullscreen", theme: "auto", language: "auto", graph: true, show_name: false };
  const edSchema = (lg) => {
    const sel = (o) => ({ select: { mode: "dropdown", options: o.map(([value, label]) => ({ value, label })) } });
    return [
      { name: "entity", required: true, selector: { entity: {} } },
      { type: "grid", name: "", flatten: true, schema: [{ name: "name", selector: { text: {} } }, { name: "icon", selector: { icon: {} } }] },
      { name: "kind", selector: sel([["auto", T(lg, "k_auto")], ...KINDS.map((k) => [k, T(lg, `k_${k}`)])]) },
      { type: "grid", name: "", flatten: true, schema: [{ name: "show_name", selector: { boolean: {} } }, { name: "graph", selector: { boolean: {} } }] },
      { name: "charging_entity", selector: { entity: { domain: ["binary_sensor", "sensor", "switch"] } } },
      { name: "color", selector: sel([["auto", T(lg, "c_auto")], ...Object.keys(TONE).map((k) => [k, k])]) },
      { name: "tap_action", selector: SHV.tapSel(lg) },
      { type: "grid", name: "", flatten: true, schema: [
        { name: "theme", selector: sel([["auto", T(lg, "o_auto_theme")], ["light", T(lg, "o_light")], ["dark", T(lg, "o_dark")]]) },
        { name: "language", selector: sel([["auto", T(lg, "o_auto_lang")], ...WI.LANGS.map((l) => [l, WI.NAMES[l]])]) },
      ] },
      { name: "animations", selector: WS.animSel(lg) },
    ];
  };
  class WowBadgeEditor extends HTMLElement {
    setConfig(c) { this._config = { ...c }; this._render(); }
    set hass(h) { this._hass = h; this._render(); }
    _emit(v) {
      for (const k of Object.keys(v)) { const x = v[k]; if (x === "" || x == null || ED_DEF[k] === x) delete v[k]; }
      this._config = v;
      this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: WS.edOut(v) }, bubbles: true, composed: true }));
    }
    async _render() {
      if (!this._hass || !this._config) return;
      const lg = WI.lang(this._hass, this._config);
      if (!customElements.get("ha-form") && !this._loading) {
        this._loading = true;
        try { const h = await window.loadCardHelpers?.(); const e = await h?.createCardElement({ type: "entities", entities: [] }); await e?.constructor?.getConfigElement?.(); } catch (e) { /* card helpers not available */ }
      }
      if (!this._form) {
        this._form = document.createElement("ha-form");
        this._form.computeLabel = (s) => { const k = `l_${s.name}`, v = T(WI.lang(this._hass, this._config), k); return v === k ? s.name : v; };
        this._form.addEventListener("value-changed", (ev) => { ev.stopPropagation(); this._emit({ ...ev.detail.value }); });
        this.append(this._form);
      }
      this._form.hass = this._hass;
      this._form.schema = edSchema(lg);
      this._form.data = WS.edIn({ ...ED_DEF, ...this._config });
      WS.edLink(this);
    }
  }

  if (!customElements.get("wow-badge-editor")) customElements.define("wow-badge-editor", WowBadgeEditor);
  if (!customElements.get("wow-badge")) {
    customElements.define("wow-badge", WowBadge);
    window.customBadges = window.customBadges || [];
    window.customBadges.push({ type: "wow-badge", name: "WOW Badge", description: T(WI.haLang(), "card_desc"), preview: true });
    console.info(`%c WOW-BADGE %c v${BADGE_VERSION} `, "background:#FF7A00;color:#fff;border-radius:3px 0 0 3px;padding:2px 4px", "background:#0f172a;color:#fff;border-radius:0 3px 3px 0;padding:2px 4px");
  }
})();
