/*
 * Safety WOW Card
 * WOW moment: calm, a green shield says how many smoke, CO and gas detectors are watching, and
 * points at the one with a low battery or that stopped answering. When one goes off, the whole
 * card turns red and says what and where in large type ("Smoke in Kitchen!"), since when, what
 * to do, and calls the emergency number in one tap.
 *
 * Detectors are found by themselves: binary sensors of class smoke, carbon_monoxide, gas or heat.
 * Their battery comes from the same device in the registries. The DOM is built with
 * createElement and textContent only: nothing from Home Assistant ever goes through innerHTML.
 */
(() => {
  const SF_VERSION = "1.0.0";
  const WI = globalThis.__wowI18n; // from wow-core.js (deps: ["core"])
  const WS = globalThis.__wowSettings;
  const LY = globalThis.__wowLayout; // from wow-layout.js (deps: ["layout"])
  const SHV = globalThis.__wowSheet; // from wow-sheet.js (deps: ["sheet"])
  // The order is the severity: the first alarm in this list leads the card.
  const KINDS = ["smoke", "carbon_monoxide", "gas", "heat"];
  const KIND_ICON = { smoke: "smoke", carbon_monoxide: "smoke", gas: "flame", heat: "heat" };
  // Emergency numbers where 112 is not the usual one; 112 works on any mobile phone elsewhere.
  const EMERGENCY = { US: "911", CA: "911", MX: "911", AU: "000", NZ: "111", CN: "119", JP: "119", KR: "119", TW: "119" };
  const RGB = { ok: "34,197,94", alarm: "239,68,68", attn: "245,158,11", none: "148,163,184" };
  const MIN = 60e3;

  const I18N = {
    en: {
      title: "Smoke & gas", calm: "All safe", watching: { one: "{n} detector watching", other: "{n} detectors watching" },
      attn: { one: "{n} detector needs attention", other: "{n} detectors need attention" },
      a_smoke: "Smoke in {where}!", a_carbon_monoxide: "Carbon monoxide in {where}!", a_gas: "Gas in {where}!", a_heat: "Heat alarm in {where}!",
      since: "Since {time} · {dur}", more: "and {n} more",
      tip_smoke: "Get everyone out and close the doors behind you.", tip_carbon_monoxide: "Open the windows and get everyone outside into fresh air.",
      tip_gas: "Don't touch switches or light anything. Open the windows and get out.", tip_heat: "Check the area from a safe distance.",
      call: "Call {num}", aria_call: "Call the emergency number {num}",
      k_smoke: "Smoke", k_carbon_monoxide: "CO", k_gas: "Gas", k_heat: "Heat",
      bat: "Battery {v} %", bat_low: "Low battery", offline: "Offline", missing: "Not found",
      none_t: "No detectors yet", none_s: "Smoke, CO and gas detectors in Home Assistant show up here by themselves.",
      l_entities: "Detectors (empty: all of them)", l_name: "Name", l_emergency_number: "Emergency number", l_battery_low: "Low battery below",
      l_theme: "Theme", l_language: "Language", l_animations: "Animations",
      o_auto_theme: "Automatic (like Home Assistant)", o_light: "Light", o_dark: "Dark", o_auto_lang: "Automatic (like Home Assistant)",
      card_desc: "Smoke, CO and gas detectors: all calm at a glance and, when one goes off, what, where and a call in one tap.",
    },
    es: {
      title: "Humo y gas", calm: "Todo en orden", watching: { one: "{n} detector vigilando", other: "{n} detectores vigilando" },
      attn: { one: "{n} detector necesita atención", other: "{n} detectores necesitan atención" },
      a_smoke: "¡Humo en {where}!", a_carbon_monoxide: "¡Monóxido de carbono en {where}!", a_gas: "¡Gas en {where}!", a_heat: "¡Calor extremo en {where}!",
      since: "Desde las {time} · {dur}", more: "y {n} más",
      tip_smoke: "Sal de casa con todos y cierra las puertas al salir.", tip_carbon_monoxide: "Abre las ventanas y sal con todos al aire libre.",
      tip_gas: "No toques interruptores ni enciendas fuego. Abre las ventanas y sal.", tip_heat: "Revisa la zona sin acercarte demasiado.",
      call: "Llamar al {num}", aria_call: "Llamar al teléfono de emergencias {num}",
      k_smoke: "Humo", k_carbon_monoxide: "CO", k_gas: "Gas", k_heat: "Calor",
      bat: "Pila al {v} %", bat_low: "Pila baja", offline: "Sin conexión", missing: "No existe",
      none_t: "Aún no hay detectores", none_s: "Los detectores de humo, CO y gas de Home Assistant aparecen aquí solos.",
      l_entities: "Detectores (vacío: todos)", l_name: "Nombre", l_emergency_number: "Teléfono de emergencias", l_battery_low: "Pila baja por debajo de",
      l_theme: "Tema", l_language: "Idioma", l_animations: "Animaciones",
      o_auto_theme: "Automático (como Home Assistant)", o_light: "Claro", o_dark: "Oscuro", o_auto_lang: "Automático (como Home Assistant)",
      card_desc: "Detectores de humo, CO y gas: todo en calma de un vistazo y, si salta uno, qué pasa, dónde y llamar en un toque.",
    },
    ca: {
      title: "Fum i gas", calm: "Tot en ordre", watching: { one: "{n} detector vigilant", other: "{n} detectors vigilant" },
      attn: { one: "{n} detector necessita atenció", other: "{n} detectors necessiten atenció" },
      a_smoke: "Fum a {where}!", a_carbon_monoxide: "Monòxid de carboni a {where}!", a_gas: "Gas a {where}!", a_heat: "Calor extrema a {where}!",
      since: "Des de les {time} · {dur}", more: "i {n} més",
      tip_smoke: "Surt de casa amb tothom i tanca les portes en sortir.", tip_carbon_monoxide: "Obre les finestres i surt amb tothom a l'aire lliure.",
      tip_gas: "No toquis interruptors ni encenguis foc. Obre les finestres i surt.", tip_heat: "Revisa la zona sense acostar-t'hi massa.",
      call: "Truca al {num}", aria_call: "Truca al telèfon d'emergències {num}",
      k_smoke: "Fum", k_carbon_monoxide: "CO", k_gas: "Gas", k_heat: "Calor",
      bat: "Pila al {v} %", bat_low: "Pila baixa", offline: "Sense connexió", missing: "No existeix",
      none_t: "Encara no hi ha detectors", none_s: "Els detectors de fum, CO i gas de Home Assistant apareixen aquí sols.",
      l_entities: "Detectors (buit: tots)", l_name: "Nom", l_emergency_number: "Telèfon d'emergències", l_battery_low: "Pila baixa per sota de",
      l_theme: "Tema", l_language: "Idioma", l_animations: "Animacions",
      o_auto_theme: "Automàtic (com Home Assistant)", o_light: "Clar", o_dark: "Fosc", o_auto_lang: "Automàtic (com Home Assistant)",
      card_desc: "Detectors de fum, CO i gas: tot en calma d'un cop d'ull i, si en salta un, què passa, on i trucar amb un toc.",
    },
    de: {
      title: "Rauch & Gas", calm: "Alles sicher", watching: { one: "{n} Melder aktiv", other: "{n} Melder aktiv" },
      attn: { one: "{n} Melder braucht Aufmerksamkeit", other: "{n} Melder brauchen Aufmerksamkeit" },
      a_smoke: "Rauch in {where}!", a_carbon_monoxide: "Kohlenmonoxid in {where}!", a_gas: "Gas in {where}!", a_heat: "Hitzealarm in {where}!",
      since: "Seit {time} · {dur}", more: "und {n} weitere",
      tip_smoke: "Bring alle nach draußen und schließ die Türen hinter dir.", tip_carbon_monoxide: "Öffne die Fenster und bring alle an die frische Luft.",
      tip_gas: "Keine Schalter betätigen, kein Feuer. Fenster öffnen und raus.", tip_heat: "Prüfe den Bereich aus sicherem Abstand.",
      call: "{num} anrufen", aria_call: "Notrufnummer {num} anrufen",
      k_smoke: "Rauch", k_carbon_monoxide: "CO", k_gas: "Gas", k_heat: "Hitze",
      bat: "Batterie {v} %", bat_low: "Batterie schwach", offline: "Offline", missing: "Nicht gefunden",
      none_t: "Noch keine Melder", none_s: "Rauch-, CO- und Gasmelder aus Home Assistant erscheinen hier von selbst.",
      l_entities: "Melder (leer: alle)", l_name: "Name", l_emergency_number: "Notrufnummer", l_battery_low: "Batterie schwach unter",
      l_theme: "Design", l_language: "Sprache", l_animations: "Animationen",
      o_auto_theme: "Automatisch (wie Home Assistant)", o_light: "Hell", o_dark: "Dunkel", o_auto_lang: "Automatisch (wie Home Assistant)",
      card_desc: "Rauch-, CO- und Gasmelder: alles ruhig auf einen Blick und, wenn einer auslöst, was, wo und Anruf mit einem Tipp.",
    },
    nl: {
      title: "Rook & gas", calm: "Alles veilig", watching: { one: "{n} melder actief", other: "{n} melders actief" },
      attn: { one: "{n} melder vraagt aandacht", other: "{n} melders vragen aandacht" },
      a_smoke: "Rook in {where}!", a_carbon_monoxide: "Koolmonoxide in {where}!", a_gas: "Gas in {where}!", a_heat: "Hittealarm in {where}!",
      since: "Sinds {time} · {dur}", more: "en {n} meer",
      tip_smoke: "Breng iedereen naar buiten en sluit de deuren achter je.", tip_carbon_monoxide: "Zet de ramen open en ga met iedereen naar buiten.",
      tip_gas: "Raak geen schakelaars aan en maak geen vuur. Ramen open en naar buiten.", tip_heat: "Controleer de plek vanaf een veilige afstand.",
      call: "Bel {num}", aria_call: "Bel het alarmnummer {num}",
      k_smoke: "Rook", k_carbon_monoxide: "CO", k_gas: "Gas", k_heat: "Hitte",
      bat: "Batterij {v} %", bat_low: "Batterij bijna leeg", offline: "Offline", missing: "Niet gevonden",
      none_t: "Nog geen melders", none_s: "Rook-, CO- en gasmelders uit Home Assistant verschijnen hier vanzelf.",
      l_entities: "Melders (leeg: allemaal)", l_name: "Naam", l_emergency_number: "Alarmnummer", l_battery_low: "Batterij bijna leeg onder",
      l_theme: "Thema", l_language: "Taal", l_animations: "Animaties",
      o_auto_theme: "Automatisch (zoals Home Assistant)", o_light: "Licht", o_dark: "Donker", o_auto_lang: "Automatisch (zoals Home Assistant)",
      card_desc: "Rook-, CO- en gasmelders: alles rustig in één oogopslag en, als er een afgaat, wat, waar en bellen met één tik.",
    },
    "zh-Hans": {
      title: "烟雾与燃气", calm: "一切安全", watching: { one: "{n} 个探测器监控中", other: "{n} 个探测器监控中" },
      attn: { one: "{n} 个探测器需要注意", other: "{n} 个探测器需要注意" },
      a_smoke: "{where}有烟雾！", a_carbon_monoxide: "{where}有一氧化碳！", a_gas: "{where}燃气泄漏！", a_heat: "{where}高温报警！",
      since: "自 {time} 起 · {dur}", more: "还有 {n} 个",
      tip_smoke: "带所有人离开，并随手关门。", tip_carbon_monoxide: "打开窗户，带所有人到室外呼吸新鲜空气。",
      tip_gas: "不要碰开关或明火。打开窗户，立即离开。", tip_heat: "在安全距离外检查该区域。",
      call: "拨打 {num}", aria_call: "拨打紧急电话 {num}",
      k_smoke: "烟雾", k_carbon_monoxide: "一氧化碳", k_gas: "燃气", k_heat: "高温",
      bat: "电量 {v}%", bat_low: "电量低", offline: "离线", missing: "未找到",
      none_t: "还没有探测器", none_s: "Home Assistant 中的烟雾、一氧化碳和燃气探测器会自动显示在这里。",
      l_entities: "探测器（留空：全部）", l_name: "名称", l_emergency_number: "紧急电话", l_battery_low: "电量低于",
      l_theme: "主题", l_language: "语言", l_animations: "动画",
      o_auto_theme: "自动（跟随 Home Assistant）", o_light: "浅色", o_dark: "深色", o_auto_lang: "自动（跟随 Home Assistant）",
      card_desc: "烟雾、一氧化碳和燃气探测器：一眼看清是否安全；一旦报警，显示是什么、在哪里，一键拨打电话。",
    },
  };

  /* The fullscreen view's texts. */
  const SHT = {
    "en": {"w_none": {"one": "The detector stayed calm in {r}: <o>no alarms</o>.", "other": "No detector went off in {r}: <o>all {n} kept watch</o>."}, "w_some": {"one": "<w>One alarm</w> in {r}.", "other": "<w>{n} alarms</w> in {r}."}, "w_last": " The last one: <b>{where}</b>, {when}, for {d}.", "w_off": {"one": " One detector was offline for a while.", "other": " {n} detectors were offline for a while."}, "w_lanes": "Each detector", "w_list": "Alarms", "w_sum": "Summary", "w_s_n": "Alarms", "w_s_long": "Longest", "w_s_watch": "Watching", "w_s_off": "Offline", "w_offline": "Offline"},
    "es": {"w_none": {"one": "El detector estuvo tranquilo en {r}: <o>ninguna alarma</o>.", "other": "Ningún detector saltó en {r}: <o>los {n} vigilaron</o>."}, "w_some": {"one": "<w>Una alarma</w> en {r}.", "other": "<w>{n} alarmas</w> en {r}."}, "w_last": " La última: <b>{where}</b>, el {when}, durante {d}.", "w_off": {"one": " Un detector se quedó sin conexión un rato.", "other": " {n} detectores se quedaron sin conexión un rato."}, "w_lanes": "Cada detector", "w_list": "Alarmas", "w_sum": "Resumen", "w_s_n": "Alarmas", "w_s_long": "La más larga", "w_s_watch": "Vigilando", "w_s_off": "Sin conexión", "w_offline": "Sin conexión"},
    "ca": {"w_none": {"one": "El detector va estar tranquil en {r}: <o>cap alarma</o>.", "other": "Cap detector no va saltar en {r}: <o>els {n} van vigilar</o>."}, "w_some": {"one": "<w>Una alarma</w> en {r}.", "other": "<w>{n} alarmes</w> en {r}."}, "w_last": " L'última: <b>{where}</b>, el {when}, durant {d}.", "w_off": {"one": " Un detector es va quedar sense connexió una estona.", "other": " {n} detectors es van quedar sense connexió una estona."}, "w_lanes": "Cada detector", "w_list": "Alarmes", "w_sum": "Resum", "w_s_n": "Alarmes", "w_s_long": "La més llarga", "w_s_watch": "Vigilant", "w_s_off": "Sense connexió", "w_offline": "Sense connexió"},
    "de": {"w_none": {"one": "Der Melder blieb in {r} ruhig: <o>kein Alarm</o>.", "other": "In {r} hat kein Melder ausgelöst: <o>alle {n} haben aufgepasst</o>."}, "w_some": {"one": "<w>Ein Alarm</w> in {r}.", "other": "<w>{n} Alarme</w> in {r}."}, "w_last": " Der letzte: <b>{where}</b>, {when}, für {d}.", "w_off": {"one": " Ein Melder war eine Weile offline.", "other": " {n} Melder waren eine Weile offline."}, "w_lanes": "Jeder Melder", "w_list": "Alarme", "w_sum": "Übersicht", "w_s_n": "Alarme", "w_s_long": "Längster", "w_s_watch": "Aktiv", "w_s_off": "Offline", "w_offline": "Offline"},
    "nl": {"w_none": {"one": "De melder bleef in {r} rustig: <o>geen alarm</o>.", "other": "Geen enkele melder ging af in {r}: <o>alle {n} hielden de wacht</o>."}, "w_some": {"one": "<w>Eén alarm</w> in {r}.", "other": "<w>{n} alarmen</w> in {r}."}, "w_last": " De laatste: <b>{where}</b>, {when}, {d} lang.", "w_off": {"one": " Eén melder was een tijdje offline.", "other": " {n} melders waren een tijdje offline."}, "w_lanes": "Elke melder", "w_list": "Alarmen", "w_sum": "Overzicht", "w_s_n": "Alarmen", "w_s_long": "Langste", "w_s_watch": "Actief", "w_s_off": "Offline", "w_offline": "Offline"},
    "zh-Hans": {"w_none": "{r}内没有探测器报警：<o>{n} 个探测器都在值守</o>。", "w_some": "{r}内有 <w>{n} 次报警</w>。", "w_last": "最近一次：<b>{where}</b>，{when}，持续 {d}。", "w_off": "有 {n} 个探测器曾短暂离线。", "w_lanes": "每个探测器", "w_list": "报警记录", "w_sum": "概览", "w_s_n": "报警", "w_s_long": "最长", "w_s_watch": "值守中", "w_s_off": "离线", "w_offline": "离线"},
  };
  for (const l in SHT) Object.assign(I18N[l], SHT[l]);
  const T = (lg, k, v) => WI.t(I18N, lg, k, v);

  /* Icons: stroke paths on a 24 × 24 grid, drawn with createElementNS. */
  const ICONS = {
    shield: ["M12 3 19 6v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6z", "m9 12 2 2 4-4"],
    smoke: ["M7 17.5h9.6a3.6 3.6 0 0 0 .4-7.2 5 5 0 0 0-9.6-1A4.1 4.1 0 0 0 7 17.5z", "M8.5 20.6h7"],
    flame: ["M12 21a6.2 6.2 0 0 0 6.2-6.2c0-3.6-2.6-5.6-3.6-8.8-1.9 1.4-2.9 3.4-2.8 5.6-1-.5-1.8-1.6-2-3C7.4 10 5.8 12.2 5.8 14.8A6.2 6.2 0 0 0 12 21z"],
    heat: ["M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z", "M12 11v6"],
    battery: ["M5 8h12a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z", "M21 11v2", "M7 11v2"],
    off: ["M5 12.5a10 10 0 0 1 4-2.4", "M14.5 10a10 10 0 0 1 4.5 2.5", "M8.5 16a5 5 0 0 1 7 0", "M12 19.5h.01", "M3 3l18 18"],
    phone: ["M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"],
    search: ["M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z", "m20 20-4-4"],
  };
  const NS = "http://www.w3.org/2000/svg";
  function icon(name) {
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("aria-hidden", "true");
    s.classList.add("ico");
    for (const d of ICONS[name] || ICONS.shield) {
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

  // Trailing words that only repeat what the card already says ("Kitchen smoke detector" → "Kitchen").
  const TAIL = /\s+(smoke|smoke detector|smoke alarm|co|co detector|carbon monoxide|gas|gas detector|heat|detector|alarm|sensor|humo|detector de humo|detector de gas|fum|rauch|rauchmelder|melder|rook|rookmelder|melder|烟雾|烟感|探测器)$/iu;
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

  const CSS = `
:host{display:block}
ha-card{display:block;position:relative;overflow:hidden;height:100%;box-sizing:border-box;isolation:isolate;border-radius:var(--ha-card-border-radius,12px);border:1px solid rgba(255,255,255,.07);box-shadow:var(--ha-card-box-shadow,none);color:#fff;container-type:inline-size;font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased;transition:border-color .6s;--rgb:${RGB.none};--k:.1;--acc:rgb(var(--rgb))}
.bg{position:absolute;inset:0;background:linear-gradient(155deg,#1e212b 0%,#111318 100%);z-index:-3}
.glow{position:absolute;inset:-30% -10% auto -20%;height:200px;background:radial-gradient(55% 60% at 18% 40%,rgba(var(--rgb),.6),transparent 70%);opacity:var(--k);transition:opacity .8s;z-index:-2;pointer-events:none}
.alarm{--rgb:${RGB.alarm};--k:.55;border-color:rgba(var(--rgb),.45)}
.alarm .bg{background:linear-gradient(155deg,#3a1418 0%,#16090b 100%)}
.alarm .glow{animation:breathe 2s ease-in-out infinite}
.calm{--rgb:${RGB.ok};--k:.12}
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
.alarm .sm{color:#fecaca}
.tip{display:none;margin:12px 0 0;padding:10px 12px;border-radius:12px;background:rgba(var(--rgb),.14);font-size:13.5px;line-height:1.4}
.alarm .tip{display:block}
.call{all:unset;box-sizing:border-box;display:none;align-items:center;justify-content:center;gap:8px;width:100%;min-height:48px;margin-top:10px;border-radius:14px;background:rgb(var(--rgb));color:#fff;font-size:15px;font-weight:600;cursor:pointer;transition:transform .15s}
.alarm .call.on{display:flex}
.call:active{transform:scale(.97)}
.call:focus-visible,.chip:focus-visible{outline:2px solid #fff;outline-offset:2px}
.call .ico{width:20px;height:20px;stroke-width:2.2}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:8px;margin-top:12px}
.grid:empty{display:none}
.chip{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:9px;min-height:48px;padding:7px 10px;border-radius:12px;background:rgba(255,255,255,.05);cursor:pointer;--c:${RGB.ok};transition:background .2s}
.chip:hover{background:rgba(255,255,255,.09)}
.chip .ico{width:18px;height:18px;flex:none;color:rgb(var(--c))}
.chip b{display:block;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.chip span{display:block;font-size:11.5px;opacity:.75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.chip>div{min-width:0}
.chip.alarm{--c:${RGB.alarm};background:rgba(239,68,68,.2)}
.chip.alarm span{opacity:1;color:#fecaca;font-weight:600}
.chip.attn{--c:${RGB.attn}}
.chip.attn span{opacity:1;color:rgb(var(--c))}
.lt{color:#0f172a;border-color:rgba(15,23,42,.08)}
.lt .bg{background:linear-gradient(155deg,#ffffff 0%,#f3f5f9 100%)}
.lt .glow{opacity:calc(var(--k) * .55)}
.lt .hi,.lt .sm{color:color-mix(in srgb,rgb(var(--rgb)) 68%,#000)}
.lt .chip.attn span{color:color-mix(in srgb,rgb(var(--c)) 62%,#000)}
.lt .chip{background:rgba(15,23,42,.04)}
.lt .chip:hover{background:rgba(15,23,42,.08)}
.lt .chip .ico{color:color-mix(in srgb,rgb(var(--c)) 75%,#000)}
.lt.alarm{color:#fff}
.lt.alarm .bg{background:linear-gradient(155deg,#b91c1c 0%,#7f1d1d 100%)}
.lt.alarm .hi{color:#fff;background:rgba(255,255,255,.18)}
.lt.alarm .sm,.lt.alarm .chip span{color:#fff;opacity:.9}
.lt.alarm .chip{background:rgba(255,255,255,.12)}
.lt.alarm .chip .ico{color:#fff}
.lt.alarm .call{background:#fff;color:#b91c1c}
.lt.alarm .call:focus-visible,.lt.alarm .chip:focus-visible{outline-color:#fff}
.lt.alarm .tip{background:rgba(0,0,0,.2)}
.lt .call:focus-visible,.lt .chip:focus-visible{outline-color:#0f172a}
.pop .hi{animation:pop .45s cubic-bezier(.2,.9,.3,1.4)}
@keyframes breathe{50%{opacity:calc(var(--k) * .45)}}
@keyframes pop{from{transform:scale(.8);opacity:.5}to{transform:none;opacity:1}}
.paused *{animation-play-state:paused!important}
.still *{animation:none!important;transition:none!important}
@container (max-width:300px){.in{padding:12px 10px 10px}.grid{grid-template-columns:1fr 1fr}.alarm .tt{font-size:17px}}
${LY.CSS}
.f-row .tip,.f-row .grid,.f-row .ft,.f-compact .tip,.f-compact .ft,.f-tile .ft,.f-wide .ft,.f-row.alarm .hi,.alarm:not(.f-full) .grid{display:none!important}
.f-compact .hd,.f-tile .hd,.f-wide .hd{min-height:36px}
.f-compact .hi .ico,.f-tile .hi .ico,.f-wide .hi .ico{width:20px;height:20px}
.f-compact.alarm .tt,.f-tile.alarm .tt,.f-wide.alarm .tt{font-size:17px}
.f-compact .call,.f-tile .call,.f-wide .call{min-height:40px;margin-top:8px}
.f-compact .sm,.f-tile .sm,.f-wide .sm{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.f-row.alarm .sm{display:none}
.f-row.alarm .ht .tt{white-space:normal;line-height:1.15;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.f-compact .grid,.f-tile .grid{grid-auto-rows:48px;max-height:48px;overflow:hidden;margin-top:8px}
.f-tile .tip{margin-top:8px;padding:8px 10px;font-size:12.5px}
.f-row .tt,.f-row.alarm .tt{font-size:14px;white-space:nowrap}
.f-row .sm{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.f-row .call{width:auto;min-height:34px;margin:0;padding:0 12px;flex:none;font-size:13px}
.f-wide .in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:16px;align-content:center}
.f-wide .hd,.f-wide .call{grid-column:1}
.f-wide .tip,.f-wide .grid{grid-column:2;grid-row:1/3;margin:0;align-self:center}
.f-wide .grid{grid-template-columns:1fr 1fr;grid-auto-rows:48px;max-height:104px;overflow:hidden}
`;

  class SafetyWowCard extends HTMLElement {
    static getConfigElement() { return document.createElement("safety-wow-editor"); }

    static getStubConfig() { return {}; }

    setConfig(c) {
      c = c || {};
      const ents = typeof c.entities === "string" ? [c.entities] : Array.isArray(c.entities) ? c.entities.map((e) => (typeof e === "string" ? e : e?.entity)).filter(Boolean) : [];
      this._config = { theme: "auto", battery_low: 20, ...c, entities: ents };
      this._config.animations = WS.anim(this, c); // card > device > home > default
      this._ids = null; this._key = null;
      this._build();
      if (this._hass) { this._find(); this._update(); } // a new config shows at once, not at the next state change
    }

    set hass(h) {
      WS.hass(h);
      const old = this._hass;
      this._hass = h;
      if (!this._card) return;
      // Look for detectors again when the registry changes, an entity appears or once a minute.
      if (!this._ids || h.entities !== old?.entities || Date.now() - this._idsAt > MIN) this._find();
      // A renamed room or device changes the names on the card without changing any state.
      if (old && (h.areas !== old.areas || h.devices !== old.devices || h.entities !== old.entities)) this._key = null;
      this._update();
    }

    getCardSize() { return LY.ROWS[this._config?.layout] || 2 + Math.ceil((this._ids?.length || 0) / 2); }
    getGridOptions() { return LY.grid(this._config); }

    connectedCallback() {
      this._io = new IntersectionObserver((en) => { this._visible = en[0].isIntersecting; this._pause(); });
      this._io.observe(this);
      this._onVis = () => this._pause();
      document.addEventListener("visibilitychange", this._onVis);
      // Only while an alarm is on: the "since" line counts the minutes.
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
      const inner = el("div", "in", card);
      const hd = el("div", "hd", inner);
      const hi = el("div", "hi", hd);
      const ht = el("div", "ht", hd);
      const tt = el("div", "tt", ht);
      const sm = el("div", "sm", ht);
      sm.setAttribute("role", "status");
      const tip = el("p", "tip", inner);
      const call = el("a", "call", inner);
      const grid = el("div", "grid", inner);
      grid.addEventListener("click", (e) => {
        const id = e.target.closest?.(".chip")?.dataset.id;
        if (id) this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: id } }));
      });
      this._card = card;
      SHV.bind(this, card);
      this._e = { hi, tt, sm, tip, call, grid };
      this._visible = true;
    }

    /* Detectors, and the battery entity of each one's device. */
    _find() {
      const h = this._hass, reg = h.entities || {}, st = h.states;
      const dcOf = (id) => st[id]?.attributes?.device_class;
      const ids = this._config.entities.length
        ? this._config.entities
        : Object.keys(st).filter((id) => id.startsWith("binary_sensor.") && KINDS.includes(dcOf(id)) && !reg[id]?.hidden_by).sort();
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
      this._idsAt = Date.now();
    }

    _place(id, s) {
      const h = this._hass, r = h.entities?.[id];
      const aid = r?.area_id || h.devices?.[r?.device_id]?.area_id;
      return h.areas?.[aid]?.name || tidy(s?.attributes?.friendly_name || id.split(".")[1].replace(/_/g, " "));
    }

    _model() {
      const h = this._hass, st = h.states, low = Number(this._config.battery_low) || 20;
      const items = this._ids.map((id) => {
        const s = st[id], dc = KINDS.includes(s?.attributes?.device_class) ? s.attributes.device_class : "smoke";
        const it = { id, dc, place: this._place(id, s), since: Date.parse(s?.last_changed) || Date.now() };
        const b = st[this._bat[id]];
        let bl = null;
        if (b && b.state !== "unavailable" && b.state !== "unknown") {
          if (b.entity_id.startsWith("binary_sensor.")) { if (b.state === "on") bl = this._t("bat_low"); }
          else if (+b.state <= low) bl = this._t("bat", { v: Math.round(+b.state) });
        }
        if (!s) Object.assign(it, { st: "attn", sub: this._t("missing"), ic: "search" });
        else if (s.state === "on") Object.assign(it, { st: "alarm", sub: this._t(`k_${dc}`), ic: KIND_ICON[dc] });
        else if (s.state === "unavailable" || s.state === "unknown") Object.assign(it, { st: "attn", sub: this._t("offline"), ic: "off" });
        else if (bl) Object.assign(it, { st: "attn", sub: bl, ic: "battery" });
        else Object.assign(it, { st: "ok", sub: this._t(`k_${dc}`), ic: KIND_ICON[dc] });
        return it;
      });
      // Two detectors of the same kind in one room: their own names tell them apart.
      const seen = {};
      for (const it of items) seen[`${it.place}|${it.dc}`] = (seen[`${it.place}|${it.dc}`] || 0) + 1;
      for (const it of items) if (seen[`${it.place}|${it.dc}`] > 1) it.place = tidy(st[it.id]?.attributes?.friendly_name) || it.place;
      const rank = { alarm: 0, attn: 1, ok: 2 };
      items.sort((a, b) => rank[a.st] - rank[b.st] || (a.st === "alarm" ? KINDS.indexOf(a.dc) - KINDS.indexOf(b.dc) || a.since - b.since : 0) || a.place.localeCompare(b.place));
      return items;
    }

    _update() {
      const h = this._hass;
      if (!h || !this._ids) return;
      const dark = isDark(h, this._config);
      const key = [this._lg, dark, this._config.animations, ...this._ids.map((id) => {
        const s = h.states[id], b = h.states[this._bat[id]];
        return `${s?.state}${s?.last_changed}${s?.attributes?.friendly_name}${b?.state}`;
      })].join("|");
      if (key === this._key) return;
      const wasAlarm = this._card.classList.contains("alarm");
      this._key = key;
      this._render(dark, wasAlarm);
    }

    _render(dark, wasAlarm) {
      const { hi, tt, sm, tip, call, grid } = this._e, c = this._config, card = this._card;
      const items = this._model();
      const alarms = items.filter((i) => i.st === "alarm"), attn = items.filter((i) => i.st === "attn");
      const mode = !items.length ? "none" : alarms.length ? "alarm" : attn.length ? "attn" : "calm";
      card.className = `${mode} f-${LY.of(this._config)}`;
      card.classList.toggle("lt", !dark);
      card.classList.toggle("still", c.animations === false || reduceMotion());
      this._pause();
      const title = c.name || this._t("title");
      this._since = null;
      let ic;
      if (mode === "alarm") {
        const top = alarms[0], same = alarms.filter((i) => i.dc === top.dc);
        const places = [...new Set(same.map((i) => i.place))];
        let where = places.slice(0, 2);
        try { where = new Intl.ListFormat(this._lg, { type: "conjunction" }).format(where); } catch (e) { where = where.join(", "); }
        tt.textContent = this._t(`a_${top.dc}`, { where });
        this._since = top.since;
        this._rest = alarms.length - same.length + Math.max(0, places.length - 2);
        this._sinceText();
        tip.textContent = this._t(`tip_${top.dc}`);
        const num = this._number();
        call.classList.toggle("on", !!num);
        if (num) {
          call.href = `tel:${num}`;
          call.replaceChildren(icon("phone"), el("span", null, null, this._t("call", { num })));
          globalThis.__wowA11y?.describe(call, this._t("aria_call", { num })); // visible text as the name (WCAG 2.5.3)
        }
        ic = KIND_ICON[top.dc];
      } else if (mode === "none") {
        tt.textContent = this._t("none_t");
        sm.textContent = this._t("none_s");
        ic = "search";
      } else {
        tt.textContent = title;
        sm.textContent = mode === "attn" ? this._t("attn", { n: attn.length }) : `${this._t("calm")} · ${this._t("watching", { n: items.length })}`;
        ic = mode === "attn" ? attn[0].ic : "shield";
      }
      hi.replaceChildren(icon(ic));
      // The shield pops back when an alarm ends: the house is safe again.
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
      this._sheetView?.refresh();
    }

    /* The fullscreen view: when each one went off over the range. */
    _sheet() {
      const c = this._config, E = this._e, items = this._model(), cl = this._card.classList, mode = ["alarm", "attn", "none"].find((m) => cl.contains(m)) || "ok";
      return {
        name: c.name || this._t("title"), sub: mode === "alarm" ? E.sm.textContent : "", rgb: RGB[mode], light: cl.contains("lt"),
        big: mode === "alarm" ? E.tt.textContent : mode === "attn" ? E.sm.textContent : mode === "none" ? E.tt.textContent : this._t("calm"), unit: "",
        chips: items.map((it) => [`${it.place} · ${it.sub}`, it.st === "ok" ? "" : "warn"]),
        ranges: ["7d", "30d", "90d"], range: "30d", entity: items[0]?.id || null, build: (k, t0, t1) => this._sheetBuild(k, t0, t1),
      };
    }

    /* What wow-alerts.js needs to tell a phone about a detector. */
    _alertSpec() {
      const c = this._config, items = this._model(), ids = [...this._ids].sort();
      if (!ids.length) return null;
      return { kind: "safety", key: c.entities.length ? `safety_${globalThis.__wowAlerts.key(ids)}` : "safety", name: c.name || this._t("title"), ids, bat: this._bat, low: Number(c.battery_low) || 20, number: this._number(), dc: Object.fromEntries(items.map((x) => [x.id, x.dc])), names: Object.fromEntries(items.map((x) => [x.id, x.place])) };
    }

    _sheetBuild(k, t0, t1) {
      return SHV.watch(this, k, t0, t1, { rgb: RGB.alarm, kind: (it) => this._t(`k_${it.dc}`) });
    }

    _sinceText() {
      const lg = this._lg, fl = WI.fmtLang(this._hass, this._config);
      let s = this._t("since", { time: WI.time(this._since, fl), dur: WI.dur(Date.now() - this._since, lg) });
      if (this._rest > 0) s += ` · ${this._t("more", { n: this._rest })}`;
      this._e.sm.textContent = s;
    }

    _number() {
      const n = this._config.emergency_number;
      if (n === false || /^(off|none|no|false)$/i.test(String(n ?? ""))) return "";
      const v = String(n ?? "").replace(/[^\d+*#]/g, "");
      return v || EMERGENCY[String(this._hass.config?.country || "").toUpperCase()] || "112";
    }
  }

  const ED_DEF = { theme: "auto", language: "auto", battery_low: 20 , layout: "auto" };
  const edSchema = (lg) => {
    const sel = (o) => ({ select: { mode: "dropdown", options: o.map(([value, label]) => ({ value, label })) } });
    return [
      { name: "entities", selector: { entity: { multiple: true, filter: [{ domain: "binary_sensor", device_class: KINDS }] } } },
      { name: "name", selector: { text: {} } },
      { type: "grid", name: "", flatten: true, schema: [
        { name: "emergency_number", selector: { text: {} } },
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
  class SafetyWowEditor extends HTMLElement {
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

  if (!customElements.get("safety-wow-editor")) customElements.define("safety-wow-editor", SafetyWowEditor);
  if (!customElements.get("safety-wow-card")) {
    globalThis.__wowDevice.card(SafetyWowCard); // a format per device
    customElements.define("safety-wow-card", SafetyWowCard);
    window.customCards = window.customCards || [];
    window.customCards.push({ type: "safety-wow-card", name: "Safety WOW Card", description: T(WI.haLang(), "card_desc"), preview: true });
    console.info(`%c SAFETY-WOW-CARD %c v${SF_VERSION} `, "background:#FF7A00;color:#fff;border-radius:3px 0 0 3px;padding:2px 4px", "background:#0f172a;color:#fff;border-radius:0 3px 3px 0;padding:2px 4px");
  }
})();
