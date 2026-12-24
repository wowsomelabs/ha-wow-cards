/*
 * EV WOW Card
 * WOW moment: pick your car's battery and nothing else. The card finds the rest of the car and its
 * charger on its own and draws them as an illustration in the car's own colour. The battery is seen
 * through the floor, twelve cells lit up to its level, with a mark at the charge limit; plugged in, beads
 * of energy run down the cable, green from the sun, blue in off-peak hours, amber from the grid, faster
 * with more kilowatts. It says when it will be full and what it has cost so far; a door, the boot or a
 * window left open is drawn open, a soft tyre turns orange.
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
  const GREEN = "74,222,128", AMBER = "251,191,36", BLUE = "96,165,250", TEAL = "45,212,191", ORANGE = "251,146,60", RED = "248,113,113", GREY = "148,163,184", VIOLET = "167,139,250", ROSE = "251,113,133";
  const TYRE = [TEAL, BLUE, AMBER, "192,132,252"]; // a colour for each wheel
  const ON_W = 300; // a charge: the charger above 300 W
  const KWH_KM = 0.16; // to guess the battery from the range when it is not given: about 16 kWh per 100 km

  const I18N = {
    en: {
      title: "Electric car", none_t: "Choose your car", none_s: "Pick its battery level in the editor: the card finds the rest of the car and its charger on its own.", not_found: "Entity not found: {id}",
      st_charging: "Charging", st_complete: "Charged", st_wait: "Plugged in, not charging", st_parked: "Parked",
      limit: "limit {v}", full_at: "{l} at {t}", so_far: "{v} so far", sun: "{p} from the sun", rate: "+{v}/h",
      w_open: "{name} open", w_doors: "{n} doors open", w_tyre: "Check the tyre pressure", w_unlock: "Unlocked and nobody inside",
      adv_now: "Plug it in now: at {l} by {e}", adv_off: "Plug it in: off-peak from {s}, at {l} by {e}", adv_wait: "Waiting for off-peak at {s}: at {l} by {e}", adv_go: "Charging now, it would reach {l} by {e}",
      t_locked: "Locked", t_unlocked: "Unlocked", t_sentry: "Sentry", t_in: "Inside {v}", t_out: "Outside {v}", t_tyres: "Tyres {v}",
      r_ins: "<b>{km}</b> driven and <b>{kwh}</b> charged in <b>{n}</b> charges", r_sun: ", <b>{p}</b> from the sun", r_cost: ". It cost about <b>{c}</b>, <b>{p}</b> per 100 km", r_fuel: "; in petrol, <b>{f}</b>: <o>{s}</o> saved", r_eff: ". It uses <b>{e}</b> per 100 km.", r_none: "It did not charge in this period.",
      r_bat: "Battery", r_days: "Charged each day", r_when: "When it charged", r_ses: "Charges", r_sum: "Summary", r_tyres: "Tyres", r_temp: "Temperature", r_pos: "Front left|Front right|Rear left|Rear right", r_ctl: "Controls", r_now: "Right now",
      s_km: "Driven", s_kwh: "Charged", s_eff: "Uses", s_cost: "Cost", s_p100: "Per 100 km", s_fuel: "In petrol", s_saved: "Saved", s_sun: "From the sun", s_ses: "Charges",
      lg_sun: "Sun", lg_grid: "Grid", lg_off: "Off-peak", lg_peak: "Peak", lg_flat: "Standard", r_src: "Where it came from", s_avg: "Average price", r_batp: ", <b>{p}</b> from the battery", bat: "{p} from the battery", src_at: "{e} at {p}", l_battery_discharge_entity: "Home battery, discharging power (to know what it gives the car)", l_battery_power_entity: "Or home battery with a sign (+ charging)", l_battery_power_invert: "Invert the battery sign", l_battery_price: "Price of a kWh from the battery (empty: the off-peak price)", per100: "/100 km",
      c_start: "Charge now", c_stop: "Stop charging", c_sure: "Sure? Tap again", c_limit: "Charge limit", c_amps: "Charging current", c_dec: "Lower {w}", c_inc: "Raise {w}",
      n_lock: "Lock", n_sentry: "Sentry mode", n_in: "Inside", n_out: "Outside", n_odo: "Odometer", v_on: "On", v_off: "Off",
      l_entity: "Battery level of the car", l_charger: "Charger, any of its entities (empty: found on its own)", l_power_meter: "Meter that shows the charging power live (empty: the charger's own)", l_fuel_consumption: "Petrol car to compare: litres per 100 km", l_fuel_price: "Petrol price per litre", l_battery_capacity: "Battery in kWh (empty: estimated)", l_charge_power: "Charging power in kW (empty: 7)",
      e_car: "Car", e_auto: "Automatic", e_saloon: "Saloon|like a Model 3", e_suv: "SUV|like a Model Y", e_compact: "Compact|any electric car", e_paint: "Paint", e_colors: "Grey|White|Silver|Black|Blue|Red|Green|Orange|Another colour",
      card_desc: "Your electric car alive: its battery level, energy flowing in from the sun or the grid, when it will be full and what it costs, and every charge in detail.",
    },
    es: {
      title: "Coche eléctrico", none_t: "Elige tu coche", none_s: "Elige en el editor su nivel de batería: la tarjeta encuentra sola el resto del coche y su cargador.", not_found: "No se encuentra la entidad: {id}",
      st_charging: "Cargando", st_complete: "Cargado", st_wait: "Enchufado, sin cargar", st_parked: "Aparcado",
      limit: "límite {v}", full_at: "al {l} a las {t}", so_far: "{v} hasta ahora", sun: "{p} del sol", rate: "+{v}/h",
      w_open: "Sin cerrar: {name}", w_doors: "{n} puertas abiertas", w_tyre: "Revisa la presión de las ruedas", w_unlock: "Sin cerrar y no hay nadie dentro",
      adv_now: "Si lo enchufas ahora, al {l} a las {e}", adv_off: "Si lo enchufas, en horas valle (desde las {s}) al {l} a las {e}", adv_wait: "Esperando al valle (desde las {s}): al {l} a las {e}", adv_go: "Si empieza ahora, al {l} a las {e}",
      t_locked: "Cerrado", t_unlocked: "Abierto", t_sentry: "Centinela", t_in: "Dentro {v}", t_out: "Fuera {v}", t_tyres: "Ruedas {v}",
      r_ins: "<b>{km}</b> recorridos y <b>{kwh}</b> cargados en <b>{n}</b> cargas", r_sun: ", <b>{p}</b> del sol", r_cost: ". Costó unos <b>{c}</b>, <b>{p}</b> cada 100 km", r_fuel: "; en gasolina, <b>{f}</b>: <o>{s}</o> ahorrados", r_eff: ". Gasta <b>{e}</b> cada 100 km.", r_none: "En este periodo no cargó.",
      r_bat: "Batería", r_days: "Cargado cada día", r_when: "Cuándo cargó", r_ses: "Cargas", r_sum: "Resumen", r_tyres: "Ruedas", r_temp: "Temperatura", r_pos: "Del. izq.|Del. der.|Tras. izq.|Tras. der.", r_ctl: "Mandos", r_now: "Ahora mismo",
      s_km: "Recorrido", s_kwh: "Cargado", s_eff: "Gasta", s_cost: "Coste", s_p100: "Cada 100 km", s_fuel: "En gasolina", s_saved: "Ahorrado", s_sun: "Del sol", s_ses: "Cargas",
      lg_sun: "Sol", lg_grid: "Red", lg_off: "Valle", lg_peak: "Punta", lg_flat: "Llano", r_src: "De dónde vino", s_avg: "Precio medio", r_batp: ", <b>{p}</b> de la batería", bat: "{p} de la batería", src_at: "{e} a {p}", l_battery_discharge_entity: "Batería de casa, potencia de descarga (para saber cuánto le da al coche)", l_battery_power_entity: "O batería de casa con signo (+ carga)", l_battery_power_invert: "Invertir signo de la batería", l_battery_price: "Precio del kWh de la batería (vacío: el del valle)", per100: "/100 km",
      c_start: "Cargar ahora", c_stop: "Parar la carga", c_sure: "¿Seguro? Toca otra vez", c_limit: "Límite de carga", c_amps: "Intensidad de carga", c_dec: "Bajar {w}", c_inc: "Subir {w}",
      n_lock: "Cerradura", n_sentry: "Modo centinela", n_in: "Dentro", n_out: "Fuera", n_odo: "Cuentakilómetros", v_on: "Activado", v_off: "Desactivado",
      l_entity: "Nivel de batería del coche", l_charger: "Cargador, cualquiera de sus entidades (vacío: lo encuentra solo)", l_power_meter: "Medidor que da la potencia de carga en directo (vacío: el del cargador)", l_fuel_consumption: "Coche de gasolina con el que comparar: litros cada 100 km", l_fuel_price: "Precio de la gasolina por litro", l_battery_capacity: "Batería en kWh (vacío: estimada)", l_charge_power: "Potencia de carga en kW (vacío: 7)",
      e_car: "Coche", e_auto: "Automático", e_saloon: "Berlina|tipo Model 3", e_suv: "SUV|tipo Model Y", e_compact: "Compacto|cualquier eléctrico", e_paint: "Pintura", e_colors: "Gris|Blanco|Plata|Negro|Azul|Rojo|Verde|Naranja|Otro color",
      card_desc: "Tu coche eléctrico en vivo: el nivel de la batería, la energía que entra del sol o de la red, cuándo estará lleno y cuánto cuesta, y cada carga al detalle.",
    },
    ca: {
      title: "Cotxe elèctric", none_t: "Tria el teu cotxe", none_s: "Tria a l'editor el seu nivell de bateria: la targeta troba sola la resta del cotxe i el carregador.", not_found: "No es troba l'entitat: {id}",
      st_charging: "Carregant", st_complete: "Carregat", st_wait: "Endollat, sense carregar", st_parked: "Aparcat",
      limit: "límit {v}", full_at: "al {l} a les {t}", so_far: "{v} fins ara", sun: "{p} del sol", rate: "+{v}/h",
      w_open: "Sense tancar: {name}", w_doors: "{n} portes obertes", w_tyre: "Revisa la pressió de les rodes", w_unlock: "Sense tancar i no hi ha ningú a dins",
      adv_now: "Si l'endolles ara, al {l} a les {e}", adv_off: "Si l'endolles, en hores vall (des de les {s}) al {l} a les {e}", adv_wait: "Esperant la vall (des de les {s}): al {l} a les {e}", adv_go: "Si comença ara, al {l} a les {e}",
      t_locked: "Tancat", t_unlocked: "Obert", t_sentry: "Sentinella", t_in: "A dins {v}", t_out: "A fora {v}", t_tyres: "Rodes {v}",
      r_ins: "<b>{km}</b> recorreguts i <b>{kwh}</b> carregats en <b>{n}</b> càrregues", r_sun: ", <b>{p}</b> del sol", r_cost: ". Va costar uns <b>{c}</b>, <b>{p}</b> cada 100 km", r_fuel: "; en gasolina, <b>{f}</b>: <o>{s}</o> estalviats", r_eff: ". Gasta <b>{e}</b> cada 100 km.", r_none: "En aquest període no va carregar.",
      r_bat: "Bateria", r_days: "Carregat cada dia", r_when: "Quan va carregar", r_ses: "Càrregues", r_sum: "Resum", r_tyres: "Rodes", r_temp: "Temperatura", r_pos: "Dav. esq.|Dav. dreta|Darr. esq.|Darr. dreta", r_ctl: "Comandaments", r_now: "Ara mateix",
      s_km: "Recorregut", s_kwh: "Carregat", s_eff: "Gasta", s_cost: "Cost", s_p100: "Cada 100 km", s_fuel: "En gasolina", s_saved: "Estalviat", s_sun: "Del sol", s_ses: "Càrregues",
      lg_sun: "Sol", lg_grid: "Xarxa", lg_off: "Vall", lg_peak: "Punta", lg_flat: "Pla", r_src: "D'on va venir", s_avg: "Preu mitjà", r_batp: ", <b>{p}</b> de la bateria", bat: "{p} de la bateria", src_at: "{e} a {p}", l_battery_discharge_entity: "Bateria de casa, potència de descàrrega (per saber quant dona al cotxe)", l_battery_power_entity: "O bateria de casa amb signe (+ càrrega)", l_battery_power_invert: "Invertir el signe de la bateria", l_battery_price: "Preu del kWh de la bateria (buit: el de la vall)", per100: "/100 km",
      c_start: "Carregar ara", c_stop: "Aturar la càrrega", c_sure: "Segur? Toca un altre cop", c_limit: "Límit de càrrega", c_amps: "Intensitat de càrrega", c_dec: "Abaixar {w}", c_inc: "Pujar {w}",
      n_lock: "Pany", n_sentry: "Mode sentinella", n_in: "A dins", n_out: "A fora", n_odo: "Comptaquilòmetres", v_on: "Activat", v_off: "Desactivat",
      l_entity: "Nivell de bateria del cotxe", l_charger: "Carregador, qualsevol de les seves entitats (buit: el troba sol)", l_power_meter: "Mesurador que dona la potència de càrrega en directe (buit: el del carregador)", l_fuel_consumption: "Cotxe de gasolina amb què comparar: litres cada 100 km", l_fuel_price: "Preu de la gasolina per litre", l_battery_capacity: "Bateria en kWh (buit: estimada)", l_charge_power: "Potència de càrrega en kW (buit: 7)",
      e_car: "Cotxe", e_auto: "Automàtic", e_saloon: "Berlina|tipus Model 3", e_suv: "SUV|tipus Model Y", e_compact: "Compacte|qualsevol elèctric", e_paint: "Pintura", e_colors: "Gris|Blanc|Plata|Negre|Blau|Vermell|Verd|Taronja|Un altre color",
      card_desc: "El teu cotxe elèctric en viu: el nivell de la bateria, l'energia que entra del sol o de la xarxa, quan serà ple i quant costa, i cada càrrega al detall.",
    },
    de: {
      title: "Elektroauto", none_t: "Wähle dein Auto", none_s: "Wähle im Editor seinen Akkustand: die Karte findet den Rest des Autos und seine Wallbox von selbst.", not_found: "Entität nicht gefunden: {id}",
      st_charging: "Lädt", st_complete: "Geladen", st_wait: "Eingesteckt, lädt nicht", st_parked: "Geparkt",
      limit: "Limit {v}", full_at: "{l} um {t}", so_far: "bisher {v}", sun: "{p} von der Sonne", rate: "+{v}/h",
      w_open: "{name} offen", w_doors: "{n} Türen offen", w_tyre: "Reifendruck prüfen", w_unlock: "Nicht verriegelt, niemand im Auto",
      adv_now: "Jetzt einstecken: {l} um {e}", adv_off: "Einstecken: Niedertarif ab {s}, {l} um {e}", adv_wait: "Wartet auf den Niedertarif ab {s}: {l} um {e}", adv_go: "Lädt es jetzt, {l} um {e}",
      t_locked: "Verriegelt", t_unlocked: "Offen", t_sentry: "Wächter", t_in: "Innen {v}", t_out: "Außen {v}", t_tyres: "Reifen {v}",
      r_ins: "<b>{km}</b> gefahren und <b>{kwh}</b> geladen in <b>{n}</b> Ladungen", r_sun: ", <b>{p}</b> von der Sonne", r_cost: ". Kosten etwa <b>{c}</b>, <b>{p}</b> pro 100 km", r_fuel: "; mit Benzin <b>{f}</b>: <o>{s}</o> gespart", r_eff: ". Verbrauch <b>{e}</b> pro 100 km.", r_none: "In diesem Zeitraum wurde nicht geladen.",
      r_bat: "Akku", r_days: "Geladen pro Tag", r_when: "Wann geladen wurde", r_ses: "Ladungen", r_sum: "Übersicht", r_tyres: "Reifen", r_temp: "Temperatur", r_pos: "Vorne links|Vorne rechts|Hinten links|Hinten rechts", r_ctl: "Steuerung", r_now: "Gerade jetzt",
      s_km: "Gefahren", s_kwh: "Geladen", s_eff: "Verbrauch", s_cost: "Kosten", s_p100: "Pro 100 km", s_fuel: "Mit Benzin", s_saved: "Gespart", s_sun: "Von der Sonne", s_ses: "Ladungen",
      lg_sun: "Sonne", lg_grid: "Netz", lg_off: "Niedertarif", lg_peak: "Hochtarif", lg_flat: "Normaltarif", r_src: "Woher der Strom kam", s_avg: "Durchschnittspreis", r_batp: ", <b>{p}</b> aus dem Hausspeicher", bat: "{p} aus dem Hausspeicher", src_at: "{e} zu {p}", l_battery_discharge_entity: "Hausspeicher, Entladeleistung (was er dem Auto gibt)", l_battery_power_entity: "Oder Hausspeicher mit Vorzeichen (+ Laden)", l_battery_power_invert: "Vorzeichen des Speichers umkehren", l_battery_price: "Preis je kWh aus dem Speicher (leer: Niedertarif)", per100: "/100 km",
      c_start: "Jetzt laden", c_stop: "Laden stoppen", c_sure: "Sicher? Nochmal tippen", c_limit: "Ladelimit", c_amps: "Ladestrom", c_dec: "{w} senken", c_inc: "{w} erhöhen",
      n_lock: "Schloss", n_sentry: "Wächtermodus", n_in: "Innen", n_out: "Außen", n_odo: "Kilometerstand", v_on: "An", v_off: "Aus",
      l_entity: "Akkustand des Autos", l_charger: "Wallbox, eine ihrer Entitäten (leer: wird gefunden)", l_power_meter: "Zähler mit der Ladeleistung in Echtzeit (leer: der der Wallbox)", l_fuel_consumption: "Benziner zum Vergleich: Liter pro 100 km", l_fuel_price: "Benzinpreis pro Liter", l_battery_capacity: "Akku in kWh (leer: geschätzt)", l_charge_power: "Ladeleistung in kW (leer: 7)",
      e_car: "Auto", e_auto: "Automatisch", e_saloon: "Limousine|wie ein Model 3", e_suv: "SUV|wie ein Model Y", e_compact: "Kompaktwagen|jedes E-Auto", e_paint: "Lack", e_colors: "Grau|Weiß|Silber|Schwarz|Blau|Rot|Grün|Orange|Andere Farbe",
      card_desc: "Dein Elektroauto lebendig: der Akkustand, Energie von der Sonne oder aus dem Netz, wann er voll ist und was es kostet, und jede Ladung im Detail.",
    },
    nl: {
      title: "Elektrische auto", none_t: "Kies je auto", none_s: "Kies in de editor het batterijniveau: de kaart vindt zelf de rest van de auto en de laadpaal.", not_found: "Entiteit niet gevonden: {id}",
      st_charging: "Laadt", st_complete: "Geladen", st_wait: "Aangesloten, laadt niet", st_parked: "Geparkeerd",
      limit: "limiet {v}", full_at: "{l} om {t}", so_far: "tot nu {v}", sun: "{p} van de zon", rate: "+{v}/u",
      w_open: "{name} open", w_doors: "{n} deuren open", w_tyre: "Controleer de bandenspanning", w_unlock: "Niet op slot en niemand binnen",
      adv_now: "Nu aansluiten: {l} om {e}", adv_off: "Aansluiten: daltarief vanaf {s}, {l} om {e}", adv_wait: "Wacht op het daltarief vanaf {s}: {l} om {e}", adv_go: "Laadt hij nu, {l} om {e}",
      t_locked: "Op slot", t_unlocked: "Open", t_sentry: "Schildwacht", t_in: "Binnen {v}", t_out: "Buiten {v}", t_tyres: "Banden {v}",
      r_ins: "<b>{km}</b> gereden en <b>{kwh}</b> geladen in <b>{n}</b> laadbeurten", r_sun: ", <b>{p}</b> van de zon", r_cost: ". Het kostte ongeveer <b>{c}</b>, <b>{p}</b> per 100 km", r_fuel: "; op benzine <b>{f}</b>: <o>{s}</o> bespaard", r_eff: ". Verbruik <b>{e}</b> per 100 km.", r_none: "In deze periode werd niet geladen.",
      r_bat: "Batterij", r_days: "Geladen per dag", r_when: "Wanneer er geladen werd", r_ses: "Laadbeurten", r_sum: "Overzicht", r_tyres: "Banden", r_temp: "Temperatuur", r_pos: "Linksvoor|Rechtsvoor|Linksachter|Rechtsachter", r_ctl: "Bediening", r_now: "Nu",
      s_km: "Gereden", s_kwh: "Geladen", s_eff: "Verbruik", s_cost: "Kosten", s_p100: "Per 100 km", s_fuel: "Op benzine", s_saved: "Bespaard", s_sun: "Van de zon", s_ses: "Laadbeurten",
      lg_sun: "Zon", lg_grid: "Net", lg_off: "Daltarief", lg_peak: "Piektarief", lg_flat: "Normaal tarief", r_src: "Waar het vandaan kwam", s_avg: "Gemiddelde prijs", r_batp: ", <b>{p}</b> uit de thuisbatterij", bat: "{p} uit de thuisbatterij", src_at: "{e} voor {p}", l_battery_discharge_entity: "Thuisbatterij, ontlaadvermogen (wat die aan de auto geeft)", l_battery_power_entity: "Of thuisbatterij met teken (+ laden)", l_battery_power_invert: "Teken van de batterij omkeren", l_battery_price: "Prijs per kWh uit de batterij (leeg: het daltarief)", per100: "/100 km",
      c_start: "Nu laden", c_stop: "Laden stoppen", c_sure: "Zeker? Tik nog eens", c_limit: "Laadlimiet", c_amps: "Laadstroom", c_dec: "{w} lager", c_inc: "{w} hoger",
      n_lock: "Slot", n_sentry: "Schildwachtmodus", n_in: "Binnen", n_out: "Buiten", n_odo: "Kilometerstand", v_on: "Aan", v_off: "Uit",
      l_entity: "Batterijniveau van de auto", l_charger: "Laadpaal, een van zijn entiteiten (leeg: zelf gevonden)", l_power_meter: "Meter met het actuele laadvermogen (leeg: die van de laadpaal)", l_fuel_consumption: "Benzineauto om mee te vergelijken: liter per 100 km", l_fuel_price: "Benzineprijs per liter", l_battery_capacity: "Batterij in kWh (leeg: geschat)", l_charge_power: "Laadvermogen in kW (leeg: 7)",
      e_car: "Auto", e_auto: "Automatisch", e_saloon: "Sedan|zoals een Model 3", e_suv: "SUV|zoals een Model Y", e_compact: "Compact|elke elektrische auto", e_paint: "Lak", e_colors: "Grijs|Wit|Zilver|Zwart|Blauw|Rood|Groen|Oranje|Andere kleur",
      card_desc: "Je elektrische auto levend: het batterijniveau, energie van de zon of het net, wanneer hij vol is en wat het kost, en elke laadbeurt in detail.",
    },
    "zh-Hans": {
      title: "电动汽车", none_t: "选择你的车", none_s: "在编辑器中选择它的电量：卡片会自动找到车辆的其他部分和充电桩。", not_found: "找不到实体：{id}",
      st_charging: "充电中", st_complete: "已充满", st_wait: "已插枪，未充电", st_parked: "已停车",
      limit: "上限 {v}", full_at: "{t} 达到 {l}", so_far: "目前 {v}", sun: "{p} 来自太阳能", rate: "+{v}/时",
      w_open: "{name}开着", w_doors: "{n} 扇门开着", w_tyre: "请检查胎压", w_unlock: "未上锁且车内无人",
      adv_now: "现在插枪，{e} 达到 {l}", adv_off: "插枪后 {s} 起谷电充电，{e} 达到 {l}", adv_wait: "等待 {s} 的谷电：{e} 达到 {l}", adv_go: "现在开始充电，{e} 达到 {l}",
      t_locked: "已上锁", t_unlocked: "未上锁", t_sentry: "哨兵", t_in: "车内 {v}", t_out: "车外 {v}", t_tyres: "胎压 {v}",
      r_ins: "行驶 <b>{km}</b>，充电 <b>{kwh}</b>，共 <b>{n}</b> 次", r_sun: "，<b>{p}</b> 来自太阳能", r_cost: "。花费约 <b>{c}</b>，每 100 公里 <b>{p}</b>", r_fuel: "；若用汽油需 <b>{f}</b>：节省 <o>{s}</o>", r_eff: "。每 100 公里耗电 <b>{e}</b>。", r_none: "这段时间没有充电。",
      r_bat: "电池", r_days: "每天充电量", r_when: "充电时间", r_ses: "充电记录", r_sum: "概览", r_tyres: "轮胎", r_temp: "温度", r_pos: "左前|右前|左后|右后", r_ctl: "控制", r_now: "现在",
      s_km: "行驶", s_kwh: "充电", s_eff: "能耗", s_cost: "费用", s_p100: "每 100 公里", s_fuel: "汽油费用", s_saved: "节省", s_sun: "太阳能", s_ses: "次数",
      lg_sun: "太阳能", lg_grid: "电网", lg_off: "谷电", lg_peak: "峰电", lg_flat: "平电", r_src: "电能来源", s_avg: "平均电价", r_batp: "，<b>{p}</b> 来自家用电池", bat: "{p} 来自家用电池", src_at: "{e}，{p}", l_battery_discharge_entity: "家用电池放电功率（用于计算供给车辆的电量）", l_battery_power_entity: "或带正负号的家用电池功率（正为充电）", l_battery_power_invert: "反转电池正负号", l_battery_price: "家用电池每 kWh 价格（留空：谷电价格）", per100: "/100 公里",
      c_start: "立即充电", c_stop: "停止充电", c_sure: "确定吗？再点一次", c_limit: "充电上限", c_amps: "充电电流", c_dec: "降低{w}", c_inc: "提高{w}",
      n_lock: "车锁", n_sentry: "哨兵模式", n_in: "车内", n_out: "车外", n_odo: "里程", v_on: "开", v_off: "关",
      l_entity: "车辆电量", l_charger: "充电桩的任一实体（留空：自动查找）", l_power_meter: "实时充电功率表（留空：使用充电桩自带的）", l_fuel_consumption: "对比的汽油车：每 100 公里升数", l_fuel_price: "每升汽油价格", l_battery_capacity: "电池容量 kWh（留空：估算）", l_charge_power: "充电功率 kW（留空：7）",
      e_car: "车型", e_auto: "自动", e_saloon: "轿车|类似 Model 3", e_suv: "SUV|类似 Model Y", e_compact: "紧凑型|任何电动车", e_paint: "车漆", e_colors: "灰色|白色|银色|黑色|蓝色|红色|绿色|橙色|其他颜色",
      card_desc: "生动呈现你的电动车：电池电量，电能来自太阳或电网，何时充满、花费多少，每次充电的细节。",
    },
  };
  const T = (lg, k, v) => WI.t(I18N, lg, k, v);
  /* The drawings of «Right now», 24 × 24, in one stroke. */
  const BOX = "M7.5 11h9a2.5 2.5 0 0 1 2.5 2.5v5a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 18.5v-5A2.5 2.5 0 0 1 7.5 11zM12 15v2";
  const ICO = {
    zap: "M13.5 1.5 4 13.5h6.5l-1.5 9 9.5-12.5h-6.5z",
    lock: `${BOX}M8 11V7.5a4 4 0 0 1 8 0V11`, open: `${BOX}M8 11V7a4 4 0 0 1 7.7-1.5`,
    sentry: "M12 3l7.5 2.8v5.4c0 4.6-3.2 7.9-7.5 9.8-4.3-1.9-7.5-5.2-7.5-9.8V5.8zM12 9.8a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
    car: "M4 17v-4.5l2.1-5.6A2.2 2.2 0 0 1 8.2 5.5h7.6a2.2 2.2 0 0 1 2.1 1.4l2.1 5.6V17zM4.2 12h15.6M6.5 17v2M17.5 17v2M7.5 14.6h1M15.5 14.6h1",
    temp: "M10 13.6V5.5a2 2 0 0 1 4 0v8.1a4 4 0 1 1-4 0zM12 9v8.5",
    odo: "M5.2 18.5a9 9 0 1 1 13.6 0M12 13.5l3.8-4.5M12 6.5v.01M6 12.5h.01M18 12.5h.01",
  };
  const PER = { peak: ["lg_peak", ROSE], flat: ["lg_flat", AMBER], valley: ["lg_off", BLUE] }; // the tariff's periods: name and colour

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

  /* The paint: a colour as Home Assistant's picker gives it ([r, g, b]), a #hex or a CSS colour name. */
  const paint = (c) => (Array.isArray(c) && c.length === 3 ? `rgb(${c.map((x) => clamp(Number(x) || 0, 0, 255)).join(",")})` : typeof c === "string" && /^(#[0-9a-f]{3,8}|[a-z]{3,20})$/i.test(c.trim()) ? c.trim() : "");

  /* The home's electricity price at a time, from the WOW Cards settings (fixed, by period or a sensor), or null. */
  function priceFn(h, past) {
    const p = WS.home?.price;
    if (!p || !p.tariff) return null;
    if (p.tariff === "tou" || p.tariff === "2.0td") { const u = TOU.of(p); return TOU.ok(u) ? (t) => TOU.px(u, t) : null; }
    if (p.tariff === "sensor") { const st = h.states[p.buy_price_entity], v = num(st?.state) ?? num(p.buy_price), u = String(st?.attributes?.unit_of_measurement || "").toLowerCase(); return v === null ? null : (t) => (past?.(t) ?? v) * (/mwh/.test(u) ? 0.001 : /kwh/.test(u) ? 1 : /wh/.test(u) ? 1000 : 1); }
    const v = num(p.buy_price);
    return v === null ? null : () => v;
  }
  /* What a kWh of the home's battery is worth: the price given, else the off-peak one (when it is usually filled), else the grid's. */
  const batPrice = (c, price, op) => { const v = num(c.battery_price) ?? num(op?.u.prices[op.low]); return v === null ? price : () => v; };
  const perKwh = (v, lg, cur) => WI.money(v, lg, cur, Math.abs(v * 100 - Math.round(v * 100)) < 0.01 ? 0 : 1); // €0.07, €0.074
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
  /*
   * Where a charge of w watts comes from, as parts of one. The home is served first: from the panels, then from its
   * battery (out: what it gives). What is left of each goes to the car, the sun first, and the grid gives the rest.
   * Chargers that measure the home include the car in it (V2C does); below the charge itself, it does not.
   */
  const split = (w, pv, home, out) => {
    const own = home >= w ? home - w : home, sun = clamp((pv - own) / w, 0, 1), bat = clamp((out - Math.max(0, own - pv)) / w, 0, 1 - sun);
    return { sun, bat, grid: Math.max(0, 1 - sun - bat) };
  };
  /* The home battery's discharge in watts, from a reader of entities, or null without one. */
  const batOut = (c, get) => {
    if (c.battery_discharge_entity) return Math.max(0, get(c.battery_discharge_entity) || 0);
    return c.battery_power_entity ? Math.max(0, (get(c.battery_power_entity) || 0) * (c.battery_power_invert ? 1 : -1)) : null;
  };
  const pw = (st) => { const v = num(st?.state); if (v === null) return null; const u = st.attributes?.unit_of_measurement; return u === "kW" ? v * 1e3 : u === "MW" ? v * 1e6 : v; };

  /* The drawing: a charger on the wall, its cable, and a car seen from the side, its battery a liquid. */
  const CELLS = 12, PX = 352, PW = 252; // the battery pack: where it starts and how long it is
  /* The cable, from the charger to the port: also the way the beads of energy go. */
  const CAB = [[57, 96], [62, 172], [122, 200], [160, 160]];
  const onCable = (u) => [0, 1].map((k) => { const [a, b, c, d] = CAB.map((q) => q[k]), v = 1 - u; return v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * c + u * u * u * d; });
  /* The beads move with transform only, on their own layer, so the drawing below is never painted again. */
  const BEAD = Array.from({ length: 11 }, (_, i) => {
    const u = i / 10, [x, y] = onCable(u), [x2, y2] = onCable(u + 0.01), [x1, y1] = onCable(u - 0.01);
    return `${i * 10}%{opacity:${i % 10 ? 1 : 0};transform:translate(${(((x - 12) / 24) * 100 - 50).toFixed(0)}%,${(((y - 14) / 8) * 100 - 50).toFixed(0)}%) rotate(${((Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI).toFixed(0)}deg)}`;
  }).join("");

  /*
   * The bodies. The saloon is the drawing as it is; the others bend it, point by point (f), and change its details:
   * zoom (about the charging port, so the cable always reaches it), clad (dark arches and sills), metal (a painted
   * roof, not glass), wheel (its size), spokes, and their own lights.
   */
  const ease = (x, a, b) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  const BODIES = {
    saloon: {},
    // A tall family car: a long, high roof, a short bonnet and dark arches
    suv: { zoom: 0.93, len: 0.93, clad: true, wheel: 1.07, f: (x, y) => { const up = ease(-y, -168, -84), back = ease(-x, -330, -200); return [x + 8 * up * back + 16 * up * ease(x, 520, 600) * ease(-x, -720, -640), y - up * (30 - 6 * back - 13 * ease(x, 600, 740))]; } },
    // A short city car: upright tail, a painted roof, short overhangs
    compact: {
      zoom: 0.96, len: 0.87, metal: true, spokes: 5, axle: -34, pack: 0.86,
      f: (x, y) => { const up = ease(-y, -165, -90), back = ease(-x, -340, -190); return [x - 34 * ease(x, 430, 612) - 16 * ease(x, 735, 782) + up * (20 * back + 20 * ease(x, 500, 610) * ease(-x, -735, -650)), y - up * (20 + 13 * back - 2 * ease(x, 600, 740))]; },
      tail: ["M171 118C178 118 186 122 192 130L196 166C188 168 180 164 176 156C172 144 170 130 171 118Z", "M176 124C178 138 182 150 188 160"],
    },
  };
  /* The body for a car: the one chosen, else by its device (Tesla says its model, or its serial number does), else the saloon. */
  function bodyOf(c, d) {
    if (BODIES[c?.body]) return c.body;
    const w = `${d?.manufacturer || ""} ${d?.model || ""} ${d?.model_id || ""}`.toLowerCase(), vin = /^(?:5YJ|7SA|LRW|XP7|SFZ)([3YSXC])/i.exec(d?.serial_number || "")?.[1]?.toUpperCase();
    if (/model\s*[yx]\b/.test(w) || vin === "Y" || vin === "X") return "suv";
    if (/tesla|model\s*[3s]\b/.test(w) || vin) return "saloon";
    return /audi|bmw|byd|citro|cupra|dacia|fiat|ford|honda|hyundai|jaguar|kia|leapmotor|lexus|mazda|mercedes|\bmg\b|mini|nissan|opel|peugeot|polestar|porsche|renault|seat|skoda|škoda|smart|subaru|toyota|volkswagen|volvo|vauxhall|xpeng|zeekr/.test(w) ? "compact" : "saloon";
  }
  const carOf = (h, c) => h.devices?.[h.entities?.[c.entity]?.device_id];
  /* A path with its points moved by f; relative pieces (handles, small arcs) keep their shape. */
  function bend(d, f) {
    if (!f) return d;
    let x = 0, y = 0;
    const r = (p) => p.map((v) => v.toFixed(1)).join(" ");
    return d.replace(/([A-Za-z])([^A-Za-z]*)/g, (all, c, rest) => {
      if (!"MLCQHV".includes(c)) return all;
      const n = (rest.match(/-?[\d.]+/g) || []).map(Number);
      if (c === "H") { x = n[0]; return `L${r(f(x, y))}`; }
      if (c === "V") { y = n[0]; return `L${r(f(x, y))}`; }
      let out = c;
      for (let i = 0; i < n.length; i += 2) { [x, y] = [n[i], n[i + 1]]; out += `${i ? " " : ""}${r(f(x, y))}`; }
      return out;
    });
  }

  function art(kind) {
    const B = BODIES[kind] || BODIES.saloon;
    const wrap = el("div", `art b-${kind}`);
    const s = sv("svg", { viewBox: "12 14 790 330", "aria-hidden": "true" });
    wrap.append(s);
    const defs = sv("defs", {}, s);
    const mix = (n, c) => `color-mix(in srgb,var(--paint) ${n}%,${c})`;
    const grad = (id, x2, y2, ...stops) => { const g = sv("linearGradient", { id, x1: 0, y1: 0, x2, y2 }, defs); stops.forEach(([o, c, a = 1]) => sv("stop", { offset: o, style: `stop-color:${c};stop-opacity:${a}` }, g)); };
    const P = (g, d, cls, at) => sv("path", { d, class: cls, ...at }, g);
    const at = (x, y) => { const [cx, cy] = B.f ? B.f(x, y) : [x, y]; return { cx, cy }; };
    const K = (g, d, cls, at) => P(g, bend(d, B.f), cls, at); // a piece of the body
    const clip = (id, d) => P(sv("clipPath", { id }, defs), d);
    // Metallic paint in the car's own colour: bright at the shoulder, dark at the sill.
    grad("pt", 0, 1, [0, mix(40, "#fff")], [0.5, mix(80, "#fff")], [0.68, "var(--paint)"], [1, mix(38, "#05060a")]);
    grad("hd", 0.5, 1, [0, mix(55, "#0b0c10")], [0.55, mix(92, "#000")], [1, mix(60, "#fff")]);
    grad("dk", 0.3, 1, [0, mix(35, "#fff")], [0.5, mix(90, "#fff")], [1, mix(60, "#000")]);
    grad("gl", 0, 1, [0, "#5d6b78"], [0.25, "#25303a"], [1, "#0a0e13"]);
    grad("wn", 0, 1, [0, "#2c343d"], [1, "#07090c"]);
    grad("bl", 1, 1, [0, "#9a9faa"], [1, "#2a2d35"]);
    grad("ps", 1, 0, [0, "#fff"], [0.6, "#d5d9e0"], [0.62, "#8d939e"], [1, "#6b717c"]);
    grad("bx", 1, 1, [0, "#4a4f59"], [0.5, "#1c1f25"], [1, "#0c0e11"]);
    grad("fd", 0, 1, [0, "#fff", 0.4], [1, "#fff", 0]);
    for (const [id, y, h] of [["mk", 276, 66], ["mp", 218, 70]]) sv("rect", { x: 0, y, width: 810, height: h, fill: "url(#fd)" }, sv("mask", { id }, defs));
    for (const n of [2, 7, 13]) sv("feGaussianBlur", { stdDeviation: n }, sv("filter", { id: `b${n}`, x: "-30%", y: "-150%", width: "160%", height: "400%" }, defs));
    const BODY = "M168 110C166 96 176 88 190 84L232 74C300 44 370 36 420 36C500 37 545 56 606 89C660 92 690 98 712 108C742 122 770 146 780 168C783 180 783 205 779 222C777 236 760 243 729 248C727 210 708 188 680 187C648 186 622 210 621 250H340C338 212 322 188 292 186C262 185 235 205 234 245C205 240 178 225 169 205C163 190 163 165 167 145C172 132 168 122 168 110Z";
    const SIDE = "M257 117C300 98 360 92 415 92C470 92 505 102 540 122C562 134 582 148 594 157C560 156 500 153 450 150C400 146 340 141 305 136C285 131 266 124 257 117Z";
    const ROOF = "M210 108C206 96 212 86 224 78C300 46 370 37.5 420 37.5C500 38.5 545 58 603 90C625 100 640 115 642 124C638 138 630 146 622 150C600 140 560 108 528 97C490 86 450 83 410 83C350 84 300 96 262 107C240 113 220 113 210 108Z";
    const HOOD = "M607 91C660 93 695 99 713 110C745 125 768 148 777 170C750 171 722 158 690 154C665 151 645 153 628 150C643 138 645 125 640 115C630 102 618 95 607 91Z";
    const DECK = "M168 112C166 97 176 88 190 84L226 77C212 86 205 97 210 108C222 114 240 113 262 107C240 122 215 136 195 140C180 138 169 125 168 112Z";
    for (const [id, d] of [["cb", BODY], ["cd", SIDE], ["cr", ROOF]]) clip(id, bend(d, B.f));

    // The floor: light under the car in the energy's colour, its shadow, and car and post reflected.
    const len = B.len || 1, fit = len < 1 ? { transform: `translate(${172 * (1 - len)} 0) scale(${len} 1)` } : {};
    sv("ellipse", { cx: 474, cy: 266, rx: 320, ry: 16, class: "ug", filter: "url(#b13)", ...fit }, s);
    const mir = (id, m, y) => sv("use", { href: `#${id}`, transform: `matrix(1 0 0 -1 0 ${y})` }, sv("g", { mask: `url(#${m})`, class: "refl" }, s));
    mir("car", "mk", 553); mir("post", "mp", 436);
    P(s, "M200 240L240 268L330 278H640L740 266L772 236Z", "sh", { filter: "url(#b7)", ...fit });
    const car = sv("g", { transform: B.zoom ? `translate(${172 * (1 - B.zoom)} ${277 * (1 - B.zoom)}) scale(${B.zoom})` : "" }, sv("g", { id: "car" }, s));
    K(car, "M225 180H345V262H262ZM612 180H738L712 262H612ZM330 246H630L622 262H345Z", "k");

    // The body: paint, then light and shade in soft layers that stay inside it.
    K(car, BODY, "pt");
    const b = sv("g", { "clip-path": "url(#cb)" }, car);
    const soft = (d, w, o, f = 2, c = "wl") => K(b, d, c, { "stroke-width": w, opacity: o, ...(f ? { filter: `url(#b${f})` } : {}) });
    K(b, "M150 182C230 172 260 176 330 184C420 176 520 186 600 188C660 176 720 190 790 204V270H150Z", "k", { opacity: 0.4, filter: "url(#b7)" });
    soft("M300 146C400 158 500 164 604 166C650 158 690 160 722 172", 9, 0.55);
    soft("M222 176C240 160 270 152 300 158", 16, 0.35, 7);
    soft("M352 226C440 233 540 235 612 231", 3, 0.35);
    K(b, "M340 240H621V252H340Z", "k", { opacity: 0.5 });
    soft("M232 236C236 200 264 181 292 182C324 184 341 210 343 250M619 250C620 206 648 182 680 183C710 184 730 208 732 246", 2, 0.2, 0);
    soft("M165 200C180 222 205 234 236 240", 9, 0.5, 2, "kl");
    K(b, "M738 230C756 228 772 221 784 212V219C770 228 755 234 737 236Z", "k", { opacity: 0.6 });
    soft("M738 224C755 222 772 214 784 204M736 240C755 238 772 230 784 222", 1.6, 0.35, 0);

    // Bonnet and boot lid; open, they lift over a dark gap with an orange edge.
    K(car, DECK, "dk"); K(car, HOOD, "hd");
    K(car, "M169 112C171 126 182 137 195 140M634 151C665 152 690 155 712 163C735 171 755 173 777 170", "seam");
    K(car, "M171 104C174 94 182 89 192 86L222 79", "wl", { "stroke-width": 2, opacity: 0.7, filter: "url(#b2)" });
    K(car, "M660 106C700 114 733 136 752 156", "wl", { "stroke-width": 7, opacity: 0.35, filter: "url(#b7)" });
    // The glass roof, from the boot to the bonnet, with the sky along its edge and the painted arch below.
    K(car, ROOF, B.metal ? "dk" : "gl");
    const r = sv("g", { "clip-path": "url(#cr)" }, car);
    if (B.metal) K(r, "M506 20L530 102L560 170H700V20ZM190 20H236L222 74L214 130H190Z", "gl"); // windscreen and rear window
    K(r, "M505 45L528 100", "kl", { "stroke-width": 14, opacity: 0.5 });
    K(r, "M225 84C300 52 370 44 420 44C495 45 540 62 600 94", "wl", { "stroke-width": 9, opacity: 0.4, filter: "url(#b2)" });
    K(r, "M560 74C600 94 622 112 630 128L618 142C600 122 580 98 548 80ZM330 52L372 45L340 92L290 98Z", "w", { opacity: 0.08 });
    K(car, "M607 91C628 100 643 114 643 125C640 138 632 146 624 150", "kl", { "stroke-width": 3.5 });
    K(car, "M262 109C300 97 350 86 410 85.5C450 85 490 88 528 99C560 111 598 142 618 152", "rail");
    // The side windows: the light of the far side, seats, steering wheel and pillars behind tinted glass.
    K(car, SIDE, "wn");
    const g = sv("g", { "clip-path": "url(#cd)" }, car);
    K(g, "M348 104L414 98V118L392 122L372 104ZM462 100L505 108L520 120H462Z", "far");
    K(g, "M320 106C334 104 342 110 346 122L362 142L330 140C324 128 318 116 320 106ZM370 143C376 135 398 134 406 141L404 150H370ZM440 104C452 106 460 124 464 146L470 156H448C444 140 438 120 440 104ZM474 150C482 140 506 140 514 146L516 156H474Z", "seat");
    K(g, "M524 128a10 12-20 1 1-4 20", "kl", { "stroke-width": 3 });
    const wr = K(g, "M257 90H417L441 160H257Z", "win"), wf = K(g, "M437 88H600V160H456Z", "win");
    K(g, "M417 88H437L456 154H441ZM311 100L319 99L318 140H306Z", "k");
    K(g, "M270 112L330 94L300 140ZM480 90L520 104L494 156H462Z", "w", { opacity: 0.07 });
    // Seams, handles, mirror.
    K(car, "M303 138L296 155C305 172 318 184 326 196C340 218 354 232 378 239M442 151L448 180L447 246M598 154C604 166 606 180 604 200L600 244", "seam");
    K(car, "M304.5 138L297.5 155C306 172 319 184 327 196M443.5 151L449.5 180L448.5 246M599.5 154C605.5 166 607.5 180 605.5 200", "wl", { "stroke-width": 0.8, opacity: 0.22 });
    K(car, "M319 161h20q6 0 7 4h-22q-5 0-5-4zM458 166h20q6 0 7 4h-22q-5 0-5-4z", "k", { opacity: 0.85 });
    // Lights: dark lenses with a strip of light.
    K(car, B.tail?.[0] || "M170 141C178 140 186 145 192 147L226 149C222 158 214 164 197 168C188 164 176 156 170 141Z", "k");
    const TL = B.tail?.[1] || "M173 143C184 146 190 154 194 165", HL = "M722 181C738 178 754 176.5 771 176.5";
    K(car, TL, "tl", { "stroke-width": 7, opacity: 0.6, filter: "url(#b2)" }); K(car, TL, "tl"); if (!B.tail) K(car, "M198 155L215 154.5L209 160L198 163Z", "tf");
    K(car, "M716 181C730 177 750 174 775 174C773 183 762 189 748 190C736 190 726 187 716 181Z", "k");
    K(car, HL, "hl hg", { filter: "url(#b7)" }); K(car, HL, "hl");
    sv("circle", { ...at(752, 183.5), r: 3, class: "len" }, car); sv("circle", { ...at(742, 184), r: 2.4, class: "len", opacity: 0.6 }, car);
    const sen = sv("circle", { ...at(617, 184), r: 3, class: "sen" }, car);

    if (B.clad) K(car, "M232 245C235 205 262 185 292 186C322 188 338 212 340 250H621C622 210 648 186 680 187C708 188 727 210 729 248", "clad");

    // The battery under the floor, as an X-ray: twelve cells that light up to its level, and the limit.
    const pack = sv("g", { class: "pack", ...(B.pack ? { transform: `translate(${346 * (1 - B.pack)} 0) scale(${B.pack} 1)` } : {}) }, car);
    P(pack, `M349 226l12-17h${PW + 4}l-11 17v10h-${PW + 5}z`, "pk");
    const cells = Array.from({ length: CELLS }, (_, i) => {
      const w = PW / CELLS, c = sv("g", { class: "cell" }, pack), x = PX + 0.5 + i * w;
      P(c, `M${x} 225l9-13h${w - 3}l-9 13z`); P(c, `M${x} 226.500h${w - 3}v7h-${w - 3}z`, "fr");
      return c;
    });
    const lim = P(pack, "M0 239V226L12 207", "lim");

    // Doors, bonnet and boot when open: the gap they leave and the panel, swung out.
    const open = (cls, d, lid = d) => { const o = sv("g", { class: cls }, car); K(o, d, "k"); K(o, lid, "pan"); return o; };
    const dr = open("door dr", "M305 136C340 141 400 146 441 150L448 180L447 238H376C354 232 340 218 326 196C318 184 305 172 296 155Z");
    const df = open("door df", "M443 150C500 153 560 156 597 157C604 168 606 180 604 200L601 238H448L449 180Z");
    const fr = open("lid frunk", HOOD), tr = open("lid trunk", DECK, "M222 80C208 64 188 50 166 45C160 50 160 58 166 63C184 70 200 84 210 104C214 96 218 88 222 80Z");
    K(car, "M551 163C551 152 556 145 565 144C574 145 578 150 577 157C573 163 562 165 551 163Z", "dk mr");

    const wheels = [287, 677 + (B.axle || 0)].map((x) => {
      const w = sv("g", { class: "wh", transform: `translate(${x} 235) scale(${B.wheel || 1})` }, car);
      const C = (rr, cls, at) => sv("circle", { r: rr, class: cls, ...at }, w);
      C(41, "k", { cx: -7, cy: -2 }); C(42, "tyre"); C(40, "ring"); C(34, "k"); C(32.5, "rim");
      const N = B.spokes || 7;
      for (let k = 0; k < N; k++) P(w, N < 7 ? "M-4-8L-11-28Q0-33 11-28L4-8Z" : "M-2.5-8L-6-28Q0-32 8-28.5L2-8Z", "bl", { transform: `rotate(${(k * 360) / N})` });
      C(8, "hub");
      return w;
    });

    // The charger: a glass box on a post, a ring of light with the battery's level, its cable and plug.
    const post = sv("g", { id: "post" }, s);
    P(post, "M36 50H52V212H36Z", "", { fill: "url(#ps)" }); P(post, "M32 205H57V218H32Z", "base");
    sv("rect", { x: 30, y: 26, width: 48, height: 70, rx: 13, class: "k" }, post);
    sv("rect", { x: 27, y: 24, width: 48, height: 70, rx: 13, class: "wb" }, post);
    P(post, "M31 40Q31 28 42 28H60", "wl", { "stroke-width": 1.5, opacity: 0.5 });
    const C = (cls, at) => sv("circle", { cx: 51, cy: 51, r: 14, class: cls, ...at }, post);
    C("k"); C("ring3");
    const ring = C("led", { pathLength: 100, transform: "rotate(-90 51 51)" });
    P(post, "M53 43L46 53H51L49 60L56 50H51Z", "bolt"); P(post, "M44 80H58", "bar");
    const cab = sv("g", { class: "cab" }, s), D = `M${CAB[0]}C${CAB.slice(1).join(" ")}`;
    P(cab, D, "kl", { "stroke-width": 9, opacity: 0.45, filter: "url(#b2)" }); P(cab, D, "c1"); P(cab, D, "c2", { filter: "url(#b2)" }); P(cab, D, "c3");
    sv("circle", { cx: 172, cy: 147, r: 13, class: "halo", filter: "url(#b7)" }, cab);
    P(cab, "M155 165L170 148", "g1"); P(cab, "M157 163L168 150.5", "g2"); sv("circle", { cx: 172, cy: 146, r: 4.5, class: "pr" }, cab);

    // What moves while it charges, each on its own layer: beads along the cable, light over the cells, breath on the floor.
    const fx = el("div", "fx", wrap);
    el("i", "br", fx);
    for (let i = 0; i < 4; i++) el("i", "bead", fx).style.animationDelay = `calc(var(--spd) * ${-i / 4})`;
    const sw = el("i", "sw", fx), z = B.zoom || 1, p = B.pack || 1;
    el("i", null, sw);
    // over the cells, wherever this body has them
    if (z < 1) sw.style.cssText = `left:${((172 * (1 - z) + z * (346 * (1 - p) + 352 * p) - 12) / 7.9).toFixed(1)}%;top:${((277 * (1 - z) + z * 208 - 14) / 3.3).toFixed(1)}%;width:calc(${((PW * p * z) / 7.9).toFixed(1)}% * var(--lvl))`;
    return { svg: wrap, lim, wf, wr, df, dr, fr, tr, sen, wheels, cells, ring };
  }

  const CSS = `
:host{display:block}
[hidden]{display:none!important}
ha-card{display:block;position:relative;overflow:hidden;isolation:isolate;border-radius:var(--ha-card-border-radius,12px);border:1px solid rgba(255,255,255,.07);box-shadow:var(--ha-card-box-shadow,none);color:#fff;height:100%;box-sizing:border-box;container-type:inline-size;font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased}
ha-card,.stage{--rgb:${GREY};--acc:rgb(var(--rgb));--bat:${TEAL};--flow:${AMBER};--spd:1.2s;--paint:#7d828d}
.stage .art{max-width:none;margin:0}
.bg{position:absolute;inset:0;background:radial-gradient(60% 50% at 85% 0%,rgba(226,232,240,.16),transparent 70%),linear-gradient(180deg,#1a1b1f 0%,#0b0b0d 100%);z-index:-2}
.glow{position:absolute;inset:auto -20% -40% -20%;height:200px;background:radial-gradient(50% 60% at 50% 40%,rgba(var(--flow),.6),transparent 70%);opacity:0;z-index:-1;pointer-events:none;transition:opacity .8s}
.chg .glow{opacity:.22}
.in{padding:14px 14px 12px}
.hd{display:flex;align-items:center;gap:8px}
.tt{font-size:15px;font-weight:600;line-height:1.25;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.chip{font-size:11.5px;font-weight:600;padding:3px 9px;border-radius:999px;background:rgba(var(--rgb),.18);color:var(--acc);white-space:nowrap}
.row{display:flex;gap:12px;align-items:center;margin-top:6px}
.art{position:relative;width:100%;max-width:480px;flex:none;margin:6px auto 0}
.info{flex:1;min-width:0}
.big{font-size:38px;font-weight:700;letter-spacing:-.02em;line-height:1.05;font-variant-numeric:tabular-nums;white-space:nowrap}
.big small{font-size:15px;font-weight:600;opacity:.7;margin-left:3px;letter-spacing:0}
.big .km{font-size:20px;font-weight:600;opacity:.85;margin-left:10px;letter-spacing:-.01em}
.s-none .big{font-size:20px}
.pw{display:flex;align-items:center;gap:4px;flex:none;font-size:14px;font-weight:700;line-height:1.3;font-variant-numeric:tabular-nums;white-space:nowrap;color:rgb(var(--flow))}.pw[hidden]{display:none}
.pw svg{width:13px;height:13px;fill:currentColor}
.sm{font-size:12.5px;line-height:1.35;margin-top:3px;opacity:.78;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.adv{display:none;font-size:12.5px;font-weight:600;line-height:1.3;margin-top:2px;color:var(--acc);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.note{display:flex;gap:10px;align-items:flex-start;margin-top:10px;padding:10px 12px;border-radius:12px;background:rgba(var(--rgb),.12)}
.note.warn{background:rgba(${ORANGE},.16);color:#fde68a}
.note b{display:block;font-size:13.5px;font-weight:600}
.note span{display:block;font-size:12.5px;opacity:.9;margin-top:2px}
.ctl{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.tag{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;background:rgba(var(--t),.14);font-size:12px;font-weight:500;white-space:nowrap}
.tag i{width:7px;height:7px;border-radius:50%;background:rgb(var(--t))}
.art svg{display:block;width:100%;height:auto;overflow:visible}
.k{fill:#050608}.w{fill:#fff}.kl,.wl{fill:none;stroke:#050608;stroke-linecap:round}.wl{stroke:#fff}
.pt{fill:url(#pt)}.hd{fill:url(#hd)}.dk{fill:url(#dk)}.gl{fill:url(#gl)}.bl{fill:url(#bl)}.wn{fill:url(#wn);stroke:#050608;stroke-width:4;stroke-linejoin:round}
.sh{fill:#000;opacity:.85}.ug{fill:rgb(var(--flow));opacity:0;transition:opacity .8s}.plug .ug{opacity:.2}.chg .ug{opacity:.5}
.seam{fill:none;stroke:#000;stroke-opacity:.55;stroke-width:1.3}.rail{fill:none;stroke:color-mix(in srgb,var(--paint) 20%,#fff);stroke-width:3.5}
.far{fill:#8f99a3;opacity:.45}.seat{fill:#6d747e;opacity:.75}.mr{stroke:rgba(0,0,0,.5);stroke-width:.8}
.win{fill:rgb(${ORANGE});opacity:0;transition:opacity .5s}.win.o{opacity:.6}
.tl{fill:none;stroke:#ff2d46;stroke-width:4.5;stroke-linecap:round}.tf{fill:#ff3b4f}
.hl{fill:none;stroke:#e8f4ff;stroke-width:2.6;stroke-linecap:round}.hg{stroke:#bfe3ff;stroke-width:9;opacity:.35;transition:opacity 1s}.night .hg{opacity:1}.len{fill:#dbeafe}
.sen{fill:#ff2d2d;opacity:0}.sentry .sen{opacity:1;filter:drop-shadow(0 0 4px #ff2d2d)}
.pack{filter:drop-shadow(0 0 4px rgba(var(--bat),.6))}.pk{fill:rgba(4,7,10,.5);stroke:rgba(var(--bat),.6);stroke-width:.8}
.cell{fill:rgb(var(--bat));transition:fill-opacity 1s}.fr{opacity:.55}.lim{fill:none;stroke:#fff;stroke-width:2}
.door,.lid{opacity:0;transition:opacity .4s}.door.o,.lid.o{opacity:1}
.pan{fill:url(#pt);stroke:rgb(${ORANGE});stroke-width:2.5;transform-box:fill-box;transform-origin:100% 0;transition:transform .8s cubic-bezier(.4,1.3,.5,1)}
.o .pan{transform:translate(-3px,5px) scaleX(.8) skewY(-7deg)}.frunk .pan{fill:url(#hd);transform-origin:0 0}.trunk .pan{fill:url(#dk);transform-origin:100% 100%;transform:rotate(-40deg)}
.frunk.o .pan{transform:rotate(-24deg)}.trunk.o .pan{transform:none}
.clad{fill:none;stroke:#15171b;stroke-width:9;stroke-linejoin:round}
.tyre{fill:#101216;stroke:#050608}.wh.o .tyre{stroke:rgb(${ORANGE});stroke-width:4}.ring,.ring3,.rim,.pr{fill:none;stroke:rgba(255,255,255,.12)}.rim{stroke:#878d98;stroke-width:1.6}.hub{fill:#23262d;stroke:rgba(255,255,255,.25)}
.base{fill:#5d636e}.wb{fill:url(#bx);stroke:rgba(255,255,255,.28)}.ring3{stroke-width:3}
.led{fill:none;stroke:#64748b;stroke-width:3;stroke-linecap:round;transition:stroke-dasharray 1s,stroke .6s}.bolt{fill:#64748b}.bar{stroke:#64748b;stroke-width:2;stroke-linecap:round}
.plug .led,.plug .bar{stroke:rgb(var(--flow))}.plug .bolt{fill:rgb(var(--flow))}.plug .led{filter:drop-shadow(0 0 4px rgb(var(--flow)))}
.cab{fill:none;stroke-linecap:round;opacity:0;transition:opacity .6s}.plug .cab{opacity:1}.c1{stroke:#1b1e24;stroke-width:6.5}.c2,.c3{stroke:rgb(var(--flow));opacity:0;transition:opacity .6s}.c2{stroke-width:8}.c3{stroke-width:2}.chg .c2{opacity:.4}.chg .c3{opacity:.8}
.g1{stroke:#0c0e11;stroke-width:13}.g2{stroke:#3a3f49;stroke-width:9}.halo{fill:rgb(var(--flow));opacity:.25}.chg .halo{opacity:.7}.pr{stroke:rgb(var(--flow));stroke-width:2}
.fx{position:absolute;inset:0;opacity:0;transition:opacity .6s;pointer-events:none}.chg .fx{opacity:1}.fx i{position:absolute;left:0;top:0}
.bead{width:3.04%;height:2.42%;border-radius:99px;background:linear-gradient(90deg,transparent,rgb(var(--flow)) 35%,#fff 80%);box-shadow:0 0 6px rgb(var(--flow));opacity:0}
.fx .br{left:12%;top:69%;width:88%;height:20%;background:radial-gradient(closest-side,rgba(var(--flow),.55),transparent);opacity:0;z-index:-1}
.fx .sw{left:43%;top:59%;width:calc(32.5% * var(--lvl));height:8%;overflow:hidden;clip-path:polygon(4% 0,100% 0,96% 100%,0 100%)}.sw i{width:30%;height:100%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.75),transparent);opacity:0}
.chg .bead{animation:bead var(--spd) linear infinite}.chg .br{animation:br 3s ease-in-out infinite}.chg .sw i{animation:sw 3s ease-in-out infinite}
@keyframes bead{${BEAD}}
@keyframes br{0%,100%{opacity:.1}50%{opacity:.9}}
@keyframes sw{0%{opacity:1;transform:translateX(-100%)}70%,100%{opacity:1;transform:translateX(340%)}}
.lt{color:#0f172a;border-color:rgba(15,23,42,.08)}
.lt .bg{background:radial-gradient(70% 60% at 50% 12%,#ffffff,transparent 70%),linear-gradient(170deg,#f4f6fa 0%,#dfe4ec 100%)}
.lt .sh{opacity:.45}.lt .refl{opacity:.55}
.lt .chip,.lt .note:not(.warn),.lt .adv{color:color-mix(in srgb,rgb(var(--rgb)) 50%,#000)}
.lt .note.warn{color:#7c2d12}
.lt .pw{color:color-mix(in srgb,rgb(var(--flow)) 50%,#000)}
.lt .tag{background:rgba(var(--t),.2);color:color-mix(in srgb,rgb(var(--t)) 45%,#000)}
.paused *{animation-play-state:paused!important}
.still *{animation:none!important;transition:none!important}
${LY.CSS}
.f-row .sm,.f-row .note,.f-row .ctl,.f-row .chip,.f-compact .note,.f-compact .ctl,.f-compact .chip,.f-tile .ctl,.f-wide .ctl,.f-wide .chip,.f-compact .sm{display:none!important}
.f-row .adv,.f-compact .adv{display:block}
.f-row .in{gap:10px}.f-row .hd{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;column-gap:10px;align-items:center}
.f-row .art{width:64px;margin:0}.f-row .pic{grid-row:1/3}.f-row .tt{font-size:14px;grid-column:2}.f-row .adv{grid-column:2/4;grid-row:2;font-size:12px;margin:0}
.f-row .big{grid-column:4;grid-row:1/3;font-size:22px}.f-row .big small{font-size:12px}.f-row .big .km{display:none}
.f-row .pw{grid-column:3;grid-row:1;font-size:13px}
.f-compact .row,.f-tile .row,.f-wide .row{margin-top:2px}
.f-compact .adv{font-size:12px;margin-top:3px;white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.f-compact .art{width:44%;margin:0}.f-compact .big{font-size:28px}.f-compact .big .km{font-size:15px;margin-left:6px}
.f-tile .art{width:50%;margin:0}.f-tile .sm{display:none}.f-tile .big{font-size:28px}.f-tile .big .km{font-size:16px}.f-tile .note{margin-top:6px;padding:8px 10px}.f-tile .note[hidden]~.ctl{display:flex!important;margin-top:8px;height:26px;overflow:hidden}
.pic:empty{display:none}
.f-wide .in{flex-direction:row;align-items:center;gap:14px}.f-wide .art{width:42%;max-width:262px;margin:0}.f-wide .col{flex:1;min-width:0}.f-wide .big{font-size:30px}.f-wide .note{margin-top:6px;padding:7px 10px}.f-wide .note span{display:none}
/* With room to spare (a tablet, a whole section): the car large on the left, what it says beside it. */
@container (min-width:560px){
.f-full .in{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(0,1fr);grid-template-rows:1fr auto auto 1fr;column-gap:24px;padding:16px 22px 18px 16px;height:100%;box-sizing:border-box}
.f-full .art{grid-area:1/1/5/2;max-width:none;margin:0;align-self:center}.f-full .hd{grid-area:1/2;align-self:end}.f-full .row{grid-area:2/2}.f-full .side{grid-area:3/2}
.f-full .big{font-size:50px}.f-full .big .km{font-size:24px}.f-full .tt{font-size:17px}.f-full .sm{font-size:14px}
.f-wide .in{gap:20px}.f-wide .col{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:16px;align-items:center}.f-wide .hd{grid-column:1/-1;margin-bottom:12px}.f-wide .side{display:flex;flex-flow:column wrap;max-height:68px;overflow:hidden}.f-wide .side>*{width:100%;box-sizing:border-box}.f-wide .ctl{display:flex!important;margin-top:6px;height:26px;overflow:hidden}.f-wide .note{margin-top:0;padding:7px 9px}.f-wide .note b{font-size:13px}}
@container (min-width:860px){.f-full .in{column-gap:36px;padding-right:32px}.f-full .big{font-size:64px}.f-full .pw{font-size:16px}.f-full .big .km{font-size:28px}.f-full .tt{font-size:20px}.f-full .note b{font-size:15px}.f-full .tag{font-size:13px}}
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
      const { car: r, chg: q } = this._found, S = (x) => (x ? h.states[x] : null), on = (x) => S(x)?.state === "on", now = this._at || Date.now();
      const soc = num(S(r.soc).state), range = num(S(r.range)?.state), limit = num(S(r.limit)?.state);
      const cs = S(r.state)?.state, carW = pw(S(r.kw)), kwId = S(c.power_meter) ? c.power_meter : q.kw, live = pw(S(kwId));
      // The car may be asked every ten minutes (Tesla limits it); a meter tells at once, so its power decides. Only if the
      // car says it is charging well after that meter went quiet is it charging somewhere else. With no meter, what they report.
      const says = r.charging ? on(r.charging) : cs === "charging" || cs === "starting", spoke = S(r.charging || r.state);
      const away = live !== null && live <= ON_W && says && Date.parse(spoke?.last_updated) > Date.parse(S(kwId).last_changed) + MIN;
      const watts = live !== null && !away ? live : carW;
      const charging = away || (live !== null ? live > ON_W : q.charging ? on(q.charging) : r.charging ? on(r.charging) : cs ? says : (watts || 0) > ON_W);
      const plugged = charging || (q.plug ? on(q.plug) : r.plug ? on(r.plug) : cs ? !["disconnected", "unavailable", "unknown"].includes(cs) : false);
      const full = soc !== null && limit !== null && soc >= limit - 0.5;
      const status = charging ? "charging" : plugged ? (cs === "complete" || full ? "complete" : "wait") : "parked";
      // The battery in kWh: given, else from the range at 100 % (about 16 kWh per 100 km).
      const cap = num(c.battery_capacity) || (range && soc ? clamp(((range / soc) * 100 * KWH_KM), 20, 130) : 60);
      const kwNow = watts && watts > ON_W ? watts / 1e3 : num(c.charge_power) || 7;
      const pv = pw(S(q.pv));
      const out = batOut(c, (x) => pw(S(x)));
      const from = charging && !away && watts && (pv !== null || out !== null) ? split(watts, pv || 0, pw(S(q.house)) || 0, out || 0) : null, sun = from && pv !== null ? from.sun : null;
      const tFull = (() => { const t = Date.parse(S(r.full)?.state); return t > now ? t : null; })();
      const toLimit = soc !== null ? Math.max(0, ((limit ?? 100) - soc) / 100) * cap : 0;
      const nm = (x) => { const f = String(S(x)?.attributes?.friendly_name || x), d = this._found.name; return d && f.toLowerCase().startsWith(d.toLowerCase()) && f.length > d.length + 1 ? f.slice(d.length).trim().replace(/^./, (y) => y.toUpperCase()) : f; };
      const tyres = r.tyres.map((x) => ({ id: x, v: num(S(x).state), u: S(x).attributes?.unit_of_measurement || "" }));
      return {
        r, q, kwId, soc, range, rangeU: S(r.range)?.attributes?.unit_of_measurement || "km", limit, watts, charging, plugged, status, cap, kwNow, sun, from, toLimit,
        tFull: tFull || (charging && watts > ON_W ? now + (toLimit / (watts / 1e3)) * HR : null),
        rate: num(S(r.rate)?.state), rateU: S(r.rate)?.attributes?.unit_of_measurement || "km/h", session: num(S(q.kwh || r.added)?.state),
        doors: r.doors.filter(on).map(nm), wins: r.wins.filter(on).map(nm), trunk: S(r.trunk)?.state === "open", frunk: S(r.frunk)?.state === "open",
        locked: r.lock ? S(r.lock).state === "locked" : null, user: r.user ? on(r.user) : null, unlockedFor: r.lock && S(r.lock).state === "unlocked" ? now - (Date.parse(S(r.lock).last_changed) || now) : 0,
        sentry: on(r.sentry), tyres, tpms: r.tpms.some(on), tin: num(S(r.tin)?.state), tout: num(S(r.tout)?.state), odo: num(S(r.odo)?.state), name: this._found.name, nm,
        ids: [...new Set([r.soc, r.range, r.limit, r.state, r.kw, r.full, r.rate, r.added, r.lock, r.sentry, r.user, r.trunk, r.frunk, r.port, r.tin, r.tout, ...r.doors, ...r.wins, ...r.tpms, ...r.tyres, kwId, ...(charging ? [c.battery_discharge_entity || c.battery_power_entity] : []), q.pv, q.kwh, q.charging, q.plug, r.plug, r.charging].filter(Boolean))],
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
      const big = el("div", "big", hd);
      const pw = el("div", "pw", hd); // the charging power
      pw.hidden = true;
      const chip = el("div", "chip", hd);
      const a = art("saloon");
      const row = el("div", "row", inner);
      const info = el("div", "info", row);
      const side = el("div", "side", inner);
      const note = el("div", "note", side);
      note.setAttribute("role", "status");
      const nd = el("div", null, note), nb = el("b", null, nd), ns = el("span", null, nd);
      const ctl = el("div", "ctl", side);
      this._card = card;
      this._e = { inner, side, hd, pic, row, info, tt, chip, big, pw, sm: el("div", "sm", info), adv, note, nb, ns, ctl, a, col: el("div", "col") };
      SHV.bind(this, card);
      this._visible = true;
    }

    _update() {
      const h = this._hass, c = this._config;
      if (!h || !this._card) return;
      const m = this._model(), ids = m ? m.ids : [];
      const key = [this._lg, isDark(h, c), h.states["sun.sun"]?.state, String(c.color), c.animations, c.name, c.layout, c.entity, c.charger, c.power_meter, bodyOf(c, carOf(h, c)), c.battery_price, WS.home?.price?.tariff, Math.floor((this._at || Date.now()) / MIN),
        ...ids.map((id) => `${h.states[id]?.state}/${h.states[id]?.last_changed}`)].join("|");
      if (key === this._key) return;
      this._key = key;
      this._render(m);
    }

    _render(m) {
      const h = this._hass, c = this._config, card = this._card, E = this._e, fl = WI.fmtLang(h, c), lg = this._lg, now = this._at || Date.now();
      const dark = isDark(h, c), L = LY.of(c), t = (k, v) => this._t(k, v);
      const nf = (v, d = 0) => new Intl.NumberFormat(fl, { maximumFractionDigits: d }).format(v);
      const at = (ms) => WI.time(ms, fl);
      const body = bodyOf(c, carOf(h, c));
      if (this._body !== body) { // another car: its drawing takes the place of the one there was
        this._body = body;
        const was = E.a; E.a = art(body); was.svg.replaceWith(E.a.svg);
        if (this._pic) { const a = art(body); this._pic.a.svg.replaceWith(a.svg); this._pic.a = a; }
      }
      if (this._L !== L) this._place(L);
      E.note.hidden = E.pw.hidden = true; E.ctl.replaceChildren();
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
      const op = offPeak(now), flow = m.sun !== null && m.sun >= 0.5 ? GREEN : m.from?.bat >= 0.5 ? VIOLET : op?.now ? BLUE : AMBER;
      // While it charges, how fast, at the top right and in the colour of the energy.
      if (m.charging && m.watts > ON_W) {
        const z = sv("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" });
        sv("path", { d: ICO.zap }, z);
        E.pw.replaceChildren(z, `${nf(m.watts / 1e3, 1)} kW`);
        E.pw.hidden = false;
      }
      const lim = m.limit !== null ? `${nf(m.limit)} %` : "100 %";
      const sub = [];
      if (m.charging) {
        if (m.rate) sub.push(t("rate", { v: `${nf(m.rate)} ${m.rateU.replace(/\/h$/, "")}` }));
      } else if (m.limit !== null) sub.push(t("limit", { v: lim }));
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
        const f = m.from || { sun: 0, bat: 0, grid: 1 }, per = op && TOU.key(op.u, TOU.at(op.u, now));
        const cost = price && m.session ? m.session * (f.grid * price(now) + f.bat * batPrice(c, price, op)(now)) : null;
        const bits = [cost !== null && cost >= 0.01 ? t("so_far", { v: WI.money(cost, lg, cur$) }) : m.session ? t("so_far", { v: `${nf(m.session, 1)} kWh` }) : "", m.sun >= 0.05 ? t("sun", { p: `${nf(m.sun * 100)} %` }) : "",
          f.bat >= 0.05 ? t("bat", { p: `${nf(f.bat * 100)} %` }) : "", price && f.grid >= 0.05 ? `${t(per ? PER[per][0] : "lg_grid")} ${perKwh(price(now), lg, cur$)}/kWh` : ""].filter(Boolean);
        if (m.tFull) bits.unshift(t("full_at", { l: lim, t: at(m.tFull) }).replace(/^./, (x) => x.toUpperCase()));
        if (bits.length) note = { b: bits[0], s: bits.slice(1).join(" · ") };
      } else if (m.toLimit > 0.5 && m.status !== "complete") {
        // When it would be at its limit: plugged in now, or in the next off-peak hours.
        const start = op && !op.now ? op.s : now, end = start + (m.toLimit / m.kwNow) * HR;
        const k = m.plugged ? (op && !op.now ? "adv_wait" : "adv_go") : op && !op.now ? "adv_off" : "adv_now";
        note = { b: t(k, { l: lim, e: at(end), s: at(start) }) }; // the chip already says how it is
      }
      E.note.hidden = !note;
      if (note) { E.note.classList.toggle("warn", !!note.warn); E.nb.textContent = note.b; E.ns.textContent = note.s || ""; E.ns.hidden = !note.s; }
      E.adv.textContent = note?.warn ? note.b : m.charging ? (m.tFull ? t("full_at", { l: lim, t: at(m.tFull) }).replace(/^./, (x) => x.toUpperCase()) : t("st_charging")) : note?.b || t(`st_${m.status}`);
      E.adv.title = E.adv.textContent;
      // Tags: inside, outside, locked, sentry, tyres.
      const tag = (txt, rgb) => { const x = el("span", "tag", E.ctl); x.style.setProperty("--t", rgb); el("i", null, x); x.append(txt); };
      if (m.tin !== null) tag(t("t_in", { v: `${nf(m.tin, 1)}°` }), ORANGE);
      if (m.tout !== null) tag(t("t_out", { v: `${nf(m.tout, 1)}°` }), BLUE);
      if (m.locked !== null) tag(t(m.locked ? "t_locked" : "t_unlocked"), m.locked ? GREEN : ORANGE);
      if (m.sentry) tag(t("t_sentry"), RED);
      const ty = m.tyres.filter((x) => x.v !== null);
      if (ty.length) { const [v, u] = this._press(Math.min(...ty.map((x) => x.v)), ty[0].u); tag(t("t_tyres", { v: `${nf(v, u === "bar" ? 1 : 0)} ${u}` }), m.tpms ? ORANGE : GREY); }
      this._look = { m, flow, dark, rgb: warn.length ? ORANGE : m.charging ? flow : m.status === "complete" ? GREEN : m.plugged ? BLUE : GREY };
      this._draw(card, E.a, `f-${L}`);
      if (this._pic?.host.isConnected && !this._sheetView?.past) this._draw(this._pic.stage, this._pic.a, "stage");
      this._pause();
      this._sheetView?.refresh();
    }

    /* The car as it is now: on the card, and on top of its full view. */
    _draw(host, A, cls) {
      const h = this._hass, c = this._config, { m, flow, dark, rgb } = this._look;
      const lvl = clamp((m.soc ?? 0) / 100, 0, 1);
      host.style.setProperty("--lvl", lvl.toFixed(3));
      host.style.setProperty("--lim", clamp((m.limit ?? 100) / 100, 0, 1).toFixed(3));
      host.style.setProperty("--bat", m.soc !== null && m.soc < 15 ? RED : m.soc !== null && m.soc < 30 ? ORANGE : m.charging ? flow : TEAL);
      host.style.setProperty("--flow", flow);
      if (paint(c.color)) host.style.setProperty("--paint", paint(c.color)); else host.style.removeProperty("--paint");
      host.style.setProperty("--spd", `${clamp(4.4 - 0.3 * (m.watts || 0) / 1e3, 1.4, 4.4).toFixed(2)}s`); // faster with more kilowatts
      host.style.setProperty("--rgb", rgb);
      A.lim.style.display = m.limit !== null && m.limit < 100 ? "" : "none";
      A.lim.setAttribute("transform", `translate(${(PX + clamp((m.limit ?? 100) / 100, 0, 1) * PW).toFixed(1)} 0)`);
      A.ring.setAttribute("stroke-dasharray", `${lvl * 100} 100`);
      const lit = lvl * CELLS;
      A.cells.forEach((x, i) => x.setAttribute("fill-opacity", (0.12 + 0.88 * clamp(lit - i, 0, 1)).toFixed(2)));
      const front = (x) => /front|delanter|davanter|vorn|voor|_fd|_fp|_df|_pf/.test(key(h, x)), anyD = m.r.doors.filter((x) => h.states[x]?.state === "on");
      A.df.classList.toggle("o", anyD.some(front) || (anyD.length && !anyD.some((x) => !front(x))));
      A.dr.classList.toggle("o", anyD.some((x) => !front(x)));
      const wOpen = m.r.wins.filter((x) => h.states[x]?.state === "on");
      A.wf.classList.toggle("o", wOpen.some(front) || (wOpen.length > 0 && !wOpen.some((x) => !front(x))));
      A.wr.classList.toggle("o", wOpen.some((x) => !front(x)));
      A.fr.classList.toggle("o", m.frunk); A.tr.classList.toggle("o", m.trunk);
      A.wheels.forEach((w) => w.classList.toggle("o", m.tpms));
      host.className = `${cls}${m.charging ? " chg" : ""}${m.plugged ? " plug" : ""}${m.sentry ? " sentry" : ""}${h.states["sun.sun"]?.state === "below_horizon" ? " night" : ""}${dark ? "" : " lt"}`;
      host.classList.toggle("still", c.animations === false || reduceMotion());
    }
    _art() {
      const host = el("div"), root = host.attachShadow({ mode: "open" }), a = art(this._body);
      host.style.cssText = "width:100%;max-width:600px";
      el("style", null, root, CSS);
      const stage = el("div", "stage", root);
      stage.append(a.svg);
      this._pic = { host, stage, a };
      this._ghost = null;
      if (this._look) this._draw(stage, a, "stage");
      return host;
    }

    /* The car as it was at t, in the picture on top of the view: another card, never shown, gets that moment's states and draws it. */
    _rewind(m) {
      const c = this._config, bat = c.battery_discharge_entity || c.battery_power_entity, mean = [m.q.pv, m.q.house, bat].filter(Boolean);
      return {
        ids: [...m.ids, m.r.odo, "sun.sun"].filter((x) => x && !mean.includes(x)), mean,
        to: (h, t) => {
          if (!h) { if (this._look && this._pic) this._draw(this._pic.stage, this._pic.a, "stage"); return null; }
          let g = this._ghost;
          if (!g) { g = this._ghost = document.createElement("ev-wow-card"); g.setConfig(c); }
          Object.assign(g, { _hass: h, _at: t });
          if (!g._pic) { g._update(); g._pic = this._pic; g._key = null; }
          g._update();
          return g;
        },
      };
    }

    /* Where the drawing goes: beside the name in a row, beside the numbers in compact and medium, on the left when wide, above the numbers otherwise. */
    _place(L) {
      const E = this._e, svg = E.a.svg;
      this._L = L;
      E.big.remove(); svg.remove();
      if (L === "row") { E.pic.append(svg); E.hd.append(E.adv, E.big); E.inner.replaceChildren(E.hd); return; }
      E.info.prepend(E.big);
      if (L === "compact") E.info.append(E.adv);
      if (L === "wide") { E.col.replaceChildren(E.hd, E.row, E.side); E.inner.replaceChildren(svg, E.col); return; }
      const beside = L === "compact" || L === "tile";
      if (beside) E.row.prepend(svg);
      E.inner.replaceChildren(E.hd, ...(beside ? [] : [svg]), E.row, E.side);
    }

    /* Tyre pressure in bar where distances are in kilometres, as it is otherwise. */
    _press(v, u) { return u === "psi" && this._hass?.config?.unit_system?.length !== "mi" ? [v * 0.0689476, "bar"] : u === "kPa" ? [v / 100, "bar"] : [v, u]; }

    _sheet() {
      const h = this._hass, c = this._config, E = this._e, m = this._model();
      const warn = !E.note.hidden && E.note.classList.contains("warn"), deg = (v) => new Intl.NumberFormat(WI.fmtLang(h, c), { maximumFractionDigits: 1 }).format(v);
      const ic = (k, x) => { const s = sv("svg", { viewBox: "0 0 24 24", width: 15, height: 15, fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" }); sv("path", { d: ICO[k] }, s); return [s, x]; };
      return {
        name: E.tt.textContent, sub: E.chip.hidden ? "" : E.chip.textContent, rgb: this._card.style.getPropertyValue("--rgb") || GREY, light: !isDark(h, c),
        big: m?.soc !== null && m?.soc !== undefined ? new Intl.NumberFormat(WI.fmtLang(h, c), { maximumFractionDigits: 0 }).format(m.soc) : "—", unit: "%",
        chips: [m?.range !== null && m?.range !== undefined && [ic("odo", `${new Intl.NumberFormat(WI.fmtLang(h, c), { maximumFractionDigits: 0 }).format(m.range)} ${m.rangeU}`), "", TEAL], !E.pw.hidden && [ic("zap", E.pw.textContent), "c"], E.sm.textContent && [E.sm.textContent, "c"], m && m.tin !== null && [ic("temp", this._t("t_in", { v: `${deg(m.tin)}°` })), "", ORANGE], m && m.tout !== null && [ic("temp", this._t("t_out", { v: `${deg(m.tout)}°` })), "", BLUE], warn && [E.nb.textContent, "warn"]].filter(Boolean),
        ranges: ["24h", "7d", "30d"], range: "7d", entity: c.entity, rewind: m && this._rewind(m), art: m ? () => this._art() : null, build: (k, t0, t1) => this._sheetBuild(k, t0, t1),
      };
    }

    async _sheetBuild(k, t0, t1) {
      const h = this._hass, c = this._config, lg = this._lg, fl = WI.fmtLang(h, c), t = (x, v) => this._t(x, v), m = this._model();
      if (!m) return [SHV.empty(lg)];
      const { r, q } = m, powId = m.kwId || r.kw;
      const track = [r.soc, r.odo, r.range, powId, r.tin, r.tout, ...r.tyres].filter(Boolean);
      const batId = c.battery_discharge_entity || c.battery_power_entity, pp = WS.home?.price, prId = pp?.tariff === "sensor" && h.states[pp.buy_price_entity] ? pp.buy_price_entity : null;
      if (prId) track.push(prId); // a price that changes: what it was at the time
      const [H, HS] = await Promise.all([SHV.hist(h, track, t0, t1), SHV.mean(h, [q.pv, q.house, batId].filter((x) => h.states[x]), t0, t1, ["mean"])]);
      Object.assign(H, HS);
      const nf = (v, d = 0) => new Intl.NumberFormat(fl, { maximumFractionDigits: d }).format(v);
      const kwh = (v) => `${nf(v, v < 10 ? 1 : 0)} kWh`;
      const cur$ = WI.currency(h, c), money = (v) => WI.money(v, lg, cur$);
      const when = (x) => `${new Date(x).toLocaleDateString(fl, { weekday: "short", day: "numeric" })} · ${WI.time(x, fl)}`;
      const D = (ms) => WI.dur(ms, lg);
      const series = (id) => (H[id] || []).filter((p) => p.v !== null);
      const valAt = (list, x) => { let a = 0, b = list.length; while (a < b) { const i = (a + b) >> 1; if (list[i].t > x) b = i; else a = i + 1; } return a ? list[a - 1].v : null; };
      // Charges: the power above 300 W, gaps under 15 minutes joined; each with its energy, sun, cost and the battery it gained.
      const P = series(powId), PV = series(q.pv), HOME = series(q.house), SOC = series(r.soc), RNG = series(r.range), PR = prId ? series(prId) : [];
      const price = priceFn(h, (x) => valAt(PR, x)), tou = offPeak(t1), batP = price && batPrice(c, price, tou);
      const unit = (x) => ({ kW: 1e3, MW: 1e6 })[h.states[x]?.attributes?.unit_of_measurement] || 1, unitW = unit(powId), pvW = unit(q.pv), homeW = unit(q.house), batW = unit(batId);
      const BAT = batId ? series(batId) : [];
      const ses = [];
      // Each source of energy, in the order it is shown: its name and its colour
      const SRC = { sun: ["lg_sun", GREEN], bat: ["r_bat", VIOLET], valley: PER.valley, flat: PER.flat, peak: PER.peak, grid: ["lg_grid", AMBER] };
      const add = (o, k2, e, cost) => { const x = (o.src[k2] ??= { e: 0, c: 0 }); x.e += e; x.c += cost; o.cost += cost; };
      const parts = (o) => Object.keys(SRC).filter((x) => o.src[x]?.e >= Math.max(0.03, 0.01 * o.e)).map((x) => ({ k: x, ...o.src[x], name: t(SRC[x][0]), rgb: SRC[x][1], long: PER[x] ? `${t("lg_grid")} · ${t(SRC[x][0])}` : t(SRC[x][0]) }));
      let cur = null;
      P.forEach((p, i) => {
        const a = Math.max(p.t, t0), b = Math.min(P[i + 1]?.t ?? t1, t1), w = p.v * unitW;
        if (b <= a) return;
        if (w > ON_W) {
          if (!cur || a - cur.b > 15 * MIN) { cur = { a, b, e: 0, cost: 0, max: 0, src: {} }; ses.push(cur); }
          // in steps of up to a minute, so the price and the sun follow the hour
          for (let x = a; x < b; x += MIN) {
            const y = Math.min(b, x + MIN), e = (w * (y - x)) / HR / 1e3, per = tou ? TOU.key(tou.u, TOU.at(tou.u, x)) : "grid";
            const f = split(w, (valAt(PV, x) || 0) * pvW, (valAt(HOME, x) || 0) * homeW, batOut(c, () => (valAt(BAT, x) || 0) * batW) || 0);
            cur.e += e;
            for (const [k2, part, p2] of [["sun", f.sun, null], ["bat", f.bat, batP], [per, f.grid, price]]) if (part > 0) add(cur, k2, e * part, p2 ? e * part * p2(x) : 0);
          }
          cur.b = b; cur.max = Math.max(cur.max, w);
        }
      });
      const list = ses.filter((s) => s.e >= 0.2);
      list.forEach((s) => { s.s0 = valAt(SOC, s.a); s.s1 = valAt(SOC, s.b + MIN); s.r0 = valAt(RNG, s.a); s.r1 = valAt(RNG, s.b + MIN); });
      const E = list.reduce((x, s) => x + s.e, 0), ALL = { e: E, src: {}, cost: 0 };
      for (const s of list) for (const x in s.src) add(ALL, x, s.src[x].e, s.src[x].c);
      const SUN = ALL.src.sun?.e || 0, COST = ALL.cost, from = parts(ALL);
      const ODO = series(r.odo), km = ODO.length > 1 ? Math.max(0, ODO.at(-1).v - ODO[0].v) : null;
      const fuelL = num(c.fuel_consumption) ?? 6, fuelP = num(c.fuel_price) ?? 1.55, fuel = km ? (km / 100) * fuelL * fuelP : null;
      const kmU = h.states[r.odo]?.attributes?.unit_of_measurement || m.rangeU;
      const colour = (s) => parts(s).reduce((x, y) => (y.e > x.e + 1e-6 ? y : x)).rgb; // the source that gave the most
      // The story.
      let ins;
      if (!list.length) ins = t("r_none");
      else {
        ins = t("r_ins", { km: km !== null ? `${nf(km)} ${kmU}` : "—", kwh: kwh(E), n: list.length });
        if (PV.length) ins += t("r_sun", { p: `${nf((SUN / E) * 100)} %` });
        if (ALL.src.bat) ins += t("r_batp", { p: `${nf((ALL.src.bat.e / E) * 100)} %` });
        if (price && km) ins += t("r_cost", { c: money(COST), p: money((COST / km) * 100) }) + (fuel ? t("r_fuel", { f: money(fuel), s: money(Math.max(0, fuel - COST)) }) : "");
        ins += km ? t("r_eff", { e: `${nf((E / km) * 100, 1)} kWh` }) : ".";
      }
      const out = [SHV.ins(ins)];
      // The battery over time, with every charge marked.
      if (SOC.length > 1) out.push(SHV.box(t("r_bat"), SHV.line({ t0, t1, min: 0, max: 100, h: 200, fmt: (v) => `${nf(v)} %`, series: [{ pts: SOC.map((p) => [p.t, p.v]), rgb: TEAL, area: true }], bands: m.limit ? [{ a: m.limit, b: 100, rgb: GREY }] : [], marks: list.map((s) => ({ t: s.a, v: s.s0, rgb: colour(s), tip: `${when(s.a)} · ${kwh(s.e)}` })) })));
      if (list.length) {
        const legend = SHV.leg(from.map((x) => [`rgb(${x.rgb})`, x.name]));
        const bar = (o) => SHV.E("div", null, parts(o).map((x) => SHV.E("div", null, null, { style: `flex:${((x.e / o.e) * 1e3).toFixed(0)};background:rgb(${x.rgb})` })), { style: "display:flex;gap:2px;height:6px;border-radius:3px;overflow:hidden;margin:6px 0", "aria-hidden": "true" });
        const cost = (x) => (x.k !== "sun" && price && x.e > 0 ? { p: perKwh(x.c / x.e, lg, cur$), c: money(x.c) } : null);
        out.push(SHV.box(t("r_when"), SHV.lanes({ t0, t1, rows: [{ name: t("r_ses"), segs: list.map((s) => ({ a: s.a, b: s.b, rgb: colour(s), tip: `${when(s.a)} · ${kwh(s.e)}` })) }] }), legend));
        if (k !== "24h") {
          const days = new Map();
          for (const s of list) { const d = SHV.day(s.a), o = days.get(d) || { e: 0, src: {}, cost: 0 }; o.e += s.e; for (const x in s.src) add(o, x, s.src[x].e, s.src[x].c); days.set(d, o); }
          const cats = [];
          for (let d = SHV.day(t0); d <= t1; d += DAY) { const o = days.get(SHV.day(d)) || { e: 0, src: {} }, ps = parts(o); cats.push({ l: new Date(d).toLocaleDateString(fl, k === "7d" ? { weekday: "short" } : { day: "numeric" }), v: o.e, rgb: GREY, parts: ps.map((x) => [x.e, x.rgb]), tip: `${new Date(d).toLocaleDateString(fl, { weekday: "long", day: "numeric", month: "short" })} · ${kwh(o.e)}${ps.length > 1 ? ` (${ps.map((x) => `${x.name} ${nf(x.e, 1)}`).join(", ")})` : ""}` }); }
          out.push(SHV.box(t("r_days"), SHV.bars({ cats, fmt: (v) => nf(v) }), legend.cloneNode(true)));
        }
        // Every charge, the newest first.
        out.push(SHV.box(t("r_ses"), SHV.list(list.slice().reverse().slice(0, 30).map((s) => ({
          b: `${when(s.a)}–${WI.time(s.b, fl)}`,
          s: [kwh(s.e), `${nf(s.max / 1e3, 1)} kW`, s.src.sun?.e / s.e >= 0.05 ? t("sun", { p: `${nf((s.src.sun.e / s.e) * 100)} %` }) : "", s.s0 !== null && s.s1 !== null ? `${nf(s.s0)} → ${nf(s.s1)} %` : ""].filter(Boolean).join(" · "),
          v: price ? money(s.cost) : "", v2: s.r0 !== null && s.r1 !== null && s.r1 > s.r0 ? `+${nf(s.r1 - s.r0)} ${m.rangeU}` : "", c: colour(s),
          x: [bar(s), ...parts(s).filter((x, i, l) => x.e >= 0.05 && (x.k !== "sun" || l.length > 1)).map((x) => { const y = cost(x); return SHV.E("div", null, [SHV.E("u", null, null, { style: `display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:7px;background:rgb(${x.rgb})` }), `${x.long} · ${y ? `${t("src_at", { e: kwh(x.e), p: `${y.p}/kWh` })} = ${y.c}` : kwh(x.e)}`]); })],
        })))));
        // Where the energy of the whole period came from, and what each source cost.
        out.push(SHV.box(t("r_src"), [bar(ALL), SHV.list(from.map((x) => { const y = cost(x); return { b: x.long, s: [`${nf((x.e / E) * 100)} %`, y && `${y.p}/kWh`].filter(Boolean).join(" · "), v: kwh(x.e), v2: x.k === "sun" && price ? money(0) : y?.c, c: x.rgb }; }))]));
        out.push(SHV.box(t("r_sum"), SHV.stats([
          km !== null ? { l: t("s_km"), v: `${nf(km)} ${kmU}`, c: TEAL } : null,
          { l: t("s_kwh"), v: kwh(E), s: `${list.length} ${t("r_ses").toLowerCase()} · ${D(list.reduce((x, s) => x + s.b - s.a, 0))}`, c: AMBER },
          km ? { l: t("s_eff"), v: `${nf((E / km) * 100, 1)} kWh`, s: t("per100") } : null,
          PV.length ? { l: t("s_sun"), v: `${nf((SUN / E) * 100)} %`, s: km ? `≈ ${nf((km * SUN) / E)} ${kmU}` : "", c: GREEN } : null,
          price ? { l: t("s_cost"), v: money(COST), s: km ? `${money((COST / km) * 100)}${t("per100")}` : "" } : null,
          price ? { l: t("s_avg"), v: `${perKwh(COST / E, lg, cur$)}/kWh` } : null,
          fuel ? { l: t("s_fuel"), v: money(fuel), s: `${nf(fuelL, 1)} l · ${money(fuelP)}` } : null,
          fuel && price ? { l: t("s_saved"), v: money(Math.max(0, fuel - COST)), c: GREEN } : null,
        ])));
      }
      // The tyres from above, each with its pressure.
      const ty = m.tyres.filter((x) => x.v !== null).slice(0, 4);
      // Over time, whatever the car reports: its last reading holds until now, as a sleeping car sends nothing.
      const chart = (title, items, fmt, top) => {
        const L = items.map(([id, rgb, name, f = (v) => v]) => ({ rgb, name, pts: series(id).map((p) => [p.t, f(p.v)]) })).filter((x) => x.pts.length > 1);
        L.forEach((x) => x.pts.push([t1, x.pts.at(-1)[1]]));
        if (L.length || top) out.push(SHV.box(title, [top, L.length && SHV.line({ t0, t1, h: 190, fmt, series: L })].filter(Boolean), L.length ? SHV.leg(L.map((x) => [`rgb(${x.rgb})`, x.name])) : undefined));
      };
      chart(t("r_temp"), [r.tin && [r.tin, ORANGE, t("n_in")], r.tout && [r.tout, BLUE, t("n_out")]].filter(Boolean), (v) => `${nf(v, 1)}°`);
      const pos = t("r_pos").split("|"), pu = ty.length ? this._press(ty[0].v, ty[0].u)[1] : "";
      chart(t("r_tyres"), ty.map((x, i) => [x.id, TYRE[i], ty.length === 4 ? pos[i] : m.nm(x.id), (v) => this._press(v, x.u)[0]]), (v) => `${nf(v, pu === "bar" ? 2 : 0)} ${pu}`, ty.length === 4 && this._tyres(ty, nf));
      const ctl = this._controls(m);
      if (ctl) out.push(SHV.box(t("r_ctl"), ctl));
      // Right now: lock, sentry, temperatures and the odometer.
      const deg = (id, v) => `${nf(v, 1)} ${h.states[id].attributes?.unit_of_measurement || "°"}`;
      const rows = [
        r.lock && { b: t("n_lock"), v: t(m.locked ? "t_locked" : "t_unlocked"), c: m.locked ? GREEN : ORANGE, i: m.locked ? ICO.lock : ICO.open },
        r.sentry && { b: t("n_sentry"), v: t(m.sentry ? "v_on" : "v_off"), c: m.sentry ? RED : GREY, i: ICO.sentry },
        m.tin !== null && { b: t("n_in"), v: deg(r.tin, m.tin), c: ORANGE, i: ICO.car },
        m.tout !== null && { b: t("n_out"), v: deg(r.tout, m.tout), c: BLUE, i: ICO.temp },
        m.odo !== null && { b: t("n_odo"), v: `${nf(m.odo)} ${kmU}`, c: TEAL, i: ICO.odo },
      ].filter(Boolean);
      if (rows.length) {
        const now = SHV.list(rows);
        // Each line with its drawing instead of the dot
        now.querySelectorAll("i").forEach((x, i) => {
          x.style.cssText = "display:grid;place-items:center;width:36px;height:36px;border-radius:12px;color:rgb(var(--c));background:rgba(var(--c),.16);box-shadow:none";
          x.nextSibling.style.gridRow = "1/3"; // the name centred: there is no second line
          sv("path", { d: rows[i].i }, sv("svg", { viewBox: "0 0 24 24", width: 21, height: 21, fill: "none", stroke: "currentColor", "stroke-width": 1.8, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" }, x));
        });
        out.push(SHV.box(t("r_now"), now));
      }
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
        sv("rect", { x: left ? 60 : 148, y: top ? 26 : 74, width: 12, height: 20, rx: 4, fill: `rgb(${low ? ORANGE : TYRE[i]})` }, s);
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
      { name: "power_meter", selector: { entity: { filter: { domain: "sensor", device_class: "power" } } } },
      { name: "battery_discharge_entity", selector: { entity: { filter: { domain: "sensor", device_class: "power" } } } },
      { name: "battery_power_entity", selector: { entity: { filter: { domain: "sensor", device_class: "power" } } } },
      { type: "grid", name: "", schema: [{ name: "battery_power_invert", selector: { boolean: {} } }, { name: "battery_price", selector: { number: { min: 0, max: 5, step: 0.001, mode: "box" } } }] },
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

  /* The car and its paint, chosen by eye: every body drawn in the colour picked, and the colours as dots. */
  const PAINTS = ["#7d828d", "#e8eaee", "#b9bec7", "#1d1f24", "#2f4f9a", "#b3202c", "#2f5d50", "#d9772b"];
  const LOOK_CSS = `:host{display:block;margin:4px 0 20px;color:var(--primary-text-color)}h4{display:flex;justify-content:space-between;align-items:center;margin:0 0 8px;font-size:14px;font-weight:500;min-height:32px}
button,.any{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent}button:focus-visible,.any:focus-within{outline:2px solid var(--primary-color,#03a9f4);outline-offset:3px}
.auto{font-size:13px;padding:6px 12px;border-radius:99px;border:1px solid var(--divider-color,#8884)}.auto[aria-pressed=true]{background:var(--primary-color,#03a9f4);color:var(--text-primary-color,#fff);border-color:transparent}
.cars{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:16px}.car{padding:10px 6px;border-radius:14px;text-align:center;background:linear-gradient(#1a1b1f,#0b0b0d);color:#fff;border:2px solid transparent}.car[aria-pressed=true]{border-color:var(--primary-color,#03a9f4)}
.car b,.car small{display:block;font-size:13px;font-weight:600;line-height:1.3}.car small{font-size:11.5px;font-weight:400;opacity:.7}
.dots{display:grid;grid-template-columns:repeat(9,minmax(0,40px));justify-content:space-between;gap:6px}.dot{position:relative;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 32% 26%,rgba(255,255,255,.65),transparent 42%),var(--c);box-shadow:inset 0 0 0 1px rgba(128,128,128,.4),inset 0 -6px 10px rgba(0,0,0,.25)}
.on{box-shadow:0 0 0 3px var(--card-background-color,#1c1c1c),0 0 0 5px var(--primary-color,#03a9f4)}.any{background:conic-gradient(#f43f5e,#f59e0b,#84cc16,#06b6d4,#6366f1,#d946ef,#f43f5e)}.any.on{background:var(--c)}.any input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}`;
  class EvWowLook extends HTMLElement {
    set(h, c, emit) {
      const lg = WI.lang(h, c), t = (k) => T(lg, k), col = paint(c.color).toLowerCase(), key = [lg, c.body, col, bodyOf({}, carOf(h, c))].join();
      this._emit = emit;
      if (key === this._key) return;
      this._key = key;
      if (!this.shadowRoot) this._build();
      const auto = !BODIES[c.body], cur = bodyOf(c, carOf(h, c)), names = t("e_colors").split("|"), i = col ? PAINTS.indexOf(col) : 0;
      this._h[0].textContent = t("e_car"); this._h[1].textContent = t("e_paint"); this._auto.textContent = t("e_auto");
      this._auto.setAttribute("aria-pressed", auto);
      for (const [k, x] of Object.entries(this._cars)) {
        const [a, b] = t(`e_${k}`).split("|");
        x.b.textContent = a; x.s.textContent = b;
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
      const h1 = el("h4", null, r), n1 = el("span", null, h1), cars = el("div", "cars", r);
      this._auto = btn("auto", h1, () => this._emit({ body: undefined }));
      this._cars = Object.fromEntries(Object.keys(BODIES).map((k) => {
        const e = btn("car", cars, () => this._emit({ body: k })), box = el("div", null, e), root = box.attachShadow({ mode: "open" });
        el("style", null, root, CSS);
        const stage = el("div", "stage still", root);
        stage.append(art(k).svg);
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
  if (!customElements.get("ev-wow-look")) customElements.define("ev-wow-look", EvWowLook);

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
        this._look = document.createElement("ev-wow-look");
        this.append(this._look, this._form);
      }
      this._look.set(this._hass, this._config, (x) => this._emit({ ...this._config, ...x }));
      this._form.hass = this._hass;
      globalThis.__wowDevice.form(this._form, edSchema(lg), lg);
      this._form.data = WS.edIn({ ...ED_DEF, ...this._config });
      WS.edLink(this); // «WOW Cards settings» at the top of every editor
    }
  }

  if (!customElements.get("ev-wow-editor")) customElements.define("ev-wow-editor", EvWowEditor);
  if (!customElements.get("ev-wow-card")) {
    globalThis.__wowDevice.card(EvWowCard); // a format per device
    customElements.define("ev-wow-card", EvWowCard);
    window.customCards = window.customCards || [];
    window.customCards.push({ type: "ev-wow-card", name: "EV WOW Card", description: T(WI.haLang(), "card_desc"), preview: true });
    console.info(`%c EV-WOW-CARD %c v${EV_VERSION} `, "background:#FF7A00;color:#fff;border-radius:3px 0 0 3px;padding:2px 4px", "background:#0f172a;color:#fff;border-radius:0 3px 3px 0;padding:2px 4px");
  }
})();
