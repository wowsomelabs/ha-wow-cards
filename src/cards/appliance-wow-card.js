/*
 * Appliance WOW Card
 * WOW moment: the washing machine on the card turns its drum while it washes, heats its water,
 * spins and, in a washer-dryer, dries, with how long is left and when it will finish, learnt from its own past cycles.
 * When it is done it says so, and if the laundry is still inside an hour later it says that too.
 * All of it from a smart plug's power alone; an appliance with its own integration works as well.
 *
 * Washing machines, dryers, dishwashers and ovens. The cycles come from the plug's history (the
 * last 30 days), so the card knows the usual length and cost from the first day. The cost uses the
 * shared electricity price of the WOW Cards settings, hour by hour with a time-of-use tariff, which
 * also tells when the next cheap hours start. The DOM is built with createElement and textContent.
 */
(() => {
  const AP_VERSION = "1.0.0";
  const WI = globalThis.__wowI18n; // from wow-core.js (deps: ["core"])
  const WS = globalThis.__wowSettings;
  const LY = globalThis.__wowLayout; // from wow-layout.js (deps: ["layout"])
  const TOU = globalThis.__wowTariff; // from wow-tariff.js (deps: ["tariff"])
  const SHV = globalThis.__wowSheet; // from wow-sheet.js (deps: ["sheet"])
  const MIN = 60e3, HR = 3600e3, DAY = 864e5;
  const ON = 25; // watts: above this the appliance is working, below it is on standby or off
  const OFF = 2; // watts: below this the plug or the appliance is off
  const HEAT = 800; // watts: a heating element
  const HEAVY = 500; // watts: a block this strong late in a cycle (spin, last heating) ends it
  const END = { washer: 5, dryer: 5, dishwasher: 15, oven: 10 }; // minutes below ON before a cycle is over
  const KINDS = ["washer", "dryer", "dishwasher", "oven"];
  const KIND_RE = [
    ["dishwasher", /dish|lavavaj|rentaplat|sp[üu]lmasch|vaatwas|洗碗/i],
    ["washer", /lavasec|(wash|lavador|rentador|wasch|wasmach|was|洗衣).*(dry|secad|assecad|trockn|dro[og]|烘)/i], // a washer-dryer
    ["dryer", /dryer|secador|secadora|assecador|trockn|droger|烘干/i],
    ["washer", /wash|lavador|lavadora|rentador|wasch|wasmach|洗衣/i],
    ["oven", /oven|horno|\bforn|backofen|烤箱/i],
  ];
  // Status sensors of appliances with their own integration (Home Connect, LG, Samsung, Miele…).
  const ST_PAUSE = /paus/i, ST_DONE = /finish|end|complete|done|unload/i, ST_RUN = /run|wash|rins|spin|dry|heat|cook|bak|in_use|^on$|active|program|clean|start|delay|cool/i;
  const RGB = { washer: "56,189,248", dryer: "251,146,60", dishwasher: "45,212,191", oven: "248,113,113", heat: "251,146,60", ok: "74,222,128", warn: "245,158,11" };

  const I18N = {
    en: {
      plug_off: "The plug is off", plug_on: "Turn on",
      k_washer: "Washing machine", k_dryer: "Dryer", k_dishwasher: "Dishwasher", k_oven: "Oven",
      ph_heat: "Heating the water", ph_wash: "Washing", ph_spin: "Spinning", ph_end: "Finishing", ph_dry: "Drying", ph_cool: "Cooling down",
      ph_oheat: "Heating up", ph_hold: "Holding the temperature", ph_pause: "Paused",
      left_s: "Done at about {time}", almost: "Almost done", since: "On for {t}", learn: "It learns how long it takes after its first full cycle",
      done: "Done!", done_s: "Finished at {time} · took {d}",
      wait_washer_t: "The laundry has been waiting for {t}", wait_washer_s: "Hang it out soon, before it starts to smell damp.",
      wait_dryer_t: "The laundry has been in the dryer for {t}", wait_dryer_s: "Take it out now and it will crease less.",
      wait_dried_t: "The dry laundry has been waiting for {t}", wait_dried_s: "Take it out now and it will crease less.",
      wait_r: "Laundry waiting {t}",
      long_oven_t: "It has been on for {t}", long_oven_s: "Is it meant to be on?",
      off: "Off", on: "On, ready", last: "Last time: {when} · {d}", month: { one: "This month: {n} time", other: "This month: {n} times" },
      w_today: "today {time}", w_yday: "yesterday {time}", w_now: "{w} now", so_far: "{v} so far",
      cheap: "Cheaper from {time}: {c} instead of {c2}", cheap_now: "Now is the cheapest time to use it",
      none_t: "Choose the appliance", none_s: "Pick the power sensor of its smart plug, or its own status sensor, in the editor.", not_found: "Entity not found: {id}",
      l_entity: "Power sensor of its plug, or its status", l_kind: "Appliance", l_door_entity: "Door sensor (optional)", l_price: "Price per kWh (empty: the shared one)",
      card_desc: "Washing machine, dryer, dishwasher or oven: how long is left, what it costs, and a nudge when the laundry is still inside. With just a smart plug.",
    },
    es: {
      plug_off: "El enchufe está apagado", plug_on: "Encender",
      k_washer: "Lavadora", k_dryer: "Secadora", k_dishwasher: "Lavavajillas", k_oven: "Horno",
      ph_heat: "Calentando el agua", ph_wash: "Lavando", ph_spin: "Centrifugando", ph_end: "Terminando", ph_dry: "Secando", ph_cool: "Enfriando",
      ph_oheat: "Calentando", ph_hold: "Manteniendo la temperatura", ph_pause: "En pausa",
      left_s: "Acaba hacia las {time}", almost: "Casi está", since: "Encendido desde hace {t}", learn: "Aprende cuánto tarda en cuanto acabe su primer ciclo",
      done: "¡Ha terminado!", done_s: "Acabó a las {time} · tardó {d}",
      wait_washer_t: "La ropa lleva {t} esperando", wait_washer_s: "Tiéndela pronto, antes de que huela a humedad.",
      wait_dryer_t: "La ropa lleva {t} en la secadora", wait_dryer_s: "Sácala ahora y se arrugará menos.",
      wait_dried_t: "La ropa seca lleva {t} esperando", wait_dried_s: "Sácala ahora y se arrugará menos.",
      wait_r: "Ropa esperando {t}",
      long_oven_t: "Lleva {t} encendido", long_oven_s: "¿Seguro que tiene que estar encendido?",
      off: "Apagado", off_washer: "Apagada", off_dryer: "Apagada", on: "Encendido, en espera", on_washer: "Encendida, en espera", on_dryer: "Encendida, en espera",
      last: "La última vez: {when} · {d}", month: { one: "Este mes: {n} vez", other: "Este mes: {n} veces" },
      w_today: "hoy a las {time}", w_yday: "ayer a las {time}", w_now: "{w} ahora", so_far: "{v} hasta ahora",
      cheap: "Más barato desde las {time}: {c} en vez de {c2}", cheap_now: "Ahora es la hora más barata para ponerla", cheap_now_dishwasher: "Ahora es la hora más barata para ponerlo",
      none_t: "Elige el electrodoméstico", none_s: "En el editor, elige el sensor de potencia de su enchufe o su propio sensor de estado.", not_found: "No encuentro la entidad {id}",
      l_entity: "Sensor de potencia de su enchufe, o su estado", l_kind: "Electrodoméstico", l_door_entity: "Sensor de la puerta (opcional)", l_price: "Precio por kWh (vacío: el compartido)",
      card_desc: "Lavadora, secadora, lavavajillas u horno: cuánto le falta, lo que cuesta y un aviso si la ropa sigue dentro. Solo con un enchufe inteligente.",
    },
    ca: {
      plug_off: "L'endoll està apagat", plug_on: "Encén",
      k_washer: "Rentadora", k_dryer: "Assecadora", k_dishwasher: "Rentaplats", k_oven: "Forn",
      ph_heat: "Escalfant l'aigua", ph_wash: "Rentant", ph_spin: "Centrifugant", ph_end: "Acabant", ph_dry: "Assecant", ph_cool: "Refredant",
      ph_oheat: "Escalfant", ph_hold: "Mantenint la temperatura", ph_pause: "En pausa",
      left_s: "Acaba cap a les {time}", almost: "Gairebé està", since: "Encès des de fa {t}", learn: "Aprèn quant triga quan acabi el primer cicle",
      done: "Ha acabat!", done_s: "Ha acabat a les {time} · ha trigat {d}",
      wait_washer_t: "La roba fa {t} que espera", wait_washer_s: "Estén-la aviat, abans que faci olor d'humitat.",
      wait_dryer_t: "La roba fa {t} que és a l'assecadora", wait_dryer_s: "Treu-la ara i s'arrugarà menys.",
      wait_dried_t: "La roba seca fa {t} que espera", wait_dried_s: "Treu-la ara i s'arrugarà menys.",
      wait_r: "Roba esperant {t}",
      long_oven_t: "Fa {t} que és encès", long_oven_s: "Segur que ha d'estar encès?",
      off: "Apagat", off_washer: "Apagada", off_dryer: "Apagada", on: "Encès, en espera", on_washer: "Encesa, en espera", on_dryer: "Encesa, en espera",
      last: "L'última vegada: {when} · {d}", month: { one: "Aquest mes: {n} vegada", other: "Aquest mes: {n} vegades" },
      w_today: "avui a les {time}", w_yday: "ahir a les {time}", w_now: "{w} ara", so_far: "{v} fins ara",
      cheap: "Més barat des de les {time}: {c} en lloc de {c2}", cheap_now: "Ara és l'hora més barata per posar-la", cheap_now_dishwasher: "Ara és l'hora més barata per posar-lo",
      none_t: "Tria l'electrodomèstic", none_s: "A l'editor, tria el sensor de potència del seu endoll o el seu propi sensor d'estat.", not_found: "No trobo l'entitat {id}",
      l_entity: "Sensor de potència del seu endoll, o el seu estat", l_kind: "Electrodomèstic", l_door_entity: "Sensor de la porta (opcional)", l_price: "Preu per kWh (buit: el compartit)",
      card_desc: "Rentadora, assecadora, rentaplats o forn: quant li falta, el que costa i un avís si la roba encara és a dins. Només amb un endoll intel·ligent.",
    },
    de: {
      plug_off: "Die Steckdose ist aus", plug_on: "Einschalten",
      k_washer: "Waschmaschine", k_dryer: "Trockner", k_dishwasher: "Geschirrspüler", k_oven: "Backofen",
      ph_heat: "Heizt das Wasser", ph_wash: "Wäscht", ph_spin: "Schleudert", ph_end: "Fast fertig", ph_dry: "Trocknet", ph_cool: "Kühlt ab",
      ph_oheat: "Heizt auf", ph_hold: "Hält die Temperatur", ph_pause: "Pausiert",
      left_s: "Fertig gegen {time}", almost: "Gleich fertig", since: "Seit {t} an", learn: "Nach dem ersten vollen Durchgang weiß sie, wie lange es dauert",
      done: "Fertig!", done_s: "Fertig um {time} · Dauer {d}",
      wait_washer_t: "Die Wäsche wartet seit {t}", wait_washer_s: "Bald aufhängen, bevor sie muffig riecht.",
      wait_dryer_t: "Die Wäsche liegt seit {t} im Trockner", wait_dryer_s: "Jetzt herausnehmen, dann knittert sie weniger.",
      wait_dried_t: "Die trockene Wäsche wartet seit {t}", wait_dried_s: "Jetzt herausnehmen, dann knittert sie weniger.",
      wait_r: "Wäsche wartet {t}",
      long_oven_t: "Seit {t} an", long_oven_s: "Soll er wirklich an sein?",
      off: "Aus", on: "An, bereit", last: "Zuletzt: {when} · {d}", month: { one: "Diesen Monat: {n}-mal", other: "Diesen Monat: {n}-mal" },
      w_today: "heute {time}", w_yday: "gestern {time}", w_now: "{w} jetzt", so_far: "{v} bisher",
      cheap: "Günstiger ab {time}: {c} statt {c2}", cheap_now: "Jetzt ist die günstigste Zeit dafür",
      none_t: "Gerät wählen", none_s: "Wähle im Editor den Leistungssensor seiner Steckdose oder seinen eigenen Statussensor.", not_found: "Entität nicht gefunden: {id}",
      l_entity: "Leistungssensor der Steckdose oder Status", l_kind: "Gerät", l_door_entity: "Türsensor (optional)", l_price: "Preis pro kWh (leer: der gemeinsame)",
      card_desc: "Waschmaschine, Trockner, Geschirrspüler oder Backofen: wie lange noch, was es kostet, und ein Hinweis, wenn die Wäsche noch drin ist. Nur mit einer smarten Steckdose.",
    },
    nl: {
      plug_off: "De stekker staat uit", plug_on: "Aanzetten",
      k_washer: "Wasmachine", k_dryer: "Droger", k_dishwasher: "Vaatwasser", k_oven: "Oven",
      ph_heat: "Water opwarmen", ph_wash: "Wassen", ph_spin: "Centrifugeren", ph_end: "Afronden", ph_dry: "Drogen", ph_cool: "Afkoelen",
      ph_oheat: "Opwarmen", ph_hold: "Op temperatuur houden", ph_pause: "Gepauzeerd",
      left_s: "Klaar rond {time}", almost: "Bijna klaar", since: "Aan sinds {t}", learn: "Na de eerste volledige cyclus weet hij hoe lang het duurt",
      done: "Klaar!", done_s: "Klaar om {time} · duurde {d}",
      wait_washer_t: "De was wacht al {t}", wait_washer_s: "Hang hem snel op, voordat hij muf gaat ruiken.",
      wait_dryer_t: "De was zit al {t} in de droger", wait_dryer_s: "Haal hem er nu uit, dan kreukt hij minder.",
      wait_dried_t: "De droge was wacht al {t}", wait_dried_s: "Haal hem er nu uit, dan kreukt hij minder.",
      wait_r: "Was wacht {t}",
      long_oven_t: "Staat al {t} aan", long_oven_s: "Moet hij echt aan staan?",
      off: "Uit", on: "Aan, klaar", last: "Laatst: {when} · {d}", month: { one: "Deze maand: {n} keer", other: "Deze maand: {n} keer" },
      w_today: "vandaag {time}", w_yday: "gisteren {time}", w_now: "{w} nu", so_far: "{v} tot nu toe",
      cheap: "Goedkoper vanaf {time}: {c} in plaats van {c2}", cheap_now: "Nu is het goedkoopste moment ervoor",
      none_t: "Kies het apparaat", none_s: "Kies in de editor de vermogenssensor van de slimme stekker, of de eigen statussensor.", not_found: "Entiteit niet gevonden: {id}",
      l_entity: "Vermogenssensor van de stekker, of de status", l_kind: "Apparaat", l_door_entity: "Deursensor (optioneel)", l_price: "Prijs per kWh (leeg: de gedeelde)",
      card_desc: "Wasmachine, droger, vaatwasser of oven: hoe lang nog, wat het kost, en een seintje als de was er nog in zit. Met alleen een slimme stekker.",
    },
    "zh-Hans": {
      plug_off: "插座已关闭", plug_on: "打开",
      k_washer: "洗衣机", k_dryer: "烘干机", k_dishwasher: "洗碗机", k_oven: "烤箱",
      ph_heat: "正在加热水", ph_wash: "正在洗涤", ph_spin: "正在脱水", ph_end: "即将结束", ph_dry: "正在烘干", ph_cool: "正在冷却",
      ph_oheat: "正在预热", ph_hold: "保持温度", ph_pause: "已暂停",
      left_s: "约 {time} 完成", almost: "快好了", since: "已开启 {t}", learn: "完成第一个完整周期后，就会知道需要多久",
      done: "完成啦！", done_s: "{time} 完成 · 用时 {d}",
      wait_washer_t: "衣服已经等了 {t}", wait_washer_s: "尽快晾起来，免得有潮味。",
      wait_dryer_t: "衣服已在烘干机里放了 {t}", wait_dryer_s: "现在取出，衣服会少些褶皱。",
      wait_dried_t: "烘干的衣服已经等了 {t}", wait_dried_s: "现在取出，衣服会少些褶皱。",
      wait_r: "衣服已等 {t}",
      long_oven_t: "已经开了 {t}", long_oven_s: "确定需要一直开着吗？",
      off: "已关闭", on: "已开启，待机中", last: "上次：{when} · {d}", month: "本月：{n} 次",
      w_today: "今天 {time}", w_yday: "昨天 {time}", w_now: "当前 {w}", so_far: "目前 {v}",
      cheap: "{time} 起更便宜：{c}，现在要 {c2}", cheap_now: "现在是最便宜的时段",
      none_t: "选择电器", none_s: "在编辑器中选择其智能插座的功率传感器，或电器自带的状态传感器。", not_found: "找不到实体：{id}",
      l_entity: "插座的功率传感器，或其状态", l_kind: "电器", l_door_entity: "门传感器（可选）", l_price: "每千瓦时电价（留空：使用共享电价）",
      card_desc: "洗衣机、烘干机、洗碗机或烤箱：还剩多久、花了多少钱，衣服还没取出时会提醒你。只需一个智能插座。",
    },
  };

  /* The fullscreen view's texts. */
  const SHT = {
    en: {
      a_runs: { one: "In {r} it ran <b>once</b>: {e}.", other: "In {r} it ran <b>{n} times</b>: {e}." }, a_none: "It has not run in {r}.",
      a_usual: " A cycle usually takes <b>{d}</b> and uses {e}.", a_more: " That is {n} more than the period before.", a_less: " That is {n} fewer than the period before.", a_same: " As many as the period before.",
      a_dried: { one: " Once it also dried the laundry.", other: " {n} times it also dried the laundry." }, a_kept: " Home Assistant keeps its readings from {date}, so it counts from there.",
      a_day: "Each day", a_week: "Each week", a_last: "Last cycle · {when}", a_hours: "When it starts", a_list: "Cycles", a_sum: "Summary",
      a_s_n: "Cycles", a_s_e: "Energy", a_s_c: "Cost", a_s_d: "Usual length", a_s_p: "Per cycle", a_s_l: "Longest",
      a_tip: { one: "{n} cycle", other: "{n} cycles" }, a_dry: "with drying",
    },
    es: {
      a_runs: { one: "En {r} se ha puesto <b>una vez</b>: {e}.", other: "En {r} se ha puesto <b>{n} veces</b>: {e}." }, a_none: "No se ha puesto en {r}.",
      a_usual: " Un ciclo suele durar <b>{d}</b> y gasta {e}.", a_more: " Son {n} más que en el periodo anterior.", a_less: " Son {n} menos que en el periodo anterior.", a_same: " Las mismas que en el periodo anterior.",
      a_dried: { one: " Una vez también secó la ropa.", other: " {n} veces también secó la ropa." }, a_kept: " Home Assistant guarda sus lecturas desde el {date}, así que cuenta desde ahí.",
      a_day: "Cada día", a_week: "Cada semana", a_last: "Último ciclo · {when}", a_hours: "A qué hora se pone", a_list: "Ciclos", a_sum: "Resumen",
      a_s_n: "Ciclos", a_s_e: "Energía", a_s_c: "Coste", a_s_d: "Duración habitual", a_s_p: "Por ciclo", a_s_l: "El más largo",
      a_tip: { one: "{n} ciclo", other: "{n} ciclos" }, a_dry: "con secado",
    },
    ca: {
      a_runs: { one: "En {r} s'ha posat <b>una vegada</b>: {e}.", other: "En {r} s'ha posat <b>{n} vegades</b>: {e}." }, a_none: "No s'ha posat en {r}.",
      a_usual: " Un cicle sol durar <b>{d}</b> i gasta {e}.", a_more: " Són {n} més que en el període anterior.", a_less: " Són {n} menys que en el període anterior.", a_same: " Les mateixes que en el període anterior.",
      a_dried: { one: " Una vegada també va assecar la roba.", other: " {n} vegades també va assecar la roba." }, a_kept: " Home Assistant desa les lectures des del {date}, així que compta des d'allà.",
      a_day: "Cada dia", a_week: "Cada setmana", a_last: "Últim cicle · {when}", a_hours: "A quina hora es posa", a_list: "Cicles", a_sum: "Resum",
      a_s_n: "Cicles", a_s_e: "Energia", a_s_c: "Cost", a_s_d: "Durada habitual", a_s_p: "Per cicle", a_s_l: "El més llarg",
      a_tip: { one: "{n} cicle", other: "{n} cicles" }, a_dry: "amb assecat",
    },
    de: {
      a_runs: { one: "In {r} lief sie <b>einmal</b>: {e}.", other: "In {r} lief sie <b>{n}-mal</b>: {e}." }, a_none: "In {r} lief sie nicht.",
      a_usual: " Ein Durchgang dauert meist <b>{d}</b> und braucht {e}.", a_more: " Das sind {n} mehr als im Zeitraum davor.", a_less: " Das sind {n} weniger als im Zeitraum davor.", a_same: " So oft wie im Zeitraum davor.",
      a_dried: { one: " Einmal hat sie die Wäsche auch getrocknet.", other: " {n}-mal hat sie die Wäsche auch getrocknet." }, a_kept: " Home Assistant speichert die Messwerte ab dem {date}, daher zählt sie ab dort.",
      a_day: "Jeder Tag", a_week: "Jede Woche", a_last: "Letzter Durchgang · {when}", a_hours: "Wann sie startet", a_list: "Durchgänge", a_sum: "Übersicht",
      a_s_n: "Durchgänge", a_s_e: "Energie", a_s_c: "Kosten", a_s_d: "Übliche Dauer", a_s_p: "Pro Durchgang", a_s_l: "Längster",
      a_tip: { one: "{n} Durchgang", other: "{n} Durchgänge" }, a_dry: "mit Trocknen",
    },
    nl: {
      a_runs: { one: "In {r} draaide hij <b>één keer</b>: {e}.", other: "In {r} draaide hij <b>{n} keer</b>: {e}." }, a_none: "In {r} heeft hij niet gedraaid.",
      a_usual: " Een cyclus duurt meestal <b>{d}</b> en gebruikt {e}.", a_more: " Dat is {n} meer dan de periode ervoor.", a_less: " Dat is {n} minder dan de periode ervoor.", a_same: " Even vaak als de periode ervoor.",
      a_dried: { one: " Eén keer droogde hij ook de was.", other: " {n} keer droogde hij ook de was." }, a_kept: " Home Assistant bewaart de metingen vanaf {date}, dus hij telt vanaf daar.",
      a_day: "Elke dag", a_week: "Elke week", a_last: "Laatste cyclus · {when}", a_hours: "Wanneer hij start", a_list: "Cycli", a_sum: "Overzicht",
      a_s_n: "Cycli", a_s_e: "Energie", a_s_c: "Kosten", a_s_d: "Gebruikelijke duur", a_s_p: "Per cyclus", a_s_l: "Langste",
      a_tip: { one: "{n} cyclus", other: "{n} cycli" }, a_dry: "met drogen",
    },
    "zh-Hans": {
      a_runs: "{r}内运行了 <b>{n} 次</b>：{e}。", a_none: "{r}内没有运行。",
      a_usual: "一个周期通常需要 <b>{d}</b>，耗电 {e}。", a_more: "比上一时段多 {n} 次。", a_less: "比上一时段少 {n} 次。", a_same: "与上一时段次数相同。",
      a_dried: "其中 {n} 次还烘干了衣服。", a_kept: "Home Assistant 从 {date} 起保存读数，因此从那时开始统计。",
      a_day: "每天", a_week: "每周", a_last: "上一个周期 · {when}", a_hours: "开始时间", a_list: "周期", a_sum: "概览",
      a_s_n: "周期", a_s_e: "电量", a_s_c: "费用", a_s_d: "通常时长", a_s_p: "每个周期", a_s_l: "最长",
      a_tip: "{n} 个周期", a_dry: "含烘干",
    },
  };
  for (const l in SHT) Object.assign(I18N[l], SHT[l]);
  const T = (lg, k, v) => WI.t(I18N, lg, k, v);

  const num = (v) => (v === null || v === undefined || v === "" || isNaN(Number(v)) ? null : Number(v));
  const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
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

  /* The kind of appliance, from its id, its name or its device's name. */
  function kindOf(h, id) {
    const st = h?.states?.[id], dev = h?.devices?.[h?.entities?.[id]?.device_id];
    const txt = [id, st?.attributes?.friendly_name, dev?.name_by_user, dev?.name].join(" ");
    return KIND_RE.find(([, re]) => re.test(txt))?.[0] || "washer";
  }

  /* The electricity price at a time: the card's own, or the shared one (fixed, by period or a sensor). */
  function priceFn(h, c) {
    const own = num(c.price);
    if (own !== null) return () => own;
    const p = WS.home?.price;
    if (!p || !p.tariff) return null;
    if (p.tariff === "tou" || p.tariff === "2.0td") { const u = TOU.of(p); return TOU.ok(u) ? (t) => TOU.px(u, t) : null; }
    if (p.tariff === "sensor") {
      const st = h.states[p.buy_price_entity], u = String(st?.attributes?.unit_of_measurement || "").toLowerCase();
      const v = num(st?.state) ?? num(p.buy_price), f = /mwh/.test(u) ? 0.001 : /kwh/.test(u) ? 1 : /wh/.test(u) ? 1000 : 1;
      return v === null ? null : () => v * f;
    }
    const v = num(p.buy_price);
    return v === null ? null : () => v;
  }

  /*
   * Cycles in a power series: one starts above ON watts and ends when it has been below ON for the
   * kind's END minutes. Each keeps its energy, its cost and its heavy blocks (HEAVY watts for 3
   * minutes or more), which tell where a cycle is. A long hot block late in a washer's cycle is a
   * washer-dryer drying (`dried`). `cur` is the cycle still running, if any.
   */
  function cyclesOf(pts, now, endMs, price) {
    const runs = [];
    let r = null, low = null;
    const close = (e) => { if (r.hb && r.hb.e - r.hb.s >= 3 * MIN) r.blocks.push(r.hb); r.hb = null; r.e = e; r.dried = !!driedIn(r, r.e - r.s); if (r.e - r.s >= 3 * MIN && r.wh >= 5) runs.push(r); r = null; low = null; };
    for (let i = 0; i < pts.length; i++) {
      const { t, v } = pts[i], t2 = i + 1 < pts.length ? pts[i + 1].t : now;
      if (r && low !== null && t - low >= endMs) close(low);
      if (v >= ON) { if (!r) r = { s: t, e: t, wh: 0, cost: 0, blocks: [], hb: null }; low = null; } else if (r && low === null) low = t;
      if (!r) continue;
      const wh = (v * (t2 - t)) / HR;
      r.wh += wh;
      if (price) r.cost += (wh / 1000) * (price(t) ?? 0);
      if (v >= HEAVY) { if (r.hb && t - r.hb.e <= MIN) { r.hb.e = t2; r.hb.hot ||= v >= HEAT; } else { if (r.hb && r.hb.e - r.hb.s >= 3 * MIN) r.blocks.push(r.hb); r.hb = { s: t, e: t2, hot: v >= HEAT }; } }
    }
    let cur = null;
    if (r) { if (low !== null && now - low >= endMs) close(low); else { cur = r; cur.e = now; } }
    return { runs, cur };
  }

  /* The drying block of a washer-dryer: hot, 8 minutes or more, and past 40% of a cycle of length `d`. */
  function driedIn(r, d) {
    return [...r.blocks, r.hb].find((b) => b && b.hot && b.e - b.s >= 8 * MIN && b.s - r.s > 0.4 * d);
  }

  /* How long is left: the usual length of its cycles, and once a late heavy block starts, what usually follows it. */
  function estimate(cur, past, now) {
    const ref = past.slice(-10), ds = ref.map((r) => r.e - r.s).filter((d) => d >= 10 * MIN);
    if (!ds.length) return null;
    const el = now - cur.s;
    let total = med(ds);
    if (el > total - MIN) total = ds.filter((d) => d > el + MIN).sort((a, b) => a - b)[0] ?? null;
    const tails = ref.map((r) => { const b = r.blocks.at(-1); return b && b.s - r.s > 0.4 * (r.e - r.s) ? r.e - b.s : null; }).filter(Boolean);
    const b = cur.hb && cur.hb.e - cur.hb.s >= MIN ? cur.hb : cur.blocks.at(-1);
    if (tails.length && b && b.s - cur.s > 0.4 * (total ?? el)) {
      const left = Math.max(0, med(tails) - (now - b.s));
      return { left, total: el + left, late: true };
    }
    return total === null ? { left: 0, total: el } : { left: total - el, total };
  }

  /* What it is doing, from the power now and how far into the cycle it is. */
  function phaseOf(kind, cur, w, est, now) {
    const p = est && est.total ? (now - cur.s) / est.total : null, heat = w >= HEAT;
    if (kind === "oven") return w >= 300 ? "oheat" : "hold";
    if (kind === "dryer") return p !== null && p > 0.85 && !heat ? "cool" : "dry";
    if (kind === "dishwasher") return heat ? "heat" : p !== null && p > 0.75 ? "dry" : "wash";
    if (heat && (p === null || p < 0.5)) return "heat";
    // A washer-dryer: steady heat after the wash is the drying, and the slow turns after it keep the laundry from creasing.
    if (heat && p !== null) return "dry";
    if (driedIn(cur, est?.total ?? now - cur.s)) return "cool";
    if (est?.late || (p !== null && p >= 0.5 && w >= 300)) return w >= 300 ? "spin" : "end";
    return "wash";
  }

  /* The drawing: a drum behind a round door, a dishwasher cut open, or an oven window. */
  function art(kind) {
    const s = sv("svg", { viewBox: "0 0 100 116", "aria-hidden": "true", class: "art" });
    const defs = sv("defs", {}, s);
    sv("rect", { x: 3, y: 3, width: 94, height: 110, rx: 12, class: "body" }, s);
    if (kind === "washer" || kind === "dryer") {
      sv("path", { d: "M3 26H97", class: "seam" }, s);
      sv("circle", { cx: 18, cy: 14.5, r: 5.5, class: "knob" }, s);
      sv("rect", { x: 56, y: 10, width: 30, height: 9, rx: 2.5, class: "lcd" }, s);
      const cp = sv("clipPath", { id: "win" }, defs);
      sv("circle", { cx: 50, cy: 69, r: 26 }, cp);
      sv("circle", { cx: 50, cy: 69, r: 34, class: "ring" }, s);
      sv("circle", { cx: 50, cy: 69, r: 27, class: "glass" }, s);
      const g = sv("g", { "clip-path": "url(#win)" }, s);
      sv("circle", { cx: 50, cy: 96, r: 30, class: "hglow" }, g);
      if (kind === "washer") {
        const w = sv("g", { class: "water" }, g);
        sv("path", { d: "M0 80q6-4 12 0t12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0V110H0z", class: "wv" }, w);
        for (const [x, r] of [[34, 2], [44, 1.6], [58, 2.2], [66, 1.4]]) sv("circle", { cx: x, cy: 79, r, class: "foam" }, w);
      }
      for (const x of [38, 50, 62]) sv("path", { d: `M${x} 88q3-5 0-10t0-10`, class: "air" }, g);
      const d = sv("g", { class: "drum" }, g);
      for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; sv("circle", { cx: (50 + 21 * Math.cos(a)).toFixed(1), cy: (69 + 21 * Math.sin(a)).toFixed(1), r: 1.3, class: "hole" }, d); }
      sv("path", { d: "M33 77c4-8 15-8 17 0s-8 10-17 0z", class: "cl c1" }, d);
      sv("path", { d: "M49 81c3-9 16-9 17-1s-10 9-17 1z", class: "cl c2" }, d);
      sv("path", { d: "M40 62c5-7 14-4 14 3s-11 7-14-3z", class: "cl c3" }, d);
      sv("path", { d: "M33 55a21 21 0 0 1 15-9", class: "shine" }, s);
    } else if (kind === "dishwasher") {
      sv("path", { d: "M3 20H97", class: "seam" }, s);
      sv("rect", { x: 62, y: 8, width: 24, height: 7, rx: 2, class: "lcd" }, s);
      sv("circle", { cx: 16, cy: 11.5, r: 3.5, class: "knob" }, s);
      sv("rect", { x: 30, y: 24, width: 40, height: 4, rx: 2, class: "seam fill" }, s);
      const cp = sv("clipPath", { id: "win" }, defs);
      sv("rect", { x: 12, y: 33, width: 76, height: 72, rx: 8 }, cp);
      sv("rect", { x: 12, y: 33, width: 76, height: 72, rx: 8, class: "glass" }, s);
      const g = sv("g", { "clip-path": "url(#win)" }, s);
      sv("rect", { x: 10, y: 70, width: 80, height: 40, class: "hglow" }, g);
      sv("path", { d: "M16 56H84M16 90H84", class: "rack" }, g);
      for (const x of [24, 38, 52, 66]) sv("rect", { x, y: 44, width: 9, height: 11, rx: 2, class: "cl c2" }, g);
      for (const x of [22, 31, 40, 49, 58, 67, 76]) sv("ellipse", { cx: x, cy: 78, rx: 3, ry: 11, class: "cl c1" }, g);
      for (const [x, dl] of [[24, 0], [36, 0.4], [50, 0.2], [62, 0.6], [74, 0.3]]) sv("circle", { cx: x, cy: 94, r: 1.6, class: "drop", style: `animation-delay:${dl}s` }, g);
      sv("rect", { x: 26, y: 95, width: 48, height: 3, rx: 1.5, class: "arm" }, g);
    } else {
      sv("path", { d: "M3 24H97", class: "seam" }, s);
      sv("circle", { cx: 17, cy: 13.5, r: 5, class: "knob" }, s);
      sv("circle", { cx: 83, cy: 13.5, r: 5, class: "knob" }, s);
      sv("rect", { x: 38, y: 9, width: 24, height: 9, rx: 2.5, class: "lcd" }, s);
      sv("rect", { x: 24, y: 28, width: 52, height: 3, rx: 1.5, class: "seam fill" }, s);
      const cp = sv("clipPath", { id: "win" }, defs);
      sv("rect", { x: 13, y: 36, width: 74, height: 60, rx: 7 }, cp);
      sv("rect", { x: 13, y: 36, width: 74, height: 60, rx: 7, class: "glass" }, s);
      const g = sv("g", { "clip-path": "url(#win)" }, s);
      sv("rect", { x: 10, y: 34, width: 80, height: 64, class: "hglow" }, g);
      for (const [x, dl] of [[36, 0], [50, 0.8], [64, 1.6]]) sv("path", { d: `M${x} 72q3-5 0-10t0-10`, class: "hw", style: `animation-delay:${dl}s` }, g);
      sv("path", { d: "M34 80c0-9 32-9 32 0z", class: "cl c3" }, g);
      sv("rect", { x: 22, y: 80, width: 56, height: 3.5, rx: 1.5, class: "rack fill" }, g);
    }
    const ok = sv("g", { class: "ok" }, s);
    sv("circle", { cx: 84, cy: 100, r: 11 }, ok);
    sv("path", { d: "M79 100l3.5 3.5L89 97" }, ok);
    return s;
  }

  const CSS = `
:host{display:block}
[hidden]{display:none!important}
ha-card{display:block;position:relative;overflow:hidden;isolation:isolate;border-radius:var(--ha-card-border-radius,12px);border:1px solid rgba(255,255,255,.07);box-shadow:var(--ha-card-box-shadow,none);color:#fff;height:100%;box-sizing:border-box;container-type:inline-size;font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased;--rgb:${RGB.washer};--acc:rgb(var(--rgb));--bd:#2a2f3b;--ln:rgba(255,255,255,.16)}
.k-dryer{--rgb:${RGB.dryer}}.k-dishwasher{--rgb:${RGB.dishwasher}}.k-oven{--rgb:${RGB.oven}}
.bg{position:absolute;inset:0;background:linear-gradient(155deg,#1e212b 0%,#111318 100%);z-index:-2}
.glow{position:absolute;inset:-30% -10% auto -20%;height:220px;background:radial-gradient(55% 60% at 18% 40%,rgba(var(--rgb),.6),transparent 70%);opacity:.08;z-index:-1;pointer-events:none;transition:opacity .6s}
.s-run .glow{opacity:.18}
.in{padding:14px 14px 12px}
.row{display:flex;gap:14px;align-items:center}
.art{width:92px;height:106px;flex:none;overflow:visible}
.body{fill:var(--bd);stroke:var(--ln);stroke-width:1.2}
.seam{fill:none;stroke:var(--ln);stroke-width:1.2}.fill{fill:var(--ln);stroke:none}
.knob{fill:none;stroke:var(--ln);stroke-width:2}
.lcd{fill:rgba(255,255,255,.07);transition:fill .4s}
.s-run .lcd,.s-done .lcd,.s-wait .lcd{fill:rgba(var(--rgb),.75)}
.ring{fill:none;stroke:rgba(255,255,255,.22);stroke-width:5;transition:stroke .4s}
.s-wait .ring{stroke:rgba(${RGB.warn},.7)}
.glass{fill:#0c0f15;stroke:rgba(255,255,255,.1)}
.shine{fill:none;stroke:rgba(255,255,255,.28);stroke-width:2.2;stroke-linecap:round}
.hole{fill:rgba(255,255,255,.12)}
.cl{stroke:none}.c1{fill:#f472b6}.c2{fill:#60a5fa}.c3{fill:#facc15}
.k-oven .c3{fill:#d97706}
.k-washer.s-idle .cl,.k-dryer.s-idle .cl{opacity:0}
.rack{fill:none;stroke:rgba(255,255,255,.25);stroke-width:1.5}
.hglow{fill:rgb(${RGB.heat});opacity:0;transition:opacity 1.2s}
.ph-heat .hglow,.ph-dry .hglow,.ph-oheat .hglow{opacity:.45}
.ph-hold .hglow{opacity:.2}
.water{transform:translateY(30px);transition:transform 1.4s ease-in-out}
.wv{fill:rgba(56,189,248,.55)}
.foam{fill:rgba(255,255,255,.75)}
.s-run .water{transform:translateY(0)}
.ph-spin .water,.ph-end .water{transform:translateY(18px)}
.ph-dry .water,.ph-cool .water{transform:translateY(32px)}
.drum{transform-origin:50px 69px;transform-box:view-box}
.air,.hw{fill:none;stroke:rgba(255,220,180,.7);stroke-width:1.6;stroke-linecap:round;opacity:0}
.drop{fill:rgba(125,211,252,.9);opacity:0}
.arm{fill:rgba(255,255,255,.55);transform-origin:50px 96px;transform-box:view-box}
.ok{opacity:0;transform:scale(0);transform-origin:84px 100px;transform-box:view-box;transition:opacity .3s,transform .4s cubic-bezier(.3,1.6,.5,1)}
.ok circle{fill:rgb(${RGB.ok})}.ok path{fill:none;stroke:#052e16;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
.s-done .ok{opacity:1;transform:scale(1)}
.s-run.ph-wash .drum{animation:sway 2.4s ease-in-out infinite alternate}
.s-run.ph-heat .drum{animation:sway 3.2s ease-in-out infinite alternate}
.s-run.ph-spin .drum{animation:spin .45s linear infinite}
.s-run.ph-end .drum,.s-run.ph-cool .drum{animation:sway 4s ease-in-out infinite alternate}
.s-run.ph-dry .drum{animation:spin 2.6s linear infinite}
.s-run .wv{animation:slosh 1.8s linear infinite}
.s-run.ph-dry .air{animation:rise 1.6s ease-in-out infinite}
.s-run .drop{animation:spray 1.1s ease-out infinite}
.s-run .arm{animation:arm .9s ease-in-out infinite alternate}
.s-run.ph-oheat .hw{animation:rise 2.4s ease-in-out infinite}
.pop .ok{animation:pop .7s cubic-bezier(.3,1.6,.5,1)}
@keyframes sway{to{transform:rotate(300deg)}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes slosh{from{transform:translateX(-24px)}to{transform:translateX(0)}}
@keyframes rise{0%{opacity:0;transform:translateY(6px)}50%{opacity:.9}100%{opacity:0;transform:translateY(-10px)}}
@keyframes spray{0%{opacity:0;transform:translateY(0)}30%{opacity:1}100%{opacity:0;transform:translateY(-46px)}}
@keyframes arm{to{transform:scaleX(.18)}}
@keyframes pop{0%{transform:scale(0)}60%{transform:scale(1.35)}100%{transform:scale(1)}}
.info{flex:1;min-width:0}
.hd{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.tt{font-size:15px;font-weight:600;line-height:1.25;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.chip{font-size:11.5px;font-weight:600;padding:3px 9px;border-radius:999px;background:rgba(var(--rgb),.18);color:var(--acc);white-space:nowrap}
.ph-heat .chip,.ph-oheat .chip,.ph-dry .chip{background:rgba(${RGB.heat},.18);color:rgb(${RGB.heat})}
.big{font-size:34px;font-weight:700;letter-spacing:-.02em;line-height:1.05;margin-top:8px}
.s-done .big{color:rgb(${RGB.ok})}
.s-idle .big,.s-wait .big{font-size:24px;line-height:1.15}
.sm{font-size:12.5px;line-height:1.35;margin-top:3px;opacity:.75}
.bar{height:6px;border-radius:3px;background:rgba(255,255,255,.08);margin-top:9px;overflow:hidden}
.bar i{display:block;height:100%;width:0;border-radius:3px;background:var(--acc);transition:width .8s}
.btn{all:unset;box-sizing:border-box;margin-top:9px;min-height:32px;padding:0 14px;border-radius:9px;font-size:12.5px;font-weight:600;background:rgba(var(--rgb),.2);color:var(--acc);cursor:pointer;display:inline-flex;align-items:center}
.btn:focus-visible{outline:2px solid currentColor;outline-offset:2px}
.ft{display:flex;flex-wrap:wrap;gap:2px 10px;margin-top:12px;font-size:12px;opacity:.72}
.note{display:flex;gap:10px;align-items:flex-start;margin-top:12px;padding:10px 12px;border-radius:12px;background:rgba(var(--rgb),.12)}
.note.warn{background:rgba(${RGB.warn},.16);color:#fde68a}
.note b{display:block;font-size:13.5px;font-weight:600}
.note span{display:block;font-size:12.5px;opacity:.9;margin-top:2px}
.lt{color:#0f172a;border-color:rgba(15,23,42,.08);--bd:#eef1f6;--ln:rgba(15,23,42,.18)}
.lt .bg{background:linear-gradient(155deg,#ffffff 0%,#f3f5f9 100%)}
.lt .glass{fill:#1e2430}
.lt .chip,.lt .note:not(.warn){color:color-mix(in srgb,rgb(var(--rgb)) 55%,#000)}
.lt.s-done .big{color:#15803d}
.lt .bar{background:rgba(15,23,42,.08)}
.lt .note.warn{color:#78350f}
.paused *{animation-play-state:paused!important}
.still *{animation:none!important;transition:none!important}
@container (max-width:300px){.in{padding:12px 10px 10px}.art{width:70px;height:81px}.row{gap:10px}.big{font-size:28px}}
.adv{display:none;font-size:12.5px;font-weight:600;line-height:1.3;margin-top:3px;color:var(--acc);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.adv.warn{color:rgb(${RGB.warn})}.lt .adv{color:color-mix(in srgb,rgb(var(--rgb)) 55%,#000)}.lt .adv.warn{color:#92400e}
${LY.CSS}
.f-row .ft,.f-row .note,.f-row .chip,.f-row .sm,.f-row .bar,.f-row .btn,.f-compact .ft,.f-compact .note,.f-tile .ft,.f-wide .ft{display:none!important}
.f-row .adv,.f-compact .adv.warn{display:block}
.f-compact .art,.f-tile .art,.f-wide .art{width:64px;height:74px}
.f-compact .big,.f-tile .big,.f-wide .big{font-size:28px;margin-top:4px}
.f-compact.s-idle .big,.f-compact.s-wait .big,.f-tile.s-idle .big,.f-tile.s-wait .big,.f-wide.s-idle .big,.f-wide.s-wait .big{font-size:19px}
.f-compact .bar,.f-compact .btn{margin-top:6px}
.f-row .row{gap:10px;flex:1;min-width:0}
.f-row .art{width:36px;height:42px}
.f-row .info{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:10px;align-items:center}
.f-row .hd{grid-column:1;grid-row:1}
.f-row .tt{font-size:14px}
.f-row .adv{grid-column:1;grid-row:2;margin-top:1px;font-size:12px}
.f-row .big{grid-column:2;grid-row:1/3;margin:0;font-size:22px;max-width:55cqw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.f-row.s-idle .big{font-size:14px;font-weight:600;opacity:.85}
.f-row.s-wait .big,.f-compact.s-wait .sm{display:none}
.f-tile .note{margin-top:8px;padding:8px 10px}
.f-wide .in{flex-direction:row;align-items:center;gap:14px}
.f-wide .row{flex:1;min-width:0}
.f-wide .note{flex:1;min-width:0;margin:0;align-self:center}
`;

  class ApplianceWowCard extends HTMLElement {
    static getConfigElement() { return document.createElement("appliance-wow-editor"); }

    static getStubConfig(h) {
      const ids = Object.keys(h?.states || {}).filter((x) => x.startsWith("sensor.") && h.states[x].attributes?.device_class === "power");
      const txt = (x) => `${x} ${h.states[x].attributes?.friendly_name || ""}`;
      return { entity: ids.find((x) => KIND_RE.some(([, re]) => re.test(txt(x)))) || ids[0] || "" };
    }

    setConfig(c) {
      this._config = { theme: "auto", kind: "auto", ...(c || {}) };
      this._config.animations = WS.anim(this, c || {}); // card > device > home > default
      this._pts = []; this._past = []; this._key = null; this._was = null; this._loaded = null;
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

    getCardSize() { return LY.ROWS[this._config?.layout] || 3; }
    getGridOptions() { return LY.grid(this._config); }

    connectedCallback() {
      this._io = new IntersectionObserver((en) => { this._visible = en[0].isIntersecting; this._pause(); });
      this._io.observe(this);
      this._onVis = () => this._pause();
      document.addEventListener("visibilitychange", this._onVis);
      // Every 30 seconds while on screen: the minutes left, and a cycle that ended with no new reading.
      this._tick = setInterval(() => { if (this._visible && !document.hidden && this._hass) { this._key = null; this._update(); } }, 30e3);
    }

    disconnectedCallback() {
      this._io?.disconnect();
      document.removeEventListener("visibilitychange", this._onVis);
      clearInterval(this._tick);
    }

    /* The shared price changed in the WOW Cards settings: the costs again. */
    __wowOnSettings() { this._past = null; this._key = null; this._update(); }

    _pause() { this._card?.classList.toggle("paused", !this._visible || document.hidden); }
    get _lg() { return WI.lang(this._hass, this._config); }
    _t(k, v) { const kk = `${k}_${this._kind}`; return T(this._lg, I18N[this._lg]?.[kk] !== undefined ? kk : k, v); }
    get _kind() { const k = this._config.kind; return KINDS.includes(k) ? k : kindOf(this._hass, this._config.entity); }
    get _power() { const st = this._hass?.states?.[this._config.entity]; return st && num(st.state) !== null ? st : null; }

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
      const info = el("div", "info", row);
      const hd = el("div", "hd", info);
      const tt = el("div", "tt", hd);
      const chip = el("div", "chip", hd);
      const big = el("div", "big", info);
      const sm = el("div", "sm", info);
      const adv = el("div", "adv", info); // one line for the small formats: the nudge, or what the line below the value says
      const bar = el("div", "bar", info);
      bar.setAttribute("aria-hidden", "true");
      const fill = el("i", null, bar);
      const btn = el("button", "btn", info);
      btn.type = "button";
      btn.addEventListener("click", () => { if (this._sw) this._hass.callService("switch", "turn_on", { entity_id: this._sw }); });
      const ft = el("div", "ft", inner);
      const note = el("div", "note", inner);
      note.setAttribute("role", "status");
      const nb = el("b", null, note), ns = el("span", null, note);
      const nd = el("div", null, note);
      nd.append(nb, ns);
      this._card = card;
      SHV.bind(this, card);
      this._e = { pic, tt, chip, big, sm, adv, bar, fill, btn, ft, note, nb, ns };
      this._visible = true;
    }

    /* The plug's last 30 days, to learn its cycles. A status sensor has nothing to learn. */
    async _load() {
      const h = this._hass, id = this._config.entity;
      this._loaded = id;
      this._pts = []; this._past = null;
      if (!id || !this._power) { this._key = null; this._update(); return; }
      try {
        const now = Date.now();
        const r = await globalThis.__wowView.ws(h, { type: "history/history_during_period", start_time: new Date(now - 30 * DAY).toISOString(), end_time: new Date(now).toISOString(), entity_ids: [id], minimal_response: true, no_attributes: true, significant_changes_only: false }, { bg: true });
        const pts = [];
        for (const x of r?.[id] || []) {
          const t = x.lu != null ? x.lu * 1000 : Date.parse(x.last_updated || x.last_changed);
          if (!isNaN(t)) pts.push({ t, v: num(x.s ?? x.state) ?? 0 });
        }
        // Readings that arrived while the history was loading go after it.
        const last = pts.at(-1)?.t || 0;
        this._pts = pts.concat(this._pts.filter((p) => p.t > last)).sort((a, b) => a.t - b.t);
      } catch (e) { /* no history: it learns from now on */ }
      this._past = null; this._key = null;
      this._update();
    }

    /* Every new reading of the plug joins the series. */
    _push() {
      const st = this._power;
      if (!st) return;
      const t = Date.parse(st.last_updated || st.last_changed) || Date.now(), last = this._pts.at(-1);
      if (last && last.t >= t) return;
      this._pts.push({ t, v: num(st.state) });
    }

    /* Cycles: the finished ones before `_cut` once, and from there on each time. */
    _cycles(now, endMs, price) {
      if (!this._past) {
        const a = cyclesOf(this._pts, now, endMs, price);
        this._past = a.runs;
        this._cut = a.runs.length ? a.runs.at(-1).e + endMs : now - 6 * HR;
        // From the last reading before the cut: it says what the appliance was doing at that moment.
        const i = this._pts.findIndex((p) => p.t >= this._cut);
        this._cutIdx = i < 0 ? Math.max(0, this._pts.length - 1) : Math.max(0, i - 1);
      }
      const tail = this._pts.slice(this._cutIdx).map((p) => (p.t < this._cut ? { t: this._cut, v: p.v } : p));
      const b = cyclesOf(tail, now, endMs, price);
      return { runs: this._past.concat(b.runs), cur: b.cur };
    }

    _update() {
      const h = this._hass;
      if (!h || !this._card) return;
      const c = this._config, st = h.states[c.entity], door = h.states[c.door_entity];
      const key = [this._lg, isDark(h, c), c.animations, st?.state, st?.last_updated, door?.state, h.states[this._sw]?.state, this._pts.length, this._past ? 1 : 0, WS.home?.price ? 1 : 0].join("|");
      if (key === this._key) return;
      this._key = key;
      this._render();
    }

    _render() {
      const h = this._hass, c = this._config, card = this._card, E = this._e, lg = this._lg, fl = WI.fmtLang(h, c);
      const kind = this._kind, now = Date.now(), st = h.states[c.entity], door = h.states[c.door_entity], cur$ = WI.currency(h, c);
      if (this._artKind !== kind) { E.pic.replaceChildren(art(kind)); this._artKind = kind; }
      const dark = isDark(h, c);
      let state = "idle", phase = "", note = null, short = "";
      E.bar.hidden = true; E.chip.hidden = true; E.btn.hidden = true; E.sm.textContent = "";
      E.tt.textContent = c.name || this._t(`k_${kind}`);
      const ft = [];
      const money = (v) => WI.money(v, lg, cur$);
      const kwh = (wh) => `${new Intl.NumberFormat(fl, { maximumFractionDigits: wh < 10000 ? 2 : 1 }).format(wh / 1000)} kWh`;
      const when = (t) => { const d0 = new Date(now); d0.setHours(0, 0, 0, 0); return t >= d0 ? this._t("w_today", { time: WI.time(t, fl) }) : t >= d0 - DAY ? this._t("w_yday", { time: WI.time(t, fl) }) : new Date(t).toLocaleDateString(fl, { day: "numeric", month: "short" }); };

      if (!c.entity || !st) {
        E.tt.textContent = this._t(c.entity ? "not_found" : "none_t", { id: c.entity });
        E.big.textContent = "";
        E.sm.textContent = this._t("none_s");
        E.ft.replaceChildren();
        E.note.hidden = true;
        card.className = `k-${kind} s-idle f-${LY.of(c)}${dark ? "" : " lt"}`;
        E.adv.textContent = E.sm.textContent;
        return;
      }

      if (!this._power) {
        // An appliance with its own integration: its state, and its remaining time or end time if it has them.
        const s = String(st.state || ""), txt = h.formatEntityState ? h.formatEntityState(st) : s;
        state = ST_PAUSE.test(s) ? "run" : ST_DONE.test(s) ? "done" : ST_RUN.test(s) ? "run" : "idle";
        const left = this._sibLeft(now);
        E.chip.hidden = !txt || state === "idle";
        E.chip.textContent = txt;
        phase = ST_PAUSE.test(s) ? "pause" : /spin|centrif/i.test(s) ? "spin" : /dry/i.test(s) ? "dry" : /heat/i.test(s) ? "heat" : "wash";
        if (state === "run" && left != null) { E.big.textContent = WI.dur(left, lg); E.sm.textContent = this._t("left_s", { time: WI.time(now + left, fl) }); }
        else { E.big.textContent = state === "done" ? this._t("done") : txt; E.sm.textContent = ""; }
      } else {
        const w = num(st.state), endMs = END[kind] * MIN, price = priceFn(h, c);
        const { runs, cur } = this._cycles(now, endMs, price);
        const last = runs.at(-1);
        if (cur) {
          state = "run";
          const est = kind === "oven" ? null : estimate(cur, runs, now);
          phase = phaseOf(kind, cur, w, est, now);
          E.chip.hidden = false;
          E.chip.textContent = this._t(`ph_${phase}`);
          if (est) {
            E.big.textContent = est.left >= MIN ? WI.dur(est.left, lg) : this._t("almost");
            E.sm.textContent = est.left >= MIN ? this._t("left_s", { time: WI.time(now + est.left, fl) }) : "";
            if (est.left >= MIN) short = `${this._t(`ph_${phase}`)} · ${WI.time(now + est.left, fl)}`;
            E.bar.hidden = false;
            E.fill.style.width = `${Math.min(100, ((now - cur.s) / est.total) * 100).toFixed(1)}%`;
          } else {
            E.big.textContent = WI.dur(now - cur.s, lg);
            E.sm.textContent = kind === "oven" ? "" : this._t("learn");
          }
          ft.push(this._t("w_now", { w: `${new Intl.NumberFormat(fl).format(Math.round(w))} W` }), this._t("so_far", { v: [kwh(cur.wh), price && cur.cost >= 0.01 ? money(cur.cost) : ""].filter(Boolean).join(" · ") }));
          if (kind === "oven" && now - cur.s > 3 * HR) note = { warn: true, b: this._t("long_oven_t", { t: WI.dur(now - cur.s, lg) }), s: this._t("long_oven_s") };
        } else if (last && now - last.e < 12 * HR && kind !== "oven") {
          // Finished: done for 15 minutes; then, on standby with the laundry inside, a nudge.
          const opened = (door && (door.state === "on" || Date.parse(door.last_changed) > last.e)) || this._offAfter(last.e, now);
          const waiting = !opened && (kind === "washer" || kind === "dryer");
          if (now - last.e < 15 * MIN || (waiting && now - last.e < 30 * MIN)) state = "done";
          else if (waiting) state = "wait";
          if (state !== "idle") {
            E.big.textContent = this._t("done");
            E.sm.textContent = this._t("done_s", { time: WI.time(last.e, fl), d: WI.dur(last.e - last.s, lg) });
          }
          if (state === "wait") {
            const k = kind === "washer" && last.dried ? "dried" : kind;
            note = { warn: true, b: this._t(`wait_${k}_t`, { t: WI.dur(now - last.e, lg) }), r: this._t("wait_r", { t: WI.dur(now - last.e, lg) }), s: this._t(`wait_${k}_s`) };
          }
          if (state !== "idle") ft.push([kwh(last.wh), price && last.cost >= 0.01 ? money(last.cost) : ""].filter(Boolean).join(" · "));
        }
        if (state === "idle") {
          // The plug's own switch, on the same device: off, it says so and offers to turn it on.
          this._sw = this._plugSwitch();
          const plugOff = this._sw && h.states[this._sw]?.state === "off";
          E.big.textContent = plugOff ? this._t("plug_off") : this._t(w >= OFF ? "on" : "off");
          E.btn.hidden = !plugOff;
          E.btn.textContent = this._t("plug_on");
          E.sm.textContent = last ? this._t("last", { when: when(last.e), d: WI.dur(last.e - last.s, lg) }) : "";
          const m0 = new Date(now); m0.setDate(1); m0.setHours(0, 0, 0, 0);
          const mon = runs.filter((r) => r.s >= m0);
          if (mon.length) ft.push([this._t("month", { n: mon.length }), kwh(mon.reduce((a, r) => a + r.wh, 0)), price ? money(mon.reduce((a, r) => a + r.cost, 0)) : ""].filter(Boolean).join(" · "));
          if (kind !== "oven") note = this._cheap(runs, now, fl, money);
        }
        // Done while watching: the tick pops once.
        if (this._was === "run" && state === "done") { card.classList.add("pop"); }
        this._was = state;
      }

      E.ft.replaceChildren(...ft.map((x) => el("span", null, null, x)));
      E.note.hidden = !note;
      if (note) { E.note.classList.toggle("warn", !!note.warn); E.nb.textContent = note.b; E.ns.textContent = note.s || ""; E.ns.hidden = !note.s; }
      const pop = card.classList.contains("pop") && state === "done";
      E.adv.textContent = note?.warn ? note.r || note.b : short || E.sm.textContent || (state === "run" ? E.chip.textContent : "");
      E.adv.classList.toggle("warn", !!note?.warn);
      E.adv.title = E.adv.textContent;
      card.className = `k-${kind} s-${state} f-${LY.of(c)}${phase ? ` ph-${phase}` : ""}${dark ? "" : " lt"}${pop ? " pop" : ""}`;
      card.classList.toggle("still", c.animations === false || reduceMotion());
      this._pause();
      this._sheetView?.refresh();
    }

    /* The fullscreen view: what the card shows now on top, and the chosen range's cycles below. */
    _sheet() {
      const h = this._hass, c = this._config, kind = this._kind, E = this._e;
      return {
        name: c.name || this._t(`k_${kind}`), sub: E.chip.hidden ? "" : E.chip.textContent, rgb: RGB[kind], light: !isDark(h, c),
        big: E.big.textContent, chips: [E.sm.textContent && [E.sm.textContent, "c"], ...[...E.ft.children].map((x) => [x.textContent]), !E.note.hidden && [E.nb.textContent, E.note.classList.contains("warn") ? "warn" : ""]],
        ranges: ["7d", "30d", "90d"], range: "30d", entity: c.entity, build: (k, t0, t1) => this._sheetBuild(k, t0, t1),
      };
    }

    async _sheetBuild(k, t0, t1) {
      const h = this._hass, c = this._config, kind = this._kind, lg = this._lg, fl = WI.fmtLang(h, c), t = (x, v) => this._t(x, v);
      if (!this._power) return [SHV.empty(lg)];
      const span = t1 - t0, price = priceFn(h, c), cur$ = WI.currency(h, c), cmp = k !== "90d";
      const pts = (await SHV.hist(h, [c.entity], cmp ? t0 - span : t0, t1))[c.entity].map((p) => ({ t: p.t, v: p.v ?? 0 }));
      const all = cyclesOf(pts, t1, END[kind] * MIN, price).runs, runs = all.filter((r) => r.s >= t0), prev = all.filter((r) => r.s < t0);
      const nf = (v, d) => new Intl.NumberFormat(fl, { maximumFractionDigits: d }).format(v);
      const kwh = (wh) => `${nf(wh / 1000, wh < 10000 ? 2 : 1)} kWh`, money = (v) => WI.money(v, lg, cur$);
      const en = (wh, cost) => [kwh(wh), price && cost >= 0.01 ? money(cost) : ""].filter(Boolean).join(" · ");
      const date = (x) => new Date(x).toLocaleDateString(fl, { weekday: "short", day: "numeric", month: "short" });
      const sum = (a, f) => a.reduce((m, r) => m + f(r), 0), wh = sum(runs, (r) => r.wh), cost = sum(runs, (r) => r.cost);
      const ds = runs.map((r) => r.e - r.s), usual = med(ds), rl = SHV.rl(lg, k);
      let ins = runs.length ? t("a_runs", { r: rl, n: runs.length, e: en(wh, cost) }) : t("a_none", { r: rl });
      if (runs.length) ins += t("a_usual", { d: WI.dur(usual, lg), e: en(wh / runs.length, cost / runs.length) });
      const first = pts[0]?.t ?? t1;
      if (cmp && first <= t0 - span + DAY) ins += runs.length === prev.length ? t("a_same") : t(runs.length > prev.length ? "a_more" : "a_less", { n: Math.abs(runs.length - prev.length) });
      const dried = runs.filter((r) => r.dried).length;
      if (dried && kind === "washer") ins += t("a_dried", { n: dried });
      if (first > t0 + DAY) ins += t("a_kept", { date: new Date(first).toLocaleDateString(fl, { day: "numeric", month: "long" }) });
      const out = [SHV.ins(ins)];
      if (!runs.length) return out;
      // Each day (each week over 90 days): its energy, and the cycles and cost in the tip.
      const step = k === "90d" ? 7 : 1, cats = [];
      for (let a = SHV.day(t0); a < t1; ) {
        const b = SHV.day(a + step * DAY + 2 * HR), rs = runs.filter((r) => r.s >= a && r.s < b), w = sum(rs, (r) => r.wh);
        cats.push({ l: k === "7d" ? new Date(a).toLocaleDateString(fl, { weekday: "short" }) : new Date(a).toLocaleDateString(fl, { day: "numeric", month: "numeric" }), v: w / 1000, tip: `${date(a)} · ${t("a_tip", { n: rs.length })}${rs.length ? ` · ${en(w, sum(rs, (r) => r.cost))}` : ""}` });
        a = b;
      }
      out.push(SHV.box(t(step === 1 ? "a_day" : "a_week"), SHV.bars({ cats, rgb: RGB[kind], fmt: (v) => nf(v, 2), avg: wh / 1000 / cats.length })));
      // The last cycle as the plug saw it: heating, washing, spinning, drying.
      const L = runs.at(-1), lp = pts.filter((p) => p.t >= L.s - MIN && p.t <= L.e + MIN).map((p) => [p.t, p.v]);
      out.push(SHV.box(t("a_last", { when: `${date(L.s)} ${WI.time(L.s, fl)}` }), SHV.line({ t0: L.s - MIN, t1: L.e + MIN, min: 0, series: [{ pts: lp, rgb: RGB[kind], area: true, step: true }], fmt: (v) => `${nf(v, 0)} W`, h: 200 }), SHV.leg([[`rgb(${RGB[kind]})`, `${WI.dur(L.e - L.s, lg)} · ${en(L.wh, L.cost)}`]])));
      // When it starts: the hours of the day.
      const hrs = Array.from({ length: 24 }, (_, i) => ({ l: String(i), v: 0 }));
      runs.forEach((r) => { hrs[new Date(r.s).getHours()].v++; });
      hrs.forEach((x, i) => { x.tip = `${WI.hour(i, fl)} · ${t("a_tip", { n: x.v })}`; });
      out.push(SHV.box(t("a_hours"), SHV.bars({ cats: hrs, rgb: RGB[kind], fmt: (v) => nf(v, 0), h: 150 })));
      const lng = Math.max(...ds);
      out.push(SHV.box(t("a_sum"), SHV.stats([
        { l: t("a_s_n"), v: String(runs.length) },
        { l: t("a_s_e"), v: kwh(wh) },
        price ? { l: t("a_s_c"), v: money(cost), c: RGB.ok } : null,
        { l: t("a_s_d"), v: WI.dur(usual, lg) },
        { l: t("a_s_p"), v: kwh(wh / runs.length), s: price ? money(cost / runs.length) : "" },
        { l: t("a_s_l"), v: WI.dur(lng, lg), s: date(runs[ds.indexOf(lng)].s) },
      ])));
      out.push(SHV.box(t("a_list"), SHV.list(runs.slice(-15).reverse().map((r) => ({ b: `${date(r.s)} · ${WI.time(r.s, fl)}`, s: [WI.dur(r.e - r.s, lg), r.dried ? t("a_dry") : ""].filter(Boolean).join(" · "), v: price && r.cost >= 0.01 ? money(r.cost) : kwh(r.wh), v2: price && r.cost >= 0.01 ? kwh(r.wh) : "", c: r.dried ? RGB.heat : RGB[kind] })))));
      return out;
    }

    /* With a time-of-use tariff: when its usual cycle is cheaper, or that now is the cheapest time. */
    _cheap(runs, now, fl, money) {
      const p = num(this._config.price) === null ? WS.home?.price : null, u = p && (p.tariff === "tou" || p.tariff === "2.0td") ? TOU.of(p) : null;
      if (!u || !TOU.ok(u) || !runs.length) return null;
      const wh = med(runs.slice(-10).map((r) => r.wh)), best = u.n - 1;
      if (TOU.at(u, now) === best) return { b: this._t("cheap_now") };
      let t = now;
      for (let i = 0; i < 12 && TOU.at(u, t) !== best; i++) t = TOU.next(u, t).t;
      if (TOU.at(u, t) !== best) return null;
      const a = (wh / 1000) * TOU.px(u, now), b = (wh / 1000) * TOU.px(u, t);
      return a - b >= 0.01 ? { b: this._t("cheap", { time: WI.time(t, fl), c: money(b), c2: money(a) }) } : null;
    }

    /* Off for 10 minutes since a time: switched off, so emptied. On standby it flickers between 0 and a few watts. */
    _offAfter(t0, now) {
      let lo = null;
      for (const p of this._pts) {
        if (p.t <= t0) continue;
        if (p.v < OFF) { if (lo === null) lo = p.t; } else if (lo !== null) { if (p.t - lo >= 10 * MIN) return true; lo = null; }
      }
      return lo !== null && now - lo >= 10 * MIN;
    }

    /* The switch of the plug the power sensor belongs to. */
    _plugSwitch() {
      const h = this._hass, dev = h.entities?.[this._config.entity]?.device_id;
      if (!dev) return null;
      return Object.values(h.entities || {}).find((r) => r.device_id === dev && r.entity_id.startsWith("switch.") && !r.hidden_by && h.states[r.entity_id])?.entity_id || null;
    }

    /* Time left from the appliance's own sensors: an end time or a remaining duration on its device. */
    _sibLeft(now) {
      const h = this._hass, dev = h.entities?.[this._config.entity]?.device_id;
      if (!dev) return null;
      for (const r of Object.values(h.entities || {})) {
        if (r.device_id !== dev) continue;
        const s = h.states[r.entity_id], dc = s?.attributes?.device_class;
        if (dc === "timestamp") { const t = Date.parse(s.state); if (t > now && t - now < DAY) return t - now; }
        if (dc === "duration" && /remain|left|rest/i.test(r.entity_id)) {
          const v = num(s.state), u = s.attributes.unit_of_measurement;
          if (v !== null) return v * (u === "h" ? HR : u === "s" ? 1e3 : MIN);
        }
      }
      return null;
    }
  }

  const ED_DEF = { theme: "auto", language: "auto", kind: "auto" , layout: "auto" };
  const edSchema = (lg) => {
    const sel = (o) => ({ select: { mode: "dropdown", options: o.map(([value, label]) => ({ value, label })) } });
    return [
      { name: "entity", required: true, selector: { entity: { domain: "sensor" } } },
      { name: "kind", selector: sel([["auto", T(lg, "o_auto")], ...KINDS.map((k) => [k, T(lg, `k_${k}`)])]) },
      { name: "door_entity", selector: { entity: { domain: "binary_sensor" } } },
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
  class ApplianceWowEditor extends HTMLElement {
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

  if (!customElements.get("appliance-wow-editor")) customElements.define("appliance-wow-editor", ApplianceWowEditor);
  if (!customElements.get("appliance-wow-card")) {
    globalThis.__wowDevice.card(ApplianceWowCard); // a format per device
    customElements.define("appliance-wow-card", ApplianceWowCard);
    window.customCards = window.customCards || [];
    window.customCards.push({ type: "appliance-wow-card", name: "Appliance WOW Card", description: T(WI.haLang(), "card_desc"), preview: true });
    console.info(`%c APPLIANCE-WOW-CARD %c v${AP_VERSION} `, "background:#FF7A00;color:#fff;border-radius:3px 0 0 3px;padding:2px 4px", "background:#0f172a;color:#fff;border-radius:0 3px 3px 0;padding:2px 4px");
  }
})();
