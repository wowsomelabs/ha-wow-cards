/*
 * Fridge WOW Card
 * WOW moment: open the real door and the drawn one opens, with its light, the food inside and a
 * breath of cold air. The fridge is drawn in 3D as the one at home: its model and its colour.
 *
 * One entity of the fridge is enough: the rest of its device is found by kind and name (doors,
 * temperatures, express and eco modes). Two things it never pretends: a temperature the appliance was
 * set to is not called measured, and a door that is polled every few minutes is not counted.
 * The DOM is built with createElement and textContent. The drawing only moves transform and opacity.
 */
(() => {
  const FR_VERSION = "1.0.0";
  const WI = globalThis.__wowI18n; // from wow-core.js (deps: ["core"])
  const WS = globalThis.__wowSettings;
  const LY = globalThis.__wowLayout; // from wow-layout.js (deps: ["layout"])
  const SHV = globalThis.__wowSheet; // from wow-sheet.js (deps: ["sheet"])
  const WC = globalThis.__wowCost; // from wow-tariff.js (deps: ["tariff"])
  const MIN = 60e3, HR = 36e5, DAY = 864e5;
  const ICE = "125,211,252", BLUE = "96,165,250", ORANGE = "251,146,60", AMBER = "251,191,36", GREEN = "74,222,128", GREY = "148,163,184";
  const POLLED = ["smartthinq_sensors"]; // integrations that ask the appliance every few minutes: their door is not live and their temperature is the one set

  const I18N = {
    en: {
      title: "Fridge", none_t: "Choose your fridge", none_s: "Pick any of its entities in the editor: the card finds the rest on its own.", not_found: "Entity not found: {id}",
      fridge: "Fridge", freezer: "Freezer", set: "Temperature set", measured: "Temperature measured", ok: "All in order",
      open: "Door open", open_for: "Door open for {d}", shut: "Close it, and check that nothing is in the way.",
      exp: "Express freeze", cool: "Express cool", eco: "Eco mode", ice: "Ice maker", vac: "Holiday mode", running: "Running since {t}.",
      off_t: "The fridge is not answering", off_s: "Last heard {a}.", more: "Using {p} more than usual today", more_s: "A door that does not seal or built-up ice can cause it.",
      hot: "{n} at {v}", hot_s: "Above {l} for more than an hour.", now_w: "{w} now", today: "{e} today",
      r_open: "Opened <b>{n}</b> times, most often around <b>{h}</b>. ", r_open1: "Opened <b>once</b>. ", r_open0: "The door was not opened. ", r_use: "It used <b>{e}</b>", r_cost: ", about <b>{c}</b>", r_temp: "The fridge is at <b>{f}</b> and the freezer at <b>{z}</b>.", r_temp1: "It is at <b>{f}</b>.", r_poll: " Its door is only checked every few minutes, so openings are not counted.",
      r_sum: "Summary", s_n: "Openings", s_nd: "{n} a day", s_open: "Door open", s_avg: "Average · {x}",
      r_ctl: "Controls", r_hours: "Openings by hour", r_days: "Openings each day", r_long: "Longest openings", r_kwh: "Energy", r_temps: "Temperatures", r_door: "Door", door: "Door", times: "{n} openings",
      c_dec: "{n}: one degree colder", c_inc: "{n}: one degree warmer", failed: "It could not be changed. Try again.",
      l_entity: "Fridge, any of its entities", l_door_entity: "Fridge door sensor (empty: the appliance's own)", l_freezer_door_entity: "Freezer door sensor", l_temperature_entity: "Thermometer inside the fridge", l_freezer_temperature_entity: "Thermometer inside the freezer", l_power_entity: "Power, for example from its plug", l_energy_entity: "Energy meter in kWh", l_door_minutes: "Warn when the door stays open (minutes)", l_dispenser: "Water and ice in the door (side by side)",
      h_door_entity: "A contact sensor makes the drawing open at once. Some integrations only check the door every few minutes.",
      e_model: "Model", e_auto: "Automatic", e_combi: "Combi|freezer below", e_side: "Side by side|American style", e_top: "Two doors|freezer on top", e_paint: "Colour", e_colors: "Steel|Black|Graphite|White|Cream|Red|Blue|Green|Another colour",
      card_desc: "Your fridge drawn as the one at home: it opens when you open it, warns if the door is left open, and shows its temperatures, modes and energy.",
    },
    es: {
      title: "Nevera", none_t: "Elige tu nevera", none_s: "Elige en el editor cualquiera de sus entidades: la tarjeta encuentra sola el resto.", not_found: "No se encuentra la entidad: {id}",
      fridge: "Nevera", freezer: "Congelador", set: "Temperatura elegida", measured: "Temperatura medida", ok: "Todo en orden",
      open: "Puerta abierta", open_for: "Puerta abierta desde hace {d}", shut: "Ciérrala y mira que nada haga tope.",
      exp: "Congelado rápido", cool: "Enfriado rápido", eco: "Modo eco", ice: "Hielo", vac: "Modo vacaciones", running: "En marcha desde las {t}.",
      off_t: "La nevera no responde", off_s: "Lo último que dijo, {a}.", more: "Hoy gasta un {p} más de lo habitual", more_s: "Puede ser una puerta que no cierra bien o hielo acumulado.",
      hot: "{n} a {v}", hot_s: "Lleva más de una hora por encima de {l}.", now_w: "{w} ahora", today: "{e} hoy",
      r_open: "Se ha abierto <b>{n}</b> veces, sobre todo hacia las <b>{h}</b>. ", r_open1: "Se ha abierto <b>una vez</b>. ", r_open0: "No se ha abierto la puerta. ", r_use: "Ha gastado <b>{e}</b>", r_cost: ", unos <b>{c}</b>", r_temp: "La nevera está a <b>{f}</b> y el congelador a <b>{z}</b>.", r_temp1: "Está a <b>{f}</b>.", r_poll: " Su puerta solo se consulta cada pocos minutos, así que no se cuentan las aperturas.",
      r_sum: "Resumen", s_n: "Aperturas", s_nd: "{n} al día", s_open: "Puerta abierta", s_avg: "Media · {x}",
      r_ctl: "Mandos", r_hours: "Aperturas por hora", r_days: "Aperturas cada día", r_long: "Las aperturas más largas", r_kwh: "Consumo", r_temps: "Temperaturas", r_door: "Puerta", door: "Puerta", times: "{n} aperturas",
      c_dec: "{n}: bajar un grado", c_inc: "{n}: subir un grado", failed: "No se ha podido cambiar. Inténtalo otra vez.",
      l_entity: "Nevera, cualquiera de sus entidades", l_door_entity: "Sensor de la puerta de la nevera (vacío: el del aparato)", l_freezer_door_entity: "Sensor de la puerta del congelador", l_temperature_entity: "Termómetro dentro de la nevera", l_freezer_temperature_entity: "Termómetro dentro del congelador", l_power_entity: "Potencia, por ejemplo la de su enchufe", l_energy_entity: "Contador de energía en kWh", l_door_minutes: "Avisar si la puerta sigue abierta (minutos)", l_dispenser: "Agua y hielo en la puerta (americana)",
      h_door_entity: "Con un sensor de contacto, el dibujo se abre al momento. Algunas integraciones solo consultan la puerta cada pocos minutos.",
      e_model: "Modelo", e_auto: "Automático", e_combi: "Combi|congelador abajo", e_side: "Americana|dos puertas a lo ancho", e_top: "Dos puertas|congelador arriba", e_paint: "Color", e_colors: "Acero|Negro|Grafito|Blanco|Crema|Rojo|Azul|Verde|Otro color",
      card_desc: "Tu nevera dibujada como la de casa: se abre cuando la abres, avisa si te dejas la puerta abierta y enseña sus temperaturas, sus modos y lo que gasta.",
    },
    ca: {
      title: "Nevera", none_t: "Tria la teva nevera", none_s: "Tria a l'editor qualsevol de les seves entitats: la targeta troba sola la resta.", not_found: "No es troba l'entitat: {id}",
      fridge: "Nevera", freezer: "Congelador", set: "Temperatura triada", measured: "Temperatura mesurada", ok: "Tot en ordre",
      open: "Porta oberta", open_for: "Porta oberta des de fa {d}", shut: "Tanca-la i mira que res no hi faci topall.",
      exp: "Congelació ràpida", cool: "Refredament ràpid", eco: "Mode eco", ice: "Gel", vac: "Mode vacances", running: "En marxa des de les {t}.",
      off_t: "La nevera no respon", off_s: "L'últim que va dir, {a}.", more: "Avui gasta un {p} més de l'habitual", more_s: "Pot ser una porta que no tanca bé o gel acumulat.",
      hot: "{n} a {v}", hot_s: "Fa més d'una hora que és per sobre de {l}.", now_w: "{w} ara", today: "{e} avui",
      r_open: "S'ha obert <b>{n}</b> vegades, sobretot cap a les <b>{h}</b>. ", r_open1: "S'ha obert <b>una vegada</b>. ", r_open0: "No s'ha obert la porta. ", r_use: "Ha gastat <b>{e}</b>", r_cost: ", uns <b>{c}</b>", r_temp: "La nevera és a <b>{f}</b> i el congelador a <b>{z}</b>.", r_temp1: "És a <b>{f}</b>.", r_poll: " La porta només es consulta cada pocs minuts, així que no es compten les obertures.",
      r_sum: "Resum", s_n: "Obertures", s_nd: "{n} al dia", s_open: "Porta oberta", s_avg: "Mitjana · {x}",
      r_ctl: "Comandaments", r_hours: "Obertures per hora", r_days: "Obertures cada dia", r_long: "Les obertures més llargues", r_kwh: "Consum", r_temps: "Temperatures", r_door: "Porta", door: "Porta", times: "{n} obertures",
      c_dec: "{n}: baixar un grau", c_inc: "{n}: pujar un grau", failed: "No s'ha pogut canviar. Torna-ho a provar.",
      l_entity: "Nevera, qualsevol de les seves entitats", l_door_entity: "Sensor de la porta de la nevera (buit: el de l'aparell)", l_freezer_door_entity: "Sensor de la porta del congelador", l_temperature_entity: "Termòmetre dins la nevera", l_freezer_temperature_entity: "Termòmetre dins el congelador", l_power_entity: "Potència, per exemple la del seu endoll", l_energy_entity: "Comptador d'energia en kWh", l_door_minutes: "Avisar si la porta continua oberta (minuts)", l_dispenser: "Aigua i gel a la porta (americana)",
      h_door_entity: "Amb un sensor de contacte, el dibuix s'obre a l'instant. Algunes integracions només consulten la porta cada pocs minuts.",
      e_model: "Model", e_auto: "Automàtic", e_combi: "Combi|congelador a baix", e_side: "Americana|dues portes a l'ample", e_top: "Dues portes|congelador a dalt", e_paint: "Color", e_colors: "Acer|Negre|Grafit|Blanc|Crema|Vermell|Blau|Verd|Un altre color",
      card_desc: "La teva nevera dibuixada com la de casa: s'obre quan l'obres, avisa si et deixes la porta oberta i ensenya les temperatures, els modes i el que gasta.",
    },
    de: {
      title: "Kühlschrank", none_t: "Wähle deinen Kühlschrank", none_s: "Wähle im Editor eine seiner Entitäten: Den Rest findet die Karte selbst.", not_found: "Entität nicht gefunden: {id}",
      fridge: "Kühlschrank", freezer: "Gefrierfach", set: "Eingestellte Temperatur", measured: "Gemessene Temperatur", ok: "Alles in Ordnung",
      open: "Tür offen", open_for: "Tür offen seit {d}", shut: "Schließ sie und prüfe, ob etwas im Weg ist.",
      exp: "Schnellgefrieren", cool: "Schnellkühlen", eco: "Eco-Modus", ice: "Eisbereiter", vac: "Urlaubsmodus", running: "Läuft seit {t}.",
      off_t: "Der Kühlschrank antwortet nicht", off_s: "Zuletzt gemeldet {a}.", more: "Heute {p} mehr Verbrauch als üblich", more_s: "Eine undichte Tür oder Eis kann der Grund sein.",
      hot: "{n} bei {v}", hot_s: "Seit über einer Stunde über {l}.", now_w: "{w} jetzt", today: "{e} heute",
      r_open: "<b>{n}</b>-mal geöffnet, am häufigsten gegen <b>{h}</b>. ", r_open1: "<b>Einmal</b> geöffnet. ", r_open0: "Die Tür wurde nicht geöffnet. ", r_use: "Verbrauch: <b>{e}</b>", r_cost: ", etwa <b>{c}</b>", r_temp: "Der Kühlschrank steht auf <b>{f}</b>, das Gefrierfach auf <b>{z}</b>.", r_temp1: "Er steht auf <b>{f}</b>.", r_poll: " Die Tür wird nur alle paar Minuten abgefragt, daher werden Öffnungen nicht gezählt.",
      r_sum: "Übersicht", s_n: "Öffnungen", s_nd: "{n} pro Tag", s_open: "Tür offen", s_avg: "Schnitt · {x}",
      r_ctl: "Steuerung", r_hours: "Öffnungen pro Stunde", r_days: "Öffnungen pro Tag", r_long: "Längste Öffnungen", r_kwh: "Energie", r_temps: "Temperaturen", r_door: "Tür", door: "Tür", times: "{n} Öffnungen",
      c_dec: "{n}: ein Grad kälter", c_inc: "{n}: ein Grad wärmer", failed: "Das ließ sich nicht ändern. Versuch es noch einmal.",
      l_entity: "Kühlschrank, eine seiner Entitäten", l_door_entity: "Türsensor des Kühlschranks (leer: der des Geräts)", l_freezer_door_entity: "Türsensor des Gefrierfachs", l_temperature_entity: "Thermometer im Kühlschrank", l_freezer_temperature_entity: "Thermometer im Gefrierfach", l_power_entity: "Leistung, zum Beispiel von der Steckdose", l_energy_entity: "Energiezähler in kWh", l_door_minutes: "Warnen, wenn die Tür offen bleibt (Minuten)", l_dispenser: "Wasser und Eis in der Tür (Side-by-Side)",
      h_door_entity: "Mit einem Kontaktsensor öffnet sich die Zeichnung sofort. Manche Integrationen fragen die Tür nur alle paar Minuten ab.",
      e_model: "Modell", e_auto: "Automatisch", e_combi: "Kombi|Gefrierfach unten", e_side: "Side-by-Side|amerikanischer Stil", e_top: "Zwei Türen|Gefrierfach oben", e_paint: "Farbe", e_colors: "Edelstahl|Schwarz|Graphit|Weiß|Creme|Rot|Blau|Grün|Andere Farbe",
      card_desc: "Dein Kühlschrank, gezeichnet wie der zu Hause: Er öffnet sich mit, warnt bei offener Tür und zeigt Temperaturen, Modi und Verbrauch.",
    },
    nl: {
      title: "Koelkast", none_t: "Kies je koelkast", none_s: "Kies in de editor een van de entiteiten: de kaart vindt de rest zelf.", not_found: "Entiteit niet gevonden: {id}",
      fridge: "Koelkast", freezer: "Vriezer", set: "Ingestelde temperatuur", measured: "Gemeten temperatuur", ok: "Alles in orde",
      open: "Deur open", open_for: "Deur al {d} open", shut: "Doe hem dicht en kijk of er niets tussen zit.",
      exp: "Snelvriezen", cool: "Snelkoelen", eco: "Ecostand", ice: "IJsmaker", vac: "Vakantiestand", running: "Bezig sinds {t}.",
      off_t: "De koelkast reageert niet", off_s: "Laatste bericht: {a}.", more: "Vandaag {p} meer verbruik dan normaal", more_s: "Een deur die niet goed sluit of ijs kan de oorzaak zijn.",
      hot: "{n} op {v}", hot_s: "Al meer dan een uur boven {l}.", now_w: "{w} nu", today: "{e} vandaag",
      r_open: "<b>{n}</b> keer geopend, meestal rond <b>{h}</b>. ", r_open1: "<b>Eén keer</b> geopend. ", r_open0: "De deur is niet geopend. ", r_use: "Verbruik: <b>{e}</b>", r_cost: ", ongeveer <b>{c}</b>", r_temp: "De koelkast staat op <b>{f}</b> en de vriezer op <b>{z}</b>.", r_temp1: "Hij staat op <b>{f}</b>.", r_poll: " De deur wordt maar om de paar minuten gecontroleerd, dus openingen worden niet geteld.",
      r_sum: "Overzicht", s_n: "Openingen", s_nd: "{n} per dag", s_open: "Deur open", s_avg: "Gemiddeld · {x}",
      r_ctl: "Bediening", r_hours: "Openingen per uur", r_days: "Openingen per dag", r_long: "Langste openingen", r_kwh: "Energie", r_temps: "Temperaturen", r_door: "Deur", door: "Deur", times: "{n} openingen",
      c_dec: "{n}: één graad kouder", c_inc: "{n}: één graad warmer", failed: "Wijzigen is niet gelukt. Probeer het opnieuw.",
      l_entity: "Koelkast, een van de entiteiten", l_door_entity: "Deursensor van de koelkast (leeg: die van het apparaat)", l_freezer_door_entity: "Deursensor van de vriezer", l_temperature_entity: "Thermometer in de koelkast", l_freezer_temperature_entity: "Thermometer in de vriezer", l_power_entity: "Vermogen, bijvoorbeeld van de stekker", l_energy_entity: "Energiemeter in kWh", l_door_minutes: "Waarschuw als de deur open blijft (minuten)", l_dispenser: "Water en ijs in de deur (Amerikaans)",
      h_door_entity: "Met een contactsensor gaat de tekening meteen open. Sommige integraties controleren de deur maar om de paar minuten.",
      e_model: "Model", e_auto: "Automatisch", e_combi: "Combi|vriezer onder", e_side: "Amerikaans|twee deuren naast elkaar", e_top: "Twee deuren|vriezer boven", e_paint: "Kleur", e_colors: "Staal|Zwart|Grafiet|Wit|Crème|Rood|Blauw|Groen|Andere kleur",
      card_desc: "Je koelkast getekend zoals die thuis: hij gaat open als jij hem opent, waarschuwt als de deur open blijft en toont temperaturen, standen en verbruik.",
    },
    "zh-Hans": {
      title: "冰箱", none_t: "选择你的冰箱", none_s: "在编辑器中选择它的任意实体，卡片会自动找到其余部分。", not_found: "找不到实体：{id}",
      fridge: "冷藏室", freezer: "冷冻室", set: "设定温度", measured: "实测温度", ok: "一切正常",
      open: "门开着", open_for: "门已打开 {d}", shut: "请关好门，并检查是否有东西挡住。",
      exp: "速冻", cool: "速冷", eco: "节能模式", ice: "制冰", vac: "假日模式", running: "从 {t} 开始运行。",
      off_t: "冰箱没有响应", off_s: "上次消息：{a}。", more: "今天比平时多用电 {p}", more_s: "可能是门没关严或结冰。",
      hot: "{n} {v}", hot_s: "超过 {l} 已有一个多小时。", now_w: "当前 {w}", today: "今天 {e}",
      r_open: "打开了 <b>{n}</b> 次，多在 <b>{h}</b> 前后。", r_open1: "打开了<b>一次</b>。", r_open0: "门没有打开过。", r_use: "用电 <b>{e}</b>", r_cost: "，约 <b>{c}</b>", r_temp: "冷藏室 <b>{f}</b>，冷冻室 <b>{z}</b>。", r_temp1: "温度为 <b>{f}</b>。", r_poll: "门的状态每隔几分钟才查询一次，因此不统计开门次数。",
      r_sum: "概要", s_n: "开门次数", s_nd: "每天 {n} 次", s_open: "开门时长", s_avg: "平均 · {x}",
      r_ctl: "控制", r_hours: "每小时开门次数", r_days: "每天开门次数", r_long: "最长的开门", r_kwh: "用电量", r_temps: "温度", r_door: "门", door: "门", times: "开门 {n} 次",
      c_dec: "{n}：调低一度", c_inc: "{n}：调高一度", failed: "无法更改，请重试。",
      l_entity: "冰箱（任意实体）", l_door_entity: "冷藏室门传感器（留空：使用冰箱自带）", l_freezer_door_entity: "冷冻室门传感器", l_temperature_entity: "冷藏室内的温度计", l_freezer_temperature_entity: "冷冻室内的温度计", l_power_entity: "功率，例如来自插座", l_energy_entity: "电能表（kWh）", l_door_minutes: "门一直开着时提醒（分钟）", l_dispenser: "门上的水和冰（对开门）",
      h_door_entity: "使用门磁传感器时，图中的门会立即打开。有些集成每隔几分钟才查询一次门的状态。",
      e_model: "型号", e_auto: "自动", e_combi: "双门|冷冻室在下", e_side: "对开门|美式", e_top: "双门|冷冻室在上", e_paint: "颜色", e_colors: "不锈钢|黑色|石墨色|白色|奶油色|红色|蓝色|绿色|其他颜色",
      card_desc: "和家里一样的冰箱：你开门它也开门，门忘关会提醒，并显示温度、模式和用电量。",
    },
  };
  const T = (lg, k, v) => WI.t(I18N, lg, k, v);
  const num = (v) => (v === null || v === undefined || v === "" || isNaN(Number(v)) ? null : Number(v));
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const gone = (st) => !st || st.state === "unavailable" || st.state === "unknown";
  const isDark = (h, c) => {
    if (c.theme === "dark" || c.theme === "light") return c.theme === "dark";
    const d = h?.themes?.darkMode;
    if (typeof d === "boolean") return d;
    try { return window.matchMedia("(prefers-color-scheme: dark)").matches; } catch (e) { return true; }
  };
  const reduceMotion = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
  function el(tag, cls, parent, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.append(e);
    return e;
  }
  function sv(tag, at, parent) {
    const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const k in at) e.setAttribute(k, at[k]);
    if (parent) parent.append(e);
    return e;
  }
  /* The paint: a colour as Home Assistant's picker gives it ([r, g, b]), a #hex or a CSS colour name. */
  const paint = (c) => (Array.isArray(c) && c.length === 3 ? `rgb(${c.map((x) => clamp(Number(x) || 0, 0, 255)).join(",")})` : typeof c === "string" && /^(#[0-9a-f]{3,8}|[a-z]{3,20})$/i.test(c.trim()) ? c.trim() : "");
  const PAINTS = ["#b3b8be", "#1d1f24", "#55595f", "#eceef0", "#e8dcc0", "#9f1f2a", "#28486a", "#5d7b6a"];
  const pw = (st) => { const v = num(st?.state), u = st?.attributes?.unit_of_measurement; return v === null ? null : u === "kW" ? v * 1e3 : v; };

  /* The home's electricity price at a time, from the WOW Cards settings (fixed, by period or a sensor), or null. */

  /* ---------- what each entity of the fridge is, by its kind and its name ---------- */
  const COLD = /freez|frozen|congel|gefrier|tiefk|vriez|diepvr|冷冻/; // the freezer
  const MODES = [
    ["exp", /express_mode|(express|super|fast|quick|rapid|power|turbo|schnell|snel).{0,3}(freez|gefrier|vries|cong)|(congel|freez)\w*_(rapid|express|super)|supercong/],
    ["cool", /(express|super|fast|quick|rapid|power|turbo|schnell|snel).{0,3}(fridge|refrig|cool|k(ü|u|ue)hl|koel)|enfri\w*_rapid|refred\w*_rapid/],
    ["eco", /\beco|_eco|energy_sav|ahorro|estalvi/],
    ["ice", /\bice|_ice|hielo|\bgel\b|eisber|ijsm/],
    ["vac", /vacat|holiday|vacacion|vacances|urlaub|vakantie/],
  ];
  function roles(h, ids) {
    const r = { doors: [], modes: {} };
    // The appliance's own name is no clue («freezer» in all of them): it is left out of each id.
    const obj = ids.map((id) => id.split(".")[1]);
    // Whole words only, or «fridge_door» and «freezer_door» would lose the «fr» that tells them apart.
    let pre = obj[0] || "";
    while (pre && !obj.every((o) => o === pre || o.startsWith(`${pre}_`))) pre = pre.slice(0, -1);
    if (ids.length < 2) pre = "";
    for (const id of ids) {
      const st = h.states[id], d = id.split(".")[0], a = st?.attributes || {}, c = a.device_class;
      const k = `${h.entities?.[id]?.translation_key || ""} ${id.split(".")[1].slice(pre.length)}`.toLowerCase(), z = COLD.test(k);
      if (d === "binary_sensor" && (c === "door" || c === "opening" || /door|puerta|porta|t(ü|u|ue)r\b|deur/.test(k)) && !/alarm|lock|ajar_time/.test(k)) r.doors.push([id, z]);
      else if (d === "climate" || (d === "number" && (c === "temperature" || /°/.test(a.unit_of_measurement || "")))) r[z ? "zSet" : "fSet"] ??= id;
      else if (d === "sensor" && c === "temperature" && !/ambient|room|outside|exterior|water|agua|target|setpoint|set_?temp|wine|flex|pantry/.test(k)) r[z ? "zT" : "fT"] ??= id;
      else if (d === "sensor" && c === "power") r.power ??= id;
      else if (d === "sensor" && c === "energy") r.energy ??= id;
      else if (d === "switch") { const m = MODES.find(([, re]) => re.test(k)); if (m) r.modes[m[0]] ??= id; }
    }
    return r;
  }
  /* The model: the one chosen, else by the maker's own codes (LG GS…, Samsung RS…, Bosch KA…), else the combi. */
  const KIND = ["combi", "side", "top"];
  function modelOf(c, d) {
    if (KIND.includes(c?.model)) return c.model;
    const m = `${d?.model || ""} ${d?.model_id || ""}`.toUpperCase();
    if (/SIDE.BY.SIDE|AMERICAN|FRENCH/.test(m) || /\b(GS[A-Z]|RS\d|RF\d|KA[DGNI]\d)/.test(m)) return "side";
    return /\b(GT[A-Z]|RT\d|KD[NVD]\d)/.test(m) ? "top" : "combi";
  }

  /* ---------- the drawing: a fridge in CSS 3D, in em, so each format only sets its font size ---------- */
  const O = (x, y, r, q = r) => `M${x - r} ${y}a${r} ${q} 0 1 0 ${2 * r} 0a${r} ${q} 0 1 0 ${-2 * r} 0z`;
  /* Food: width, height and its pieces, [colour, path]. */
  const FOOD = {
    milk: [20, 38, ["#f8fafc", "M2 12 6 3h8l4 9v25H2z"], ["#2563eb", "M2 19h16v10H2z"], ["#dbe4ee", "M6 3h8v-3H6z"], ["#fff", O(10, 24, 3)]],
    juice: [16, 40, ["#f59e0b", "M4 13c0-4 2-4 2-8h4c0 4 2 4 2 8 2 1 3 3 3 6v17q0 3-3 3H4q-3 0-3-3V19c0-3 1-5 3-6z"], ["#fff", "M1 21h14v9H1z"], ["#ea580c", O(8, 25.5, 3)], ["#15803d", "M5.5 0h5v5h-5z"]],
    wine: [12, 44, ["#14532d", "M4 0h4v14c3 2 4 4 4 8v19q0 3-3 3H3q-3 0-3-3V22c0-4 1-6 4-8z"], ["#f5efe0", "M0 25h12v10H0z"], ["#7f1d1d", "M4 0h4v7H4z"]],
    water: [14, 42, ["#7dd3fc", "M4 5h6v5c3 2 4 4 4 7v22q0 3-3 3H3q-3 0-3-3V17c0-3 1-5 4-7z"], ["#0369a1", "M0 20h14v9H0zM4 0h6v5H4z"]],
    tomato: [34, 18, ["#dc2626", O(9, 11, 7) + O(25, 11, 7)], ["#ef4444", O(17, 10, 8)], ["#166534", "m17 1 1.5 3 4-1-3 3-5 0-3-3 4 1z"]],
    lettuce: [30, 20, ["#4d7c0f", "M2 19C-2 8 7 0 15 1c9-1 17 7 13 18z"], ["#84cc16", "M6 19C3 10 9 4 15 4s12 6 9 15z"], ["#d9f99d", "M14.4 19V7h1.2v12zM15 13.600l-5-4 .7-.8 4.300 3.400 4.300-3.400.7.8zM15 17.600l-7-3 .5-1L15 16.400l6.500-2.800.5 1z"]],
    cheese: [30, 17, ["#fbbf24", "M1 9 24 1c4 1 5 4 5 8v7H1z"], ["#fde68a", "M1 9h28v7H1z"], ["#d97706", O(8, 12, 1.8) + O(17, 13.5, 1.4) + O(23, 11.5, 1.9)]],
    eggs: [34, 14, ["#f3d9bd", O(7, 6, 4, 5.5) + O(17, 6, 4, 5.5) + O(27, 6, 4, 5.5)], ["#8b95a1", "M0 7h34l-2 7H2z"]],
    jam: [16, 20, ["#9f1239", "M1 6h14v12q0 2-2 2H3q-2 0-2-2z"], ["#fff7ed", "M1 9h14v6H1z"], ["#e5e7eb", "M2 1h12v5H2z"], ["#9f1239", "M5 11h6v2H5z"]],
    box: [32, 16, ["#e0f2fe", "M2 4h28l-2 12H4z"], ["#ea580c", "M4 9h24l-1 6H5z"], ["#0284c7", "M0 1h32v4H0z"]],
    yogurt: [12, 14, ["#fff", "M0 3h12l-1.5 11h-9z"], ["#f472b6", "M.4 6h11.2L11 10H1z"], ["#cbd5e1", "M-.5 1h13v2h-13z"]],
    fruit: [40, 16, ["#65a30d", O(8, 9, 7)], ["#f97316", O(20, 8, 7.5)], ["#dc2626", O(32, 9, 7)], ["#facc15", O(14, 4, 4)]],
    veg: [40, 16, ["#ea580c", "M0 8 20 3v7L2 12zM4 13 24 8v6L6 16z"], ["#22c55e", "M20 2c6-4 10 0 9 4 6-3 11 1 10 6-5 5-14 4-19-2z"]],
  };
  const TALL = { milk: 2.5, juice: 2.5, wine: 2.8, water: 2.7, tomato: 1.2, lettuce: 1.6, cheese: 1.35, eggs: 0.95, jam: 1.45, box: 1.25, yogurt: 1.1 };
  /* Ice that grows from the edges of the freezer's door: always the same crystals, worked out once. */
  let ferns;
  const frost = () => (ferns ??= (() => {
    let s = 7, d = "";
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647, f = (v) => v.toFixed(1), n = 5;
    const grow = (x, y, a, l, k) => {
      if (k < 0 || l < 1.4) return;
      for (let i = 0; i < n; i++) {
        const X = x + (Math.cos(a) * l) / n, Y = y + (Math.sin(a) * l) / n, b = l * 0.42 * (1 - i / n);
        d += `M${f(x)} ${f(y)}L${f(X)} ${f(Y)}`;
        x = X; y = Y; a += (r() - 0.5) * 0.16;
        grow(x, y, a + 1.05, b, k - 1); grow(x, y, a - 1.05, b, k - 1);
      }
    };
    const off = () => (r() - 0.5) * 0.9;
    for (let i = 0; i < 9; i++) { const t = r() * 100; grow(t, 0, Math.PI / 2 + off(), 12 + r() * 20, 2); grow(100 - t, 120, -Math.PI / 2 + off(), 14 + r() * 24, 2); }
    for (let i = 0; i < 7; i++) { const t = r() * 120; grow(0, t, off(), 10 + r() * 18, 2); grow(100, 120 - t, Math.PI + off(), 10 + r() * 18, 2); }
    return d;
  })());

  /* Each model: width, height and depth of the body, and its two doors [x, y, width, height]. */
  const SPEC = {
    combi: { W: 6.4, H: 18.4, D: 6, f: [-3.2, 0, 6.4, 11.5], z: [-3.2, 11.65, 6.4, 6.35] },
    top: { W: 6.4, H: 18.4, D: 6, z: [-3.2, 0, 6.4, 5.1], f: [-3.2, 5.25, 6.4, 12.75] },
    side: { W: 9.3, H: 17.6, D: 6.4, z: [-4.65, 0, 4.1, 17.2], f: [-0.45, 0, 5.1, 17.2] },
  };
  /* inside: false leaves out what is behind the doors, for a drawing that never opens (the editor). */
  function art(model, inside = true) {
    const { W, H, D, ...door } = SPEC[model], side = model === "side", y0 = -H / 2, zb = -D / 2, zf = D / 2, t = 0.72, wall = 0.34;
    const wrap = el("div", `fr ${model}`), lcd = { f: [], z: [] };
    wrap.setAttribute("aria-hidden", "true");
    // The light and shade every piece of food shares.
    const g = sv("linearGradient", { id: "shd" }, sv("defs", {}, sv("svg", { width: 0, height: 0, style: "position:absolute" }, wrap)));
    [[0, "#000", 0.16], [0.22, "#fff", 0.5], [0.45, "#fff", 0], [1, "#000", 0.42]].forEach(([o, c, a]) => sv("stop", { offset: o, "stop-color": c, "stop-opacity": a }, g));
    const mdl = el("div", "mdl", wrap), n3 = (v) => +v.toFixed(3);
    const at = (x, y, z, r = "") => `translate3d(${n3(x)}em,${n3(y)}em,${n3(z)}em) ${r}`;
    const pl = (to, w, h, tr, cls) => { const e = el("div", `p ${cls}`, to); e.style.cssText = `width:${n3(w)}em;height:${n3(h)}em;transform:${tr}`; return e; };
    const lit = (e) => { el("span", "lit", e); return e; };
    // Drawn four times bigger and scaled down, so it stays sharp when the 3D view enlarges it.
    const food = (to, k, x, y, z, h, back) => {
      const [w0, h0, ...parts] = FOOD[k], w = (h * w0) / h0, s = sv("svg", { viewBox: `0 0 ${w0} ${h0}` }, pl(to, w * 4, h * 4, at(back ? x + w : x, y - h, z, `${back ? "rotateY(180deg) " : ""}scale(.25)`), "fd i"));
      for (const [fill, d] of parts) sv("path", { d, fill }, s);
      sv("path", { d: parts.map((q) => q[1]).join(""), fill: "url(#shd)" }, s);
      return w;
    };
    // The floor: its shadow, the light that escapes and its reflection.
    pl(mdl, W * 1.9, D * 2.1, at(-W * 0.95, H / 2 + 0.02, -D * 1.05, "rotateX(90deg)"), "flr");
    pl(mdl, W * 1.7, 8, at(-W * 0.75, H / 2 + 0.01, zf, "rotateX(90deg)"), "spl");
    const rfl = el("div", "rfl", mdl);
    rfl.style.transform = `translate3d(0,${H}em,0) scaleY(-1)`;
    pl(rfl, D, H, at(-W / 2, y0, zb, "rotateY(-90deg)"), "sd");
    for (const k of ["f", "z"]) if (door[k][1] + door[k][3] > H - 1) pl(rfl, door[k][2], door[k][3], at(door[k][0], door[k][1] + y0, zf + t), `mt dfr-${k}`);
    // The body.
    pl(mdl, D, H, at(-W / 2, y0, zb, "rotateY(-90deg)"), "sd");
    pl(mdl, W, D, at(-W / 2, y0, zb, "rotateX(90deg)"), "tp");
    pl(mdl, W, 0.4, at(-W / 2, H / 2 - 0.4, zf - 0.2), "kick");
    for (const k of inside ? ["f", "z"] : []) {
      const [rx, ry, rw, rh] = door[k], x = rx + wall, y = ry + y0 + wall, w = rw - 2 * wall, h = rh - 2 * wall, b = zb + 0.7, d = zf - b;
      const cav = el("div", `cav c-${k}`, mdl);
      lit(pl(cav, w, h, at(x, y, b), "wal"));
      lit(pl(cav, d, h, at(x + w, y, b, "rotateY(-90deg)"), "wal r"));
      lit(pl(cav, w, d, at(x, y + h, b, "rotateX(90deg)"), "wal b"));
      pl(cav, rw, rh, at(rx, ry + y0, zf), "rim");
      pl(cav, w * 0.7, 0.14, at(x + w * 0.15, y + 0.16, zf - 1.2), "led");
      if (k === "z") {
        const n = side ? 6 : model === "top" ? 2 : 3, gap = 0.16, dh = (h - gap * (n - 1) - 0.5) / n;
        for (let i = 0; i < n; i++) pl(cav, w, dh, at(x, y + 0.5 + i * (dh + gap), zf - 0.8), "crs ice");
        continue;
      }
      const n = side ? 4 : 3, dh = 2.3, sp = (h - dh - 0.2) / n, dw = (w - 0.15) / 2;
      const sets = [["milk", "jam", "cheese", "yogurt"], ["lettuce", "box", "jam"], ["eggs", "yogurt", "yogurt", "jam"], ["tomato", "cheese", "box"]];
      for (let i = 1; i <= n; i++) {
        const ys = y + sp * i;
        pl(cav, w, d - 0.9, at(x, ys, b, "rotateX(90deg)"), "gls");
        pl(cav, w, 0.15, at(x, ys, zf - 0.9), "lip");
        let cx = x + 0.75;
        for (const [j, q] of sets[i - 1].entries()) {
          const hh = Math.min(sp * 0.86, TALL[q]), wd = (hh * FOOD[q][0]) / FOOD[q][1];
          if (cx + wd > x + w - 0.1) break;
          cx += food(cav, q, cx, ys, zf - 1.7 - (j % 2) * 1.1, hh) + 0.16;
        }
      }
      food(cav, "fruit", x + 0.7, y + h - 0.15, zf - 1.5, 0.95);
      food(cav, "veg", x + dw + 0.3, y + h - 0.15, zf - 1.5, 1.05);
      for (const i of [0, 1]) pl(cav, dw, dh - 0.15, at(x + i * (dw + 0.15), y + h - dh + 0.1, zf - 0.8), "crs");
    }
    // The doors, hinged on their outer side.
    let disp;
    for (const k of ["z", "f"]) {
      const [rx, ry, rw, rh] = door[k], left = side && k === "z", x0 = left ? 0 : -rw;
      const dr = el("div", `dr d-${k}`, mdl);
      dr.style.cssText = `--x:${n3(left ? rx : rx + rw)}em;--y:${n3(ry + y0)}em;--z:${n3(zf + 0.03)}em;--a:${left ? -122 : 108}deg`;
      const face = pl(dr, rw, rh, at(x0, 0, t), "mt");
      if (inside) sv("path", { d: frost(), fill: "none", stroke: "#f4fbff", "stroke-width": 0.38, "stroke-linecap": "round", opacity: 0.92 }, sv("svg", { viewBox: "0 0 100 120", preserveAspectRatio: "xMidYMid slice" }, el("span", "fz", face)));
      pl(dr, t, rh, at(x0, 0, 0, "rotateY(-90deg)"), "ed");
      pl(dr, t, rh, at(x0 + rw, 0, t, "rotateY(90deg)"), "ed");
      pl(dr, rw, t, at(x0, 0, 0, "rotateX(90deg)"), "tp");
      if (inside) {
        const inn = el("div", `cav c-${k}`, dr), n = side ? 5 : k === "z" ? 0 : 4, bs = (rh - 1.2) / (n || 1), ix = x0 + 0.45, iw = rw - 0.9;
        pl(inn, rw, rh, at(x0 + rw, 0, 0, "rotateY(180deg)"), "inn");
        const what = k === "z" ? [] : [["jam", "yogurt", "jam", "yogurt"], ["eggs", "jam"], ["juice", "milk", "water"], ["wine", "water", "juice", "wine"], ["water", "wine", "milk", "juice"]];
        for (let i = 0; i < n; i++) {
          const yb = 0.45 + bs * (i + 1);
          let cx = ix + 0.25;
          for (const q of what[i] || []) {
            const hh = Math.min(bs * 0.86, TALL[q]), wd = (hh * FOOD[q][0]) / FOOD[q][1];
            if (cx + wd > ix + iw) break;
            cx += food(inn, q, cx, yb, -0.5, hh, true) + 0.3;
          }
          pl(inn, iw, 0.95, at(ix + iw, yb - 0.9, -0.95, "rotateY(180deg)"), "bal");
          pl(inn, 0.95, 0.95, at(ix, yb - 0.9, -0.95, "rotateY(-90deg)"), "bal");
        }
      }
      // The handle, on the side that opens.
      const top = model === "top", hx = left ? rw - 0.75 : -rw + 0.5, hh = side ? 7.6 : k === "f" ? 4.6 : 3, hy = side ? 4.6 : top === (k === "f") ? 0.75 : rh - hh - 0.7;
      pl(dr, 0.42, hh, at(hx + 0.18, hy + 0.12, t + 0.02), "hs");
      pl(dr, 0.3, hh, at(hx, hy, t + 0.5), "hf");
      pl(dr, 0.3, hh, at(hx, hy, t + 0.2, "rotateY(-90deg)"), "hl");
      if (left || (!side && k === "f")) {
        const s = left ? pl(dr, 8, 5.4, at(0.75, 4.6, t + 0.01, "scale(.25)"), "lcd") : pl(dr, 6.4, 6, at(-2.4, 1, t + 0.01, "scale(.25)"), "lcd");
        lcd.f = el("s", null, s); lcd.z = el("s", null, s);
      }
      if (left) disp = pl(dr, 2, 3, at(0.75, 6.1, t + 0.01), "dsp");
    }
    if (inside) for (let i = 0; i < 3; i++) el("i", "mist", wrap);
    return { root: wrap, lcd, disp };
  }

  const GRAIN = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".004 .8" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  .5 0 0 0 -.19"/></filter><rect width="240" height="240" filter="url(#n)" opacity=".2"/></svg>')}")`;
  const ART_CSS = `
.fr{position:relative;width:15em;height:21.5em;font-size:11px;perspective:58em;perspective-origin:50% 42%;flex:none;--mt:46%}
.fr.side{width:17.5em;--mt:70%}.fr.top{--mt:66%}
.mdl,.dr,.rfl,.cav{position:absolute;left:0;top:0;transform-style:preserve-3d}
.mdl{left:33%;top:48%;transform:rotateX(-7deg) rotateY(25deg)}.side .mdl{left:40%;transform:rotateX(-7deg) rotateY(21deg)}
.p{position:absolute;left:0;top:0;transform-origin:0 0;backface-visibility:hidden}
.mt{background:linear-gradient(90deg,#fff0 4%,#ffffff2e 9%,#ffffff14 20%,#fff0 27%,#fff0 62%,#ffffff12 80%,#ffffff05 92%,#0003),linear-gradient(180deg,#ffffff24,#fff0 22%,#fff0 60%,#0000004d),${GRAIN},linear-gradient(180deg,color-mix(in srgb,var(--paint) 86%,#fff),var(--paint) 45%,color-mix(in srgb,var(--paint) 74%,#000))}
.dr>.mt{border-radius:.28em;box-shadow:inset .07em .07em .05em #ffffff59,inset -.07em -.05em .06em #0009}
.sd{background:linear-gradient(90deg,#000a,#0000 55%,#ffffff14 97%,#ffffff40),linear-gradient(180deg,#ffffff1c,#0000 30%,#0006),${GRAIN},color-mix(in srgb,var(--paint) 76%,#000)}
.tp{background:linear-gradient(0deg,#ffffff47,#ffffff0d),color-mix(in srgb,var(--paint) 82%,#fff)}
.ed{background:linear-gradient(90deg,#0005,#ffffff2b),color-mix(in srgb,var(--paint) 80%,#000)}
.kick{background:linear-gradient(#050608,#17191d)}
.rim{box-sizing:border-box;border:.34em solid #c9d0d6;border-color:#dfe4e8 #b4bcc4 #a3acb5 #cfd6db;box-shadow:inset 0 0 .3em #0007}
.wal{background:linear-gradient(180deg,#8e9aa3,#5f6b75)}.wal.r{background:linear-gradient(90deg,#5b6770,#87939c)}.wal.b{background:linear-gradient(#7c8891,#99a4ac)}
.lit{position:absolute;inset:0;opacity:0;transition:opacity .35s .1s;background:radial-gradient(75% 24% at 50% 0,#fff,#fff0),linear-gradient(180deg,#fdfefe,#e3ecf2 60%,#cbd8e1)}
.wal.r .lit{background:linear-gradient(90deg,#d6e1e9,#fbfdfe)}.wal.b .lit{background:linear-gradient(#cfdbe3,#f8fbfd)}
.led{background:#fff;box-shadow:0 .25em .35em #fff;opacity:0;transition:opacity .3s .1s;border-radius:.1em}
.gls{background:linear-gradient(#ffffff4d,#cfe9f773);box-shadow:inset 0 0 0 .05em #ffffffb0}
.lip{background:linear-gradient(#fff,#9fc5d8);border-radius:.05em}
.crs{box-sizing:border-box;border-radius:.2em;background:linear-gradient(170deg,#ffffff70,#cfe6f150 45%,#a9cbdc80);border:.07em solid #ffffffd0;box-shadow:inset 0 .5em .5em -.3em #fff}
.crs::after{content:"";position:absolute;left:32%;right:32%;top:.28em;height:.2em;border-radius:.1em;background:#fffffff0;box-shadow:0 .08em .1em #0f425c59}
.ice{background:linear-gradient(170deg,#f3fbff,#cfe8f4 50%,#a8cde0)}
.fd svg{display:block;width:100%;height:100%;overflow:visible}
.inn{border-radius:.28em;background:linear-gradient(100deg,#dfe6eb,#f8fafb 40%,#cbd5dc);box-shadow:inset 0 0 0 .22em #8b969f,inset 0 0 0 .3em #eef2f5}
.bal{box-sizing:border-box;border-radius:.12em;background:linear-gradient(#ffffff8a,#bfdcea78);border:.05em solid #ffffffd9;border-top:.12em solid #fff}
.hf{background:linear-gradient(90deg,#8d949d,#f6f8fa 38%,#a5acb4 62%,#5c636b);border-radius:.16em}.hl{background:linear-gradient(90deg,#2b2f35,#8b929a)}
.hs{background:#000;filter:blur(.22em);opacity:.5;border-radius:.3em}
.lcd{border-radius:.7em;background:linear-gradient(150deg,#20262e,#06080b 45%);box-shadow:0 0 0 .2em #ffffff26,inset 0 0 1.2em #000;color:#a5e6ff;font-weight:600;display:grid;place-content:center;text-align:center;line-height:1.15}
.lcd s{text-decoration:none;font-size:2em;text-shadow:0 0 .5em #38bdf8}
.dsp{border-radius:.3em;background:linear-gradient(#0a0c10,#1b2027);box-shadow:0 0 0 .07em #ffffff2b,inset 0 .5em .7em #000}
.dsp::before{content:"";position:absolute;left:38%;right:38%;top:0;height:.75em;background:linear-gradient(90deg,#666d76,#dfe3e7,#666d76);border-radius:0 0 .15em .15em}
.dsp::after{content:"";position:absolute;left:8%;right:8%;bottom:.14em;height:.3em;border-radius:.1em;background:repeating-linear-gradient(90deg,#5b636c 0 .1em,#1c2127 .1em .24em)}
.flr{border-radius:50%;background:radial-gradient(closest-side,#000c,#0008 55%,transparent)}.lt .flr{background:radial-gradient(closest-side,#1e293b99,#1e293b55 55%,transparent)}
.spl{background:radial-gradient(50% 100% at 50% 0,#eaf6ffb8,#cfe8ff40 50%,transparent 78%);opacity:0;transition:opacity .6s .15s}
.rfl .p{backface-visibility:visible;opacity:.3;-webkit-mask:linear-gradient(0deg,#000,transparent 30%);mask:linear-gradient(0deg,#000,transparent 30%);transition:opacity .5s}
.dr{transform:translate3d(var(--x),var(--y),var(--z)) rotateY(0deg);transition:transform 1.05s cubic-bezier(.3,.75,.25,1)}
.of .d-f,.oz .d-z{transform:translate3d(var(--x),var(--y),var(--z)) rotateY(var(--a))}
.of .c-f .lit,.oz .c-z .lit,.of .c-f .led,.oz .c-z .led,.of .spl,.oz .spl{opacity:1}
.of .dfr-f,.oz .dfr-z{opacity:.05!important}
.shut-f .c-f,.shut-z .c-z{display:none}
.fz{position:absolute;inset:0;border-radius:inherit;opacity:0;transition:opacity 1.6s;overflow:hidden;background:radial-gradient(120% 60% at 50% 50%,transparent 35%,#dff4ff8c 100%)}
.fz svg{width:100%;height:100%;display:block}.exp .d-z .fz,.cool .d-f .fz{opacity:1}
.mist{position:absolute;left:30%;top:var(--mt);width:46%;height:16%;border-radius:50%;background:radial-gradient(closest-side,#ffffff59,#ffffff1f 55%,transparent);opacity:0;pointer-events:none}
.mist+.mist{left:22%;width:36%;animation-delay:.7s!important}.mist+.mist+.mist{left:44%;width:34%;animation-delay:1.3s!important}
.of .mist,.oz .mist{animation:mist 3.6s ease-out .3s 2}
@keyframes mist{0%{opacity:0;transform:translateY(-1em) scale(.6)}30%{opacity:.9}100%{opacity:0;transform:translateY(7.5em) scale(1.5)}}
.off .fr{filter:grayscale(1);opacity:.55}
.paused *{animation-play-state:paused!important}
.still *{animation:none!important;transition:none!important}`;
  const CSS = `
:host{display:block}
[hidden]{display:none!important}
ha-card{display:block;position:relative;overflow:hidden;isolation:isolate;border-radius:var(--ha-card-border-radius,12px);border:1px solid rgba(255,255,255,.07);box-shadow:var(--ha-card-box-shadow,none);color:#fff;height:100%;box-sizing:border-box;container-type:inline-size;font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased;background:radial-gradient(70% 80% at 30% 40%,#24303c,transparent 75%),linear-gradient(160deg,#1c212b,#101116)}
ha-card,.stage{--rgb:${ICE};--acc:rgb(var(--rgb));--cold:#a5d8ff;--paint:${PAINTS[0]}}
ha-card.lt{color:#0f172a;border-color:rgba(15,23,42,.1);--acc:color-mix(in srgb,rgb(var(--rgb)) 40%,#000);--cold:#1d4ed8;background:radial-gradient(70% 80% at 30% 40%,#fff,transparent 75%),linear-gradient(160deg,#fbfcfe,#e9eef5)}
.main{display:flex;flex-direction:row-reverse;align-items:center;justify-content:space-between;gap:6px;overflow:hidden;padding:12px 4px 10px 18px}
.pic{position:relative;flex:none;display:grid;place-items:center}
.pic::before{content:"";position:absolute;inset:4% 0 12% 8%;border-radius:50%;background:radial-gradient(closest-side,#a9c4d84d,#7f9db51f 55%,transparent)}.lt .pic::before{background:radial-gradient(closest-side,#fff,#ffffff80 55%,transparent)}
.pic .fr{font-size:clamp(8.8px,2.95cqw,15px)}
.info{min-width:0;flex:1}
.hd{display:flex;flex-direction:column;align-items:flex-start;gap:6px}
.tt{font-size:16px;font-weight:600;line-height:1.25;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.chip{font-size:12px;font-weight:600;padding:3px 10px;border-radius:999px;background:rgba(var(--rgb),.2);color:var(--acc);white-space:nowrap}
.adv{display:none;font-size:12.5px;font-weight:600;line-height:1.3;margin-top:2px;color:var(--acc);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.temps{display:flex;flex-direction:column;gap:10px;margin-top:12px}
.temps strong{display:block;font-size:clamp(34px,10.6cqw,50px);font-weight:700;letter-spacing:-.03em;line-height:1;font-variant-numeric:tabular-nums}
.temps span{font-size:12.5px;opacity:.8}.tz strong{color:var(--cold)}
.sm{font-size:12.5px;line-height:1.45;margin-top:12px;opacity:.8}.sm div:empty{display:none}
.note{margin:0 14px 14px;padding:10px 12px;border-radius:12px;background:rgba(var(--rgb),.16);position:relative}
.note b{display:block;font-size:13.5px;font-weight:600}.note span{display:block;font-size:12.5px;opacity:.9;margin-top:2px}
.f-full .tt{white-space:normal;overflow-wrap:break-word;hyphens:auto;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.s-none .pic,.s-none .temps{display:none}.s-none .main{padding:16px}
${LY.CSS}
.f-row .in,.f-compact .in,.f-tile .in,.f-wide .in{padding:0}
.f-row .main,.f-compact .main,.f-wide .main{flex-direction:row;justify-content:flex-start;gap:10px;height:100%;box-sizing:border-box;padding:0 12px 0 4px;flex:1;min-width:0}
.f-row .note,.f-compact .note,.f-row .sm,.f-compact .sm,.f-row .chip,.f-compact .chip,.f-tile .sm,.f-wide .sm{display:none!important}
.f-row .hd,.f-compact .hd{gap:0}
.f-row .fr{font-size:2.45px}.f-row .pic{width:42px}.f-row .tt{font-size:14px}.f-row .adv{display:block;font-size:12px;margin:0}
.f-row .info{display:flex;align-items:center;gap:10px}.f-row .hd{flex:1;min-width:0}.f-row .hd>*{max-width:100%}
.f-row .temps{flex-direction:row;gap:10px;margin:0;flex:none}.f-row .temps strong{font-size:20px}.f-row .temps span{display:none}.f-row.noted .temps{display:none}
.f-compact .fr,.f-wide .fr{font-size:5.2px}.f-compact .pic,.f-wide .pic{width:88px}.f-compact .tt,.f-wide .tt,.f-tile .tt{font-size:15px}
.f-compact .adv{display:block}.f-compact .hd>*{max-width:100%}
.f-compact .temps,.f-wide .temps,.f-tile .temps{flex-direction:row;gap:16px;margin-top:8px}.f-compact .temps strong{font-size:27px}.f-compact .temps span{display:none}
.f-wide .in{flex-direction:row;align-items:center}.f-wide .hd{flex-direction:row;align-items:center;gap:8px}.f-wide .temps strong{font-size:28px}.f-wide .note{flex:1;margin:0 14px 0 0;min-width:0}
.f-wide.noted .chip{display:none}
.f-tile .main{padding:0 0 0 14px;flex:1;min-height:0}.f-tile .fr{font-size:7.6px}.f-tile .temps{gap:14px}.f-tile .temps strong{font-size:30px}
.f-tile .note{position:absolute;left:10px;right:10px;bottom:8px;margin:0;padding:7px 10px;background:color-mix(in srgb,rgb(var(--rgb)) 22%,#14181f)}.f-tile.lt .note{background:color-mix(in srgb,rgb(var(--rgb)) 22%,#fff)}.f-tile .note span{display:none}.f-tile.noted .main{padding-bottom:34px}.f-tile.noted .fr{font-size:6.200px}
@container (max-width:250px){.f-row .temps .tz,.f-compact .temps .tz{display:none}}
@container (min-width:560px){.f-full .main{padding:18px 5% 14px 32px}.f-full .tt{font-size:20px}.f-full .temps{flex-direction:row;gap:34px;margin-top:20px}.f-full .temps strong{font-size:60px}.f-full .sm{font-size:14px}}
${ART_CSS}`;
  const VIEW_CSS = `.stage{display:grid;place-items:center;overflow:hidden;-webkit-mask:linear-gradient(#000 92%,transparent);mask:linear-gradient(#000 92%,transparent)}.stage .fr{font-size:clamp(11px,3.6vw,17px)}${ART_CSS}`;
  const CTL_CSS = ".frc{display:grid;gap:4px}.frc .r{display:flex;align-items:center;gap:10px;min-height:52px}.frc .r>span{flex:1;font-size:15px}.frc output{font-size:20px;font-weight:700;min-width:62px;text-align:center;font-variant-numeric:tabular-nums}" +
    ".frc button{all:unset;box-sizing:border-box;cursor:pointer;width:46px;height:44px;border-radius:14px;background:color-mix(in srgb,currentColor 11%,transparent);font-size:20px;font-weight:600;text-align:center;line-height:44px;transition:background .2s}.frc button:focus-visible{outline:2px solid currentColor;outline-offset:2px}.frc button:hover{background:color-mix(in srgb,currentColor 18%,transparent)}.frc button:disabled{opacity:.35;cursor:default}" +
    ".frc .sw{position:relative;width:54px;height:32px;border-radius:99px;margin:6px 0}.frc .sw::after{content:\"\";position:absolute;left:4px;top:4px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 1px 3px #0006;transition:transform .2s}.frc .sw[aria-checked=true]{background:#0284c7}.frc .sw[aria-checked=true]::after{transform:translateX(22px)}.frc p{margin:4px 0 0;font-size:13.5px}";

  class FridgeWowCard extends HTMLElement {
    static getConfigElement() { return document.createElement("fridge-wow-editor"); }

    /* A device with a freezer or a fridge in its entities, and something to tell about it. */
    static getStubConfig(h) {
      const hit = Object.values(h?.entities || {}).find((e) => e.device_id && /^(climate|sensor|binary_sensor)\./.test(e.entity_id || "") && /fridge|freezer|refrigerat|nevera|frigor|congelad|k(ü|ue)hlschrank|koelkast/i.test(`${e.entity_id} ${e.translation_key || ""}`) && h.states[e.entity_id]);
      return { entity: hit?.entity_id || "" };
    }

    setConfig(c) {
      this._config = { theme: "auto", ...(c || {}) };
      this._config.animations = WS.anim(this, c || {}); // card > device > home > default
      this._found = null; this._key = null; this._useAt = 0;
      this._build();
      if (this._hass) this._update();
    }
    set hass(h) {
      WS.hass(h);
      this._hass = h;
      if (this._card) this._update();
    }
    getCardSize() { return LY.ROWS[this._config?.layout] || 5; }
    getGridOptions() { return LY.grid(this._config); }
    connectedCallback() {
      this._io = new IntersectionObserver((en) => { this._visible = en[0].isIntersecting; this._pause(); if (this._visible) this._usage(); });
      this._io.observe(this);
      this._onVis = () => this._pause();
      document.addEventListener("visibilitychange", this._onVis);
      // The price of the home may arrive, or change, after the card.
      let px = JSON.stringify(WS.home?.price);
      this._offWS = WS.on(() => { const p = JSON.stringify(WS.home?.price); if (p !== px) { px = p; this._useAt = 0; this._usage(); } });
      this._tick = setInterval(() => { if (this._visible && !document.hidden) { this._update(); this._usage(); } }, MIN / 2); // how long the door has been open
    }
    disconnectedCallback() {
      this._io?.disconnect();
      document.removeEventListener("visibilitychange", this._onVis);
      clearInterval(this._tick);
      this._offWS?.();
      clearTimeout(this._shutT);
      if (this._ctl) this._ctl.flush();
    }
    _pause() { this._card?.classList.toggle("paused", !this._visible || document.hidden); }
    get _lg() { return WI.lang(this._hass, this._config); }
    _t(k, v) { return T(this._lg, k, v); }
    _nf(v, d = 0) { return new Intl.NumberFormat(WI.fmtLang(this._hass, this._config), { maximumFractionDigits: d }).format(v); }
    _deg(v) { return v === null || v === undefined ? "—" : `${this._nf(v, 1).replace("-", "−")}°`; }

    /* The fridge now: its device's entities, with the ones chosen in the editor in front. */
    _model() {
      const h = this._hass, c = this._config, id = c.entity;
      if (!h || !id || !h.states[id]) return null;
      const ents = h.entities || {}, n = Object.keys(h.states).length;
      if (this._found?.ents !== ents || this._found.n !== n) {
        const dev = ents[id]?.device_id;
        const ids = dev ? Object.values(ents).filter((e) => e.device_id === dev && e.entity_id && !e.disabled_by && h.states[e.entity_id]).map((e) => e.entity_id).sort() : [id];
        this._found = { ents, n, r: roles(h, ids), d: h.devices?.[dev] };
      }
      const { r, d } = this._found, S = (x) => (x ? h.states[x] : null), polled = (x) => POLLED.includes(ents[x]?.platform);
      const own = (x) => (x && h.states[x] ? x : null);
      const doors = [];
      if (own(c.door_entity)) doors.push([c.door_entity, false]);
      if (own(c.freezer_door_entity)) doors.push([c.freezer_door_entity, true]);
      // The appliance's own door covers the ones that have no sensor of their own.
      if (!doors.length) doors.push(...r.doors);
      const model = modelOf(c, d), one = doors.length === 1, isOn = ([x]) => S(x)?.state === "on";
      const open = doors.filter(isOn), z = open.some((x) => x[1]), f = open.some((x) => !x[1]);
      const temp = (mine, sensor, set) => {
        const x = own(mine) || (sensor && !gone(S(sensor)) ? sensor : null) || set || sensor, st = S(x);
        if (!st) return { v: null };
        const at = st.attributes || {}, clim = x.startsWith("climate.");
        return { id: x, v: gone(st) ? null : num(clim ? at.temperature ?? at.current_temperature : st.state), real: x === mine || (x === sensor && !polled(x)), u: at.unit_of_measurement || h.config?.unit_system?.temperature || "°C" };
      };
      const tf = temp(c.temperature_entity, r.fT, r.fSet), tz = temp(c.freezer_temperature_entity, r.zT, r.zSet);
      const all = [id, tf.id, tz.id, ...doors.map((x) => x[0])].filter(Boolean);
      const power = own(c.power_entity) || r.power, energy = own(c.energy_entity) || r.energy;
      const modes = MODES.map(([k]) => [k, r.modes[k]]).filter(([, x]) => x && !gone(S(x)));
      return {
        r, model, doors, open: open.length > 0, since: open.length ? Math.min(...open.map(([x]) => Date.parse(S(x).last_changed) || Date.now())) : 0,
        // One sensor for the whole side by side does not say which door it was: both open.
        of: f || (z && one && !doors[0][1]), oz: z || (f && one && model === "side" && !own(c.door_entity)),
        live: doors.length > 0 && doors.every(([x]) => !polled(x)), tf, tz, modes, on: Object.fromEntries(modes.map(([k, x]) => [k, S(x).state === "on"])),
        off: all.every((x) => gone(S(x))), heard: Math.max(...all.map((x) => Date.parse(S(x)?.last_changed) || 0)),
        power, energy, watts: pw(S(power)), name: d?.name_by_user || d?.name || "", S,
        ids: [...new Set([...all, r.fSet, r.zSet, power, ...modes.map((x) => x[1])].filter(Boolean))],
      };
    }

    /* Energy in kWh for each hour, from the meter or, without one, the mean power. */
    _hours(m, t0, t1) { return WC.hours(this._hass, m.energy, m.power, t0, t1); }

    /* «0.9 kWh · €0.07 today». */
    _today({ today, cost }) {
      if (today === undefined) return "";
      const e = `${this._nf(today, 1)} kWh`;
      // energy and money stay on the same line
      return this._t("today", { e: (cost >= 0.005 ? `${e} · ${WC.fmt(this._hass, this._config, this._lg).money(cost)}` : e).replace(/ /g, "\u00a0") });
    }

    /* Every ten minutes: today's energy, what it cost, how it compares with the same hours of the last days, and thermometers that stay too warm. */
    async _usage() {
      const m = this._visible && this._card && Date.now() - (this._useAt || 0) > 10 * MIN ? this._model() : null;
      if (!m) return;
      const now = Date.now(), d0 = SHV.day(now), hr = Math.floor((now - d0) / HR);
      this._useAt = now;
      const turn = (this._turn = (this._turn || 0) + 1);
      const warm = [[m.tf, 8, "fridge"], [m.tz, -12, "freezer"]].filter(([x]) => x.real && x.v !== null);
      const out = { hot: [] };
      try {
        if (m.energy || m.power) {
          const days = new Map(), today = [];
          for (const x of await this._hours(m, d0 - 14 * DAY, now)) {
            const d = SHV.day(x.t);
            if ((x.t - d) / HR >= hr) continue; // the same hours of every day
            const o = days.get(d) || { e: 0, n: 0 };
            o.e += x.e; o.n++; days.set(d, o);
            if (d === d0) today.push(x);
          }
          const td = days.get(d0);
          days.delete(d0);
          if (td || hr === 0) {
            const a = d0 + hr * HR; // the hour still running, at the power of now
            if (m.watts > 0 && now > a) today.push({ a, b: now, e: ((m.watts / 1e3) * (now - a)) / HR });
            const R = WC.sum(today, await WC.price(this._hass, this._config, d0, now));
            out.today = R.e; out.cost = R.cost;
          }
          const past = [...days.values()].filter((x) => x.n >= hr * 0.8).map((x) => x.e).sort((a, b) => a - b), usual = past[past.length >> 1];
          if (td && hr >= 6 && past.length >= 5 && usual > 0.1 && td.e / usual >= 1.35) out.more = td.e / usual - 1;
        }
        if (warm.length) {
          const H = await SHV.hist(this._hass, warm.map(([x]) => x.id), now - HR, now);
          for (const [x, lim, name] of warm) {
            const L = /F/.test(x.u) ? lim * 1.8 + 32 : lim, pts = (H[x.id] || []).filter((p) => p.v !== null);
            if (x.v > L && pts.length && pts[0].t <= now - 50 * MIN && pts.every((p) => p.v > L)) out.hot.push({ name, id: x.id, l: L });
          }
        }
      } catch (e) { return; /* no history right now: it is asked again in ten minutes */ }
      if (turn !== this._turn) return; // asked again meanwhile
      this._use = out; this._key = null;
      this._update();
    }

    _build() {
      if (this._card) return;
      const root = this.attachShadow({ mode: "open" });
      el("style", null, root, CSS);
      const card = el("ha-card", null, root), inner = el("div", "in", card), main = el("div", "main", inner);
      const pic = el("div", "pic", main), info = el("div", "info", main), hd = el("div", "hd", info);
      const e = { pic, hd, tt: el("div", "tt", hd), chip: el("div", "chip", hd), adv: el("div", "adv", hd) };
      e.temps = el("div", "temps", info);
      for (const k of ["f", "z"]) { const x = el("div", `t${k}`, e.temps); e[k] = { box: x, v: el("strong", null, x), l: el("span", null, x) }; }
      e.sm = el("div", "sm", info); e.kind = el("div", null, e.sm); e.use = el("div", null, e.sm);
      e.note = el("div", "note", inner);
      e.note.setAttribute("role", "status");
      e.nb = el("b", null, e.note); e.ns = el("span", null, e.note);
      this._card = card; this._e = e;
      SHV.bind(this, card);
      this._visible = true;
    }

    _update() {
      const h = this._hass, c = this._config;
      if (!h || !this._card) return;
      const m = this._model(), late = m && (m.open || m.off) ? Math.floor(Date.now() / (MIN / 2)) : 0;
      const key = [this._lg, isDark(h, c), c.animations, m?.model, m?.name, h.locale?.time_format, late, ...(m ? m.ids : []).map((id) => { const s = h.states[id]; return `${s?.state}/${s?.last_changed}/${s?.attributes?.temperature ?? ""}`; })].join("|");
      if (key === this._key) return;
      this._key = key;
      this._render(m);
      if (m && !this._useAt) this._usage();
    }

    _render(m) {
      const h = this._hass, c = this._config, card = this._card, E = this._e, t = (k, v) => this._t(k, v), L = LY.of(c), dark = isDark(h, c), fl = WI.fmtLang(h, c);
      E.note.hidden = true;
      if (!m) {
        E.tt.textContent = c.entity ? t("not_found", { id: c.entity }) : t("none_t");
        E.chip.hidden = true; E.adv.textContent = E.kind.textContent = c.entity ? "" : t("none_s"); E.use.textContent = "";
        card.className = `s-none f-${L === "row" ? "row" : "full"}${dark ? "" : " lt"}`;
        this._look = null;
        return;
      }
      if (this._modelNow !== m.model) { // another model: its drawing takes the place of the one there was
        this._modelNow = m.model;
        this._a = art(m.model);
        E.pic.replaceChildren(this._a.root);
        if (this._pic) { this._pic.a = art(m.model); this._pic.stage.replaceChildren(this._pic.a.root); }
      }
      E.tt.textContent = c.name || m.name || t("title");
      const open = m.open ? Date.now() - m.since : 0, long = m.open && open >= (num(c.door_minutes) ?? 3) * MIN, use = this._use || {};
      const hot = (use.hot || []).find((x) => m[x.name === "fridge" ? "tf" : "tz"].v > x.l), since = (k) => WI.time(Date.parse(m.S(m.r.modes[k]).last_changed), fl);
      let chip = "", note = null, adv = t("ok"), rgb = ICE;
      if (m.off) { rgb = GREY; chip = t("unavailable"); adv = chip; note = { b: t("off_t"), s: m.heard ? t("off_s", { a: WI.ago(Date.now() - m.heard, this._lg) }) : "" }; }
      else if (long) { rgb = ORANGE; chip = t("open"); note = { b: t("open_for", { d: WI.dur(open, this._lg) }), s: t("shut") }; adv = note.b; }
      else if (hot) { rgb = ORANGE; note = { b: t("hot", { n: t(hot.name), v: this._deg(m[hot.name === "fridge" ? "tf" : "tz"].v) }), s: t("hot_s", { l: this._deg(hot.l) }) }; adv = note.b; }
      else if (m.open) { chip = adv = t("open"); }
      else if (use.more) { rgb = AMBER; note = { b: t("more", { p: `${this._nf(use.more * 100)} %` }), s: t("more_s") }; adv = note.b; }
      else if (m.on.exp || m.on.cool) { const k = m.on.exp ? "exp" : "cool"; chip = adv = t(k); note = { b: t(k), s: t("running", { t: since(k) }) }; }
      E.chip.hidden = !chip; E.chip.textContent = chip;
      E.adv.textContent = E.adv.title = adv;
      E.note.hidden = !note;
      if (note) { E.nb.textContent = note.b; E.ns.textContent = note.s; E.ns.hidden = !note.s; }
      for (const [k, x, l] of [["f", m.tf, "fridge"], ["z", m.tz, "freezer"]]) { E[k].box.hidden = !x.id; E[k].v.textContent = this._deg(x.v); E[k].l.textContent = t(l); }
      const known = [m.tf, m.tz].filter((x) => x.v !== null);
      E.kind.textContent = m.off || !known.length ? "" : t(known.every((x) => x.real) ? "measured" : known.some((x) => x.real) ? (m.tf.real ? "fridge" : "freezer") : "set");
      if (known.some((x) => x.real) && !known.every((x) => x.real)) E.kind.textContent += `: ${t("measured").toLowerCase()}`;
      E.use.textContent = m.off ? "" : [m.watts !== null && t("now_w", { w: `${this._nf(m.watts)} W` }), this._today(use)].filter(Boolean).join(" · ");
      this._look = { m, rgb, dark, chip, adv };
      // Behind a closed door there is nothing to draw: the inside goes once it has closed.
      this._draw(card, this._a, `f-${L}${note ? " noted" : ""}`);
      if (this._pic?.host.isConnected) this._draw(this._pic.stage, this._pic.a, "stage");
      clearTimeout(this._shutT);
      this._shutT = setTimeout(() => { for (const x of [this._card, this._pic?.stage]) if (x && this._look) for (const k of ["f", "z"]) x.classList.toggle(`shut-${k}`, !this._look.m[`o${k}`]); }, 1300);
      this._pause();
      this._ctl?.set(m);
      this._sheetView?.refresh();
    }

    /* The fridge as it is now: on the card, and on top of its full view. */
    _draw(host, A, cls) {
      const { m, rgb, dark } = this._look, c = this._config;
      const was = ["f", "z"].filter((k) => !m[`o${k}`] && (host.classList.contains(`shut-${k}`) || !host.dataset.drawn));
      const next = [cls, m.off && "off", m.on.exp && "exp", m.on.cool && "cool", !dark && "lt", (c.animations === false || reduceMotion()) && "still", ...was.map((k) => `shut-${k}`)].filter(Boolean);
      const opening = ["f", "z"].filter((k) => m[`o${k}`]);
      // The inside has to be there, with its door closed, before the door can swing.
      const kept = opening.filter((k) => host.classList.contains(`o${k}`)), fresh = opening.filter((k) => !kept.includes(k));
      host.className = [...next, ...kept.map((k) => `o${k}`)].join(" ");
      if (fresh.length) { void host.offsetWidth; fresh.forEach((k) => host.classList.add(`o${k}`)); }
      host.dataset.drawn = "1";
      host.style.setProperty("--rgb", rgb);
      if (paint(c.color)) host.style.setProperty("--paint", paint(c.color)); else host.style.removeProperty("--paint");
      A.lcd.f.textContent = m.off ? "" : this._deg(m.tf.v); A.lcd.z.textContent = m.off ? "" : this._deg(m.tz.v);
      if (A.disp) A.disp.hidden = c.dispenser === false;
    }
    _art() {
      const host = el("div"), root = host.attachShadow({ mode: "open" });
      host.style.cssText = "width:100%";
      el("style", null, root, `[hidden]{display:none!important}${VIEW_CSS}.stage{--paint:${PAINTS[0]}}`);
      const stage = el("div", "stage", root), a = art(this._modelNow);
      stage.append(a.root);
      this._pic = { host, stage, a };
      if (this._look) this._draw(stage, a, "stage");
      return host;
    }

    _sheet() {
      const h = this._hass, c = this._config, E = this._e, m = this._model(), l = this._look, use = this._use || {};
      return {
        name: E.tt.textContent, sub: l?.adv || "", rgb: l?.rgb || GREY, light: !isDark(h, c), big: m ? this._deg(m.tf.id ? m.tf.v : m.tz.v) : "—", unit: "",
        chips: m ? [m.tz.id && m.tf.id && [`${this._t("freezer")} ${this._deg(m.tz.v)}`, "", BLUE], m.watts !== null && [this._t("now_w", { w: `${this._nf(m.watts)} W` }), "c"], use.today !== undefined && [this._today(use), "c"]] : [],
        ranges: ["24h", "7d", "30d"], range: "24h", entity: c.entity, art: m ? () => this._art() : null, build: (k, t0, t1) => this._sheetBuild(k, t0, t1),
      };
    }

    async _sheetBuild(k, t0, t1) {
      const h = this._hass, lg = this._lg, fl = WI.fmtLang(h, this._config), t = (x, v) => this._t(x, v), m = this._model();
      if (!m) return [SHV.empty(lg)];
      const temps = [[m.tf, "fridge", ICE], [m.tz, "freezer", BLUE]].filter(([x]) => x.id);
      const doors = m.doors.map((x) => x[0]), tIds = temps.map(([x]) => x.id).filter((x) => !x.startsWith("climate."));
      const [H, all] = await Promise.all([SHV.hist(h, [...doors, ...tIds], t0, t1), this._hours(m, 2 * t0 - t1, t1).catch(() => [])]), hours = all.filter((x) => x.t >= t0), old = all.filter((x) => x.t < t0);
      const day = (x, o) => new Date(x).toLocaleDateString(fl, o);
      // Each time a door opened, and for how long.
      const segs = [];
      for (const [id, z] of m.doors) (H[id] || []).forEach((p, i, l) => {
        if (p.s !== "on" || l[i - 1]?.s === "on") return;
        const j = l.findIndex((q, n) => n > i && q.s !== "on"), a = Math.max(p.t, t0), b = j < 0 ? t1 : l[j].t;
        if (b > a) segs.push({ a, b, z, id });
      });
      segs.sort((x, y) => x.a - y.a);
      const byHour = Array(24).fill(0);
      segs.forEach((s) => byHour[new Date(s.a).getHours()]++);
      const F = WC.fmt(h, this._config, lg), price = await WC.price(h, this._config, t0, t1), R = WC.sum(hours, price), sumE = (l) => l.reduce((x, y) => x + y.e, 0);
      let ins = "";
      if (m.live) ins += segs.length > 1 ? t("r_open", { n: segs.length, h: WI.hour(byHour.indexOf(Math.max(...byHour)), fl) }) : t(segs.length ? "r_open1" : "r_open0");
      if (hours.length) ins += `${t("r_use", { e: F.kwh(R.e) })}${R.cost !== null ? t("r_cost", { c: F.money(R.cost) }) : ""}. `;
      if (temps.length > 1) ins += t("r_temp", { f: this._deg(m.tf.v), z: this._deg(m.tz.v) });
      else if (temps.length) ins += t("r_temp1", { f: this._deg(temps[0][0].v) });
      if (doors.length && !m.live) ins += t("r_poll");
      const out = [ins ? SHV.ins(ins.trim()) : SHV.empty(lg)];
      const ctl = this._controls(m);
      if (ctl) out.push(SHV.box(t("r_ctl"), ctl));
      const days = [];
      for (let d = SHV.day(t0); d <= t1; d = SHV.day(d + 1.5 * DAY)) days.push(d);
      const label = (d) => day(d, k === "7d" ? { weekday: "short" } : { day: "numeric" }), long = (d) => day(d, { weekday: "long", day: "numeric", month: "short" });
      const n = days.length - 1, open = segs.reduce((x, s) => x + s.b - s.a, 0), real = temps.filter(([x]) => x.real).map(([x, name]) => {
        const l = (H[x.id] || []).map((p, i, a) => ({ v: p.v, a: Math.max(p.t, t0), b: a[i + 1]?.t ?? t1 })).filter((p) => p.v !== null && p.b > p.a), ms = l.reduce((q, p) => q + p.b - p.a, 0);
        return ms ? { l: t("s_avg", { x: t(name) }), v: this._deg(l.reduce((q, p) => q + p.v * (p.b - p.a), 0) / ms), s: `${this._deg(Math.min(...l.map((p) => p.v)))} … ${this._deg(Math.max(...l.map((p) => p.v)))}`, c: name === "fridge" ? ICE : BLUE } : null;
      });
      const figures = [
        // compared with as many hours of the period before, only when all of it was recorded
        ...(hours.length ? F.stats(R, { days: hours.length / 24, prev: old.length >= hours.length * 0.95 ? (sumE(old) * hours.length) / old.length : null }) : []),
        m.live ? { l: t("s_n"), v: this._nf(segs.length), s: k === "24h" ? "" : t("s_nd", { n: this._nf(segs.length / n, 1) }), c: ICE } : null,
        m.live && segs.length ? { l: t("s_open"), v: open < MIN ? `${Math.round(open / 1e3)} s` : WI.dur(open, lg), c: ORANGE } : null, ...real,
      ].filter(Boolean);
      if (figures.length) out.push(SHV.box(t("r_sum"), SHV.stats(figures)));
      // What it used and what it cost: each hour or day in the colours of the tariff's periods.
      if (hours.length) {
        const cat = (l, name, list) => { const r = WC.sum(list, price); return { l, v: r.e, rgb: GREEN, parts: F.parts(r), tip: `${name} · ${F.tip(r)}` }; };
        const cats = k === "24h" ? hours.map((x) => cat(new Date(x.t).getHours() % 6 ? "" : WI.hour(x.t, fl), WI.time(x.t, fl), [x])) : days.map((d) => cat(label(d), long(d), hours.filter((x) => SHV.day(x.t) === d)));
        out.push(SHV.box(t("r_kwh"), SHV.bars({ cats, fmt: (v) => this._nf(v, 2), ...(k === "24h" ? {} : { avg: R.e / (hours.length / 24) }) }), F.leg(R)));
        out.push(F.box(R) || (price ? null : F.hint("no_price")));
      } else out.push(F.hint("no_meter"));
      if (m.live && segs.length) {
        const top = Math.max(...byHour);
        out.push(k === "24h"
          ? SHV.box(t("r_hours"), SHV.bars({ cats: byHour.map((v, i) => ({ l: i % 6 ? "" : WI.hour(i, fl), v, rgb: v === top ? ORANGE : ICE, tip: `${WI.hour(i, fl)} · ${t("times", { n: v })}` })), fmt: (v) => this._nf(v) }))
          : SHV.box(t("r_days"), SHV.bars({ cats: days.map((d) => { const n = segs.filter((s) => SHV.day(s.a) === d).length; return { l: label(d), v: n, rgb: ICE, tip: `${long(d)} · ${t("times", { n })}` }; }), fmt: (v) => this._nf(v) })));
      }
      if (segs.length) {
        const when = (s) => `${k === "24h" ? "" : `${day(s.a, { weekday: "short", day: "numeric" })} · `}${WI.time(s.a, fl)}`, dur = (s) => (s.b - s.a < MIN ? `${Math.max(1, Math.round((s.b - s.a) / 1e3))} s` : WI.dur(s.b - s.a, lg)), limit = (num(this._config.door_minutes) ?? 3) * MIN;
        out.push(SHV.box(t("r_long"), SHV.list(segs.slice().sort((x, y) => y.b - y.a - (x.b - x.a)).slice(0, 5).map((s) => ({ b: when(s), s: m.doors.length > 1 ? t(s.z ? "freezer" : "fridge") : t("door"), v: dur(s), c: s.b - s.a >= limit ? ORANGE : ICE })))));
      }
      // The two temperatures are far apart: a chart for each. The last reading holds until now.
      for (const [x, name, rgb] of temps) {
        const pts = (H[x.id] || []).filter((p) => p.v !== null).map((p) => [Math.max(p.t, t0), p.v]);
        if (!pts.length) continue;
        pts.push([t1, pts.at(-1)[1]]);
        const v = pts.map((p) => p[1]);
        out.push(SHV.box(`${t(name)} · ${t(x.real ? "measured" : "set").toLowerCase()}`, SHV.line({ t0, t1, h: 150, min: Math.min(...v) - 2, max: Math.max(...v) + 2, fmt: (y) => this._deg(y), series: [{ pts, rgb, area: true, step: !x.real }] })));
      }
      return out.filter(Boolean);
    }

    /* The temperatures and the modes. Several taps on a temperature are sent as one change; what was asked
     * for stays on screen until the fridge says it, or goes back if it could not be done. */
    _controls(m) {
      const t = (k, v) => this._t(k, v), wrap = el("div", "frc"), sets = [], timers = new Set();
      el("style", null, wrap, CTL_CSS);
      const fail = document.createElement("p");
      fail.setAttribute("role", "status");
      const call = async (d, s, data, undo) => { fail.textContent = ""; try { await this._hass.callService(d, s, data); } catch (e) { fail.textContent = t("failed"); undo(); } };
      for (const [id, name] of [[m.r.fSet, "fridge"], [m.r.zSet, "freezer"]]) {
        if (!id || gone(this._hass.states[id])) continue;
        const clim = id.startsWith("climate."), row = el("div", "r", wrap), label = t(name);
        const read = () => { const s = this._hass.states[id], a = s?.attributes || {}; return clim ? { v: num(a.temperature), lo: num(a.min_temp), hi: num(a.max_temp), st: num(a.target_temp_step) || 1 } : { v: num(s?.state), lo: num(a.min), hi: num(a.max), st: num(a.step) || 1 }; };
        if (read().v === null) { row.remove(); continue; }
        el("span", null, row, label);
        const btn = (txt, k) => { const b = el("button", null, null, txt); b.type = "button"; b.setAttribute("aria-label", t(k, { n: label })); return b; };
        const less = btn("−", "c_dec"), val = document.createElement("output"), more = btn("+", "c_inc");
        val.setAttribute("aria-live", "polite");
        row.append(less, val, more);
        let want = null, job = null, back = null;
        const show = () => { const q = read(); if (want !== null && q.v === want && !job) want = null; const v = want ?? q.v; val.textContent = this._deg(v); less.disabled = q.lo !== null && v <= q.lo; more.disabled = q.hi !== null && v >= q.hi; };
        const send = () => {
          if (!job) return;
          clearTimeout(job.id); timers.delete(send); job = null;
          const v = want;
          call(clim ? "climate" : "number", clim ? "set_temperature" : "set_value", clim ? { entity_id: id, temperature: v } : { entity_id: id, value: v }, () => { want = null; show(); });
          clearTimeout(back); back = setTimeout(() => { want = null; show(); }, 20e3);
        };
        const step = (d) => { const q = read(); want = clamp((want ?? q.v) + d * q.st, q.lo ?? -Infinity, q.hi ?? Infinity); if (job) clearTimeout(job.id); job = { id: setTimeout(send, 900) }; timers.add(send); show(); };
        less.addEventListener("click", () => step(-1)); more.addEventListener("click", () => step(1));
        sets.push(show); show();
      }
      for (const [k, id] of m.modes) {
        const row = el("div", "r", wrap), lab = el("span", null, row, t(k)), b = el("button", "sw", row);
        lab.id = `m-${k}`; b.type = "button"; b.setAttribute("role", "switch"); b.setAttribute("aria-labelledby", lab.id);
        let want = null, back = null;
        const show = () => { const on = this._hass.states[id]?.state === "on"; if (want === on) want = null; b.setAttribute("aria-checked", String(want ?? on)); };
        b.addEventListener("click", () => {
          want = b.getAttribute("aria-checked") !== "true"; b.setAttribute("aria-checked", String(want));
          call("switch", want ? "turn_on" : "turn_off", { entity_id: id }, () => { want = null; show(); });
          clearTimeout(back); back = setTimeout(() => { want = null; show(); }, 20e3);
        });
        sets.push(show); show();
      }
      if (!sets.length) return null;
      this._ctl?.flush();
      this._ctl = { set: () => sets.forEach((f) => f()), flush: () => [...timers].forEach((f) => f()) };
      wrap.append(fail);
      return wrap;
    }
  }

  /* ---------- editor ---------- */
  const ED_DEF = { theme: "auto", language: "auto", layout: "auto", dispenser: true };
  const edSchema = (lg, side) => {
    const sel = (o) => ({ select: { mode: "dropdown", options: o.map(([value, label]) => ({ value, label })) } }), ent = (domain, device_class) => ({ entity: { filter: { domain, device_class } } });
    return [
      { name: "entity", required: true, selector: { entity: { filter: { domain: ["climate", "sensor", "binary_sensor", "switch", "number"] } } } },
      { name: "name", selector: { text: {} } },
      ...(side ? [{ name: "dispenser", selector: { boolean: {} } }] : []),
      { name: "door_entity", selector: ent("binary_sensor", ["door", "opening", "window"]) },
      { name: "freezer_door_entity", selector: ent("binary_sensor", ["door", "opening", "window"]) },
      { name: "door_minutes", selector: { number: { min: 1, max: 60, step: 1, mode: "box" } } },
      { name: "temperature_entity", selector: ent("sensor", "temperature") },
      { name: "freezer_temperature_entity", selector: ent("sensor", "temperature") },
      { name: "power_entity", selector: ent("sensor", "power") },
      { name: "energy_entity", selector: ent("sensor", "energy") },
      { name: "layout", selector: sel(LY.opts(lg)) },
      { name: "tap_action", selector: SHV.tapSel(lg) },
      { name: "theme", selector: sel([["auto", T(lg, "o_auto_theme")], ["light", T(lg, "o_light")], ["dark", T(lg, "o_dark")]]) },
      { name: "animations", selector: WS.animSel(lg) },
      { name: "language", selector: sel([["auto", T(lg, "o_auto_lang")], ...WI.LANGS.map((l) => [l, WI.NAMES[l]])]) },
    ];
  };

  /* The model and its colour, chosen by eye: every model drawn in the colour picked, and the colours as dots. */
  const LOOK_CSS = `:host{display:block;margin:4px 0 20px;color:var(--primary-text-color)}h4{display:flex;justify-content:space-between;align-items:center;margin:0 0 8px;font-size:14px;font-weight:500;min-height:32px}
button,.any{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent}button:focus-visible,.any:focus-within{outline:2px solid var(--primary-color,#03a9f4);outline-offset:3px}
.auto{font-size:13px;padding:6px 12px;border-radius:99px;border:1px solid var(--divider-color,#8884)}.auto[aria-pressed=true]{background:color-mix(in srgb,var(--primary-color,#03a9f4) 22%,transparent);border-color:var(--primary-color,#03a9f4)}
.kinds{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:16px}.kind{padding:8px 4px 10px;border-radius:14px;text-align:center;background:linear-gradient(#2a323d,#12151b);color:#fff;border:2px solid transparent;overflow:hidden}.kind[aria-pressed=true]{border-color:var(--primary-color,#03a9f4)}
.kind b,.kind small{display:block;font-size:13px;font-weight:600;line-height:1.3}.kind small{font-size:11.5px;font-weight:400;opacity:.8}
.dots{display:grid;grid-template-columns:repeat(9,minmax(0,40px));justify-content:space-between;gap:6px}.dot{position:relative;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 32% 26%,rgba(255,255,255,.65),transparent 42%),var(--c);box-shadow:inset 0 0 0 1px rgba(128,128,128,.4),inset 0 -6px 10px rgba(0,0,0,.25)}
.on{box-shadow:0 0 0 3px var(--card-background-color,#1c1c1c),0 0 0 5px var(--primary-color,#03a9f4)}.any{background:conic-gradient(#f43f5e,#f59e0b,#84cc16,#06b6d4,#6366f1,#d946ef,#f43f5e)}.any.on{background:var(--c)}.any input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}`;
  const devOf = (h, c) => h.devices?.[h.entities?.[c.entity]?.device_id];
  class FridgeWowLook extends HTMLElement {
    set(h, c, emit) {
      const lg = WI.lang(h, c), t = (k) => T(lg, k), col = paint(c.color).toLowerCase(), cur = modelOf(c, devOf(h, c)), key = [lg, c.model, col, cur].join();
      this._emit = emit;
      if (key === this._key) return;
      this._key = key;
      if (!this.shadowRoot) this._build();
      const names = t("e_colors").split("|"), i = col ? PAINTS.indexOf(col) : 0;
      this._h[0].textContent = t("e_model"); this._h[1].textContent = t("e_paint"); this._auto.textContent = t("e_auto");
      this._auto.setAttribute("aria-pressed", !KIND.includes(c.model));
      for (const [k, x] of Object.entries(this._kinds)) {
        [x.b.textContent, x.s.textContent] = t(`e_${k}`).split("|");
        x.el.setAttribute("aria-pressed", k === cur);
        x.stage.style.setProperty("--paint", col || PAINTS[0]);
      }
      this._dots.forEach((d, n) => { d.setAttribute("aria-label", names[n]); d.title = names[n]; d.setAttribute("aria-pressed", n === i); d.classList.toggle("on", n === i); });
      this._any.title = names[8]; this._any.firstChild.setAttribute("aria-label", names[8]);
      this._any.classList.toggle("on", i < 0); this._any.style.setProperty("--c", col);
      if (/^#[0-9a-f]{6}$/.test(col)) this._any.firstChild.value = col;
    }
    _build() {
      const r = this.attachShadow({ mode: "open" }), btn = (cls, p, fn) => { const b = el("button", cls, p); b.type = "button"; b.addEventListener("click", fn); return b; };
      el("style", null, r, LOOK_CSS);
      const h1 = el("h4", null, r), n1 = el("span", null, h1), kinds = el("div", "kinds", r);
      this._auto = btn("auto", h1, () => this._emit({ model: undefined }));
      this._kinds = Object.fromEntries(KIND.map((k) => {
        const e = btn("kind", kinds, () => this._emit({ model: k })), root = el("div", null, e).attachShadow({ mode: "open" });
        el("style", null, root, `${VIEW_CSS}.stage .fr{font-size:5.4px}`);
        const stage = el("div", "stage still", root);
        stage.append(art(k, false).root);
        return [k, { el: e, stage, b: el("b", null, e), s: el("small", null, e) }];
      }));
      const h2 = el("h4", null, r), dots = el("div", "dots", r);
      this._h = [n1, el("span", null, h2)];
      this._dots = PAINTS.map((c, i) => { const b = btn("dot", dots, () => this._emit({ color: i ? c : undefined })); b.style.setProperty("--c", c); return b; });
      this._any = el("label", "dot any", dots);
      const inp = el("input", null, this._any);
      inp.type = "color";
      inp.addEventListener("input", () => { clearTimeout(this._t); this._t = setTimeout(() => this._emit({ color: inp.value }), 60); });
    }
  }

  class FridgeWowEditor extends HTMLElement {
    setConfig(c) { this._config = { ...c }; this._render(); }
    set hass(h) { this._hass = h; this._render(); }
    _emit(v) {
      for (const k of Object.keys(v)) { const x = v[k]; if (x === "" || x == null || ED_DEF[k] === x) delete v[k]; }
      this._config = v;
      this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: WS.edOut(v) }, bubbles: true, composed: true }));
    }
    async _render() {
      if (!this._hass || !this._config) return;
      const lg = WI.lang(this._hass, this._config), lang = () => WI.lang(this._hass, this._config);
      if (!customElements.get("ha-form") && !this._loading) {
        this._loading = true;
        try { const h = await window.loadCardHelpers?.(); const e = await h?.createCardElement({ type: "entities", entities: [] }); await e?.constructor?.getConfigElement?.(); } catch (e) { /* card helpers not available */ }
      }
      if (!this._form) {
        this._form = document.createElement("ha-form");
        this._form.computeLabel = (s) => (s.name === "layout" ? LY.label(lang()) : T(lang(), `l_${s.name}`));
        this._form.computeHelper = (s) => (s.name === "layout" ? LY.help(lang()) : s.name === "door_entity" ? T(lang(), "h_door_entity") : undefined);
        this._form.addEventListener("value-changed", (ev) => { ev.stopPropagation(); this._emit({ ...ev.detail.value }); });
        this._look = document.createElement("fridge-wow-look");
        this.append(this._look, this._form);
      }
      this._look.set(this._hass, this._config, (x) => { this._emit({ ...this._config, ...x }); this._render(); });
      this._form.hass = this._hass;
      globalThis.__wowDevice.form(this._form, edSchema(lg, modelOf(this._config, devOf(this._hass, this._config)) === "side"), lg);
      this._form.data = WS.edIn({ ...ED_DEF, door_minutes: 3, ...this._config });
      WS.edLink(this); // «WOW Cards settings» at the top of every editor
    }
  }

  if (!customElements.get("fridge-wow-look")) customElements.define("fridge-wow-look", FridgeWowLook);
  if (!customElements.get("fridge-wow-editor")) customElements.define("fridge-wow-editor", FridgeWowEditor);
  if (!customElements.get("fridge-wow-card")) {
    globalThis.__wowDevice.card(FridgeWowCard); // a format per device
    customElements.define("fridge-wow-card", FridgeWowCard);
    window.customCards = window.customCards || [];
    window.customCards.push({ type: "fridge-wow-card", name: "Fridge WOW Card", description: T(WI.haLang(), "card_desc"), preview: true });
    console.info(`%c FRIDGE-WOW-CARD %c v${FR_VERSION} `, "background:#FF7A00;color:#fff;border-radius:3px 0 0 3px;padding:2px 4px", "background:#0f172a;color:#fff;border-radius:0 3px 3px 0;padding:2px 4px");
  }
})();
