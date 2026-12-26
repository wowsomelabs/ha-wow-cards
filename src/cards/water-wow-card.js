/*
 * Water WOW Card
 * WOW moment: calm, a drop says how many leak sensors keep the house dry, with the main valve
 * and the last leak underneath. When one gets wet, water rises from the bottom of the card, it
 * says where in large type ("Water in Bathroom!"), and one big button closes the water. Opening
 * it again takes a press and hold: never by accident while the leak is still there.
 *
 * Sensors are found by themselves: binary sensors of class moisture, with the battery of the same
 * device. The valve too, but only when it is clearly the main one: a valve or switch named like
 * one ("Main valve", "Llave de paso"), never an irrigation zone; otherwise `valve:` says which.
 * The DOM is built with createElement and textContent only: nothing from Home Assistant ever
 * goes through innerHTML.
 */
(() => {
  const WT_VERSION = "1.0.0";
  const WI = globalThis.__wowI18n; // from wow-core.js (deps: ["core"])
  const WS = globalThis.__wowSettings;
  const LY = globalThis.__wowLayout; // from wow-layout.js (deps: ["layout"])
  const SHV = globalThis.__wowSheet; // from wow-sheet.js (deps: ["sheet"])
  const RGB = { ok: "56,189,248", alarm: "59,130,246", attn: "245,158,11", none: "148,163,184" };
  const MIN = 60e3, HOLD_MS = 700, LOOKBACK = 30 * 864e5;
  // What tells a valve apart: a main shut-off, an irrigation zone or a gas valve.
  const VALVE_RX = /valve|v[aà]lvula|shut.?off|llave de paso|clau de pas|absperr|ventil|klep|kraan|阀/i;
  const MAIN_RX = /main|shut.?off|general|principal|de paso|de pas|haupt|hoofd|总/i;
  const SKIP_RX = /garden|irrigat|sprinkl|lawn|zone|drip|riego|jard[ií]n|aspers|gespa|garten|bewässer|rasen|tuin|sproei|gazon|灌溉|花园|gas/i;

  const I18N = {
    en: {
      title: "Water leaks", calm: "All dry", watching: { one: "{n} sensor watching", other: "{n} sensors watching" },
      attn: { one: "{n} sensor needs attention", other: "{n} sensors need attention" },
      a_wet: "Water in {where}!", since: "Since {time} · {dur}", more: "and {n} more",
      tip_open: "Close the water and unplug anything near it.", tip_none: "Close the main water valve and unplug anything near the water.",
      tip_closed: "The water is off. Dry the area and find where it comes from.",
      k_wet: "Wet", k_dry: "Dry", bat: "Battery {v} %", bat_low: "Low battery", offline: "Offline", missing: "Not found",
      v_open: "Open", v_closed: "Closed since {time}", v_auto: "Closed by itself at {time}", v_auto_leak: "Closed by itself at {time}, on detecting water",
      v_closing: "Closing…", v_opening: "Opening…",
      b_close: "Close", b_close_big: "Close the water", b_open: "Hold to open", d_open: "Press and hold to open the water",
      last: "Last leak: {where} · {ago}",
      none_t: "No water sensors yet", none_s: "Leak sensors in Home Assistant show up here by themselves.",
      l_entities: "Sensors (empty: all of them)", l_valve: "Main valve (empty: find it)", l_invert_valve: "The switch closes when on",
      l_name: "Name", l_battery_low: "Low battery below", l_theme: "Theme", l_language: "Language", l_animations: "Animations",
      o_auto_theme: "Automatic (like Home Assistant)", o_light: "Light", o_dark: "Dark", o_auto_lang: "Automatic (like Home Assistant)",
      card_desc: "Leak sensors and the main valve: all dry at a glance and, on a leak, where and closing the water in one tap.",
    },
    es: {
      title: "Fugas de agua", calm: "Todo seco", watching: { one: "{n} sensor vigilando", other: "{n} sensores vigilando" },
      attn: { one: "{n} sensor necesita atención", other: "{n} sensores necesitan atención" },
      a_wet: "¡Agua en {where}!", since: "Desde las {time} · {dur}", more: "y {n} más",
      tip_open: "Cierra el agua y desenchufa lo que esté cerca.", tip_none: "Cierra la llave de paso y desenchufa lo que esté cerca del agua.",
      tip_closed: "El agua está cerrada. Seca la zona y busca de dónde sale.",
      k_wet: "Mojado", k_dry: "Seco", bat: "Pila al {v} %", bat_low: "Pila baja", offline: "Sin conexión", missing: "No existe",
      v_open: "Abierta", v_closed: "Cerrada desde las {time}", v_auto: "Cerrada sola a las {time}", v_auto_leak: "Cerrada sola a las {time} al detectar agua",
      v_closing: "Cerrando…", v_opening: "Abriendo…",
      b_close: "Cerrar", b_close_big: "Cerrar el agua", b_open: "Mantén para abrir", d_open: "Mantén pulsado para abrir el agua",
      last: "Última fuga: {where} · {ago}",
      none_t: "Aún no hay sensores de agua", none_s: "Los sensores de fugas de Home Assistant aparecen aquí solos.",
      l_entities: "Sensores (vacío: todos)", l_valve: "Llave de paso (vacío: la busca sola)", l_invert_valve: "El interruptor cierra al encenderse",
      l_name: "Nombre", l_battery_low: "Pila baja por debajo de", l_theme: "Tema", l_language: "Idioma", l_animations: "Animaciones",
      o_auto_theme: "Automático (como Home Assistant)", o_light: "Claro", o_dark: "Oscuro", o_auto_lang: "Automático (como Home Assistant)",
      card_desc: "Sensores de fugas y llave de paso: todo seco de un vistazo y, si hay agua, dónde y cerrarla en un toque.",
    },
    ca: {
      title: "Fuites d'aigua", calm: "Tot sec", watching: { one: "{n} sensor vigilant", other: "{n} sensors vigilant" },
      attn: { one: "{n} sensor necessita atenció", other: "{n} sensors necessiten atenció" },
      a_wet: "Aigua a {where}!", since: "Des de les {time} · {dur}", more: "i {n} més",
      tip_open: "Tanca l'aigua i desendolla el que hi hagi a prop.", tip_none: "Tanca la clau de pas i desendolla el que hi hagi a prop de l'aigua.",
      tip_closed: "L'aigua està tancada. Asseca la zona i busca d'on surt.",
      k_wet: "Moll", k_dry: "Sec", bat: "Pila al {v} %", bat_low: "Pila baixa", offline: "Sense connexió", missing: "No existeix",
      v_open: "Oberta", v_closed: "Tancada des de les {time}", v_auto: "Tancada sola a les {time}", v_auto_leak: "Tancada sola a les {time} en detectar aigua",
      v_closing: "Tancant…", v_opening: "Obrint…",
      b_close: "Tancar", b_close_big: "Tancar l'aigua", b_open: "Mantén per obrir", d_open: "Mantén premut per obrir l'aigua",
      last: "Última fuita: {where} · {ago}",
      none_t: "Encara no hi ha sensors d'aigua", none_s: "Els sensors de fuites de Home Assistant apareixen aquí sols.",
      l_entities: "Sensors (buit: tots)", l_valve: "Clau de pas (buit: la busca sola)", l_invert_valve: "L'interruptor tanca en encendre's",
      l_name: "Nom", l_battery_low: "Pila baixa per sota de", l_theme: "Tema", l_language: "Idioma", l_animations: "Animacions",
      o_auto_theme: "Automàtic (com Home Assistant)", o_light: "Clar", o_dark: "Fosc", o_auto_lang: "Automàtic (com Home Assistant)",
      card_desc: "Sensors de fuites i clau de pas: tot sec d'un cop d'ull i, si hi ha aigua, on i tancar-la amb un toc.",
    },
    de: {
      title: "Wasserlecks", calm: "Alles trocken", watching: { one: "{n} Sensor aktiv", other: "{n} Sensoren aktiv" },
      attn: { one: "{n} Sensor braucht Aufmerksamkeit", other: "{n} Sensoren brauchen Aufmerksamkeit" },
      a_wet: "Wasser in {where}!", since: "Seit {time} · {dur}", more: "und {n} weitere",
      tip_open: "Dreh das Wasser ab und zieh die Stecker in der Nähe.", tip_none: "Dreh das Hauptventil zu und zieh die Stecker in der Nähe des Wassers.",
      tip_closed: "Das Wasser ist abgedreht. Trockne die Stelle und such die Ursache.",
      k_wet: "Nass", k_dry: "Trocken", bat: "Batterie {v} %", bat_low: "Batterie schwach", offline: "Offline", missing: "Nicht gefunden",
      v_open: "Offen", v_closed: "Geschlossen seit {time}", v_auto: "Selbst geschlossen um {time}", v_auto_leak: "Um {time} bei Wasser selbst geschlossen",
      v_closing: "Schließt…", v_opening: "Öffnet…",
      b_close: "Schließen", b_close_big: "Wasser abdrehen", b_open: "Halten zum Öffnen", d_open: "Gedrückt halten, um das Wasser zu öffnen",
      last: "Letztes Leck: {where} · {ago}",
      none_t: "Noch keine Wassersensoren", none_s: "Lecksensoren aus Home Assistant erscheinen hier von selbst.",
      l_entities: "Sensoren (leer: alle)", l_valve: "Hauptventil (leer: automatisch)", l_invert_valve: "Der Schalter schließt, wenn er an ist",
      l_name: "Name", l_battery_low: "Batterie schwach unter", l_theme: "Design", l_language: "Sprache", l_animations: "Animationen",
      o_auto_theme: "Automatisch (wie Home Assistant)", o_light: "Hell", o_dark: "Dunkel", o_auto_lang: "Automatisch (wie Home Assistant)",
      card_desc: "Lecksensoren und Hauptventil: alles trocken auf einen Blick und bei einem Leck wo, und Wasser abdrehen mit einem Tipp.",
    },
    nl: {
      title: "Waterlekken", calm: "Alles droog", watching: { one: "{n} sensor actief", other: "{n} sensoren actief" },
      attn: { one: "{n} sensor vraagt aandacht", other: "{n} sensoren vragen aandacht" },
      a_wet: "Water in {where}!", since: "Sinds {time} · {dur}", more: "en {n} meer",
      tip_open: "Draai het water dicht en haal stekkers in de buurt eruit.", tip_none: "Draai de hoofdkraan dicht en haal stekkers bij het water eruit.",
      tip_closed: "Het water is dicht. Droog de plek en zoek waar het vandaan komt.",
      k_wet: "Nat", k_dry: "Droog", bat: "Batterij {v} %", bat_low: "Batterij bijna leeg", offline: "Offline", missing: "Niet gevonden",
      v_open: "Open", v_closed: "Dicht sinds {time}", v_auto: "Zelf dichtgegaan om {time}", v_auto_leak: "Om {time} zelf dichtgegaan bij water",
      v_closing: "Sluit…", v_opening: "Opent…",
      b_close: "Sluiten", b_close_big: "Water dichtdraaien", b_open: "Vasthouden om te openen", d_open: "Houd ingedrukt om het water te openen",
      last: "Laatste lek: {where} · {ago}",
      none_t: "Nog geen watersensoren", none_s: "Lekkagesensoren uit Home Assistant verschijnen hier vanzelf.",
      l_entities: "Sensoren (leeg: allemaal)", l_valve: "Hoofdkraan (leeg: zelf zoeken)", l_invert_valve: "De schakelaar sluit als hij aan staat",
      l_name: "Naam", l_battery_low: "Batterij bijna leeg onder", l_theme: "Thema", l_language: "Taal", l_animations: "Animaties",
      o_auto_theme: "Automatisch (zoals Home Assistant)", o_light: "Licht", o_dark: "Donker", o_auto_lang: "Automatisch (zoals Home Assistant)",
      card_desc: "Lekkagesensoren en hoofdkraan: alles droog in één oogopslag en bij een lek waar, en het water dicht met één tik.",
    },
    "zh-Hans": {
      title: "漏水", calm: "一切干燥", watching: { one: "{n} 个传感器监控中", other: "{n} 个传感器监控中" },
      attn: { one: "{n} 个传感器需要注意", other: "{n} 个传感器需要注意" },
      a_wet: "{where}有水！", since: "自 {time} 起 · {dur}", more: "还有 {n} 个",
      tip_open: "关闭总水阀，并拔掉附近电器的插头。", tip_none: "关闭总水阀，并拔掉靠近水的电器插头。",
      tip_closed: "总水阀已关闭。擦干该区域，并查找漏水来源。",
      k_wet: "有水", k_dry: "干燥", bat: "电量 {v}%", bat_low: "电量低", offline: "离线", missing: "未找到",
      v_open: "已打开", v_closed: "自 {time} 起关闭", v_auto: "{time} 自动关闭", v_auto_leak: "{time} 检测到漏水后自动关闭",
      v_closing: "正在关闭…", v_opening: "正在打开…",
      b_close: "关闭", b_close_big: "关闭总水阀", b_open: "长按打开", d_open: "长按以打开总水阀",
      last: "上次漏水：{where} · {ago}",
      none_t: "还没有漏水传感器", none_s: "Home Assistant 中的漏水传感器会自动显示在这里。",
      l_entities: "传感器（留空：全部）", l_valve: "总阀（留空：自动查找）", l_invert_valve: "开关打开时阀门关闭",
      l_name: "名称", l_battery_low: "电量低于", l_theme: "主题", l_language: "语言", l_animations: "动画",
      o_auto_theme: "自动（跟随 Home Assistant）", o_light: "浅色", o_dark: "深色", o_auto_lang: "自动（跟随 Home Assistant）",
      card_desc: "漏水传感器和总阀：一眼看清是否干燥；一旦漏水，显示位置，一键关闭总水阀。",
    },
  };

  /* The fullscreen view's texts. */
  const SHT = {
    "en": {"w_none": {"one": "The sensor stayed <o>dry</o> in {r}.", "other": "No leaks in {r}: <o>all {n} sensors stayed dry</o>."}, "w_some": {"one": "<w>One leak</w> in {r}.", "other": "<w>{n} leaks</w> in {r}."}, "w_last": " The last one: <b>{where}</b>, {when}, wet for {d}.", "w_off": {"one": " One sensor was offline for a while.", "other": " {n} sensors were offline for a while."}, "w_valve": {"one": " The main valve closed once.", "other": " The main valve closed {n} times."}, "w_lanes": "Each sensor", "w_list": "Leaks", "w_sum": "Summary", "w_s_n": "Leaks", "w_s_long": "Longest", "w_s_watch": "Watching", "w_s_off": "Offline", "w_s_valve": "Valve closed", "w_offline": "Offline", "w_closed": "Valve closed"},
    "es": {"w_none": {"one": "El sensor siguió <o>seco</o> en {r}.", "other": "Ninguna fuga en {r}: <o>los {n} sensores siguieron secos</o>."}, "w_some": {"one": "<w>Una fuga</w> en {r}.", "other": "<w>{n} fugas</w> en {r}."}, "w_last": " La última: <b>{where}</b>, el {when}, mojado durante {d}.", "w_off": {"one": " Un sensor se quedó sin conexión un rato.", "other": " {n} sensores se quedaron sin conexión un rato."}, "w_valve": {"one": " La llave de paso se cerró una vez.", "other": " La llave de paso se cerró {n} veces."}, "w_lanes": "Cada sensor", "w_list": "Fugas", "w_sum": "Resumen", "w_s_n": "Fugas", "w_s_long": "La más larga", "w_s_watch": "Vigilando", "w_s_off": "Sin conexión", "w_s_valve": "Llave cerrada", "w_offline": "Sin conexión", "w_closed": "Llave cerrada"},
    "ca": {"w_none": {"one": "El sensor va seguir <o>sec</o> en {r}.", "other": "Cap fuita en {r}: <o>els {n} sensors van seguir secs</o>."}, "w_some": {"one": "<w>Una fuita</w> en {r}.", "other": "<w>{n} fuites</w> en {r}."}, "w_last": " L'última: <b>{where}</b>, el {when}, mullat durant {d}.", "w_off": {"one": " Un sensor es va quedar sense connexió una estona.", "other": " {n} sensors es van quedar sense connexió una estona."}, "w_valve": {"one": " La clau de pas es va tancar una vegada.", "other": " La clau de pas es va tancar {n} vegades."}, "w_lanes": "Cada sensor", "w_list": "Fuites", "w_sum": "Resum", "w_s_n": "Fuites", "w_s_long": "La més llarga", "w_s_watch": "Vigilant", "w_s_off": "Sense connexió", "w_s_valve": "Clau tancada", "w_offline": "Sense connexió", "w_closed": "Clau tancada"},
    "de": {"w_none": {"one": "Der Sensor blieb in {r} <o>trocken</o>.", "other": "Keine Lecks in {r}: <o>alle {n} Sensoren blieben trocken</o>."}, "w_some": {"one": "<w>Ein Leck</w> in {r}.", "other": "<w>{n} Lecks</w> in {r}."}, "w_last": " Das letzte: <b>{where}</b>, {when}, {d} lang nass.", "w_off": {"one": " Ein Sensor war eine Weile offline.", "other": " {n} Sensoren waren eine Weile offline."}, "w_valve": {"one": " Das Hauptventil hat einmal geschlossen.", "other": " Das Hauptventil hat {n}-mal geschlossen."}, "w_lanes": "Jeder Sensor", "w_list": "Lecks", "w_sum": "Übersicht", "w_s_n": "Lecks", "w_s_long": "Längstes", "w_s_watch": "Aktiv", "w_s_off": "Offline", "w_s_valve": "Ventil zu", "w_offline": "Offline", "w_closed": "Ventil zu"},
    "nl": {"w_none": {"one": "De sensor bleef <o>droog</o> in {r}.", "other": "Geen lekken in {r}: <o>alle {n} sensoren bleven droog</o>."}, "w_some": {"one": "<w>Eén lek</w> in {r}.", "other": "<w>{n} lekken</w> in {r}."}, "w_last": " Het laatste: <b>{where}</b>, {when}, {d} nat.", "w_off": {"one": " Eén sensor was een tijdje offline.", "other": " {n} sensoren waren een tijdje offline."}, "w_valve": {"one": " De hoofdkraan ging één keer dicht.", "other": " De hoofdkraan ging {n} keer dicht."}, "w_lanes": "Elke sensor", "w_list": "Lekken", "w_sum": "Overzicht", "w_s_n": "Lekken", "w_s_long": "Langste", "w_s_watch": "Actief", "w_s_off": "Offline", "w_s_valve": "Kraan dicht", "w_offline": "Offline", "w_closed": "Kraan dicht"},
    "zh-Hans": {"w_none": "{r}内没有漏水：<o>{n} 个传感器都保持干燥</o>。", "w_some": "{r}内有 <w>{n} 次漏水</w>。", "w_last": "最近一次：<b>{where}</b>，{when}，持续 {d}。", "w_off": "有 {n} 个传感器曾短暂离线。", "w_valve": "总阀关闭了 {n} 次。", "w_lanes": "每个传感器", "w_list": "漏水记录", "w_sum": "概览", "w_s_n": "漏水", "w_s_long": "最长", "w_s_watch": "值守中", "w_s_off": "离线", "w_s_valve": "阀门关闭", "w_offline": "离线", "w_closed": "阀门关闭"},
  };
  for (const l in SHT) Object.assign(I18N[l], SHT[l]);
  const T = (lg, k, v) => WI.t(I18N, lg, k, v);

  /* Icons: stroke paths on a 24 × 24 grid, drawn with createElementNS. */
  const ICONS = {
    drop: ["M12 3.5s-6 6.6-6 11a6 6 0 0 0 12 0c0-4.4-6-11-6-11z"],
    wet: ["M12 3.5s-6 6.6-6 11a6 6 0 0 0 12 0c0-4.4-6-11-6-11z", "M9 15a3 3 0 0 0 3 3"],
    valve: ["M4 14h4v-3h8v3h4", "M4 18h16", "M12 11V6", "M8.5 6h7"],
    battery: ["M5 8h12a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z", "M21 11v2", "M7 11v2"],
    off: ["M5 12.5a10 10 0 0 1 4-2.4", "M14.5 10a10 10 0 0 1 4.5 2.5", "M8.5 16a5 5 0 0 1 7 0", "M12 19.5h.01", "M3 3l18 18"],
    search: ["M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z", "m20 20-4-4"],
  };
  const NS = "http://www.w3.org/2000/svg";
  function icon(name) {
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("aria-hidden", "true");
    s.classList.add("ico");
    for (const d of ICONS[name] || ICONS.drop) {
      const p = document.createElementNS(NS, "path");
      p.setAttribute("d", d);
      s.append(p);
    }
    return s;
  }
  function el(tag, cls, parent, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.append(e);
    return e;
  }
  const vibrate = (ms) => { try { navigator.vibrate?.(ms); } catch (e) { /* no vibration */ } };

  // Trailing words that only repeat what the card already says ("Kitchen sink leak sensor" → "Kitchen sink").
  const TAIL = /\s+(wet|leak|leak sensor|leak detector|water|water sensor|water leak|moisture|flood|sensor|detector|fuga|fugas|sensor de agua|sensor de fugas|inundación|fuita|aigua|wasser|leck|wassermelder|lek|lekkage|漏水|传感器)$/iu;
  const tidy = (n) => { let s = String(n || "").trim(), o; do { o = s; s = s.replace(TAIL, ""); } while (s !== o && s); return s || String(n || ""); };

  function isDark(hass, cfg) {
    const t = cfg?.theme;
    if (t === "dark") return true;
    if (t === "light") return false;
    const d = hass?.themes?.darkMode;
    if (typeof d === "boolean") return d;
    try { return window.matchMedia("(prefers-color-scheme: dark)").matches; } catch (e) { return true; }
  }
  const reduceMotion = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };

  /* Press and hold to confirm; Enter from the keyboard confirms at once. */
  function bindHold(btn, o) {
    let t = null, fired = false;
    const stop = () => { clearTimeout(t); t = null; btn.classList.remove("holding"); };
    btn.addEventListener("pointerdown", (e) => {
      fired = false;
      if (!o.need()) return;
      try { btn.setPointerCapture(e.pointerId); } catch (x) { /* pointer capture unavailable */ }
      btn.classList.add("holding");
      vibrate(6);
      t = setTimeout(() => { t = null; fired = true; btn.classList.remove("holding"); vibrate(18); o.fire(); }, HOLD_MS);
    });
    btn.addEventListener("pointerup", stop);
    btn.addEventListener("pointercancel", stop);
    btn.addEventListener("contextmenu", (e) => e.preventDefault());
    btn.addEventListener("click", (e) => {
      if (fired) { fired = false; return; }
      if (o.need()) { if (e.detail === 0) o.fire(); return; }
      vibrate(8); o.fire();
    });
  }

  const CSS = `
:host{display:block}
ha-card{display:block;position:relative;overflow:hidden;height:100%;box-sizing:border-box;isolation:isolate;border-radius:var(--ha-card-border-radius,12px);border:1px solid rgba(255,255,255,.07);box-shadow:var(--ha-card-box-shadow,none);color:#fff;container-type:inline-size;font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased;transition:border-color .6s;--rgb:${RGB.none};--k:.1;--acc:rgb(var(--rgb))}
.bg{position:absolute;inset:0;background:linear-gradient(155deg,#1e212b 0%,#111318 100%);z-index:-3}
.glow{position:absolute;inset:-30% -10% auto -20%;height:200px;background:radial-gradient(55% 60% at 18% 40%,rgba(var(--rgb),.6),transparent 70%);opacity:var(--k);transition:opacity .8s;z-index:-2;pointer-events:none}
.water{position:absolute;left:0;right:0;bottom:0;height:0;opacity:0;z-index:-1;pointer-events:none;background:linear-gradient(180deg,rgba(56,189,248,.26),rgba(37,99,235,.5));transition:height 2.4s cubic-bezier(.2,.7,.2,1),opacity .6s}
.water::before{content:"";position:absolute;left:0;right:0;top:-9px;height:10px;background:radial-gradient(14px 9px at 14px 10px,rgba(56,189,248,.26) 97%,transparent) 0 0/28px 10px repeat-x}
.alarm .water{height:46%;opacity:1}
.alarm .water::before{animation:wave 2.6s linear infinite}
.alarm{--rgb:${RGB.alarm};--k:.6;border-color:rgba(var(--rgb),.5)}
.alarm .bg{background:linear-gradient(155deg,#0d2a52 0%,#07142a 100%)}
.alarm .glow{animation:breathe 2.4s ease-in-out infinite}
.calm{--rgb:${RGB.ok};--k:.14}
.attn{--rgb:${RGB.attn};--k:.18}
.in{padding:14px 14px 12px}
.hd{display:flex;align-items:center;gap:12px;min-height:46px}
.hi{width:46px;height:46px;border-radius:14px;display:grid;place-items:center;background:rgba(var(--rgb),.16);color:var(--acc);flex:none;transition:background .6s,color .6s}
.hi .ico{width:24px;height:24px}
.ico{fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
.ht{flex:1;min-width:0}
.tt{font-size:15px;font-weight:600;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sm{font-size:12.5px;line-height:1.35;margin-top:2px;color:var(--acc);font-weight:500}
.none .sm{color:inherit;opacity:.68;font-weight:400}
.alarm .tt{font-size:20px;font-weight:700;letter-spacing:-.01em}
.alarm .sm{color:#bfdbfe}
.tip{display:none;margin:12px 0 0;padding:10px 12px;border-radius:12px;background:rgba(var(--rgb),.18);font-size:13.5px;line-height:1.4}
.alarm .tip{display:block}
.vl{display:none;align-items:center;gap:10px;margin-top:12px;padding:8px 8px 8px 10px;border-radius:12px;background:rgba(255,255,255,.05)}
.vl.on{display:flex}
.vn{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:9px;flex:1;min-width:0;cursor:pointer;border-radius:8px}
.vn .ico{width:20px;height:20px;flex:none;color:var(--acc)}
.vn b{display:block;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vn span{display:block;font-size:11.5px;opacity:.75}
.vn>div{min-width:0}
.act{all:unset;box-sizing:border-box;position:relative;overflow:hidden;flex:none;display:flex;align-items:center;justify-content:center;min-height:40px;padding:0 14px;border-radius:12px;background:rgba(255,255,255,.1);font-size:13px;font-weight:600;cursor:pointer;user-select:none;-webkit-user-select:none;touch-action:none;transition:transform .15s,background .2s}
.act:hover{background:rgba(255,255,255,.16)}
.act:active{transform:scale(.97)}
.act[hidden]{display:none}
.act::after{content:"";position:absolute;inset:0;background:currentColor;opacity:.18;transform:scaleX(0);transform-origin:left}
.act.holding::after{transform:scaleX(1);transition:transform ${HOLD_MS}ms linear}
.vl.big{flex-wrap:wrap;background:none;padding:0}
.vl.big .act{flex:1 0 100%;min-height:52px;background:#fff;color:#1e3a8a;font-size:16px}
.act:focus-visible,.vn:focus-visible,.chip:focus-visible{outline:2px solid #fff;outline-offset:2px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:8px;margin-top:12px}
.grid:empty{display:none}
.chip{all:unset;box-sizing:border-box;position:relative;overflow:hidden;isolation:isolate;display:flex;align-items:center;gap:9px;min-height:48px;padding:7px 10px;border-radius:12px;background:rgba(255,255,255,.05);cursor:pointer;--c:${RGB.ok};transition:background .2s}
.chip:hover{background:rgba(255,255,255,.09)}
.chip .ico{width:18px;height:18px;flex:none;color:rgb(var(--c))}
.chip b{display:block;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.chip span{display:block;font-size:11.5px;opacity:.75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.chip>div{min-width:0}
.chip.alarm{--c:191,219,254;background:rgba(59,130,246,.22)}
.chip.alarm::before{content:"";position:absolute;inset:auto 0 0;height:100%;z-index:-1;background:rgba(59,130,246,.45);animation:flood 1.6s cubic-bezier(.2,.7,.2,1)}
.chip.alarm span{opacity:1;color:#dbeafe;font-weight:600}
.chip.attn{--c:${RGB.attn}}
.chip.attn span{opacity:1;color:rgb(var(--c))}
.ft{margin:10px 2px 0;font-size:11.5px;opacity:.65}
.ft:empty,.alarm .ft{display:none}
.lt{color:#0f172a;border-color:rgba(15,23,42,.08)}
.lt .bg{background:linear-gradient(155deg,#ffffff 0%,#f3f5f9 100%)}
.lt .glow{opacity:calc(var(--k) * .55)}
.lt .hi,.lt .sm,.lt .vn .ico{color:color-mix(in srgb,rgb(var(--rgb)) 62%,#000)}
.lt .chip.attn span{color:color-mix(in srgb,rgb(var(--c)) 62%,#000)}
.lt .chip,.lt .vl{background:rgba(15,23,42,.04)}
.lt .chip:hover{background:rgba(15,23,42,.08)}
.lt .chip .ico{color:color-mix(in srgb,rgb(var(--c)) 70%,#000)}
.lt .act{background:rgba(15,23,42,.07)}
.lt .act:hover{background:rgba(15,23,42,.12)}
.lt .ft{opacity:.75}
.lt.alarm{color:#fff}
.lt.alarm .bg{background:linear-gradient(155deg,#1d4ed8 0%,#1e3a8a 100%)}
.lt.alarm .hi{color:#fff;background:rgba(255,255,255,.18)}
.lt.alarm .sm,.lt.alarm .chip span{color:#fff;opacity:.92}
.lt.alarm .chip,.lt.alarm .vl{background:rgba(255,255,255,.12)}
.lt.alarm .vl.big{background:none}
.lt.alarm .chip .ico,.lt.alarm .vn .ico{color:#fff}
.lt.alarm .tip{background:rgba(0,0,0,.18)}
.lt .act:focus-visible,.lt .vn:focus-visible,.lt .chip:focus-visible{outline-color:#0f172a}
.lt.alarm .act:focus-visible,.lt.alarm .vn:focus-visible,.lt.alarm .chip:focus-visible{outline-color:#fff}
.pop .hi{animation:pop .45s cubic-bezier(.2,.9,.3,1.4)}
@keyframes breathe{50%{opacity:calc(var(--k) * .45)}}
@keyframes wave{to{background-position-x:28px}}
@keyframes flood{from{transform:translateY(100%)}}
@keyframes pop{from{transform:scale(.8);opacity:.5}to{transform:none;opacity:1}}
.paused *,.paused ::before{animation-play-state:paused!important}
.still *,.still ::before,.still ::after{animation:none!important;transition:none!important}
@container (max-width:300px){.in{padding:12px 10px 10px}.grid{grid-template-columns:1fr 1fr}.alarm .tt{font-size:17px}}
${LY.CSS}
.f-row .vn,.f-row .tip,.f-row .grid,.f-row .ft,.f-compact .tip,.f-compact .grid,.f-compact .ft,.f-tile .ft,.f-tile.alarm .grid,.f-wide .ft{display:none!important}
.f-compact .hd,.f-tile .hd,.f-wide .hd{min-height:36px}
.f-compact .hi .ico,.f-tile .hi .ico,.f-wide .hi .ico{width:20px;height:20px}
.f-compact.alarm .tt,.f-tile.alarm .tt,.f-wide.alarm .tt{font-size:17px}
.f-compact .vl,.f-tile .vl,.f-wide .vl{margin-top:8px}
.f-compact .vl.big .act,.f-tile .vl.big .act,.f-wide .vl.big .act{min-height:40px;font-size:14px}
.f-compact .sm,.f-tile .sm,.f-wide .sm{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.f-row.alarm .hi,.f-wide.alarm .grid{display:none!important}
.f-row.alarm .sm{display:none}
.f-row.alarm .ht .tt{white-space:normal;line-height:1.15;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.f-compact .vl.big .vn,.f-tile .vl.big .vn,.f-wide .vl.big .vn{display:none}
.f-tile .grid{grid-auto-rows:48px;max-height:48px;overflow:hidden;margin-top:8px}
.f-tile .tip{margin-top:8px;padding:8px 10px;font-size:12.5px}
.f-row .tt,.f-row.alarm .tt{font-size:14px;white-space:nowrap}
.f-row .sm{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.f-row .vl{margin:0;padding:0;background:none;flex:none}
.f-row .vl .act,.f-row .vl.big .act{flex:none;min-height:34px;padding:0 12px;font-size:13px}
.f-wide .in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:16px;align-content:center}
.f-wide .hd,.f-wide .vl{grid-column:1}
.f-wide .tip,.f-wide .grid{grid-column:2;grid-row:1/3;margin:0;align-self:center}
.f-wide .grid{grid-template-columns:1fr 1fr;grid-auto-rows:48px;max-height:104px;overflow:hidden}
`;

  class WaterWowCard extends HTMLElement {
    static getConfigElement() { return document.createElement("water-wow-editor"); }

    static getStubConfig() { return {}; }

    setConfig(c) {
      c = c || {};
      const ents = typeof c.entities === "string" ? [c.entities] : Array.isArray(c.entities) ? c.entities.map((e) => (typeof e === "string" ? e : e?.entity)).filter(Boolean) : [];
      this._config = { theme: "auto", battery_low: 20, ...c, entities: ents };
      this._config.animations = WS.anim(this, c); // card > device > home > default
      this._ids = null; this._key = null; this._lastAt = 0;
      this._build();
      if (this._hass) { this._find(); this._update(); } // a new config shows at once, not at the next state change
    }

    set hass(h) {
      WS.hass(h);
      const old = this._hass;
      this._hass = h;
      if (!this._card) return;
      // Look for sensors again when the registry changes, an entity appears or once a minute.
      if (!this._ids || h.entities !== old?.entities || Date.now() - this._idsAt > MIN) this._find();
      // A renamed room or device changes the names on the card without changing any state.
      if (old && (h.areas !== old.areas || h.devices !== old.devices || h.entities !== old.entities)) this._key = null;
      this._update();
    }

    getCardSize() { return LY.ROWS[this._config?.layout] || 3 + Math.ceil((this._ids?.length || 0) / 2); }
    getGridOptions() { return LY.grid(this._config); }

    connectedCallback() {
      this._io = new IntersectionObserver((en) => { this._visible = en[0].isIntersecting; this._pause(); });
      this._io.observe(this);
      this._onVis = () => this._pause();
      document.addEventListener("visibilitychange", this._onVis);
      // Only while water is detected: the "since" line counts the minutes.
      this._tick = setInterval(() => { if (this._since && this._visible && !document.hidden) this._sinceText(); }, 30e3);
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
      el("div", "water", card);
      const inner = el("div", "in", card);
      const hd = el("div", "hd", inner);
      const hi = el("div", "hi", hd);
      const ht = el("div", "ht", hd);
      const tt = el("div", "tt", ht);
      const sm = el("div", "sm", ht);
      sm.setAttribute("role", "status");
      const tip = el("p", "tip", inner);
      const vl = el("div", "vl", inner);
      const vn = el("button", "vn", vl);
      vn.type = "button";
      const act = el("button", "act", vl);
      act.type = "button";
      bindHold(act, { need: () => this._vClosed, fire: () => this._valve(this._vClosed) });
      const grid = el("div", "grid", inner);
      const ft = el("p", "ft", inner);
      const info = (id) => id && this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: id } }));
      grid.addEventListener("click", (e) => info(e.target.closest?.(".chip")?.dataset.id));
      vn.addEventListener("click", () => info(this._v));
      this._card = card;
      SHV.bind(this, card);
      this._e = { hi, tt, sm, tip, vl, vn, act, grid, ft };
      this._visible = true;
    }

    /* Sensors, the battery of each one's device, and the main valve. */
    _find() {
      const h = this._hass, reg = h.entities || {}, st = h.states, c = this._config;
      const dcOf = (id) => st[id]?.attributes?.device_class;
      const ids = c.entities.length
        ? c.entities
        : Object.keys(st).filter((id) => id.startsWith("binary_sensor.") && dcOf(id) === "moisture" && !reg[id]?.hidden_by).sort();
      const devs = new Set(ids.map((id) => reg[id]?.device_id).filter(Boolean));
      const batOfDev = {};
      if (devs.size) {
        for (const r of Object.values(reg)) {
          if (!devs.has(r.device_id) || batOfDev[r.device_id]) continue;
          const id = r.entity_id;
          if (dcOf(id) === "battery" && (id.startsWith("sensor.") || id.startsWith("binary_sensor."))) batOfDev[r.device_id] = id;
        }
      }
      this._ids = ids;
      this._bat = Object.fromEntries(ids.map((id) => [id, batOfDev[reg[id]?.device_id]]).filter(([, b]) => b));
      this._v = /^(none|off|no|false)$/i.test(String(c.valve)) || c.valve === false ? null : c.valve || this._findValve();
      this._idsAt = Date.now();
    }

    /* Only a valve that is clearly the main one: named like it, or the only water valve in the house. */
    _findValve() {
      const h = this._hass, st = h.states;
      const text = (id) => {
        const d = h.devices?.[h.entities?.[id]?.device_id];
        return `${id} ${st[id]?.attributes?.friendly_name || ""} ${d?.name_by_user || d?.name || ""} ${d?.model || ""}`;
      };
      const cands = Object.keys(st).filter((id) => {
        const dc = st[id]?.attributes?.device_class, t = text(id);
        if (h.entities?.[id]?.hidden_by || SKIP_RX.test(t)) return false;
        if (id.startsWith("valve.")) return dc === "water" || (!dc && VALVE_RX.test(t));
        return id.startsWith("switch.") && VALVE_RX.test(t);
      }).sort();
      return cands.find((id) => MAIN_RX.test(text(id))) || (cands.length === 1 ? cands[0] : null);
    }

    _place(id, s) {
      const h = this._hass, r = h.entities?.[id];
      const aid = r?.area_id || h.devices?.[r?.device_id]?.area_id;
      return h.areas?.[aid]?.name || tidy(s?.attributes?.friendly_name || id.split(".")[1].replace(/_/g, " "));
    }

    _model() {
      const h = this._hass, st = h.states, low = Number(this._config.battery_low) || 20;
      const items = this._ids.map((id) => {
        const s = st[id];
        const it = { id, place: this._place(id, s), since: Date.parse(s?.last_changed) || Date.now() };
        const b = st[this._bat[id]];
        let bl = null;
        if (b && b.state !== "unavailable" && b.state !== "unknown") {
          if (b.entity_id.startsWith("binary_sensor.")) { if (b.state === "on") bl = this._t("bat_low"); }
          else if (+b.state <= low) bl = this._t("bat", { v: Math.round(+b.state) });
        }
        if (!s) Object.assign(it, { st: "attn", sub: this._t("missing"), ic: "search" });
        else if (s.state === "on") Object.assign(it, { st: "alarm", sub: this._t("k_wet"), ic: "wet" });
        else if (s.state === "unavailable" || s.state === "unknown") Object.assign(it, { st: "attn", sub: this._t("offline"), ic: "off" });
        else if (bl) Object.assign(it, { st: "attn", sub: bl, ic: "battery" });
        else Object.assign(it, { st: "ok", sub: this._t("k_dry"), ic: "drop" });
        return it;
      });
      // Two sensors in one room: their own names tell them apart.
      const seen = {};
      for (const it of items) seen[it.place] = (seen[it.place] || 0) + 1;
      for (const it of items) if (seen[it.place] > 1) it.place = tidy(st[it.id]?.attributes?.friendly_name) || it.place;
      const rank = { alarm: 0, attn: 1, ok: 2 };
      items.sort((a, b) => rank[a.st] - rank[b.st] || (a.st === "alarm" ? a.since - b.since : 0) || a.place.localeCompare(b.place));
      return items;
    }

    _update() {
      const h = this._hass;
      if (!h || !this._ids) return;
      const dark = isDark(h, this._config), v = h.states[this._v];
      const key = [this._lg, dark, this._config.animations, this._v, v?.state, v?.last_changed, v?.attributes?.friendly_name, this._last?.t,
        ...this._ids.map((id) => {
          const s = h.states[id], b = h.states[this._bat[id]];
          return `${s?.state}${s?.last_changed}${s?.attributes?.friendly_name}${b?.state}`;
        })].join("|");
      if (key === this._key) return;
      const wasAlarm = this._card.classList.contains("alarm");
      this._key = key;
      this._render(dark, wasAlarm);
      // The last leak: again when the sensors change, when a leak ends and every 6 hours.
      if (this._ids.join() !== this._lastIds || Date.now() - this._lastAt > 6 * 3600e3 || (wasAlarm && !this._card.classList.contains("alarm"))) this._fetchLast();
    }

    /* The last leak in the recorder's memory (Home Assistant keeps 10 days unless told otherwise). */
    async _fetchLast() {
      const h = this._hass, ids = this._ids;
      this._lastAt = Date.now();
      this._lastIds = ids.join();
      if (!ids.length || !h.callWS) return;
      try {
        const r = await h.callWS({
          type: "history/history_during_period", start_time: new Date(Date.now() - LOOKBACK).toISOString(),
          entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false,
        });
        let last = null;
        for (const id of ids) {
          for (const e of r?.[id] || []) {
            const t = e.lc != null ? e.lc * 1000 : e.lu != null ? e.lu * 1000 : Date.parse(e.last_changed || e.last_updated);
            if ((e.s ?? e.state) === "on" && !(last?.t >= t)) last = { t, id };
          }
        }
        this._last = last;
        this._key = null;
        this._update();
      } catch (e) { /* no history: the card works without it */ }
    }

    /* Closes or opens the valve; a switch is "on" when the water flows unless invert_valve says otherwise. */
    _valve(open) {
      const id = this._v;
      if (!id) return;
      if (id.startsWith("valve.")) this._hass.callService("valve", open ? "open_valve" : "close_valve", { entity_id: id });
      else this._hass.callService("switch", open !== !!this._config.invert_valve ? "turn_on" : "turn_off", { entity_id: id });
      this._pending = { open, at: Date.now() };
      this._key = null;
      this._update();
      // A valve that never answers goes back to its real state.
      clearTimeout(this._pendT);
      this._pendT = setTimeout(() => { this._key = null; this._update(); }, 20.5e3);
    }

    _render(dark, wasAlarm) {
      const { hi, tt, sm, tip, grid, ft } = this._e, c = this._config, card = this._card;
      const items = this._model();
      const alarms = items.filter((i) => i.st === "alarm"), attn = items.filter((i) => i.st === "attn");
      const mode = !items.length ? "none" : alarms.length ? "alarm" : attn.length ? "attn" : "calm";
      card.className = `${mode} f-${LY.of(this._config)}`;
      card.classList.toggle("lt", !dark);
      card.classList.toggle("still", c.animations === false || reduceMotion());
      this._pause();
      this._since = null;
      const valve = this._renderValve(mode, alarms);
      let ic;
      if (mode === "alarm") {
        const places = [...new Set(alarms.map((i) => i.place))];
        let where = places.slice(0, 2);
        try { where = new Intl.ListFormat(this._lg, { type: "conjunction" }).format(where); } catch (e) { where = where.join(", "); }
        tt.textContent = this._t("a_wet", { where });
        this._since = alarms[0].since;
        this._rest = Math.max(0, places.length - 2);
        this._sinceText();
        tip.textContent = this._t(valve === "closed" ? "tip_closed" : valve === "open" ? "tip_open" : "tip_none");
        ic = "wet";
      } else if (mode === "none") {
        tt.textContent = this._t("none_t");
        sm.textContent = this._t("none_s");
        ic = "search";
      } else {
        tt.textContent = c.name || this._t("title");
        sm.textContent = mode === "attn" ? this._t("attn", { n: attn.length }) : `${this._t("calm")} · ${this._t("watching", { n: items.length })}`;
        ic = mode === "attn" ? attn[0].ic : "drop";
      }
      hi.replaceChildren(icon(ic));
      // The drop pops back when the leak is over: the house is dry again.
      if (wasAlarm && mode !== "alarm" && card.animate && c.animations !== false && !reduceMotion()) {
        card.classList.add("pop");
        clearTimeout(this._popT);
        this._popT = setTimeout(() => card.classList.remove("pop"), 500);
      }
      grid.replaceChildren(...items.map((it) => {
        const b = el("button", `chip ${it.st}`);
        b.type = "button";
        b.dataset.id = it.id;
        const d = document.createElement("div");
        el("b", null, d, it.place);
        el("span", null, d, it.sub);
        b.append(icon(it.ic), d);
        return b;
      }));
      const l = this._last;
      ft.textContent = l && mode !== "none" ? this._t("last", { where: this._place(l.id, this._hass.states[l.id]), ago: WI.ago(Date.now() - l.t, this._lg) }) : "";
      this._sheetView?.refresh();
    }

    /* The fullscreen view: when each one went off over the range, and the valve. */
    _sheet() {
      const c = this._config, E = this._e, items = this._model(), cl = this._card.classList, mode = ["alarm", "attn", "none"].find((m) => cl.contains(m)) || "ok";
      return {
        name: c.name || this._t("title"), sub: mode === "alarm" ? E.sm.textContent : "", rgb: RGB[mode], light: cl.contains("lt"),
        big: mode === "alarm" ? E.tt.textContent : mode === "attn" ? E.sm.textContent : mode === "none" ? E.tt.textContent : this._t("calm"), unit: "",
        chips: items.map((it) => [`${it.place} · ${it.sub}`, it.st === "ok" ? "" : "warn"]),
        ranges: ["7d", "30d", "90d"], range: "30d", entity: items[0]?.id || null, build: (k, t0, t1) => this._sheetBuild(k, t0, t1),
      };
    }

    /* What wow-alerts.js needs to tell a phone about a leak and close the valve. */
    _alertSpec() {
      const c = this._config, h = this._hass, v = h.states[this._v] ? this._v : null, items = this._model(), ids = [...this._ids].sort();
      if (!ids.length) return null;
      const valve = v && (v.startsWith("valve.") ? { id: v, closed: "closed", action: "valve.close_valve" } : { id: v, closed: c.invert_valve ? "on" : "off", action: c.invert_valve ? "switch.turn_on" : "switch.turn_off" });
      return { kind: "water", key: c.entities.length ? `water_${globalThis.__wowAlerts.key(ids)}` : "water", name: c.name || this._t("title"), ids, bat: this._bat, low: Number(c.battery_low) || 20, valve, names: Object.fromEntries(items.map((x) => [x.id, x.place])) };
    }

    _sheetBuild(k, t0, t1) {
      const h = this._hass;
      return SHV.watch(this, k, t0, t1, { rgb: RGB.alarm, valve: this._v && h.states[this._v] ? { id: this._v, name: tidy(h.states[this._v].attributes?.friendly_name) || this._v, closed: (st) => (this._v.startsWith("valve.") ? st === "closed" : st === (this._config.invert_valve ? "on" : "off")) } : null });
    }

    /* The valve row: its state in words and one button. Returns open | closed | moving | null. */
    _renderValve(mode, alarms) {
      const { vl, vn, act } = this._e, h = this._hass, s = h.states[this._v];
      vl.classList.toggle("on", !!s);
      if (!s) { this._vClosed = false; return null; }
      const fl = WI.fmtLang(h, this._config), since = Date.parse(s.last_changed) || Date.now();
      const p = this._pending, sw = !s.entity_id.startsWith("valve.");
      let state = sw ? ((s.state === "on") !== !!this._config.invert_valve ? "open" : "closed") : s.state;
      if (s.state === "unavailable" || s.state === "unknown") state = "off";
      if (p && Date.now() - p.at < 20e3 && (state === "open") !== p.open && state !== "off") state = p.open ? "opening" : "closing";
      else this._pending = null;
      let sub;
      if (state === "open") sub = this._t("v_open");
      else if (state === "closed") {
        // Nobody pressed it: an automation or the valve itself closed it.
        const auto = s.context && !s.context.user_id;
        const leak = alarms.some((a) => a.since <= since + MIN) || (this._last && this._last.t <= since && since - this._last.t < 15 * MIN);
        sub = this._t(auto ? (leak ? "v_auto_leak" : "v_auto") : "v_closed", { time: WI.time(since, fl) });
      } else sub = this._t(state === "off" ? "offline" : `v_${state}`);
      const d = document.createElement("div");
      el("b", null, d, tidy(s.attributes?.friendly_name) || this._v);
      el("span", null, d, sub);
      vn.replaceChildren(icon("valve"), d);
      this._vClosed = state === "closed";
      const big = mode === "alarm" && state === "open";
      vl.classList.toggle("big", big);
      act.hidden = !["open", "closed"].includes(state);
      act.textContent = this._t(state === "closed" ? "b_open" : big ? "b_close_big" : "b_close");
      if (state === "closed") globalThis.__wowA11y?.describe(act, this._t("d_open"));
      else act.removeAttribute("aria-describedby");
      return ["open", "closed"].includes(state) ? state : "moving";
    }

    _sinceText() {
      const lg = this._lg, fl = WI.fmtLang(this._hass, this._config);
      let s = this._t("since", { time: WI.time(this._since, fl), dur: WI.dur(Date.now() - this._since, lg) });
      if (this._rest > 0) s += ` · ${this._t("more", { n: this._rest })}`;
      this._e.sm.textContent = s;
    }
  }

  const ED_DEF = { theme: "auto", language: "auto", battery_low: 20, invert_valve: false , layout: "auto" };
  const edSchema = (lg) => {
    const sel = (o) => ({ select: { mode: "dropdown", options: o.map(([value, label]) => ({ value, label })) } });
    return [
      { name: "entities", selector: { entity: { multiple: true, filter: [{ domain: "binary_sensor", device_class: "moisture" }] } } },
      { name: "valve", selector: { entity: { filter: [{ domain: "valve" }, { domain: "switch" }] } } },
      { name: "invert_valve", selector: { boolean: {} } },
      { type: "grid", name: "", flatten: true, schema: [
        { name: "name", selector: { text: {} } },
        { name: "battery_low", selector: { number: { min: 5, max: 50, step: 5, mode: "box", unit_of_measurement: "%" } } },
      ] },
      { name: "layout", selector: sel(LY.opts(lg)) },
      { name: "tap_action", selector: SHV.tapSel(lg) },
      { name: "theme", selector: sel([["auto", T(lg, "o_auto_theme")], ["light", T(lg, "o_light")], ["dark", T(lg, "o_dark")]]) },
      { name: "animations", selector: WS.animSel(lg) },
      { name: "language", selector: sel([["auto", T(lg, "o_auto_lang")], ...WI.LANGS.map((l) => [l, WI.NAMES[l]])]) },
    ];
  };

  /* Editor: the standard Home Assistant form, with the link to the shared settings on top. */
  class WaterWowEditor extends HTMLElement {
    setConfig(c) { this._config = { ...c }; this._render(); }
    set hass(h) { this._hass = h; this._render(); }
    _emit(v) {
      for (const k of Object.keys(v)) { const x = v[k]; if (x === "" || x == null || (Array.isArray(x) && !x.length) || ED_DEF[k] === x) delete v[k]; }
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

  if (!customElements.get("water-wow-editor")) customElements.define("water-wow-editor", WaterWowEditor);
  if (!customElements.get("water-wow-card")) {
    globalThis.__wowDevice.card(WaterWowCard); // a format per device
    customElements.define("water-wow-card", WaterWowCard);
    window.customCards = window.customCards || [];
    window.customCards.push({ type: "water-wow-card", name: "Water WOW Card", description: T(WI.haLang(), "card_desc"), preview: true });
    console.info(`%c WATER-WOW-CARD %c v${WT_VERSION} `, "background:#FF7A00;color:#fff;border-radius:3px 0 0 3px;padding:2px 4px", "background:#0f172a;color:#fff;border-radius:0 3px 3px 0;padding:2px 4px");
  }
})();
