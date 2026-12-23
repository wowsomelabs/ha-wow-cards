/*
 * Meter WOW Card
 * WOW moment: water runs through a pipe across the card at the real flow, with the litres of
 * today, what they cost and how they compare with yesterday at this time. Under it, today hour
 * by hour. And the part that saves money: when the water never stopped one hour last night, it
 * says so ("Water ran all night since 2:00: a cistern or a tap?"), with no leak sensor at all.
 *
 * Meters come from Home Assistant's Energy dashboard (water and gas sources, with their price)
 * or, without it, from the sensors of class water or gas. Gas has no night warning: a boiler
 * heating at night is normal. The DOM is built with createElement and textContent only.
 */
(() => {
  const MT_VERSION = "1.0.0";
  const WI = globalThis.__wowI18n; // from wow-core.js (deps: ["core"])
  const WS = globalThis.__wowSettings;
  const LY = globalThis.__wowLayout; // from wow-layout.js (deps: ["layout"])
  const SHV = globalThis.__wowSheet; // from wow-sheet.js (deps: ["sheet"])
  const MIN = 60e3, HR = 3600e3, DAY = 864e5;
  const RGB = { water: "56,189,248", gas: "96,165,250", leak: "245,158,11" };
  // Litres in each volume unit Home Assistant uses; energy units stay as they are.
  const LITRES = { L: 1, mL: 0.001, "m³": 1000, m3: 1000, gal: 3.78541, "ft³": 28.3168, ft3: 28.3168, CCF: 2831.68 };
  const NIGHT = [1, 2, 3, 4, 5]; // the hours that must all show water to call it a leak

  const I18N = {
    en: {
      t_water: "Water", t_gas: "Gas", today: "Today", vs_less: "{p} % less than yesterday at this time", vs_more: "{p} % more than yesterday at this time",
      vs_same: "Like yesterday at this time", now: "Now {v}", idle_water: "No water running", idle_gas: "No gas being used",
      leak_t: "Water ran all night since {time}", leak_y: "Water has run since yesterday at {time}", leak_s: "Not one hour without water: a cistern or a tap?",
      leak_r: "Leak? Since {time}",
      strip: "Today by hour: most at {time} ({v})", strip_none: "Today by hour: nothing yet",
      none_t: "No meter yet", none_s: "Add your water or gas meter to Home Assistant's Energy dashboard, or pick it in the editor.",
      l_kind: "Meter", o_auto: "Automatic", l_entity: "Meter (empty: the Energy dashboard's)", l_flow_entity: "Flow sensor (optional)",
      l_price: "Price per unit (empty: the Energy dashboard's)", l_name: "Name", l_theme: "Theme", l_language: "Language", l_animations: "Animations",
      o_auto_theme: "Automatic (like Home Assistant)", o_light: "Light", o_dark: "Dark", o_auto_lang: "Automatic (like Home Assistant)",
      card_desc: "Water and gas meters: water running at the real flow, today's litres and cost, and a warning when it ran all night.",
    },
    es: {
      t_water: "Agua", t_gas: "Gas", today: "Hoy", vs_less: "{p} % menos que ayer a esta hora", vs_more: "{p} % más que ayer a esta hora",
      vs_same: "Como ayer a esta hora", now: "Ahora {v}", idle_water: "No corre agua", idle_gas: "Sin consumo de gas",
      leak_t: "Corre agua sin parar desde las {time}", leak_y: "Corre agua sin parar desde ayer a las {time}", leak_s: "Ni una hora sin agua de madrugada: ¿una cisterna o un grifo?",
      leak_r: "¿Fuga? Desde las {time}",
      strip: "Hoy por horas: lo que más, a las {time} ({v})", strip_none: "Hoy por horas: aún nada",
      none_t: "Aún no hay contador", none_s: "Añade tu contador de agua o gas al panel de Energía de Home Assistant, o elígelo en el editor.",
      l_kind: "Contador", o_auto: "Automático", l_entity: "Contador (vacío: el del panel de Energía)", l_flow_entity: "Sensor de caudal (opcional)",
      l_price: "Precio por unidad (vacío: el del panel de Energía)", l_name: "Nombre", l_theme: "Tema", l_language: "Idioma", l_animations: "Animaciones",
      o_auto_theme: "Automático (como Home Assistant)", o_light: "Claro", o_dark: "Oscuro", o_auto_lang: "Automático (como Home Assistant)",
      card_desc: "Contadores de agua y gas: el agua corriendo al caudal real, los litros y lo que cuestan hoy, y un aviso si corrió toda la noche.",
    },
    ca: {
      t_water: "Aigua", t_gas: "Gas", today: "Avui", vs_less: "{p} % menys que ahir a aquesta hora", vs_more: "{p} % més que ahir a aquesta hora",
      vs_same: "Com ahir a aquesta hora", now: "Ara {v}", idle_water: "No corre aigua", idle_gas: "Sense consum de gas",
      leak_t: "Corre aigua sense parar des de les {time}", leak_y: "Corre aigua sense parar des d'ahir a les {time}", leak_s: "Ni una hora sense aigua de matinada: una cisterna o una aixeta?",
      leak_r: "Fuita? Des de les {time}",
      strip: "Avui per hores: el que més, a les {time} ({v})", strip_none: "Avui per hores: encara res",
      none_t: "Encara no hi ha comptador", none_s: "Afegeix el comptador d'aigua o de gas al tauler d'Energia de Home Assistant, o tria'l a l'editor.",
      l_kind: "Comptador", o_auto: "Automàtic", l_entity: "Comptador (buit: el del tauler d'Energia)", l_flow_entity: "Sensor de cabal (opcional)",
      l_price: "Preu per unitat (buit: el del tauler d'Energia)", l_name: "Nom", l_theme: "Tema", l_language: "Idioma", l_animations: "Animacions",
      o_auto_theme: "Automàtic (com Home Assistant)", o_light: "Clar", o_dark: "Fosc", o_auto_lang: "Automàtic (com Home Assistant)",
      card_desc: "Comptadors d'aigua i gas: l'aigua corrent al cabal real, els litres i el que costen avui, i un avís si ha corregut tota la nit.",
    },
    de: {
      t_water: "Wasser", t_gas: "Gas", today: "Heute", vs_less: "{p} % weniger als gestern um diese Zeit", vs_more: "{p} % mehr als gestern um diese Zeit",
      vs_same: "Wie gestern um diese Zeit", now: "Jetzt {v}", idle_water: "Kein Wasser läuft", idle_gas: "Kein Gasverbrauch",
      leak_t: "Wasser lief die ganze Nacht, seit {time}", leak_y: "Wasser läuft seit gestern, {time}", leak_s: "Keine Stunde ohne Wasser: ein Spülkasten oder ein Hahn?",
      leak_r: "Leck? Seit {time}",
      strip: "Heute nach Stunden: am meisten um {time} ({v})", strip_none: "Heute nach Stunden: noch nichts",
      none_t: "Noch kein Zähler", none_s: "Füge deinen Wasser- oder Gaszähler im Energie-Dashboard von Home Assistant hinzu oder wähle ihn im Editor.",
      l_kind: "Zähler", o_auto: "Automatisch", l_entity: "Zähler (leer: der aus dem Energie-Dashboard)", l_flow_entity: "Durchflusssensor (optional)",
      l_price: "Preis pro Einheit (leer: der aus dem Energie-Dashboard)", l_name: "Name", l_theme: "Design", l_language: "Sprache", l_animations: "Animationen",
      o_auto_theme: "Automatisch (wie Home Assistant)", o_light: "Hell", o_dark: "Dunkel", o_auto_lang: "Automatisch (wie Home Assistant)",
      card_desc: "Wasser- und Gaszähler: Wasser fließt im echten Durchfluss, die Liter und Kosten von heute, und eine Warnung, wenn es die ganze Nacht lief.",
    },
    nl: {
      t_water: "Water", t_gas: "Gas", today: "Vandaag", vs_less: "{p} % minder dan gisteren rond deze tijd", vs_more: "{p} % meer dan gisteren rond deze tijd",
      vs_same: "Zoals gisteren rond deze tijd", now: "Nu {v}", idle_water: "Er loopt geen water", idle_gas: "Geen gasverbruik",
      leak_t: "Water liep de hele nacht, sinds {time}", leak_y: "Water loopt al sinds gisteren {time}", leak_s: "Geen uur zonder water: een stortbak of een kraan?",
      leak_r: "Lek? Sinds {time}",
      strip: "Vandaag per uur: het meest om {time} ({v})", strip_none: "Vandaag per uur: nog niets",
      none_t: "Nog geen meter", none_s: "Voeg je water- of gasmeter toe aan het Energie-dashboard van Home Assistant, of kies hem in de editor.",
      l_kind: "Meter", o_auto: "Automatisch", l_entity: "Meter (leeg: die van het Energie-dashboard)", l_flow_entity: "Debietsensor (optioneel)",
      l_price: "Prijs per eenheid (leeg: die van het Energie-dashboard)", l_name: "Naam", l_theme: "Thema", l_language: "Taal", l_animations: "Animaties",
      o_auto_theme: "Automatisch (zoals Home Assistant)", o_light: "Licht", o_dark: "Donker", o_auto_lang: "Automatisch (zoals Home Assistant)",
      card_desc: "Water- en gasmeters: water dat stroomt op het echte debiet, de liters en kosten van vandaag, en een waarschuwing als het de hele nacht liep.",
    },
    "zh-Hans": {
      t_water: "用水", t_gas: "燃气", today: "今天", vs_less: "比昨天同一时间少 {p}%", vs_more: "比昨天同一时间多 {p}%",
      vs_same: "与昨天同一时间持平", now: "当前 {v}", idle_water: "当前没有用水", idle_gas: "当前没有用气",
      leak_t: "自 {time} 起整夜都在用水", leak_y: "自昨天 {time} 起一直在用水", leak_s: "整夜没有一小时停水：是水箱还是水龙头？",
      leak_r: "漏水？自 {time} 起",
      strip: "今天每小时：{time} 用得最多（{v}）", strip_none: "今天每小时：暂无用量",
      none_t: "还没有计量表", none_s: "在 Home Assistant 的能源面板中添加水表或燃气表，或在编辑器中选择。",
      l_kind: "计量表", o_auto: "自动", l_entity: "计量表（留空：使用能源面板的）", l_flow_entity: "流量传感器（可选）",
      l_price: "单价（留空：使用能源面板的）", l_name: "名称", l_theme: "主题", l_language: "语言", l_animations: "动画",
      o_auto_theme: "自动（跟随 Home Assistant）", o_light: "浅色", o_dark: "深色", o_auto_lang: "自动（跟随 Home Assistant）",
      card_desc: "水表和燃气表：水按实际流量流动，今天的用量和费用，整夜用水时发出提醒。",
    },
  };

  /* The fullscreen view's texts. */
  const SHT = {
    en: { m_used: "In {r} you used <b>{v}</b>, about {d} a day", m_cost: ", costing <b>{c}</b>", m_more: ". That is <w>{p}% more</w> than the period before.", m_less: ". That is <o>{p}% less</o> than the period before.", m_dot: ".", m_nights: { one: " On <w>one night</w> it never stopped running.", other: " On <w>{n} nights</w> it never stopped running." }, m_none: "Nothing was used in {r}.", m_day: "Each day", m_month: "Each month", m_hours: "When you use it", m_sum: "Summary", m_s_tot: "Total", m_s_day: "A day", m_s_cost: "Cost", m_s_top: "Highest day", m_s_prev: "Period before" },
    es: { m_used: "En {r} has gastado <b>{v}</b>, unos {d} al día", m_cost: ", que cuestan <b>{c}</b>", m_more: ". Son <w>un {p} % más</w> que en el periodo anterior.", m_less: ". Son <o>un {p} % menos</o> que en el periodo anterior.", m_dot: ".", m_nights: { one: " <w>Una noche</w> no paró de correr.", other: " <w>{n} noches</w> no paró de correr." }, m_none: "No se ha gastado nada en {r}.", m_day: "Cada día", m_month: "Cada mes", m_hours: "A qué hora se gasta", m_sum: "Resumen", m_s_tot: "Total", m_s_day: "Al día", m_s_cost: "Coste", m_s_top: "El día de más", m_s_prev: "Periodo anterior" },
    ca: { m_used: "En {r} has gastat <b>{v}</b>, uns {d} al dia", m_cost: ", que costen <b>{c}</b>", m_more: ". És <w>un {p} % més</w> que en el període anterior.", m_less: ". És <o>un {p} % menys</o> que en el període anterior.", m_dot: ".", m_nights: { one: " <w>Una nit</w> no va parar de córrer.", other: " <w>{n} nits</w> no va parar de córrer." }, m_none: "No s'ha gastat res en {r}.", m_day: "Cada dia", m_month: "Cada mes", m_hours: "A quina hora es gasta", m_sum: "Resum", m_s_tot: "Total", m_s_day: "Al dia", m_s_cost: "Cost", m_s_top: "El dia de més", m_s_prev: "Període anterior" },
    de: { m_used: "In {r} hast du <b>{v}</b> verbraucht, etwa {d} am Tag", m_cost: ", für <b>{c}</b>", m_more: ". Das sind <w>{p} % mehr</w> als im Zeitraum davor.", m_less: ". Das sind <o>{p} % weniger</o> als im Zeitraum davor.", m_dot: ".", m_nights: { one: " In <w>einer Nacht</w> lief es ohne Pause.", other: " In <w>{n} Nächten</w> lief es ohne Pause." }, m_none: "In {r} wurde nichts verbraucht.", m_day: "Jeder Tag", m_month: "Jeder Monat", m_hours: "Wann du es nutzt", m_sum: "Übersicht", m_s_tot: "Gesamt", m_s_day: "Pro Tag", m_s_cost: "Kosten", m_s_top: "Höchster Tag", m_s_prev: "Zeitraum davor" },
    nl: { m_used: "In {r} heb je <b>{v}</b> gebruikt, zo'n {d} per dag", m_cost: ", voor <b>{c}</b>", m_more: ". Dat is <w>{p}% meer</w> dan de periode ervoor.", m_less: ". Dat is <o>{p}% minder</o> dan de periode ervoor.", m_dot: ".", m_nights: { one: " <w>Eén nacht</w> liep het zonder te stoppen.", other: " <w>{n} nachten</w> liep het zonder te stoppen." }, m_none: "In {r} is niets gebruikt.", m_day: "Elke dag", m_month: "Elke maand", m_hours: "Wanneer je het gebruikt", m_sum: "Overzicht", m_s_tot: "Totaal", m_s_day: "Per dag", m_s_cost: "Kosten", m_s_top: "Hoogste dag", m_s_prev: "Periode ervoor" },
    "zh-Hans": { m_used: "{r}内共用了 <b>{v}</b>，每天约 {d}", m_cost: "，花费 <b>{c}</b>", m_more: "。比上一时段<w>多 {p}%</w>。", m_less: "。比上一时段<o>少 {p}%</o>。", m_dot: "。", m_nights: "有 <w>{n} 个夜晚</w>一直在流。", m_none: "{r}内没有用量。", m_day: "每天", m_month: "每月", m_hours: "什么时候用", m_sum: "概览", m_s_tot: "总计", m_s_day: "每天", m_s_cost: "费用", m_s_top: "用量最多的一天", m_s_prev: "上一时段" },
  };
  for (const l in SHT) Object.assign(I18N[l], SHT[l]);
  const T = (lg, k, v) => WI.t(I18N, lg, k, v);

  const ICONS = {
    drop: ["M12 3.5s-6 6.6-6 11a6 6 0 0 0 12 0c0-4.4-6-11-6-11z"],
    flame: ["M12 21a6.2 6.2 0 0 0 6.2-6.2c0-3.6-2.6-5.6-3.6-8.8-1.9 1.4-2.9 3.4-2.8 5.6-1-.5-1.8-1.6-2-3C7.4 10 5.8 12.2 5.8 14.8A6.2 6.2 0 0 0 12 21z"],
    warn: ["M12 4 2.5 20h19z", "M12 10v4", "M12 17h.01"],
    search: ["M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z", "m20 20-4-4"],
  };
  const NS = "http://www.w3.org/2000/svg";
  function icon(name) {
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("aria-hidden", "true");
    s.classList.add("ico");
    for (const d of ICONS[name]) { const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); s.append(p); }
    return s;
  }
  function el(tag, cls, parent, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.append(e);
    return e;
  }
  const num = (v) => (v === null || v === undefined || v === "" || isNaN(Number(v)) ? null : Number(v));
  const tOf = (x) => (typeof x === "number" ? x : Date.parse(x));
  function isDark(hass, cfg) {
    const t = cfg?.theme;
    if (t === "dark") return true;
    if (t === "light") return false;
    const d = hass?.themes?.darkMode;
    if (typeof d === "boolean") return d;
    try { return window.matchMedia("(prefers-color-scheme: dark)").matches; } catch (e) { return true; }
  }
  const reduceMotion = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };

  const CSS = `
:host{display:block}
[hidden]{display:none!important}
ha-card{display:block;position:relative;overflow:hidden;isolation:isolate;border-radius:var(--ha-card-border-radius,12px);border:1px solid rgba(255,255,255,.07);box-shadow:var(--ha-card-box-shadow,none);color:#fff;height:100%;box-sizing:border-box;container-type:inline-size;font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased;--rgb:${RGB.water};--acc:rgb(var(--rgb))}
.gas{--rgb:${RGB.gas}}
.bg{position:absolute;inset:0;background:linear-gradient(155deg,#1e212b 0%,#111318 100%);z-index:-2}
.glow{position:absolute;inset:-30% -10% auto -20%;height:200px;background:radial-gradient(55% 60% at 18% 40%,rgba(var(--rgb),.6),transparent 70%);opacity:.14;z-index:-1;pointer-events:none}
.in{padding:14px 14px 12px}
.hd{display:flex;align-items:center;gap:12px}
.hi{width:42px;height:42px;border-radius:13px;display:grid;place-items:center;background:rgba(var(--rgb),.16);color:var(--acc);flex:none}
.hi .ico{width:22px;height:22px}
.ico{fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
.ht{flex:1;min-width:0}
.tt{font-size:15px;font-weight:600;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sm{font-size:12.5px;line-height:1.35;margin-top:2px;opacity:.72}
.tabs{display:flex;gap:4px;padding:3px;border-radius:11px;background:rgba(255,255,255,.06)}
.tab{all:unset;box-sizing:border-box;min-height:30px;padding:0 10px;border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;opacity:.7;display:flex;align-items:center}
.tab[aria-pressed=true]{background:rgba(var(--rgb),.22);color:var(--acc);opacity:1}
.big{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 12px;margin-top:12px}
.v{font-size:34px;font-weight:700;letter-spacing:-.02em;line-height:1}
.v small{font-size:15px;font-weight:600;margin-left:4px;opacity:.7}
.cost{font-size:15px;font-weight:600;color:var(--acc)}
.pipe{position:relative;height:12px;margin:12px 0 6px;border-radius:6px;background:rgba(255,255,255,.07);overflow:hidden}
.flow{position:absolute;top:0;bottom:0;left:-40px;right:0;opacity:0;background:repeating-linear-gradient(90deg,rgba(var(--rgb),.25) 0 22px,rgba(var(--rgb),.9) 22px 40px);transition:opacity .6s}
.on .flow{opacity:1;animation:run var(--d,2s) linear infinite}
.rate{font-size:12px;opacity:.75}
.on .rate{opacity:1;color:var(--acc);font-weight:600}
.leak{display:none;gap:10px;align-items:flex-start;margin-top:12px;padding:10px 12px;border-radius:12px;background:rgba(${RGB.leak},.16);color:#fde68a}
.isleak .leak{display:flex}
.leak .ico{width:20px;height:20px;flex:none;color:rgb(${RGB.leak});margin-top:1px}
.leak b{display:block;font-size:13.5px;font-weight:600}
.leak span{display:block;font-size:12.5px;opacity:.9;margin-top:2px}
.isleak{border-color:rgba(${RGB.leak},.45)}
.bars{display:flex;align-items:flex-end;gap:2px;height:46px;margin-top:12px}
.bars i{flex:1;min-height:2px;border-radius:2px 2px 0 0;background:rgba(var(--rgb),.75);transition:height .5s}
.bars i.f{background:rgba(255,255,255,.08)}
.bars i.n{background:rgb(${RGB.leak})}
.ax{display:flex;justify-content:space-between;font-size:10.5px;opacity:.55;margin-top:4px}
.tab:focus-visible{outline:2px solid #fff;outline-offset:1px}
.lt{color:#0f172a;border-color:rgba(15,23,42,.08)}
.lt .bg{background:linear-gradient(155deg,#ffffff 0%,#f3f5f9 100%)}
.lt .glow{opacity:.08}
.lt .hi,.lt .cost,.lt.on .rate,.lt .tab[aria-pressed=true]{color:color-mix(in srgb,rgb(var(--rgb)) 55%,#000)}
.lt .pipe,.lt .tabs,.lt .bars i.f{background:rgba(15,23,42,.07)}
.lt .leak{color:#78350f}
.lt .leak .ico{color:#b45309}
.lt .tab:focus-visible{outline-color:#0f172a}
@keyframes run{to{transform:translateX(40px)}}
.paused *{animation-play-state:paused!important}
.still *{animation:none!important;transition:none!important}
@container (max-width:300px){.in{padding:12px 10px 10px}.v{font-size:28px}}
.adv{display:none;font-size:12.5px;font-weight:600;line-height:1.3;margin-top:2px;color:var(--acc);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.adv.warn{color:rgb(${RGB.leak})}.lt .adv{color:color-mix(in srgb,rgb(var(--rgb)) 55%,#000)}.lt .adv.warn{color:#b45309}
${LY.CSS}
.f-row .tabs,.f-row .cost,.f-row .pipe,.f-row .rate,.f-row .bars,.f-row .ax,.f-row .sm,.f-row.isleak .leak,.f-compact .tabs,.f-compact .pipe,.f-compact .rate,.f-compact .bars,.f-compact .ax,.f-compact .sm,.f-compact.isleak .leak,.f-tile .bars,.f-tile .ax,.f-tile.isleak .pipe,.f-wide .pipe{display:none!important}
.f-row .adv,.f-compact .adv{display:block}
.f-compact .big,.f-tile .big,.f-wide .big{margin-top:8px}
.f-compact .v,.f-tile .v,.f-wide .v{font-size:28px}
.f-row .tt{font-size:14px}
.f-row .big{margin:0;flex:none}
.f-row .v{font-size:22px}
.f-row .v small{font-size:12px}
.f-tile .pipe{margin:8px 0 4px}
.f-tile .leak{margin-top:8px;padding:8px 10px}
.f-wide .in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);column-gap:18px;align-content:center}
.f-wide .hd{grid-column:1;grid-row:1}
.f-wide .big{grid-column:1;grid-row:2}
.f-wide .rate{grid-column:1;grid-row:3;margin-top:4px}
.f-wide .bars{grid-column:2;grid-row:1/3;align-self:end;margin:0;height:56px}
.f-wide .ax{grid-column:2;grid-row:3}
.f-wide .leak{grid-column:2;grid-row:1/4;margin:0;align-self:center}
.f-wide.isleak .bars,.f-wide.isleak .ax,.f-tile.isleak .rate,.f-tile.isleak .sm,.f-tile .leak span{display:none!important}
`;

  class MeterWowCard extends HTMLElement {
    static getConfigElement() { return document.createElement("meter-wow-editor"); }

    static getStubConfig() { return {}; }

    setConfig(c) {
      this._config = { theme: "auto", kind: "auto", ...(c || {}) };
      this._config.animations = WS.anim(this, c || {}); // card > device > home > default
      this._src = null; this._data = {}; this._kind = null; this._key = null;
      this._build();
      if (this._hass) this._load();
    }

    set hass(h) {
      WS.hass(h);
      const first = !this._hass;
      this._hass = h;
      if (!this._card) return;
      // Without a meter, look again only when the registry changes or once a minute, never on every state.
      if (first || (!this._src && !this._finding && (h.entities !== this._regAt || Date.now() - this._loadAt > MIN))) this._load();
      else { this._live(); this._update(); }
    }

    getCardSize() { return LY.ROWS[this._config?.layout] || 4; }
    getGridOptions() { return LY.grid(this._config); }

    connectedCallback() {
      this._io = new IntersectionObserver((en) => { this._visible = en[0].isIntersecting; this._pause(); });
      this._io.observe(this);
      this._onVis = () => this._pause();
      document.addEventListener("visibilitychange", this._onVis);
      // Every 5 minutes, while on screen: the hours and the flow without a flow sensor.
      this._tick = setInterval(() => { if (this._visible && !document.hidden && this._src) this._fetch(); }, 5 * MIN);
    }

    disconnectedCallback() {
      this._io?.disconnect();
      document.removeEventListener("visibilitychange", this._onVis);
      clearInterval(this._tick);
    }

    _pause() { this._card?.classList.toggle("paused", !this._visible || document.hidden); }
    get _lg() { return WI.lang(this._hass, this._config); }
    _t(k, v) { return T(this._lg, k, v); }

    _build() {
      if (this._card) return;
      const root = this.attachShadow({ mode: "open" });
      el("style", null, root, CSS);
      const card = el("ha-card", null, root);
      el("div", "bg", card);
      el("div", "glow", card);
      const inner = el("div", "in", card);
      const hd = el("div", "hd", inner);
      const hi = el("div", "hi", hd);
      const ht = el("div", "ht", hd);
      const tt = el("div", "tt", ht);
      const sm = el("div", "sm", ht);
      const adv = el("div", "adv", ht); // one line for the small formats: the flow now, or the night warning
      const tabs = el("div", "tabs", hd);
      tabs.hidden = true;
      tabs.addEventListener("click", (e) => {
        const k = e.target.closest?.(".tab")?.dataset.k;
        if (k && k !== this._kind) this._use(k);
      });
      const big = el("div", "big", inner);
      const v = el("div", "v", big);
      const cost = el("div", "cost", big);
      const pipe = el("div", "pipe", inner);
      el("div", "flow", pipe);
      const rate = el("div", "rate", inner);
      rate.setAttribute("role", "status");
      const leak = el("div", "leak", inner);
      leak.append(icon("warn"));
      const ld = el("div", null, leak);
      const lb = el("b", null, ld), ls = el("span", null, ld);
      const bars = el("div", "bars", inner);
      bars.setAttribute("role", "img");
      for (let i = 0; i < 24; i++) el("i", null, bars);
      const ax = el("div", "ax", inner);
      ax.setAttribute("aria-hidden", "true");
      this._card = card;
      SHV.bind(this, card);
      this._e = { hi, tt, sm, adv, tabs, big, v, cost, pipe, rate, leak, lb, ls, bars, ax };
      this._visible = true;
    }

    /* The meters: the Energy dashboard's sources first, the sensors of class water or gas otherwise. */
    async _load() {
      const h = this._hass, c = this._config;
      this._finding = true;
      this._regAt = h.entities;
      this._loadAt = Date.now();
      const src = { water: [], gas: [] };
      if (c.entity) {
        const dc = h.states[c.entity]?.attributes?.device_class;
        src[c.kind === "gas" || (c.kind !== "water" && dc === "gas") ? "gas" : "water"].push({ id: c.entity });
      } else {
        try {
          const p = await h.callWS({ type: "energy/get_prefs" });
          for (const s of p?.energy_sources || []) {
            if ((s.type === "water" || s.type === "gas") && s.stat_energy_from) src[s.type].push({ id: s.stat_energy_from, price: s.number_energy_price, priceEnt: s.entity_energy_price });
          }
        } catch (e) { /* no Energy dashboard, or not allowed: look at the sensors */ }
        for (const k of ["water", "gas"]) {
          if (src[k].length) continue;
          const id = Object.keys(h.states).find((x) => x.startsWith("sensor.") && h.states[x].attributes?.device_class === k && /total/.test(h.states[x].attributes?.state_class || "") && !h.entities?.[x]?.hidden_by);
          if (id) src[k].push({ id });
        }
      }
      this._src = src.water.length || src.gas.length ? src : null;
      this._finding = false;
      const only = c.kind === "water" || c.kind === "gas" ? c.kind : null;
      this._kinds = only ? (src[only].length ? [only] : []) : ["water", "gas"].filter((k) => src[k].length);
      const k = this._kinds.includes(this._kind) ? this._kind : this._kinds[0] || null;
      if (k) await this._use(k); else { this._kind = null; this._key = null; this._update(); }
    }

    /* Shows one meter: its own flow sensor and its own live flow, never the other meter's. */
    _use(k) {
      this._kind = k;
      this._flowId = (k === "water" && this._config.flow_entity) || this._findFlow(this._src[k][0].id);
      this._lastR = this._rateLive = null;
      this._key = null;
      return this._fetch();
    }

    /* A flow sensor on the meter's own device, when there is one. */
    _findFlow(meter) {
      const h = this._hass, dev = h.entities?.[meter]?.device_id;
      if (!dev) return null;
      return Object.values(h.entities || {}).find((r) => r.device_id === dev && h.states[r.entity_id]?.attributes?.device_class === "volume_flow_rate")?.entity_id || null;
    }

    /* The display unit: litres or gallons for water, m³, ft³ or kWh for gas. */
    _unit(kind) {
      const us = this._hass.config?.unit_system?.volume === "gal";
      if (kind === "water") return us ? "gal" : "L";
      const u = this._hass.states[this._src.gas[0].id]?.attributes?.unit_of_measurement;
      return /wh/i.test(u || "") ? "kWh" : us ? "ft³" : "m³";
    }

    /* Hourly changes from yesterday 00:00, and the 5-minute ones of this hour. */
    async _fetch() {
      const h = this._hass, kind = this._kind, src = this._src?.[kind];
      if (!src) return;
      const unit = this._unit(kind), ids = src.map((s) => s.id);
      const now = Date.now(), d0 = new Date(now); d0.setHours(0, 0, 0, 0);
      const today = d0.getTime(), y0 = today - DAY, hour = Math.floor(now / HR) * HR;
      const units = unit === "kWh" ? { energy: "kWh" } : { volume: unit };
      try {
        const [hr, fm] = await Promise.all([
          h.callWS({ type: "recorder/statistics_during_period", start_time: new Date(y0).toISOString(), end_time: new Date(hour).toISOString(), statistic_ids: ids, period: "hour", types: ["change"], units }),
          h.callWS({ type: "recorder/statistics_during_period", start_time: new Date(hour).toISOString(), statistic_ids: ids, period: "5minute", types: ["change"], units }),
        ]);
        const hours = new Map();
        for (const id of ids) for (const r of hr?.[id] || []) { const t = tOf(r.start), v = num(r.change); if (v !== null && t < hour) hours.set(t, (hours.get(t) || 0) + Math.max(0, v)); }
        let part = 0, lastT = 0, last5 = 0;
        for (const id of ids) for (const r of fm?.[id] || []) { const t = tOf(r.start), v = Math.max(0, num(r.change) || 0); part += v; if (t >= lastT) { lastT = t; last5 = v; } }
        const price = await this._price(kind, src[0], unit);
        this._data[kind] = { at: now, today, hour, hours, part, last5: lastT && now - lastT < 11 * MIN ? last5 : 0, unit, price, base: this._reading(src) };
        this._key = null;
        this._update();
      } catch (e) {
        this._data[kind] = { err: true };
        this._update();
      }
    }

    /* The meters' live reading, in the display unit; to add what ran since the last fetch. */
    _reading(src) {
      let sum = 0;
      for (const s of src) {
        const st = this._hass.states[s.id], v = num(st?.state);
        if (v === null) return null;
        const u = st.attributes?.unit_of_measurement || "", f = LITRES[u], to = LITRES[this._unit(this._kind)];
        sum += f && to ? (v * f) / to : v;
      }
      return sum;
    }

    /* The flow from the live reading: what it moved between two changes. */
    _live() {
      const d = this._data[this._kind], src = this._src?.[this._kind];
      if (!d || d.err || !src) return;
      const r = this._reading(src), now = Date.now();
      if (r === null) return;
      if (this._lastR && r > this._lastR.v) this._rateLive = { v: ((r - this._lastR.v) / (now - this._lastR.t)) * MIN, t: now };
      if (!this._lastR || r !== this._lastR.v) this._lastR = { v: r, t: now };
    }

    /* Price per display unit: the card's, the Energy dashboard's number or its price entity. */
    async _price(kind, s, unit) {
      const c = this._config, h = this._hass;
      let p = num(c.price), per = null;
      if (p === null && s.price != null) p = num(s.price);
      if (p === null && s.priceEnt) {
        const st = h.states[s.priceEnt];
        p = num(st?.state);
        per = /\/\s*(.+)$/.exec(st?.attributes?.unit_of_measurement || "")?.[1]?.trim() || null;
      }
      if (p === null) return null;
      // Water is priced per m³ (or gallon); gas per m³, ft³ or kWh, as its meter.
      per = per || (unit === "L" ? "m³" : unit);
      const a = LITRES[per], b = LITRES[unit];
      return a && b ? (p * b) / a : p;
    }

    /* Night warning: every hour from 1:00 to 5:00 last night had water. */
    _nightLeak(d) {
      if (this._kind !== "water") return null;
      const now = Date.now(), n0 = d.today + (new Date(now).getHours() < 6 ? -DAY : 0);
      if (now < n0 + 6 * HR) return null; // the night is not over yet
      if (!NIGHT.every((k) => (d.hours.get(n0 + k * HR) || 0) > 0)) return null;
      let s = n0 + NIGHT[0] * HR;
      while ((d.hours.get(s - HR) || 0) > 0) s -= HR; // since when it has not stopped
      return s;
    }

    _fmt(v, unit) {
      const lg = WI.fmtLang(this._hass, this._config);
      let u = unit, x = v;
      if (unit === "L" && v >= 10000) { u = "m³"; x = v / 1000; }
      const dig = u === "L" || u === "gal" ? (x < 10 ? 1 : 0) : x < 10 ? 2 : 1;
      return { n: new Intl.NumberFormat(lg, { maximumFractionDigits: dig }).format(x), u };
    }

    _update() {
      const h = this._hass;
      if (!h || this._finding) return;
      const d = this._data[this._kind], dark = isDark(h, this._config);
      const key = [this._lg, dark, this._config.animations, this._kind, d?.at, d?.err, this._reading(this._src?.[this._kind] || []), h.states[this._flowId]?.state, this._rateLive?.t].join("|");
      if (key === this._key) return;
      this._key = key;
      this._render(dark);
    }

    _render(dark) {
      const { hi, tt, sm, adv, tabs, big, v, cost, pipe, rate, lb, ls, bars, ax } = this._e, c = this._config, card = this._card, h = this._hass;
      const kind = this._kind, d = this._data[kind];
      card.className = `${kind || ""} f-${LY.of(c)}`;
      adv.textContent = "";
      card.classList.toggle("lt", !dark);
      card.classList.toggle("still", c.animations === false || reduceMotion());
      this._pause();
      const show = !!kind && !!d && !d.err;
      for (const x of [big, pipe, rate, bars, ax]) x.hidden = !show;
      tabs.hidden = (this._kinds || []).length < 2;
      if (!tabs.hidden && tabs.childElementCount !== 2) {
        tabs.replaceChildren(...this._kinds.map((k) => { const b = el("button", "tab", null, this._t(`t_${k}`)); b.type = "button"; b.dataset.k = k; return b; }));
      }
      for (const b of tabs.children) { b.textContent = this._t(`t_${b.dataset.k}`); b.setAttribute("aria-pressed", String(b.dataset.k === kind)); }
      if (!kind) {
        hi.replaceChildren(icon("search"));
        tt.textContent = this._t("none_t");
        sm.textContent = this._t("none_s");
        return;
      }
      hi.replaceChildren(icon(kind === "gas" ? "flame" : "drop"));
      tt.textContent = c.name || this._t(`t_${kind}`);
      if (!show) { sm.textContent = this._t("today"); return; }
      // Today: the closed hours, this hour so far, and what the meter moved since the last fetch.
      const now = Date.now();
      let tot = d.part;
      for (const [t, x] of d.hours) if (t >= d.today) tot += x;
      const r = this._reading(this._src[kind]), moved = r !== null && d.base !== null && r >= d.base ? r - d.base : 0;
      tot += moved;
      // Yesterday at this time: its closed hours, and a share of the current one.
      const yh = d.hour - DAY;
      let yes = 0;
      for (const [t, x] of d.hours) if (t >= d.today - DAY && t < yh) yes += x;
      yes += (d.hours.get(yh) || 0) * ((now - d.hour) / HR);
      const f = this._fmt(tot, d.unit);
      v.replaceChildren(document.createTextNode(f.n), el("small", null, null, f.u));
      cost.textContent = d.price != null ? WI.money(tot * d.price, this._lg, WI.currency(h, c)) : "";
      if (yes > 0) {
        const p = Math.round(((tot - yes) / yes) * 100);
        sm.textContent = `${this._t("today")} · ${Math.abs(p) < 3 ? this._t("vs_same") : this._t(p < 0 ? "vs_less" : "vs_more", { p: Math.abs(p) })}`;
      } else sm.textContent = this._t("today");
      // The flow: a flow sensor, the live reading or the last 5 minutes, per minute (per hour for gas).
      const fs = h.states[this._flowId];
      let fl = num(fs?.state), fu = fs?.attributes?.unit_of_measurement || "";
      if (fl === null) {
        const lv = this._rateLive && now - this._rateLive.t < 3 * MIN ? this._rateLive.v : null;
        fl = lv ?? d.last5 / 5;
        fu = `${d.unit}/min`;
        if (kind === "gas") { fl *= 60; fu = `${d.unit}/h`; }
      }
      const on = fl > 0.001;
      card.classList.toggle("on", on);
      // Faster water, faster pipe: 6 L/min runs about one stripe a second.
      const lpm = kind === "gas" ? fl * 4 : /\/h/.test(fu) ? fl / 60 : fl;
      pipe.style.setProperty("--d", `${Math.max(0.35, Math.min(4, 6 / Math.max(lpm, 0.01))).toFixed(2)}s`);
      if (on) { const g = this._fmt(fl, d.unit); rate.textContent = this._t("now", { v: `${g.n} ${fu}` }); } else rate.textContent = this._t(`idle_${kind}`);
      // The night warning.
      const leak = this._nightLeak(d), fl2 = WI.fmtLang(h, c);
      card.classList.toggle("isleak", !!leak);
      // After midnight and until 6:00 the warning is about the night before: it says "since yesterday".
      if (leak) { lb.textContent = this._t(leak < d.today ? "leak_y" : "leak_t", { time: WI.time(leak, fl2) }); ls.textContent = this._t("leak_s"); }
      adv.textContent = leak ? this._t("leak_r", { time: WI.time(leak, fl2) }) : rate.textContent;
      adv.title = adv.textContent;
      adv.classList.toggle("warn", !!leak);
      // Today hour by hour; the hour running now with what it has so far.
      const vals = [];
      for (let k = 0; k < 24; k++) { const t = d.today + k * HR; vals.push(t === d.hour ? d.part + moved : t > d.hour ? null : d.hours.get(t) || 0); }
      const max = Math.max(...vals.filter((x) => x !== null), 0);
      const night = leak ? new Set(NIGHT.map((k) => k)) : null;
      [...bars.children].forEach((b, k) => {
        const x = vals[k];
        b.className = x === null ? "f" : night && night.has(k) && d.today + k * HR < now && new Date(now).getHours() >= 6 ? "n" : "";
        b.style.height = x === null || !max ? "2px" : `${Math.max(4, (x / max) * 100)}%`;
      });
      const top = max > 0 ? vals.indexOf(max) : -1;
      const g = top >= 0 ? this._fmt(max, d.unit) : null;
      bars.setAttribute("aria-label", top >= 0 ? this._t("strip", { time: WI.time(d.today + top * HR, fl2), v: `${g.n} ${g.u}` }) : this._t("strip_none"));
      if (!ax.childElementCount) for (const k of [0, 6, 12, 18, 24]) el("span", null, ax, String(k));
      this._sheetView?.refresh();
    }

    /* The fullscreen view: today on top; each day or month of the chosen range below, its cost and the nights it ran. */
    _sheet() {
      const h = this._hass, c = this._config, E = this._e, kind = this._kind || "water", leak = this._card.classList.contains("isleak"), vt = E.v.textContent, mm = vt.match(/^(.*?)\s*([^\d\s,.]+)$/);
      return {
        name: E.tt.textContent, sub: E.sm.textContent, rgb: leak ? RGB.leak : RGB[kind], light: !isDark(h, c),
        big: mm ? mm[1] : vt, unit: mm ? mm[2] : "", chips: [E.cost.textContent && [E.cost.textContent, "c"], E.rate.textContent && [E.rate.textContent], leak && [E.lb.textContent, "warn"]],
        ranges: ["7d", "30d", "1y"], range: "30d", entity: this._src?.[kind]?.[0]?.id || c.entity, build: (k, t0, t1) => this._sheetBuild(k, t0, t1),
      };
    }

    async _sheetBuild(k, t0, t1) {
      const h = this._hass, lg = this._lg, fl = WI.fmtLang(h, this._config), t = (x, v) => this._t(x, v), kind = this._kind, src = this._src?.[kind];
      if (!src) return [SHV.empty(lg)];
      const ids = src.map((x) => x.id), unit = this._unit(kind), units = unit === "kWh" ? { energy: "kWh" } : { volume: unit }, span = t1 - t0, yr = k === "1y";
      const [cur, hrs] = await Promise.all([
        SHV.stat(h, ids, t0 - span, t1, yr ? "month" : "day", { types: ["change"], units }),
        yr ? null : SHV.stat(h, ids, t0, t1, "hour", { types: ["change"], units }),
      ]);
      const price = await this._price(kind, src[0], unit), cur$ = WI.currency(h, this._config);
      const by = new Map();
      for (const id of ids) for (const r of cur[id] || []) { const a = tOf(r.start), v = Math.max(0, num(r.change) || 0); by.set(a, (by.get(a) || 0) + v); }
      const rows = [...by].sort((a, b) => a[0] - b[0]), now = rows.filter(([a]) => a >= SHV.day(t0)), before = rows.filter(([a]) => a < SHV.day(t0));
      const sum = (a) => a.reduce((m, r) => m + r[1], 0), tot = sum(now), prev = sum(before), days = span / DAY;
      const fq = (v) => { const f = this._fmt(v, unit); return `${f.n} ${f.u}`; }, money = (v) => WI.money(v, lg, cur$);
      if (!tot) return [SHV.ins(t("m_none", { r: SHV.rl(lg, k) }))];
      let ins = t("m_used", { r: SHV.rl(lg, k), v: fq(tot), d: fq(tot / days) }) + (price ? t("m_cost", { c: money(tot * price) }) : "");
      const full = before.length && before[0][0] <= t0 - span + DAY;
      ins += full && prev > 0 && Math.abs(tot / prev - 1) >= 0.03 ? t(tot > prev ? "m_more" : "m_less", { p: Math.round(Math.abs(tot / prev - 1) * 100) }) : t("m_dot");
      // Nights it never stopped: every hour from 1:00 to 5:00 had some use.
      let nights = 0, hours = null;
      if (hrs) {
        const hb = new Map();
        for (const id of ids) for (const r of hrs[id] || []) { const a = tOf(r.start); hb.set(a, (hb.get(a) || 0) + Math.max(0, num(r.change) || 0)); }
        for (let d = SHV.day(t0) + DAY; d < t1; d += DAY) { const d0 = SHV.day(d + 2 * HR); if ([1, 2, 3, 4].every((x) => (hb.get(d0 + x * HR) || 0) > 0)) nights++; }
        if (nights && kind === "water") ins += t("m_nights", { n: nights });
        hours = Array.from({ length: 24 }, (_, i) => ({ l: String(i), v: 0 }));
        hb.forEach((v, a) => { hours[new Date(a).getHours()].v += v / days; });
        hours.forEach((x, i) => { x.tip = `${WI.hour(i, fl)} · ${fq(x.v)}`; });
      }
      const rgb = RGB[kind], date = (a) => (yr ? new Date(a).toLocaleDateString(fl, { month: "long", year: "numeric" }) : new Date(a).toLocaleDateString(fl, { weekday: "short", day: "numeric", month: "short" }));
      const cats = now.map(([a, v]) => ({ l: yr ? new Date(a).toLocaleDateString(fl, { month: "short" }) : k === "7d" ? new Date(a).toLocaleDateString(fl, { weekday: "short" }) : new Date(a).toLocaleDateString(fl, { day: "numeric", month: "numeric" }), v, tip: `${date(a)} · ${fq(v)}${price ? ` · ${money(v * price)}` : ""}` }));
      const out = [SHV.ins(ins), SHV.box(t(yr ? "m_month" : "m_day"), SHV.bars({ cats, rgb, fmt: (v) => new Intl.NumberFormat(fl, { maximumFractionDigits: v < 10 ? 1 : 0 }).format(v), avg: tot / cats.length }))];
      if (hours) out.push(SHV.box(t("m_hours"), SHV.bars({ cats: hours, rgb, fmt: (v) => new Intl.NumberFormat(fl, { maximumFractionDigits: v < 10 ? 1 : 0 }).format(v), h: 160 })));
      const top = now.reduce((a, b) => (b[1] > a[1] ? b : a));
      out.push(SHV.box(t("m_sum"), SHV.stats([
        { l: t("m_s_tot"), v: fq(tot) },
        { l: t("m_s_day"), v: fq(tot / days) },
        price ? { l: t("m_s_cost"), v: money(tot * price), c: "74,222,128" } : null,
        { l: t("m_s_top"), v: fq(top[1]), s: date(top[0]) },
        full && prev ? { l: t("m_s_prev"), v: fq(prev), s: `${tot >= prev ? "+" : "−"}${Math.round(Math.abs(tot / prev - 1) * 100)} %` } : null,
      ])));
      return out;
    }
  }

  const ED_DEF = { theme: "auto", language: "auto", kind: "auto" , layout: "auto" };
  const edSchema = (lg) => {
    const sel = (o) => ({ select: { mode: "dropdown", options: o.map(([value, label]) => ({ value, label })) } });
    return [
      { name: "kind", selector: sel([["auto", T(lg, "o_auto")], ["water", T(lg, "t_water")], ["gas", T(lg, "t_gas")]]) },
      { name: "entity", selector: { entity: { filter: [{ domain: "sensor", device_class: ["water", "gas"] }] } } },
      { name: "flow_entity", selector: { entity: { filter: [{ domain: "sensor", device_class: "volume_flow_rate" }] } } },
      { type: "grid", name: "", flatten: true, schema: [
        { name: "price", selector: { number: { min: 0, step: 0.0001, mode: "box" } } },
        { name: "name", selector: { text: {} } },
      ] },
      { name: "layout", selector: sel(LY.opts(lg)) },
      { name: "tap_action", selector: SHV.tapSel(lg) },
      { name: "theme", selector: sel([["auto", T(lg, "o_auto_theme")], ["light", T(lg, "o_light")], ["dark", T(lg, "o_dark")]]) },
      { name: "animations", selector: WS.animSel(lg) },
      { name: "language", selector: sel([["auto", T(lg, "o_auto_lang")], ...WI.LANGS.map((l) => [l, WI.NAMES[l]])]) },
    ];
  };

  /* Editor: the standard Home Assistant form, with the link to the shared settings on top. */
  class MeterWowEditor extends HTMLElement {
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
        this._form.computeLabel = (s) => (s.name === "layout" ? LY.label(WI.lang(this._hass, this._config)) : T(WI.lang(this._hass, this._config), `l_${s.name}`));
        this._form.computeHelper = (s) => (s.name === "layout" ? LY.help(WI.lang(this._hass, this._config)) : undefined);
        this._form.addEventListener("value-changed", (ev) => { ev.stopPropagation(); this._emit({ ...ev.detail.value }); });
        this.append(this._form);
      }
      this._form.hass = this._hass;
      globalThis.__wowDevice.form(this._form, edSchema(lg), lg);
      this._form.data = WS.edIn({ ...ED_DEF, ...this._config });
      WS.edLink(this); // «WOW Cards settings» at the top of every editor
    }
  }

  if (!customElements.get("meter-wow-editor")) customElements.define("meter-wow-editor", MeterWowEditor);
  if (!customElements.get("meter-wow-card")) {
    globalThis.__wowDevice.card(MeterWowCard); // a format per device
    customElements.define("meter-wow-card", MeterWowCard);
    window.customCards = window.customCards || [];
    window.customCards.push({ type: "meter-wow-card", name: "Meter WOW Card", description: T(WI.haLang(), "card_desc"), preview: true });
    console.info(`%c METER-WOW-CARD %c v${MT_VERSION} `, "background:#FF7A00;color:#fff;border-radius:3px 0 0 3px;padding:2px 4px", "background:#0f172a;color:#fff;border-radius:0 3px 3px 0;padding:2px 4px");
  }
})();
