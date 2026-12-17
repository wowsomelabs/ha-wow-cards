/*
 * WOW Cards settings for Home Assistant
 *   custom:wow-settings-card
 *
 * One place for the settings every card shares, in two levels: the home (Home Assistant's
 * system store, the same on every device; only admins change it) and this device (this
 * browser). A card's own option still wins over both. The levels live in wow-core.js
 * (globalThis.__wowSettings); this card only shows and changes them.
 *
 * It also offers to create the «WOW Cards» dashboard in the sidebar, with this card and the
 * migrator, so the settings are always one tap away.
 *
 * type: custom:wow-settings-card
 */
(() => {
const WI = globalThis.__wowI18n, WS = globalThis.__wowSettings; // from wow-core.js (deps: ["core"])
const VERSION = "1.0.0";
const DASH = "wow-cards";
const SECTIONS = ["home", "price", "device"];
const TOU = globalThis.__wowTariff;
const TPLS = ["es", "it", "fr", "uk", "mine"];
const COUNTRY_TPL = { ES: "es", IT: "it", FR: "fr", GB: "uk" };
const DAYS = ["wk", "sat", "sun"];
const PER_COL = { peak: "251,113,133", flat: "251,191,36", valley: "74,222,128" };
/* Period name: Italy's are F1, F2 and F3; the others peak, standard and off-peak. */
const perName = (u, i, lg) => (u.tpl === "it" ? `F${i + 1}` : T(lg, TOU.key(u, i)));
/* Prices kept when the number of periods changes: the dearest and the cheapest stay where they are. */
const fitPrices = (pr, from, to) => (from === to ? pr.slice(0, to) : to === 2 ? [pr[0], pr[2]] : [pr[0], undefined, pr[1]]);
const fitDay = (d, from, to) => (from === to ? d : to === 2 ? d.replace(/1/g, "0").replace(/2/g, "1") : d.replace(/1/g, "2"));
const okNum = (x) => x !== undefined && x !== null && x !== "" && !isNaN(Number(x));
/* "0,15" or "0.15" → 0.15; empty → undefined; anything else → NaN. */
const parseNum = (v) => { const x = String(v).trim().replace(",", "."); return x === "" ? undefined : /^\d*\.?\d+$|^\d+\.$/.test(x) ? Number(x) : NaN; };
const fmtNum = (v, lang) => (okNum(v) ? Number(v).toLocaleString(lang, { maximumFractionDigits: 5, useGrouping: false }) : "");
const curSymOf = (hass) => WI.curSym(WI.fmtLang(hass, {}), WI.currency(hass, {}));
/* What the home price says, in a few words: "0,152 €/kWh", "Peak 0,18 · Standard 0,12 · Off-peak 0,07 €/kWh". */
function priceSum(p, lg, hass) {
  if (!p || typeof p !== "object") return null;
  const lang = WI.fmtLang(hass, {}), u = `${curSymOf(hass)}/kWh`, f = (v) => fmtNum(v, lang);
  const tf = p.tariff || (p.buy_price_entity ? "sensor" : okNum(p.price_peak) ? "2.0td" : "fixed");
  if (tf === "sensor" && p.buy_price_entity) {
    const st = hass?.states?.[p.buy_price_entity];
    return `${st?.attributes?.friendly_name || p.buy_price_entity} (${T(lg, "t_sensor").toLowerCase()})`;
  }
  const tu = TOU.of(p);
  if (tu && TOU.ok(tu)) return tu.prices.map((v, i) => (okNum(v) ? `${perName(tu, i, lg)} ${f(v)}` : null)).filter(Boolean).join(" · ") + ` ${u}`;
  return okNum(p.buy_price) ? `${f(p.buy_price)} ${u}` : null;
}

const I18N = {
  en: {
    title: "WOW Cards settings", card_desc: "Settings for every WOW card: for the whole home and for this device.",
    st_load: "Loading the settings…", st_home: "Home settings reach every device at once.",
    st_local: "This Home Assistant is older than 2025.12, so home settings are kept in this browser only. Update it to share them.",
    h_home: "Home", h_device: "This device", anim: "Animations",
    anim_home_d: "For every card, except those with their own setting.",
    anim_dev_d: "In this browser only. Handy on an old or slow tablet.",
    anim_dev_now: "Now {v}, as the home.",
    on: "On", off: "Off", inherit: "As the home",
    not_admin: "Only an administrator can change the home settings. Those of this device are yours.",
    reduce: "This device asks to reduce motion, and the cards always respect it.",
    saved_home: "Saved. It is already on all your devices.", saved_local: "Saved in this browser.", saved_dev: "Saved on this device.",
    err_save: "It could not be saved. Try again.",
    dash_t: "Keep it at hand", dash_d: "Create the WOW Cards dashboard in the sidebar, with these settings and the migrator.",
    dash_btn: "Create the dashboard", dash_busy: "Creating…", dash_ok: "It is in the sidebar.", dash_open: "Open", dash_err: "The dashboard could not be created. Try again.",
    dash_view: "Settings", close: "Close",
    link: "Settings for every card at once: electricity price, animations and more.",
    h_price: "Electricity price", price_d: "For the whole home: the energy cards use it to show what you pay and what you save.",
    t_fixed: "Fixed", t_tou: "By the hour", t_sensor: "Sensor",
    buy: "Buying price", peak: "Peak", flat: "Standard", valley: "Off-peak",
    tpl_l: "Your tariff", tpl_es: "Spain 2.0TD", tpl_it: "Italy F1·F2·F3", tpl_fr: "France HP/HC", tpl_uk: "UK Economy 7", tpl_mine: "My own",
    n_l: "Periods", n2: "2 periods", n3: "3 periods", prices_l: "Price of each period",
    paint: "Paint with", d_wk: "Monday to Friday", d_sat: "Saturdays", d_sun: "Sundays and holidays",
    strip_hint: "Tap or drag over the hours to paint them with the chosen period; that makes the schedule your own. With the keyboard: arrows, then Space, or 1, 2 and 3.",
    cell: "{a} to {b}: {p}", now_is: "Now: {p}", goes_down: "drops to {p} {w}", goes_up: "rises to {p} {w}", at_t: "at {t}", on_at: "on {d} at {t}",
    hol_wd: "Holidays: those of your Workday integration ({n}), all day as a Sunday.", hol_es: "Spanish national holidays, all day as a Sunday.",
    hol_none: "No holidays. Add Home Assistant's Workday integration and your country's will count.",
    sensor_l: "Price sensor", sensor_hint: "For a price that changes during the day: PVPC, Octopus, Tibber, Nord Pool…",
    sell_t: "If you sell your surplus (optional)", sell: "Selling price", sell_sensor: "Selling price sensor",
    pick_ph: "Search a sensor…", pick_change: "Change", pick_clear: "Remove", pick_none: "No sensor matches. Try another name.",
    err_num: "Write a number, like 0.15.",
    link_price: "Electricity price for the whole home: {t}.", link_noprice: "No electricity price yet: set it once for every card and device.",
    link_price_btn: "Change the price", link_set_btn: "Set the price", link_btn: "WOW Cards settings",
  },
  es: {
    title: "Ajustes de WOW Cards", card_desc: "Ajustes para todas las tarjetas WOW: de toda la casa y de este dispositivo.",
    st_load: "Cargando los ajustes…", st_home: "Los ajustes de la casa llegan al momento a todos tus dispositivos.",
    st_local: "Este Home Assistant es anterior a la 2025.12, así que los ajustes de la casa solo se guardan en este navegador. Actualízalo para compartirlos.",
    h_home: "Casa", h_device: "Este dispositivo", anim: "Animaciones",
    anim_home_d: "Para todas las tarjetas, salvo las que tengan su propio ajuste.",
    anim_dev_d: "Solo en este navegador. Útil en una tablet antigua o lenta.",
    anim_dev_now: "Ahora {v}, como la casa.",
    on: "Activadas", off: "Desactivadas", inherit: "Como la casa",
    not_admin: "Solo un administrador puede cambiar los ajustes de la casa. Los de este dispositivo son tuyos.",
    reduce: "Este dispositivo pide reducir el movimiento, y las tarjetas lo respetan siempre.",
    saved_home: "Guardado. Ya está en todos tus dispositivos.", saved_local: "Guardado en este navegador.", saved_dev: "Guardado en este dispositivo.",
    err_save: "No se ha podido guardar. Inténtalo de nuevo.",
    dash_t: "Tenlo siempre a mano", dash_d: "Crea el panel WOW Cards en la barra lateral, con estos ajustes y el migrador.",
    dash_btn: "Crear el panel", dash_busy: "Creando…", dash_ok: "Ya está en la barra lateral.", dash_open: "Abrir", dash_err: "No se ha podido crear el panel. Inténtalo de nuevo.",
    dash_view: "Ajustes", close: "Cerrar",
    link: "Ajustes para todas las tarjetas a la vez: precio de la luz, animaciones y más.",
    h_price: "Precio de la luz", price_d: "Para toda la casa: las tarjetas de energía lo usan para mostrar lo que pagas y lo que ahorras.",
    t_fixed: "Fijo", t_tou: "Por horas", t_sensor: "Sensor",
    buy: "Precio de compra", peak: "Punta", flat: "Llano", valley: "Valle",
    tpl_l: "Tu tarifa", tpl_es: "España 2.0TD", tpl_it: "Italia F1·F2·F3", tpl_fr: "Francia HP/HC", tpl_uk: "Reino Unido Economy 7", tpl_mine: "La mía",
    n_l: "Tramos", n2: "2 tramos", n3: "3 tramos", prices_l: "Precio de cada tramo",
    paint: "Pintar con", d_wk: "De lunes a viernes", d_sat: "Sábados", d_sun: "Domingos y festivos",
    strip_hint: "Toca o arrastra sobre las horas para pintarlas con el tramo elegido; así el horario pasa a ser el tuyo. Con el teclado: flechas y luego Espacio, o 1, 2 y 3.",
    cell: "De {a} a {b}: {p}", now_is: "Ahora: {p}", goes_down: "baja a {p} {w}", goes_up: "sube a {p} {w}", at_t: "a las {t}", on_at: "el {d} a las {t}",
    hol_wd: "Festivos: los de tu integración Workday ({n}), todo el día como domingo.", hol_es: "Festivos nacionales de España, todo el día como domingo.",
    hol_none: "Sin festivos. Si añades la integración Workday de Home Assistant, contarán los de tu país.",
    sensor_l: "Sensor del precio", sensor_hint: "Para un precio que cambia durante el día: PVPC, Octopus, Tibber, Nord Pool…",
    sell_t: "Si vendes lo que te sobra (opcional)", sell: "Precio de venta", sell_sensor: "Sensor del precio de venta",
    pick_ph: "Busca un sensor…", pick_change: "Cambiar", pick_clear: "Quitar", pick_none: "Ningún sensor coincide. Prueba con otro nombre.",
    err_num: "Escribe un número, por ejemplo 0,15.",
    link_price: "Precio de la luz para toda la casa: {t}.", link_noprice: "Aún no hay precio de la luz: ponlo una vez para todas las tarjetas y dispositivos.",
    link_price_btn: "Cambiar el precio", link_set_btn: "Poner el precio", link_btn: "Ajustes de WOW Cards",
  },
  ca: {
    title: "Ajustos de WOW Cards", card_desc: "Ajustos per a totes les targetes WOW: de tota la casa i d'aquest dispositiu.",
    st_load: "Carregant els ajustos…", st_home: "Els ajustos de la casa arriben a l'instant a tots els teus dispositius.",
    st_local: "Aquest Home Assistant és anterior a la 2025.12, així que els ajustos de la casa només es desen en aquest navegador. Actualitza'l i es compartiran entre tots els dispositius.",
    h_home: "Casa", h_device: "Aquest dispositiu", anim: "Animacions",
    anim_home_d: "Per a totes les targetes, excepte les que tinguin el seu propi ajust.",
    anim_dev_d: "Només en aquest navegador. Útil en una tauleta antiga o lenta.",
    anim_dev_now: "Ara {v}, com la casa.",
    on: "Activades", off: "Desactivades", inherit: "Com la casa",
    not_admin: "Només un administrador pot canviar els ajustos de la casa. Els d'aquest dispositiu són teus.",
    reduce: "Aquest dispositiu demana reduir el moviment, i les targetes ho respecten sempre.",
    saved_home: "Desat. Ja és a tots els teus dispositius.", saved_local: "Desat en aquest navegador.", saved_dev: "Desat en aquest dispositiu.",
    err_save: "No s'ha pogut desar. Torna-ho a provar.",
    dash_t: "Tingues-ho sempre a mà", dash_d: "Crea el tauler WOW Cards a la barra lateral, amb aquests ajustos i el migrador.",
    dash_btn: "Crear el tauler", dash_busy: "Creant…", dash_ok: "Ja és a la barra lateral.", dash_open: "Obre", dash_err: "No s'ha pogut crear el tauler. Torna-ho a provar.",
    dash_view: "Ajustos", close: "Tanca",
    link: "Ajustos per a totes les targetes alhora: preu de la llum, animacions i més.",
    h_price: "Preu de la llum", price_d: "Per a tota la casa: les targetes d'energia el fan servir per mostrar el que pagues i el que estalvies.",
    t_fixed: "Fix", t_tou: "Per hores", t_sensor: "Sensor",
    buy: "Preu de compra", peak: "Punta", flat: "Pla", valley: "Vall",
    tpl_l: "La teva tarifa", tpl_es: "Espanya 2.0TD", tpl_it: "Itàlia F1·F2·F3", tpl_fr: "França HP/HC", tpl_uk: "Regne Unit Economy 7", tpl_mine: "La meva",
    n_l: "Trams", n2: "2 trams", n3: "3 trams", prices_l: "Preu de cada tram",
    paint: "Pinta amb", d_wk: "De dilluns a divendres", d_sat: "Dissabtes", d_sun: "Diumenges i festius",
    strip_hint: "Toca o arrossega sobre les hores per pintar-les amb el tram triat; així l'horari passa a ser el teu. Amb el teclat: fletxes i després Espai, o 1, 2 i 3.",
    cell: "De {a} a {b}: {p}", now_is: "Ara: {p}", goes_down: "baixa a {p} {w}", goes_up: "puja a {p} {w}", at_t: "a les {t}", on_at: "el {d} a les {t}",
    hol_wd: "Festius: els de la teva integració Workday ({n}), tot el dia com diumenge.", hol_es: "Festius nacionals d'Espanya, tot el dia com diumenge.",
    hol_none: "Sense festius. Si afegeixes la integració Workday de Home Assistant, comptaran els del teu país.",
    sensor_l: "Sensor del preu", sensor_hint: "Per a un preu que canvia durant el dia: PVPC, Octopus, Tibber, Nord Pool…",
    sell_t: "Si vens el que et sobra (opcional)", sell: "Preu de venda", sell_sensor: "Sensor del preu de venda",
    pick_ph: "Cerca un sensor…", pick_change: "Canvia", pick_clear: "Treu", pick_none: "Cap sensor coincideix. Prova amb un altre nom.",
    err_num: "Escriu un número, per exemple 0,15.",
    link_price: "Preu de la llum per a tota la casa: {t}.", link_noprice: "Encara no hi ha preu de la llum: posa'l un cop per a totes les targetes i dispositius.",
    link_price_btn: "Canvia el preu", link_set_btn: "Posa el preu", link_btn: "Ajustos de WOW Cards",
  },
};
const T = (lg, k, v) => WI.t(I18N, lg, k, v);

const CSS = `
:host{display:block}
ha-card{display:block;position:relative;overflow:hidden;isolation:isolate;padding:16px;border-radius:var(--ha-card-border-radius,12px);background:#14161c;border:1px solid rgba(255,255,255,.07);color:#fff;font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased;--rgb:255,194,61;--ink:255,255,255;--bg2:rgba(255,255,255,.045);--ln:rgba(255,255,255,.08);--mut:rgba(255,255,255,.66);--ok:74,222,128;--warn:251,146,60}
ha-card.lt{background:#fff;border-color:rgba(15,23,42,.08);color:#1b1f2a;--ink:15,23,42;--bg2:rgba(15,23,42,.035);--ln:rgba(15,23,42,.1);--mut:rgba(15,23,42,.66);--ok:21,128,61;--warn:180,83,9;box-shadow:var(--ha-card-box-shadow,0 1px 3px rgba(15,23,42,.06))}
.glow{position:absolute;inset:-30% -10% auto auto;width:70%;height:90%;background:radial-gradient(closest-side,rgba(var(--rgb),.32),transparent);opacity:.5;z-index:-1;pointer-events:none}
.lt .glow{opacity:.3}
svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;flex:none}
.hd{display:flex;align-items:center;gap:12px}
.bdg{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:rgba(var(--rgb),.16);color:rgb(var(--rgb));flex:none}
.lt .bdg{color:#a86b00}
.bdg svg{width:22px;height:22px}
h2{font-size:17px;font-weight:600;letter-spacing:-.01em;margin:0}
.st{font-size:13px;color:var(--mut);margin:2px 0 0;line-height:1.4}
.note{display:flex;gap:10px;align-items:flex-start;margin-top:14px;padding:10px 12px;border-radius:12px;font-size:13px;line-height:1.45;background:rgba(var(--warn),.12);color:rgb(var(--ink))}
.note svg{color:rgb(var(--warn));margin-top:1px}
.note.info{background:var(--bg2)}
.note.info svg{color:var(--mut)}
section{margin-top:18px}
h3{font-size:11.5px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;color:var(--mut);margin:0 0 8px}
.row{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px;border-radius:14px;background:var(--bg2);border:1px solid var(--ln)}
.lbl{flex:1 1 180px;min-width:0}
.lbl b{display:block;font-size:14.5px;font-weight:600}
.lbl small{display:block;font-size:12.5px;color:var(--mut);margin-top:2px;line-height:1.4}
.seg{display:inline-flex;padding:3px;border-radius:12px;background:rgba(var(--ink),.06);flex:none;max-width:100%;flex-wrap:wrap}
.seg button{all:unset;box-sizing:border-box;cursor:pointer;padding:7px 12px;min-height:32px;border-radius:9px;font-size:13px;font-weight:500;color:var(--mut);transition:background .2s,color .2s,transform .15s;-webkit-tap-highlight-color:transparent}
.seg button:hover{color:rgb(var(--ink))}
.seg button:active{transform:scale(.96)}
.seg button[aria-checked="true"]{background:rgb(var(--rgb));color:#16130a;font-weight:600}
.seg button:focus-visible,.btn:focus-visible,a.btn:focus-visible{outline:2px solid rgb(var(--rgb));outline-offset:2px}
.seg[aria-disabled="true"] button{cursor:default;pointer-events:none}
.seg[aria-disabled="true"] button[aria-checked="true"]{background:rgba(var(--ink),.16);color:rgb(var(--ink))}
.msg{position:sticky;bottom:10px;z-index:3;width:max-content;max-width:100%;box-sizing:border-box;margin:12px 0 0 auto;padding:7px 12px;border-radius:999px;font-size:13px;display:flex;align-items:center;gap:6px;color:rgb(var(--ok));background:#1c1f27;border:1px solid var(--ln);box-shadow:0 8px 24px rgba(0,0,0,.25);opacity:0;transform:translateY(6px);transition:opacity .25s,transform .25s;pointer-events:none}
.lt .msg{background:#fff}
.msg.on{opacity:1;transform:none}
.msg.err{color:rgb(var(--warn))}
.dash{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:18px;padding:12px;border-radius:14px;border:1px dashed var(--ln)}
.dash .lbl b{font-size:14px}
.btn{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:9px 14px;border-radius:12px;font-size:14px;font-weight:600;background:rgb(var(--rgb));color:#16130a;transition:transform .15s,opacity .2s;-webkit-tap-highlight-color:transparent;white-space:nowrap}
.btn:active{transform:scale(.96)}
.btn.sec{background:rgba(var(--ink),.08);color:rgb(var(--ink))}
.btn[aria-disabled="true"]{opacity:.55;pointer-events:none}
.x{all:unset;box-sizing:border-box;cursor:pointer;margin-left:auto;align-self:flex-start;width:36px;height:36px;border-radius:10px;display:grid;place-items:center;color:var(--mut);transition:background .2s,color .2s}
.x:hover{background:rgba(var(--ink),.08);color:rgb(var(--ink))}
.x:focus-visible{outline:2px solid rgb(var(--rgb));outline-offset:2px}
@media (max-width:600px){:host([dialog]) ha-card{min-height:100dvh;border-radius:0;border:none}}
.row.col{flex-direction:column;align-items:stretch;gap:12px}
.row.col .lbl{flex:none}
.flds{display:flex;flex-wrap:wrap;gap:10px}
.fld{display:flex;flex-direction:column;gap:4px;font-size:12.5px;color:var(--mut);flex:1 1 120px;min-width:0}
.inp{display:flex;align-items:center;gap:6px;padding:0 10px;border-radius:10px;background:rgba(var(--ink),.06);border:1px solid var(--ln);transition:border-color .2s}
.inp:focus-within{border-color:rgb(var(--rgb))}
.inp:has(input[aria-invalid="true"]){border-color:rgb(var(--warn))}
.inp input{all:unset;flex:1;min-width:0;padding:9px 0;font-size:14.5px;color:rgb(var(--ink));font-variant-numeric:tabular-nums}
.inp input::placeholder{color:var(--mut)}
.inp input:disabled{cursor:default}
.inp .u{font-style:normal;font-size:12.5px;color:var(--mut);white-space:nowrap}
.hint{font-size:12px;color:var(--mut);line-height:1.45;flex-basis:100%}
.sub{padding-top:12px;border-top:1px solid var(--ln)}
.sub>b{display:block;font-size:13px;font-weight:600;margin-bottom:8px}
.pick{position:relative;flex:1 1 100%;display:flex;flex-direction:column;gap:4px;font-size:12.5px;color:var(--mut)}
.opts{position:absolute;left:0;right:0;top:100%;z-index:4;margin:4px 0 0;padding:4px;list-style:none;border-radius:12px;background:#1c1f27;border:1px solid var(--ln);box-shadow:0 12px 32px rgba(0,0,0,.35);max-height:264px;overflow:auto}
.lt .opts{background:#fff;box-shadow:0 12px 32px rgba(15,23,42,.14)}
.opts li{display:flex;flex-direction:column;gap:1px;padding:8px 10px;border-radius:8px;cursor:pointer;font-size:14px;color:rgb(var(--ink))}
.opts li small{font-size:12px;color:var(--mut)}
.opts li[aria-selected="true"],.opts li:hover{background:rgba(var(--rgb),.16)}
.opts li.none{cursor:default;color:var(--mut);background:none}
.chosen{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:6px 6px 6px 10px;border-radius:10px;background:rgba(var(--ink),.06);border:1px solid var(--ln);font-size:14px;color:rgb(var(--ink))}
.chosen .cn{flex:1;min-width:0;overflow-wrap:anywhere}
.chosen .cn small{color:var(--mut);margin-left:6px;font-size:12.5px}
.lnkb{all:unset;cursor:pointer;font-size:13px;font-weight:600;color:rgb(var(--rgb));padding:5px 8px;border-radius:8px}
.lt .lnkb{color:#8a5800}
.lnkb:hover{background:rgba(var(--rgb),.12)}
.lnkb:focus-visible{outline:2px solid rgb(var(--rgb))}
.lnkb:disabled{display:none}
.tou{display:flex;flex-direction:column;gap:12px}
.tou .seg{align-self:flex-start}
.ttl{font-size:12.5px;color:var(--mut);margin:0 0 -6px}
.dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;background:rgb(var(--c))}
.fl{display:flex;align-items:center}
.day{display:flex;flex-direction:column;gap:4px}
.day>span{font-size:12.5px;color:var(--mut)}
.cells{display:flex;touch-action:none;user-select:none;-webkit-user-select:none;cursor:crosshair;padding-top:7px}
.ro .cells{cursor:default}
.c{flex:1;min-width:0;height:28px;background:rgb(var(--c));opacity:.8;position:relative;transition:background .15s;border-radius:3px 0 0 3px}
.c:nth-child(2n){border-radius:0 3px 3px 0;margin-right:2px}
.c:first-child{border-radius:7px 0 0 7px}
.c:last-child{border-radius:0 7px 7px 0;margin-right:0}
.c:focus-visible{outline:2px solid rgb(var(--ink));outline-offset:1px;z-index:1;opacity:1}
.c.now::after{content:"";position:absolute;left:50%;top:-8px;transform:translateX(-50%);border:4px solid transparent;border-top-color:rgb(var(--ink))}
.ticks{display:flex;justify-content:space-between;font-size:11px;color:var(--mut);font-variant-numeric:tabular-nums;margin-top:-6px}
.nowl{margin:0;font-size:13.5px;display:flex;align-items:center;flex-wrap:wrap;gap:2px 0}
.nowl b{font-weight:600}
.nowl .dot{margin:0 5px 0 6px}
[hidden]{display:none!important}
.noanim *{transition:none!important}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
`;

/* Icons as path data, drawn with DOM calls so no markup is parsed. */
const ICONS = {
  gear: ["M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"],
  check: ["M20 6 9 17l-5-5"],
  info: ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", "M12 16v-4", "M12 8h.01"],
  alert: ["M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z", "M12 9v4", "M12 17h.01"],
  side: ["M3 3h18v18H3z", "M9 3v18"],
  x: ["M18 6 6 18", "M6 6l12 12"],
};
const NS = "http://www.w3.org/2000/svg";
const icon = (n) => {
  const s = document.createElementNS(NS, "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("aria-hidden", "true");
  for (const d of ICONS[n]) { const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); s.appendChild(p); }
  return s;
};
/* h("div.cls", { attr }, ...children): small DOM builder; text children become text nodes. */
const h = (tag, attrs, ...kids) => {
  const [name, ...cls] = tag.split(".");
  const el = document.createElement(name);
  if (cls.length) el.className = cls.join(" ");
  for (const [k, v] of Object.entries(attrs || {})) if (v !== undefined && v !== null && v !== false) el.setAttribute(k, v === true ? "" : v);
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) el.append(k);
  return el;
};

function isDark(hass, cfg) {
  if (cfg?.theme === "dark") return true;
  if (cfg?.theme === "light") return false;
  const d = hass?.themes?.darkMode;
  if (typeof d === "boolean") return d;
  try { return window.matchMedia("(prefers-color-scheme: dark)").matches; } catch (e) { return true; }
}
const reduceMotion = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
let seq = 0;

/* The settings over any page: a modal dialog (top layer, so it also covers an open card editor). */
const DLG_CSS = `
dialog.wow-settings-dlg{border:none;padding:0;margin:auto;background:transparent;width:min(560px,calc(100vw - 32px));max-width:none;max-height:calc(100dvh - 32px);overflow:auto;border-radius:var(--ha-card-border-radius,12px);overscroll-behavior:contain}
dialog.wow-settings-dlg:focus{outline:none}
dialog.wow-settings-dlg::backdrop{background:rgba(0,0,0,.55)}
dialog.wow-settings-dlg[open]{animation:wow-settings-in .22s cubic-bezier(.2,.8,.2,1)}
@keyframes wow-settings-in{from{opacity:0;transform:translateY(12px) scale(.98)}}
@media (max-width:600px){dialog.wow-settings-dlg{width:100vw;height:100dvh;max-height:100dvh;margin:0;border-radius:0}}
@media (prefers-reduced-motion:reduce){dialog.wow-settings-dlg[open]{animation:none}}
`;
const deepActive = () => { let a = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement; return a; };
const haHass = () => document.querySelector("home-assistant")?.hass;

class WowSettingsCard extends HTMLElement {
  static getStubConfig() { return {}; }
  /* Opens the settings over the current page; `section` scrolls to one of them ("home", "device"). */
  static open(hass, section) {
    hass = hass || haHass();
    if (!hass) return null;
    if (!document.getElementById("wow-settings-css")) {
      const st = document.createElement("style");
      st.id = "wow-settings-css";
      st.textContent = DLG_CSS;
      document.head.append(st);
    }
    document.querySelector("dialog.wow-settings-dlg")?.close();
    const back = deepActive(), d = document.createElement("dialog"), card = document.createElement("wow-settings-card");
    d.className = "wow-settings-dlg";
    d.setAttribute("aria-label", T(WI.lang(hass, {}), "title"));
    card.setConfig({ dialog: true, section });
    card._close = () => d.close();
    card.hass = hass;
    d.append(card);
    d.addEventListener("click", (e) => { if (e.target === d) d.close(); }); // the backdrop
    // Esc closes ours, not a Home Assistant dialog underneath (which may also be listening).
    d.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); d.close(); } });
    d.addEventListener("close", () => { d.remove(); back?.focus?.(); });
    document.body.append(d);
    d.showModal();
    // After the frame: a Home Assistant dialog underneath may pull the focus back to itself first.
    const focusX = () => card.shadowRoot?.querySelector(".x")?.focus();
    focusX();
    requestAnimationFrame(focusX);
    return d;
  }
  /* A line at the top of a card editor that opens the settings: where people already are. */
  /* With section "price" (energy cards) it says what the home price is, and opens the settings there. */
  static edLink(ed, section) {
    const root = ed?.shadowRoot || ed;
    if (!root) return;
    const hass = ed._hass || ed.hass, lg = WI.lang(hass, ed._config);
    const sum = section === "price" ? priceSum(WS.home?.price, lg, hass) : null;
    const text = section !== "price" ? T(lg, "link") : sum ? T(lg, "link_price", { t: sum }) : T(lg, "link_noprice");
    const label = section !== "price" ? T(lg, "link_btn") : T(lg, sum ? "link_price_btn" : "link_set_btn");
    let box = [...root.children].find((c) => c.classList?.contains("wow-set-link"));
    const key = `${text}|${label}`;
    if (box?.dataset.k === key) return;
    box?.remove();
    const btn = h("button", { type: "button", style: "background:none;border:none;padding:6px 4px;font:inherit;font-weight:600;color:var(--primary-color);cursor:pointer;white-space:nowrap;border-radius:8px" }, label);
    btn.addEventListener("click", () => WowSettingsCard.open(ed._hass || ed.hass, section));
    box = h("div.wow-set-link", { "data-k": key, style: "display:flex;align-items:center;flex-wrap:wrap;gap:4px 12px;padding:8px 12px;margin:0 0 16px;border-radius:12px;font-size:13px;line-height:1.4;color:var(--secondary-text-color);background:rgba(var(--rgb-primary-color,3,169,244),.08)" },
      h("span", { style: "flex:1 1 200px" }, text), btn);
    root.prepend(box);
    // the summary follows the home price while the editor is open
    if (section === "price" && !ed.__wowLinkOff) ed.__wowLinkOff = WS.on(() => { if (ed.isConnected) WowSettingsCard.edLink(ed, section); else { ed.__wowLinkOff?.(); ed.__wowLinkOff = null; } });
  }
  setConfig(c) {
    this._config = { ...(c || {}) };
    if (this._built) this._build();
  }
  getCardSize() { return 6; }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }
  set hass(hs) {
    WS.hass(hs);
    const first = !this._hass, lg = this._hass && this._tl;
    this._hass = hs;
    if (first || lg !== this._tl) this._build();
    else this._update(); // cheap when nothing it shows has changed
    if (first) this._checkDash();
  }
  get hass() { return this._hass; }
  get _tl() { return WI.lang(this._hass, this._config); }
  _t(k, v) { return T(this._tl, k, v); }
  get _admin() { return !!this._hass?.user?.is_admin; }

  connectedCallback() {
    this._off = WS.on(() => this._update(true));
    if (this._hass && !this._built) this._build();
  }
  disconnectedCallback() {
    this._off?.();
    this._off = null;
    clearTimeout(this._msgT);
  }

  /* A radio group: one tab stop, arrows move and choose, as in native radios. */
  _seg(label, opts, onPick) {
    const g = h("div.seg", { role: "radiogroup", "aria-labelledby": label });
    const btns = opts.map(([v, txt]) => {
      const b = h("button", { type: "button", role: "radio", "data-v": v, "aria-checked": "false", tabindex: "-1" }, txt);
      b.addEventListener("click", () => { if (g.getAttribute("aria-disabled") !== "true" && b.getAttribute("aria-checked") !== "true") onPick(v); });
      return b;
    });
    g.addEventListener("keydown", (e) => {
      const i = btns.indexOf(e.target);
      if (i < 0) return;
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      const n = btns[(i + d + btns.length) % btns.length];
      n.focus();
      n.click();
    });
    g.append(...btns);
    return g;
  }
  _setSeg(g, v, disabled) {
    if (!g) return;
    if (disabled) g.setAttribute("aria-disabled", "true");
    else g.removeAttribute("aria-disabled");
    for (const b of g.children) {
      const on = b.dataset.v === v;
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on && !disabled ? 0 : -1;
    }
  }

  _build() {
    if (!this._hass || !this._config) return;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const id = `ws${++seq}`, t = (k, v) => this._t(k, v);
    const e = (this._el = {});
    e.st = h("p.st", { id: `${id}-st` });
    e.x = h("button.x", { type: "button", "aria-label": t("close"), title: t("close") }, icon("x"));
    e.x.addEventListener("click", () => this._close?.());
    e.local = h("div.note", { role: "status", hidden: true }, icon("alert"), h("span", null, t("st_local")));
    e.admin = h("div.note.info", { hidden: true }, icon("info"), h("span", null, t("not_admin")));
    e.home = this._seg(`${id}-ha`, [["on", t("on")], ["off", t("off")]], (v) => this._save("home", v === "on"));
    e.dev = this._seg(`${id}-da`, [["auto", t("inherit")], ["on", t("on")], ["off", t("off")]], (v) => this._save("device", v === "auto" ? undefined : v === "on"));
    e.devNow = h("small", { id: `${id}-dn` });
    e.reduce = h("div.note.info", { hidden: !reduceMotion() }, icon("info"), h("span", null, t("reduce")));
    e.msg = h("div.msg", { role: "status", "aria-live": "polite" });
    this._id = id;
    e.nums = {}; e.units = []; e.picks = {};
    const num = (k, label) => {
      // Named "Peak €/kWh": the label and the unit, so a screen reader says both.
      const inp = h("input", { id: `${id}-${k}`, type: "text", inputmode: "decimal", autocomplete: "off", spellcheck: "false", "aria-labelledby": `${id}-${k}-l ${id}-${k}-u`, "aria-describedby": `${id}-err` });
      inp.addEventListener("change", () => this._numChange(k, inp));
      const u = h("i.u", { id: `${id}-${k}-u` });
      e.nums[k] = inp; e.units.push(u);
      const lb = h("span", { id: `${id}-${k}-l` }, label);
      (e.labs = e.labs || {})[k] = lb;
      return h("label.fld", { for: inp.id }, lb, h("span.inp", null, inp, u));
    };
    e.pSeg = this._seg(`${id}-ph`, [["fixed", t("t_fixed")], ["tou", t("t_tou")], ["sensor", t("t_sensor")]], (v) => { this._clearErr(); if (v === "tou") this._saveTou(this._touCfg()); else this._savePrice({ tariff: v }); });
    e.pFixed = h("div.flds", null, num("buy_price", t("buy")));
    e.pTd = this._buildTou(num);
    e.pSensor = h("div.flds", null, this._picker("buy_price_entity", t("sensor_l")), h("small.hint", null, t("sensor_hint")));
    e.pErr = h("small.hint", { id: `${id}-err`, role: "alert" });
    e.price = h("div.row.col", null,
      h("div.lbl", null, h("small", null, t("price_d"))),
      e.pSeg, e.pFixed, e.pTd, e.pSensor, e.pErr,
      h("div.sub", null, h("b", null, t("sell_t")), h("div.flds", null, num("sell_price", t("sell")), this._picker("sell_price_entity", t("sell_sensor")))));
    e.dashBtn = h("button.btn", { type: "button" }, t("dash_btn"));
    e.dashBtn.addEventListener("click", () => this._createDash());
    e.dashOpen = h("a.btn.sec", { href: `/${DASH}/settings`, hidden: true }, t("dash_open"));
    e.dashOpen.addEventListener("click", (ev) => {
      // Navigate inside the Home Assistant app instead of reloading the page.
      ev.preventDefault();
      this._close?.();
      history.pushState(null, "", e.dashOpen.getAttribute("href"));
      window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
    });
    e.dashD = h("small", null, t("dash_d"));
    e.dash = h("div.dash", { hidden: true }, h("span.bdg", null, icon("side")), h("div.lbl", null, h("b", null, t("dash_t")), e.dashD), e.dashBtn, e.dashOpen);
    e.card = h("ha-card", { lang: this._tl, "aria-labelledby": `${id}-t` },
      h("div.glow", { "aria-hidden": "true" }),
      h("div.hd", null, h("span.bdg", null, icon("gear")), h("div", null, h("h2", { id: `${id}-t` }, t("title")), e.st), this._config.dialog && e.x),
      e.local,
      h("section", { "aria-labelledby": `${id}-hh`, "data-sec": "home" },
        h("h3", { id: `${id}-hh` }, t("h_home")),
        h("div.row", null, h("div.lbl", null, h("b", { id: `${id}-ha` }, t("anim")), h("small", null, t("anim_home_d"))), e.home),
        e.admin),
      h("section", { "aria-labelledby": `${id}-ph`, "data-sec": "price" },
        h("h3", { id: `${id}-ph` }, t("h_price")),
        e.price),
      h("section", { "aria-labelledby": `${id}-dh`, "data-sec": "device" },
        h("h3", { id: `${id}-dh` }, t("h_device")),
        h("div.row", null, h("div.lbl", null, h("b", { id: `${id}-da` }, t("anim")), h("small", null, t("anim_dev_d")), e.devNow), e.dev),
        e.reduce),
      e.msg,
      e.dash);
    const style = document.createElement("style");
    style.textContent = CSS;
    this.shadowRoot.replaceChildren(style, e.card);
    this._built = true;
    this._update(true);
    this.toggleAttribute("dialog", !!this._config.dialog);
    const sec = SECTIONS.includes(this._config.section) && this.shadowRoot.querySelector(`[data-sec="${this._config.section}"]`);
    if (sec) requestAnimationFrame(() => sec.scrollIntoView({ block: "start", behavior: reduceMotion() ? "auto" : "smooth" }));
    this._paintDash();
  }

  _update(force) {
    const e = this._el;
    if (!e || !this._hass) return;
    // Home Assistant sends a new hass on every state change in the house: repaint only for what this card shows.
    // the minute too: the price section says which period it is now
    const key = [isDark(this._hass, this._config), this._admin, WS.status, JSON.stringify(WS.home), JSON.stringify(WS.device), this._dash, Math.floor(Date.now() / 6e4)].join("|");
    if (!force && key === this._key) return;
    this._key = key;
    e.card.classList.toggle("lt", !isDark(this._hass, this._config));
    e.card.classList.toggle("noanim", WS.resolve("animations", undefined, true) === false);
    const st = WS.status;
    e.st.textContent = this._t(st === "loading" ? "st_load" : "st_home");
    e.local.hidden = st !== "local";
    e.admin.hidden = this._admin || st === "local";
    const homeOn = WS.home?.animations !== false;
    // Without the system store the home level is this browser's, so anyone may change it.
    this._setSeg(e.home, homeOn ? "on" : "off", st === "loading" || (!this._admin && st !== "local"));
    const dv = WS.device.animations;
    this._setSeg(e.dev, dv === true ? "on" : dv === false ? "off" : "auto", false);
    e.devNow.textContent = dv === undefined ? this._t("anim_dev_now", { v: this._t(homeOn ? "on" : "off").toLowerCase() }) : "";
    e.devNow.hidden = dv !== undefined;
    this._paintPrice(st === "loading" || (!this._admin && st !== "local"));
    this._paintDash();
  }

  /* ---------- electricity price (home level) ---------- */
  get _price() { return WS.home?.price && typeof WS.home.price === "object" ? WS.home.price : {}; }
  _paintPrice(ro) {
    const e = this._el, p = this._price, lang = WI.fmtLang(this._hass, this._config);
    let tf = p.tariff || (p.buy_price_entity ? "sensor" : okNum(p.price_peak) ? "2.0td" : "fixed");
    if (tf === "2.0td") tf = "tou";
    this._setSeg(e.pSeg, tf, ro);
    e.pFixed.hidden = tf !== "fixed"; e.pTd.hidden = tf !== "tou"; e.pSensor.hidden = tf !== "sensor";
    const tu = tf === "tou" ? TOU.of(p.tariff === "2.0td" ? p : { ...p, tariff: "tou" }) : null;
    if (tu) this._paintTou(tu, ro);
    const u = `${curSymOf(this._hass)}/kWh`;
    e.units.forEach((x) => { x.textContent = u; });
    for (const [k, inp] of Object.entries(e.nums)) {
      inp.disabled = ro;
      // never rewrite a field while someone is typing in it
      const v = /^tou\d$/.test(k) ? tu?.prices[Number(k[3])] : p[k];
      if (this.shadowRoot.activeElement !== inp && inp.getAttribute("aria-invalid") !== "true") inp.value = fmtNum(v, lang);
    }
    for (const [k, pk] of Object.entries(e.picks)) pk.paint(p[k], ro);
  }
  _numChange(k, inp) {
    const v = parseNum(inp.value);
    if (Number.isNaN(v) || v < 0 || v > 10) {
      inp.setAttribute("aria-invalid", "true");
      this._el.pErr.textContent = this._t("err_num");
      return;
    }
    inp.removeAttribute("aria-invalid");
    this._el.pErr.textContent = "";
    if (/^tou\d$/.test(k)) { const c = this._touCfg(), pr = [...(c.prices || [])]; pr[Number(k[3])] = v; if (pr[Number(k[3])] !== (c.prices || [])[Number(k[3])]) this._saveTou({ ...c, prices: pr }); return; }
    if (v !== this._price[k]) this._savePrice({ [k]: v });
  }
  _clearErr() {
    Object.values(this._el.nums).forEach((i) => { if (i.getAttribute("aria-invalid") === "true") { i.removeAttribute("aria-invalid"); i.value = ""; } });
    this._el.pErr.textContent = "";
    this._paintPrice(false);
  }
  _savePrice(patch) {
    const next = { ...this._price, ...patch };
    if (!next.tariff) next.tariff = "fixed";
    Object.keys(next).forEach((k) => next[k] === undefined && delete next[k]);
    return this._save("home", { price: next });
  }
  /* ---------- by the hour: templates, the price of each period and a 24-hour strip per kind of day ---------- */
  /* The Workday integration's sensor, if there is one: it knows the holidays of the user's country. */
  get _workday() { return Object.values(this._hass?.states || {}).find((st) => st.entity_id.startsWith("binary_sensor.") && Array.isArray(st.attributes?.workdays))?.entity_id || ""; }
  _holFor(tpl) { return this._workday || (tpl === "es" ? "es" : ""); }
  /* What is stored under `tou`, or a start for it: the old 2.0TD prices, else the template of the home's country. */
  _touCfg() {
    const p = this._price;
    if (p.tariff === "tou" && p.tou && typeof p.tou === "object") return { ...p.tou };
    if (p.tariff === "2.0td") return { tpl: "es", prices: [p.price_peak, p.price_flat, p.price_valley], hol: this._holFor("es") };
    const tpl = COUNTRY_TPL[this._hass?.config?.country] || "es";
    return { tpl, prices: [], hol: this._holFor(tpl) };
  }
  _saveTou(tou) {
    const o = { ...tou };
    if (o.tpl !== "mine") ["wk", "sat", "sun", "n"].forEach((k) => delete o[k]);
    if (Array.isArray(o.prices)) o.prices = o.prices.map((v) => (okNum(v) ? Number(v) : null));
    return this._savePrice({ tariff: "tou", tou: o, price_peak: undefined, price_flat: undefined, price_valley: undefined });
  }
  _setTpl(tpl) {
    const u = TOU.of({ tariff: "tou", tou: this._touCfg() }), c = this._touCfg();
    if (tpl === "mine") return this._saveTou({ tpl, n: u.n, prices: u.prices, wk: u.wk, sat: u.sat, sun: u.sun, hol: c.hol || this._holFor(tpl) });
    return this._saveTou({ tpl, prices: fitPrices(u.prices, u.n, TOU.TPL[tpl].n), hol: this._holFor(tpl) });
  }
  _setN(n) {
    const u = TOU.of({ tariff: "tou", tou: this._touCfg() });
    if (u.n === n) return;
    this._brush = Math.min(this._brush || 0, n - 1);
    this._saveTou({ ...this._touCfg(), tpl: "mine", n, prices: fitPrices(u.prices, u.n, n), wk: fitDay(u.wk, u.n, n), sat: fitDay(u.sat, u.n, n), sun: fitDay(u.sun, u.n, n) });
  }
  _buildTou(num) {
    const id = this._id, t = (k, v) => this._t(k, v), e = this._el;
    e.tTpl = this._seg(`${id}-tl`, TPLS.map((k) => [k, t(`tpl_${k}`)]), (v) => this._setTpl(v));
    e.tN = this._seg(`${id}-nl`, [["2", t("n2")], ["3", t("n3")]], (v) => this._setN(Number(v)));
    e.tNBox = h("div.tou", null, h("p.ttl", { id: `${id}-nl` }, t("n_l")), e.tN);
    e.tPrices = h("div.flds", { role: "group", "aria-labelledby": `${id}-pl` }, num("tou0", ""), num("tou1", ""), num("tou2", ""));
    e.tDots = [0, 1, 2].map((i) => { const d = h("i.dot", { "aria-hidden": "true" }), lb = e.labs[`tou${i}`], fl = h("span.fl"); lb.replaceWith(fl); fl.append(d, lb); return d; });
    this._brush = 0;
    e.tPal = this._seg(`${id}-pa`, [0, 1, 2].map((i) => [String(i), ""]), (v) => { this._brush = Number(v); this._setSeg(e.tPal, v, false); });
    e.tCells = {}; e.tGrids = {};
    const days = DAYS.map((d) => {
      const cells = [];
      for (let i = 0; i < 48; i++) cells.push(h("span.c", { role: "gridcell", tabindex: "-1" }));
      const row = h("div.cells", { role: "row" }, cells);
      const grid = h("div", { role: "grid", "aria-labelledby": `${id}-${d}`, "aria-describedby": `${id}-sh` }, row);
      e.tCells[d] = cells; e.tGrids[d] = grid;
      this._strip(d, row, cells);
      return h("div.day", null, h("span", { id: `${id}-${d}` }, t(`d_${d}`)), grid);
    });
    const lang = WI.fmtLang(this._hass, this._config);
    e.tNow = h("p.nowl", { role: "status" });
    e.tHol = h("small.hint");
    return h("div.tou", null,
      h("p.ttl", { id: `${id}-tl` }, t("tpl_l")), e.tTpl, e.tNBox,
      h("p.ttl", { id: `${id}-pl` }, t("prices_l")), e.tPrices,
      h("div.pal", null, h("p.ttl", { id: `${id}-pa` }, t("paint")), e.tPal),
      ...days,
      h("div.ticks", { "aria-hidden": "true" }, ...[0, 6, 12, 18, 24].map((x) => h("span", null, WI.hour(x, lang)))),
      e.tNow, e.tHol, h("small.hint", { id: `${id}-sh` }, t("strip_hint")));
  }
  /* Painting: pointer (tap or drag, saved on release) and keyboard (roving focus; saved shortly after). */
  _strip(d, row, cells) {
    let drag = false;
    const at = (x) => { const r = row.getBoundingClientRect(); return Math.max(0, Math.min(47, Math.floor(((x - r.left) / r.width) * 48))); };
    row.addEventListener("pointerdown", (ev) => {
      if (this._roTou || ev.button > 0) return;
      drag = true;
      row.setPointerCapture?.(ev.pointerId);
      ev.preventDefault();
      this._paintCell(d, at(ev.clientX));
    });
    row.addEventListener("pointermove", (ev) => { if (drag) this._paintCell(d, at(ev.clientX)); });
    const end = () => { if (drag) { drag = false; this._commitTou(0); } };
    row.addEventListener("pointerup", end);
    row.addEventListener("pointercancel", end);
    row.addEventListener("keydown", (ev) => {
      const i = cells.indexOf(ev.target);
      if (i < 0) return;
      const mv = { ArrowRight: 1, ArrowLeft: -1, Home: -i, End: 47 - i }[ev.key];
      const dv = { ArrowDown: 1, ArrowUp: -1 }[ev.key];
      if (mv !== undefined || dv !== undefined) {
        ev.preventDefault();
        const nd = dv ? DAYS[Math.max(0, Math.min(2, DAYS.indexOf(d) + dv))] : d, j = Math.max(0, Math.min(47, i + (mv || 0)));
        this._focusCell(nd, j);
        if (ev.shiftKey && !this._roTou) { this._paintCell(nd, j); this._commitTou(700); }
        return;
      }
      if (this._roTou) return;
      const n = this._tu?.n || 3, k = /^[1-3]$/.test(ev.key) ? Number(ev.key) - 1 : null;
      if (k !== null && k < n) { this._brush = k; this._setSeg(this._el.tPal, String(k), false); }
      if (k !== null && k >= n) return;
      if (ev.key === " " || ev.key === "Enter" || k !== null) { ev.preventDefault(); this._paintCell(d, i); this._commitTou(700); }
    });
  }
  _focusCell(d, j) {
    for (const dd of DAYS) this._el.tCells[dd].forEach((c, i) => { c.tabIndex = dd === d && i === j ? 0 : -1; });
    this._fc = [d, j];
    this._el.tCells[d][j].focus();
  }
  _paintCell(d, i) {
    const u = this._tu;
    if (!u) return;
    const dr = (this._draft = this._draft || { wk: u.wk, sat: u.sat, sun: u.sun }), b = String(Math.min(this._brush || 0, u.n - 1));
    if (dr[d][i] === b) return;
    dr[d] = dr[d].slice(0, i) + b + dr[d].slice(i + 1);
    this._paintStrip({ ...u, ...dr });
  }
  _commitTou(wait) {
    clearTimeout(this._dT);
    this._dT = setTimeout(() => {
      const dr = this._draft, u = this._tu;
      this._draft = null;
      if (!dr || !u || DAYS.every((d) => dr[d] === u[d])) return;
      this._saveTou({ ...this._touCfg(), tpl: "mine", n: u.n, prices: u.prices, ...dr, hol: this._touCfg().hol ?? this._holFor("mine") });
    }, wait);
  }
  _paintTou(u, ro) {
    const e = this._el, lg = this._tl, lang = WI.fmtLang(this._hass, this._config), t = (k, v) => this._t(k, v);
    this._tu = u; this._roTou = ro;
    e.pTd.classList.toggle("ro", ro);
    this._setSeg(e.tTpl, u.tpl, ro);
    e.tNBox.hidden = u.tpl !== "mine";
    this._setSeg(e.tN, String(u.n), ro);
    for (let i = 0; i < 3; i++) {
      const on = i < u.n, k = TOU.key(u, Math.min(i, u.n - 1));
      e.nums[`tou${i}`].closest(".fld").hidden = !on;
      e.labs[`tou${i}`].textContent = on ? perName(u, i, lg) : "";
      e.tDots[i].style.setProperty("--c", PER_COL[k]);
      const b = e.tPal.children[i];
      b.hidden = !on;
      if (on) b.replaceChildren(h("i.dot", { "aria-hidden": "true", style: `--c:${PER_COL[k]}` }), perName(u, i, lg));
    }
    if ((this._brush || 0) >= u.n) this._brush = u.n - 1;
    this._setSeg(e.tPal, String(this._brush || 0), ro);
    this._paintStrip(this._draft ? { ...u, ...this._draft } : u);
    // now, and the next change
    const now = Date.now(), i = TOU.at(u, now), nx = TOU.next(u, now);
    const dot = (j) => h("i.dot", { "aria-hidden": "true", style: `--c:${PER_COL[TOU.key(u, j)]}` });
    const parts = [h("span", null, t("now_is", { p: "" })), dot(i), h("b", null, perName(u, i, lg))];
    if (nx) {
      const sameDay = new Date(nx.t).toDateString() === new Date(now).toDateString(), tm = WI.time(nx.t, lang);
      const w = sameDay ? t("at_t", { t: tm }) : t("on_at", { d: new Date(nx.t).toLocaleDateString(lang, { weekday: "long" }), t: tm });
      const nm = u.tpl === "it" ? perName(u, nx.i, lg) : perName(u, nx.i, lg).toLowerCase(); // in a sentence: "drops to off-peak"
      parts.push(h("span", null, "\u00a0·\u00a0"), h("span", null, t(nx.i > i ? "goes_down" : "goes_up", { p: nm, w })));
    }
    e.tNow.replaceChildren(...parts);
    const wd = u.hol && u.hol.includes(".") ? this._hass?.states?.[u.hol] : null;
    e.tHol.textContent = wd ? t("hol_wd", { n: wd.attributes?.friendly_name || u.hol }) : u.hol === "es" || u.tpl === "es" ? t("hol_es") : t("hol_none");
  }
  _paintStrip(u) {
    const e = this._el, lg = this._tl, lang = WI.fmtLang(this._hass, this._config), now = new Date();
    const today = now.getDay() === 0 ? "sun" : now.getDay() === 6 ? "sat" : "wk", slot = now.getHours() * 2 + (now.getMinutes() >= 30 ? 1 : 0);
    const tm = (k) => WI.time(new Date(2000, 0, 1, Math.floor(k / 2), (k % 2) * 30).getTime(), lang);
    const names = [0, 1, 2].map((i) => (i < u.n ? perName(u, i, lg) : ""));
    const sig = [u[DAYS[0]], u[DAYS[1]], u[DAYS[2]], names.join(), today, slot, this._roTou].join("|");
    if (sig === this._stripSig) return;
    this._stripSig = sig;
    if (!this._fc) this._fc = [today, slot];
    for (const d of DAYS) {
      e.tGrids[d].setAttribute("aria-readonly", String(!!this._roTou));
      e.tCells[d].forEach((c, k) => {
        const j = Math.min(u.n - 1, Number(u[d][k]) || 0);
        c.style.setProperty("--c", PER_COL[TOU.key(u, j)]);
        c.setAttribute("aria-label", this._t("cell", { a: tm(k), b: tm(k + 1), p: names[j] }));
        c.classList.toggle("now", d === today && k === slot);
        c.tabIndex = this._fc[0] === d && this._fc[1] === k ? 0 : -1;
      });
    }
  }
  /* A sensor search of our own: Home Assistant's entity picker only renders inside its card editor. */
  _picker(key, label) {
    const id = `${this._id}-${key}`, t = (k, v) => this._t(k, v);
    const inp = h("input", { id, type: "text", role: "combobox", "aria-autocomplete": "list", "aria-expanded": "false", "aria-controls": `${id}-l`, autocomplete: "off", spellcheck: "false", placeholder: t("pick_ph") });
    const list = h("ul.opts", { id: `${id}-l`, role: "listbox", "aria-label": label, hidden: true });
    const name = h("span.cn"), change = h("button.lnkb", { type: "button" }, t("pick_change")), clear = h("button.lnkb", { type: "button" }, t("pick_clear"));
    const chosen = h("div.chosen", { hidden: true }, name, change, clear);
    const field = h("span.inp", null, inp);
    const box = h("div.pick", null, h("label", { for: id }, label), chosen, field, list);
    let opts = [], act = -1, editing = false, cur;
    const label_ = (st) => st?.attributes?.friendly_name || st?.entity_id;
    const valueTxt = (st) => {
      if (!st) return "";
      const n = Number(st.state), v = st.state !== "" && !isNaN(n) ? fmtNum(n, WI.fmtLang(this._hass, this._config)) : st.state;
      return `${v} ${st.attributes?.unit_of_measurement || ""}`.trim();
    };
    const norm = (x) => String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const isPrice = (st) => /\/\s*(k|m)?wh$/i.test(st.attributes?.unit_of_measurement || "");
    const looksPrice = (st) => isPrice(st) || /price|precio|preu|tarif|pvpc|octopus|tibber|nord ?pool|esios/i.test(`${st.entity_id} ${label_(st)}`);
    // Selling sensors first for the selling price, last for the buying one.
    const sells = (st) => /export|sell|feed|venta|venda|excedent|inyecc|injecc|compens/i.test(`${st.entity_id} ${label_(st)}`);
    const fit = (st) => (sells(st) === (key === "sell_price_entity") ? 1 : 0);
    const find = (q) => {
      const all = Object.values(this._hass?.states || {}).filter((st) => /^(sensor|input_number)\./.test(st.entity_id));
      const nq = norm(q), hit = nq ? all.filter((st) => norm(`${label_(st)} ${st.entity_id}`).includes(nq)) : all.filter(looksPrice);
      return hit.sort((a, b) => looksPrice(b) - looksPrice(a) || fit(b) - fit(a) || isPrice(b) - isPrice(a) || norm(label_(a)).localeCompare(norm(label_(b)))).slice(0, 8);
    };
    const close = () => { list.hidden = true; inp.setAttribute("aria-expanded", "false"); inp.removeAttribute("aria-activedescendant"); act = -1; };
    const mark = () => {
      [...list.children].forEach((li, i) => li.setAttribute("aria-selected", String(i === act)));
      if (act >= 0) { inp.setAttribute("aria-activedescendant", `${id}-o${act}`); list.children[act]?.scrollIntoView?.({ block: "nearest" }); }
      else inp.removeAttribute("aria-activedescendant");
    };
    const show = () => {
      opts = find(inp.value);
      act = opts.length ? 0 : -1;
      list.replaceChildren(...(opts.length ? opts.map((st, i) => {
        const li = h("li", { id: `${id}-o${i}`, role: "option", "aria-selected": "false" }, label_(st), h("small", null, `${valueTxt(st)} · ${st.entity_id}`));
        li.addEventListener("mousedown", (ev) => ev.preventDefault()); // keep the focus in the field
        li.addEventListener("click", () => pick(st.entity_id));
        return li;
      }) : [h("li.none", { role: "option", "aria-disabled": "true", "aria-selected": "false" }, t("pick_none"))]));
      list.hidden = false;
      inp.setAttribute("aria-expanded", "true");
      mark();
    };
    const pick = (eid) => {
      close();
      editing = false;
      inp.value = "";
      this._savePrice({ [key]: eid });
      requestAnimationFrame(() => change.focus());
    };
    inp.addEventListener("input", show);
    inp.addEventListener("focus", show);
    inp.addEventListener("blur", () => setTimeout(() => { close(); if (editing && cur) { editing = false; paint(cur, false); } }, 150));
    inp.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        ev.preventDefault();
        if (list.hidden) { show(); return; }
        if (opts.length) { act = (act + (ev.key === "ArrowDown" ? 1 : -1) + opts.length) % opts.length; mark(); }
      } else if (ev.key === "Enter" && !list.hidden && act >= 0 && opts[act]) {
        ev.preventDefault();
        pick(opts[act].entity_id);
      } else if (ev.key === "Escape" && !list.hidden) {
        ev.preventDefault(); ev.stopPropagation(); // close the list, not the settings dialog
        close();
      }
    });
    change.addEventListener("click", () => { editing = true; paint(cur, false); inp.focus(); });
    clear.addEventListener("click", () => { this._savePrice({ [key]: undefined }); requestAnimationFrame(() => inp.focus()); });
    const paint = (v, ro) => {
      cur = v;
      const st = v ? this._hass?.states?.[v] : null;
      const has = !!v && !editing;
      chosen.hidden = !has; field.hidden = has;
      if (has) name.replaceChildren(label_(st) || v, h("small", null, st ? valueTxt(st) : v));
      inp.disabled = ro; change.disabled = ro; clear.disabled = ro;
    };
    this._el.picks[key] = { paint };
    return box;
  }

  async _save(level, value) {
    try {
      const patch = value && typeof value === "object" ? value : { animations: value };
      if (level === "home") await WS.setHome(this._hass, patch);
      else WS.setDevice(patch);
      this._msg(level === "device" ? "saved_dev" : WS.status === "local" ? "saved_local" : "saved_home");
    } catch (err) {
      this._msg("err_save", true);
      this._update();
    }
  }
  _msg(k, err) {
    const m = this._el?.msg;
    if (!m) return;
    m.replaceChildren(icon(err ? "alert" : "check"), h("span", null, this._t(k)));
    m.classList.toggle("err", !!err);
    m.classList.add("on");
    clearTimeout(this._msgT);
    if (!err) this._msgT = setTimeout(() => m.classList.remove("on"), 4000);
  }

  /* ---------- the «WOW Cards» dashboard ---------- */
  get _inDash() { return location.pathname.split("/")[1] === DASH; }
  async _checkDash() {
    if (!this._admin || this._inDash) { this._dash = "hide"; this._paintDash(); return; }
    try {
      const list = await this._hass.callWS({ type: "lovelace/dashboards/list" });
      this._dash = (list || []).some((d) => d.url_path === DASH) ? "ok" : "none";
    } catch (e) { this._dash = "hide"; }
    this._paintDash();
  }
  _paintDash() {
    const e = this._el;
    if (!e) return;
    const s = this._dash || "hide";
    e.dash.hidden = s === "hide" || !this._admin;
    e.dashBtn.hidden = s === "ok";
    e.dashOpen.hidden = s !== "ok";
    e.dashD.textContent = this._t(s === "ok" ? "dash_ok" : s === "err" ? "dash_err" : "dash_d");
    e.dashBtn.textContent = this._t(s === "busy" ? "dash_busy" : "dash_btn");
    if (s === "busy") e.dashBtn.setAttribute("aria-disabled", "true");
    else e.dashBtn.removeAttribute("aria-disabled");
  }
  async _createDash() {
    if (this._dash === "busy") return;
    this._dash = "busy";
    this._paintDash();
    const hs = this._hass;
    try {
      try {
        await hs.callWS({ type: "lovelace/dashboards/create", url_path: DASH, title: "WOW Cards", icon: "mdi:creation", mode: "storage", show_in_sidebar: true, require_admin: false });
      } catch (err) {
        // Already there (created from another device): fill it only if it is still empty.
        const cur = await hs.callWS({ type: "lovelace/config", url_path: DASH, force: false }).catch(() => null);
        if (cur?.views?.length) { this._dash = "ok"; this._paintDash(); return; }
      }
      await hs.callWS({ type: "lovelace/config/save", url_path: DASH, config: { title: "WOW Cards", views: [{
        title: this._t("dash_view"), path: "settings", icon: "mdi:cog", type: "sections", max_columns: 2,
        sections: [
          { type: "grid", cards: [{ type: "custom:wow-settings-card", grid_options: { columns: 12 } }] },
          { type: "grid", cards: [{ type: "custom:wow-migrator-card", grid_options: { columns: 12 } }] },
        ],
      }] } });
      this._dash = "ok";
    } catch (err) {
      this._dash = "err";
    }
    this._paintDash();
  }
}

if (!customElements.get("wow-settings-card")) {
  customElements.define("wow-settings-card", WowSettingsCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "wow-settings-card", name: "WOW Cards settings", description: T(WI.haLang(), "card_desc"), preview: false });
  console.info(`%c WOW-SETTINGS %c v${VERSION} `, "background:#FFC23D;color:#16130a;border-radius:3px 0 0 3px;padding:2px 4px", "background:#4ADE80;color:#0b0d12;border-radius:0 3px 3px 0;padding:2px 4px");
}
})();
