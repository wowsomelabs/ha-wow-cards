/*
 * Room WOW Card
 * WOW moment: pick a room and nothing else. The card finds everything Home Assistant has in that area
 * and draws the room alive: it glows with the real colour of its lamps, a figure sits on the sofa when
 * someone is there, the window swings open with its sensor and the radiator warms up while heating.
 * Instead of a list it says what matters now («Someone is here · 2 lights on»), and only speaks up
 * when something is off: lights on in an empty room, a window open with the heating on.
 *
 * Tap a lamp to switch it; tap the room for its day: presence, every light, the windows and the
 * temperature on one timeline, how long the lights burned with nobody there, and everything in it now.
 * The DOM is built with createElement and textContent.
 */
(() => {
  const ROOM_VERSION = "1.0.0";
  const WI = globalThis.__wowI18n; // from wow-core.js (deps: ["core"])
  const WS = globalThis.__wowSettings;
  const LY = globalThis.__wowLayout; // from wow-layout.js (deps: ["layout"])
  const SHV = globalThis.__wowSheet; // from wow-sheet.js (deps: ["sheet"])
  const MIN = 60e3, HR = 36e5;
  const MOTION_HOLD = 10 * MIN; // a motion sensor means «someone is here» until 10 minutes after it settles
  const EMPTY_AFTER = 15 * MIN; // lights left on with nobody there: worth saying after a quarter of an hour
  const PRESENCE = ["occupancy", "presence", "motion"];
  const OPENINGS = ["window", "door", "opening", "garage_door"];
  const AMBER = "251,191,36", BLUE = "125,211,252", VIOLET = "196,181,253", ORANGE = "251,146,60", GREY = "148,163,184";

  const I18N = {
    en: {
      title: "Room", none_t: "Choose a room", none_s: "Pick one of your Home Assistant areas in the editor: the card finds its lights, sensors, windows and climate on its own.",
      not_found: "Area not found: {id}", empty_t: "Nothing in this room yet", empty_s: "Assign lights, sensors or windows to this area in Home Assistant and they appear here.",
      occ: "Someone is here", vac: "Empty for {d}", vac0: "Empty", lit: { one: "1 light on", other: "{n} lights on" }, dark: "Lights off", play: "Playing",
      opened: "{name} open for {d}", hum: "{v} humidity", watts: "{v} in use",
      heat: "Heating to {v}", cool: "Cooling to {v}", hold: "Holding {v}",
      w_heat: "{name} open with the heating on", w_cool: "{name} open with the cooling on", w_clim_s: "Open for {d}. Close it, or turn the climate down while you air the room.",
      w_light: { one: "A light on and nobody here", other: "{n} lights on and nobody here" }, w_light_s: "Nobody has been here for {d}.",
      w_heat_r: "Window open, heating on", w_cool_r: "Window open, cooling on", w_light_r: "Lights on, nobody here",
      on: "on", off: "off", sw: "{name}, {state}",
      l_area: "Room (Home Assistant area)",
      card_desc: "A whole room in one card: its lights, presence, windows, climate and power, drawn alive, and a word only when something is off.",
      r_occ: "Someone was here for <b>{d}</b>.", r_vac: "Nobody was here.", r_lit: " The lights were on for <b>{d}</b>", r_waste: ", <w>{d}</w> of it with nobody here",
      r_unlit: " The lights stayed off", r_temp: " The temperature went from <b>{a}</b> to <b>{b}</b>.", r_open: " The windows were open for <b>{d}</b>.",
      r_t: "Temperature", r_h: "Humidity", r_lanes: "What happened", r_pres: "Someone here", r_heat: "Heating or cooling", r_sum: "Summary",
      r_s_occ: "Someone here", r_s_lit: "Lights on", r_s_waste: "Lit with nobody", r_s_open: "Windows open", r_s_kwh: "Energy", r_now: "Right now", r_none: "Nothing happened in this period.",
    },
    es: {
      title: "Habitación", none_t: "Elige una habitación", none_s: "Elige en el editor una de tus áreas de Home Assistant: la tarjeta encuentra sola sus luces, sensores, ventanas y clima.",
      not_found: "No se encuentra el área: {id}", empty_t: "Aún no hay nada en esta habitación", empty_s: "Asigna luces, sensores o ventanas a esta área en Home Assistant y aparecerán aquí.",
      occ: "Hay alguien", vac: "Vacía desde hace {d}", vac0: "Vacía", lit: { one: "1 luz encendida", other: "{n} luces encendidas" }, dark: "Luces apagadas", play: "Sonando",
      opened: "{name} abierta desde hace {d}", hum: "{v} de humedad", watts: "{v} en uso",
      heat: "Calentando a {v}", cool: "Enfriando a {v}", hold: "Mantiene {v}",
      w_heat: "{name} abierta con la calefacción puesta", w_cool: "{name} abierta con el aire puesto", w_clim_s: "Lleva {d} abierta. Ciérrala, o baja el clima mientras ventilas.",
      w_light: { one: "Una luz encendida y no hay nadie", other: "{n} luces encendidas y no hay nadie" }, w_light_s: "No hay nadie desde hace {d}.",
      w_heat_r: "Ventana abierta y calefacción", w_cool_r: "Ventana abierta y aire puesto", w_light_r: "Luces encendidas sin nadie",
      on: "encendida", off: "apagada", sw: "{name}, {state}",
      l_area: "Habitación (área de Home Assistant)",
      card_desc: "Una habitación entera en una tarjeta: sus luces, presencia, ventanas, clima y consumo, dibujados en vivo, y un aviso solo cuando algo no cuadra.",
      r_occ: "Hubo alguien durante <b>{d}</b>.", r_vac: "No hubo nadie.", r_lit: " Las luces estuvieron encendidas <b>{d}</b>", r_waste: ", <w>{d}</w> de ellas sin nadie",
      r_unlit: " Las luces no se encendieron", r_temp: " La temperatura fue de <b>{a}</b> a <b>{b}</b>.", r_open: " Las ventanas estuvieron abiertas <b>{d}</b>.",
      r_t: "Temperatura", r_h: "Humedad", r_lanes: "Qué pasó", r_pres: "Hay alguien", r_heat: "Calefacción o aire", r_sum: "Resumen",
      r_s_occ: "Con alguien", r_s_lit: "Luces encendidas", r_s_waste: "Encendidas sin nadie", r_s_open: "Ventanas abiertas", r_s_kwh: "Energía", r_now: "Ahora mismo", r_none: "En este periodo no pasó nada.",
    },
    ca: {
      title: "Habitació", none_t: "Tria una habitació", none_s: "Tria a l'editor una de les teves àrees de Home Assistant: la targeta troba sola els llums, sensors, finestres i clima.",
      not_found: "No es troba l'àrea: {id}", empty_t: "Encara no hi ha res en aquesta habitació", empty_s: "Assigna llums, sensors o finestres a aquesta àrea a Home Assistant i apareixeran aquí.",
      occ: "Hi ha algú", vac: "Buida des de fa {d}", vac0: "Buida", lit: { one: "1 llum encès", other: "{n} llums encesos" }, dark: "Llums apagats", play: "Sonant",
      opened: "{name} oberta des de fa {d}", hum: "{v} d'humitat", watts: "{v} en ús",
      heat: "Escalfant a {v}", cool: "Refredant a {v}", hold: "Manté {v}",
      w_heat: "{name} oberta amb la calefacció engegada", w_cool: "{name} oberta amb l'aire engegat", w_clim_s: "Fa {d} que és oberta. Tanca-la, o abaixa el clima mentre ventiles.",
      w_light: { one: "Un llum encès i no hi ha ningú", other: "{n} llums encesos i no hi ha ningú" }, w_light_s: "No hi ha ningú des de fa {d}.",
      w_heat_r: "Finestra oberta i calefacció", w_cool_r: "Finestra oberta i aire engegat", w_light_r: "Llums encesos sense ningú",
      on: "encès", off: "apagat", sw: "{name}, {state}",
      l_area: "Habitació (àrea de Home Assistant)",
      card_desc: "Una habitació sencera en una targeta: els llums, presència, finestres, clima i consum, dibuixats en viu, i un avís només quan alguna cosa no quadra.",
      r_occ: "Hi va haver algú durant <b>{d}</b>.", r_vac: "No hi va haver ningú.", r_lit: " Els llums van estar encesos <b>{d}</b>", r_waste: ", <w>{d}</w> d'aquest temps sense ningú",
      r_unlit: " Els llums no es van encendre", r_temp: " La temperatura va anar de <b>{a}</b> a <b>{b}</b>.", r_open: " Les finestres van estar obertes <b>{d}</b>.",
      r_t: "Temperatura", r_h: "Humitat", r_lanes: "Què va passar", r_pres: "Hi ha algú", r_heat: "Calefacció o aire", r_sum: "Resum",
      r_s_occ: "Amb algú", r_s_lit: "Llums encesos", r_s_waste: "Encesos sense ningú", r_s_open: "Finestres obertes", r_s_kwh: "Energia", r_now: "Ara mateix", r_none: "En aquest període no va passar res.",
    },
    de: {
      title: "Raum", none_t: "Wähle einen Raum", none_s: "Wähle im Editor einen deiner Home-Assistant-Bereiche: die Karte findet Lichter, Sensoren, Fenster und Klima von selbst.",
      not_found: "Bereich nicht gefunden: {id}", empty_t: "Noch nichts in diesem Raum", empty_s: "Ordne in Home Assistant Lichter, Sensoren oder Fenster diesem Bereich zu, dann erscheinen sie hier.",
      occ: "Jemand ist da", vac: "Leer seit {d}", vac0: "Leer", lit: { one: "1 Licht an", other: "{n} Lichter an" }, dark: "Lichter aus", play: "Läuft",
      opened: "{name} seit {d} offen", hum: "{v} Luftfeuchte", watts: "{v} in Betrieb",
      heat: "Heizt auf {v}", cool: "Kühlt auf {v}", hold: "Hält {v}",
      w_heat: "{name} offen bei laufender Heizung", w_cool: "{name} offen bei laufender Kühlung", w_clim_s: "Seit {d} offen. Schließe es oder dreh das Klima herunter, solange du lüftest.",
      w_light: { one: "Ein Licht an und niemand da", other: "{n} Lichter an und niemand da" }, w_light_s: "Seit {d} ist niemand da.",
      w_heat_r: "Fenster offen, Heizung an", w_cool_r: "Fenster offen, Kühlung an", w_light_r: "Licht an, niemand da",
      on: "an", off: "aus", sw: "{name}, {state}",
      l_area: "Raum (Home-Assistant-Bereich)",
      card_desc: "Ein ganzer Raum in einer Karte: Lichter, Anwesenheit, Fenster, Klima und Verbrauch, lebendig gezeichnet, und ein Hinweis nur, wenn etwas nicht stimmt.",
      r_occ: "Jemand war <b>{d}</b> da.", r_vac: "Niemand war da.", r_lit: " Die Lichter waren <b>{d}</b> an", r_waste: ", davon <w>{d}</w> ohne jemanden",
      r_unlit: " Die Lichter blieben aus", r_temp: " Die Temperatur lag zwischen <b>{a}</b> und <b>{b}</b>.", r_open: " Die Fenster waren <b>{d}</b> offen.",
      r_t: "Temperatur", r_h: "Luftfeuchte", r_lanes: "Was passiert ist", r_pres: "Jemand da", r_heat: "Heizen oder Kühlen", r_sum: "Übersicht",
      r_s_occ: "Jemand da", r_s_lit: "Lichter an", r_s_waste: "An ohne jemanden", r_s_open: "Fenster offen", r_s_kwh: "Energie", r_now: "Gerade jetzt", r_none: "In diesem Zeitraum ist nichts passiert.",
    },
    nl: {
      title: "Kamer", none_t: "Kies een kamer", none_s: "Kies in de editor een van je Home Assistant-ruimtes: de kaart vindt zelf de lampen, sensoren, ramen en het klimaat.",
      not_found: "Ruimte niet gevonden: {id}", empty_t: "Nog niets in deze kamer", empty_s: "Wijs in Home Assistant lampen, sensoren of ramen aan deze ruimte toe en ze verschijnen hier.",
      occ: "Er is iemand", vac: "Leeg sinds {d}", vac0: "Leeg", lit: { one: "1 lamp aan", other: "{n} lampen aan" }, dark: "Lampen uit", play: "Speelt",
      opened: "{name} al {d} open", hum: "{v} luchtvochtigheid", watts: "{v} in gebruik",
      heat: "Verwarmt tot {v}", cool: "Koelt tot {v}", hold: "Houdt {v}",
      w_heat: "{name} open terwijl de verwarming aan staat", w_cool: "{name} open terwijl de koeling aan staat", w_clim_s: "Al {d} open. Doe het dicht, of zet het klimaat lager zolang je lucht.",
      w_light: { one: "Een lamp aan en er is niemand", other: "{n} lampen aan en er is niemand" }, w_light_s: "Al {d} is er niemand.",
      w_heat_r: "Raam open, verwarming aan", w_cool_r: "Raam open, koeling aan", w_light_r: "Lampen aan, niemand",
      on: "aan", off: "uit", sw: "{name}, {state}",
      l_area: "Kamer (Home Assistant-ruimte)",
      card_desc: "Een hele kamer in één kaart: lampen, aanwezigheid, ramen, klimaat en verbruik, levend getekend, en alleen een melding als er iets niet klopt.",
      r_occ: "Er was <b>{d}</b> iemand.", r_vac: "Er was niemand.", r_lit: " De lampen waren <b>{d}</b> aan", r_waste: ", waarvan <w>{d}</w> zonder iemand",
      r_unlit: " De lampen bleven uit", r_temp: " De temperatuur ging van <b>{a}</b> tot <b>{b}</b>.", r_open: " De ramen waren <b>{d}</b> open.",
      r_t: "Temperatuur", r_h: "Luchtvochtigheid", r_lanes: "Wat er gebeurde", r_pres: "Iemand aanwezig", r_heat: "Verwarmen of koelen", r_sum: "Overzicht",
      r_s_occ: "Iemand aanwezig", r_s_lit: "Lampen aan", r_s_waste: "Aan zonder iemand", r_s_open: "Ramen open", r_s_kwh: "Energie", r_now: "Nu", r_none: "In deze periode gebeurde er niets.",
    },
    "zh-Hans": {
      title: "房间", none_t: "选择一个房间", none_s: "在编辑器中选择一个 Home Assistant 区域：卡片会自动找到其中的灯、传感器、窗户和空调。",
      not_found: "找不到区域：{id}", empty_t: "这个房间里还没有设备", empty_s: "在 Home Assistant 中把灯、传感器或窗户分配到这个区域，它们就会出现在这里。",
      occ: "有人", vac: "已空 {d}", vac0: "无人", lit: "{n} 盏灯亮着", dark: "灯都关了", play: "正在播放",
      opened: "{name}已打开 {d}", hum: "湿度 {v}", watts: "正在使用 {v}",
      heat: "加热到 {v}", cool: "制冷到 {v}", hold: "保持 {v}",
      w_heat: "{name}开着，暖气也开着", w_cool: "{name}开着，冷气也开着", w_clim_s: "已经开了 {d}。关上它，或在通风时调低空调。",
      w_light: "{n} 盏灯亮着，但没有人", w_light_s: "已经 {d} 没有人了。",
      w_heat_r: "开着窗还开着暖气", w_cool_r: "开着窗还开着冷气", w_light_r: "灯亮着但没人",
      on: "开", off: "关", sw: "{name}，{state}",
      l_area: "房间（Home Assistant 区域）",
      card_desc: "一张卡片看整个房间：灯、有人无人、窗户、空调和用电，生动呈现，只在有问题时提醒。",
      r_occ: "有人的时间：<b>{d}</b>。", r_vac: "一直没有人。", r_lit: "灯亮了 <b>{d}</b>", r_waste: "，其中 <w>{d}</w> 没有人",
      r_unlit: "灯一直没开", r_temp: "温度在 <b>{a}</b> 到 <b>{b}</b> 之间。", r_open: "窗户开了 <b>{d}</b>。",
      r_t: "温度", r_h: "湿度", r_lanes: "发生了什么", r_pres: "有人", r_heat: "加热或制冷", r_sum: "概览",
      r_s_occ: "有人", r_s_lit: "开灯", r_s_waste: "无人开灯", r_s_open: "开窗", r_s_kwh: "用电", r_now: "现在", r_none: "这段时间什么也没发生。",
    },
  };
  const T = (lg, k, v) => WI.t(I18N, lg, k, v);

  const num = (v) => (v === null || v === undefined || v === "" || isNaN(Number(v)) ? null : Number(v));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const isOn = (s) => s === "on";
  function isDark(hass, cfg) {
    const t = cfg?.theme;
    if (t === "dark") return true;
    if (t === "light") return false;
    const d = hass?.themes?.darkMode;
    if (typeof d === "boolean") return d;
    try { return window.matchMedia("(prefers-color-scheme: dark)").matches; } catch (e) { return true; }
  }
  const reduceMotion = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
  function el(tag, cls, parent, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.append(e);
    return e;
  }
  const NS = "http://www.w3.org/2000/svg";
  function sv(tag, at, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in at) e.setAttribute(k, at[k]);
    if (parent) parent.append(e);
    return e;
  }

  /* The colour a light gives: its rgb, else its colour temperature, else a warm white. */
  function lightRgb(st) {
    const a = st?.attributes || {};
    if (Array.isArray(a.rgb_color) && a.rgb_color.length === 3) {
      // Very pale colours read as white light: keep them, but never darker than a soft glow.
      return a.rgb_color.map((x) => clamp(Math.round(x), 0, 255)).join(",");
    }
    const k = num(a.color_temp_kelvin) ?? (num(a.color_temp) ? 1e6 / num(a.color_temp) : null);
    if (k) { const w = clamp((k - 2200) / (6500 - 2200), 0, 1); return [255, Math.round(196 + 50 * w), Math.round(130 + 120 * w)].join(","); }
    return "255,214,150";
  }

  /* A name without the room's own name in front: «Living room lamp» in the living room is «Lamp». */
  function shortName(name, area) {
    const n = String(name || "").trim(), a = String(area || "").trim();
    if (a && n.toLowerCase().startsWith(a.toLowerCase()) && n.length > a.length + 1) {
      const r = n.slice(a.length).replace(/^[\s·:,–-]+/, "");
      return r ? r[0].toUpperCase() + r.slice(1) : n;
    }
    return n;
  }

  /* The drawing: a room seen from the front, with a window, up to three lamps, a radiator, a rug and a sofa. */
  function art() {
    const s = sv("svg", { viewBox: "0 0 120 100", "aria-hidden": "true", class: "art" });
    const defs = sv("defs", {}, s);
    const cp = sv("clipPath", { id: "rm" }, defs);
    sv("rect", { x: 2, y: 2, width: 116, height: 96, rx: 12 }, cp);
    // The lamps' light fades as it falls: one mask, coloured by each lamp.
    const fg = sv("linearGradient", { id: "fg", x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    sv("stop", { offset: 0, "stop-color": "#fff", "stop-opacity": ".95" }, fg);
    sv("stop", { offset: 1, "stop-color": "#fff", "stop-opacity": "0" }, fg);
    const mk = sv("mask", { id: "fade", maskContentUnits: "objectBoundingBox" }, defs);
    sv("rect", { width: 1, height: 1, fill: "url(#fg)" }, mk);
    const g = sv("g", { "clip-path": "url(#rm)" }, s);
    sv("rect", { x: 0, y: 0, width: 120, height: 100, class: "wall" }, g);
    sv("path", { d: "M0 74H120V100H0z", class: "floor" }, g);
    for (const x of [18, 42, 66, 90, 114]) sv("path", { d: `M${x} 74l-6 26`, class: "plank" }, g);
    sv("path", { d: "M0 74H120", class: "skirt" }, g);
    sv("ellipse", { cx: 84, cy: 88, rx: 30, ry: 6, class: "rug" }, g);
    // The window: sky (stars at night), and panes that swing open with the window sensor.
    sv("rect", { x: 10, y: 15, width: 32, height: 41, rx: 3, class: "wf" }, g);
    sv("rect", { x: 12, y: 17, width: 28, height: 37, class: "sky" }, g);
    for (const [x, y] of [[16, 22], [22, 30], [35, 21], [29, 44], [17, 40]]) sv("circle", { cx: x, cy: y, r: 0.6, class: "star" }, g);
    sv("circle", { cx: 31, cy: 27, r: 4.5, class: "sun" }, g);
    for (const [x, y, dl] of [[14, 26, 0], [16, 38, 0.6], [12, 47, 1.1]]) sv("path", { d: `M${x} ${y}q6-3 12 0t12 0`, class: "bz", style: `animation-delay:${dl}s` }, g);
    const pl = sv("g", { class: "pane pl" }, g), pr = sv("g", { class: "pane pr" }, g);
    sv("rect", { x: 12, y: 17, width: 14, height: 37, class: "sash" }, pl);
    sv("rect", { x: 26, y: 17, width: 14, height: 37, class: "sash" }, pr);
    sv("rect", { x: 8, y: 55, width: 36, height: 2.5, rx: 1, class: "sill" }, g);
    // The radiator under the window: heat rising while it heats, cold air falling while it cools.
    sv("rect", { x: 13, y: 61, width: 26, height: 11, rx: 2, class: "rad" }, g);
    for (const x of [18, 23, 28, 33]) sv("path", { d: `M${x} 62.5v8`, class: "fin" }, g);
    for (const x of [19, 26, 33]) sv("path", { d: `M${x} 59.5q-1.5-2 0-4t0-4`, class: "hw" }, g);
    for (const x of [20, 32]) sv("path", { d: `M${x} 4v7m-3-4 3 3 3-3`, class: "cw" }, g);
    // The darkness of a room with every light off; the lamps' light is drawn over it.
    sv("rect", { x: 0, y: 0, width: 120, height: 100, class: "dim" }, g);
    const lamps = [];
    for (const x of [62, 84, 106]) {
      const lg = sv("g", { class: "lamp" }, g);
      sv("path", { d: `M${x - 6} 21L${x - 24} 96H${x + 24}L${x + 6} 21z`, class: "cone", mask: "url(#fade)" }, lg);
      sv("ellipse", { cx: x, cy: 90, rx: 20, ry: 4, class: "pool" }, lg);
      sv("circle", { cx: x, cy: 20, r: 7, class: "halo" }, lg);
      sv("path", { d: `M${x} 0V12`, class: "cord" }, lg);
      sv("path", { d: `M${x - 8} 21q0-9 8-9t8 9z`, class: "shade" }, lg);
      sv("ellipse", { cx: x, cy: 21.2, rx: 3.2, ry: 1.6, class: "bulb" }, lg);
      lamps.push(lg);
    }
    // The sofa, and someone on it while the room is occupied.
    const who = sv("g", { class: "who" }, g);
    sv("path", { d: "M70 64q0-12 10-12t10 12z", class: "fig body" }, who);
    sv("circle", { cx: 80, cy: 45.5, r: 4.8, class: "fig" }, who);
    sv("path", { d: "M75.4 44q0-5.6 4.6-5.6t4.6 5.6q-1.6-2.4-4.6-2.4t-4.6 2.4z", class: "hair" }, who);
    sv("path", { d: "M64 64q0-6 6-6h28q6 0 6 6v4H64z", class: "back" }, g);
    sv("path", { d: "M62 67h44v9H62z", class: "seat" }, g);
    sv("path", { d: "M84 67v9", class: "seam" }, g);
    sv("path", { d: "M57 63q0-3 3-3h3q3 0 3 3v14h-9zM102 63q0-3 3-3h3q3 0 3 3v14h-9z", class: "arm" }, g);
    sv("path", { d: "M60 77v3m48-3v3", class: "leg" }, g);
    return { svg: s, lamps };
  }

  const CSS = `
:host{display:block}
[hidden]{display:none!important}
ha-card{display:block;position:relative;overflow:hidden;isolation:isolate;border-radius:var(--ha-card-border-radius,12px);border:1px solid rgba(255,255,255,.07);box-shadow:var(--ha-card-box-shadow,none);color:#fff;height:100%;box-sizing:border-box;container-type:inline-size;font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased;--rgb:${GREY};--acc:rgb(var(--rgb));--lc:255,214,150;--lo:0;--wall:#2a2f3b}
.lit{--rgb:${AMBER}}.warn{--rgb:${ORANGE}}
.bg{position:absolute;inset:0;background:linear-gradient(155deg,#1e212b 0%,#111318 100%);z-index:-2}
.glow{position:absolute;inset:-30% -10% auto -20%;height:240px;background:radial-gradient(55% 60% at 22% 40%,rgba(var(--lc),.7),transparent 70%);opacity:calc(var(--lo)*.28);z-index:-1;pointer-events:none;transition:opacity .8s}
.in{padding:14px 14px 12px}
.row{display:flex;gap:14px;align-items:center}
.art{width:120px;height:100px;flex:none;border-radius:12px}
.wall{fill:var(--wall);transition:fill 1.2s}
.floor{fill:#3b3129}.plank{stroke:rgba(0,0,0,.18);stroke-width:.6}.skirt{stroke:rgba(255,255,255,.12);stroke-width:1}
.rug{fill:#4b5563;opacity:.55}
.wf{fill:#4a5263}.sill{fill:#5b6475}.sky{fill:#1b2540;transition:fill 1s}.day .sky{fill:#7cc0ee}
.star{fill:#fff;opacity:.8}.day .star{opacity:0}
.sun{fill:#e2e8f0;opacity:.85}.day .sun{fill:#fde68a;opacity:1}
.sash{fill:rgba(255,255,255,.04);stroke:#cfd6e2;stroke-width:1.6}
.pane{transform-box:view-box;transition:transform 1.2s cubic-bezier(.4,1.2,.5,1)}
.pl{transform-origin:12px 35px}.pr{transform-origin:40px 35px}
.open .pl{transform:scaleX(.25) skewY(-10deg)}.open .pr{transform:scaleX(.25) skewY(10deg)}
.bz{fill:none;stroke:rgba(255,255,255,.8);stroke-width:1.2;stroke-linecap:round;opacity:0}
.open .bz{animation:breeze 2.2s ease-in-out infinite}
.rad{fill:#8b94a5;transition:fill .8s}.heat .rad{fill:#f97316}.cool .rad{fill:#7dd3fc}
.fin{stroke:rgba(0,0,0,.22);stroke-width:.8}
.hw,.cw{fill:none;stroke-width:.9;stroke-linecap:round;opacity:0}
.hw{stroke:#fdba74}.cw{stroke:#bae6fd}
.heat .hw{animation:rise 2.4s ease-in-out infinite}.heat .hw:nth-of-type(2){animation-delay:.8s}
.cool .cw{animation:fall 2.6s ease-in-out infinite}
.dim{fill:#04060b;opacity:.55;transition:opacity 1s}.day .dim{opacity:.18}.lit .dim{opacity:calc(.55 - var(--lo)*.45)}
.cone,.pool,.halo{fill:rgb(var(--c,255,214,150));opacity:0;transition:opacity .8s,fill .8s}
.lamp.on .cone{opacity:calc(.1 + var(--b,1)*.3)}
.lamp.on .pool{opacity:calc(.08 + var(--b,1)*.22);filter:blur(2px)}
.lamp.on .halo{opacity:calc(.25 + var(--b,1)*.45);filter:blur(3px)}
.cord{stroke:rgba(255,255,255,.3);stroke-width:.8}
.shade{fill:#475163;transition:fill .6s}.lamp.on .shade{fill:#f1f5f9}
.bulb{fill:#64748b;transition:fill .6s}.lamp.on .bulb{fill:rgb(var(--c,255,214,150))}
.who{opacity:0;transform:translateY(5px);transition:opacity .9s,transform .9s}.occ .who{opacity:1;transform:none}
.fig{fill:#f1c9a5}.fig.body{fill:#38bdf8}.hair{fill:#3f2a1d}
.back{fill:#4f5bd5}.seat{fill:#6370e6}.arm{fill:#4652c4}.seam{stroke:rgba(0,0,0,.18);stroke-width:.8}.leg{stroke:#2b2420;stroke-width:1.6;stroke-linecap:round}
@keyframes breeze{0%{opacity:0;transform:translateX(-10px)}40%{opacity:.8}100%{opacity:0;transform:translateX(20px)}}
@keyframes rise{0%{opacity:0;transform:translateY(4px)}40%{opacity:.9}100%{opacity:0;transform:translateY(-6px)}}
@keyframes fall{0%{opacity:0;transform:translateY(-4px)}40%{opacity:.9}100%{opacity:0;transform:translateY(6px)}}
.info{flex:1;min-width:0}
.hd{display:flex;align-items:center;gap:8px}
.tt{font-size:15px;font-weight:600;line-height:1.25;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.chip{font-size:11.5px;font-weight:600;padding:3px 9px;border-radius:999px;background:rgba(var(--rgb),.18);color:var(--acc);white-space:nowrap}
.big{font-size:34px;font-weight:700;letter-spacing:-.02em;line-height:1.05;margin-top:8px;font-variant-numeric:tabular-nums}
.big small{font-size:14px;font-weight:600;opacity:.7;margin-left:3px;letter-spacing:0}
.s-none .big{font-size:20px}
.sm{font-size:12.5px;line-height:1.35;margin-top:3px;opacity:.75}
.adv{display:none;font-size:12.5px;font-weight:600;line-height:1.3;margin-top:3px;color:var(--acc);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.note{display:flex;gap:10px;align-items:flex-start;margin-top:12px;padding:10px 12px;border-radius:12px;background:rgba(var(--rgb),.12)}
.note.warn{background:rgba(${ORANGE},.16);color:#fde68a}
.note b{display:block;font-size:13.5px;font-weight:600}
.note span{display:block;font-size:12.5px;opacity:.9;margin-top:2px}
.ctl{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.sw{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;gap:7px;max-width:100%;padding:6px 11px 6px 8px;border-radius:999px;background:rgba(255,255,255,.07);font-size:12.5px;font-weight:500;transition:background .25s,transform .15s}
.sw:hover{background:rgba(255,255,255,.13)}.sw:active{transform:scale(.96)}
.sw:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.sw i{width:10px;height:10px;border-radius:50%;flex:none;background:#6b7280;transition:background .4s,box-shadow .4s}
.sw[aria-pressed="true"]{background:rgba(var(--c),.2)}
.sw[aria-pressed="true"] i{background:rgb(var(--c));box-shadow:0 0 8px rgba(var(--c),.9)}
.sw span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tag{display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:999px;background:rgba(var(--t),.14);font-size:12px;font-weight:500;white-space:nowrap}
.tag i{width:7px;height:7px;border-radius:50%;background:rgb(var(--t))}
.lt{color:#0f172a;border-color:rgba(15,23,42,.08);--wall:#e7eaf0}
.lt .bg{background:linear-gradient(155deg,#ffffff 0%,#f3f5f9 100%)}
.lt .glow{opacity:calc(var(--lo)*.22)}
.lt .floor{fill:#d9c6ad}.lt .rug{fill:#94a3b8}.lt .wf{fill:#c3c9d4}.lt .sill{fill:#b6bdca}.lt .shade{fill:#94a3b8}.lt .lamp.on .shade{fill:#fff}.lt .sky{fill:#2a3a5c}.lt.day .sky{fill:#93cff5}
.lt .dim{opacity:.32}.lt.day .dim{opacity:.06}.lt.lit .dim{opacity:calc(.32 - var(--lo)*.32)}
.lt .cord{stroke:rgba(15,23,42,.3)}
.lt .chip,.lt .note:not(.warn),.lt .adv{color:color-mix(in srgb,rgb(var(--rgb)) 50%,#000)}
.lt .note.warn{color:#7c2d12}
.lt .sw{background:rgba(15,23,42,.06)}.lt .sw:hover{background:rgba(15,23,42,.1)}
.lt .sw[aria-pressed="true"]{background:rgba(var(--c),.28)}
.lt .tag{background:rgba(var(--t),.2);color:color-mix(in srgb,rgb(var(--t)) 45%,#000)}
.paused *{animation-play-state:paused!important}
.still *{animation:none!important;transition:none!important}
@container (max-width:330px){.in{padding:12px 10px 10px}.art{width:90px;height:75px}.row{gap:10px}.big{font-size:28px}}
${LY.CSS}
.f-row .sm,.f-row .note,.f-row .ctl,.f-row .chip,.f-compact .sm,.f-compact .note,.f-compact .ctl,.f-compact .chip,.f-tile .chip,.f-tile .tag,.f-wide .chip,.f-wide .tag,.f-wide .sm{display:none!important}
.f-row .adv,.f-compact .adv{display:block}
.f-compact .art,.f-wide .art{width:78px;height:65px}
.f-tile .art{width:96px;height:80px}
.f-compact .big,.f-tile .big,.f-wide .big{font-size:28px;margin-top:2px}
.f-row .row{gap:10px;flex:1;min-width:0}
.f-row .art{width:46px;height:38px;border-radius:8px}
.f-row .info{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:10px;align-items:center}
.f-row .hd{grid-column:1;grid-row:1}
.f-row .tt{font-size:14px}
.f-row .adv{grid-column:1;grid-row:2;margin-top:1px;font-size:12px}
.f-row .big{grid-column:2;grid-row:1/3;margin:0;font-size:22px}
.f-row .big small{font-size:12px}
.f-tile .note{margin-top:8px;padding:8px 10px}
.f-tile .ctl{margin-top:8px;flex-wrap:nowrap;overflow:hidden}
.f-tile .sw,.f-wide .sw{flex:0 1 auto;min-width:0}.f-tile .sw span,.f-wide .sw span{min-width:0}
.f-wide .in{flex-direction:row;align-items:center;gap:14px}
.f-wide .row{flex:none;max-width:46%}
.f-wide .side{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center}
.f-wide .note{margin:0;padding:8px 10px}
.f-wide .ctl{margin-top:6px;flex-wrap:nowrap;overflow:hidden}
`;

  class RoomWowCard extends HTMLElement {
    static getConfigElement() { return document.createElement("room-wow-editor"); }

    /* The first area with a light in it, else the first area. */
    static getStubConfig(h) {
      const areas = Object.keys(h?.areas || {});
      const areaOf = (e) => e.area_id || h.devices?.[e.device_id]?.area_id;
      const withLight = areas.find((a) => Object.values(h.entities || {}).some((e) => e.entity_id?.startsWith("light.") && areaOf(e) === a));
      return { area: withLight || areas[0] || "" };
    }

    setConfig(c) {
      this._config = { theme: "auto", ...(c || {}) };
      this._config.animations = WS.anim(this, c || {}); // card > device > home > default
      this._found = null; this._key = null;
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
      this._io = new IntersectionObserver((en) => { this._visible = en[0].isIntersecting; this._pause(); });
      this._io.observe(this);
      this._onVis = () => this._pause();
      document.addEventListener("visibilitychange", this._onVis);
      // Durations («empty for 20 min») move on even when nothing changes.
      this._tick = setInterval(() => this._update(), MIN);
    }

    disconnectedCallback() {
      this._io?.disconnect();
      document.removeEventListener("visibilitychange", this._onVis);
      clearInterval(this._tick);
    }

    _pause() { this._card?.classList.toggle("paused", !this._visible || document.hidden); }
    get _lg() { return WI.lang(this._hass, this._config); }
    _t(k, v) { return T(this._lg, k, v); }

    /* The area: by id, or by its name. */
    get _areaId() {
      const a = this._config.area, areas = this._hass?.areas || {};
      if (!a) return null;
      if (areas[a]) return a;
      const hit = Object.values(areas).find((x) => String(x.name || "").toLowerCase() === String(a).toLowerCase());
      return hit?.area_id || null;
    }

    /*
     * Everything in the room, by what it is. Hidden and configuration entities stay out, and so do
     * light groups whose members are here too.
     */
    _model() {
      const h = this._hass, area = this._areaId;
      if (!h || !area) return null;
      const ents = h.entities || {}, n = Object.keys(h.states).length;
      if (this._found?.ents !== ents || this._found.area !== area || this._found.n !== n || this._found.dev !== h.devices) {
        const ids = [];
        for (const e of Object.values(ents)) {
          if (!e?.entity_id || e.hidden || e.hidden_by || e.disabled_by || e.entity_category) continue;
          if ((e.area_id || h.devices?.[e.device_id]?.area_id) === area && h.states[e.entity_id]) ids.push(e.entity_id);
        }
        const by = { temp: [], hum: [], lights: [], pres: [], open: [], clim: [], power: [], media: [] };
        for (const id of ids.sort()) {
          const st = h.states[id], d = id.split(".")[0], dc = st.attributes?.device_class;
          if (d === "light") by.lights.push(id);
          else if (d === "climate") by.clim.push(id);
          else if (d === "media_player") by.media.push(id);
          else if (d === "binary_sensor" && PRESENCE.includes(dc)) by.pres.push(id);
          else if (d === "binary_sensor" && OPENINGS.includes(dc)) by.open.push(id);
          else if (d === "sensor" && dc === "temperature") by.temp.push(id);
          else if (d === "sensor" && dc === "humidity") by.hum.push(id);
          else if (d === "sensor" && dc === "power" && /^k?W$/.test(st.attributes?.unit_of_measurement || "")) by.power.push(id);
        }
        const all = new Set(by.lights);
        by.lights = by.lights.filter((id) => { const g = h.states[id].attributes?.entity_id; return !(Array.isArray(g) && g.some((x) => all.has(x))); });
        // Motion only when there is no real presence sensor: a person sitting still is still there.
        if (by.pres.some((id) => h.states[id].attributes.device_class !== "motion")) by.pres = by.pres.filter((id) => h.states[id].attributes.device_class !== "motion");
        this._found = { ents, area, n, dev: h.devices, ids, by };
      }
      const { by, ids } = this._found, S = (id) => h.states[id];
      const areaName = h.areas?.[area]?.name || "";
      const name = (id) => shortName(S(id)?.attributes?.friendly_name || id, areaName);
      const now = Date.now(), since = (id) => Date.parse(S(id)?.last_changed) || now;
      const climId = by.clim.find((id) => S(id).state !== "off" && S(id).state !== "unavailable") || by.clim[0] || null;
      const clim = climId ? S(climId) : null;
      const tempId = by.temp[0] || null;
      const temp = tempId ? { id: tempId, v: num(S(tempId).state), u: S(tempId).attributes?.unit_of_measurement || "°" } : clim && num(clim.attributes?.current_temperature) !== null ? { id: climId, v: num(clim.attributes.current_temperature), u: h.config?.unit_system?.temperature || "°" } : null;
      const hum = by.hum[0] ? { id: by.hum[0], v: num(S(by.hum[0]).state) } : clim && num(clim.attributes?.current_humidity) !== null ? { id: climId, v: num(clim.attributes.current_humidity) } : null;
      const lights = by.lights.map((id) => ({ id, name: name(id), on: isOn(S(id).state), rgb: lightRgb(S(id)), b: num(S(id).attributes?.brightness) }));
      const pres = by.pres.map((id) => ({ id, on: isOn(S(id).state), motion: S(id).attributes?.device_class === "motion", t: since(id) }));
      // Someone is here: any presence on, or a motion sensor that settled less than 10 minutes ago.
      const here = pres.length ? pres.some((p) => p.on || (p.motion && now - p.t < MOTION_HOLD)) : null;
      const left = here === false ? Math.max(...pres.map((p) => p.t + (p.motion ? MOTION_HOLD : 0))) : null;
      const open = by.open.map((id) => ({ id, name: name(id), on: isOn(S(id).state), dc: S(id).attributes?.device_class, t: since(id) })).filter((o) => o.on);
      const act = clim?.attributes?.hvac_action, mode = clim?.state;
      const climate = clim ? {
        id: climId, mode, act, target: num(clim.attributes?.temperature),
        heat: act ? act === "heating" || act === "preheating" : mode === "heat",
        cool: act ? act === "cooling" : mode === "cool",
        on: mode && mode !== "off" && mode !== "unavailable" && mode !== "unknown" && mode !== "fan_only" && mode !== "dry",
      } : null;
      const watts = by.power.reduce((s, id) => { const v = num(S(id).state); return v === null ? s : s + (S(id).attributes.unit_of_measurement === "kW" ? v * 1000 : v); }, 0);
      const playing = by.media.some((id) => S(id).state === "playing");
      return { area, areaName, ids, by, temp, hum, lights, pres, here, left, open, climate, watts: by.power.length ? watts : null, playing };
    }

    _build() {
      if (this._card) return;
      const root = this.attachShadow({ mode: "open" });
      el("style", null, root, CSS);
      const card = el("ha-card", null, root);
      el("div", "bg", card);
      el("div", "glow", card);
      const inner = el("div", "in", card);
      const row = el("div", "row", inner);
      const pic = el("div", null, row);
      const a = art();
      pic.append(a.svg);
      const info = el("div", "info", row);
      const hd = el("div", "hd", info);
      const tt = el("div", "tt", hd);
      const chip = el("div", "chip", hd);
      const big = el("div", "big", info);
      const sm = el("div", "sm", info);
      const adv = el("div", "adv", info);
      const side = el("div", "side", inner);
      const note = el("div", "note", side);
      note.setAttribute("role", "status");
      const nd = el("div", null, note), nb = el("b", null, nd), ns = el("span", null, nd);
      const ctl = el("div", "ctl", side);
      // A tap on a lamp switches it; the room itself opens the fullscreen view.
      ctl.addEventListener("click", (e) => {
        const b = e.target.closest?.("button[data-id]");
        if (!b) return;
        e.stopPropagation();
        this._hass?.callService("light", "toggle", { entity_id: b.dataset.id });
      });
      this._card = card;
      SHV.bind(this, card);
      this._e = { tt, chip, big, sm, adv, note, nb, ns, ctl, lamps: a.lamps };
      this._visible = true;
    }

    _update() {
      const h = this._hass, c = this._config;
      if (!h || !this._card) return;
      const m = this._model();
      const ids = m ? m.ids : [];
      const key = [this._lg, isDark(h, c), c.animations, c.name, c.layout, c.area, m?.areaName, h.states["sun.sun"]?.state, Math.floor(Date.now() / MIN),
        ...ids.map((id) => { const s = h.states[id]; return `${s?.state}/${s?.attributes?.brightness}/${s?.attributes?.rgb_color}/${s?.attributes?.color_temp_kelvin}/${s?.attributes?.hvac_action}/${s?.attributes?.current_temperature}/${s?.attributes?.friendly_name}`; })].join("|");
      if (key === this._key) return;
      this._key = key;
      this._render(m);
    }

    _render(m) {
      const h = this._hass, c = this._config, card = this._card, E = this._e, fl = WI.fmtLang(h, c), lg = this._lg, now = Date.now();
      const dark = isDark(h, c), L = LY.of(c);
      const nf = (v, d = 1) => new Intl.NumberFormat(fl, { maximumFractionDigits: d }).format(v);
      E.note.hidden = true; E.ctl.replaceChildren(); E.chip.hidden = true;
      if (!m || !m.ids.length) {
        const missing = c.area && !m;
        E.tt.textContent = m ? m.areaName || this._t("title") : this._t(missing ? "not_found" : "none_t", { id: c.area });
        E.big.textContent = m ? this._t("empty_t") : "";
        E.sm.textContent = m ? this._t("empty_s") : missing ? "" : this._t("none_s");
        E.adv.textContent = m ? this._t("empty_t") : "";
        card.className = `s-none f-${L === "row" ? "row" : "full"}${dark ? "" : " lt"}`;
        E.lamps.forEach((x) => x.classList.remove("on"));
        this._sheetView?.refresh();
        return;
      }
      E.tt.textContent = c.name || m.areaName || this._t("title");
      // The big value: the temperature, else how many lights are on.
      const on = m.lights.filter((x) => x.on);
      if (m.temp && m.temp.v !== null) { E.big.replaceChildren(nf(m.temp.v)); el("small", null, E.big, m.temp.u); }
      else if (m.lights.length) { E.big.replaceChildren(String(on.length)); el("small", null, E.big, `/ ${m.lights.length}`); }
      else E.big.replaceChildren();
      const sub = [];
      if (m.hum && m.hum.v !== null) sub.push(this._t("hum", { v: `${nf(m.hum.v, 0)} %` }));
      if (m.watts !== null && m.watts >= 1) sub.push(this._t("watts", { v: m.watts >= 1000 ? `${nf(m.watts / 1000, 2)} kW` : `${nf(m.watts, 0)} W` }));
      E.sm.textContent = sub.join(" · ");

      // What matters now: a warning when something is off, else the state of the room in a few words.
      const clim = m.climate, win = m.open.filter((o) => o.dc !== "door" || m.open.length === 1)[0] || null;
      let note = null;
      if (win && clim?.on && (clim.heat || clim.cool || clim.mode === "heat" || clim.mode === "cool") && now - win.t > 2 * MIN) {
        const k = clim.cool || (!clim.heat && clim.mode === "cool") ? "cool" : "heat";
        note = { warn: true, b: this._t(`w_${k}`, { name: win.name }), r: this._t(`w_${k}_r`), s: this._t("w_clim_s", { d: WI.dur(now - win.t, lg) }) };
      } else if (m.here === false && on.length && now - m.left >= EMPTY_AFTER) {
        note = { warn: true, b: this._t("w_light", { n: on.length }), r: this._t("w_light_r"), s: this._t("w_light_s", { d: WI.dur(now - m.left, lg) }) };
      }
      const bits = [];
      if (m.here === true) bits.push(this._t("occ"));
      else if (m.here === false) bits.push(now - m.left > MIN ? this._t("vac", { d: WI.dur(now - m.left, lg) }) : this._t("vac0"));
      if (m.lights.length) bits.push(on.length ? this._t("lit", { n: on.length }) : this._t("dark"));
      if (m.playing) bits.push(this._t("play"));
      const status = bits.join(" · ");
      if (!note && status) {
        const extra = m.open[0] && now - m.open[0].t > 30 * MIN ? this._t("opened", { name: m.open[0].name, d: WI.dur(now - m.open[0].t, lg) }) : "";
        note = { b: status, r: status, s: extra };
      }
      E.note.hidden = !note;
      if (note) { E.note.classList.toggle("warn", !!note.warn); E.nb.textContent = note.b; E.ns.textContent = note.s || ""; E.ns.hidden = !note.s; }
      E.adv.textContent = note ? note.r : "";
      E.adv.title = E.adv.textContent;

      // The climate in a chip: what it is doing and to what.
      if (clim?.on && clim.target !== null) {
        const v = `${nf(clim.target)}°`;
        E.chip.hidden = false;
        E.chip.textContent = this._t(clim.heat ? "heat" : clim.cool ? "cool" : "hold", { v });
        E.chip.style.setProperty("--rgb", clim.heat ? ORANGE : clim.cool ? BLUE : GREY);
      }

      // A switch per lamp (the drawing has room for three), then what else is going on.
      for (const x of m.lights) {
        const b = el("button", "sw", E.ctl);
        b.type = "button";
        b.dataset.id = x.id;
        b.style.setProperty("--c", x.rgb);
        b.setAttribute("aria-pressed", String(x.on));
        b.setAttribute("aria-label", this._t("sw", { name: x.name, state: this._t(x.on ? "on" : "off") }));
        el("i", null, b);
        el("span", null, b, x.name);
      }
      for (const o of m.open) { const t = el("span", "tag", E.ctl); t.style.setProperty("--t", BLUE); el("i", null, t); t.append(o.name); }

      // The drawing.
      const shown = m.lights.slice(0, 3);
      E.lamps.forEach((g, i) => {
        const x = shown[i];
        g.style.display = x ? "" : "none";
        if (!x) return;
        g.classList.toggle("on", x.on);
        g.style.setProperty("--c", x.rgb);
        g.style.setProperty("--b", x.b === null ? "1" : clamp(x.b / 255, 0.15, 1).toFixed(2));
      });
      // The room's light: the mix of the lamps that are on, as bright as they are together.
      const mix = [0, 0, 0];
      on.forEach((x) => x.rgb.split(",").forEach((v, i) => { mix[i] += Number(v) / on.length; }));
      const lo = on.length ? clamp(on.reduce((s, x) => s + (x.b === null ? 1 : x.b / 255), 0) / Math.max(1, Math.min(3, m.lights.length)), 0.25, 1) : 0;
      card.style.setProperty("--lo", lo.toFixed(2));
      if (on.length) card.style.setProperty("--lc", mix.map(Math.round).join(","));
      // The wall takes a hint of the temperature: cool below 18°, warm above 24°.
      const tv = m.temp?.v, tc = tv === null || tv === undefined || /F/.test(m.temp?.u || "") ? null : tv;
      card.style.setProperty("--wall", tc === null ? "" : tc < 18 ? (dark ? "#273248" : "#e3ebf5") : tc > 24 ? (dark ? "#3a2f2a" : "#f6e9df") : "");
      const day = h.states["sun.sun"] ? h.states["sun.sun"].state === "above_horizon" : (new Date().getHours() >= 8 && new Date().getHours() < 20);
      card.className = `f-${L}${on.length ? " lit" : ""}${note?.warn ? " warn" : ""}${m.here ? " occ" : ""}${win ? " open" : ""}${clim?.heat ? " heat" : clim?.cool ? " cool" : ""}${day ? " day" : ""}${dark ? "" : " lt"}`;
      card.classList.toggle("still", c.animations === false || reduceMotion());
      this._pause();
      this._sheetView?.refresh();
    }

    /* The fullscreen view: the room's day, every light, presence and the windows on one timeline. */
    _sheet() {
      const h = this._hass, c = this._config, E = this._e, m = this._model();
      const warn = E.note.classList.contains("warn") && !E.note.hidden;
      const lit = !!m?.lights.some((x) => x.on);
      return {
        name: E.tt.textContent, sub: E.note.hidden ? "" : E.nb.textContent, rgb: warn ? ORANGE : lit ? AMBER : m?.temp ? BLUE : GREY, light: !isDark(h, c),
        big: m?.temp && m.temp.v !== null ? new Intl.NumberFormat(WI.fmtLang(h, c), { maximumFractionDigits: 1 }).format(m.temp.v) : E.big.textContent, unit: m?.temp ? m.temp.u : "",
        chips: [E.sm.textContent && [E.sm.textContent], !E.chip.hidden && [E.chip.textContent, "c"], warn && [E.nb.textContent, "warn"]].filter(Boolean),
        ranges: ["24h", "7d"], range: "24h", entity: m?.temp?.id || m?.lights[0]?.id || m?.ids[0] || null, build: (k, t0, t1) => this._sheetBuild(k, t0, t1),
      };
    }

    async _sheetBuild(k, t0, t1) {
      const h = this._hass, c = this._config, lg = this._lg, fl = WI.fmtLang(h, c), t = (x, v) => this._t(x, v), m = this._model();
      if (!m || !m.ids.length) return [SHV.empty(lg)];
      const by = m.by, track = [...by.pres, ...by.lights, ...by.open, ...by.clim, ...by.temp.slice(0, 1), ...by.hum.slice(0, 1), ...by.power];
      const H = track.length ? await SHV.hist(h, track, t0, t1) : {};
      const nf = (v, d = 1) => new Intl.NumberFormat(fl, { maximumFractionDigits: d }).format(v);
      // Spans when a test held, clipped to the range; motion sensors hold for 10 minutes after they settle.
      const spans = (id, test, hold = 0) => {
        const out = [];
        let a = null;
        for (const p of H[id] || []) {
          const yes = test(p.s);
          if (yes && a === null) a = Math.max(p.t, t0);
          else if (!yes && a !== null) { out.push([a, Math.min(t1, p.t + hold)]); a = null; }
        }
        if (a !== null) out.push([a, t1]);
        return out;
      };
      const union = (list) => {
        const s = list.flat().sort((x, y) => x[0] - y[0]), out = [];
        for (const [a, b] of s) { const l = out.at(-1); if (l && a <= l[1]) l[1] = Math.max(l[1], b); else out.push([a, b]); }
        return out;
      };
      const total = (sp) => sp.reduce((s, [a, b]) => s + Math.max(0, b - a), 0);
      const minus = (sp, cut) => sp.flatMap(([a, b]) => {
        let parts = [[a, b]];
        for (const [x, y] of cut) parts = parts.flatMap(([p, q]) => (y <= p || x >= q ? [[p, q]] : [[p, Math.max(p, x)], [Math.min(q, y), q]].filter(([u, v]) => v - u > 0)));
        return parts;
      });
      const presS = by.pres.length ? union(by.pres.map((id) => spans(id, isOn, h.states[id]?.attributes?.device_class === "motion" ? MOTION_HOLD : 0))) : null;
      const lightS = by.lights.map((id) => ({ id, sp: spans(id, isOn) }));
      const litU = union(lightS.map((x) => x.sp));
      const waste = presS ? minus(litU, presS) : [];
      const openS = by.open.map((id) => ({ id, sp: spans(id, isOn) }));
      const openU = union(openS.map((x) => x.sp));
      const climS = by.clim.map((id) => ({ id, sp: spans(id, (s) => s === "heat" || s === "cool" || s === "heat_cool" || s === "auto") }));
      const tempP = (by.temp[0] ? H[by.temp[0]] || [] : []).filter((p) => p.v !== null).map((p) => [p.t, p.v]);
      const humP = (by.hum[0] ? H[by.hum[0]] || [] : []).filter((p) => p.v !== null).map((p) => [p.t, p.v]);
      const when = (x) => `${new Date(x).toLocaleDateString(fl, { weekday: "short", day: "numeric", month: "short" })} ${WI.time(x, fl)}`;
      const D = (ms) => WI.dur(ms, lg);

      // The story in one paragraph.
      let ins = presS ? (total(presS) ? t("r_occ", { d: D(total(presS)) }) : t("r_vac")) : "";
      if (by.lights.length) ins += total(litU) ? t("r_lit", { d: D(total(litU)) }) + (total(waste) > 5 * MIN ? t("r_waste", { d: D(total(waste)) }) : "") + "." : `${t("r_unlit")}.`;
      if (tempP.length > 1) { const v = tempP.map((p) => p[1]); ins += t("r_temp", { a: `${nf(Math.min(...v))}°`, b: `${nf(Math.max(...v))}°` }); }
      if (total(openU)) ins += t("r_open", { d: D(total(openU)) });
      const out = [SHV.ins(ins.trim() || t("r_none"))];

      if (tempP.length > 1) out.push(SHV.box(t("r_t"), SHV.line({ t0, t1, series: [{ pts: tempP, rgb: ORANGE, area: true }], marks: openU.map(([a, b]) => ({ t: a, rgb: BLUE, tip: `${t("r_s_open")} · ${D(b - a)}` })), fmt: (v) => `${nf(v)}°`, h: 200 })));
      // One lane each: someone here, every light in its own colour, the windows and the climate.
      const rows = [];
      if (presS) rows.push({ name: t("r_pres"), segs: presS.map(([a, b]) => ({ a, b, rgb: VIOLET, tip: `${when(a)} · ${D(b - a)}` })) });
      for (const x of lightS) { const st = h.states[x.id], rgb = lightRgb(st); rows.push({ name: shortName(st?.attributes?.friendly_name || x.id, m.areaName), segs: x.sp.map(([a, b]) => ({ a, b, rgb, tip: `${when(a)} · ${D(b - a)}` })) }); }
      for (const x of openS) rows.push({ name: shortName(h.states[x.id]?.attributes?.friendly_name || x.id, m.areaName), segs: x.sp.map(([a, b]) => ({ a, b, rgb: BLUE, tip: `${when(a)} · ${D(b - a)}` })) });
      for (const x of climS) if (x.sp.length) rows.push({ name: t("r_heat"), segs: x.sp.map(([a, b]) => ({ a, b, rgb: ORANGE, tip: `${when(a)} · ${D(b - a)}` })) });
      if (rows.length) out.push(SHV.box(t("r_lanes"), SHV.lanes({ t0, t1, rows }), SHV.leg([[`rgb(${VIOLET})`, t("r_pres")], [`rgb(${AMBER})`, t("r_s_lit")], [`rgb(${BLUE})`, t("r_s_open")]].filter((_, i) => (i ? true : !!presS)))));
      if (humP.length > 1) out.push(SHV.box(t("r_h"), SHV.line({ t0, t1, min: 0, max: 100, series: [{ pts: humP, rgb: BLUE, area: true }], bands: [{ a: 40, b: 60, rgb: "74,222,128" }], fmt: (v) => `${nf(v, 0)} %`, h: 150 })));

      // The energy of the room's power sensors, from their readings (each held until the next one).
      let kwh = null;
      if (by.power.length) {
        kwh = 0;
        for (const id of by.power) {
          const ps = (H[id] || []).filter((p) => p.v !== null), kw = h.states[id]?.attributes?.unit_of_measurement === "kW" ? 1 : 1e-3;
          ps.forEach((p, i) => { const a = Math.max(p.t, t0), b = Math.min(ps[i + 1]?.t ?? t1, t1); if (b > a) kwh += (p.v * kw * (b - a)) / HR; });
        }
      }
      out.push(SHV.box(t("r_sum"), SHV.stats([
        presS ? { l: t("r_s_occ"), v: D(total(presS)), c: VIOLET } : null,
        by.lights.length ? { l: t("r_s_lit"), v: D(total(litU)), c: AMBER } : null,
        presS && by.lights.length ? { l: t("r_s_waste"), v: D(total(waste)), c: total(waste) > 30 * MIN ? ORANGE : "74,222,128" } : null,
        by.open.length ? { l: t("r_s_open"), v: D(total(openU)), c: BLUE } : null,
        kwh !== null ? { l: t("r_s_kwh"), v: `${nf(kwh, kwh < 10 ? 2 : 1)} kWh` } : null,
      ])));

      // Everything in the room now, as Home Assistant words it.
      const fmt = (st) => (h.formatEntityState ? h.formatEntityState(st) : st.state);
      const nowRows = m.ids.filter((id) => !id.startsWith("sensor.") || by.temp.includes(id) || by.hum.includes(id) || by.power.includes(id)).slice(0, 30).map((id) => {
        const st = h.states[id], d = id.split(".")[0], active = ["on", "playing", "open", "heat", "cool", "heat_cool", "auto"].includes(st.state);
        return { b: shortName(st.attributes?.friendly_name || id, m.areaName), s: d === "sensor" ? "" : WI.ago(Date.now() - (Date.parse(st.last_changed) || Date.now()), lg), v: fmt(st), c: d === "light" && active ? lightRgb(st) : active ? (OPENINGS.includes(st.attributes?.device_class) ? BLUE : PRESENCE.includes(st.attributes?.device_class) ? VIOLET : AMBER) : GREY };
      });
      if (nowRows.length) out.push(SHV.box(t("r_now"), SHV.list(nowRows)));
      return out;
    }
  }

  const ED_DEF = { theme: "auto", language: "auto", layout: "auto" };
  const edSchema = (lg) => {
    const sel = (o) => ({ select: { mode: "dropdown", options: o.map(([value, label]) => ({ value, label })) } });
    return [
      { name: "area", required: true, selector: { area: {} } },
      { name: "name", selector: { text: {} } },
      { name: "layout", selector: sel(LY.opts(lg)) },
      { name: "tap_action", selector: SHV.tapSel(lg) },
      { name: "theme", selector: sel([["auto", T(lg, "o_auto_theme")], ["light", T(lg, "o_light")], ["dark", T(lg, "o_dark")]]) },
      { name: "animations", selector: WS.animSel(lg) },
      { name: "language", selector: sel([["auto", T(lg, "o_auto_lang")], ...WI.LANGS.map((l) => [l, WI.NAMES[l]])]) },
    ];
  };

  /* Editor: the standard Home Assistant form, with the link to the shared settings on top. */
  class RoomWowEditor extends HTMLElement {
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

  if (!customElements.get("room-wow-editor")) customElements.define("room-wow-editor", RoomWowEditor);
  if (!customElements.get("room-wow-card")) {
    globalThis.__wowDevice.card(RoomWowCard); // a format per device
    customElements.define("room-wow-card", RoomWowCard);
    window.customCards = window.customCards || [];
    window.customCards.push({ type: "room-wow-card", name: "Room WOW Card", description: T(WI.haLang(), "card_desc"), preview: true });
    console.info(`%c ROOM-WOW-CARD %c v${ROOM_VERSION} `, "background:#FF7A00;color:#fff;border-radius:3px 0 0 3px;padding:2px 4px", "background:#0f172a;color:#fff;border-radius:0 3px 3px 0;padding:2px 4px");
  }
})();
