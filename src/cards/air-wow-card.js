/*
 * Air WOW Card
 * WOW moment: the room breathes. Behind its window float as many specks as the particles say, the
 * air clouds over as CO₂ builds up and clears when the window opens. Instead of numbers it says
 * what to do: «Open the window for 10 min», «Keep the windows closed», «Stuffy at about 23:10».
 *
 * One sensor is enough: the card finds the other measures on the same device or in the same room
 * (CO₂, PM2.5, PM10, PM1, VOC, AQI, NO₂, O₃, radon, humidity). Indoors it tells when and how long to
 * air the room; with an outdoor station (WAQI, Google Air Quality, Sensor.Community…) it tells
 * whether this is a good time to open the windows, and when the air is usually cleaner.
 * The DOM is built with createElement and textContent.
 */
(() => {
  const AIR_VERSION = "1.0.0";
  const WI = globalThis.__wowI18n; // from wow-core.js (deps: ["core"])
  const WS = globalThis.__wowSettings;
  const LY = globalThis.__wowLayout; // from wow-layout.js (deps: ["layout"])
  const SHV = globalThis.__wowSheet; // from wow-sheet.js (deps: ["sheet"])
  const MIN = 60e3, HR = 36e5, DAY = 864e5;

  /*
   * The measures, worst first when they tie. lv: where fair, poor and bad start (WHO 2021 guidelines
   * for particles, NO₂ and O₃; 800, 1200 and 2000 ppm for CO₂; US AQI; WHO and EU reference levels for radon).
   */
  const M = {
    co2: { dc: ["carbon_dioxide"], re: /co2|co₂|carbon.?dioxide/i, lv: [800, 1200, 2000] },
    pm25: { dc: ["pm25"], re: /pm\s?2[._,]?5/i, lv: [15, 35, 55] },
    aqi: { dc: ["aqi"], re: /\baqi\b|air.?quality.?index/i, lv: [50, 100, 150] },
    pm10: { dc: ["pm10"], re: /pm\s?10/i, lv: [45, 100, 150] },
    voc: { dc: ["volatile_organic_compounds", "volatile_organic_compounds_parts"], re: /t?voc/i, lv: [300, 1000, 3000] },
    pm1: { dc: ["pm1"], re: /pm\s?1(?![0-9])/i, lv: [10, 25, 50] },
    no2: { dc: ["nitrogen_dioxide"], re: /no2|nitrogen.?dioxide/i, lv: [25, 50, 200] },
    o3: { dc: ["ozone"], re: /\bo3\b|ozone/i, lv: [100, 140, 240] },
    radon: { dc: [], re: /radon/i, lv: [100, 300, 1000] },
    hum: { dc: ["humidity"], re: /humid/i, lv: null },
  };
  const KEYS = Object.keys(M);
  const PM = ["pm25", "pm10", "pm1"];
  const RGB = ["74,222,128", "250,204,21", "251,146,60", "248,113,113"];
  // Integrations that read an outdoor station, and names that say «outside».
  const OUT_PLAT = /^(waqi|google_air_quality|airvisual|airnow|openweathermap|luftdaten|sensor_community|airly|gios|accuweather|nam|iqvia|aemet|open_meteo)$/;
  const OUT_RE = /outdoor|outside|exterior|fuera|\bexterna?\b|au(ß|ss)en|buiten|室外|station|estaci/i;

  const I18N = {
    en: {
      title: "Air", lv_0: "Clean air", lv_1: "Fair air", lv_2: "Poor air", lv_3: "Bad air",
      k_co2: "CO₂", k_pm25: "PM2.5", k_pm10: "PM10", k_pm1: "PM1", k_voc: "VOC", k_aqi: "AQI", k_no2: "NO₂", k_o3: "O₃", k_radon: "Radon", k_hum: "Humidity",
      outside: "{k} outside",
      open_t: "Open the window for {n} min", open_s: "CO₂ is at {v}: that is enough to bring fresh air back.",
      short_t: "Air it for just {n} min", short_s: "The air outside is poor too ({k} {v}).",
      airing_t: "Airing the room", airing_s: "CO₂ {a} → {b}", aired_t: "You can close the window", aired_s: "The air is fresh again.",
      radon_t: "Radon is high ({v})", radon_s: "Air the room every day, and have it measured over a few months.",
      pm_t: "Particles in the air ({v})", pm_s: "Air the room, and turn on the extractor hood when you cook.", pm_in_s: "The air outside is no better: a purifier helps.",
      voc_t: "Chemicals in the air ({v})", voc_s: "They usually come from cleaning products, paint or air fresheners: air the room.",
      closed_t: "Keep the windows closed", closed_s: "The air outside is poor ({k} {v}).", best_s: "It is usually cleaner at about {time}.",
      rise_t: "Stuffy at about {time}", rise_s: "CO₂ is rising: {v} now. Air the room before then.",
      humid_t: "Too humid ({v})", humid_s: "Air the room after showers and cooking, so mould does not grow.",
      dry_t: "Dry air ({v})", dry_s: "Below 30% throat and eyes dry out: a humidifier helps.",
      good_t: "A good time to air the house", good_s: "The air outside is clean.", fair_s: "The air outside is fair: a short airing is fine.",
      open_r: "Air it {n} min", short_r: "Air just {n} min", airing_r: "Airing…", aired_r: "Close the window", radon_r: "High radon", pm_r: "Particles: air it", voc_r: "Chemicals: air it", closed_r: "Keep windows shut", rise_r: "Stuffy at {time}", humid_r: "Too humid", dry_r: "Dry air", good_r: "Good time to air",
      strip: "{k}, last 24 hours", none_t: "Choose an air sensor", none_s: "Pick a CO₂, particle or air quality sensor in the editor: the card finds the rest on the same device or in the same room.", not_found: "Entity not found: {id}",
      l_entity: "Air sensor (CO₂, particles, air quality…)", l_outdoor_entity: "Outdoor air (optional)", l_window_entity: "Window sensor (optional)", l_place: "Where it is", o_indoor: "Indoors", o_outdoor: "Outdoors",
      card_desc: "Air quality: CO₂, particles and more, a room that breathes, and when to air it and for how long.",
    },
    es: {
      title: "Aire", lv_0: "Aire limpio", lv_1: "Aire aceptable", lv_2: "Aire cargado", lv_3: "Aire malo",
      k_co2: "CO₂", k_pm25: "PM2,5", k_pm10: "PM10", k_pm1: "PM1", k_voc: "COV", k_aqi: "ICA", k_no2: "NO₂", k_o3: "O₃", k_radon: "Radón", k_hum: "Humedad",
      outside: "{k} fuera",
      open_t: "Abre la ventana {n} min", open_s: "El CO₂ está en {v}: con eso vuelve el aire fresco.",
      short_t: "Ventila solo {n} min", short_s: "Fuera el aire también está cargado ({k} {v}).",
      airing_t: "Ventilando", airing_s: "CO₂ {a} → {b}", aired_t: "Ya puedes cerrar la ventana", aired_s: "El aire vuelve a estar fresco.",
      radon_t: "Radón alto ({v})", radon_s: "Ventila cada día y haz que lo midan durante unos meses.",
      pm_t: "Partículas en el aire ({v})", pm_s: "Ventila y, cuando cocines, enciende la campana.", pm_in_s: "Fuera el aire no está mejor: un purificador ayuda.",
      voc_t: "Compuestos en el aire ({v})", voc_s: "Suelen venir de productos de limpieza, pintura o ambientadores: ventila.",
      closed_t: "Mejor ventanas cerradas", closed_s: "Fuera el aire está cargado ({k} {v}).", best_s: "Suele estar más limpio hacia las {time}.",
      rise_t: "Aire cargado hacia las {time}", rise_s: "El CO₂ va subiendo: {v} ahora. Ventila antes.",
      humid_t: "Demasiada humedad ({v})", humid_s: "Ventila después de ducharte y de cocinar, para que no salga moho.",
      dry_t: "Aire seco ({v})", dry_s: "Por debajo del 30 % se secan la garganta y los ojos: un humidificador ayuda.",
      good_t: "Buen momento para ventilar", good_s: "Fuera el aire está limpio.", fair_s: "Fuera el aire es aceptable: ventilar un rato está bien.",
      open_r: "Ventila {n} min", short_r: "Ventila solo {n} min", airing_r: "Ventilando…", aired_r: "Cierra la ventana", radon_r: "Radón alto", pm_r: "Partículas: ventila", voc_r: "Compuestos: ventila", closed_r: "Ventanas cerradas", rise_r: "Cargado a las {time}", humid_r: "Mucha humedad", dry_r: "Aire seco", good_r: "Buen momento: ventila",
      strip: "{k}, últimas 24 horas", none_t: "Elige un sensor de aire", none_s: "Elige en el editor un sensor de CO₂, de partículas o de calidad del aire: la tarjeta encuentra el resto en el mismo aparato o en la misma habitación.", not_found: "No se encuentra la entidad: {id}",
      l_entity: "Sensor de aire (CO₂, partículas, calidad del aire…)", l_outdoor_entity: "Aire de fuera (opcional)", l_window_entity: "Sensor de ventana (opcional)", l_place: "Dónde está", o_indoor: "Dentro", o_outdoor: "Fuera",
      card_desc: "Calidad del aire: CO₂, partículas y más, una habitación que respira, y cuándo ventilar y cuánto rato.",
    },
    ca: {
      title: "Aire", lv_0: "Aire net", lv_1: "Aire acceptable", lv_2: "Aire carregat", lv_3: "Aire dolent",
      k_co2: "CO₂", k_pm25: "PM2,5", k_pm10: "PM10", k_pm1: "PM1", k_voc: "COV", k_aqi: "ICA", k_no2: "NO₂", k_o3: "O₃", k_radon: "Radó", k_hum: "Humitat",
      outside: "{k} a fora",
      open_t: "Obre la finestra {n} min", open_s: "El CO₂ és a {v}: amb això torna l'aire fresc.",
      short_t: "Ventila només {n} min", short_s: "A fora l'aire també és carregat ({k} {v}).",
      airing_t: "Ventilant", airing_s: "CO₂ {a} → {b}", aired_t: "Ja pots tancar la finestra", aired_s: "L'aire torna a ser fresc.",
      radon_t: "Radó alt ({v})", radon_s: "Ventila cada dia i fes que el mesurin durant uns mesos.",
      pm_t: "Partícules a l'aire ({v})", pm_s: "Ventila i, quan cuinis, engega la campana.", pm_in_s: "A fora l'aire no és millor: un purificador ajuda.",
      voc_t: "Compostos a l'aire ({v})", voc_s: "Solen venir de productes de neteja, pintura o ambientadors: ventila.",
      closed_t: "Millor finestres tancades", closed_s: "A fora l'aire és carregat ({k} {v}).", best_s: "Sol estar més net cap a les {time}.",
      rise_t: "Aire carregat cap a les {time}", rise_s: "El CO₂ va pujant: {v} ara. Ventila abans.",
      humid_t: "Massa humitat ({v})", humid_s: "Ventila després de dutxar-te i de cuinar, perquè no surti floridura.",
      dry_t: "Aire sec ({v})", dry_s: "Per sota del 30 % s'assequen la gola i els ulls: un humidificador ajuda.",
      good_t: "Bon moment per ventilar", good_s: "A fora l'aire és net.", fair_s: "A fora l'aire és acceptable: ventilar una estona està bé.",
      open_r: "Ventila {n} min", short_r: "Ventila només {n} min", airing_r: "Ventilant…", aired_r: "Tanca la finestra", radon_r: "Radó alt", pm_r: "Partícules: ventila", voc_r: "Compostos: ventila", closed_r: "Finestres tancades", rise_r: "Carregat a les {time}", humid_r: "Massa humitat", dry_r: "Aire sec", good_r: "Bon moment: ventila",
      strip: "{k}, últimes 24 hores", none_t: "Tria un sensor d'aire", none_s: "Tria a l'editor un sensor de CO₂, de partícules o de qualitat de l'aire: la targeta troba la resta al mateix aparell o a la mateixa habitació.", not_found: "No es troba l'entitat: {id}",
      l_entity: "Sensor d'aire (CO₂, partícules, qualitat de l'aire…)", l_outdoor_entity: "Aire de fora (opcional)", l_window_entity: "Sensor de finestra (opcional)", l_place: "On és", o_indoor: "Dins", o_outdoor: "Fora",
      card_desc: "Qualitat de l'aire: CO₂, partícules i més, una habitació que respira, i quan ventilar i quanta estona.",
    },
    de: {
      title: "Luft", lv_0: "Saubere Luft", lv_1: "Mäßige Luft", lv_2: "Schlechte Luft", lv_3: "Sehr schlechte Luft",
      k_co2: "CO₂", k_pm25: "PM2,5", k_pm10: "PM10", k_pm1: "PM1", k_voc: "VOC", k_aqi: "AQI", k_no2: "NO₂", k_o3: "O₃", k_radon: "Radon", k_hum: "Luftfeuchte",
      outside: "{k} draußen",
      open_t: "Fenster {n} min öffnen", open_s: "CO₂ liegt bei {v}: so kommt frische Luft zurück.",
      short_t: "Nur {n} min lüften", short_s: "Draußen ist die Luft auch schlecht ({k} {v}).",
      airing_t: "Es wird gelüftet", airing_s: "CO₂ {a} → {b}", aired_t: "Du kannst das Fenster schließen", aired_s: "Die Luft ist wieder frisch.",
      radon_t: "Radon ist hoch ({v})", radon_s: "Täglich lüften und über einige Monate messen lassen.",
      pm_t: "Feinstaub in der Luft ({v})", pm_s: "Lüften und beim Kochen die Dunstabzugshaube einschalten.", pm_in_s: "Draußen ist die Luft nicht besser: ein Luftreiniger hilft.",
      voc_t: "Schadstoffe in der Luft ({v})", voc_s: "Meist von Putzmitteln, Farbe oder Duftsprays: lüften.",
      closed_t: "Fenster lieber geschlossen halten", closed_s: "Draußen ist die Luft schlecht ({k} {v}).", best_s: "Gegen {time} ist sie meist sauberer.",
      rise_t: "Gegen {time} wird die Luft schlecht", rise_s: "CO₂ steigt: jetzt {v}. Vorher lüften.",
      humid_t: "Zu feucht ({v})", humid_s: "Nach dem Duschen und Kochen lüften, damit kein Schimmel entsteht.",
      dry_t: "Trockene Luft ({v})", dry_s: "Unter 30 % trocknen Hals und Augen aus: ein Luftbefeuchter hilft.",
      good_t: "Gute Zeit zum Lüften", good_s: "Draußen ist die Luft sauber.", fair_s: "Draußen ist die Luft mäßig: kurz lüften ist in Ordnung.",
      open_r: "{n} min lüften", short_r: "Nur {n} min lüften", airing_r: "Lüftet…", aired_r: "Fenster schließen", radon_r: "Radon hoch", pm_r: "Feinstaub: lüften", voc_r: "Schadstoffe: lüften", closed_r: "Fenster zu lassen", rise_r: "Stickig um {time}", humid_r: "Zu feucht", dry_r: "Trockene Luft", good_r: "Jetzt gut zum Lüften",
      strip: "{k}, letzte 24 Stunden", none_t: "Wähle einen Luftsensor", none_s: "Wähle im Editor einen CO₂-, Feinstaub- oder Luftqualitätssensor: die Karte findet den Rest am selben Gerät oder im selben Raum.", not_found: "Entität nicht gefunden: {id}",
      l_entity: "Luftsensor (CO₂, Feinstaub, Luftqualität…)", l_outdoor_entity: "Außenluft (optional)", l_window_entity: "Fenstersensor (optional)", l_place: "Wo er ist", o_indoor: "Drinnen", o_outdoor: "Draußen",
      card_desc: "Luftqualität: CO₂, Feinstaub und mehr, ein Raum, der atmet, und wann und wie lange lüften.",
    },
    nl: {
      title: "Lucht", lv_0: "Schone lucht", lv_1: "Redelijke lucht", lv_2: "Slechte lucht", lv_3: "Zeer slechte lucht",
      k_co2: "CO₂", k_pm25: "PM2,5", k_pm10: "PM10", k_pm1: "PM1", k_voc: "VOS", k_aqi: "AQI", k_no2: "NO₂", k_o3: "O₃", k_radon: "Radon", k_hum: "Luchtvochtigheid",
      outside: "{k} buiten",
      open_t: "Zet het raam {n} min open", open_s: "CO₂ staat op {v}: zo komt er weer frisse lucht.",
      short_t: "Lucht maar {n} min", short_s: "Buiten is de lucht ook slecht ({k} {v}).",
      airing_t: "Aan het luchten", airing_s: "CO₂ {a} → {b}", aired_t: "Je kunt het raam sluiten", aired_s: "De lucht is weer fris.",
      radon_t: "Radon is hoog ({v})", radon_s: "Lucht elke dag en laat het een paar maanden meten.",
      pm_t: "Fijnstof in de lucht ({v})", pm_s: "Lucht de kamer en zet de afzuigkap aan als je kookt.", pm_in_s: "Buiten is de lucht niet beter: een luchtreiniger helpt.",
      voc_t: "Stoffen in de lucht ({v})", voc_s: "Meestal van schoonmaakmiddelen, verf of luchtverfrissers: lucht de kamer.",
      closed_t: "Houd de ramen liever dicht", closed_s: "Buiten is de lucht slecht ({k} {v}).", best_s: "Rond {time} is ze meestal schoner.",
      rise_t: "Bedompt rond {time}", rise_s: "CO₂ stijgt: nu {v}. Lucht voor die tijd.",
      humid_t: "Te vochtig ({v})", humid_s: "Lucht na het douchen en koken, zodat er geen schimmel komt.",
      dry_t: "Droge lucht ({v})", dry_s: "Onder 30% drogen keel en ogen uit: een luchtbevochtiger helpt.",
      good_t: "Een goed moment om te luchten", good_s: "Buiten is de lucht schoon.", fair_s: "Buiten is de lucht redelijk: even luchten kan.",
      open_r: "{n} min luchten", short_r: "Maar {n} min luchten", airing_r: "Aan het luchten…", aired_r: "Sluit het raam", radon_r: "Radon hoog", pm_r: "Fijnstof: luchten", voc_r: "Stoffen: luchten", closed_r: "Ramen dicht houden", rise_r: "Bedompt om {time}", humid_r: "Te vochtig", dry_r: "Droge lucht", good_r: "Goed moment om te luchten",
      strip: "{k}, afgelopen 24 uur", none_t: "Kies een luchtsensor", none_s: "Kies in de editor een CO₂-, fijnstof- of luchtkwaliteitssensor: de kaart vindt de rest op hetzelfde apparaat of in dezelfde kamer.", not_found: "Entiteit niet gevonden: {id}",
      l_entity: "Luchtsensor (CO₂, fijnstof, luchtkwaliteit…)", l_outdoor_entity: "Buitenlucht (optioneel)", l_window_entity: "Raamsensor (optioneel)", l_place: "Waar hij is", o_indoor: "Binnen", o_outdoor: "Buiten",
      card_desc: "Luchtkwaliteit: CO₂, fijnstof en meer, een kamer die ademt, en wanneer en hoe lang je moet luchten.",
    },
    "zh-Hans": {
      title: "空气", lv_0: "空气清新", lv_1: "空气尚可", lv_2: "空气较差", lv_3: "空气很差",
      k_co2: "二氧化碳", k_pm25: "PM2.5", k_pm10: "PM10", k_pm1: "PM1", k_voc: "VOC", k_aqi: "AQI", k_no2: "NO₂", k_o3: "O₃", k_radon: "氡", k_hum: "湿度",
      outside: "室外{k}",
      open_t: "开窗 {n} 分钟", open_s: "二氧化碳为 {v}：这样就能换回新鲜空气。",
      short_t: "只通风 {n} 分钟", short_s: "室外空气也不好（{k} {v}）。",
      airing_t: "正在通风", airing_s: "二氧化碳 {a} → {b}", aired_t: "可以关窗了", aired_s: "空气又清新了。",
      radon_t: "氡浓度高（{v}）", radon_s: "每天通风，并请人连续测量几个月。",
      pm_t: "空气中有颗粒物（{v}）", pm_s: "通通风，做饭时打开抽油烟机。", pm_in_s: "室外空气也不好：空气净化器会有帮助。",
      voc_t: "空气中有化学物质（{v}）", voc_s: "通常来自清洁剂、油漆或空气清新剂：通通风。",
      closed_t: "最好关着窗", closed_s: "室外空气较差（{k} {v}）。", best_s: "通常在 {time} 左右更干净。",
      rise_t: "{time} 左右会变闷", rise_s: "二氧化碳在上升：现在 {v}。在那之前通通风。",
      humid_t: "太潮湿（{v}）", humid_s: "洗澡和做饭后通通风，以免发霉。",
      dry_t: "空气干燥（{v}）", dry_s: "低于 30% 时喉咙和眼睛会发干：加湿器会有帮助。",
      good_t: "现在适合开窗通风", good_s: "室外空气清新。", fair_s: "室外空气尚可：短时间通风没问题。",
      open_r: "通风 {n} 分钟", short_r: "只通风 {n} 分钟", airing_r: "正在通风…", aired_r: "关窗吧", radon_r: "氡浓度高", pm_r: "颗粒物：通通风", voc_r: "化学物质：通通风", closed_r: "保持关窗", rise_r: "{time} 会变闷", humid_r: "太潮湿", dry_r: "空气干燥", good_r: "适合通风",
      strip: "{k}，过去 24 小时", none_t: "选择空气传感器", none_s: "在编辑器中选择二氧化碳、颗粒物或空气质量传感器：卡片会在同一设备或同一房间中找到其他传感器。", not_found: "找不到实体：{id}",
      l_entity: "空气传感器（二氧化碳、颗粒物、空气质量…）", l_outdoor_entity: "室外空气（可选）", l_window_entity: "窗户传感器（可选）", l_place: "所在位置", o_indoor: "室内", o_outdoor: "室外",
      card_desc: "空气质量：二氧化碳、颗粒物等，会呼吸的房间，以及何时通风、通风多久。",
    },
  };

  /* The fullscreen view's texts. */
  const SHT = {
    en: { q_ins: "In {r} the air was clean <b>{p}%</b> of the time.", q_peak: " Its worst moment: <b>{v}</b>, {when}.", q_aired: { one: " You aired it once: the CO₂ fell by <b>{d}</b>.", other: " You aired it {n} times: each time the CO₂ fell by about <b>{d}</b>." }, q_hours: "When it gets stuffy", q_sum: "Summary", q_s_avg: "Average", q_s_max: "Worst", q_s_clean: "Clean air", q_air: "Airings", q_open: "Window open {d}" },
    es: { q_ins: "En {r} el aire estuvo limpio el <b>{p} %</b> del tiempo.", q_peak: " Su peor momento: <b>{v}</b>, {when}.", q_aired: { one: " Ventilaste una vez: el CO₂ bajó <b>{d}</b>.", other: " Ventilaste {n} veces: cada vez el CO₂ bajó unos <b>{d}</b>." }, q_hours: "A qué hora se carga", q_sum: "Resumen", q_s_avg: "Media", q_s_max: "El peor", q_s_clean: "Aire limpio", q_air: "Ventilaciones", q_open: "Ventana abierta {d}" },
    ca: { q_ins: "En {r} l'aire va estar net el <b>{p} %</b> del temps.", q_peak: " El pitjor moment: <b>{v}</b>, {when}.", q_aired: { one: " Vas ventilar una vegada: el CO₂ va baixar <b>{d}</b>.", other: " Vas ventilar {n} vegades: cada vegada el CO₂ va baixar uns <b>{d}</b>." }, q_hours: "A quina hora es carrega", q_sum: "Resum", q_s_avg: "Mitjana", q_s_max: "El pitjor", q_s_clean: "Aire net", q_air: "Ventilacions", q_open: "Finestra oberta {d}" },
    de: { q_ins: "In {r} war die Luft <b>{p} %</b> der Zeit sauber.", q_peak: " Der schlechteste Moment: <b>{v}</b>, {when}.", q_aired: { one: " Du hast einmal gelüftet: das CO₂ sank um <b>{d}</b>.", other: " Du hast {n}-mal gelüftet: jedes Mal sank das CO₂ um etwa <b>{d}</b>." }, q_hours: "Wann die Luft stickig wird", q_sum: "Übersicht", q_s_avg: "Mittel", q_s_max: "Schlechtester", q_s_clean: "Saubere Luft", q_air: "Lüften", q_open: "Fenster offen {d}" },
    nl: { q_ins: "In {r} was de lucht <b>{p}%</b> van de tijd schoon.", q_peak: " Het slechtste moment: <b>{v}</b>, {when}.", q_aired: { one: " Je hebt één keer gelucht: de CO₂ daalde <b>{d}</b>.", other: " Je hebt {n} keer gelucht: telkens daalde de CO₂ zo'n <b>{d}</b>." }, q_hours: "Wanneer de lucht bedompt wordt", q_sum: "Overzicht", q_s_avg: "Gemiddeld", q_s_max: "Slechtste", q_s_clean: "Schone lucht", q_air: "Luchten", q_open: "Raam open {d}" },
    "zh-Hans": { q_ins: "{r}内，空气清新的时间占 <b>{p}%</b>。", q_peak: "最差的时候：<b>{v}</b>，{when}。", q_aired: "你开窗通风了 {n} 次：每次 CO₂ 下降约 <b>{d}</b>。", q_hours: "什么时候变闷", q_sum: "概览", q_s_avg: "平均", q_s_max: "最差", q_s_clean: "空气清新", q_air: "通风记录", q_open: "开窗 {d}" },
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

  /* Which measure a sensor is: its device class first, then its id or name. */
  function keyOf(h, id) {
    const st = h?.states?.[id];
    if (!st || !id.startsWith("sensor.")) return null;
    const dc = st.attributes?.device_class;
    const k = KEYS.find((x) => M[x].dc.includes(dc));
    if (k) return k;
    if (dc) return null;
    const txt = `${id} ${st.attributes?.friendly_name || ""}`, u = st.attributes?.unit_of_measurement || "";
    return KEYS.find((x) => M[x].re.test(txt) && (x !== "radon" || /bq|pci/i.test(u))) || null;
  }

  /* 0 clean, 1 fair, 2 poor, 3 bad. Humidity: comfortable between 40 and 60%, poor below 30 or above 70. */
  function levelOf(k, v, unit) {
    if (v === null) return null;
    if (k === "hum") return v > 70 || v < 30 ? 2 : v > 60 || v < 40 ? 1 : 0;
    let lv = M[k].lv;
    if (k === "voc" && /ppb/i.test(unit || "")) lv = [220, 660, 2200];
    if (k === "radon" && /pci/i.test(unit || "")) lv = [2.7, 8.1, 27];
    return v < lv[0] ? 0 : v < lv[1] ? 1 : v < lv[2] ? 2 : 3;
  }

  /* Where fair, poor and bad start for a measure in its unit. */
  function levelBands(k, unit) {
    if (k === "voc" && /ppb/i.test(unit || "")) return [220, 660, 2200];
    if (k === "radon" && /pci/i.test(unit || "")) return [2.7, 8.1, 27];
    return M[k].lv;
  }

  /* Minutes with the window open to bring CO₂ down to about 600 ppm: it falls by half every 6 minutes or so. */
  const airMin = (c) => clamp(Math.round((8.6 * Math.log(Math.max(1, (c - 420) / 180))) / 5) * 5, 5, 30);

  /* The drawing: a window onto the room, or onto the street outdoors. */
  function art() {
    const s = sv("svg", { viewBox: "0 0 100 116", "aria-hidden": "true", class: "art" });
    const defs = sv("defs", {}, s);
    const cp = sv("clipPath", { id: "glass" }, defs);
    sv("rect", { x: 12, y: 12, width: 76, height: 92, rx: 7 }, cp);
    sv("rect", { x: 4, y: 4, width: 92, height: 108, rx: 12, class: "frame" }, s);
    const g = sv("g", { "clip-path": "url(#glass)" }, s);
    sv("rect", { x: 12, y: 12, width: 76, height: 92, class: "sky" }, g);
    sv("circle", { cx: 70, cy: 32, r: 9, class: "sun" }, g);
    sv("path", { d: "M12 92q14-12 28-6t30-6 18 2V104H12z", class: "hill" }, g);
    const motes = sv("g", { class: "motes" }, g);
    for (let i = 0; i < 24; i++) {
      // Spread evenly but not in a grid (golden angle), each drifting at its own pace.
      const x = 16 + ((i * 47.3) % 68), y = 18 + ((i * 61.8) % 80), r = 1 + ((i * 7) % 3) * 0.45;
      sv("circle", { cx: x.toFixed(1), cy: y.toFixed(1), r: r.toFixed(2), class: "mt", style: `animation-delay:-${((i * 1.7) % 9).toFixed(1)}s;animation-duration:${(7 + (i % 5) * 1.6).toFixed(1)}s` }, motes);
    }
    sv("rect", { x: 12, y: 12, width: 76, height: 92, class: "haze" }, g);
    for (const [x, y, dl] of [[22, 30, 0], [58, 22, 0.6], [38, 64, 1.2], [74, 70, 0.3], [28, 88, 0.9]]) sv("path", { d: `M${x} ${y}c-2 3-2 5 0 5s2-2 0-5z`, class: "dp", style: `animation-delay:${dl}s` }, g);
    for (const [y, dl] of [[34, 0], [56, 0.5], [78, 1]]) sv("path", { d: `M-4 ${y}q14-6 28 0t28 0 28 0`, class: "bz", style: `animation-delay:${dl}s` }, g);
    // The two panes: they swing open towards the room when the window is open.
    const pl = sv("g", { class: "pane pl" }, s), pr = sv("g", { class: "pane pr" }, s);
    sv("rect", { x: 12, y: 12, width: 38, height: 92, rx: 6, class: "sash" }, pl);
    sv("rect", { x: 50, y: 12, width: 38, height: 92, rx: 6, class: "sash" }, pr);
    sv("path", { d: "M45 52v12", class: "handle" }, pl);
    sv("path", { d: "M20 24l8-6", class: "shine" }, pl);
    return s;
  }

  const CSS = `
:host{display:block}
[hidden]{display:none!important}
ha-card{display:block;position:relative;overflow:hidden;isolation:isolate;border-radius:var(--ha-card-border-radius,12px);border:1px solid rgba(255,255,255,.07);box-shadow:var(--ha-card-box-shadow,none);color:#fff;height:100%;box-sizing:border-box;container-type:inline-size;font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased;--rgb:${RGB[0]};--acc:rgb(var(--rgb));--ln:rgba(255,255,255,.18);--hz:0}
.l1{--rgb:${RGB[1]}}.l2{--rgb:${RGB[2]}}.l3{--rgb:${RGB[3]}}
.bg{position:absolute;inset:0;background:linear-gradient(155deg,#1e212b 0%,#111318 100%);z-index:-2}
.glow{position:absolute;inset:-30% -10% auto -20%;height:220px;background:radial-gradient(55% 60% at 18% 40%,rgba(var(--rgb),.6),transparent 70%);opacity:.14;z-index:-1;pointer-events:none;transition:opacity .6s}
.in{padding:14px 14px 12px}
.row{display:flex;gap:14px;align-items:center}
.art{width:92px;height:106px;flex:none;overflow:visible}
.frame{fill:#2a2f3b;stroke:var(--ln);stroke-width:1.2}
.sky{fill:#2f4566}
.out .sky{fill:#6cb4ea}
.sun{fill:#fde68a;opacity:.35}.out .sun{opacity:1}
.hill{fill:#2c4a3c}.out .hill{fill:#4d7c5a}
.mt{fill:rgba(255,236,200,.85);opacity:0;transition:opacity .8s}
.out .mt{fill:rgba(90,70,50,.7)}
.mt.on{opacity:1;animation:drift 8s ease-in-out infinite alternate}
.haze{fill:#cfc6b4;opacity:var(--hz);transition:opacity 1.6s}
.l1 .haze,.l2 .haze,.l3 .haze{animation:breathe 6s ease-in-out infinite alternate}
.dp{fill:rgba(147,197,253,.85);opacity:0}
.wet .dp{animation:bead 3.2s ease-in infinite}
.bz{fill:none;stroke:rgba(255,255,255,.75);stroke-width:1.5;stroke-linecap:round;opacity:0}
.open .bz{animation:breeze 2.2s ease-in-out infinite}
.open .mt.on{animation:blow 2.6s linear infinite}
.sash{fill:rgba(255,255,255,.04);stroke:#d5dae3;stroke-width:3}
.handle{stroke:#d5dae3;stroke-width:2.4;stroke-linecap:round}
.shine{stroke:rgba(255,255,255,.35);stroke-width:2;stroke-linecap:round}
.pane{transform-box:view-box;transition:transform 1.2s cubic-bezier(.4,1.2,.5,1)}
.pl{transform-origin:12px 58px}.pr{transform-origin:88px 58px}
.open .pl{transform:scaleX(.22) skewY(-8deg)}.open .pr{transform:scaleX(.22) skewY(8deg)}
@keyframes drift{from{transform:translate(-3px,2px)}to{transform:translate(3px,-4px)}}
@keyframes blow{from{transform:translateX(-40px)}to{transform:translateX(40px)}}
@keyframes breathe{from{opacity:calc(var(--hz)*.8)}to{opacity:var(--hz)}}
@keyframes bead{0%{opacity:0;transform:translateY(0)}20%{opacity:1}100%{opacity:0;transform:translateY(14px)}}
@keyframes breeze{0%{opacity:0;transform:translateX(-20px)}40%{opacity:.8}100%{opacity:0;transform:translateX(40px)}}
.info{flex:1;min-width:0}
.hd{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.tt{font-size:15px;font-weight:600;line-height:1.25;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.chip{font-size:11.5px;font-weight:600;padding:3px 9px;border-radius:999px;background:rgba(var(--rgb),.18);color:var(--acc);white-space:nowrap}
.big{font-size:34px;font-weight:700;letter-spacing:-.02em;line-height:1.05;margin-top:8px}
.big small{font-size:14px;font-weight:600;opacity:.7;margin-left:4px;letter-spacing:0}
.s-none .big{font-size:22px}
.sm{font-size:12.5px;line-height:1.35;margin-top:3px;opacity:.75}
.ms{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:9px;font-size:12px}
.ms span{display:inline-flex;align-items:center;gap:5px;opacity:.85;white-space:nowrap}
.ms i{width:7px;height:7px;border-radius:50%;background:rgb(var(--c))}
.strip{display:flex;gap:1px;height:8px;margin-top:12px;border-radius:4px;overflow:hidden}
.strip i{flex:1;background:rgba(var(--c),.8)}
.strip i.x{background:rgba(255,255,255,.07)}
.sl{display:flex;justify-content:space-between;font-size:11px;opacity:.6;margin-top:3px}
.note{display:flex;gap:10px;align-items:flex-start;margin-top:12px;padding:10px 12px;border-radius:12px;background:rgba(var(--rgb),.12)}
.note.warn{background:rgba(${RGB[2]},.16);color:#fde68a}
.note b{display:block;font-size:13.5px;font-weight:600}
.note span{display:block;font-size:12.5px;opacity:.9;margin-top:2px}
.lt{color:#0f172a;border-color:rgba(15,23,42,.08);--ln:rgba(15,23,42,.18)}
.lt .bg{background:linear-gradient(155deg,#ffffff 0%,#f3f5f9 100%)}
.lt .frame{fill:#eef1f6}
.lt .chip,.lt .note:not(.warn){color:color-mix(in srgb,rgb(var(--rgb)) 55%,#000)}
.lt .strip i.x{background:rgba(15,23,42,.08)}
.lt .note.warn{color:#78350f}
.paused *{animation-play-state:paused!important}
.still *{animation:none!important;transition:none!important}
@container (max-width:300px){.in{padding:12px 10px 10px}.art{width:70px;height:81px}.row{gap:10px}.big{font-size:28px}}
.adv{display:none;font-size:12.5px;font-weight:600;line-height:1.3;margin-top:3px;color:var(--acc);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.adv.warn{color:rgb(${RGB[2]})}
.lt .adv{color:color-mix(in srgb,rgb(var(--rgb)) 55%,#000)}.lt .adv.warn{color:#9a3412}
${LY.CSS}
.f-row .ms,.f-row .strip,.f-row .sl,.f-row .note,.f-row .chip,.f-row .sm,.f-compact .ms,.f-compact .strip,.f-compact .sl,.f-compact .note,.f-compact .chip,.f-tile .ms,.f-tile .strip,.f-tile .sl,.f-tile .chip,.f-wide .strip,.f-wide .sl,.f-wide .ms,.f-wide .chip{display:none!important}
.f-compact .big small,.f-tile .big small,.f-row .big small,.f-wide .big small{color:var(--acc);opacity:1}
.lt.f-compact .big small,.lt.f-tile .big small,.lt.f-row .big small,.lt.f-wide .big small{color:color-mix(in srgb,rgb(var(--rgb)) 55%,#000)}
.f-row .adv,.f-compact .adv{display:block}
.f-compact .art,.f-tile .art,.f-wide .art{width:64px;height:74px}
.f-compact .big,.f-tile .big,.f-wide .big{font-size:28px;margin-top:4px}
.f-row .row{gap:10px;flex:1;min-width:0}
.f-row .art{width:36px;height:42px}
.f-row .info{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:10px;align-items:center}
.f-row .hd{grid-column:1;grid-row:1}
.f-row .tt{font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.f-row .adv{grid-column:1;grid-row:2;margin-top:1px;font-size:12px}
.f-row .big{grid-column:2;grid-row:1/3;margin:0;font-size:22px}
.f-row .big small{font-size:12px}
.f-tile .note{margin-top:8px;padding:8px 10px}
.f-wide .in{flex-direction:row;align-items:center;gap:14px}
.f-wide .row{flex:1;min-width:0}
.f-wide .note{flex:1;min-width:0;margin:0;align-self:center}
`;

  class AirWowCard extends HTMLElement {
    static getConfigElement() { return document.createElement("air-wow-editor"); }

    static getStubConfig(h) {
      const ids = Object.keys(h?.states || {}).filter((x) => x.startsWith("sensor."));
      for (const k of ["co2", "pm25", "aqi", "pm10", "voc"]) { const id = ids.find((x) => keyOf(h, x) === k); if (id) return { entity: id }; }
      return { entity: "" };
    }

    setConfig(c) {
      this._config = { theme: "auto", place: "auto", ...(c || {}) };
      this._config.animations = WS.anim(this, c || {}); // card > device > home > default
      this._pts = []; this._loaded = null; this._key = null; this._found = null;
      this._build();
      if (this._hass) this._load();
    }

    set hass(h) {
      WS.hass(h);
      this._hass = h;
      if (!this._card) return;
      const m = this._measures();
      const lead = m.lead?.id || null;
      if (this._loaded !== lead) this._load();
      else this._push(m.lead);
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
    }

    _pause() { this._card?.classList.toggle("paused", !this._visible || document.hidden); }
    get _lg() { return WI.lang(this._hass, this._config); }
    _t(k, v) { return T(this._lg, k, v); }

    /* Outdoors: as configured, or an outdoor station's integration or name. */
    get _out() {
      const c = this._config, h = this._hass;
      if (c.place === "outdoor" || c.place === "indoor") return c.place === "outdoor";
      const r = h?.entities?.[c.entity], st = h?.states?.[c.entity], dev = h?.devices?.[r?.device_id];
      return OUT_PLAT.test(r?.platform || "") || OUT_RE.test(`${c.entity} ${st?.attributes?.friendly_name || ""} ${dev?.name_by_user || dev?.name || ""}`);
    }

    /*
     * The measures: the chosen sensor, then the others of its device and, indoors, of its room.
     * { co2: { id, v, u, lv }, …, lead } where lead is the one whose history the card follows.
     */
    _measures() {
      const h = this._hass, c = this._config, ents = h?.entities || {};
      const fk = [c.entity, Object.keys(h?.states || {}).length].join("|");
      if (this._found?.fk !== fk) {
        const r = ents[c.entity], dev = r?.device_id, area = r?.area_id || h?.devices?.[dev]?.area_id;
        const ids = [c.entity];
        for (const e of Object.values(ents)) {
          if (e.hidden || e.hidden_by || !e.entity_id.startsWith("sensor.")) continue;
          if ((dev && e.device_id === dev) || (area && !this._out && (e.area_id || h.devices?.[e.device_id]?.area_id) === area)) ids.push(e.entity_id);
        }
        const map = {};
        for (const id of ids) { const k = keyOf(h, id); if (k && !map[k]) map[k] = id; }
        this._found = { fk, map };
      }
      const out = {}, out$ = this._out;
      for (const k of KEYS) {
        const id = this._found.map[k];
        if (!id || (k === "hum" && out$)) continue;
        const st = h.states[id], v = num(st?.state), u = st?.attributes?.unit_of_measurement || "";
        if (v === null) continue;
        out[k] = { k, id, v, u, lv: levelOf(k, v, u) };
      }
      const lead = KEYS.map((k) => out[k]).find((x) => x && x.k !== "hum") || out.hum || null;
      return { ...out, lead };
    }

    /* An outdoor sensor next to an indoor one: PM2.5, AQI or PM10. */
    _outside() {
      const h = this._hass, id = this._config.outdoor_entity, st = h?.states?.[id], k = id && keyOf(h, id), v = num(st?.state);
      return k && v !== null && k !== "hum" ? { k, id, v, u: st.attributes?.unit_of_measurement || "", lv: levelOf(k, v, st.attributes?.unit_of_measurement) } : null;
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
      pic.append(art());
      const info = el("div", "info", row);
      const hd = el("div", "hd", info);
      const tt = el("div", "tt", hd);
      const chip = el("div", "chip", hd);
      const big = el("div", "big", info);
      const sm = el("div", "sm", info);
      const adv = el("div", "adv", info); // the advice in one line, for the small formats
      const ms = el("div", "ms", info);
      const strip = el("div", "strip", inner);
      strip.setAttribute("role", "img");
      const sl = el("div", "sl", inner);
      sl.setAttribute("aria-hidden", "true");
      const s0 = el("span", null, sl), s1 = el("span", null, sl);
      const note = el("div", "note", inner);
      note.setAttribute("role", "status");
      const nd = el("div", null, note), nb = el("b", null, nd), ns = el("span", null, nd);
      const cells = [];
      for (let i = 0; i < 48; i++) cells.push(el("i", null, strip));
      this._card = card;
      SHV.bind(this, card);
      this._e = { pic, tt, chip, big, sm, adv, ms, strip, sl, s0, s1, cells, note, nb, ns, motes: [...pic.querySelectorAll(".mt")] };
      this._visible = true;
    }

    /* The lead measure's history: 24 hours indoors, a week outdoors (to know when it is usually cleaner). */
    async _load() {
      const h = this._hass, lead = this._measures().lead;
      this._loaded = lead?.id || null;
      this._pts = [];
      if (!lead) { this._key = null; this._update(); return; }
      try {
        const now = Date.now(), id = lead.id;
        const r = await globalThis.__wowView.ws(h, { type: "history/history_during_period", start_time: new Date(now - (this._out ? 7 * DAY : DAY)).toISOString(), end_time: new Date(now).toISOString(), entity_ids: [id], minimal_response: true, no_attributes: true, significant_changes_only: false }, { bg: true });
        const pts = [];
        for (const x of r?.[id] || []) {
          const t = x.lu != null ? x.lu * 1000 : Date.parse(x.last_updated || x.last_changed), v = num(x.s ?? x.state);
          if (!isNaN(t) && v !== null) pts.push({ t, v });
        }
        const last = pts.at(-1)?.t || 0;
        if (this._loaded === id) this._pts = pts.concat(this._pts.filter((p) => p.t > last)).sort((a, b) => a.t - b.t);
      } catch (e) { /* no history: no strip yet */ }
      this._key = null;
      this._update();
    }

    _push(lead) {
      if (!lead) return;
      const st = this._hass.states[lead.id], t = Date.parse(st.last_updated || st.last_changed) || Date.now(), last = this._pts.at(-1);
      if (last && last.t >= t) return;
      this._pts.push({ t, v: lead.v });
      const cut = Date.now() - (this._out ? 7 * DAY : DAY);
      if (this._pts[0].t < cut - HR) this._pts = this._pts.filter((p) => p.t >= cut);
    }

    _update() {
      const h = this._hass;
      if (!h || !this._card) return;
      const c = this._config, m = this._measures(), o = this._outside(), w = h.states[c.window_entity];
      const key = [this._lg, isDark(h, c), c.animations, c.name, ...KEYS.map((k) => m[k]?.v), o?.v, w?.state, this._pts.length, Math.floor(Date.now() / (5 * MIN))].join("|");
      if (key === this._key) return;
      this._key = key;
      this._render(m, o, w);
    }

    _render(m, o, w) {
      const h = this._hass, c = this._config, card = this._card, E = this._e, fl = WI.fmtLang(h, c), now = Date.now();
      const dark = isDark(h, c), out = this._out, st = h.states[c.entity];
      const nf = (v, d = 0) => new Intl.NumberFormat(fl, { maximumFractionDigits: d }).format(v);
      const fmt = (x) => `${nf(x.v, x.v < 10 && x.k !== "aqi" ? 1 : 0)}${x.u ? (x.u === "%" ? " %" : ` ${x.u}`) : ""}`;
      const kn = (k) => this._t(`k_${k}`);
      let note = null;

      const lead = m.lead;
      if (!c.entity || !st || !lead) {
        E.tt.textContent = this._t(c.entity && !st ? "not_found" : "none_t", { id: c.entity });
        E.big.textContent = ""; E.sm.textContent = c.entity && !st ? "" : this._t("none_s");
        E.chip.hidden = true; E.ms.replaceChildren(); E.strip.hidden = E.sl.hidden = true; E.note.hidden = true;
        card.className = `s-none f-${LY.of(c) === "row" ? "row" : "full"}${dark ? "" : " lt"}`;
        E.adv.textContent = "";
        return;
      }

      // The worst measure leads the card; humidity alone never makes the air «bad».
      const all = KEYS.map((k) => m[k]).filter(Boolean);
      const worst = all.reduce((a, x) => (x.lv > a.lv ? x : a), lead);
      const lv = Math.min(worst.lv, worst.k === "hum" ? 2 : 3);
      const area = h.areas?.[h.entities?.[c.entity]?.area_id || h.devices?.[h.entities?.[c.entity]?.device_id]?.area_id]?.name;
      E.tt.textContent = c.name || (out ? "" : area) || this._t("title");
      E.chip.hidden = false;
      E.chip.textContent = this._t(`lv_${lv}`);
      E.big.replaceChildren(nf(worst.v, worst.v < 10 && worst.k !== "aqi" ? 1 : 0));
      if (worst.u) el("small", null, E.big, worst.u);
      E.sm.textContent = out ? this._t("outside", { k: kn(worst.k) }) : kn(worst.k);
      E.ms.replaceChildren(...all.filter((x) => x !== worst).map((x) => {
        const s = el("span");
        el("i", null, s).style.setProperty("--c", RGB[x.lv]);
        s.append(`${kn(x.k)} ${fmt(x)}`);
        return s;
      }));

      // The last 24 hours of the lead measure, in half hours.
      const day = this._pts.filter((p) => p.t >= now - DAY);
      E.strip.hidden = E.sl.hidden = day.length < 2;
      if (day.length >= 2) {
        const sums = Array.from({ length: 48 }, () => [0, 0]);
        for (const p of day) { const i = Math.min(47, Math.floor((p.t - (now - DAY)) / (30 * MIN))); sums[i][0] += p.v; sums[i][1]++; }
        let prev = null;
        sums.forEach(([s, n], i) => {
          const v = n ? s / n : prev, x = E.cells[i];
          prev = v;
          x.className = v === null ? "x" : "";
          if (v !== null) x.style.setProperty("--c", RGB[levelOf(lead.k, v, lead.u)]);
        });
        E.strip.setAttribute("aria-label", this._t("strip", { k: kn(lead.k) }));
        E.s0.textContent = WI.time(now - DAY, fl);
        E.s1.textContent = this._t("now");
      }

      // What to do.
      const co2 = m.co2, pm = PM.map((k) => m[k]).find((x) => x && x.lv >= 2), hum = m.hum, open = w?.state === "on";
      const outBad = o && o.lv >= 2;
      if (out) {
        if (lv >= 2) note = { warn: true, b: this._t("closed_t"), r: this._t("closed_r"), s: [this._t("closed_s", { k: kn(worst.k), v: fmt(worst) }), this._best(lead, fl)].filter(Boolean).join(" ") };
        else note = { b: this._t("good_t"), r: this._t("good_r"), s: this._t(lv ? "fair_s" : "good_s") };
      } else if (open) {
        const a = co2 && this._at(w.last_changed, "co2");
        if (co2 && co2.v < 700) note = { b: this._t("aired_t"), r: this._t("aired_r"), s: this._t("aired_s") };
        else note = { b: this._t("airing_t"), r: this._t("airing_r"), s: co2 && a && a > co2.v ? this._t("airing_s", { a: nf(a), b: `${nf(co2.v)} ppm` }) : "" };
      } else if (m.radon && m.radon.lv >= 2) note = { warn: true, b: this._t("radon_t", { v: fmt(m.radon) }), r: this._t("radon_r", { v: fmt(m.radon) }), s: this._t("radon_s") };
      else if (co2 && co2.v >= 1000) {
        note = outBad
          ? { warn: co2.lv >= 2, b: this._t("short_t", { n: 5 }), r: this._t("short_r", { n: 5 }), s: this._t("short_s", { k: kn(o.k), v: fmt(o) }) }
          : { warn: co2.lv >= 2, b: this._t("open_t", { n: airMin(co2.v) }), r: this._t("open_r", { n: airMin(co2.v) }), s: this._t("open_s", { v: fmt(co2) }) };
      } else if (pm) note = { warn: true, b: this._t("pm_t", { v: `${kn(pm.k)} ${fmt(pm)}` }), r: this._t("pm_r"), s: this._t(outBad ? "pm_in_s" : "pm_s") };
      else if (m.voc && m.voc.lv >= 2) note = { warn: true, b: this._t("voc_t", { v: fmt(m.voc) }), r: this._t("voc_r", { v: fmt(m.voc) }), s: this._t("voc_s") };
      else if (outBad) note = { b: this._t("closed_t"), r: this._t("closed_r"), s: this._t("closed_s", { k: kn(o.k), v: fmt(o) }) };
      else if (co2 && lead.k === "co2" && this._rise(now)) note = { b: this._t("rise_t", { time: WI.time(this._rise(now), fl) }), r: this._t("rise_r", { time: WI.time(this._rise(now), fl) }), s: this._t("rise_s", { v: fmt(co2) }) };
      else if (hum && hum.v > 70) note = { b: this._t("humid_t", { v: fmt(hum) }), r: this._t("humid_r", { v: fmt(hum) }), s: this._t("humid_s") };
      else if (hum && hum.v < 30) note = { b: this._t("dry_t", { v: fmt(hum) }), r: this._t("dry_r", { v: fmt(hum) }), s: this._t("dry_s") };
      E.note.hidden = !note;
      if (note) { E.note.classList.toggle("warn", !!note.warn); E.nb.textContent = note.b; E.ns.textContent = note.s || ""; E.ns.hidden = !note.s; }
      E.adv.textContent = note ? note.r || note.b : this._t(`lv_${lv}`);
      E.adv.title = E.adv.textContent; // the whole advice when a row cuts it
      E.adv.classList.toggle("warn", !!note?.warn);

      // The drawing: specks for the particles, haze for the CO₂, beads on the glass when humid.
      const p25 = m.pm25?.v ?? (m.pm10 ? m.pm10.v / 2.2 : m.pm1 ? m.pm1.v * 1.4 : m.aqi ? m.aqi.v / 3 : null);
      const n = p25 === null ? 0 : clamp(Math.round(p25 / 2.5), 1, 24);
      E.motes.forEach((x, i) => x.classList.toggle("on", i < n));
      const hz = co2 ? clamp((co2.v - 500) / 1500, 0, 1) * 0.55 : m.aqi ? clamp((m.aqi.v - 40) / 160, 0, 1) * 0.45 : lv * 0.12;
      card.style.setProperty("--hz", hz.toFixed(3));
      card.className = `l${lv} f-${LY.of(c)}${out ? " out" : ""}${open ? " open" : ""}${hum && hum.v > 65 ? " wet" : ""}${dark ? "" : " lt"}`;
      card.classList.toggle("still", c.animations === false || reduceMotion());
      this._pause();
      this._sheetView?.refresh();
    }

    /* The fullscreen view: each measure over the chosen range, against its levels, and the airings. */
    _sheet() {
      const h = this._hass, c = this._config, E = this._e, lead = this._measures().lead, lv = lead?.lv ?? 0, fl = WI.fmtLang(h, c);
      return {
        name: E.tt.textContent, sub: lead ? this._t(`lv_${lv}`) : "", rgb: RGB[lv], light: !isDark(h, c),
        big: lead ? new Intl.NumberFormat(fl, { maximumFractionDigits: lead.v < 10 ? 1 : 0 }).format(lead.v) : "", unit: lead ? lead.u : "",
        chips: [lead && [this._t(`k_${lead.k}`), "c"], ...[...E.ms.children].map((x) => [x.textContent]), !E.note.hidden && [E.nb.textContent, E.note.classList.contains("warn") ? "warn" : ""]],
        ranges: ["24h", "7d", "30d"], range: "24h", entity: lead?.id || c.entity, build: (k, t0, t1) => this._sheetBuild(k, t0, t1),
      };
    }

    async _sheetBuild(k, t0, t1) {
      const h = this._hass, c = this._config, lg = this._lg, fl = WI.fmtLang(h, c), t = (x, v) => this._t(x, v), m = this._measures(), lead = m.lead;
      if (!lead) return [SHV.empty(lg)];
      const keys = [lead.k, ...KEYS.filter((x) => m[x] && x !== lead.k)].slice(0, 3), ids = keys.map((x) => m[x].id), win = c.window_entity;
      const ser = {};
      if (k === "30d") {
        const r = await SHV.stat(h, ids, t0, t1, "hour");
        ids.forEach((id) => { ser[id] = (r[id] || []).map((x) => [(typeof x.start === "number" ? x.start : Date.parse(x.start)) + HR / 2, num(x.mean)]).filter((x) => x[1] !== null); });
      } else {
        const r = await SHV.hist(h, ids, t0, t1);
        ids.forEach((id) => { ser[id] = r[id].filter((x) => x.v !== null).map((x) => [x.t, x.v]); });
      }
      const wins = win && h.states[win] ? (await SHV.hist(h, [win], t0, t1))[win] : [];
      const nf = (v) => new Intl.NumberFormat(fl, { maximumFractionDigits: v < 10 ? 1 : 0 }).format(v);
      const when = (x) => `${new Date(x).toLocaleDateString(fl, { weekday: "short", day: "numeric", month: "short" })} ${WI.time(x, fl)}`;
      const L = ser[lead.id] || [], fq = (v) => `${nf(v)} ${lead.u}`.trim();
      if (L.length < 2) return [SHV.ins(t("q_ins", { r: SHV.rl(lg, k), p: "–" })), SHV.empty(lg)];
      // Time at each level, weighting each reading by how long it lasted.
      const dur = [0, 0, 0, 0];
      L.forEach((p, i) => { const lv = levelOf(lead.k, p[1], lead.u) ?? 0; dur[lv] += (L[i + 1]?.[0] ?? t1) - p[0]; });
      const tot = dur.reduce((a, b) => a + b, 0) || 1, peak = L.reduce((a, b) => (b[1] > a[1] ? b : a));
      let ins = t("q_ins", { r: SHV.rl(lg, k), p: Math.round((dur[0] / tot) * 100) }) + t("q_peak", { v: fq(peak[1]), when: when(peak[0]) });
      // Each airing: the window open, and how far the CO₂ fell in that time.
      const airs = [];
      let open = null;
      for (const w of wins) { if (w.s === "on" && open === null) open = w.t; else if (w.s === "off" && open !== null) { airs.push([open, w.t]); open = null; } }
      if (open !== null) airs.push([open, t1]);
      const co2 = m.co2 ? ser[m.co2.id] : null, drop = (a, b) => { const q = co2.filter((p) => p[0] >= a - 5 * MIN && p[0] <= b + 10 * MIN).map((p) => p[1]); return q.length > 1 ? Math.max(0, q[0] - Math.min(...q)) : null; };
      const drops = co2 ? airs.map(([a, b]) => drop(a, b)).filter((d) => d !== null) : [];
      if (drops.length) ins += t("q_aired", { n: drops.length, d: `${nf(drops.reduce((a, b) => a + b, 0) / drops.length)} ${m.co2.u}` });
      const out = [SHV.ins(ins)];
      for (const key of keys) {
        const x = m[key], lvs = key === "hum" ? null : levelBands(key, x.u);
        const bands = key === "hum" ? [{ a: 40, b: 60, rgb: RGB[0] }] : lvs.map((v, i) => ({ a: i ? lvs[i - 1] : 0, b: v, rgb: RGB[i] })).concat([{ a: lvs[2], b: lvs[2] * 3, rgb: RGB[3] }]);
        out.push(SHV.box(t(`k_${key}`), SHV.line({ t0, t1, min: 0, series: [{ pts: ser[x.id], rgb: RGB[levelOf(key, x.v, x.u) ?? 0], area: true }], bands, marks: key === lead.k ? airs.map(([a, b]) => ({ t: a, rgb: "125,211,252", tip: t("q_open", { d: WI.dur(b - a, lg) }) })) : [], fmt: (v) => `${nf(v)} ${x.u}`.trim(), h: key === lead.k ? 230 : 170 })));
      }
      if (k !== "24h") {
        const hrs = Array.from({ length: 24 }, (_, i) => ({ l: String(i), s: 0, n: 0 }));
        L.forEach((p) => { const b = hrs[new Date(p[0]).getHours()]; b.s += p[1]; b.n++; });
        const cats = hrs.map((b, i) => { const v = b.n ? b.s / b.n : 0; return { l: b.l, v, rgb: RGB[levelOf(lead.k, v, lead.u) ?? 0], tip: `${WI.hour(i, fl)} · ${fq(v)}` }; });
        out.push(SHV.box(t("q_hours"), SHV.bars({ cats, fmt: (v) => nf(v), h: 160 })));
      }
      const avg = L.reduce((a, p) => a + p[1], 0) / L.length;
      out.push(SHV.box(t("q_sum"), SHV.stats([
        { l: t("q_s_avg"), v: fq(avg), c: RGB[levelOf(lead.k, avg, lead.u) ?? 0] },
        { l: t("q_s_max"), v: fq(peak[1]), s: when(peak[0]), c: RGB[levelOf(lead.k, peak[1], lead.u) ?? 0] },
        { l: t("q_s_clean"), v: `${Math.round((dur[0] / tot) * 100)} %`, c: RGB[0] },
        airs.length ? { l: t("q_air"), v: String(airs.length) } : null,
      ])));
      if (airs.length) out.push(SHV.box(t("q_air"), SHV.list(airs.slice(-12).reverse().map(([a, b]) => { const d = co2 ? drop(a, b) : null; return { b: when(a), s: WI.dur(b - a, lg), v: d !== null ? `−${nf(d)} ${m.co2.u}` : "", c: "125,211,252" }; }))));
      return out;
    }

    /* The CO₂ when the window opened, from the history. */
    _at(when, k) {
      const t = Date.parse(when);
      if (this._measures().lead?.k !== k || isNaN(t)) return null;
      let v = null;
      for (const p of this._pts) { if (p.t > t) break; v = p.v; }
      return v;
    }

    /* When CO₂ will reach 1000 ppm at the pace of the last 45 minutes, if within 3 hours. */
    _rise(now) {
      const p = this._pts.filter((x) => x.t >= now - 45 * MIN);
      if (p.length < 3 || p.at(-1).t - p[0].t < 20 * MIN) return null;
      const n = p.length, mt = p.reduce((a, x) => a + x.t, 0) / n, mv = p.reduce((a, x) => a + x.v, 0) / n;
      const slope = p.reduce((a, x) => a + (x.t - mt) * (x.v - mv), 0) / p.reduce((a, x) => a + (x.t - mt) ** 2, 0);
      const v = p.at(-1).v;
      if (!(slope > 0) || v >= 1000 || v < 600) return null;
      const t = now + (1000 - v) / slope;
      return t - now <= 3 * HR && t - now >= 15 * MIN ? t : null;
    }

    /* Outdoors: the hour of the day that is usually cleanest, over the last week, if it beats now. */
    _best(lead, fl) {
      const by = Array.from({ length: 24 }, () => [0, 0, new Set()]);
      for (const p of this._pts) { const d = new Date(p.t), b = by[d.getHours()]; b[0] += p.v; b[1]++; b[2].add(d.getDate()); }
      let best = -1, bv = Infinity;
      by.forEach(([s, n, days], hr) => { if (days.size >= 3 && s / n < bv) { bv = s / n; best = hr; } });
      if (best < 0 || levelOf(lead.k, bv, lead.u) >= lead.lv) return "";
      const t = new Date(); t.setMinutes(0, 0, 0);
      while (t.getHours() !== best) t.setTime(t.getTime() + HR);
      return this._t("best_s", { time: WI.time(t.getTime(), fl) });
    }
  }

  const ED_DEF = { theme: "auto", language: "auto", place: "auto", layout: "auto" };
  const edSchema = (lg) => {
    const sel = (o) => ({ select: { mode: "dropdown", options: o.map(([value, label]) => ({ value, label })) } });
    return [
      { name: "entity", required: true, selector: { entity: { domain: "sensor" } } },
      { name: "outdoor_entity", selector: { entity: { domain: "sensor" } } },
      { name: "window_entity", selector: { entity: { domain: "binary_sensor" } } },
      { type: "grid", name: "", flatten: true, schema: [
        { name: "place", selector: sel([["auto", T(lg, "o_auto")], ["indoor", T(lg, "o_indoor")], ["outdoor", T(lg, "o_outdoor")]]) },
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
  class AirWowEditor extends HTMLElement {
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

  if (!customElements.get("air-wow-editor")) customElements.define("air-wow-editor", AirWowEditor);
  if (!customElements.get("air-wow-card")) {
    globalThis.__wowDevice.card(AirWowCard); // a format per device
    customElements.define("air-wow-card", AirWowCard);
    window.customCards = window.customCards || [];
    window.customCards.push({ type: "air-wow-card", name: "Air WOW Card", description: T(WI.haLang(), "card_desc"), preview: true });
    console.info(`%c AIR-WOW-CARD %c v${AIR_VERSION} `, "background:#FF7A00;color:#fff;border-radius:3px 0 0 3px;padding:2px 4px", "background:#0f172a;color:#fff;border-radius:0 3px 3px 0;padding:2px 4px");
  }
})();
