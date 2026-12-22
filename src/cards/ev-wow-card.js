/*
 * EV WOW Card
 * WOW moment: pick your car's battery and nothing else. The card finds the rest of the car and its
 * charger on its own and draws them alive: the battery is a liquid filling the body up to its level,
 * with a mark at the charge limit; plugged in, energy runs down the cable, green from the sun, blue in
 * off-peak hours, amber from the grid, as fast as the kilowatts. It says when it will be full and what
 * it has cost so far, a door, a boot or a window left open is drawn open, a soft tyre turns orange.
 *
 * Tap it for the nerd view: every charge with its energy, cost, sun and kilometres, the battery over
 * time, what each 100 km costs against petrol, the tyres, and charging controls (with a second tap to
 * confirm). The DOM is built with createElement and textContent.
 */
(() => {
  const EV_VERSION = "1.0.0";
  const WI = globalThis.__wowI18n; // from wow-core.js (deps: ["core"])
  const WS = globalThis.__wowSettings;
  const LY = globalThis.__wowLayout; // from wow-layout.js (deps: ["layout"])
  const SHV = globalThis.__wowSheet; // from wow-sheet.js (deps: ["sheet"])
  const TOU = globalThis.__wowTariff; // from wow-tariff.js (deps: ["tariff"]): off-peak hours and what it cost
  const MIN = 60e3, HR = 36e5, DAY = 864e5;
  const GREEN = "74,222,128", AMBER = "251,191,36", BLUE = "96,165,250", TEAL = "45,212,191", ORANGE = "251,146,60", RED = "248,113,113", GREY = "148,163,184";
  const ON_W = 300; // a charge: the charger above 300 W
  const KWH_KM = 0.16; // to guess the battery from the range when it is not given: about 16 kWh per 100 km

  const I18N = {
    en: {
      title: "Electric car", none_t: "Choose your car", none_s: "Pick its battery level in the editor: the card finds the rest of the car and its charger on its own.", not_found: "Entity not found: {id}",
      st_charging: "Charging", st_complete: "Charged", st_plugged: "Plugged in", st_wait: "Plugged in, not charging", st_parked: "Parked",
      limit: "limit {v}", full_at: "{l} at {t}", so_far: "{v} so far", sun: "{p} from the sun", rate: "+{v}/h",
      w_open: "{name} open", w_doors: "{n} doors open", w_tyre: "Check the tyre pressure", w_unlock: "Unlocked and nobody inside",
      adv_now: "Plug it in now: at {l} by {e}", adv_off: "Plug it in: off-peak from {s}, at {l} by {e}", adv_wait: "Waiting for off-peak at {s}: at {l} by {e}", adv_go: "Charging now, it would reach {l} by {e}",
      t_locked: "Locked", t_unlocked: "Unlocked", t_sentry: "Sentry", t_in: "Inside {v}", t_tyres: "Tyres {v}",
      r_ins: "<b>{km}</b> driven and <b>{kwh}</b> charged in <b>{n}</b> charges", r_sun: ", <b>{p}</b> from the sun", r_cost: ". It cost about <b>{c}</b>, <b>{p}</b> per 100 km", r_fuel: "; in petrol, <b>{f}</b>: <o>{s}</o> saved", r_eff: ". It uses <b>{e}</b> per 100 km.", r_none: "It did not charge in this period.",
      r_bat: "Battery", r_days: "Charged each day", r_when: "When it charged", r_ses: "Charges", r_sum: "Summary", r_tyres: "Tyres", r_ctl: "Controls", r_now: "Right now",
      s_km: "Driven", s_kwh: "Charged", s_eff: "Uses", s_cost: "Cost", s_p100: "Per 100 km", s_fuel: "In petrol", s_saved: "Saved", s_sun: "From the sun", s_ses: "Charges",
      lg_sun: "Sun", lg_grid: "Grid", lg_off: "Off-peak", per100: "/100 km",
      c_start: "Charge now", c_stop: "Stop charging", c_sure: "Sure? Tap again", c_limit: "Charge limit", c_amps: "Charging current", c_dec: "Lower {w}", c_inc: "Raise {w}",
      n_lock: "Lock", n_sentry: "Sentry mode", n_in: "Inside", n_out: "Outside", n_odo: "Odometer", v_on: "On", v_off: "Off",
      l_entity: "Battery level of the car", l_charger: "Charger, any of its entities (empty: found on its own)", l_fuel_consumption: "Petrol car to compare: litres per 100 km", l_fuel_price: "Petrol price per litre", l_battery_capacity: "Battery in kWh (empty: estimated)", l_charge_power: "Charging power in kW (empty: 7)",
      card_desc: "Your electric car alive: the battery as a liquid, energy flowing in from the sun or the grid, when it will be full and what it costs, and every charge in detail.",
    },
    es: {
      title: "Coche eléctrico", none_t: "Elige tu coche", none_s: "Elige en el editor su nivel de batería: la tarjeta encuentra sola el resto del coche y su cargador.", not_found: "No se encuentra la entidad: {id}",
      st_charging: "Cargando", st_complete: "Cargado", st_plugged: "Enchufado", st_wait: "Enchufado, sin cargar", st_parked: "Aparcado",
      limit: "límite {v}", full_at: "al {l} a las {t}", so_far: "{v} hasta ahora", sun: "{p} del sol", rate: "+{v}/h",
      w_open: "Sin cerrar: {name}", w_doors: "{n} puertas abiertas", w_tyre: "Revisa la presión de las ruedas", w_unlock: "Sin cerrar y no hay nadie dentro",
      adv_now: "Si lo enchufas ahora, al {l} a las {e}", adv_off: "Si lo enchufas, en horas valle (desde las {s}) al {l} a las {e}", adv_wait: "Esperando al valle (desde las {s}): al {l} a las {e}", adv_go: "Si empieza ahora, al {l} a las {e}",
      t_locked: "Cerrado", t_unlocked: "Abierto", t_sentry: "Centinela", t_in: "Dentro {v}", t_tyres: "Ruedas {v}",
      r_ins: "<b>{km}</b> recorridos y <b>{kwh}</b> cargados en <b>{n}</b> cargas", r_sun: ", <b>{p}</b> del sol", r_cost: ". Costó unos <b>{c}</b>, <b>{p}</b> cada 100 km", r_fuel: "; en gasolina, <b>{f}</b>: <o>{s}</o> ahorrados", r_eff: ". Gasta <b>{e}</b> cada 100 km.", r_none: "En este periodo no cargó.",
      r_bat: "Batería", r_days: "Cargado cada día", r_when: "Cuándo cargó", r_ses: "Cargas", r_sum: "Resumen", r_tyres: "Ruedas", r_ctl: "Mandos", r_now: "Ahora mismo",
      s_km: "Recorrido", s_kwh: "Cargado", s_eff: "Gasta", s_cost: "Coste", s_p100: "Cada 100 km", s_fuel: "En gasolina", s_saved: "Ahorrado", s_sun: "Del sol", s_ses: "Cargas",
      lg_sun: "Sol", lg_grid: "Red", lg_off: "Valle", per100: "/100 km",
      c_start: "Cargar ahora", c_stop: "Parar la carga", c_sure: "¿Seguro? Toca otra vez", c_limit: "Límite de carga", c_amps: "Intensidad de carga", c_dec: "Bajar {w}", c_inc: "Subir {w}",
      n_lock: "Cerradura", n_sentry: "Modo centinela", n_in: "Dentro", n_out: "Fuera", n_odo: "Cuentakilómetros", v_on: "Activado", v_off: "Desactivado",
      l_entity: "Nivel de batería del coche", l_charger: "Cargador, cualquiera de sus entidades (vacío: lo encuentra solo)", l_fuel_consumption: "Coche de gasolina con el que comparar: litros cada 100 km", l_fuel_price: "Precio de la gasolina por litro", l_battery_capacity: "Batería en kWh (vacío: estimada)", l_charge_power: "Potencia de carga en kW (vacío: 7)",
      card_desc: "Tu coche eléctrico en vivo: la batería como un líquido, la energía que entra del sol o de la red, cuándo estará lleno y cuánto cuesta, y cada carga al detalle.",
    },
    ca: {
      title: "Cotxe elèctric", none_t: "Tria el teu cotxe", none_s: "Tria a l'editor el seu nivell de bateria: la targeta troba sola la resta del cotxe i el carregador.", not_found: "No es troba l'entitat: {id}",
      st_charging: "Carregant", st_complete: "Carregat", st_plugged: "Endollat", st_wait: "Endollat, sense carregar", st_parked: "Aparcat",
      limit: "límit {v}", full_at: "al {l} a les {t}", so_far: "{v} fins ara", sun: "{p} del sol", rate: "+{v}/h",
      w_open: "Sense tancar: {name}", w_doors: "{n} portes obertes", w_tyre: "Revisa la pressió de les rodes", w_unlock: "Sense tancar i no hi ha ningú a dins",
      adv_now: "Si l'endolles ara, al {l} a les {e}", adv_off: "Si l'endolles, en hores vall (des de les {s}) al {l} a les {e}", adv_wait: "Esperant la vall (des de les {s}): al {l} a les {e}", adv_go: "Si comença ara, al {l} a les {e}",
      t_locked: "Tancat", t_unlocked: "Obert", t_sentry: "Sentinella", t_in: "A dins {v}", t_tyres: "Rodes {v}",
      r_ins: "<b>{km}</b> recorreguts i <b>{kwh}</b> carregats en <b>{n}</b> càrregues", r_sun: ", <b>{p}</b> del sol", r_cost: ". Va costar uns <b>{c}</b>, <b>{p}</b> cada 100 km", r_fuel: "; en gasolina, <b>{f}</b>: <o>{s}</o> estalviats", r_eff: ". Gasta <b>{e}</b> cada 100 km.", r_none: "En aquest període no va carregar.",
      r_bat: "Bateria", r_days: "Carregat cada dia", r_when: "Quan va carregar", r_ses: "Càrregues", r_sum: "Resum", r_tyres: "Rodes", r_ctl: "Comandaments", r_now: "Ara mateix",
      s_km: "Recorregut", s_kwh: "Carregat", s_eff: "Gasta", s_cost: "Cost", s_p100: "Cada 100 km", s_fuel: "En gasolina", s_saved: "Estalviat", s_sun: "Del sol", s_ses: "Càrregues",
      lg_sun: "Sol", lg_grid: "Xarxa", lg_off: "Vall", per100: "/100 km",
      c_start: "Carregar ara", c_stop: "Aturar la càrrega", c_sure: "Segur? Toca un altre cop", c_limit: "Límit de càrrega", c_amps: "Intensitat de càrrega", c_dec: "Abaixar {w}", c_inc: "Pujar {w}",
      n_lock: "Pany", n_sentry: "Mode sentinella", n_in: "A dins", n_out: "A fora", n_odo: "Comptaquilòmetres", v_on: "Activat", v_off: "Desactivat",
      l_entity: "Nivell de bateria del cotxe", l_charger: "Carregador, qualsevol de les seves entitats (buit: el troba sol)", l_fuel_consumption: "Cotxe de gasolina amb què comparar: litres cada 100 km", l_fuel_price: "Preu de la gasolina per litre", l_battery_capacity: "Bateria en kWh (buit: estimada)", l_charge_power: "Potència de càrrega en kW (buit: 7)",
      card_desc: "El teu cotxe elèctric en viu: la bateria com un líquid, l'energia que entra del sol o de la xarxa, quan serà ple i quant costa, i cada càrrega al detall.",
    },
    de: {
      title: "Elektroauto", none_t: "Wähle dein Auto", none_s: "Wähle im Editor seinen Akkustand: die Karte findet den Rest des Autos und seine Wallbox von selbst.", not_found: "Entität nicht gefunden: {id}",
      st_charging: "Lädt", st_complete: "Geladen", st_plugged: "Eingesteckt", st_wait: "Eingesteckt, lädt nicht", st_parked: "Geparkt",
      limit: "Limit {v}", full_at: "{l} um {t}", so_far: "bisher {v}", sun: "{p} von der Sonne", rate: "+{v}/h",
      w_open: "{name} offen", w_doors: "{n} Türen offen", w_tyre: "Reifendruck prüfen", w_unlock: "Nicht verriegelt, niemand im Auto",
      adv_now: "Jetzt einstecken: {l} um {e}", adv_off: "Einstecken: Niedertarif ab {s}, {l} um {e}", adv_wait: "Wartet auf den Niedertarif ab {s}: {l} um {e}", adv_go: "Lädt es jetzt, {l} um {e}",
      t_locked: "Verriegelt", t_unlocked: "Offen", t_sentry: "Wächter", t_in: "Innen {v}", t_tyres: "Reifen {v}",
      r_ins: "<b>{km}</b> gefahren und <b>{kwh}</b> geladen in <b>{n}</b> Ladungen", r_sun: ", <b>{p}</b> von der Sonne", r_cost: ". Kosten etwa <b>{c}</b>, <b>{p}</b> pro 100 km", r_fuel: "; mit Benzin <b>{f}</b>: <o>{s}</o> gespart", r_eff: ". Verbrauch <b>{e}</b> pro 100 km.", r_none: "In diesem Zeitraum wurde nicht geladen.",
      r_bat: "Akku", r_days: "Geladen pro Tag", r_when: "Wann geladen wurde", r_ses: "Ladungen", r_sum: "Übersicht", r_tyres: "Reifen", r_ctl: "Steuerung", r_now: "Gerade jetzt",
      s_km: "Gefahren", s_kwh: "Geladen", s_eff: "Verbrauch", s_cost: "Kosten", s_p100: "Pro 100 km", s_fuel: "Mit Benzin", s_saved: "Gespart", s_sun: "Von der Sonne", s_ses: "Ladungen",
      lg_sun: "Sonne", lg_grid: "Netz", lg_off: "Niedertarif", per100: "/100 km",
      c_start: "Jetzt laden", c_stop: "Laden stoppen", c_sure: "Sicher? Nochmal tippen", c_limit: "Ladelimit", c_amps: "Ladestrom", c_dec: "{w} senken", c_inc: "{w} erhöhen",
      n_lock: "Schloss", n_sentry: "Wächtermodus", n_in: "Innen", n_out: "Außen", n_odo: "Kilometerstand", v_on: "An", v_off: "Aus",
      l_entity: "Akkustand des Autos", l_charger: "Wallbox, eine ihrer Entitäten (leer: wird gefunden)", l_fuel_consumption: "Benziner zum Vergleich: Liter pro 100 km", l_fuel_price: "Benzinpreis pro Liter", l_battery_capacity: "Akku in kWh (leer: geschätzt)", l_charge_power: "Ladeleistung in kW (leer: 7)",
      card_desc: "Dein Elektroauto lebendig: der Akku als Flüssigkeit, Energie von der Sonne oder aus dem Netz, wann er voll ist und was es kostet, und jede Ladung im Detail.",
    },
    nl: {
      title: "Elektrische auto", none_t: "Kies je auto", none_s: "Kies in de editor het batterijniveau: de kaart vindt zelf de rest van de auto en de laadpaal.", not_found: "Entiteit niet gevonden: {id}",
      st_charging: "Laadt", st_complete: "Geladen", st_plugged: "Aangesloten", st_wait: "Aangesloten, laadt niet", st_parked: "Geparkeerd",
      limit: "limiet {v}", full_at: "{l} om {t}", so_far: "tot nu {v}", sun: "{p} van de zon", rate: "+{v}/u",
      w_open: "{name} open", w_doors: "{n} deuren open", w_tyre: "Controleer de bandenspanning", w_unlock: "Niet op slot en niemand binnen",
      adv_now: "Nu aansluiten: {l} om {e}", adv_off: "Aansluiten: daltarief vanaf {s}, {l} om {e}", adv_wait: "Wacht op het daltarief vanaf {s}: {l} om {e}", adv_go: "Laadt hij nu, {l} om {e}",
      t_locked: "Op slot", t_unlocked: "Open", t_sentry: "Schildwacht", t_in: "Binnen {v}", t_tyres: "Banden {v}",
      r_ins: "<b>{km}</b> gereden en <b>{kwh}</b> geladen in <b>{n}</b> laadbeurten", r_sun: ", <b>{p}</b> van de zon", r_cost: ". Het kostte ongeveer <b>{c}</b>, <b>{p}</b> per 100 km", r_fuel: "; op benzine <b>{f}</b>: <o>{s}</o> bespaard", r_eff: ". Verbruik <b>{e}</b> per 100 km.", r_none: "In deze periode werd niet geladen.",
      r_bat: "Batterij", r_days: "Geladen per dag", r_when: "Wanneer er geladen werd", r_ses: "Laadbeurten", r_sum: "Overzicht", r_tyres: "Banden", r_ctl: "Bediening", r_now: "Nu",
      s_km: "Gereden", s_kwh: "Geladen", s_eff: "Verbruik", s_cost: "Kosten", s_p100: "Per 100 km", s_fuel: "Op benzine", s_saved: "Bespaard", s_sun: "Van de zon", s_ses: "Laadbeurten",
      lg_sun: "Zon", lg_grid: "Net", lg_off: "Daltarief", per100: "/100 km",
      c_start: "Nu laden", c_stop: "Laden stoppen", c_sure: "Zeker? Tik nog eens", c_limit: "Laadlimiet", c_amps: "Laadstroom", c_dec: "{w} lager", c_inc: "{w} hoger",
      n_lock: "Slot", n_sentry: "Schildwachtmodus", n_in: "Binnen", n_out: "Buiten", n_odo: "Kilometerstand", v_on: "Aan", v_off: "Uit",
      l_entity: "Batterijniveau van de auto", l_charger: "Laadpaal, een van zijn entiteiten (leeg: zelf gevonden)", l_fuel_consumption: "Benzineauto om mee te vergelijken: liter per 100 km", l_fuel_price: "Benzineprijs per liter", l_battery_capacity: "Batterij in kWh (leeg: geschat)", l_charge_power: "Laadvermogen in kW (leeg: 7)",
      card_desc: "Je elektrische auto levend: de batterij als vloeistof, energie van de zon of het net, wanneer hij vol is en wat het kost, en elke laadbeurt in detail.",
    },
    "zh-Hans": {
      title: "电动汽车", none_t: "选择你的车", none_s: "在编辑器中选择它的电量：卡片会自动找到车辆的其他部分和充电桩。", not_found: "找不到实体：{id}",
      st_charging: "充电中", st_complete: "已充满", st_plugged: "已插枪", st_wait: "已插枪，未充电", st_parked: "已停车",
      limit: "上限 {v}", full_at: "{t} 达到 {l}", so_far: "目前 {v}", sun: "{p} 来自太阳能", rate: "+{v}/时",
      w_open: "{name}开着", w_doors: "{n} 扇门开着", w_tyre: "请检查胎压", w_unlock: "未上锁且车内无人",
      adv_now: "现在插枪，{e} 达到 {l}", adv_off: "插枪后 {s} 起谷电充电，{e} 达到 {l}", adv_wait: "等待 {s} 的谷电：{e} 达到 {l}", adv_go: "现在开始充电，{e} 达到 {l}",
      t_locked: "已上锁", t_unlocked: "未上锁", t_sentry: "哨兵", t_in: "车内 {v}", t_tyres: "胎压 {v}",
      r_ins: "行驶 <b>{km}</b>，充电 <b>{kwh}</b>，共 <b>{n}</b> 次", r_sun: "，<b>{p}</b> 来自太阳能", r_cost: "。花费约 <b>{c}</b>，每 100 公里 <b>{p}</b>", r_fuel: "；若用汽油需 <b>{f}</b>：节省 <o>{s}</o>", r_eff: "。每 100 公里耗电 <b>{e}</b>。", r_none: "这段时间没有充电。",
      r_bat: "电池", r_days: "每天充电量", r_when: "充电时间", r_ses: "充电记录", r_sum: "概览", r_tyres: "轮胎", r_ctl: "控制", r_now: "现在",
      s_km: "行驶", s_kwh: "充电", s_eff: "能耗", s_cost: "费用", s_p100: "每 100 公里", s_fuel: "汽油费用", s_saved: "节省", s_sun: "太阳能", s_ses: "次数",
      lg_sun: "太阳能", lg_grid: "电网", lg_off: "谷电", per100: "/100 公里",
      c_start: "立即充电", c_stop: "停止充电", c_sure: "确定吗？再点一次", c_limit: "充电上限", c_amps: "充电电流", c_dec: "降低{w}", c_inc: "提高{w}",
      n_lock: "车锁", n_sentry: "哨兵模式", n_in: "车内", n_out: "车外", n_odo: "里程", v_on: "开", v_off: "关",
      l_entity: "车辆电量", l_charger: "充电桩的任一实体（留空：自动查找）", l_fuel_consumption: "对比的汽油车：每 100 公里升数", l_fuel_price: "每升汽油价格", l_battery_capacity: "电池容量 kWh（留空：估算）", l_charge_power: "充电功率 kW（留空：7）",
      card_desc: "生动呈现你的电动车：电池像液体，电能来自太阳或电网，何时充满、花费多少，每次充电的细节。",
    },
  };
  const T = (lg, k, v) => WI.t(I18N, lg, k, v);

  const num = (v) => (v === null || v === undefined || v === "" || isNaN(Number(v)) ? null : Number(v));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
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

  /* The home's electricity price at a time, from the WOW Cards settings (fixed, by period or a sensor), or null. */
  function priceFn(h) {
    const p = WS.home?.price;
    if (!p || !p.tariff) return null;
    if (p.tariff === "tou" || p.tariff === "2.0td") { const u = TOU.of(p); return TOU.ok(u) ? (t) => TOU.px(u, t) : null; }
    if (p.tariff === "sensor") { const st = h.states[p.buy_price_entity], v = num(st?.state) ?? num(p.buy_price), u = String(st?.attributes?.unit_of_measurement || "").toLowerCase(); return v === null ? null : () => v * (/mwh/.test(u) ? 0.001 : /kwh/.test(u) ? 1 : /wh/.test(u) ? 1000 : 1); }
    const v = num(p.buy_price);
    return v === null ? null : () => v;
  }
  /* Off-peak hours of a time-of-use tariff: the cheapest period, its next start, and whether it is on now. */
  function offPeak(t) {
    const p = WS.home?.price, u = p && (p.tariff === "tou" || p.tariff === "2.0td") ? TOU.of(p) : null;
    if (!TOU.ok(u) || u.n < 2) return null;
    const low = u.n - 1;
    if (TOU.at(u, t) === low) return { now: true, s: t, low, u };
    let x = t;
    for (let i = 0; i < 12; i++) { const n = TOU.next(u, x); if (!n) return null; if (n.i === low) return { now: false, s: n.t, low, u }; x = n.t; }
    return null;
  }

  /*
   * What each entity of the car and of its charger is, by its kind, its unit and its name (the integration's
   * translation key first, the entity id after: Tesla, Kia, VW, Renault…, and the chargers' own words).
   */
  const key = (h, id) => `${h.entities?.[id]?.translation_key || ""} ${id}`.toLowerCase();
  const CHG = /charg|carg|lad(e|en|ung)?\b|laad|chrg/;
  function carRoles(h, ids) {
    const r = { doors: [], wins: [], tyres: [], tpms: [] };
    for (const id of ids) {
      const st = h.states[id], d = id.split(".")[0], c = st?.attributes?.device_class, u = st?.attributes?.unit_of_measurement || "", k = key(h, id);
      if (!st) continue;
      if (d === "sensor") {
        if (c === "battery" && u === "%") { if (/usable|utiliz|nutzbar|bruikbaar/.test(k)) r.usable ??= id; else r.soc ??= id; }
        else if (c === "distance") { if (/odomet|cuentakil|comptaquil|kilometerst|odom/.test(k)) r.odo ??= id; else if (!/arriv|llegad|arrib|ankunft|aankomst|dest|route/.test(k)) r.range ??= id; }
        else if (c === "power" && CHG.test(k)) r.kw ??= id;
        else if (c === "energy" && u.endsWith("Wh")) r.added ??= id;
        else if (c === "speed") r.rate ??= id;
        else if (c === "pressure") r.tyres.push(id);
        else if (c === "temperature") { if (/inside|interior|innen|binnen|cabin/.test(k)) r.tin ??= id; else if (/outside|exterior|au(ß|ss)en|buiten/.test(k)) r.tout ??= id; }
        else if (c === "timestamp" && /full|complet|voll|vol\b|charge|carga|ple/.test(k)) r.full ??= id;
        else if ((st.attributes?.options || []).includes("charging") || /charging_state/.test(k)) r.state ??= id;
      } else if (d === "binary_sensor") {
        if (c === "door") r.doors.push(id);
        else if (c === "window") r.wins.push(id);
        else if (c === "problem" && /tpms|pres|pressure|reifen|band/.test(k)) r.tpms.push(id);
        else if (c === "battery_charging") r.charging ??= id;
        else if ((c === "plug" || c === "connectivity") && /cable|plug|enchuf|endoll|kabel|stecker|stekker/.test(k)) r.plug ??= id;
        else if (c === "presence" || c === "occupancy") r.user ??= id;
      } else if (d === "cover") {
        if (/port|puerto|port_de|klappe|klep/.test(k)) r.port ??= id;
        else if (/front|frunk|delanter|davanter|vorn|voor/.test(k)) r.frunk ??= id;
        else if (c !== "window") r.trunk ??= id;
      } else if (d === "lock") { if (/cable|latch|carga|kabel|charge/.test(k)) r.cable ??= id; else r.lock ??= id; }
      else if (d === "number") {
        if (u === "%" && (c === "battery" || /limit|l[ií]mit|grenz/.test(k))) r.limit ??= id;
        else if (u === "A") r.amps ??= id;
      } else if (d === "switch") {
        if (/sentry|centinela|sentinella|w(ä|a)chter|schildwacht/.test(k)) r.sentry ??= id;
        else if (CHG.test(k) && !/auto|clima|seat|asiento|seient|volante|volant|wheel|defrost|desconge|descongel|sitz|lenk|stoel|stuur/.test(k)) r.chsw ??= id;
      }
    }
    const pos = (id) => { const k = key(h, id); return (/front|delanter|davanter|vorn|voor|_f[lr]\b/.test(k) ? 0 : 2) + (/left|izquierd|esquerr|links|_[fr]l\b/.test(k) ? 0 : 1); };
    r.tyres.sort((a, b) => pos(a) - pos(b));
    return r;
  }
  function chargerRoles(h, ids) {
    const r = {};
    for (const id of ids) {
      const st = h.states[id], d = id.split(".")[0], c = st?.attributes?.device_class, u = st?.attributes?.unit_of_measurement || "", k = key(h, id);
      if (!st) continue;
      if (d === "sensor" && c === "power") {
        if (/photo|fotov|solar|\bpv\b|_pv/.test(k)) r.pv ??= id;
        else if (/house|casa|home|hogar|haus|huis|llar/.test(k)) r.house ??= id;
        else if (/batter|bater/.test(k)) continue;
        else if (CHG.test(k)) r.kw = r.kw && CHG.test(key(h, r.kw)) ? r.kw : id;
        else r.kw ??= id;
      } else if (d === "sensor" && c === "energy" && CHG.test(k)) r.kwh ??= id;
      else if (d === "binary_sensor" && c === "battery_charging") r.charging ??= id;
      else if (d === "binary_sensor" && c === "plug") r.plug ??= id;
      else if (d === "number" && u === "A" && !/min|max/.test(k)) r.amps ??= id;
    }
    return r;
  }
  const pw = (st) => { const v = num(st?.state); if (v === null) return null; const u = st.attributes?.unit_of_measurement; return u === "kW" ? v * 1e3 : u === "MW" ? v * 1e6 : v; };

  /* The drawing: a charger on the wall, its cable, and a car seen from the side, its battery a liquid. */
  function art() {
    const s = sv("svg", { viewBox: "0 0 180 72", "aria-hidden": "true", class: "art" });
    const defs = sv("defs", {}, s);
    const BODY = "M28 48Q24 48 24 44Q23 37 31 35L54 31Q66 18 88 16L112 16Q128 17 142 29L161 33Q169 35 169 42V45Q169 48 165 48H153A12 12 0 0 0 129 48H69A12 12 0 0 0 45 48Z";
    const cp = sv("clipPath", { id: "evb" }, defs);
    sv("path", { d: BODY }, cp);
    const lg = sv("linearGradient", { id: "evl", x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    sv("stop", { offset: 0, "stop-color": "rgb(var(--bat))", "stop-opacity": ".95" }, lg);
    sv("stop", { offset: 1, "stop-color": "rgb(var(--bat))", "stop-opacity": ".55" }, lg);
    sv("ellipse", { cx: 97, cy: 63, rx: 74, ry: 4, class: "shadow" }, s);
    // The charger on the wall and its cable to the port, behind the rear wheel.
    sv("rect", { x: 3, y: 12, width: 12, height: 22, rx: 3, class: "wb" }, s);
    sv("rect", { x: 6, y: 16, width: 6, height: 2.4, rx: 1.2, class: "led" }, s);
    const cable = "M9 34C9 58 26 58 33 37";
    sv("path", { d: cable, class: "cab" }, s);
    sv("path", { d: cable, class: "flow" }, s);
    // The body, the battery inside it up to its level, and the mark of the charge limit.
    sv("path", { d: BODY, class: "body" }, s);
    const g = sv("g", { "clip-path": "url(#evb)" }, s);
    const lq = sv("g", { class: "lq" }, g);
    sv("path", { d: "M0 0q10-2.4 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0V60H0z", fill: "url(#evl)", class: "wave" }, lq);
    const lim = sv("path", { d: "M20 0H172", class: "lim" }, g);
    sv("path", { d: BODY, class: "edge" }, s);
    // Windows (each lowers when open), the doors' lines, lights and the charge port.
    const wf = sv("path", { d: "M58 31Q68 21 88 19.5L101 19.5V31Z", class: "win wf" }, s);
    const wr = sv("path", { d: "M104 19.5H112Q126 20.5 137 30.5L104 31Z", class: "win wr" }, s);
    const df = sv("path", { d: "M101 20V47M101 31H70", class: "door df" }, s);
    const dr = sv("path", { d: "M135 31V44", class: "door dr" }, s);
    const fr = sv("path", { d: "M142 29.5Q152 30.5 162 34", class: "lid frunk" }, s);
    const tr = sv("path", { d: "M26 37Q38 33 54 31.5", class: "lid trunk" }, s);
    sv("path", { d: "M163 36.5h5", class: "hl" }, s);
    sv("path", { d: "M25 39.5h4", class: "tl" }, s);
    sv("circle", { cx: 33, cy: 37, r: 2.2, class: "port" }, s);
    const sen = sv("circle", { cx: 101, cy: 22.5, r: 1.6, class: "sen" }, s);
    const wheels = [57, 141].map((x) => { const w = sv("g", { class: "wh" }, s); sv("circle", { cx: x, cy: 49, r: 10, class: "tyre" }, w); sv("circle", { cx: x, cy: 49, r: 5.6, class: "rim" }, w); sv("circle", { cx: x, cy: 49, r: 1.6, class: "hub" }, w); return w; });
    return { svg: s, lq, lim, wf, wr, df, dr, fr, tr, sen, wheels };
  }

  const CSS = `
:host{display:block}
[hidden]{display:none!important}
ha-card{display:block;position:relative;overflow:hidden;isolation:isolate;border-radius:var(--ha-card-border-radius,12px);border:1px solid rgba(255,255,255,.07);box-shadow:var(--ha-card-box-shadow,none);color:#fff;height:100%;box-sizing:border-box;container-type:inline-size;font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased;--rgb:${GREY};--acc:rgb(var(--rgb));--bat:${TEAL};--flow:${AMBER};--spd:1.2s;--car:#cbd5e1}
.bg{position:absolute;inset:0;background:linear-gradient(155deg,#1d2230 0%,#10131a 100%);z-index:-2}
.glow{position:absolute;inset:auto -20% -40% -20%;height:200px;background:radial-gradient(50% 60% at 50% 40%,rgba(var(--flow),.6),transparent 70%);opacity:0;z-index:-1;pointer-events:none;transition:opacity .8s}
.chg .glow{opacity:.22}
.in{padding:14px 14px 12px}
.hd{display:flex;align-items:center;gap:8px}
.tt{font-size:15px;font-weight:600;line-height:1.25;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.chip{font-size:11.5px;font-weight:600;padding:3px 9px;border-radius:999px;background:rgba(var(--rgb),.18);color:var(--acc);white-space:nowrap}
.row{display:flex;gap:12px;align-items:center;margin-top:6px}
.art{width:100%;max-width:340px;height:auto;flex:none;display:block;margin:4px auto 0;overflow:visible}
.info{flex:1;min-width:0}
.big{font-size:38px;font-weight:700;letter-spacing:-.02em;line-height:1.05;font-variant-numeric:tabular-nums;white-space:nowrap}
.big small{font-size:15px;font-weight:600;opacity:.7;margin-left:3px;letter-spacing:0}
.big .km{font-size:20px;font-weight:600;opacity:.85;margin-left:10px;letter-spacing:-.01em}
.s-none .big{font-size:20px}
.sm{font-size:12.5px;line-height:1.35;margin-top:3px;opacity:.78;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.adv{display:none;font-size:12.5px;font-weight:600;line-height:1.3;margin-top:2px;color:var(--acc);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.note{display:flex;gap:10px;align-items:flex-start;margin-top:10px;padding:10px 12px;border-radius:12px;background:rgba(var(--rgb),.12)}
.note.warn{background:rgba(${ORANGE},.16);color:#fde68a}
.note b{display:block;font-size:13.5px;font-weight:600}
.note span{display:block;font-size:12.5px;opacity:.9;margin-top:2px}
.ctl{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.tag{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;background:rgba(var(--t),.14);font-size:12px;font-weight:500;white-space:nowrap}
.tag i{width:7px;height:7px;border-radius:50%;background:rgb(var(--t))}
.shadow{fill:#000;opacity:.35;filter:blur(2px)}
.wb{fill:#334155;stroke:rgba(255,255,255,.18);stroke-width:.8}
.led{fill:#64748b;transition:fill .6s}.plug .led{fill:rgb(var(--flow))}.chg .led{filter:drop-shadow(0 0 2px rgb(var(--flow)))}
.cab{fill:none;stroke:#475569;stroke-width:2.6;stroke-linecap:round;opacity:0;transition:opacity .6s}
.flow{fill:none;stroke:rgb(var(--flow));stroke-width:1.6;stroke-linecap:round;stroke-dasharray:2 5;opacity:0}
.plug .cab{opacity:1}.chg .flow{opacity:1}.go .flow{animation:run var(--spd) linear var(--n) both}
@keyframes run{to{stroke-dashoffset:-14}}
.body{fill:#1f2937}
.lq{transform:translateY(calc(48px - var(--lvl) * 17px));transition:transform 1.2s cubic-bezier(.3,1,.4,1)}
.wave{transform:translateX(0)}.go .wave{animation:wave 2.8s linear}
@keyframes wave{to{transform:translateX(-40px)}}
.lim{stroke:#fff;stroke-width:.8;stroke-dasharray:2 2;opacity:.75;transform:translateY(calc(48px - var(--lim) * 17px))}
.edge{fill:none;stroke:var(--car);stroke-width:1.3;stroke-linejoin:round}
.win{fill:rgba(15,23,42,.88);stroke:var(--car);stroke-width:.9;transition:transform .8s,fill .6s;transform-box:fill-box;transform-origin:50% 100%}
.win.o{transform:scaleY(.25);fill:rgba(${ORANGE},.85)}
.door{fill:none;stroke:var(--car);stroke-width:.7;opacity:.55;transition:stroke .4s,opacity .4s}
.door.o{stroke:rgb(${ORANGE});stroke-width:1.6;opacity:1;filter:drop-shadow(0 0 2px rgb(${ORANGE}))}
.lid{fill:none;stroke:var(--car);stroke-width:1.3;stroke-linecap:round;transition:transform .8s cubic-bezier(.4,1.3,.5,1),stroke .4s;transform-box:fill-box}
.frunk{transform-origin:0 0}.trunk{transform-origin:100% 100%}
.frunk.o{transform:rotate(-28deg);stroke:rgb(${ORANGE})}.trunk.o{transform:rotate(26deg);stroke:rgb(${ORANGE})}
.hl{stroke:#e0f2fe;stroke-width:1.8;stroke-linecap:round}.tl{stroke:#f87171;stroke-width:1.8;stroke-linecap:round}
.port{fill:#0f172a;stroke:var(--car);stroke-width:.7;transition:fill .5s}.plug .port{fill:rgb(var(--flow))}
.sen{fill:#ef4444;opacity:0}.sentry .sen{opacity:1;filter:drop-shadow(0 0 2px #ef4444)}
.tyre{fill:#0b0f17;stroke:#0b0f17;stroke-width:1.5;transition:stroke .4s}.wh.o .tyre{stroke:rgb(${ORANGE})}
.rim{fill:#64748b}.hub{fill:#cbd5e1}
.lt{color:#0f172a;border-color:rgba(15,23,42,.08);--car:#475569}
.lt .bg{background:linear-gradient(155deg,#ffffff 0%,#f1f4f9 100%)}
.lt .body{fill:#e2e8f0}.lt .win{fill:rgba(30,41,59,.82)}.lt .shadow{opacity:.15}.lt .wb{fill:#cbd5e1;stroke:rgba(15,23,42,.2)}.lt .lim{stroke:#0f172a}
.lt .chip,.lt .note:not(.warn),.lt .adv{color:color-mix(in srgb,rgb(var(--rgb)) 50%,#000)}
.lt .note.warn{color:#7c2d12}
.lt .tag{background:rgba(var(--t),.2);color:color-mix(in srgb,rgb(var(--t)) 45%,#000)}
.paused *{animation-play-state:paused!important}
.still *{animation:none!important;transition:none!important}
${LY.CSS}
.f-row .sm,.f-row .note,.f-row .ctl,.f-row .chip,.f-compact .note,.f-compact .ctl,.f-compact .chip,.f-tile .ctl,.f-wide .ctl,.f-wide .chip,.f-compact .sm{display:none!important}
.f-row .adv,.f-compact .adv{display:block}
.f-row .in{gap:10px}.f-row .hd{display:grid;grid-template-columns:auto minmax(0,1fr) auto;column-gap:10px;align-items:center}
.f-row .art{width:64px;margin:0}.f-row .pic{grid-row:1/3}.f-row .tt{font-size:14px;grid-column:2}.f-row .adv{grid-column:2;grid-row:2;font-size:12px;margin:0}
.f-row .big{grid-column:3;grid-row:1/3;font-size:22px}.f-row .big small{font-size:12px}.f-row .big .km{display:none}
.f-compact .row,.f-tile .row,.f-wide .row{margin-top:2px}
.f-compact .art{width:44%;margin:0}.f-compact .big{font-size:28px}.f-compact .big .km{font-size:15px;margin-left:6px}
.f-tile .art{max-width:150px;margin-top:-4px}.f-tile .sm{display:none}.f-tile .big{font-size:28px}.f-tile .big .km{font-size:16px}.f-tile .note{margin-top:6px;padding:8px 10px}
.pic:empty{display:none}
.f-wide .in{flex-direction:row;align-items:center;gap:14px}.f-wide .art{width:42%;margin:0}.f-wide .col{flex:1;min-width:0}.f-wide .big{font-size:30px}.f-wide .note{margin-top:6px;padding:7px 10px}.f-wide .note span{display:none}
@container (max-width:330px){.in{padding:12px 10px 10px}.big{font-size:32px}.big .km{font-size:17px}}
`;
  /* The controls of the fullscreen view: a second tap confirms, so nothing changes by accident. */
  const CTL_CSS = ".evc{display:flex;flex-direction:column;gap:10px}.evc .r{display:flex;align-items:center;gap:10px}.evc .r>span{flex:1;font-size:14px;opacity:.85}.evc b{font-size:18px;min-width:64px;text-align:center;font-variant-numeric:tabular-nums}" +
    ".evc button{all:unset;cursor:pointer;box-sizing:border-box;min-width:44px;height:44px;padding:0 14px;border-radius:12px;background:rgba(255,255,255,.08);font-size:15px;font-weight:600;text-align:center;transition:background .2s}" +
    ".evc button:hover{background:rgba(255,255,255,.15)}.evc button:focus-visible{outline:2px solid currentColor;outline-offset:2px}.evc .go{width:100%;background:rgba(var(--c),.22)}.evc .sure{background:rgba(251,146,60,.35)}";

  class EvWowCard extends HTMLElement {
    static getConfigElement() { return document.createElement("ev-wow-editor"); }

    /* A battery whose device also reports a distance: a car. */
    static getStubConfig(h) {
      const ents = Object.values(h?.entities || {});
      const hit = ents.find((e) => e.entity_id?.startsWith("sensor.") && h.states[e.entity_id]?.attributes?.device_class === "battery" && e.device_id && ents.some((x) => x.device_id === e.device_id && h.states[x.entity_id]?.attributes?.device_class === "distance"));
      return { entity: hit?.entity_id || "" };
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
      this._tick = setInterval(() => this._update(), MIN); // «full at» and off-peak move on by themselves
    }
    disconnectedCallback() {
      this._io?.disconnect();
      document.removeEventListener("visibilitychange", this._onVis);
      clearInterval(this._tick);
    }
    _pause() { this._card?.classList.toggle("paused", !this._visible || document.hidden); }
    get _lg() { return WI.lang(this._hass, this._config); }
    _t(k, v) { return T(this._lg, k, v); }

    /* The car: every entity of the battery's device, and the charger: the configured one, or the only device with a plug or charging sensor and a power sensor. */
    _model() {
      const h = this._hass, c = this._config, id = c.entity;
      if (!h || !id || !h.states[id]) return null;
      const ents = h.entities || {}, n = Object.keys(h.states).length;
      if (this._found?.ents !== ents || this._found.n !== n || this._found.id !== id || this._found.ch !== c.charger) {
        const ok = (e) => e?.entity_id && !e.disabled_by && !e.hidden_by && !e.hidden && h.states[e.entity_id];
        const dev = ents[id]?.device_id, byDev = (d) => Object.values(ents).filter((e) => ok(e) && e.device_id === d).map((e) => e.entity_id).sort();
        const car = carRoles(h, dev ? byDev(dev) : [id]);
        car.soc = id;
        let chDev = c.charger ? ents[c.charger]?.device_id : null;
        if (!c.charger) {
          const cand = new Set();
          for (const e of Object.values(ents)) {
            const dc = h.states[e.entity_id]?.attributes?.device_class;
            if (ok(e) && e.device_id && e.device_id !== dev && e.entity_id.startsWith("binary_sensor.") && (dc === "plug" || dc === "battery_charging")
              && Object.values(ents).some((x) => x.device_id === e.device_id && h.states[x.entity_id]?.attributes?.device_class === "power")) cand.add(e.device_id);
          }
          if (cand.size === 1) chDev = [...cand][0];
        }
        const ch = chDev ? chargerRoles(h, byDev(chDev)) : c.charger ? chargerRoles(h, [c.charger]) : {};
        this._found = { ents, n, id, ch: c.charger, dev, car, chg: ch, name: (dev && (h.devices?.[dev]?.name_by_user || h.devices?.[dev]?.name)) || "" };
      }
      const { car: r, chg: q } = this._found, S = (x) => (x ? h.states[x] : null), on = (x) => S(x)?.state === "on", now = Date.now();
      const soc = num(S(r.soc).state), range = num(S(r.range)?.state), limit = num(S(r.limit)?.state);
      const cs = S(r.state)?.state, carW = pw(S(r.kw)), chW = pw(S(q.kw));
      const watts = q.kw ? chW : carW;
      const charging = q.charging ? on(q.charging) : r.charging ? on(r.charging) : cs ? cs === "charging" || cs === "starting" : (watts || 0) > ON_W;
      const plugged = charging || (q.plug ? on(q.plug) : r.plug ? on(r.plug) : cs ? !["disconnected", "unavailable", "unknown"].includes(cs) : false);
      const full = soc !== null && limit !== null && soc >= limit - 0.5;
      const status = charging ? "charging" : plugged ? (cs === "complete" || full ? "complete" : "wait") : "parked";
      // The battery in kWh: given, else from the range at 100 % (about 16 kWh per 100 km).
      const cap = num(c.battery_capacity) || (range && soc ? clamp(((range / soc) * 100 * KWH_KM), 20, 130) : 60);
      const kwNow = watts && watts > ON_W ? watts / 1e3 : num(c.charge_power) || 7;
      const pv = pw(S(q.pv));
      const sun = charging && pv !== null && watts ? clamp(Math.min(pv, watts) / watts, 0, 1) : null;
      const tFull = (() => { const t = Date.parse(S(r.full)?.state); return t > now ? t : null; })();
      const toLimit = soc !== null ? Math.max(0, ((limit ?? 100) - soc) / 100) * cap : 0;
      const nm = (x) => { const f = String(S(x)?.attributes?.friendly_name || x), d = this._found.name; return d && f.toLowerCase().startsWith(d.toLowerCase()) && f.length > d.length + 1 ? f.slice(d.length).trim().replace(/^./, (y) => y.toUpperCase()) : f; };
      const tyres = r.tyres.map((x) => ({ id: x, v: num(S(x).state), u: S(x).attributes?.unit_of_measurement || "" }));
      return {
        r, q, soc, usable: num(S(r.usable)?.state), range, rangeU: S(r.range)?.attributes?.unit_of_measurement || "km", limit, watts, charging, plugged, status, cap, kwNow, sun, toLimit,
        tFull: tFull || (charging && watts > ON_W ? now + (toLimit / (watts / 1e3)) * HR : null),
        rate: num(S(r.rate)?.state), rateU: S(r.rate)?.attributes?.unit_of_measurement || "km/h", session: num(S(q.kwh || r.added)?.state),
        doors: r.doors.filter(on).map(nm), wins: r.wins.filter(on).map(nm), trunk: S(r.trunk)?.state === "open", frunk: S(r.frunk)?.state === "open", port: S(r.port)?.state === "open",
        locked: r.lock ? S(r.lock).state === "locked" : null, user: r.user ? on(r.user) : null, unlockedFor: r.lock && S(r.lock).state === "unlocked" ? now - (Date.parse(S(r.lock).last_changed) || now) : 0,
        sentry: on(r.sentry), tyres, tpms: r.tpms.some(on), tin: num(S(r.tin)?.state), tout: num(S(r.tout)?.state), odo: num(S(r.odo)?.state), name: this._found.name, nm,
        ids: [...new Set([r.soc, r.range, r.limit, r.state, r.kw, r.full, r.rate, r.added, r.lock, r.sentry, r.user, r.trunk, r.frunk, r.port, r.tin, ...r.doors, ...r.wins, ...r.tpms, ...r.tyres, q.kw, q.pv, q.kwh, q.charging, q.plug, r.plug, r.charging].filter(Boolean))],
      };
    }

    _build() {
      if (this._card) return;
      const root = this.attachShadow({ mode: "open" });
      el("style", null, root, CSS);
      const card = el("ha-card", null, root);
      el("div", "bg", card);
      el("div", "glow", card);
      const inner = el("div", "in", card);
      const hd = el("div", "hd", inner);
      const pic = el("div", "pic", hd);
      const tt = el("div", "tt", hd);
      const adv = el("div", "adv", hd);
      const chip = el("div", "chip", hd);
      const big = el("div", "big", hd);
      const a = art();
      const row = el("div", "row", inner);
      const info = el("div", "info", row);
      const side = el("div", "side", inner);
      const note = el("div", "note", side);
      note.setAttribute("role", "status");
      const nd = el("div", null, note), nb = el("b", null, nd), ns = el("span", null, nd);
      const ctl = el("div", "ctl", side);
      this._card = card;
      this._e = { inner, side, hd, pic, row, info, tt, chip, big, sm: el("div", "sm", info), adv, note, nb, ns, ctl, a, col: el("div", "col") };
      SHV.bind(this, card);
      this._visible = true;
    }

    _update() {
      const h = this._hass, c = this._config;
      if (!h || !this._card) return;
      const m = this._model(), ids = m ? m.ids : [];
      const key = [this._lg, isDark(h, c), c.animations, c.name, c.layout, c.entity, c.charger, WS.home?.price?.tariff, Math.floor(Date.now() / MIN),
        ...ids.map((id) => `${h.states[id]?.state}/${h.states[id]?.last_changed}`)].join("|");
      if (key === this._key) return;
      this._key = key;
      this._render(m);
    }

    _render(m) {
      const h = this._hass, c = this._config, card = this._card, E = this._e, fl = WI.fmtLang(h, c), lg = this._lg, now = Date.now();
      const dark = isDark(h, c), L = LY.of(c), t = (k, v) => this._t(k, v);
      const nf = (v, d = 0) => new Intl.NumberFormat(fl, { maximumFractionDigits: d }).format(v);
      const at = (ms) => WI.time(ms, fl);
      if (this._L !== L) this._place(L);
      E.note.hidden = true; E.ctl.replaceChildren();
      if (!m) {
        E.tt.textContent = c.entity ? t("not_found", { id: c.entity }) : t("none_t");
        E.big.textContent = ""; E.sm.textContent = c.entity ? "" : t("none_s"); E.adv.textContent = E.sm.textContent; E.chip.hidden = true;
        card.className = `s-none f-${L === "row" ? "row" : "full"}${dark ? "" : " lt"}`;
        return;
      }
      E.tt.textContent = c.name || m.name || t("title");
      // Big: the battery, and the range beside it.
      E.big.replaceChildren(m.soc === null ? "—" : nf(m.soc));
      el("small", null, E.big, "%");
      if (m.range !== null) el("span", "km", E.big, `${nf(m.range)} ${m.rangeU}`);
      // The energy's colour: the sun, off-peak hours or the grid.
      const op = offPeak(now), flow = m.sun !== null && m.sun >= 0.5 ? GREEN : op?.now ? BLUE : AMBER;
      const kw = m.watts && m.watts > ON_W ? `${nf(m.watts / 1e3, 1)} kW` : "";
      const lim = m.limit !== null ? `${nf(m.limit)} %` : "100 %";
      const sub = [];
      if (m.charging) {
        if (kw) sub.push(kw);
        if (m.rate) sub.push(t("rate", { v: `${nf(m.rate)} ${m.rateU.replace(/\/h$/, "")}` }));
      } else if (m.limit !== null) sub.push(t("limit", { v: lim }));
      if (m.tin !== null && !m.charging) sub.push(t("t_in", { v: `${nf(m.tin, 1)}°` }));
      E.sm.textContent = sub.join(" · ");
      E.chip.hidden = false;
      E.chip.textContent = t(`st_${m.status === "wait" ? "wait" : m.status}`);
      // What to say: a warning first, then the charge, then advice.
      const warn = [];
      if (m.doors.length) warn.push(m.doors.length > 1 ? t("w_doors", { n: m.doors.length }) : t("w_open", { name: m.doors[0] }));
      for (const [o, x] of [[m.trunk, m.r.trunk], [m.frunk, m.r.frunk]]) if (o) warn.push(t("w_open", { name: m.nm(x) }));
      for (const w of m.wins) warn.push(t("w_open", { name: w }));
      if (m.tpms) warn.push(t("w_tyre"));
      if (m.unlockedFor > 10 * MIN && m.user === false) warn.push(t("w_unlock"));
      let note = null;
      const price = priceFn(h), cur$ = WI.currency(h, c);
      if (warn.length) note = { warn: true, b: warn[0], s: warn.slice(1).join(" · ") };
      else if (m.charging) {
        const cost = price && m.session ? m.session * price(now) : null;
        const bits = [cost !== null && cost >= 0.01 ? t("so_far", { v: WI.money(cost, lg, cur$) }) : m.session ? t("so_far", { v: `${nf(m.session, 1)} kWh` }) : "", m.sun >= 0.05 ? t("sun", { p: `${nf(m.sun * 100)} %` }) : ""].filter(Boolean);
        note = { b: m.tFull ? t("full_at", { l: lim, t: at(m.tFull) }).replace(/^./, (x) => x.toUpperCase()) : t("st_charging"), s: bits.join(" · ") };
      } else if (m.toLimit > 0.5) {
        // When it would be at its limit: plugged in now, or in the next off-peak hours.
        const start = op && !op.now ? op.s : now, end = start + (m.toLimit / m.kwNow) * HR;
        const k = m.plugged ? (op && !op.now ? "adv_wait" : "adv_go") : op && !op.now ? "adv_off" : "adv_now";
        note = { b: t(`st_${m.status}`), s: t(k, { l: lim, e: at(end), s: at(start) }) };
      }
      E.note.hidden = !note;
      if (note) { E.note.classList.toggle("warn", !!note.warn); E.nb.textContent = note.b; E.ns.textContent = note.s || ""; E.ns.hidden = !note.s; }
      E.adv.textContent = note?.warn ? note.b : m.charging ? [kw, m.tFull && t("full_at", { l: lim, t: at(m.tFull) })].filter(Boolean).join(" · ") || t("st_charging") : note?.s || t(`st_${m.status}`);
      E.adv.title = E.adv.textContent;
      // Tags: locked, sentry, inside, tyres.
      const tag = (txt, rgb) => { const x = el("span", "tag", E.ctl); x.style.setProperty("--t", rgb); el("i", null, x); x.append(txt); };
      if (m.locked !== null) tag(t(m.locked ? "t_locked" : "t_unlocked"), m.locked ? GREEN : ORANGE);
      if (m.sentry) tag(t("t_sentry"), RED);
      if (m.tin !== null && m.charging) tag(t("t_in", { v: `${nf(m.tin, 1)}°` }), GREY);
      const ty = m.tyres.filter((x) => x.v !== null);
      if (ty.length) { const [v, u] = this._press(Math.min(...ty.map((x) => x.v)), ty[0].u); tag(t("t_tyres", { v: `${nf(v, u === "bar" ? 1 : 0)} ${u}` }), m.tpms ? ORANGE : GREY); }
      // The drawing.
      const ids = m.ids, A = E.a, lvl = clamp((m.soc ?? 0) / 100, 0, 1);
      card.style.setProperty("--lvl", lvl.toFixed(3));
      card.style.setProperty("--lim", clamp((m.limit ?? 100) / 100, 0, 1).toFixed(3));
      card.style.setProperty("--bat", m.soc !== null && m.soc < 15 ? RED : m.soc !== null && m.soc < 30 ? ORANGE : m.charging ? flow : TEAL);
      card.style.setProperty("--flow", flow);
      card.style.setProperty("--spd", `${clamp(2.4 - 0.25 * (m.watts || 0) / 1e3, 0.5, 2.4).toFixed(2)}s`); // faster with more kilowatts
      card.style.setProperty("--rgb", warn.length ? ORANGE : m.charging ? flow : m.status === "complete" ? GREEN : m.plugged ? BLUE : GREY);
      A.lim.style.display = m.limit !== null && m.limit < 100 ? "" : "none";
      const front = (x) => /front|delanter|davanter|vorn|voor|_fd|_fp|_df|_pf/.test(key(h, x)), anyD = m.r.doors.filter((x) => h.states[x]?.state === "on");
      A.df.classList.toggle("o", anyD.some(front) || (anyD.length && !anyD.some((x) => !front(x))));
      A.dr.classList.toggle("o", anyD.some((x) => !front(x)));
      const wOpen = m.r.wins.filter((x) => h.states[x]?.state === "on");
      A.wf.classList.toggle("o", wOpen.some(front) || (wOpen.length > 0 && !wOpen.some((x) => !front(x))));
      A.wr.classList.toggle("o", wOpen.some((x) => !front(x)));
      A.fr.classList.toggle("o", m.frunk); A.tr.classList.toggle("o", m.trunk);
      A.wheels.forEach((w) => w.classList.toggle("o", m.tpms));
      // Energy runs down the cable for a few seconds each time something changes, then rests: no work while nothing happens.
      const pulse = m.charging ? ids.map((x) => h.states[x]?.last_updated).join() : "";
      const spd = clamp(2.4 - 0.25 * (m.watts || 0) / 1e3, 0.5, 2.4);
      card.style.setProperty("--n", String(Math.ceil(2.8 / spd)));
      card.className = `f-${L}${m.charging ? " chg" : ""}${m.plugged ? " plug" : ""}${m.sentry ? " sentry" : ""}${dark ? "" : " lt"}`;
      card.classList.toggle("still", c.animations === false || reduceMotion());
      if (pulse && pulse !== this._pulse) void card.offsetWidth; // a new change: start again from nothing
      card.classList.toggle("go", !!pulse);
      this._pulse = pulse;
      this._pause();
      this._sheetView?.refresh();
    }

    /* Where the drawing goes: beside the name in a row, beside the numbers in compact, on the left when wide, above the numbers otherwise. */
    _place(L) {
      const E = this._e, svg = E.a.svg;
      this._L = L;
      E.big.remove(); svg.remove();
      if (L === "row") { E.pic.append(svg); E.hd.append(E.big); E.inner.replaceChildren(E.hd); return; }
      E.info.prepend(E.big);
      if (L === "wide") { E.col.replaceChildren(E.hd, E.row, E.side); E.inner.replaceChildren(svg, E.col); return; }
      if (L === "compact") E.row.prepend(svg);
      E.inner.replaceChildren(E.hd, ...(L === "compact" ? [] : [svg]), E.row, E.side);
    }

    /* Tyre pressure in bar where distances are in kilometres, as it is otherwise. */
    _press(v, u) { return u === "psi" && this._hass?.config?.unit_system?.length !== "mi" ? [v * 0.0689476, "bar"] : u === "kPa" ? [v / 100, "bar"] : [v, u]; }

    _sheet() {
      const h = this._hass, c = this._config, E = this._e, m = this._model();
      const warn = !E.note.hidden && E.note.classList.contains("warn");
      return {
        name: E.tt.textContent, sub: E.chip.hidden ? "" : E.chip.textContent, rgb: this._card.style.getPropertyValue("--rgb") || GREY, light: !isDark(h, c),
        big: m?.soc !== null && m?.soc !== undefined ? new Intl.NumberFormat(WI.fmtLang(h, c), { maximumFractionDigits: 0 }).format(m.soc) : "—", unit: "%",
        chips: [m?.range !== null && m?.range !== undefined && [`${new Intl.NumberFormat(WI.fmtLang(h, c), { maximumFractionDigits: 0 }).format(m.range)} ${m.rangeU}`], E.sm.textContent && [E.sm.textContent, "c"], warn && [E.nb.textContent, "warn"]].filter(Boolean),
        ranges: ["24h", "7d", "30d"], range: "7d", entity: c.entity, build: (k, t0, t1) => this._sheetBuild(k, t0, t1),
      };
    }

    async _sheetBuild(k, t0, t1) {
      const h = this._hass, c = this._config, lg = this._lg, fl = WI.fmtLang(h, c), t = (x, v) => this._t(x, v), m = this._model();
      if (!m) return [SHV.empty(lg)];
      const { r, q } = m, powId = q.kw || r.kw;
      const track = [r.soc, r.odo, r.range, powId, q.pv].filter(Boolean);
      const H = await SHV.hist(h, track, t0, t1);
      const nf = (v, d = 0) => new Intl.NumberFormat(fl, { maximumFractionDigits: d }).format(v);
      const kwh = (v) => `${nf(v, v < 10 ? 1 : 0)} kWh`;
      const price = priceFn(h), cur$ = WI.currency(h, c), money = (v) => WI.money(v, lg, cur$);
      const when = (x) => `${new Date(x).toLocaleDateString(fl, { weekday: "short", day: "numeric" })} · ${WI.time(x, fl)}`;
      const D = (ms) => WI.dur(ms, lg);
      const series = (id) => (H[id] || []).filter((p) => p.v !== null);
      const valAt = (list, x) => { let v = null; for (const p of list) { if (p.t > x) break; v = p.v; } return v; };
      // Charges: the power above 300 W, gaps under 15 minutes joined; each with its energy, sun, cost and the battery it gained.
      const P = series(powId), PV = series(q.pv), SOC = series(r.soc), RNG = series(r.range);
      const unitW = h.states[powId]?.attributes?.unit_of_measurement === "kW" ? 1e3 : 1;
      const ses = [];
      let cur = null;
      P.forEach((p, i) => {
        const a = Math.max(p.t, t0), b = Math.min(P[i + 1]?.t ?? t1, t1), w = p.v * unitW;
        if (b <= a) return;
        if (w > ON_W) {
          if (!cur || a - cur.b > 15 * MIN) { cur = { a, b, e: 0, sun: 0, cost: 0, max: 0, off: 0 }; ses.push(cur); }
          // in steps of up to 5 minutes, so the price and the sun follow the hour
          for (let x = a; x < b; x += 5 * MIN) {
            const y = Math.min(b, x + 5 * MIN), e = (w * (y - x)) / HR / 1e3, s = PV.length ? Math.min(valAt(PV, x) ?? 0, w) / w : 0, pr = price ? price(x) : null;
            cur.e += e; cur.sun += e * s; if (pr !== null) cur.cost += e * (1 - s) * pr;
            const op = offPeak(x); if (op?.now) cur.off += e;
          }
          cur.b = b; cur.max = Math.max(cur.max, w);
        }
      });
      const list = ses.filter((s) => s.e >= 0.2);
      list.forEach((s) => { s.s0 = valAt(SOC, s.a); s.s1 = valAt(SOC, s.b + MIN); s.r0 = valAt(RNG, s.a); s.r1 = valAt(RNG, s.b + MIN); });
      const E = list.reduce((x, s) => x + s.e, 0), SUN = list.reduce((x, s) => x + s.sun, 0), COST = list.reduce((x, s) => x + s.cost, 0);
      const ODO = series(r.odo), km = ODO.length > 1 ? Math.max(0, ODO.at(-1).v - ODO[0].v) : null;
      const fuelL = num(c.fuel_consumption) ?? 6, fuelP = num(c.fuel_price) ?? 1.55, fuel = km ? (km / 100) * fuelL * fuelP : null;
      const kmU = h.states[r.odo]?.attributes?.unit_of_measurement || m.rangeU;
      const colour = (s) => (s.sun / s.e >= 0.5 ? GREEN : s.off / s.e >= 0.5 ? BLUE : AMBER);
      // The story.
      let ins;
      if (!list.length) ins = t("r_none");
      else {
        ins = t("r_ins", { km: km !== null ? `${nf(km)} ${kmU}` : "—", kwh: kwh(E), n: list.length });
        if (PV.length) ins += t("r_sun", { p: `${nf((SUN / E) * 100)} %` });
        if (price && km) ins += t("r_cost", { c: money(COST), p: money((COST / km) * 100) }) + (fuel ? t("r_fuel", { f: money(fuel), s: money(Math.max(0, fuel - COST)) }) : "");
        ins += km ? t("r_eff", { e: `${nf((E / km) * 100, 1)} kWh` }) : ".";
      }
      const out = [SHV.ins(ins)];
      // The battery over time, with every charge marked.
      if (SOC.length > 1) out.push(SHV.box(t("r_bat"), SHV.line({ t0, t1, min: 0, max: 100, h: 200, fmt: (v) => `${nf(v)} %`, series: [{ pts: SOC.map((p) => [p.t, p.v]), rgb: TEAL, area: true }], bands: m.limit ? [{ a: m.limit, b: 100, rgb: GREY }] : [], marks: list.map((s) => ({ t: s.a, v: s.s0, rgb: colour(s), tip: `${when(s.a)} · ${kwh(s.e)}` })) })));
      if (list.length) {
        const legend = SHV.leg([[`rgb(${GREEN})`, t("lg_sun")], [`rgb(${BLUE})`, t("lg_off")], [`rgb(${AMBER})`, t("lg_grid")]]);
        out.push(SHV.box(t("r_when"), SHV.lanes({ t0, t1, rows: [{ name: t("r_ses"), segs: list.map((s) => ({ a: s.a, b: s.b, rgb: colour(s), tip: `${when(s.a)} · ${kwh(s.e)}` })) }] }), legend));
        if (k !== "24h") {
          const days = new Map();
          for (const s of list) { const d = SHV.day(s.a), o = days.get(d) || { e: 0, sun: 0, off: 0 }; o.e += s.e; o.sun += s.sun; o.off += s.off; days.set(d, o); }
          const cats = [];
          for (let d = SHV.day(t0); d <= t1; d += DAY) { const o = days.get(SHV.day(d)) || { e: 0, sun: 0, off: 0 }; cats.push({ l: new Date(d).toLocaleDateString(fl, k === "7d" ? { weekday: "short" } : { day: "numeric" }), v: o.e, rgb: o.e ? colour(o) : GREY, tip: `${new Date(d).toLocaleDateString(fl, { weekday: "long", day: "numeric", month: "short" })} · ${kwh(o.e)}` }); }
          out.push(SHV.box(t("r_days"), SHV.bars({ cats, fmt: (v) => nf(v) })));
        }
        // Every charge, the newest first.
        out.push(SHV.box(t("r_ses"), SHV.list(list.slice().reverse().slice(0, 30).map((s) => ({
          b: `${when(s.a)}–${WI.time(s.b, fl)}`,
          s: [kwh(s.e), `${nf(s.max / 1e3, 1)} kW`, PV.length && s.sun / s.e >= 0.05 ? t("sun", { p: `${nf((s.sun / s.e) * 100)} %` }) : "", s.s0 !== null && s.s1 !== null ? `${nf(s.s0)} → ${nf(s.s1)} %` : ""].filter(Boolean).join(" · "),
          v: price ? money(s.cost) : "", v2: s.r0 !== null && s.r1 !== null && s.r1 > s.r0 ? `+${nf(s.r1 - s.r0)} ${m.rangeU}` : "", c: colour(s),
        })))));
        out.push(SHV.box(t("r_sum"), SHV.stats([
          km !== null ? { l: t("s_km"), v: `${nf(km)} ${kmU}`, c: TEAL } : null,
          { l: t("s_kwh"), v: kwh(E), s: `${list.length} ${t("r_ses").toLowerCase()} · ${D(list.reduce((x, s) => x + s.b - s.a, 0))}`, c: AMBER },
          km ? { l: t("s_eff"), v: `${nf((E / km) * 100, 1)} kWh`, s: t("per100") } : null,
          PV.length ? { l: t("s_sun"), v: `${nf((SUN / E) * 100)} %`, s: km ? `≈ ${nf((km * SUN) / E)} ${kmU}` : "", c: GREEN } : null,
          price ? { l: t("s_cost"), v: money(COST), s: km ? `${money((COST / km) * 100)}${t("per100")}` : "" } : null,
          fuel ? { l: t("s_fuel"), v: money(fuel), s: `${nf(fuelL, 1)} l · ${money(fuelP)}` } : null,
          fuel && price ? { l: t("s_saved"), v: money(Math.max(0, fuel - COST)), c: GREEN } : null,
        ])));
      }
      // The tyres from above, each with its pressure.
      const ty = m.tyres.filter((x) => x.v !== null).slice(0, 4);
      if (ty.length === 4) out.push(SHV.box(t("r_tyres"), this._tyres(ty, nf)));
      const ctl = this._controls(m);
      if (ctl) out.push(SHV.box(t("r_ctl"), ctl));
      // Right now: lock, sentry, temperatures and the odometer.
      const fmt = (id) => { const st = h.states[id]; return h.formatEntityState ? h.formatEntityState(st) : st.state; };
      const rows = [
        r.lock && { b: t("n_lock"), v: fmt(r.lock), c: m.locked ? GREEN : ORANGE },
        r.sentry && { b: t("n_sentry"), v: t(m.sentry ? "v_on" : "v_off"), c: m.sentry ? RED : GREY },
        m.tin !== null && { b: t("n_in"), v: fmt(r.tin), c: GREY },
        m.tout !== null && { b: t("n_out"), v: fmt(r.tout), c: GREY },
        m.odo !== null && { b: t("n_odo"), v: `${nf(m.odo)} ${kmU}`, c: TEAL },
      ].filter(Boolean);
      if (rows.length) out.push(SHV.box(t("r_now"), SHV.list(rows)));
      return out;
    }

    _tyres(ty, nf) {
      const s = sv("svg", { viewBox: "0 0 220 120", role: "img", style: "width:100%;max-width:340px;display:block;margin:auto" });
      sv("rect", { x: 70, y: 20, width: 80, height: 80, rx: 26, fill: "currentColor", opacity: ".12" }, s);
      sv("path", { d: "M85 38h50M85 82h50", stroke: "currentColor", opacity: ".25", "stroke-width": 2 }, s);
      const label = [];
      ty.forEach((x, i) => {
        const [v, u] = this._press(x.v, x.u), left = i % 2 === 0, top = i < 2;
        const low = this._model()?.tpms && Math.min(...ty.map((y) => y.v)) === x.v;
        sv("rect", { x: left ? 60 : 148, y: top ? 26 : 74, width: 12, height: 20, rx: 4, fill: low ? `rgb(${ORANGE})` : "currentColor", opacity: low ? "1" : ".5" }, s);
        const tx = sv("text", { x: left ? 50 : 170, y: top ? 41 : 89, "text-anchor": left ? "end" : "start", "font-size": 15, "font-weight": 600, fill: "currentColor" }, s);
        tx.textContent = `${nf(v, u === "bar" ? 1 : 0)} ${u}`;
        label.push(tx.textContent);
      });
      s.setAttribute("aria-label", label.join(", "));
      return s;
    }

    /* Charge now or stop, the charge limit and the charging current; each takes a second tap within 4 seconds. */
    _controls(m) {
      const h = this._hass, t = (x, v) => this._t(x, v), { r, q } = m, fl = WI.fmtLang(h, this._config);
      const amps = q.amps || r.amps, rows = [];
      const wrap = document.createElement("div");
      wrap.className = "evc";
      const st = document.createElement("style");
      st.textContent = CTL_CSS;
      wrap.append(st);
      const sure = (b, label, fn) => {
        b.textContent = label;
        b.addEventListener("click", () => {
          if (b.classList.contains("sure")) { clearTimeout(b._t); b.classList.remove("sure"); b.textContent = label; fn(); return; }
          b.classList.add("sure"); b.textContent = t("c_sure");
          b._t = setTimeout(() => { b.classList.remove("sure"); b.textContent = label; }, 4000);
        });
        return b;
      };
      if (r.chsw) {
        const b = document.createElement("button");
        b.type = "button"; b.className = "go";
        b.style.setProperty("--c", m.charging ? ORANGE : GREEN);
        sure(b, t(m.charging ? "c_stop" : "c_start"), () => h.callService("switch", m.charging ? "turn_off" : "turn_on", { entity_id: r.chsw }));
        rows.push(b);
      }
      const stepper = (id, label, step, unit) => {
        const s = h.states[id], a = s?.attributes || {}, v = num(s?.state);
        if (v === null) return;
        const lo = num(a.min) ?? 0, hi = num(a.max) ?? 100, row = document.createElement("div");
        row.className = "r";
        const sp = document.createElement("span"), val = document.createElement("b");
        sp.textContent = label;
        let want = v;
        const show = () => { val.textContent = `${new Intl.NumberFormat(fl).format(want)} ${unit}`; };
        show();
        const mk = (d, txt, aria) => {
          const b = document.createElement("button");
          b.type = "button"; b.setAttribute("aria-label", aria);
          sure(b, txt, () => { want = clamp(want + d, lo, hi); show(); h.callService("number", "set_value", { entity_id: id, value: want }); });
          return b;
        };
        row.append(sp, mk(-step, "−", t("c_dec", { w: label.toLowerCase() })), val, mk(step, "+", t("c_inc", { w: label.toLowerCase() })));
        rows.push(row);
      };
      if (r.limit) stepper(r.limit, t("c_limit"), 5, "%");
      if (amps) stepper(amps, t("c_amps"), 1, "A");
      if (!rows.length) return null;
      wrap.append(...rows);
      return wrap;
    }
  }

  const ED_DEF = { theme: "auto", language: "auto", layout: "auto" };
  const edSchema = (lg) => {
    const sel = (o) => ({ select: { mode: "dropdown", options: o.map(([value, label]) => ({ value, label })) } });
    return [
      { name: "entity", required: true, selector: { entity: { filter: { domain: "sensor", device_class: "battery" } } } },
      { name: "charger", selector: { entity: {} } },
      { name: "name", selector: { text: {} } },
      { name: "layout", selector: sel(LY.opts(lg)) },
      { type: "grid", name: "", schema: [
        { name: "fuel_consumption", selector: { number: { min: 2, max: 20, step: 0.1, mode: "box" } } },
        { name: "fuel_price", selector: { number: { min: 0, max: 10, step: 0.01, mode: "box" } } },
        { name: "battery_capacity", selector: { number: { min: 10, max: 200, step: 1, mode: "box" } } },
        { name: "charge_power", selector: { number: { min: 1, max: 350, step: 0.1, mode: "box" } } },
      ] },
      { name: "tap_action", selector: SHV.tapSel(lg) },
      { name: "theme", selector: sel([["auto", T(lg, "o_auto_theme")], ["light", T(lg, "o_light")], ["dark", T(lg, "o_dark")]]) },
      { name: "animations", selector: WS.animSel(lg) },
      { name: "language", selector: sel([["auto", T(lg, "o_auto_lang")], ...WI.LANGS.map((l) => [l, WI.NAMES[l]])]) },
    ];
  };

  /* Editor: the standard Home Assistant form, with the link to the shared settings on top. */
  class EvWowEditor extends HTMLElement {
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
      this._form.schema = edSchema(lg);
      this._form.data = WS.edIn({ ...ED_DEF, ...this._config });
      WS.edLink(this); // «WOW Cards settings» at the top of every editor
    }
  }

  if (!customElements.get("ev-wow-editor")) customElements.define("ev-wow-editor", EvWowEditor);
  if (!customElements.get("ev-wow-card")) {
    customElements.define("ev-wow-card", EvWowCard);
    window.customCards = window.customCards || [];
    window.customCards.push({ type: "ev-wow-card", name: "EV WOW Card", description: T(WI.haLang(), "card_desc"), preview: true });
    console.info(`%c EV-WOW-CARD %c v${EV_VERSION} `, "background:#FF7A00;color:#fff;border-radius:3px 0 0 3px;padding:2px 4px", "background:#0f172a;color:#fff;border-radius:0 3px 3px 0;padding:2px 4px");
  }
})();
