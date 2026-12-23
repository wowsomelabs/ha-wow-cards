/*
 * Tank WOW Card
 * WOW moment: the tank fills like a liquid (pellets pile up as grains) and, instead of a gauge, it
 * says how long it lasts and when to order: «Order heating oil before 12 Jan», «+340 L from the rain».
 *
 * One level sensor is enough: in %, litres, kilos, or the distance an ultrasonic sensor measures
 * (with the tank's depth). From 30 days of hourly statistics it tells refills and rain apart from
 * what is used, learns the pace and counts the days left. Water, rainwater, heating oil, gas,
 * pellets and pools, each with its own drawing. The liquid only moves while the level changes.
 * The DOM is built with createElement and textContent.
 */
(() => {
  const TANK_VERSION = "1.0.0";
  const WI = globalThis.__wowI18n; // from wow-core.js (deps: ["core"])
  const WS = globalThis.__wowSettings;
  const LY = globalThis.__wowLayout; // from wow-layout.js (deps: ["layout"])
  const SHV = globalThis.__wowSheet; // from wow-sheet.js (deps: ["sheet"])
  const MIN = 60e3, HR = 36e5, DAY = 864e5, SPAN = 30 * DAY, PACE = 14 * DAY;

  const KINDS = ["water", "rain", "fuel", "gas", "pellets", "pool"];
  // Names that say what a tank holds, most specific first: rain water is rain, and heating oil names that start with "gas" are not gas.
  const KIND_RE = [
    ["rain", /rain|lluvia|pluvia|aljibe|cistern|regen|pluja|雨/i],
    ["pool", /pool|piscin|schwimm|zwembad|泳池/i],
    ["pellets", /pellet|颗粒/i],
    ["fuel", /diesel|gas[oó]leo|gasoil|gasoli|heating.?oil|fuel|heiz[oö]l|stookolie|mazout|\boil\b|燃油|柴油/i],
    ["gas", /propan|\blpg\b|\bglp\b|\bgas\b|fl[uü]ssiggas|丙烷/i],
    ["water", /water|agua|aigua|wasser|水/i],
  ];
  const ORDER = ["fuel", "gas", "pellets"]; // tanks someone has to order
  const RGB = { water: "56,189,248", rain: "96,165,250", fuel: "245,158,11", gas: "203,213,225", pellets: "180,120,60", pool: "34,211,238" };
  const LOW = "251,146,60", EMPTY = "248,113,113";
  const LEN = /^(mm|cm|m|in|ft)$/, PER_DAY_LEAK = { mm: 25, cm: 2.5, m: 0.025, in: 1, ft: 0.08 };

  const I18N = {
    en: {
      t_water: "Water tank", t_rain: "Rainwater", t_fuel: "Heating oil", t_gas: "Gas tank", t_pellets: "Pellets", t_pool: "Pool",
      w_fuel: "heating oil", w_gas: "gas", w_pellets: "pellets",
      of: "{q} of {cap}", days: { one: "≈ {n} day", other: "≈ {n} days" },
      order_t: "Order {w} now", order_r: "Order now", before_t: "Order {w} before {date}", before_r: "Order by {date}",
      left_s: { one: "About {n} day left at this pace.", other: "About {n} days left at this pace." },
      fill_s: "Filling it: {q}.", fill_cost_s: "Filling it: {q} · {cost}.",
      low_t: "Not much water left", low_r: "Low water", full_t: "The tank is full", full_r: "Full: water the garden", full_s: "The next rain will overflow: a good time to water the garden.",
      pool_low_t: "Top up the pool", pool_low_s: "Below the skimmer the pump sucks air.",
      leak_t: "The pool loses {x} a day", leak_r: "Leak? −{x} a day", leak_s: "That is more than evaporation: check for a leak.", evap_s: "Down {x} a day: evaporation.",
      add_t: "+{q} refilled", rain_t: "+{q} from the rain", pool_add_t: "+{q} added", yday: "Yesterday",
      pace_t: { one: "Enough for about {n} day", other: "Enough for about {n} days" }, pace_r: { one: "About {n} day left", other: "About {n} days left" },
      use_s: "It uses about {q} a day.",
      stable_t: "Steady these days", stable_r: "Steady", stable_s: "It has hardly gone down: no hurry.",
      learn_t: "Learning the pace", learn_r: "Learning the pace", learn_s: "With one more day of history it will tell how long it lasts.",
      strip: "Level, last {n} days",
      need_t: "How deep is the tank?", need_s: "The sensor reads {v} now. In the editor, write the distance it reads when the tank is empty.",
      none_t: "Choose a tank sensor", none_s: "Pick its level sensor in the editor: in %, litres, kilos, or the distance a level sensor measures.", not_found: "Entity not found: {id}",
      l_entity: "Level sensor (%, litres, kilos or distance)", l_kind: "What it holds",
      o_water: "Water", o_rain: "Rainwater", o_fuel: "Heating oil or diesel", o_gas: "Gas (propane)", o_pellets: "Pellets", o_pool: "Pool",
      l_capacity: "Capacity", h_capacity: "In {u}, when full. With it you see what is left and what filling it costs.",
      l_empty_distance: "Distance when empty", h_empty_distance: "It reads {v} now.", l_full_distance: "Distance when full", h_full_distance: "Usually 20–30 cm: level sensors cannot measure right below them.",
      l_low: "Warn below (%)", l_price: "Price per {u}", l_order_days: "Days the supplier takes",
      card_desc: "Tanks of water, rainwater, heating oil, gas or pellets and pools: the level as a liquid, the days left, refills and rain, and when to order.",
    },
    es: {
      t_water: "Depósito de agua", t_rain: "Agua de lluvia", t_fuel: "Gasóleo", t_gas: "Depósito de gas", t_pellets: "Pellets", t_pool: "Piscina",
      w_fuel: "gasóleo", w_gas: "gas", w_pellets: "pellets",
      of: "{q} de {cap}", days: { one: "≈ {n} día", other: "≈ {n} días" },
      order_t: "Pide {w} ya", order_r: "Pide ya", before_t: "Pide {w} antes del {date}", before_r: "Pide antes del {date}",
      left_s: { one: "Queda para un día al ritmo de ahora.", other: "Quedan unos {n} días al ritmo de ahora." },
      fill_s: "Llenarlo: {q}.", fill_cost_s: "Llenarlo: {q} · {cost}.",
      low_t: "Queda poca agua", low_r: "Poca agua", full_t: "El depósito está lleno", full_r: "Lleno: riega", full_s: "La próxima lluvia rebosará: buen momento para regar.",
      pool_low_t: "Rellena la piscina", pool_low_s: "Por debajo del skimmer la bomba aspira aire.",
      leak_t: "La piscina pierde {x} al día", leak_r: "¿Fuga? −{x} al día", leak_s: "Es más de lo que se evapora: revisa si hay una fuga.", evap_s: "Baja {x} al día: evaporación.",
      add_t: "+{q} rellenado", rain_t: "+{q} de la lluvia", pool_add_t: "+{q} añadido", yday: "Ayer",
      pace_t: { one: "Hay para un día", other: "Hay para unos {n} días" }, pace_r: { one: "Para un día", other: "Para unos {n} días" },
      use_s: "Gasta unos {q} al día.",
      stable_t: "Estable estos días", stable_r: "Estable", stable_s: "Casi no ha bajado: no hay prisa.",
      learn_t: "Aprendiendo el ritmo", learn_r: "Aprendiendo el ritmo", learn_s: "Con un día más de historial te dirá cuánto dura.",
      strip: "Nivel, últimos {n} días",
      need_t: "¿Qué profundidad tiene?", need_s: "El sensor mide {v} ahora. En el editor, escribe la distancia que mide con el depósito vacío.",
      none_t: "Elige el sensor del depósito", none_s: "Elige en el editor su sensor de nivel: en %, litros, kilos o la distancia que mide un sensor de nivel.", not_found: "No se encuentra la entidad: {id}",
      l_entity: "Sensor de nivel (%, litros, kilos o distancia)", l_kind: "Qué contiene",
      o_water: "Agua", o_rain: "Agua de lluvia", o_fuel: "Gasóleo", o_gas: "Gas (propano)", o_pellets: "Pellets", o_pool: "Piscina",
      l_capacity: "Capacidad", h_capacity: "En {u}, lleno. Con ella ves lo que queda y cuánto cuesta llenarlo.",
      l_empty_distance: "Distancia con el depósito vacío", h_empty_distance: "Ahora mide {v}.", l_full_distance: "Distancia con el depósito lleno", h_full_distance: "Suele ser de 20 a 30 cm: los sensores de nivel no miden justo debajo.",
      l_low: "Avisar por debajo de (%)", l_price: "Precio por {u}", l_order_days: "Días que tarda el proveedor",
      card_desc: "Depósitos de agua, lluvia, gasóleo, gas o pellets y piscinas: el nivel como un líquido, los días que quedan, rellenados y lluvia, y cuándo pedir.",
    },
    ca: {
      t_water: "Dipòsit d'aigua", t_rain: "Aigua de pluja", t_fuel: "Gasoil", t_gas: "Dipòsit de gas", t_pellets: "Pèl·lets", t_pool: "Piscina",
      w_fuel: "gasoil", w_gas: "gas", w_pellets: "pèl·lets",
      of: "{q} de {cap}", days: { one: "≈ {n} dia", other: "≈ {n} dies" },
      order_t: "Demana {w} ja", order_r: "Demana ja", before_t: "Demana {w} abans del {date}", before_r: "Demana abans del {date}",
      left_s: { one: "En queda per a un dia al ritme d'ara.", other: "En queden uns {n} dies al ritme d'ara." },
      fill_s: "Omplir-lo: {q}.", fill_cost_s: "Omplir-lo: {q} · {cost}.",
      low_t: "Queda poca aigua", low_r: "Poca aigua", full_t: "El dipòsit és ple", full_r: "Ple: rega", full_s: "La pròxima pluja vessarà: bon moment per regar.",
      pool_low_t: "Omple la piscina", pool_low_s: "Per sota de l'skimmer la bomba aspira aire.",
      leak_t: "La piscina perd {x} al dia", leak_r: "Fuita? −{x} al dia", leak_s: "És més del que s'evapora: revisa si hi ha una fuita.", evap_s: "Baixa {x} al dia: evaporació.",
      add_t: "+{q} omplert", rain_t: "+{q} de la pluja", pool_add_t: "+{q} afegit", yday: "Ahir",
      pace_t: { one: "N'hi ha per a un dia", other: "N'hi ha per a uns {n} dies" }, pace_r: { one: "Per a un dia", other: "Per a uns {n} dies" },
      use_s: "En gasta uns {q} al dia.",
      stable_t: "Estable aquests dies", stable_r: "Estable", stable_s: "Gairebé no ha baixat: no hi ha pressa.",
      learn_t: "Aprenent el ritme", learn_r: "Aprenent el ritme", learn_s: "Amb un dia més d'historial et dirà quant dura.",
      strip: "Nivell, últims {n} dies",
      need_t: "Quina fondària té?", need_s: "El sensor mesura {v} ara. A l'editor, escriu la distància que mesura amb el dipòsit buit.",
      none_t: "Tria el sensor del dipòsit", none_s: "Tria a l'editor el seu sensor de nivell: en %, litres, quilos o la distància que mesura un sensor de nivell.", not_found: "No es troba l'entitat: {id}",
      l_entity: "Sensor de nivell (%, litres, quilos o distància)", l_kind: "Què conté",
      o_water: "Aigua", o_rain: "Aigua de pluja", o_fuel: "Gasoil", o_gas: "Gas (propà)", o_pellets: "Pèl·lets", o_pool: "Piscina",
      l_capacity: "Capacitat", h_capacity: "En {u}, ple. Amb ella veus el que queda i quant costa omplir-lo.",
      l_empty_distance: "Distància amb el dipòsit buit", h_empty_distance: "Ara mesura {v}.", l_full_distance: "Distància amb el dipòsit ple", h_full_distance: "Sol ser de 20 a 30 cm: els sensors de nivell no mesuren just a sota.",
      l_low: "Avisa per sota de (%)", l_price: "Preu per {u}", l_order_days: "Dies que triga el proveïdor",
      card_desc: "Dipòsits d'aigua, pluja, gasoil, gas o pèl·lets i piscines: el nivell com un líquid, els dies que queden, omplerts i pluja, i quan demanar.",
    },
    de: {
      t_water: "Wassertank", t_rain: "Regenwasser", t_fuel: "Heizöl", t_gas: "Gastank", t_pellets: "Pellets", t_pool: "Pool",
      w_fuel: "Heizöl", w_gas: "Gas", w_pellets: "Pellets",
      of: "{q} von {cap}", days: { one: "≈ {n} Tag", other: "≈ {n} Tage" },
      order_t: "Jetzt {w} bestellen", order_r: "Jetzt bestellen", before_t: "{w} bis {date} bestellen", before_r: "Bis {date} bestellen",
      left_s: { one: "Noch etwa {n} Tag bei diesem Verbrauch.", other: "Noch etwa {n} Tage bei diesem Verbrauch." },
      fill_s: "Auffüllen: {q}.", fill_cost_s: "Auffüllen: {q} · {cost}.",
      low_t: "Nur noch wenig Wasser", low_r: "Wenig Wasser", full_t: "Der Tank ist voll", full_r: "Voll: jetzt gießen", full_s: "Der nächste Regen läuft über: gut zum Gießen.",
      pool_low_t: "Pool auffüllen", pool_low_s: "Unter dem Skimmer saugt die Pumpe Luft.",
      leak_t: "Der Pool verliert {x} am Tag", leak_r: "Leck? −{x} am Tag", leak_s: "Mehr als die Verdunstung: auf ein Leck prüfen.", evap_s: "Sinkt {x} am Tag: Verdunstung.",
      add_t: "+{q} aufgefüllt", rain_t: "+{q} vom Regen", pool_add_t: "+{q} nachgefüllt", yday: "Gestern",
      pace_t: { one: "Reicht etwa {n} Tag", other: "Reicht etwa {n} Tage" }, pace_r: { one: "Noch etwa {n} Tag", other: "Noch etwa {n} Tage" },
      use_s: "Verbrauch etwa {q} am Tag.",
      stable_t: "Stabil in letzter Zeit", stable_r: "Stabil", stable_s: "Kaum gesunken: keine Eile.",
      learn_t: "Lernt den Verbrauch", learn_r: "Lernt den Verbrauch", learn_s: "Mit einem Tag mehr Verlauf sagt sie, wie lange es reicht.",
      strip: "Füllstand, letzte {n} Tage",
      need_t: "Wie tief ist der Tank?", need_s: "Der Sensor misst jetzt {v}. Trage im Editor den Abstand bei leerem Tank ein.",
      none_t: "Wähle einen Tanksensor", none_s: "Wähle im Editor den Füllstandssensor: in %, Litern, Kilo oder den Abstand eines Füllstandssensors.", not_found: "Entität nicht gefunden: {id}",
      l_entity: "Füllstandssensor (%, Liter, Kilo oder Abstand)", l_kind: "Was er enthält",
      o_water: "Wasser", o_rain: "Regenwasser", o_fuel: "Heizöl oder Diesel", o_gas: "Gas (Propan)", o_pellets: "Pellets", o_pool: "Pool",
      l_capacity: "Fassungsvermögen", h_capacity: "In {u}, voll. Damit siehst du, was übrig ist und was das Auffüllen kostet.",
      l_empty_distance: "Abstand bei leerem Tank", h_empty_distance: "Er misst jetzt {v}.", l_full_distance: "Abstand bei vollem Tank", h_full_distance: "Meist 20–30 cm: Füllstandssensoren messen nicht direkt unter sich.",
      l_low: "Warnen unter (%)", l_price: "Preis pro {u}", l_order_days: "Lieferzeit in Tagen",
      card_desc: "Tanks für Wasser, Regenwasser, Heizöl, Gas oder Pellets und Pools: der Füllstand als Flüssigkeit, die restlichen Tage, Auffüllen und Regen, und wann bestellen.",
    },
    nl: {
      t_water: "Watertank", t_rain: "Regenwater", t_fuel: "Stookolie", t_gas: "Gastank", t_pellets: "Pellets", t_pool: "Zwembad",
      w_fuel: "stookolie", w_gas: "gas", w_pellets: "pellets",
      of: "{q} van {cap}", days: { one: "≈ {n} dag", other: "≈ {n} dagen" },
      order_t: "Bestel nu {w}", order_r: "Bestel nu", before_t: "Bestel {w} vóór {date}", before_r: "Bestel vóór {date}",
      left_s: { one: "Nog ongeveer {n} dag in dit tempo.", other: "Nog ongeveer {n} dagen in dit tempo." },
      fill_s: "Bijvullen: {q}.", fill_cost_s: "Bijvullen: {q} · {cost}.",
      low_t: "Nog maar weinig water", low_r: "Weinig water", full_t: "De tank is vol", full_r: "Vol: geef water", full_s: "De volgende regen loopt over: een goed moment om de tuin water te geven.",
      pool_low_t: "Vul het zwembad bij", pool_low_s: "Onder de skimmer zuigt de pomp lucht.",
      leak_t: "Het zwembad verliest {x} per dag", leak_r: "Lek? −{x} per dag", leak_s: "Meer dan verdamping: controleer of er een lek is.", evap_s: "Zakt {x} per dag: verdamping.",
      add_t: "+{q} bijgevuld", rain_t: "+{q} van de regen", pool_add_t: "+{q} bijgevuld", yday: "Gisteren",
      pace_t: { one: "Genoeg voor ongeveer {n} dag", other: "Genoeg voor ongeveer {n} dagen" }, pace_r: { one: "Nog ongeveer {n} dag", other: "Nog ongeveer {n} dagen" },
      use_s: "Verbruikt ongeveer {q} per dag.",
      stable_t: "Stabiel de laatste dagen", stable_r: "Stabiel", stable_s: "Nauwelijks gezakt: geen haast.",
      learn_t: "Leert het verbruik", learn_r: "Leert het verbruik", learn_s: "Met nog een dag geschiedenis zegt ze hoe lang het duurt.",
      strip: "Niveau, laatste {n} dagen",
      need_t: "Hoe diep is de tank?", need_s: "De sensor meet nu {v}. Vul in de editor de afstand bij een lege tank in.",
      none_t: "Kies een tanksensor", none_s: "Kies in de editor de niveausensor: in %, liters, kilo of de afstand die een niveausensor meet.", not_found: "Entiteit niet gevonden: {id}",
      l_entity: "Niveausensor (%, liters, kilo of afstand)", l_kind: "Wat erin zit",
      o_water: "Water", o_rain: "Regenwater", o_fuel: "Stookolie of diesel", o_gas: "Gas (propaan)", o_pellets: "Pellets", o_pool: "Zwembad",
      l_capacity: "Inhoud", h_capacity: "In {u}, vol. Dan zie je wat er over is en wat bijvullen kost.",
      l_empty_distance: "Afstand bij lege tank", h_empty_distance: "Hij meet nu {v}.", l_full_distance: "Afstand bij volle tank", h_full_distance: "Meestal 20–30 cm: niveausensoren meten niet vlak onder zich.",
      l_low: "Waarschuwen onder (%)", l_price: "Prijs per {u}", l_order_days: "Levertijd in dagen",
      card_desc: "Tanks met water, regenwater, stookolie, gas of pellets en zwembaden: het niveau als vloeistof, de resterende dagen, bijvullen en regen, en wanneer bestellen.",
    },
    "zh-Hans": {
      t_water: "水箱", t_rain: "雨水", t_fuel: "取暖油", t_gas: "燃气罐", t_pellets: "颗粒燃料", t_pool: "泳池",
      w_fuel: "取暖油", w_gas: "燃气", w_pellets: "颗粒燃料",
      of: "{q} / {cap}", days: { one: "≈ {n} 天", other: "≈ {n} 天" },
      order_t: "现在订购{w}", order_r: "现在订购", before_t: "在 {date} 前订购{w}", before_r: "{date} 前订购",
      left_s: { one: "按现在的用量还能用约 {n} 天。", other: "按现在的用量还能用约 {n} 天。" },
      fill_s: "加满：{q}。", fill_cost_s: "加满：{q} · {cost}。",
      low_t: "水不多了", low_r: "水量低", full_t: "水箱已满", full_r: "已满：浇浇花园", full_s: "下一场雨会溢出：正好浇浇花园。",
      pool_low_t: "给泳池补水", pool_low_s: "水位低于撇渣器时，水泵会吸入空气。",
      leak_t: "泳池每天下降 {x}", leak_r: "漏水？每天 −{x}", leak_s: "超过蒸发量：检查是否漏水。", evap_s: "每天下降 {x}：蒸发。",
      add_t: "已加注 +{q}", rain_t: "雨水 +{q}", pool_add_t: "已补水 +{q}", yday: "昨天",
      pace_t: { one: "还够用约 {n} 天", other: "还够用约 {n} 天" }, pace_r: { one: "约剩 {n} 天", other: "约剩 {n} 天" },
      use_s: "每天约用 {q}。",
      stable_t: "这几天很稳定", stable_r: "稳定", stable_s: "几乎没有下降：不着急。",
      learn_t: "正在了解用量", learn_r: "正在了解用量", learn_s: "再有一天的历史就能告诉你能用多久。",
      strip: "液位，过去 {n} 天",
      need_t: "罐有多深？", need_s: "传感器现在读数为 {v}。请在编辑器中填写罐空时的距离。",
      none_t: "选择罐的传感器", none_s: "在编辑器中选择液位传感器：百分比、升、千克，或液位传感器测得的距离。", not_found: "找不到实体：{id}",
      l_entity: "液位传感器（%、升、千克或距离）", l_kind: "装的是什么",
      o_water: "水", o_rain: "雨水", o_fuel: "取暖油或柴油", o_gas: "燃气（丙烷）", o_pellets: "颗粒燃料", o_pool: "泳池",
      l_capacity: "容量", h_capacity: "满时的{u}。填写后可以看到剩余量和加满的费用。",
      l_empty_distance: "罐空时的距离", h_empty_distance: "现在读数为 {v}。", l_full_distance: "罐满时的距离", h_full_distance: "通常为 20–30 厘米：液位传感器无法测量正下方。",
      l_low: "低于此值时提醒 (%)", l_price: "每{u}价格", l_order_days: "供应商送货天数",
      card_desc: "水箱、雨水、取暖油、燃气或颗粒燃料罐以及泳池：液体般的液位、剩余天数、加注与雨水，以及何时订购。",
    },
  };

  /* The fullscreen view's texts. */
  const SHT = {
    en: {
      k_use: "It uses about <b>{q} a day</b>", k_left: ", enough for <b>{n} days</b> at that pace.", k_dot: ".", k_still: "Its level has hardly changed in {r}.",
      k_rain: { one: " The rain filled it once: <b>+{q}</b>.", other: " The rain filled it {n} times: <b>+{q}</b> in all." },
      k_fill: { one: " It was refilled once: <b>+{q}</b>.", other: " It was refilled {n} times: <b>+{q}</b> in all." },
      k_empty: " At this pace it will be empty around <b>{date}</b>.", k_evap: "It loses about <b>{q} a day</b> to evaporation and splashing.",
      k_level: "Level", k_used: "Used each day", k_usedw: "Used each week", k_ins: "Rain that came in", k_refills: "Refills", k_sum: "Summary",
      k_s_now: "Now", k_s_use: "A day", k_s_left: "Days left", k_s_in: "Came in", k_s_lo: "Lowest", k_s_hi: "Highest", k_low: "Low",
    },
    es: {
      k_use: "Gasta unos <b>{q} al día</b>", k_left: ", y le quedan <b>{n} días</b> a ese ritmo.", k_dot: ".", k_still: "Su nivel casi no ha cambiado en {r}.",
      k_rain: { one: " La lluvia lo llenó una vez: <b>+{q}</b>.", other: " La lluvia lo llenó {n} veces: <b>+{q}</b> en total." },
      k_fill: { one: " Se rellenó una vez: <b>+{q}</b>.", other: " Se rellenó {n} veces: <b>+{q}</b> en total." },
      k_empty: " A este ritmo se vaciará hacia el <b>{date}</b>.", k_evap: "Pierde unos <b>{q} al día</b> por evaporación y salpicaduras.",
      k_level: "Nivel", k_used: "Gasto de cada día", k_usedw: "Gasto de cada semana", k_ins: "La lluvia que ha entrado", k_refills: "Rellenados", k_sum: "Resumen",
      k_s_now: "Ahora", k_s_use: "Al día", k_s_left: "Días que quedan", k_s_in: "Ha entrado", k_s_lo: "El más bajo", k_s_hi: "El más alto", k_low: "Bajo",
    },
    ca: {
      k_use: "Gasta uns <b>{q} al dia</b>", k_left: ", i li queden <b>{n} dies</b> a aquest ritme.", k_dot: ".", k_still: "El seu nivell gairebé no ha canviat en {r}.",
      k_rain: { one: " La pluja el va omplir una vegada: <b>+{q}</b>.", other: " La pluja el va omplir {n} vegades: <b>+{q}</b> en total." },
      k_fill: { one: " Es va omplir una vegada: <b>+{q}</b>.", other: " Es va omplir {n} vegades: <b>+{q}</b> en total." },
      k_empty: " A aquest ritme es buidarà cap al <b>{date}</b>.", k_evap: "Perd uns <b>{q} al dia</b> per evaporació i esquitxades.",
      k_level: "Nivell", k_used: "Consum de cada dia", k_usedw: "Consum de cada setmana", k_ins: "La pluja que ha entrat", k_refills: "Omplerts", k_sum: "Resum",
      k_s_now: "Ara", k_s_use: "Al dia", k_s_left: "Dies que queden", k_s_in: "Ha entrat", k_s_lo: "El més baix", k_s_hi: "El més alt", k_low: "Baix",
    },
    de: {
      k_use: "Er verbraucht etwa <b>{q} am Tag</b>", k_left: " und reicht in diesem Tempo noch <b>{n} Tage</b>.", k_dot: ".", k_still: "Sein Stand hat sich in {r} kaum verändert.",
      k_rain: { one: " Der Regen hat ihn einmal gefüllt: <b>+{q}</b>.", other: " Der Regen hat ihn {n}-mal gefüllt: <b>+{q}</b> insgesamt." },
      k_fill: { one: " Er wurde einmal befüllt: <b>+{q}</b>.", other: " Er wurde {n}-mal befüllt: <b>+{q}</b> insgesamt." },
      k_empty: " In diesem Tempo ist er um den <b>{date}</b> leer.", k_evap: "Er verliert etwa <b>{q} am Tag</b> durch Verdunstung und Spritzer.",
      k_level: "Füllstand", k_used: "Verbrauch pro Tag", k_usedw: "Verbrauch pro Woche", k_ins: "Regen, der hereinkam", k_refills: "Befüllungen", k_sum: "Übersicht",
      k_s_now: "Jetzt", k_s_use: "Pro Tag", k_s_left: "Tage übrig", k_s_in: "Hereingekommen", k_s_lo: "Tiefster", k_s_hi: "Höchster", k_low: "Niedrig",
    },
    nl: {
      k_use: "Hij verbruikt zo'n <b>{q} per dag</b>", k_left: " en is in dat tempo goed voor nog <b>{n} dagen</b>.", k_dot: ".", k_still: "Het niveau is in {r} nauwelijks veranderd.",
      k_rain: { one: " De regen vulde hem één keer: <b>+{q}</b>.", other: " De regen vulde hem {n} keer: <b>+{q}</b> in totaal." },
      k_fill: { one: " Hij is één keer bijgevuld: <b>+{q}</b>.", other: " Hij is {n} keer bijgevuld: <b>+{q}</b> in totaal." },
      k_empty: " In dit tempo is hij rond <b>{date}</b> leeg.", k_evap: "Hij verliest zo'n <b>{q} per dag</b> door verdamping en spatten.",
      k_level: "Niveau", k_used: "Verbruik per dag", k_usedw: "Verbruik per week", k_ins: "Regen die binnenkwam", k_refills: "Bijvullingen", k_sum: "Overzicht",
      k_s_now: "Nu", k_s_use: "Per dag", k_s_left: "Dagen over", k_s_in: "Binnengekomen", k_s_lo: "Laagste", k_s_hi: "Hoogste", k_low: "Laag",
    },
    "zh-Hans": {
      k_use: "每天约用 <b>{q}</b>", k_left: "，按这个速度还能用 <b>{n} 天</b>。", k_dot: "。", k_still: "{r}内液位几乎没有变化。",
      k_rain: "雨水为它补充了 {n} 次：共 <b>+{q}</b>。", k_fill: "共补充了 {n} 次：<b>+{q}</b>。",
      k_empty: "按这个速度，大约在 <b>{date}</b> 用完。", k_evap: "每天因蒸发和溅出损失约 <b>{q}</b>。",
      k_level: "液位", k_used: "每天用量", k_usedw: "每周用量", k_ins: "流入的雨水", k_refills: "补充记录", k_sum: "概览",
      k_s_now: "现在", k_s_use: "每天", k_s_left: "剩余天数", k_s_in: "流入", k_s_lo: "最低", k_s_hi: "最高", k_low: "偏低",
    },
  };
  for (const l in SHT) Object.assign(I18N[l], SHT[l]);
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

  /* What a tank holds: as configured, from its name, or pellets when it weighs. */
  function kindOf(h, c) {
    if (KINDS.includes(c.kind)) return c.kind;
    const st = h?.states?.[c.entity], txt = `${c.entity} ${st?.attributes?.friendly_name || ""} ${c.name || ""}`;
    const k = KIND_RE.find(([, re]) => re.test(txt));
    if (k) return k[0];
    return /^(kg|t|lb)$/.test(st?.attributes?.unit_of_measurement || "") ? "pellets" : "water";
  }

  /*
   * The shapes: the inside of each tank (where the contents go), its outline, and the details.
   * Inside boxes are [x, top, width, bottom] in a 100 × 116 drawing.
   */
  const SHAPE = {
    water: { box: [22, 20, 56, 104], body: "M22 26q0-8 8-8h40q8 0 8 8v72q0 8-8 8H30q-8 0-8-8z", extra: ["M22 46h56M22 78h56", "M40 18v-6h20v6"] },
    rain: { box: [24, 40, 52, 104], body: "M24 46q0-8 8-8h36q8 0 8 8v52q0 8-8 8H32q-8 0-8-8z", extra: ["M24 72h52", "M68 38V24h14"], cloud: true },
    fuel: { box: [16, 26, 68, 100], body: "M16 34q0-10 10-10h48q10 0 10 10v58q0 10-10 10H26q-10 0-10-10z", extra: ["M28 24v-8h12v8", "M64 24v-5h8v5", "M24 102v8M76 102v8"] },
    gas: { box: [26, 26, 48, 104], body: "M26 46q0-22 24-22t24 22v38q0 22-24 22t-24-22z", extra: ["M38 24V12h24v12", "M44 12V6h12v6"] },
    pellets: { box: [22, 14, 56, 94], body: "M22 18q0-6 6-6h44q6 0 6 6v52L56 96H44L22 70z", extra: ["M22 70h56", "M28 80l-6 28M72 80l6 28"], grains: true },
    pool: { box: [10, 46, 80, 98], body: "M10 44v48q0 8 8 8h64q8 0 8-8V44", extra: ["M2 44h96", "M74 36v34M82 36v34M74 46h8M74 58h8"], open: true },
  };

  /* The drawing: the tank, its contents behind a clip, the low mark and, for rain, a cloud. */
  function art(kind, uid) {
    const S = SHAPE[kind], [x, top, w, bot] = S.box;
    const s = sv("svg", { viewBox: "0 0 100 116", "aria-hidden": "true", class: `art k-${kind}` });
    const defs = sv("defs", {}, s), cp = sv("clipPath", { id: `tk${uid}` }, defs);
    sv("path", { d: S.open ? `M${x} ${top - 4}h${w}V${bot - 6}q0 8-8 8H${x + 8}q-8 0-8-8z` : S.body }, cp);
    if (S.grains) {
      const p = sv("pattern", { id: `gr${uid}`, width: 9, height: 7, patternUnits: "userSpaceOnUse" }, defs);
      sv("rect", { width: 9, height: 7, class: "gb" }, p);
      sv("ellipse", { cx: 3, cy: 2.5, rx: 2.4, ry: 1.3, class: "gn" }, p);
      sv("ellipse", { cx: 7.5, cy: 5.8, rx: 2.4, ry: 1.3, class: "gn", transform: "rotate(30 7.5 5.8)" }, p);
    }
    if (!S.open) sv("path", { d: S.body, class: "wall" }, s);
    const g = sv("g", { "clip-path": `url(#tk${uid})` }, s);
    const liq = sv("g", { class: "liq" }, g);
    // The surface: a wide wave that only drifts while the level changes; pellets pile up instead.
    sv("path", { d: S.grains ? "M-10 3q30-6 60-6t60 6V130H-10z" : "M-100 2q12.5-5 25 0t25 0 25 0 25 0 25 0 25 0 25 0 25 0V130H-100z", class: S.grains ? "sf gr" : "sf", ...(S.grains ? { style: `fill:url(#gr${uid})` } : {}) }, liq);
    if (!S.grains) for (let i = 0; i < 5; i++) sv("circle", { cx: x + 8 + ((i * 11.3) % (w - 16)), cy: 16 + i * 4, r: 1.3 + (i % 2) * 0.6, class: "bb", style: `animation-delay:${(i * 0.37).toFixed(2)}s` }, liq);
    sv("path", { d: `M${x} 0h${w}`, class: "lowl" }, g);
    if (S.open) sv("path", { d: S.body, class: "wall open" }, s);
    for (const d of S.extra) sv("path", { d, class: "det" }, s);
    // A gauge on the side: quarter marks.
    if (!S.open) for (const f of [0.25, 0.5, 0.75]) { const y = bot - (bot - top) * f; sv("path", { d: `M${x + w - 7} ${y.toFixed(1)}h5`, class: "tick" }, s); }
    if (S.cloud) {
      sv("path", { d: "M14 26a7 7 0 0 1 1-14 10 10 0 0 1 19-2 8 8 0 0 1 4 16z", class: "cloud" }, s);
      for (const [dx, dl] of [[18, 0], [25, 0.4], [32, 0.8]]) sv("path", { d: `M${dx} 30v5`, class: "rd", style: `animation-delay:${dl}s` }, s);
    }
    return { svg: s, liq, low: s.querySelector(".lowl"), box: S.box };
  }

  const CSS = `
:host{display:block}
[hidden]{display:none!important}
ha-card{display:block;position:relative;overflow:hidden;isolation:isolate;border-radius:var(--ha-card-border-radius,12px);border:1px solid rgba(255,255,255,.07);box-shadow:var(--ha-card-box-shadow,none);color:#fff;height:100%;box-sizing:border-box;container-type:inline-size;font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased;--rgb:${RGB.water};--liq:var(--rgb);--acc:rgb(var(--rgb));--ln:rgba(255,255,255,.22)}
.low{--rgb:${LOW}}.empty{--rgb:${EMPTY}}
.bg{position:absolute;inset:0;background:linear-gradient(155deg,#1e212b 0%,#111318 100%);z-index:-2}
.glow{position:absolute;inset:-30% -10% auto -20%;height:220px;background:radial-gradient(55% 60% at 18% 40%,rgba(var(--rgb),.6),transparent 70%);opacity:.14;z-index:-1;pointer-events:none;transition:opacity .6s}
.in{padding:14px 14px 12px}
.row{display:flex;gap:14px;align-items:center}
.art{width:92px;height:106px;flex:none;overflow:visible}
.wall{fill:rgba(255,255,255,.05);stroke:var(--ln);stroke-width:2.4}
.wall.open{fill:none;stroke-width:3}
.det,.tick{fill:none;stroke:var(--ln);stroke-width:2.2;stroke-linecap:round}
.tick{stroke-width:1.4}
.liq{transition:transform 1.4s cubic-bezier(.3,.7,.3,1)}
.sf{fill:rgba(var(--liq),.85)}
.gb{fill:rgb(var(--liq))}.gn{fill:rgba(255,236,200,.4)}
.bb{fill:rgba(255,255,255,.55);opacity:0}
.lowl{stroke:rgba(${EMPTY},.9);stroke-width:1.4;stroke-dasharray:3 3;opacity:.0;transition:opacity .4s}
.low .lowl,.empty .lowl{opacity:1}
.cloud{fill:#cbd5e1;opacity:.85}
.rd{stroke:rgb(${RGB.rain});stroke-width:2;stroke-linecap:round;opacity:0}
.fill .sf:not(.gr){animation:wave 1.6s linear infinite}
.fill .bb{animation:rise 1.8s ease-in infinite}
.fill .rd{animation:drop 1.2s ease-in infinite}
.drain .sf:not(.gr){animation:wave 3.2s linear infinite reverse}
@keyframes wave{to{transform:translateX(25px)}}
@keyframes rise{0%{opacity:0;transform:translateY(60px)}30%{opacity:.9}100%{opacity:0;transform:translateY(0)}}
@keyframes drop{0%{opacity:0;transform:translateY(-4px)}30%{opacity:1}100%{opacity:0;transform:translateY(8px)}}
.info{flex:1;min-width:0}
.hd{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.tt{font-size:15px;font-weight:600;line-height:1.25;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.chip{font-size:11.5px;font-weight:600;padding:3px 9px;border-radius:999px;background:rgba(var(--rgb),.18);color:var(--acc);white-space:nowrap}
.big{font-size:34px;font-weight:700;letter-spacing:-.02em;line-height:1.05;margin-top:8px}
.big small{font-size:14px;font-weight:600;opacity:.7;margin-left:4px;letter-spacing:0}
.s-none .big{font-size:22px}
.sm{font-size:12.5px;line-height:1.35;margin-top:3px;opacity:.75}
.strip{display:block;width:100%;height:34px;margin-top:12px;overflow:visible}
.strip .a{fill:rgba(var(--liq),.22)}.strip .l{fill:none;stroke:rgb(var(--liq));stroke-width:1.6;vector-effect:non-scaling-stroke;stroke-linejoin:round}
.strip .lw{stroke:rgba(${EMPTY},.7);stroke-width:1;stroke-dasharray:3 3;vector-effect:non-scaling-stroke}
.strip .ad{fill:#fff;stroke:rgb(var(--liq));stroke-width:1.5;vector-effect:non-scaling-stroke}
.sl{display:flex;justify-content:space-between;font-size:11px;opacity:.6;margin-top:3px}
.note{display:flex;gap:10px;align-items:flex-start;margin-top:12px;padding:10px 12px;border-radius:12px;background:rgba(var(--rgb),.12)}
.note.warn{background:rgba(${LOW},.16);color:#fde68a}
.note b{display:block;font-size:13.5px;font-weight:600}
.note span{display:block;font-size:12.5px;opacity:.9;margin-top:2px}
.lt{color:#0f172a;border-color:rgba(15,23,42,.08);--ln:rgba(15,23,42,.28)}
.lt .bg{background:linear-gradient(155deg,#ffffff 0%,#f3f5f9 100%)}
.lt .wall{fill:rgba(15,23,42,.03)}
.lt .chip,.lt .note:not(.warn){color:color-mix(in srgb,rgb(var(--rgb)) 50%,#000)}
.lt .note.warn{color:#78350f}
.lt .strip .ad{fill:#fff}
.paused *{animation-play-state:paused!important}
.still *{animation:none!important;transition:none!important}
@container (max-width:300px){.in{padding:12px 10px 10px}.art{width:70px;height:81px}.row{gap:10px}.big{font-size:28px}}
.adv{display:none;font-size:12.5px;font-weight:600;line-height:1.3;margin-top:3px;color:var(--acc);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.adv.warn{color:rgb(${LOW})}
.lt .adv{color:color-mix(in srgb,rgb(var(--rgb)) 50%,#000)}.lt .adv.warn{color:#9a3412}
${LY.CSS}
.f-row .strip,.f-row .sl,.f-row .note,.f-row .chip,.f-row .sm,.f-compact .strip,.f-compact .sl,.f-compact .note,.f-compact .chip,.f-tile .strip,.f-tile .sl,.f-tile .chip,.f-wide .strip,.f-wide .sl,.f-wide .chip{display:none!important}
.f-row .adv,.f-compact .adv{display:block}
.f-compact .art,.f-tile .art,.f-wide .art{width:64px;height:74px}
.f-compact .big,.f-tile .big,.f-wide .big{font-size:28px;margin-top:4px}
.f-row .row{gap:10px;flex:1;min-width:0}
.f-row .art{width:36px;height:42px}
.f-row .info{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:10px;align-items:center}
.f-row .hd{grid-column:1;grid-row:1}
.f-row .tt{font-size:14px}
.f-row .adv{grid-column:1;grid-row:2;margin-top:1px;font-size:12px}
.f-row .big{grid-column:2;grid-row:1/3;margin:0;font-size:22px}
.f-row .big small{font-size:12px}
.f-tile .note{margin-top:8px;padding:8px 10px}
.f-wide .in{flex-direction:row;align-items:center;gap:14px}
.f-wide .row{flex:1;min-width:0}
.f-wide .note{flex:1;min-width:0;margin:0;align-self:center}
`;

  let UID = 0;

  class TankWowCard extends HTMLElement {
    static getConfigElement() { return document.createElement("tank-wow-editor"); }

    static getStubConfig(h) {
      const ids = Object.keys(h?.states || {}).filter((x) => x.startsWith("sensor."));
      const id = ids.find((x) => h.states[x].attributes?.device_class === "volume_storage") || ids.find((x) => KIND_RE.slice(0, 5).some(([, re]) => re.test(`${x} ${h.states[x].attributes?.friendly_name || ""}`)));
      return { entity: id || "" };
    }

    setConfig(c) {
      this._config = { theme: "auto", kind: "auto", low: 20, ...(c || {}) };
      this._config.animations = WS.anim(this, c || {}); // card > device > home > default
      this._rows = []; this._live = []; this._loaded = null; this._key = null; this._an = null;
      this._build();
      if (this._hass) this._load();
    }

    set hass(h) {
      WS.hass(h);
      const first = !this._hass;
      this._hass = h;
      if (!this._card) return;
      if (first || this._loaded !== this._config.entity) this._load();
      this._push();
      this._update();
    }

    getCardSize() { return LY.ROWS[this._config?.layout] || 4; }
    getGridOptions() { return LY.grid(this._config); }

    connectedCallback() {
      this._io = new IntersectionObserver((en) => { this._visible = en[0].isIntersecting; this._pause(); });
      this._io.observe(this);
      this._onVis = () => this._pause();
      document.addEventListener("visibilitychange", this._onVis);
    }

    disconnectedCallback() {
      this._io?.disconnect();
      document.removeEventListener("visibilitychange", this._onVis);
      clearTimeout(this._mvT);
    }

    _pause() { this._card?.classList.toggle("paused", !this._visible || document.hidden); }
    get _lg() { return WI.lang(this._hass, this._config); }
    _t(k, v) { return T(this._lg, k, v); }
    get _kind() { return kindOf(this._hass, this._config); }

    /*
     * How the sensor reads: "pct" (0–100 %), "dist" (distance from the top, needs the empty
     * distance), or "qty" (litres, m³, kilos…).
     */
    get _mode() {
      const st = this._hass?.states?.[this._config.entity], u = st?.attributes?.unit_of_measurement || "";
      if (u === "%") return "pct";
      if (LEN.test(u) || st?.attributes?.device_class === "distance") return "dist";
      return "qty";
    }

    /* A reading as { p: 0–100 or null, q: quantity or null }. */
    _lvl(v) {
      const c = this._config, cap = num(c.capacity), mode = this._mode;
      if (v === null) return null;
      if (mode === "pct") return { p: clamp(v, 0, 100), q: cap ? (clamp(v, 0, 100) / 100) * cap : null };
      if (mode === "dist") {
        const E = num(c.empty_distance), F = num(c.full_distance) ?? 0;
        if (E === null || E <= F) return null;
        const p = clamp(((E - v) / (E - F)) * 100, 0, 100);
        return { p, q: cap ? (p / 100) * cap : null };
      }
      return { p: cap ? clamp((v / cap) * 100, 0, 100) : null, q: v };
    }

    /* The unit of quantities: the sensor's when it measures them, litres or kilos otherwise. */
    get _qu() {
      const u = this._hass?.states?.[this._config.entity]?.attributes?.unit_of_measurement || "";
      return this._mode === "qty" ? u : this._kind === "pellets" ? "kg" : "L";
    }

    _build() {
      if (!this._card) {
        const root = this.attachShadow({ mode: "open" });
        el("style", null, root, CSS);
        const card = el("ha-card", null, root);
        el("div", "bg", card);
        el("div", "glow", card);
        const inner = el("div", "in", card);
        const row = el("div", "row", inner);
        const pic = el("div", "pic", row);
        const info = el("div", "info", row);
        const hd = el("div", "hd", info);
        const tt = el("div", "tt", hd);
        const chip = el("div", "chip", hd);
        const big = el("div", "big", info);
        const sm = el("div", "sm", info);
        const adv = el("div", "adv", info); // the advice in one line, for the small formats
        const strip = sv("svg", { class: "strip", viewBox: "0 0 300 34", preserveAspectRatio: "none", role: "img" }, inner);
        const sl = el("div", "sl", inner);
        sl.setAttribute("aria-hidden", "true");
        const s0 = el("span", null, sl), s1 = el("span", null, sl);
        const note = el("div", "note", inner);
        note.setAttribute("role", "status");
        const nd = el("div", null, note), nb = el("b", null, nd), ns = el("span", null, nd);
        this._card = card;
        SHV.bind(this, card);
        this._e = { pic, tt, chip, big, sm, adv, strip, sl, s0, s1, note, nb, ns };
        this._visible = true;
      }
    }

    /* The drawing for this kind of tank, made again only when the kind changes. */
    _art(kind) {
      if (this._artKind === kind && this._a) return this._a;
      this._artKind = kind;
      this._a = art(kind, ++UID);
      this._a.first = true;
      this._e.pic.replaceChildren(this._a.svg);
      return this._a;
    }

    /* 30 days of hourly means from the statistics; the raw history when the sensor keeps none. */
    async _load() {
      const h = this._hass, id = this._config.entity;
      this._loaded = id;
      this._rows = [];
      if (!h?.states?.[id]) { this._key = null; this._update(); return; }
      const now = Date.now(), start = new Date(now - SPAN).toISOString(), end = new Date(now).toISOString();
      let rows = [];
      try {
        const r = await h.callWS({ type: "recorder/statistics_during_period", start_time: start, end_time: end, statistic_ids: [id], period: "hour", types: ["mean"] });
        rows = (r?.[id] || []).map((x) => ({ t: (typeof x.start === "number" ? x.start : Date.parse(x.start)) + HR / 2, v: num(x.mean) })).filter((x) => x.v !== null && !isNaN(x.t));
        if (rows.length < 2) {
          const r2 = await h.callWS({ type: "history/history_during_period", start_time: start, end_time: end, entity_ids: [id], minimal_response: true, no_attributes: true, significant_changes_only: false });
          const by = new Map();
          for (const x of r2?.[id] || []) {
            const t = x.lu != null ? x.lu * 1000 : Date.parse(x.last_updated || x.last_changed), v = num(x.s ?? x.state);
            if (isNaN(t) || v === null) continue;
            const k = Math.floor(t / HR), b = by.get(k) || [0, 0];
            b[0] += v; b[1]++; by.set(k, b);
          }
          rows = [...by].map(([k, [s, n]]) => ({ t: k * HR + HR / 2, v: s / n }));
        }
      } catch (e) { /* no history yet: the level alone */ }
      if (this._loaded === id) { this._rows = rows.sort((a, b) => a.t - b.t); this._an = null; this._key = null; this._update(); }
    }

    /* The last hour of live readings: is it filling or emptying right now? */
    _push() {
      const st = this._hass?.states?.[this._config.entity], v = num(st?.state);
      if (v === null) return;
      const t = Date.parse(st.last_updated || st.last_changed) || Date.now(), last = this._live.at(-1);
      if (last && last.t >= t) return;
      this._live.push({ t, v });
      this._live = this._live.filter((x) => x.t >= t - HR);
    }

    _moving(now, ref) {
      const L = this._live.map((x) => ({ t: x.t, l: this._lvl(x.v) })).filter((x) => x.l && x.t >= now - 30 * MIN);
      if (L.length < 2 || now - L.at(-1).t > 15 * MIN) return 0;
      const x = (l) => l.q ?? l.p, d = x(L.at(-1).l) - x(L[0].l);
      return Math.abs(d) >= ref * 0.01 ? Math.sign(d) : 0;
    }

    /*
     * The month: refills and rain (rises of more than 3% within half a day), and the pace of use
     * over the last two weeks, from the averaged ends of the period plus whatever came in.
     */
    _analyse(cur) {
      const P = this._rows.map((r) => { const l = this._lvl(r.v); return l && { t: r.t, x: l.q ?? l.p }; }).filter(Boolean);
      P.push({ t: Date.now(), x: cur });
      const ref = this._xOf100() ?? Math.max(...P.map((p) => p.x), 1);
      const tol = ref * 0.015, adds = [], now = Date.now();
      // A rise lasts while the level keeps going up, an hour or two of rain or a delivery, at most half a day.
      for (let i = 0; i < P.length - 1;) {
        if (P[i + 1].x - P[i].x <= tol / 2) { i++; continue; }
        let j = i;
        while (j + 1 < P.length && P[j + 1].t - P[j].t <= 3 * HR && P[j + 1].t - P[i].t <= 12 * HR && P[j + 1].x - P[j].x > tol / 2) j++;
        const add = P[j].x - P[i].x;
        // Dated in the middle of the rise; one still going on is happening now.
        if (add > Math.max(ref * 0.03, tol * 2)) adds.push({ t: P[j].t, t0: P[i].t, at: j === P.length - 1 ? P[j].t : (P[i].t + P[j].t) / 2, add });
        i = j > i ? j : i + 1;
      }
      // The pace: the level with every rise taken out, fitted to a straight line over two weeks (noise cancels out).
      const W = P.filter((p) => p.t >= now - PACE && !adds.some((e) => p.t > e.t0 && p.t < e.t)).map((p) => ({ d: p.t / DAY, y: p.x - adds.reduce((m, e) => m + (e.t <= p.t ? e.add : 0), 0) }));
      let rate = null;
      if (W.length >= 4 && W.at(-1).d - W[0].d >= 1) {
        const md = W.reduce((m, p) => m + p.d, 0) / W.length, my = W.reduce((m, p) => m + p.y, 0) / W.length;
        const slope = W.reduce((m, p) => m + (p.d - md) * (p.y - my), 0) / W.reduce((m, p) => m + (p.d - md) ** 2, 0);
        rate = Math.max(0, -slope);
      }
      // What was used while it filled came in too.
      if (rate) for (const e of adds) e.add += (rate * (e.t - e.t0)) / DAY;
      return { P, adds, rate, ref };
    }

    /* Full, in the units the card counts in: the capacity, or 100 when it counts in %. */
    _xOf100() {
      const l = this._lvl(this._mode === "dist" ? num(this._config.full_distance) ?? 0 : this._mode === "pct" ? 100 : num(this._config.capacity));
      return l ? l.q ?? l.p : null;
    }

    _update() {
      const h = this._hass;
      if (!h || !this._card) return;
      const c = this._config, st = h.states[c.entity];
      const key = [this._lg, isDark(h, c), c.animations, JSON.stringify(c), st?.state, this._rows.length, this._live.length && this._live.at(-1).t, Math.floor(Date.now() / (10 * MIN))].join("|");
      if (key === this._key) return;
      this._key = key;
      this._render();
    }

    _render() {
      const h = this._hass, c = this._config, card = this._card, E = this._e, fl = WI.fmtLang(h, c), now = Date.now();
      const dark = isDark(h, c), st = h.states[c.entity], kind = this._kind, a = this._art(kind);
      const nf = (v, d) => new Intl.NumberFormat(fl, { maximumFractionDigits: d ?? (Math.abs(v) < 10 ? 1 : 0) }).format(v);
      const qu = this._qu, fq = (q) => `${nf(q)} ${qu}`.trim();
      const v = num(st?.state), lv = this._lvl(v);
      const title = c.name || st?.attributes?.friendly_name || this._t(`t_${kind}`);
      const still = c.animations === false || reduceMotion();
      card.style.setProperty("--liq", kind === "gas" && !dark ? "100,116,139" : RGB[kind]); // pale gas needs ink on white
      const base = ` k-${kind}${dark ? "" : " lt"}${still ? " still" : ""}`;
      const none = (t, s, big = "") => {
        E.tt.textContent = t; E.big.textContent = big; E.sm.textContent = s;
        E.chip.hidden = E.sl.hidden = E.note.hidden = true;
        E.strip.toggleAttribute("hidden", true); // an SVG has no hidden property
        E.adv.textContent = s;
        card.className = `s-none f-${LY.of(c) === "row" ? "row" : "full"}${base}`;
        a.liq.style.transform = `translateY(${a.box[3] + 6}px)`;
      };
      if (!c.entity || !st) return none(this._t(c.entity ? "not_found" : "none_t", { id: c.entity }), c.entity ? "" : this._t("none_s"));
      if (v === null) return none(title, WI.t(null, this._lg, "unavailable"));
      if (!lv) return none(this._t("need_t"), this._t("need_s", { v: `${nf(v)} ${st.attributes?.unit_of_measurement || ""}`.trim() }));

      const x = lv.q ?? lv.p, an = (this._an = this._analyse(x)), ref = an.ref;
      const cap = num(c.capacity), pct = lv.p ?? (x / ref) * 100;
      const low = num(c.low) ?? 20, isLow = pct <= low, empty = pct <= low / 2;
      const days = kind !== "pool" && an.rate && an.rate > ref * 0.002 ? x / an.rate : null; // nobody empties a pool
      const order = ORDER.includes(kind), od = num(c.order_days) ?? 7, w = this._t(`w_${kind}`);
      const last = an.adds.filter((e) => now - e.t <= 2 * DAY).at(-1);

      E.tt.textContent = title;
      E.big.replaceChildren(lv.p !== null ? nf(lv.p, 0) : nf(x));
      el("small", null, E.big, lv.p !== null ? "%" : qu);
      E.sm.textContent = lv.q !== null && cap ? this._t("of", { q: fq(lv.q), cap: fq(cap) }) : lv.q !== null && lv.p !== null ? fq(lv.q) : "";
      E.sm.hidden = !E.sm.textContent;
      E.chip.hidden = days === null;
      if (days !== null) E.chip.textContent = this._t("days", { n: Math.max(1, Math.round(days)) });

      // What to do, the most urgent first.
      const n = days === null ? null : Math.max(1, Math.round(days));
      const left = n === null ? "" : this._t("left_s", { n });
      const toFill = cap && lv.q !== null ? cap - lv.q : null, price = num(c.price);
      const fill = toFill > 0 ? this._t(price ? "fill_cost_s" : "fill_s", { q: fq(toFill), cost: price ? WI.money(toFill * price, fl, WI.currency(h, c)) : "" }) : "";
      const when = (t) => { const d = Math.floor((now - t) / DAY), s = d < 1 ? WI.ago(now - t, this._lg) : d === 1 ? this._t("yday") : WI.ago(now - t, this._lg); return s.charAt(0).toUpperCase() + s.slice(1); };
      let note;
      const lenU = this._mode === "dist" ? st.attributes?.unit_of_measurement : null;
      const perDay = kind === "pool" && lenU && an.rate !== null ? (an.rate / ref) * (num(c.empty_distance) - (num(c.full_distance) ?? 0)) : null;
      if (order && (isLow || (n !== null && n <= od))) note = { warn: true, b: this._t("order_t", { w }), r: this._t("order_r"), s: [left, fill].filter(Boolean).join(" ") };
      else if (kind === "pool" && perDay !== null && perDay > (PER_DAY_LEAK[lenU] ?? Infinity)) note = { warn: true, b: this._t("leak_t", { x: `${nf(perDay)} ${lenU}` }), r: this._t("leak_r", { x: `${nf(perDay)} ${lenU}` }), s: this._t("leak_s") };
      else if (kind === "pool" && isLow) note = { warn: true, b: this._t("pool_low_t"), r: this._t("pool_low_t"), s: this._t("pool_low_s") };
      else if (!order && kind !== "pool" && isLow) note = { warn: true, b: this._t("low_t"), r: this._t("low_r"), s: left };
      else if (last) {
        const k = kind === "rain" ? "rain_t" : kind === "pool" ? "pool_add_t" : "add_t", q = this._mode === "pct" && !cap ? `${nf(last.add, 0)} %` : fq(last.add);
        note = { b: this._t(k, { q }), r: this._t(k, { q }), s: [`${when(last.at)}.`, left].filter(Boolean).join(" ") };
      } else if (kind === "rain" && pct >= 97) note = { b: this._t("full_t"), r: this._t("full_r"), s: this._t("full_s") };
      else if (order && n !== null && n <= od + 21) {
        const date = new Date(now + (n - od) * DAY).toLocaleDateString(fl, { day: "numeric", month: "short" });
        note = { b: this._t("before_t", { w, date }), r: this._t("before_r", { date }), s: [left, fill].filter(Boolean).join(" ") };
      } else if (kind === "pool" && perDay !== null && perDay > 0) note = { b: this._t("stable_t"), r: this._t("stable_r"), s: this._t("evap_s", { x: `${nf(perDay)} ${lenU}` }) };
      else if (n !== null) note = { b: this._t("pace_t", { n }), r: this._t("pace_r", { n }), s: lv.q !== null ? this._t("use_s", { q: fq(an.rate) }) : "" };
      else if (an.rate !== null) note = { b: this._t("stable_t"), r: this._t("stable_r"), s: this._t("stable_s") };
      else note = { b: this._t("learn_t"), r: this._t("learn_r"), s: this._t("learn_s") };
      E.note.hidden = false;
      E.note.classList.toggle("warn", !!note.warn);
      E.nb.textContent = note.b; E.ns.textContent = note.s || ""; E.ns.hidden = !note.s;
      E.adv.textContent = note.r || note.b;
      E.adv.title = E.adv.textContent;
      E.adv.classList.toggle("warn", !!note.warn);

      // The month as a line, with a dot at every refill or rain.
      const M = an.P.filter((p) => p.t >= now - SPAN);
      E.sl.hidden = M.length < 3;
      E.strip.toggleAttribute("hidden", M.length < 3);
      if (M.length >= 3) {
        const t0 = M[0].t, X = (t) => (((t - t0) / Math.max(1, now - t0)) * 300).toFixed(1), Y = (q) => (34 - clamp(q / ref, 0, 1) * 32).toFixed(1);
        const pts = M.map((p) => `${X(p.t)},${Y(p.x)}`).join(" ");
        E.strip.replaceChildren();
        sv("polygon", { points: `0,34 ${pts} 300,34`, class: "a" }, E.strip);
        sv("polyline", { points: pts, class: "l" }, E.strip);
        sv("path", { d: `M0 ${Y((low / 100) * ref)}H300`, class: "lw" }, E.strip);
        for (const e of an.adds) if (e.t >= t0) sv("circle", { cx: X(e.t), cy: Y(M.find((p) => p.t >= e.t)?.x ?? 0), r: 3, class: "ad" }, E.strip);
        const nd = Math.max(1, Math.round((now - t0) / DAY));
        E.strip.setAttribute("aria-label", this._t("strip", { n: nd }));
        E.s0.textContent = WI.ago(now - t0, this._lg);
        E.s1.textContent = WI.t(null, this._lg, "today");
      }

      // The contents: they rise to the level, filling up from empty the first time.
      const [, top, , bot] = a.box, y = bot - ((bot - top) * clamp(pct, 0, 100)) / 100;
      if (a.first && !still) { a.liq.style.transform = `translateY(${bot + 6}px)`; a.liq.getBoundingClientRect(); }
      a.first = false;
      a.liq.style.transform = `translateY(${y.toFixed(1)}px)`;
      a.low.setAttribute("transform", `translate(0 ${(bot - ((bot - top) * low) / 100).toFixed(1)})`);
      const mv = this._moving(now, ref);
      card.className = `${empty ? "empty" : isLow ? "low" : ""} f-${LY.of(c)}${mv > 0 ? " fill" : mv < 0 ? " drain" : ""}${base}`;
      card.style.setProperty("--rgb", empty ? EMPTY : isLow ? LOW : RGB[kind]);
      clearTimeout(this._mvT);
      if (mv) this._mvT = setTimeout(() => { this._key = null; this._update(); }, 15 * MIN); // still when it stops
      this._pause();
      this._sheetView?.refresh();
    }

    /* The fullscreen view: the level now on top; the chosen range's level, use, rain and refills below. */
    _sheet() {
      const h = this._hass, c = this._config, E = this._e, kind = this._kind, st = h.states[c.entity];
      const big = E.big.textContent, m = big.match(/^(.*?)\s*(%|[^\d\s,.]+)$/);
      return {
        name: E.tt.textContent, sub: E.sm.textContent, rgb: this._card.style.getPropertyValue("--rgb") || RGB[kind], light: !isDark(h, c),
        big: m ? m[1] : big, unit: m ? m[2] : "", chips: [!E.chip.hidden && [E.chip.textContent, "c"], !E.note.hidden && [E.nb.textContent, E.note.classList.contains("warn") ? "warn" : ""]],
        ranges: ["7d", "30d", "90d"], range: "30d", entity: st ? c.entity : null, build: (k, t0, t1) => this._sheetBuild(k, t0, t1),
      };
    }

    async _sheetBuild(k, t0, t1) {
      const h = this._hass, c = this._config, lg = this._lg, fl = WI.fmtLang(h, c), t = (x, v) => this._t(x, v), id = c.entity, kind = this._kind;
      const cur = this._lvl(num(h.states[id]?.state));
      if (!cur) return [SHV.empty(lg)];
      let rows = ((await SHV.stat(h, [id], t0, t1, "hour"))[id] || []).map((x) => ({ t: (typeof x.start === "number" ? x.start : Date.parse(x.start)) + HR / 2, v: num(x.mean) })).filter((x) => x.v !== null);
      if (rows.length < 2) rows = (await SHV.hist(h, [id], t0, t1))[id].filter((x) => x.v !== null).map((x) => ({ t: x.t, v: x.v }));
      const keep = this._rows;
      this._rows = rows;
      const A = this._analyse(cur.q ?? cur.p);
      this._rows = keep;
      const qty = cur.q !== null, u = qty ? this._qu : "%", nf = (v, d = 0) => new Intl.NumberFormat(fl, { maximumFractionDigits: d }).format(v);
      const fq = (v) => `${nf(v, Math.abs(v) < 10 ? 1 : 0)} ${u}`;
      const date = (x) => new Date(x).toLocaleDateString(fl, { weekday: "short", day: "numeric", month: "short" });
      const P = A.P.filter((p) => p.t >= t0), adds = A.adds.filter((e) => e.t >= t0), inSum = adds.reduce((m, e) => m + e.add, 0);
      const rain = kind === "rain", pool = kind === "pool", rate = A.rate, x = P.at(-1)?.x ?? (cur.q ?? cur.p);
      let ins;
      if (pool && rate) ins = t("k_evap", { q: fq(rate) });
      else if (rate && rate > A.ref * 0.001) {
        ins = t("k_use", { q: fq(rate) }) + (x / rate < 400 ? t("k_left", { n: Math.round(x / rate) }) : t("k_dot"));
        if (x / rate < 400) ins += t("k_empty", { date: new Date(Date.now() + (x / rate) * DAY).toLocaleDateString(fl, { day: "numeric", month: "long" }) });
      } else ins = t("k_still", { r: SHV.rl(lg, k) });
      if (adds.length) ins += t(rain ? "k_rain" : "k_fill", { n: adds.length, q: fq(inSum) });
      const out = [SHV.ins(ins)];
      if (P.length < 2) return out;
      const low = num(c.low) ?? 20, ref = A.ref, rgb = RGB[kind];
      out.push(SHV.box(t("k_level"), SHV.line({ t0, t1, min: 0, max: ref, series: [{ pts: P.map((p) => [p.t, p.x]), rgb, area: true }], bands: [{ a: 0, b: (ref * low) / 100, rgb: LOW }],
        marks: adds.map((e) => ({ t: e.at, v: P.find((p) => p.t >= e.at)?.x ?? null, rgb, tip: `+${fq(e.add)}` })), fmt: (v) => fq(v), h: 240 }),
        SHV.leg([[`rgb(${rgb})`, t("k_level")], [`rgba(${LOW},.5)`, t("k_low"), "blk"]])));
      // What it used each day (each week over 90 days): the level that went down, what came in added back.
      const step = k === "90d" ? 7 : 1, cats = [];
      for (let a = SHV.day(t0); a < t1; ) {
        const b = SHV.day(a + step * DAY + 2 * HR), q = P.filter((p) => p.t >= a && p.t < b);
        const used = q.length > 1 ? Math.max(0, q[0].x - q.at(-1).x + adds.filter((e) => e.at >= a && e.at < b).reduce((m, e) => m + e.add, 0)) : 0;
        cats.push({ l: k === "7d" ? new Date(a).toLocaleDateString(fl, { weekday: "short" }) : new Date(a).toLocaleDateString(fl, { day: "numeric", month: "numeric" }), v: used, tip: `${date(a)} · ${fq(used)}` });
        a = b;
      }
      out.push(SHV.box(t(step === 1 ? "k_used" : "k_usedw"), SHV.bars({ cats, rgb, fmt: (v) => nf(v, v < 10 ? 1 : 0), avg: rate ? rate * step : 0 })));
      const xs = P.map((p) => p.x), lo = Math.min(...xs), hi = Math.max(...xs);
      out.push(SHV.box(t("k_sum"), SHV.stats([
        { l: t("k_s_now"), v: fq(x), s: qty && cur.p !== null ? `${nf(cur.p)} %` : "" },
        rate ? { l: t("k_s_use"), v: fq(rate) } : null,
        rate && !pool && x / rate < 400 ? { l: t("k_s_left"), v: nf(x / rate), c: x / rate < 14 ? LOW : null } : null,
        adds.length ? { l: t("k_s_in"), v: `+${fq(inSum)}`, c: "74,222,128" } : null,
        { l: t("k_s_lo"), v: fq(lo), s: date(P[xs.indexOf(lo)].t) },
        { l: t("k_s_hi"), v: fq(hi), s: date(P[xs.indexOf(hi)].t) },
      ])));
      if (adds.length) out.push(SHV.box(t(rain ? "k_ins" : "k_refills"), SHV.list(adds.slice().reverse().map((e) => ({ b: date(e.at), s: WI.time(e.at, fl), v: `+${fq(e.add)}`, c: rain ? rgb : "74,222,128" })))));
      return out;
    }
  }

  const ED_DEF = { theme: "auto", language: "auto", kind: "auto", layout: "auto", low: 20 };
  const edSchema = (lg, h, c) => {
    const sel = (o) => ({ select: { mode: "dropdown", options: o.map(([value, label]) => ({ value, label })) } });
    const st = h?.states?.[c.entity], u = st?.attributes?.unit_of_measurement || "";
    const dist = LEN.test(u) || st?.attributes?.device_class === "distance", kind = kindOf(h, c);
    const box = (unit) => ({ number: { min: 0, step: "any", mode: "box", ...(unit ? { unit_of_measurement: unit } : {}) } });
    return [
      { name: "entity", required: true, selector: { entity: { domain: "sensor" } } },
      { type: "grid", name: "", flatten: true, schema: [
        { name: "kind", selector: sel([["auto", T(lg, "o_auto")], ...KINDS.map((k) => [k, T(lg, `o_${k}`)])]) },
        { name: "capacity", selector: box(u && !dist && u !== "%" ? u : kind === "pellets" ? "kg" : "L") },
      ] },
      ...(dist ? [{ type: "grid", name: "", flatten: true, schema: [{ name: "empty_distance", selector: box(u) }, { name: "full_distance", selector: box(u) }] }] : []),
      { type: "grid", name: "", flatten: true, schema: [
        { name: "low", selector: { number: { min: 0, max: 90, step: 5, mode: "box", unit_of_measurement: "%" } } },
        ...(ORDER.includes(kind) ? [{ name: "order_days", selector: { number: { min: 0, max: 60, mode: "box" } } }, { name: "price", selector: box() }] : []),
      ] },
      { name: "name", selector: { text: {} } },
      { name: "layout", selector: sel(LY.opts(lg)) },
      { name: "tap_action", selector: SHV.tapSel(lg) },
      { name: "theme", selector: sel([["auto", T(lg, "o_auto_theme")], ["light", T(lg, "o_light")], ["dark", T(lg, "o_dark")]]) },
      { name: "animations", selector: WS.animSel(lg) },
      { name: "language", selector: sel([["auto", T(lg, "o_auto_lang")], ...WI.LANGS.map((l) => [l, WI.NAMES[l]])]) },
    ];
  };

  /* Editor: the standard Home Assistant form, with the link to the shared settings on top. */
  class TankWowEditor extends HTMLElement {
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
        this._form.computeLabel = (s) => {
          const l = WI.lang(this._hass, this._config);
          if (s.name === "layout") return LY.label(l);
          const kind = kindOf(this._hass, this._config);
          return T(l, `l_${s.name}`, { u: kind === "pellets" ? "kg" : "L" });
        };
        this._form.computeHelper = (s) => {
          const l = WI.lang(this._hass, this._config), st = this._hass?.states?.[this._config.entity], u = st?.attributes?.unit_of_measurement || "";
          if (s.name === "layout") return LY.help(l);
          if (s.name === "capacity") return T(l, "h_capacity", { u: u && u !== "%" && !LEN.test(u) ? u : kindOf(this._hass, this._config) === "pellets" ? "kg" : "L" });
          if (s.name === "empty_distance") return T(l, "h_empty_distance", { v: `${st?.state ?? "–"} ${u}`.trim() }); // the reading now, to calibrate in one look
          if (s.name === "full_distance") return T(l, "h_full_distance");
          return undefined;
        };
        this._form.addEventListener("value-changed", (ev) => { ev.stopPropagation(); this._emit({ ...ev.detail.value }); });
        this.append(this._form);
      }
      this._form.hass = this._hass;
      globalThis.__wowDevice.form(this._form, edSchema(lg, this._hass, this._config), lg);
      this._form.data = WS.edIn({ ...ED_DEF, ...this._config });
      WS.edLink(this); // «WOW Cards settings» at the top of every editor
    }
  }

  if (!customElements.get("tank-wow-editor")) customElements.define("tank-wow-editor", TankWowEditor);
  if (!customElements.get("tank-wow-card")) {
    globalThis.__wowDevice.card(TankWowCard); // a format per device
    customElements.define("tank-wow-card", TankWowCard);
    window.customCards = window.customCards || [];
    window.customCards.push({ type: "tank-wow-card", name: "Tank WOW Card", description: T(WI.haLang(), "card_desc"), preview: true });
    console.info(`%c TANK-WOW-CARD %c v${TANK_VERSION} `, "background:#FF7A00;color:#fff;border-radius:3px 0 0 3px;padding:2px 4px", "background:#0f172a;color:#fff;border-radius:0 3px 3px 0;padding:2px 4px");
  }
})();
