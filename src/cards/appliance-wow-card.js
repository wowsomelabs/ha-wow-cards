/*
 * Appliance WOW Card
 * WOW moment: the washing machine on the card turns its drum while it washes, heats its water,
 * spins and, in a washer-dryer, dries, with how long is left and when it will finish, learnt from its own past cycles.
 * When it is done it says so, and if the laundry is still inside an hour later it says that too.
 * All of it from a smart plug's power alone, or from the appliance's own integration: its programme and
 * phase in any of the card's languages, the time left (it keeps counting between two readings), its errors,
 * the salt and rinse aid to refill, the oven's temperature; a plug next to it adds energy and cost.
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
  const WC = globalThis.__wowCost; // from wow-cost.js (deps: ["cost"])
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
  /*
   * What an integration's own words mean, in any of the card's languages: LG's come in the account's
   * language («Centrifugando»), Home Connect's and SmartThings' as codes. The order matters.
   */
  const WORDS = [
    ["off", /power.?off|^(off|apagad\w|apagat|aus|uit|关机|已关闭)$/], ["pause", /paus|暂停/],
    ["done", /finish|complet|unload|(^|[\W_])(end|fin)([\W_]|$)|termin(ad|at|é)|finalitz|finaliz|acabad|acabat|fertig|beendet|klaar|完成|结束/],
    ["ready", /initial|inicial|ready|stand.?by|idle|inactive|not.running|listo|preparad|preparat|espera|bereit|gereed|delay|reserv|schedul|diferid|待机|就绪|预约|^stop/],
    ["spin", /spin|centrif|schleuder|脱水/], ["cool", /cool|enfri|refred|k(ü|ue)hl|koel|crease|wrinkle|冷却/],
    ["dry", /dry|seca|assec|trock|dro+g|烘/], ["heat", /heat|calent|escalf|heiz|warm|加热|预热/],
    ["rinse", /rins|aclar|enjuag|esband|klarsp|spoel|漂/], ["wash", /wash|lava|renta|wasch|wass|reinig|soak|remoj|洗/],
    ["run", /run|in.use|active|program|clean|start|cook|bak|marcha|运行/], ["on", /^(on|encendid\w|encès|ein|aan)$/],
  ];
  const DRYING = 2000; // the watts a drying phase counts as, when the appliance tells it in words
  const WET = 100.0625; // the same for washing and rinsing: no plug reads exactly this
  const DOING = ["spin", "cool", "dry", "heat", "rinse", "wash"];
  const wordOf = (s, kind) => {
    const x = String(s ?? "").toLowerCase();
    // «Spülen» is the rinse of a washing machine and the wash of a dishwasher.
    if (/sp(ü|ue)l/.test(x) && !/klarsp|vorsp|schleud/.test(x)) return kind === "dishwasher" ? "wash" : "rinse";
    return WORDS.find(([, re]) => re.test(x))?.[0] || null;
  };
  // «Nothing» as integrations say it: unknown, «-», «No Seleccionado», «Not selected»…
  const NIL = /^(unknown|unavailable|none|null|off|0|-+|–|—|)$|^no[ _t]|^nicht|^niet|^kein|^geen|^sin |^未|^无/i;
  const gone = (st) => !st || /^(unknown|unavailable|-+|)$/.test(String(st.state).trim());
  const isPower = (st) => { const a = st?.attributes || {}; return !!st && num(st.state) !== null && (a.device_class === "power" || (!a.device_class && !/^(°|%|min|s|h$|rpm)/.test(a.unit_of_measurement || ""))); };
  /* A short time without connection does not split a cycle: it is as if it had not happened. */
  const bridge = (l) => l.filter((p, i) => !p.away || !l[i + 1] || l[i + 1].t - p.t > 15 * MIN);
  /* A time as integrations give it, in ms: «1:25:00», «1:25», or a number with its unit. */
  const span = (st) => {
    const s = String(st?.state ?? "").trim(), m = /^(\d+):(\d\d)(?::(\d\d))?$/.exec(s), u = st?.attributes?.unit_of_measurement;
    if (m) return m[1] * HR + m[2] * MIN + (m[3] || 0) * 1e3;
    return num(s) === null ? null : num(s) * (u === "h" ? HR : u === "s" ? 1e3 : MIN);
  };
  /* What each entity of the appliance's device is. */
  function roles(h, ids) {
    const r = { say: [], cur: [], set: [], more: [] }, obj = ids.map((id) => id.split(".")[1]);
    // The appliance's own name is no clue: it is left out of each id, by whole words.
    let pre = ids.length > 1 ? obj[0] : "";
    while (pre && !obj.every((o) => o === pre || o.startsWith(`${pre}_`))) pre = pre.slice(0, -1);
    for (const id of ids) {
      const st = h.states[id], d = id.split(".")[0], c = st.attributes?.device_class, k = `${h.entities?.[id]?.translation_key || ""} ${id.split(".")[1].slice(pre.length)}`.toLowerCase();
      const put = (x) => { r[x] ??= id; };
      const low = /salt|salz|zout/.test(k) ? "salt" : /rinse_?(aid|refill)|klarsp|abrillant/.test(k) ? "rinse" : /detergent/.test(k) ? "det" : /softener/.test(k) ? "soft" : "";
      if (low) { if ((d === "binary_sensor" && (c === "problem" || /refill|low|empty|lack|nearly/.test(k))) || (d === "sensor" && /low|empty|lack|nearly/.test(k))) r.more.push([low, id]); }
      else if (d === "binary_sensor") {
        if (/lock|auto_?door|remote/.test(k)) continue;
        if (c === "door" || c === "opening" || /door(_open)?$/.test(k)) put("door");
        else if (/complet|finish/.test(k)) put("fin");
        else if (/error|fault|failure/.test(k)) put("err");
        else if (/oven_state/.test(k)) put("oven");
      } else if (d === "sensor") {
        if (c === "timestamp") { if (!/start|begin|last/.test(k)) put("end"); }
        else if (c === "power") put("power");
        else if (c === "temperature") { if (!/water|probe|core|food|meat|fridge|freez/.test(k)) r[/target|set_?point|set_?temp/.test(k) ? "set" : "cur"].push(id); }
        else if (/remain|time_left|rest/.test(k)) put("left");
        else if (/initial_time|total_time/.test(k)) put("total");
        else if (/error|fault/.test(k)) put("msg");
        else if (/course|program(me)?(_name)?$|active_program|oven\w*_mode|(^|_| )cycle$/.test(k)) { if (gone(h.states[r.prog])) r.prog = id; }
        else if (/spin/.test(k)) put("spin");
        else if (/(water|wash)_?temp/.test(k)) put("temp");
        else if (/dry_?level/.test(k)) put("dries");
        else if (/(run|process|operation|job|machine|current|washer|dryer|dishwasher)_state|phase|status$|(^|_| )state$/.test(k) && !/pre_state|cooktop|oven_(lower|upper)/.test(k)) r.say.push(id);
      } else if (d === "select" && /active_program/.test(k)) put("prog");
    }
    return r;
  }
  const RGB = { washer: "56,189,248", dryer: "251,146,60", dishwasher: "45,212,191", oven: "248,113,113", heat: "251,146,60", ok: "74,222,128", warn: "245,158,11" };

  const I18N = {
    en: {
      plug_off: "The plug is off", plug_on: "Turn on",
      k_washer: "Washing machine", k_dryer: "Dryer", k_dishwasher: "Dishwasher", k_oven: "Oven",
      ph_heat: "Heating the water", ph_wash: "Washing", ph_spin: "Spinning", ph_end: "Finishing", ph_dry: "Drying", ph_cool: "Cooling down",
      ph_oheat: "Heating up", ph_hold: "At temperature", ph_pause: "Paused",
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
      l_entity: "Power of its plug, or any entity of the appliance", l_kind: "Appliance", l_door_entity: "Door sensor (optional)", l_price: "Price per kWh (empty: the shared one)",
      card_desc: "Washing machine, dryer, dishwasher or oven: how long is left, what it costs, and a nudge when the laundry is still inside. With a smart plug or its own integration.",
    },
    es: {
      plug_off: "El enchufe está apagado", plug_on: "Encender",
      k_washer: "Lavadora", k_dryer: "Secadora", k_dishwasher: "Lavavajillas", k_oven: "Horno",
      ph_heat: "Calentando el agua", ph_wash: "Lavando", ph_spin: "Centrifugando", ph_end: "Terminando", ph_dry: "Secando", ph_cool: "Enfriando",
      ph_oheat: "Calentando", ph_hold: "A temperatura", ph_pause: "En pausa",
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
      l_entity: "Potencia de su enchufe, o cualquier entidad del aparato", l_kind: "Electrodoméstico", l_door_entity: "Sensor de la puerta (opcional)", l_price: "Precio por kWh (vacío: el compartido)",
      card_desc: "Lavadora, secadora, lavavajillas u horno: cuánto le falta, lo que cuesta y un aviso si la ropa sigue dentro. Con un enchufe inteligente o su propia integración.",
    },
    ca: {
      plug_off: "L'endoll està apagat", plug_on: "Encén",
      k_washer: "Rentadora", k_dryer: "Assecadora", k_dishwasher: "Rentaplats", k_oven: "Forn",
      ph_heat: "Escalfant l'aigua", ph_wash: "Rentant", ph_spin: "Centrifugant", ph_end: "Acabant", ph_dry: "Assecant", ph_cool: "Refredant",
      ph_oheat: "Escalfant", ph_hold: "A temperatura", ph_pause: "En pausa",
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
      l_entity: "Potència del seu endoll, o qualsevol entitat de l'aparell", l_kind: "Electrodomèstic", l_door_entity: "Sensor de la porta (opcional)", l_price: "Preu per kWh (buit: el compartit)",
      card_desc: "Rentadora, assecadora, rentaplats o forn: quant li falta, el que costa i un avís si la roba encara és a dins. Amb un endoll intel·ligent o la seva integració.",
    },
    de: {
      plug_off: "Die Steckdose ist aus", plug_on: "Einschalten",
      k_washer: "Waschmaschine", k_dryer: "Trockner", k_dishwasher: "Geschirrspüler", k_oven: "Backofen",
      ph_heat: "Heizt das Wasser", ph_wash: "Wäscht", ph_spin: "Schleudert", ph_end: "Fast fertig", ph_dry: "Trocknet", ph_cool: "Kühlt ab",
      ph_oheat: "Heizt auf", ph_hold: "Temperatur erreicht", ph_pause: "Pausiert",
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
      l_entity: "Leistung der Steckdose oder eine Entität des Geräts", l_kind: "Gerät", l_door_entity: "Türsensor (optional)", l_price: "Preis pro kWh (leer: der gemeinsame)",
      card_desc: "Waschmaschine, Trockner, Geschirrspüler oder Backofen: wie lange noch, was es kostet, und ein Hinweis, wenn die Wäsche noch drin ist. Mit smarter Steckdose oder eigener Integration.",
    },
    nl: {
      plug_off: "De stekker staat uit", plug_on: "Aanzetten",
      k_washer: "Wasmachine", k_dryer: "Droger", k_dishwasher: "Vaatwasser", k_oven: "Oven",
      ph_heat: "Water opwarmen", ph_wash: "Wassen", ph_spin: "Centrifugeren", ph_end: "Afronden", ph_dry: "Drogen", ph_cool: "Afkoelen",
      ph_oheat: "Opwarmen", ph_hold: "Op temperatuur", ph_pause: "Gepauzeerd",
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
      l_entity: "Vermogen van de stekker, of een entiteit van het apparaat", l_kind: "Apparaat", l_door_entity: "Deursensor (optioneel)", l_price: "Prijs per kWh (leeg: de gedeelde)",
      card_desc: "Wasmachine, droger, vaatwasser of oven: hoe lang nog, wat het kost, en een seintje als de was er nog in zit. Met een slimme stekker of de eigen integratie.",
    },
    "zh-Hans": {
      plug_off: "插座已关闭", plug_on: "打开",
      k_washer: "洗衣机", k_dryer: "烘干机", k_dishwasher: "洗碗机", k_oven: "烤箱",
      ph_heat: "正在加热水", ph_wash: "正在洗涤", ph_spin: "正在脱水", ph_end: "即将结束", ph_dry: "正在烘干", ph_cool: "正在冷却",
      ph_oheat: "正在预热", ph_hold: "已达到温度", ph_pause: "已暂停",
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
      l_entity: "插座功率，或电器的任一实体", l_kind: "电器", l_door_entity: "门传感器（可选）", l_price: "每千瓦时电价（留空：使用共享电价）",
      card_desc: "洗衣机、烘干机、洗碗机或烤箱：还剩多久、花了多少钱，衣服还没取出时会提醒你。使用智能插座或电器自带的集成。",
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
  /* What the appliance's own integration, the colour and the drawing add. */
  const OWN = {
    en: { ph_rinse: "Rinsing", halt: "Stopped", err: "Error", err_s: "Look at its display, sort it out and start it again.", err_t: "It has stopped with an error", fill: "Refill needed", fill_t: "Running low: {x}", fill_s: "Top it up before the next wash.", f_salt: "salt", f_rinse: "rinse aid", f_det: "detergent", f_soft: "softener", open: "Open", ph_open: "Door open", oh_to: "On its way to {t}", a_usual0: " A cycle usually takes <b>{d}</b>.", e_kind: "Appliance", e_auto: "Automatic", e_paint: "Colour", e_colors: "Steel|Black|Graphite|White|Cream|Red|Blue|Green|Another colour", l_power_entity: "Power of its plug, next to its own integration (optional)", steps: "Wash|Rinse|Spin|Dry|Cool" },
    es: { ph_rinse: "Aclarando", halt: "Parado", halt_washer: "Parada", halt_dryer: "Parada", err: "Error", err_s: "Mira su pantalla, resuélvelo y ponlo en marcha otra vez.", err_t: "Se ha parado por un error", fill: "Hay que rellenar", fill_t: "Queda poco: {x}", fill_s: "Rellénalo antes del próximo lavado.", f_salt: "sal", f_rinse: "abrillantador", f_det: "detergente", f_soft: "suavizante", open: "Abierto", open_washer: "Abierta", open_dryer: "Abierta", ph_open: "Puerta abierta", oh_to: "Va hacia los {t}", a_usual0: " Un ciclo suele durar <b>{d}</b>.", e_kind: "Electrodoméstico", e_auto: "Automático", e_paint: "Color", e_colors: "Acero|Negro|Grafito|Blanco|Crema|Rojo|Azul|Verde|Otro color", l_power_entity: "Potencia de su enchufe, junto a su propia integración (opcional)", steps: "Lavar|Aclarar|Centrifugar|Secar|Enfriar" },
    ca: { ph_rinse: "Esbandint", halt: "Aturat", halt_washer: "Aturada", halt_dryer: "Aturada", err: "Error", err_s: "Mira la seva pantalla, resol-ho i torna'l a engegar.", err_t: "S'ha aturat per un error", fill: "Cal omplir", fill_t: "En queda poc: {x}", fill_s: "Omple'l abans del pròxim rentat.", f_salt: "sal", f_rinse: "abrillantador", f_det: "detergent", f_soft: "suavitzant", open: "Obert", open_washer: "Oberta", open_dryer: "Oberta", ph_open: "Porta oberta", oh_to: "Va cap als {t}", a_usual0: " Un cicle sol durar <b>{d}</b>.", e_kind: "Electrodomèstic", e_auto: "Automàtic", e_paint: "Color", e_colors: "Acer|Negre|Grafit|Blanc|Crema|Vermell|Blau|Verd|Un altre color", l_power_entity: "Potència del seu endoll, al costat de la seva integració (opcional)", steps: "Rentar|Esbandir|Centrifugar|Assecar|Refredar" },
    de: { ph_rinse: "Spült", halt: "Angehalten", err: "Fehler", err_s: "Schau auf das Display, behebe es und starte neu.", err_t: "Mit einem Fehler angehalten", fill: "Nachfüllen", fill_t: "Fast leer: {x}", fill_s: "Vor dem nächsten Durchgang nachfüllen.", f_salt: "Salz", f_rinse: "Klarspüler", f_det: "Waschmittel", f_soft: "Weichspüler", open: "Offen", ph_open: "Tür offen", oh_to: "Heizt bis {t}", a_usual0: " Ein Durchgang dauert meist <b>{d}</b>.", e_kind: "Gerät", e_auto: "Automatisch", e_paint: "Farbe", e_colors: "Edelstahl|Schwarz|Graphit|Weiß|Creme|Rot|Blau|Grün|Andere Farbe", l_power_entity: "Leistung der Steckdose, neben der eigenen Integration (optional)", steps: "Waschen|Spülen|Schleudern|Trocknen|Abkühlen" },
    nl: { ph_rinse: "Spoelen", halt: "Gestopt", err: "Fout", err_s: "Kijk op het display, los het op en start opnieuw.", err_t: "Gestopt door een fout", fill: "Bijvullen", fill_t: "Bijna op: {x}", fill_s: "Vul het bij voor de volgende was.", f_salt: "zout", f_rinse: "glansspoelmiddel", f_det: "wasmiddel", f_soft: "wasverzachter", open: "Open", ph_open: "Deur open", oh_to: "Op weg naar {t}", a_usual0: " Een cyclus duurt meestal <b>{d}</b>.", e_kind: "Apparaat", e_auto: "Automatisch", e_paint: "Kleur", e_colors: "Staal|Zwart|Grafiet|Wit|Crème|Rood|Blauw|Groen|Andere kleur", l_power_entity: "Vermogen van de stekker, naast de eigen integratie (optioneel)", steps: "Wassen|Spoelen|Centrifugeren|Drogen|Afkoelen" },
    "zh-Hans": { ph_rinse: "正在漂洗", halt: "已停止", err: "故障", err_s: "查看显示屏，处理后重新启动。", err_t: "因故障停止", fill: "需要补充", fill_t: "即将用完：{x}", fill_s: "请在下次洗涤前补充。", f_salt: "软水盐", f_rinse: "漂洗剂", f_det: "洗涤剂", f_soft: "柔顺剂", open: "已打开", ph_open: "门开着", oh_to: "正在升至 {t}", a_usual0: "一个周期通常需要 <b>{d}</b>。", e_kind: "电器", e_auto: "自动", e_paint: "颜色", e_colors: "不锈钢|黑色|石墨色|白色|奶油色|红色|蓝色|绿色|其他颜色", l_power_entity: "插座功率，配合电器自带集成使用（可选）", steps: "洗涤|漂洗|脱水|烘干|冷却" },
  };
  for (const l in OWN) Object.assign(I18N[l], SHT[l], OWN[l]);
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
   * washer-dryer drying (`dried`). `cur` is the cycle still running, if any. An integration that asks
   * every few minutes may miss the end of a load: washing again after drying is another one (`next`).
   */
  function cyclesOf(pts, now, endMs, price) {
    const runs = [];
    let r = null, low = null, idle = null; // idle: what it drew since it went low, its own only if the cycle goes on
    const join = () => { if (idle) { r.wh += idle.wh; r.cost += idle.cost; } idle = null; };
    const close = (e) => { if (r.hb && r.hb.e - r.hb.s >= 3 * MIN) r.blocks.push(r.hb); r.hb = null; r.e = e; r.dried = !!driedIn(r, r.e - r.s); if (r.e - r.s >= 3 * MIN && r.wh >= 5) runs.push(r); r = null; low = null; idle = null; };
    for (let i = 0; i < pts.length; i++) {
      const { t, v } = pts[i], t2 = i + 1 < pts.length ? pts[i + 1].t : now;
      if (r && low !== null && t - low >= endMs) close(low);
      if (r?.dry && v === WET) { r.next = true; close(t); }
      if (v >= ON) { if (!r) r = { s: t, e: t, wh: 0, cost: 0, blocks: [], hb: null }; join(); low = null; } else if (r && low === null) { low = t; idle = { wh: 0, cost: 0 }; }
      if (!r) continue;
      if (v === DRYING) r.dry = true;
      const wh = (v * (t2 - t)) / HR, to = idle || r;
      to.wh += wh;
      if (price) to.cost += (wh / 1000) * (price(t) ?? 0);
      if (v >= HEAVY) { if (r.hb && t - r.hb.e <= MIN) { r.hb.e = t2; r.hb.hot ||= v >= HEAT; } else { if (r.hb && r.hb.e - r.hb.s >= 3 * MIN) r.blocks.push(r.hb); r.hb = { s: t, e: t2, hot: v >= HEAT }; } }
    }
    let cur = null;
    if (r) { if (low !== null && now - low >= endMs) close(low); else { join(); cur = r; cur.e = now; } }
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

  /* ---------- the drawing: each appliance in CSS 3D, in em, so a format only sets its font size ---------- */
  const O = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
  /* Pieces of a flat drawing: [path, fill, opacity, stroke, stroke width]. */
  function flat(to, vb, parts) {
    const s = sv("svg", { viewBox: vb }, to);
    for (const [d, fill = "none", op = 1, stroke, w] of parts) sv("path", { d, fill, opacity: op, ...(stroke ? { stroke, "stroke-width": w, "stroke-linecap": "round", "stroke-linejoin": "round" } : {}) }, s);
    return s;
  }
  /* A flat piece in space: size, the place of its corner and its turn. */
  const pl = (to, w, h, x, y, z, cls, r = "") => { const e = el("div", `p ${cls}`, to); e.style.cssText = `width:${w}em;height:${h}em;transform:translate3d(${+x.toFixed(2)}em,${+y.toFixed(2)}em,${+z.toFixed(2)}em) ${r}`; return e; };
  const LINES = [["M0 4h78v9H0z", "#fff", 0.5], ["M0 24h112v6H0z", "#fff", 0.22]];
  const WAVE = "M0 12q25-14 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0V140H0z";
  const LAUNDRY = [
    ["M22 118c4-26 26-34 46-30 10 14 26 14 34 0 18 0 30 14 34 32-6 34-34 58-64 56-28-2-52-26-50-58z", "#e2557f"],
    ["M30 132c30 10 66 10 100 0l-3 11c-30 9-62 9-93 0zM38 156c24 7 52 7 78 0l-8 9c-20 5-42 5-62 0z", "#fff", 0.28],
    ["M100 126c10-20 34-32 58-26 18 6 24 24 16 42-14 26-46 42-76 34-14-10-10-34 2-50z", "#2f6fd0"],
    ["M112 132c14-14 32-20 50-14M108 160c22 6 44-2 58-20", "none", 0.7, "#9cc3ff", 2.4],
    ["M58 74c14-22 48-26 62-8 8 14 0 34-20 38-24 4-48-8-42-30z", "#f4b53f"],
    ["M72 66l8 34M90 58l8 42M108 58l4 38", "none", 0.6, "#fff", 5],
    ["M120 74c14-10 34-6 42 8 4 12-4 22-16 22-18 0-34-14-26-30z", "#f8fafc"],
    ["M130 82c10 4 20 6 30 4M134 94c8 2 14 2 20 0", "none", 1, "#b9c4d0", 3],
    ["M44 112c10 14 12 30 8 48M84 116c-4 16 0 34 8 48M132 118c8 14 6 34-4 50", "none", 0.2, "#000", 4],
    [O(76, 104, 34), "#fff", 0.1], [O(120, 160, 40), "#000", 0.1],
  ];
  const ROAST = [
    ["M28 42c-6-18 12-34 38-34s44 14 38 34z", "#a85a1c"], ["M31 38C27 22 44 10 66 10s36 9 36 20c-20 8-50 10-71 8z", "#d98a35"], ["M42 24q22-14 46-3", "none", 0.75, "#ffe0ae", 3.5],
    ["M92 40c-2-12 8-20 17-16 7 4 6 11 0 14l-7 5z", "#c46f25"], ["M110 24q6-7 9-3 5 0 2 5-3 4-8 3z", "#fff3dc"],
    [O(20, 40, 7) + O(100, 43, 6.5), "#e8b64c"], [O(32, 43, 6), "#d99a35"], [O(114, 42, 5), "#dc4a2c"], ["M84 40c5-9 12-7 13-2M22 34c-2-8 5-10 8-6", "none", 1, "#6da34d", 3],
    ["M4 41h124l-8 15H12z", "#9aa4af"], ["M2 39h128v4H2z", "#e2e8f0"],
  ];
  const CUTLERY = [
    ["M8 4q4 0 4 8t-3 9v20H7V21q-3-1-3-9t4-8zM17 2v14M20 2v14M23 2v14M17 14q3 5 6 0M20 17v24M28 3q4 6 2 18h-2v20", "none", 1, "#f8fafc", 2.6],
    ["M1 34h32l-3 32H4z", "#64748b"], ["M7 38l1 25M14 38v25M21 38v25M27 38l-1 25", "none", 0.25, "#000", 2.5],
  ];
  const glass = (x, c) => [[`M${x} 6h22l-3 40q0 4-4 4h-8q-4 0-4-4z`, c, 0.62], [`M${x + 4} 9l2 36`, "none", 0.8, "#fff", 3], [`M${x} 6h22`, "none", 0.9, "#fff", 2.5]];

  function art(kind) {
    const root = el("div", `ap a-${kind}`), m = el("div", "m", root), oven = kind === "oven";
    root.setAttribute("aria-hidden", "true");
    const W = 10, H = oven ? 10 : 14, D = oven ? 6.6 : 8.6, z = D / 2, b = 0.4 - z, L = -W / 2, T0 = -H / 2;
    const p = (w, h, x, y, zz, cls, r) => pl(m, w, h, x, y, zz, cls, r);
    p(W * 1.75, D * 1.9, L * 1.76, H / 2 + 0.02, D * 0.95, "sh", "rotateX(-90deg)");
    p(D, H, L, T0, -z, "side", "rotateY(-90deg)");
    p(W, D, L, T0, -z, "top", "rotateX(90deg)");
    let lcd;
    const tick = (zz) => flat(p(2.5, 2.5, 2.4, oven ? 2.4 : 3.9, zz, "tick"), "0 0 40 40", [[O(20, 20, 18), "#22c55e"], ["M11.500 20.500l6 6 11-12.500", "none", 1, "#fff", 4.2]]);
    if (kind === "washer" || kind === "dryer") {
      const cy = 1.15, c = (r, zz, cls) => p(2 * r, 2 * r, -r, cy - r, zz, cls);
      p(W, H, L, T0, z, "front hole");
      // The drum: a back that turns and rings up to its mouth, so it has real depth behind the door.
      c(3.1, z - 4, "disc back");
      for (let i = 0; i < 7; i++) c(3.45 - i * 0.03, z - 3.9 + i * 0.58, "wall").style.borderColor = `hsl(212 9% ${30 + i * 4.4}%)`;
      let holes = "";
      for (const [n, r] of [[8, 34], [14, 58], [20, 82]]) for (let i = 0; i < n; i++) holes += O(+(100 + r * Math.cos((i / n) * 6.283)).toFixed(1), +(100 + r * Math.sin((i / n) * 6.283)).toFixed(1), 3.4);
      flat(el("div", "tumb", c(2.9, z - 3.85, "")), "0 0 200 200", [[holes, "#1f252d"], ["M100 100V14M100 100 25 143M100 100l75 43", "none", 0.7, "#cbd5e1", 9]]);
      const wet = (r, zz, fill, op) => { const w = el("div", "water", c(r, zz, "clip")); flat(el("div", "wave", w), "0 0 400 140", [[WAVE, fill, op]]).setAttribute("preserveAspectRatio", "none"); return w; };
      if (kind === "washer") wet(3.05, z - 2.5, "#0ea5e9", 0.75);
      flat(el("div", "tumb cl", c(3, z - 1.9, "")), "0 0 200 200", LAUNDRY);
      c(3.05, z - 1.6, "disc lit streak tumb");
      c(3.1, z - 1.4, "disc lit warm");
      if (kind === "washer") {
        const foam = [[22, 13, 6], [33, 8, 8], [46, 14, 6], [58, 9, 5], [84, 14, 7], [97, 8, 9], [111, 13, 6], [122, 9, 4], [146, 14, 8], [160, 9, 7], [173, 14, 5]];
        flat(pl(wet(3.15, z - 0.9, "#38bdf8", 0.45), 6.3, 1, 0, -0.12, 0, ""), "0 0 200 32", [[foam.map((x) => O(...x)).join(""), "#fff", 0.7], [foam.map(([x, y, r]) => O(x - r * 0.3, y - r * 0.3, r * 0.35)).join(""), "#fff"]]);
      }
      c(3.5, z - 0.15, "rub"); c(3.35, z + 0.35, "pane disc"); c(4.15, z + 0.42, "chrome");
      p(0.55, 1.5, 3.5, cy - 0.75, z + 0.6, "hdl");
      p(9.2, 1.9, -4.6, -6.65, z + 0.04, "pnl"); p(1.5, 1.5, -0.75, -6.45, z + 0.3, "knob");
      flat(p(2.6, 0.9, -4.1, -6.15, z + 0.08, ""), "0 0 130 45", LINES);
      lcd = p(3.3, 1.35, 1.1, -6.37, z + 0.08, "lcd");
      p(W, 0.45, L, H / 2 - 0.45, z + 0.03, "kick");
      tick(z + 0.9);
    } else if (kind === "dishwasher") {
      const y0 = -6.2, y1 = 5.9, w = W - 0.8, x = L + 0.4, d = D - 0.4;
      p(w, y1 - y0, x, y0, b, "stb ins");
      p(d, y1 - y0, x, y0, b, "stl ins", "rotateY(-90deg)"); p(d, y1 - y0, -x, y0, b, "stl ins", "rotateY(-90deg)");
      p(w, d, x, y1, b, "stf ins", "rotateX(90deg)"); p(w, d, x, y0, b, "stf ins", "rotateX(90deg)");
      p(w, y1 - y0, x, y0, b + 0.1, "lit wet"); p(w, y1 - y0, x, y0, b + 0.12, "lit warm");
      flat(p(W, H, L, T0, z - 0.02, ""), "0 0 100 140", [["M0 0h100v8H0zM0 8h4v121H0zM96 8h4v121h-4z", "#737d88"], ["M0 129h100v11H0z", "#2a3038"]]);
      const rack = (cls) => { const g = el("div", `g rk ins ${cls}`, m); return (gw, gh, gx, gy, gz, c2, r) => pl(g, gw, gh, gx, gy, gz, c2, r); };
      const wires = (q, h, y) => { for (const zz of [b + 0.6, z - 0.9]) q(8.8, h, -4.4, y, zz, "wire"); for (const xx of [-4.4, 4.4]) q(D - 1.9, h, xx, y, b + 0.6, "wire", "rotateY(-90deg)"); };
      const up = rack("hi"), low = rack("");
      for (const zz of [b + 1.2, b + 3.4, z - 1.6]) flat(up(8.4, 2.6, -4.2, -3.7, zz, ""), "0 0 168 52", [0, 1, 2, 3, 4, 5].flatMap((i) => glass(i * 28 + 3, ["#bfe3ff", "#e2f1ff", "#c7f0e4"][i % 3])));
      wires(up, 1, -1.95);
      for (let i = 0; i < 7; i++) low(4.4, 4.4, -3.7 + i * 0.95, -0.1, -2, "plate", "rotateY(-62deg)");
      flat(low(1.7, 3.4, 2.55, 1.2, z - 1.5, ""), "0 0 34 68", CUTLERY);
      wires(low, 1.5, 3.3);
      for (const [y, k] of [[5.3, 5.2], [-1, 2.6]]) {
        el("i", "arm", p(6.4, 0.38, -3.2, y, 0, "ins g3"));
        for (let i = 0; i < 5; i++) el("i", "jet", p(1.1, k, -3.7 + i * 1.55, y - k, 1.4 - (i % 2) * 2.4, "ins")).style.animationDelay = `${i * 0.19}s`;
      }
      const dr = el("div", "p door", m), q = (...a) => pl(dr, ...a), dh = H - 1.1;
      q(W, dh, 0, -dh - 1.1, 0, "front"); q(W, dh, 0, -dh - 1.1, 0.02, "rim"); q(W - 0.7, dh - 0.7, 0.35, -dh - 0.75, -0.35, "inn stl");
      q(8.8, 1.35, 0.6, -13.5, 0.1, "pnl"); q(6.4, 0.42, 1.8, -11.6, 0.5, "hdl");
      flat(q(2.6, 0.9, 1.1, -13.25, 0.14, ""), "0 0 130 45", LINES);
      lcd = q(3, 1.35, 5.9, -13.5, 0.14, "lcd");
      flat(q(2.2, 2.2, 7, -3.7, 0.4, "need"), "0 0 40 40", [[O(20, 20, 19), "#f59e0b"], ["M20 9q9 11 9 16a9 9 0 0 1-18 0q0-5 9-16z", "#2b1700"]]);
      for (let i = 0; i < 4; i++) el("i", "vap", p(4, 4, -4 + i * 1.6, -8.2, z + 0.3, "")).style.animationDelay = `${i * 0.7}s`;
      tick(z + 1.6);
    } else {
      const x0 = -3.9, y0 = -1.2, w = 7.8, h = 4.7, d = D - 0.5;
      p(W, H, L, T0, z, "front blk");
      p(w, h, x0, y0, b, "cav"); p(d, h, x0, y0, b, "cavs", "rotateY(-90deg)"); p(d, h, -x0, y0, b, "cavs", "rotateY(-90deg)");
      p(w, d, x0, y0 + h, b, "cavf", "rotateX(90deg)"); p(w, d, x0, y0, b, "cavf", "rotateX(90deg)");
      p(w, h, x0, y0, b + 0.05, "lit fire");
      flat(p(3, 3, -1.5, y0 + 0.7, b + 0.1, ""), "0 0 60 60", [[O(30, 30, 25), "none", 0.45, "#000", 3], ["M30 30c-4-16 8-20 10-14s-4 12-10 14c16-4 20 8 14 10s-12-4-14-10c4 16-8 20-10 14s4-12 10-14c-16 4-20-8-14-10s12 4 14 10z", "#000", 0.4]]);
      for (const zz of [b + 1.2, b + 2.8, b + 4.4]) p(6.8, 0.2, -3.4, y0 + 0.25, zz, "el");
      p(w, d - 0.4, x0, 2.35, b + 0.2, "grid", "rotateX(90deg)");
      flat(p(6.6, 2.9, -3.3, -0.35, 0.5, "food"), "0 0 132 58", ROAST);
      for (let i = 0; i < 3; i++) el("i", "vap", p(2.4, 2.4, -3 + i * 1.9, -0.1, 1.6, "")).style.animationDelay = `${i * 0.9}s`;
      p(w, h, x0, y0, z - 0.3, "lit amb"); p(w, h, x0, y0, z + 0.05, "win"); p(12, 8, -6, -2.8, z + 0.1, "lit halo");
      p(w, 0.5, x0, -2.35, z + 0.65, "hdl"); p(1.5, 1.5, -4.3, -4.55, z + 0.25, "knob"); p(1.5, 1.5, 2.8, -4.55, z + 0.25, "knob");
      lcd = p(3.8, 1.35, -1.9, -4.5, z + 0.08, "lcd pnl");
      tick(z + 0.9);
    }
    return { root, lcd: el("span", null, lcd) };
  }

  /* The colour chosen, and the usual one of each appliance. */
  const paint = (c) => (Array.isArray(c) && c.length === 3 ? `rgb(${c.map((x) => Math.min(255, Math.max(0, Number(x) || 0))).join(",")})` : typeof c === "string" && /^(#[0-9a-f]{3,8}|[a-z]{3,20})$/i.test(c.trim()) ? c.trim() : "");
  const PAINTS = ["#b3b8be", "#1d1f24", "#55595f", "#eceef0", "#e8dcc0", "#9f1f2a", "#28486a", "#5d7b6a"];
  const USUAL = { washer: PAINTS[3], dryer: PAINTS[3], dishwasher: PAINTS[0], oven: PAINTS[1] };
  const HOLE = "radial-gradient(circle 3.42em at 5em 8.15em,#0000 98%,#000 100%)", RIM = "radial-gradient(closest-side,#0000 76%,#000 77.5%)";
  const ART_CSS = `
.ap{position:relative;flex:none;width:14.4em;height:17em;perspective:64em;perspective-origin:50% 42%}.a-oven{height:14.4em}
.ap *{box-sizing:border-box}
.m,.g{position:absolute;transform-style:preserve-3d}.m{left:50%;top:50%;transform:translateY(.3em) rotateX(-9deg) rotateY(23deg);transition:transform .9s cubic-bezier(.3,.9,.3,1)}.g{left:0;top:0}
.p{position:absolute;left:0;top:0;transform-origin:0 0}.p svg{display:block;width:100%;height:100%;overflow:visible}
.sh{background:radial-gradient(closest-side,#000b,#0006 45%,transparent)}.lt .sh{background:radial-gradient(closest-side,#33415588,#33415533 50%,transparent)}
.side{background:linear-gradient(90deg,#0009,#0003 70%,#fff1 98%),color-mix(in srgb,var(--paint) 84%,#000)}
.top{background:linear-gradient(0deg,#fff5,#fff1),var(--paint)}
.front{background:linear-gradient(100deg,#fff3,#fff0 22%,#fff2 48%,#0000 60%,#0003),repeating-linear-gradient(0deg,#0000 0 .06em,#00000009 .06em .12em),var(--paint);box-shadow:inset 0 0 0 .05em #fff3,inset 0 -.5em .8em #0003;transition:opacity .6s}
.hole{-webkit-mask:${HOLE};mask:${HOLE}}.kick{background:linear-gradient(#0009,#000c)}
.disc,.clip,.wall,.rub,.chrome,.knob,.plate,.streak{border-radius:50%}.clip{overflow:hidden}
.wall{border:.55em solid #7c858f}.back{background:radial-gradient(circle,#4b535d 0 14%,#8f99a4 15% 17%,#59626d 18%,#7b8590 60%,#434a53)}
.chrome{background:conic-gradient(from 210deg,#f8fafc,#8b95a1,#e2e8f0,#59626d,#cbd5e1,#fff,#77818d,#f8fafc);-webkit-mask:${RIM};mask:${RIM}}
.rub{border:.42em solid #15181d}
.pane{background:radial-gradient(circle at 32% 24%,#ffffff73 0 7%,#fff0 26%),radial-gradient(circle at 70% 82%,#ffffff2b,#fff0 30%),radial-gradient(circle,#0f172a00 55%,#0f172a88)}
.pnl{background:linear-gradient(#0b0e13,#1b2028);border-radius:.3em;box-shadow:inset 0 0 0 .05em #ffffff22}
.lcd span{display:block;font:600 .95em/1.42 ui-monospace,Menlo,Consolas,monospace;color:rgb(var(--rgb));text-align:center;white-space:nowrap;text-shadow:0 0 .5em rgba(var(--rgb),.8)}
.knob{background:conic-gradient(from 40deg,#f1f5f9,#64748b,#e2e8f0,#475569,#f1f5f9);box-shadow:0 .12em .3em #000a,inset 0 0 0 .18em #1e2530}
.hdl{border-radius:.3em;background:linear-gradient(#f8fafc,#8b95a1 55%,#475569);box-shadow:0 .4em .5em #0008}
.lit{opacity:0;transition:opacity .6s}.tick{opacity:0;transition:opacity .3s}.s-done .tick,.s-wait .tick{opacity:1}
.tumb,.wave,.water{width:100%;height:100%}.water{transform:translateY(6.8em);transition:transform 1s ease-in-out}.wave{width:200%}
.s-run .water{transform:translateY(3.7em)}.s-run.ph-rinse .water{transform:translateY(3em)}.s-run.ph-spin .water,.s-run.ph-end .water{transform:translateY(5.9em)}.s-run.ph-dry .water,.s-run.ph-cool .water{transform:translateY(6.8em)}
.warm{background:radial-gradient(circle at 50% 80%,#fb923ccc,#ea580c55 55%,#0000)}.ph-dry .warm{opacity:.85}.ph-heat .warm{opacity:.6}
.streak{background:conic-gradient(#fff0 0 4%,#fff5 7%,#fff0 13%,#60a5fa66 30%,#fff0 38%,#f472b655 55%,#fff0 63%,#fff4 80%,#fff0 88%)}.ph-spin .streak{opacity:.9}
.s-idle .cl{opacity:0}
.s-run .wave{animation:wv 2.2s linear infinite}
.s-run .tumb{animation:sw 3s ease-in-out infinite alternate}.s-run.ph-rinse .tumb{animation-duration:2.1s}.s-run.ph-end .tumb,.s-run.ph-cool .tumb{animation-duration:4.5s}
.s-run.ph-dry .tumb{animation:sp 3.2s linear infinite}.s-run.ph-spin .tumb{animation:sp .5s linear infinite}
.ph-pause .tumb,.ph-pause .wave,.ph-pause .arm,.ph-pause .jet{animation-play-state:paused!important}
.ins{visibility:hidden;transition:visibility 0s .9s}.s-run .ins,.s-done .ins,.dopen .ins{visibility:visible;transition-delay:0s}
.door{width:0;height:0;transform-style:preserve-3d;transform:translate3d(-5em,7em,4.42em);transition:transform .9s cubic-bezier(.3,.9,.3,1)}.inn,.rim{transition:opacity .6s}
.rim{border:.16em solid var(--paint);opacity:0;background:linear-gradient(115deg,#fff3 0 12%,#fff0 13% 20%,#fff2 21% 25%,#fff0 26%)}
.s-run .door .front{opacity:.13}.s-run .inn{opacity:0}.s-run .rim{opacity:1}
.s-done .door{transform:translate3d(-5em,7em,4.42em) rotateX(-9deg)}.s-done .a-dishwasher .m{transform:translate(-.7em,.3em) scale3d(.95,.95,.95) rotateX(-9deg) rotateY(23deg)}
.dopen .door{transform:translate3d(-5em,7em,4.42em) rotateX(-82deg)}.dopen .a-dishwasher .m{transform:translate(-2.4em,-2.3em) scale3d(.72,.72,.72) rotateX(-17deg) rotateY(23deg)}
.dopen .door .front{opacity:1}.dopen .inn{opacity:1}.dopen .rim{opacity:0}
.stl{background:linear-gradient(#eef2f6,#9aa5b1 60%,#76818d)}.stb{background:linear-gradient(90deg,#8d98a4,#dbe2e8 30%,#c3ccd5 65%,#7f8a96)}.stf{background:linear-gradient(#5c6671,#aab4bf)}
.rk{transition:visibility 0s .9s,transform .9s .1s cubic-bezier(.3,.9,.3,1)}.dopen .rk{transform:translateZ(3.4em)}.dopen .rk.hi{transform:translateZ(1.2em)}
.plate{background:radial-gradient(circle,#fff 0 44%,#d5dde6 46% 49%,#fbfdff 51% 88%,#7dd3fc 90% 93%,#f1f5f9 95%)}
.wire{border:.1em solid #e2e8f0;border-radius:.2em;background:repeating-linear-gradient(90deg,#f8fafccc 0 .08em,#0000 .08em .72em)}
.g3{transform-style:preserve-3d}.arm,.jet,.vap{display:block;width:100%;height:100%}.arm{border-radius:.3em;background:linear-gradient(90deg,#94a3b8,#f1f5f9,#94a3b8)}
.jet{background:linear-gradient(0deg,#38bdf8dd,#7dd3fc55 60%,#0000);border-radius:50% 50% 0 0/100% 100% 0 0;opacity:0}
.s-run .arm{animation:ar 1.1s linear infinite}.s-run .jet{animation:jt 1s ease-in-out infinite}.ph-dry .arm,.ph-dry .jet,.dopen .arm,.dopen .jet{animation:none!important}
.wet{background:radial-gradient(90% 60% at 50% 100%,#38bdf8aa,#0000)}.s-run .wet{opacity:1}.ph-dry .wet,.dopen .wet{opacity:0}
.vap{border-radius:50%;background:radial-gradient(closest-side,#fff9,#fff0);opacity:0}.pop .vap,.s-run.ph-dry .a-dishwasher .vap,.s-run .a-oven .vap{animation:vp 3s ease-out infinite}.pop .vap{animation-iteration-count:3}
.need{opacity:0;transition:opacity .3s}.low .need{opacity:1}
.blk{--w:linear-gradient(#000 0 0);background:linear-gradient(115deg,#ffffff1c 0 18%,#fff0 19% 30%,#ffffff10 31% 40%,#fff0 41%),linear-gradient(#171a20,#07090c);-webkit-mask:var(--w),var(--w) 1.1em 3.8em/7.8em 4.7em no-repeat;-webkit-mask-composite:xor;mask:var(--w),var(--w) 1.1em 3.8em/7.8em 4.7em no-repeat;mask-composite:exclude}
.cav{background:linear-gradient(#23272e,#3a4049)}.cavs{background:linear-gradient(90deg,#15181d,#343a43)}.cavf{background:#1b1f25}
.fire{background:radial-gradient(75% 90% at 50% 0,#ff7a1a,#c2410c66 60%,#0000),radial-gradient(75% 70% at 50% 100%,#ffb04a,#0000)}
.amb{background:radial-gradient(80% 95% at 50% 0,#ff8a2b99,#ea580c38 60%,#ea580c10),radial-gradient(80% 50% at 50% 100%,#ffb04a88,#0000)}.halo{background:radial-gradient(closest-side,#ff7a1a66,#0000)}
.s-run .fire,.s-run .amb,.s-run .halo{opacity:var(--heat,.75)}
.el{border-radius:.2em;background:#4b535d}.s-run .el{background:#d9642a;box-shadow:0 0 .5em #ff6a0077}.s-run.ph-oheat .el{background:#ff9a3d;box-shadow:0 0 .8em .2em #ff6a00bb}
.grid{background:repeating-linear-gradient(90deg,#cbd5e1 0 .09em,#0000 .09em .55em);border:.09em solid #cbd5e1}.s-idle .food{opacity:0}
.win{background:linear-gradient(118deg,#ffffff38 0 9%,#fff0 10% 17%,#ffffff1f 18% 22%,#fff0 23%);box-shadow:inset 0 0 .7em #000,inset 0 0 0 .08em #0008}
.pop .tick{animation:pop .7s cubic-bezier(.3,1.6,.5,1)}
@keyframes wv{to{transform:translateX(-50%)}}@keyframes sw{from{transform:rotate(-70deg)}to{transform:rotate(80deg)}}@keyframes sp{to{transform:rotate(360deg)}}
@keyframes ar{to{transform:rotateY(360deg)}}@keyframes jt{0%,100%{opacity:.15}50%{opacity:.85}}@keyframes vp{0%{opacity:0}30%{opacity:.75}100%{opacity:0;transform:translateY(-3.4em) scale(1.3)}}@keyframes pop{0%{opacity:0}60%{opacity:1}}
.paused *{animation-play-state:paused!important}.still *{animation:none!important;transition:none!important}`;

  const CSS = `
:host{display:block}
[hidden]{display:none!important}
ha-card{display:block;position:relative;overflow:hidden;isolation:isolate;border-radius:var(--ha-card-border-radius,12px);border:1px solid rgba(255,255,255,.07);box-shadow:var(--ha-card-box-shadow,none);color:#fff;height:100%;box-sizing:border-box;container-type:inline-size;font-family:var(--ha-font-family-body,var(--primary-font-family,inherit));-webkit-font-smoothing:antialiased;--rgb:${RGB.washer};--acc:rgb(var(--rgb))}
.k-dryer,.stage.k-dryer{--rgb:${RGB.dryer}}.k-dishwasher{--rgb:${RGB.dishwasher}}.k-oven{--rgb:${RGB.oven}}
.ph-heat,.ph-dry,.ph-oheat,.ph-hold{--rgb:${RGB.heat}}.s-done{--rgb:${RGB.ok}}.s-wait,.low{--rgb:${RGB.warn}}.s-err{--rgb:${RGB.oven}}
.bg{position:absolute;inset:0;background:linear-gradient(155deg,#1e212b 0%,#111318 100%);z-index:-2}
.glow{position:absolute;inset:-20% -20% -20% 30%;background:radial-gradient(50% 50% at 60% 50%,rgba(var(--rgb),.6),transparent);opacity:.08;z-index:-1;pointer-events:none;transition:opacity .6s}
.s-run .glow{opacity:.18}
.in{padding:14px 14px 12px 16px}
.row{display:flex;flex-direction:row-reverse;gap:10px;align-items:center}
.pic{flex:none}.pic .ap{font-size:clamp(8.4px,3.05cqw,14px)}.pic .a-oven{font-size:clamp(9.4px,3.4cqw,15.6px)}
.info{flex:1;min-width:0}
.hd{display:flex;flex-direction:column;align-items:flex-start;gap:6px}
.tt{font-size:16px;font-weight:600;line-height:1.25;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.f-full .tt{white-space:normal;overflow-wrap:break-word;hyphens:auto;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.chip{font-size:12px;font-weight:600;padding:3px 9px;border-radius:999px;background:rgba(var(--rgb),.18);color:var(--acc);white-space:nowrap;max-width:100%;box-sizing:border-box;overflow:hidden;text-overflow:ellipsis}
.big{font-size:clamp(28px,9cqw,42px);font-weight:700;letter-spacing:-.025em;line-height:1.05;margin-top:10px;font-variant-numeric:tabular-nums}
.s-done .big{color:rgb(${RGB.ok})}
.s-idle .big,.s-wait .big,.s-done .big,.s-err .big{font-size:24px;line-height:1.15}
.sm,.prog{font-size:12.5px;line-height:1.35;margin-top:4px;opacity:.8}.prog{margin-top:8px}
.bar{display:flex;gap:4px;margin-top:11px}
.bar i{flex:1;height:5px;border-radius:3px;background:rgba(255,255,255,.13);overflow:hidden}.bar i::after{content:"";display:block;height:100%;border-radius:3px;background:rgb(var(--rgb));transform:scaleX(var(--k,0));transform-origin:0 0;transition:transform .8s}
.lab{display:flex;gap:4px;margin-top:4px;font-size:11.5px;line-height:1.3}.lab span{flex:1;min-width:0;white-space:nowrap;opacity:.75}.lab .now{color:var(--acc);font-weight:600;opacity:1}
.btn{all:unset;box-sizing:border-box;margin-top:9px;min-height:32px;padding:0 14px;border-radius:9px;font-size:12.5px;font-weight:600;background:rgba(var(--rgb),.2);color:var(--acc);cursor:pointer;display:inline-flex;align-items:center}
.btn:focus-visible{outline:2px solid currentColor;outline-offset:2px}
.ft{display:flex;flex-wrap:wrap;gap:2px 10px;margin-top:12px;font-size:12px;opacity:.72}
.note{display:flex;gap:10px;align-items:flex-start;margin-top:12px;padding:10px 12px;border-radius:12px;background:rgba(var(--rgb),.12)}
.note.warn{background:rgba(${RGB.warn},.16);color:#fde68a}
.note b{display:block;font-size:13.5px;font-weight:600}
.note span{display:block;font-size:12.5px;opacity:.9;margin-top:2px}
.lt{color:#0f172a;border-color:rgba(15,23,42,.08);--acc:color-mix(in srgb,rgb(var(--rgb)) 45%,#000)}
.lt .bg{background:linear-gradient(155deg,#ffffff 0%,#f3f5f9 100%)}
.lt .chip,.lt .note:not(.warn){color:var(--acc)}
.lt.s-done .big{color:#15803d}
.lt .bar i{background:rgba(15,23,42,.12)}
.lt .note.warn{color:#78350f}
.note.bad{background:rgba(${RGB.oven},.18);color:#fecaca}.lt .note.bad{color:#7f1d1d}
.adv{display:none;font-size:12.5px;font-weight:600;line-height:1.3;margin-top:3px;color:var(--acc);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.adv.warn{color:rgb(${RGB.warn})}.lt .adv{color:color-mix(in srgb,rgb(var(--rgb)) 55%,#000)}.lt .adv.warn{color:#92400e}
${LY.CSS}
.f-row .ft,.f-row .note,.f-row .chip,.f-row .sm,.f-row .bar,.f-row .btn,.f-compact .ft,.f-compact .note,.f-compact .chip,.f-compact .sm,.f-tile .ft,.f-wide .ft,.lab,.f-row .prog,.f-compact .prog,.f-tile .prog,.f-wide .prog{display:none!important}
.f-full .lab,.f-wide .lab{display:flex!important}.f-full .lab span:not(.now){visibility:hidden}.lab[hidden]{display:none!important}
.f-row .adv,.f-compact .adv{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:1;white-space:normal}.f-compact .adv{-webkit-line-clamp:2;margin-top:4px}.f-compact .adv.warn{-webkit-line-clamp:3;line-height:1.2}.f-row .adv.warn{-webkit-line-clamp:2;line-height:1.2}
.f-row .tt,.f-compact .tt,.f-tile .tt,.f-wide .tt{white-space:normal;overflow-wrap:break-word;hyphens:auto;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;line-height:1.15}
.f-tile .chip,.f-full .chip{white-space:normal;border-radius:12px}
.f-row .in,.f-compact .in,.f-wide .in{padding:0 14px 0 6px}.f-tile .in{padding:0 8px 0 14px}
.f-row .row,.f-compact .row,.f-wide .row{flex-direction:row}
.f-compact .big,.f-tile .big,.f-wide .big{font-size:28px;margin-top:4px}
.f-compact.s-idle .big,.f-compact.s-wait .big,.f-compact.s-done .big,.f-compact.s-err .big,.f-tile.s-idle .big,.f-tile.s-wait .big,.f-tile.s-done .big,.f-tile.s-err .big,.f-wide.s-idle .big,.f-wide.s-wait .big,.f-wide.s-done .big,.f-wide.s-err .big{font-size:19px}
.f-compact .bar,.f-compact .btn,.f-tile .bar,.f-wide .bar{margin-top:7px}.f-compact .tt,.f-tile .tt,.f-wide .tt{font-size:15px}
.f-compact .ap,.f-wide .ap{font-size:5.9px}.f-compact .a-oven,.f-wide .a-oven{font-size:6.6px}.f-tile .ap{font-size:clamp(5px,3.05cqw,8.6px)}.f-tile .a-oven{font-size:clamp(5px,2.95cqw,9.6px)}.f-tile.noted .ap{font-size:6.4px}.f-row.dopen .m{transform:translate(-1em,-3.4em) scale3d(.58,.58,.58) rotateX(-17deg) rotateY(23deg)!important}
.f-row .row{gap:10px;flex:1;min-width:0}
.f-row .ap{font-size:2.8px}.f-row .a-oven{font-size:3.1px}
.f-row .info{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:10px;align-items:center}
.f-row .hd{grid-column:1;grid-row:1}
.f-row .tt{font-size:14px}
.f-row .adv{grid-column:1;grid-row:2;margin-top:1px;font-size:12px}
.f-row .big{grid-column:2;grid-row:1/3;margin:0;font-size:22px;max-width:55cqw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.f-row.s-idle .big,.f-row.s-done .big,.f-row.s-err .big{font-size:14px;font-weight:600;opacity:.9}
.f-row.noted .big{display:none}.f-row.noted .hd,.f-row.noted .adv{grid-column:1/3}
@container (max-width:290px){.f-row .adv{grid-column:1/3}.f-row .big{grid-row:1;font-size:17px}}
.f-tile .note{margin:0 0 8px;padding:7px 10px}.f-tile .note span{display:none}
.f-wide .in{flex-direction:row;align-items:center;gap:14px}.f-wide .hd{flex-direction:row;align-items:center;gap:8px}
.f-wide .row{flex:1;min-width:0}
.f-wide .note{flex:1;min-width:0;margin:0;align-self:center}.f-wide.noted .chip{display:none}
@container (min-width:560px){.f-full .in{padding:18px 5% 16px 30px}.f-full .tt{font-size:20px}.f-full .big{font-size:52px}.f-full.s-idle .big,.f-full.s-wait .big,.f-full.s-done .big,.f-full.s-err .big{font-size:34px}.f-full .sm,.f-full .prog{font-size:14px}}
${ART_CSS}`;

  const VIEW_CSS = `.stage{display:grid;place-items:center;overflow:hidden;--rgb:${RGB.washer}}.stage .ap{font-size:clamp(11px,3.4vw,16px)}.k-dishwasher{--rgb:${RGB.dishwasher}}.ph-heat,.ph-dry,.ph-oheat,.ph-hold,.k-dryer{--rgb:${RGB.heat}}.s-done{--rgb:${RGB.ok}}.s-wait{--rgb:${RGB.warn}}.s-err{--rgb:${RGB.oven}}${ART_CSS}`;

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
      this._pts = []; this._plug = []; this._past = []; this._key = null; this._was = null; this._loaded = null; this._found = null;
      this._build();
      if (this._hass) { this._now = this._own(); this._load(); }
    }

    set hass(h) {
      WS.hass(h);
      const first = !this._hass;
      this._hass = h;
      if (!this._card) return;
      this._now = this._own();
      if (first || this._loaded !== this._src) this._load();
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
    /* The plug to learn from: the entity chosen, or the plug next to an appliance that does not answer. */
    get _power() {
      const S = this._hass?.states || {}, st = S[this._config.entity], pl = S[this._config.power_entity];
      return isPower(st) ? st : this._now ? null : isPower(pl) ? pl : null;
    }
    /* Where the cycles come from: the appliance's own words, or the plug's watts. */
    get _src() { return this._now?.src || this._power?.entity_id || this._config.entity; }

    /* The appliance as its own integration tells it, or null when the card has only a plug. */
    _own() {
      const h = this._hass, c = this._config, id = c.entity, st = h?.states?.[id];
      if (!st || isPower(st)) return null;
      const ents = h.entities || {}, n = Object.keys(h.states).length, S = (x) => (x ? h.states[x] : null), val = (x) => { const t = S(x); return t && !NIL.test(String(t.state).trim()) ? t : null; };
      if (this._found?.ents !== ents || this._found.n !== n || this._found.id !== id) {
        const dev = ents[id]?.device_id;
        const ids = dev ? Object.values(ents).filter((e) => e.device_id === dev && e.entity_id && !e.disabled_by && h.states[e.entity_id]).map((e) => e.entity_id).sort() : [id];
        this._found = { ents, n, id, r: roles(h, ids), main: ids.find((x) => /^sensor\./.test(x) && ids.every((y) => y.split(".")[1].startsWith(x.split(".")[1]))) };
      }
      const { r, main } = this._found, kind = this._kind, now = Date.now(), seen = (t) => Date.parse(t?.last_updated || t?.last_changed) || now;
      const said = [...new Set([...r.say, id, main].filter(Boolean))].filter((x) => num(S(x)?.state) === null && !(x.startsWith("binary_sensor.")) && ![r.end, r.left, r.total, r.prog, r.msg, r.spin, r.temp].includes(x));
      if (said.length && said.every((x) => S(x)?.state === "unavailable") && isPower(S(c.power_entity))) return null;
      // The first that names a phase, a pause or an end decides; «running» and «on» only until one does.
      let p = null, by = null;
      for (const x of said) {
        const w = gone(S(x)) ? null : wordOf(S(x).state, kind);
        if (!by && !gone(S(x)) && !["on", "off"].includes(S(x).state)) by = x;
        if (!w || (p && ["on", "run"].includes(w))) continue;
        p = w; if (!by || !["on", "run"].includes(w)) by = x;
        if (!["on", "run"].includes(w)) break;
      }
      // The time left counts on from the moment it was said: some integrations only ask every few minutes.
      const end = val(r.end) && Date.parse(S(r.end).state), L = S(r.left), left0 = gone(L) ? null : span(L), told = left0 ? left0 : null;
      let left = end && end - now < DAY ? Math.max(0, end - now) : told === null ? null : p === "pause" ? told : Math.max(0, told - (now - seen(L)));
      const lit = kind === "oven" && r.oven ? S(r.oven)?.state === "on" : null, cav = Math.max(0, r.cur.findIndex((x) => !gone(S(x)))), curT = num(S(r.cur[cav])?.state), setT = num((r.set.map(S).find((x) => num(x?.state)) || {}).state);
      const on = S(main || id)?.state === "on" || p === "on" || p === null;
      let run = DOING.includes(p) || p === "run" || p === "pause" || (on && told > 0) || (end > now && p !== "ready" && p !== "done" && p !== "off");
      if (kind === "oven") run = lit ?? (run || (on && setT !== null));
      if (p === "off" || (p === "ready" && kind !== "oven")) run = false;
      const err = S(r.err)?.state === "on", raw = val(r.msg)?.state, msg = raw && !/no.?_?error|^ok$/i.test(raw) ? String(raw).replace(/^error[_ ]/i, "").replace(/_/g, " ") : "";
      const fin = !run && (S(r.fin)?.state === "on" ? r.fin : p === "done" ? by : null), total = span(val(r.total));
      const fmt = (x) => (h.formatEntityState ? h.formatEntityState(S(x)) : S(x).state), more = (x, u) => { const v = val(x) && fmt(x); return v ? (num(v) !== null ? `${v}${u}` : v) : ""; };
      let phase = "";
      if (run) phase = kind === "oven" ? (curT !== null && setT !== null ? curT < setT - 8 : p === "heat") ? "oheat" : "hold" : p === "heat" || DOING.includes(p) || p === "pause" ? p : kind === "dryer" ? "dry" : "wash";
      return {
        r, p, run, phase, left, total, curT, setT, err: err || !!msg, msg, fin, finAt: fin ? Date.parse(S(fin).last_changed) || now : 0, by, odd: !!by && !wordOf(S(by).state, kind), txt: by ? fmt(by) : fmt(id), src: (kind === "oven" && r.oven) || r.say.find((x) => said.includes(x)) || main || id,
        off: p === "off" || S(main || id)?.state === "off", gone: S(id).state === "unavailable", since: Date.parse(S(r.oven || main || id)?.last_changed) || now, door: S(r.door)?.state === "on",
        prog: [more(r.prog, ""), more(r.temp, "°"), more(r.spin, " rpm")].filter(Boolean).join(" · "), dries: !!r.dries || r.say.some((x) => wordOf(S(x)?.state, kind) === "dry"),
        low: [...new Set(r.more.filter(([, x]) => /^(on|present|low|empty|true)$/i.test(S(x)?.state)).map(([k]) => k))],
        power: isPower(S(c.power_entity)) ? c.power_entity : r.power && isPower(S(r.power)) ? r.power : null, ids: [...new Set([...said, r.end, r.left, r.total, r.prog, r.temp, r.spin, r.err, r.msg, r.fin, r.door, r.oven, ...r.cur, ...r.set, ...r.more.map((x) => x[1])].filter(Boolean))],
      };
    }
    /* A word of the appliance as watts, so its cycles are found as the plug's are. */
    _asW(s, prev) { const w = wordOf(s, this._kind); if (w === "on" && this._kind === "oven") return 100; /* an oven that is on is in use */ return w === null && !gone({ state: s }) ? prev : w === null || ["off", "ready", "done", "on"].includes(w) ? 0 : w === "dry" ? DRYING : w === "wash" || w === "rinse" ? WET : 100; }
    _driedOwn(r, pts) { return this._kind === "washer" && pts.some((p) => p.v === DRYING && p.t >= r.s && p.t < r.e); }
    _endMs() { return this._now ? 2 * MIN : END[this._kind] * MIN; }
    /* The plug's energy and cost during a cycle told by the appliance. */
    _spent(r, pts, price) {
      r.wh = 0; r.cost = 0;
      pts.forEach((p, i) => {
        const a = Math.max(p.t, r.s), b = Math.min(pts[i + 1]?.t ?? r.e, r.e);
        if (b > a) { const wh = (p.v * (b - a)) / HR; r.wh += wh; if (price) r.cost += (wh / 1000) * (price(a) ?? 0); }
      });
      return r;
    }
    /* Switched on and off without using anything, by a plug that was there to see it: not a cycle. */
    _idle(r, plug) {
      if (r.idle === undefined) {
        let i = plug.length - 1;
        while (i >= 0 && plug[i].t > r.s) i--;
        r.idle = i >= 0 && this._spent(r, plug, null).wh < 5 && !plug.some((p, j) => p.away && j >= i && p.t < r.e);
      }
      return r.idle;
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
      const pic = el("div", "pic", row);
      const info = el("div", "info", row);
      const hd = el("div", "hd", info);
      const tt = el("div", "tt", hd);
      const chip = el("div", "chip", hd);
      const big = el("div", "big", info);
      const sm = el("div", "sm", info);
      const adv = el("div", "adv", info); // one line for the small formats: the nudge, or what the line below the value says
      const prog = el("div", "prog", info);
      const bar = el("div", "bar", info);
      bar.setAttribute("aria-hidden", "true");
      const lab = el("div", "lab", info);
      lab.setAttribute("aria-hidden", "true");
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
      this._e = { pic, tt, chip, big, sm, adv, prog, bar, lab, btn, ft, note, nb, ns };
      this._visible = true;
    }

    /* The last 30 days of the plug, or of the appliance's own words, to know its cycles. */
    async _load() {
      const h = this._hass, id = this._src, o = this._now, plug = o?.power;
      this._loaded = id;
      this._pts = []; this._plug = []; this._past = null;
      if (!id || (!o && !this._power)) { this._key = null; this._update(); return; }
      try {
        const now = Date.now(), ids = [id, plug].filter(Boolean);
        const r = await globalThis.__wowView.ws(h, { type: "history/history_during_period", start_time: new Date(now - 30 * DAY).toISOString(), end_time: new Date(now).toISOString(), entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false }, { bg: true });
        if (this._loaded !== id) return;
        const read = (x, f) => { const out = []; let v = 0; for (const y of r?.[x] || []) { const t = y.lu != null ? y.lu * 1000 : Date.parse(y.last_updated || y.last_changed), s = y.s ?? y.state; if (!isNaN(t)) out.push({ t, s, away: s === "unavailable" }); } return bridge(out).map((p) => ({ t: p.t, v: (v = f(p.s, v)), away: p.away })); };
        // Readings that arrived while the history was loading go after it.
        const join = (a, b) => { const last = a.at(-1)?.t || 0; return a.concat(b.filter((p) => p.t > last)).sort((x, y) => x.t - y.t); };
        const watts = (s) => num(s) ?? 0;
        this._pts = join(read(id, o ? (s, v) => this._asW(s, v) : watts), this._pts);
        if (plug) this._plug = join(read(plug, watts), this._plug);
      } catch (e) { /* no history: it learns from now on */ }
      this._past = null; this._key = null;
      this._push();
      this._update();
    }

    /* Every new reading joins its series. */
    _push() {
      const S = this._hass?.states || {}, o = this._now, add = (a, st, f) => {
        if (!st) return;
        const t = Date.parse(st.last_updated || st.last_changed) || Date.now(), last = a.at(-1);
        if (last && last.t >= t) return;
        if (last?.away && a.length > 1 && t - last.t < 15 * MIN) a.pop(); // back after a short time without connection
        a.push({ t, v: f(st.state, a.at(-1)?.v || 0), away: st.state === "unavailable" });
      };
      if (o) { add(this._pts, S[o.src], (s, v) => this._asW(s, v)); if (o.power) add(this._plug, S[o.power], (s) => num(s) ?? 0); } else add(this._pts, this._power, (s) => num(s));
    }

    /* Cycles: the finished ones before `_cut` once, and from there on each time. */
    _cycles(now, endMs, price) {
      if (!this._past) {
        const a = cyclesOf(this._pts, now, endMs, price);
        this._past = a.runs;
        this._cut = a.runs.length ? a.runs.at(-1).e + (a.runs.at(-1).next ? 0 : endMs) : now - 6 * HR;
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
      const o = this._now, key = [this._lg, isDark(h, c), c.animations, c.color, ...(o ? o.ids.map((x) => h.states[x]?.state + (h.states[x]?.last_updated || "")) : []), h.states[o?.power || c.power_entity]?.state, st?.state, st?.last_updated, door?.state, h.states[this._sw]?.state, this._pts.length, this._past ? 1 : 0, WS.home?.price ? 1 : 0].join("|");
      if (key === this._key) return;
      this._key = key;
      this._render();
    }

    _render() {
      const h = this._hass, c = this._config, card = this._card, E = this._e, lg = this._lg, fl = WI.fmtLang(h, c);
      const kind = this._kind, now = Date.now(), st = h.states[c.entity], door = h.states[c.door_entity], cur$ = WI.currency(h, c);
      if (this._artKind !== kind) { this._a = art(kind); E.pic.replaceChildren(this._a.root); this._artKind = kind; }
      const dark = isDark(h, c);
      let state = "idle", phase = "", note = null, short = "", lcd = "", prog = "", steps = null, heat = "";
      const more = [], o = this._now, deg = (v) => `${new Intl.NumberFormat(fl, { maximumFractionDigits: 0 }).format(v)}°`, hm = (ms) => `${Math.floor(ms / HR)}:${String(Math.floor((ms % HR) / MIN)).padStart(2, "0")}`;
      const tight = ["row", "compact", "tile"].includes(LY.of(c)), long = (ms) => (tight && ms >= HR ? `${hm(ms)}\u00a0h` : WI.dur(ms, lg));
      E.bar.hidden = true; E.lab.hidden = true; E.chip.hidden = true; E.btn.hidden = true; E.prog.hidden = true; E.sm.textContent = "";
      E.tt.lang = lg; E.tt.textContent = c.name || this._t(`k_${kind}`);
      const ft = [];
      const money = (v) => WI.money(v, lg, cur$);
      const kwh = (wh) => `${new Intl.NumberFormat(fl, { maximumFractionDigits: wh < 10000 ? 2 : 1 }).format(wh / 1000)} kWh`;
      const when = (t) => { const d0 = new Date(now); d0.setHours(0, 0, 0, 0); return t >= d0 ? this._t("w_today", { time: WI.time(t, fl) }) : t >= d0 - DAY ? this._t("w_yday", { time: WI.time(t, fl) }) : new Date(t).toLocaleDateString(fl, { day: "numeric", month: "short" }); };

      if (!c.entity || !st) {
        E.tt.lang = lg; E.tt.textContent = this._t(c.entity ? "not_found" : "none_t", { id: c.entity });
        E.big.textContent = "";
        E.sm.textContent = this._t("none_s");
        E.ft.replaceChildren();
        E.note.hidden = true;
        card.className = `k-${kind} s-idle f-${LY.of(c)}${dark ? "" : " lt"}`;
        card.style.setProperty("--paint", paint(c.color) || USUAL[kind]);
        E.adv.textContent = E.sm.textContent;
        return;
      }

      if (!this._power) {
        // An appliance with its own integration: what it says it is doing, and the time it says is left.
        if (!o || o.gone) { E.big.textContent = h.formatEntityState ? h.formatEntityState(st) : st.state; }
        else {
          const price = priceFn(h, c), { runs: all, cur } = this._cycles(now, this._endMs(), null), runs = o.power ? all.filter((r) => !this._idle(r, this._plug)) : all, last = runs.at(-1);
          const spent = (x) => { if (!o.power) return ""; this._spent(x, this._plug, price); return x.wh ? [kwh(x.wh), price && x.cost >= 0.01 ? money(x.cost) : ""].filter(Boolean).join(" · ") : ""; };
          const opened = o.door || h.states[c.door_entity]?.state === "on", doorAt = (x) => Date.parse(h.states[x]?.last_changed) || 0;
          prog = o.prog;
          if (o.err) {
            state = "err"; lcd = "Err";
            E.big.textContent = this._t("halt"); E.chip.textContent = this._t("err"); E.chip.hidden = false;
            note = { bad: true, warn: true, b: o.msg ? `${this._t("err")}: ${o.msg}` : this._t("err_t"), r: o.msg || this._t("err_t"), s: this._t("err_s") };
          } else if (o.run) {
            state = "run"; phase = o.phase;
            E.chip.hidden = false;
            // A phase the card has no word for is shown as the appliance says it.
            E.chip.textContent = kind === "oven" || !o.odd ? this._t(`ph_${phase}`) : o.txt;
            const doneAt = o.left ? this._t("left_s", { time: WI.time(now + o.left, fl) }) : "";
            if (kind === "oven") {
              const on = now - o.since;
              E.big.textContent = o.curT !== null ? deg(o.curT) : o.setT !== null ? deg(o.setT) : WI.dur(on, lg);
              E.sm.textContent = doneAt || (phase === "oheat" && o.setT !== null && o.curT !== null ? this._t("oh_to", { t: deg(o.setT) }) : this._t("since", { t: WI.dur(on, lg) }));
              if (phase === "oheat" && o.setT !== null && o.curT !== null) short = `→ ${deg(o.setT)}`;
              if (o.curT !== null && o.setT) steps = [[Math.min(1, o.curT / o.setT)]];
              if (o.curT ?? o.setT) heat = Math.min(1, Math.max(0.35, (o.curT ?? o.setT) / 210)).toFixed(2);
              lcd = o.curT !== null || o.setT !== null ? deg(o.curT ?? o.setT) : hm(on);
              if (on > 3 * HR) { note = { warn: true, b: this._t("long_oven_t", { t: WI.dur(on, lg) }), s: this._t("long_oven_s") }; if (!doneAt && o.curT !== null) E.sm.textContent = ""; }
            } else {
              const paused = phase === "pause";
              E.big.textContent = o.left === null ? (cur ? long(now - cur.s) : E.chip.textContent) : o.left >= MIN ? long(o.left) : this._t("almost");
              E.sm.textContent = paused ? "" : o.left >= MIN ? doneAt : "";
              if (o.left >= MIN) { lcd = hm(o.left); if (!paused) short = `${E.chip.textContent} · ${WI.time(now + o.left, fl)}`; }
              steps = this._steps(kind, o, cur, now);
            }
            if (cur) more.push(spent(cur) && this._t("so_far", { v: spent(cur) }));
            if (o.power) more.unshift(this._t("w_now", { w: `${new Intl.NumberFormat(fl).format(Math.round(num(h.states[o.power].state)))} W` }));
          } else {
            const out = o.off || opened || doorAt(o.r.door) > o.finAt || doorAt(c.door_entity) > o.finAt, laundry = kind === "washer" || kind === "dryer", ago = now - o.finAt;
            if (o.fin && kind !== "oven" && ago < (laundry && !out ? 12 * HR : 30 * MIN) && !(kind === "dishwasher" && opened && ago > 5 * MIN)) {
              state = laundry && !out && ago >= 30 * MIN ? "wait" : "done"; lcd = "End";
              E.big.textContent = this._t("done");
              const len = last && Math.abs(last.e - o.finAt) < 30 * MIN ? last.e - last.s : 0;
              E.sm.textContent = len ? this._t("done_s", { time: WI.time(o.finAt, fl), d: WI.dur(len, lg) }) : this._t("done_s", { time: WI.time(o.finAt, fl), d: "" }).split(" · ")[0];
              if (state === "wait") { const t = WI.dur(ago, lg), k = last && this._driedOwn(last, this._pts) ? "dried" : kind; note = { warn: true, b: this._t(`wait_${k}_t`, { t }), r: this._t("wait_r", { t }), s: this._t(`wait_${k}_s`) }; }
              if (len) more.push(spent(last));
            } else {
              const known = [null, "on", "off", "done", "ready"].includes(o.p) && (o.p !== "ready" || !o.by || o.txt === "on");
              E.big.textContent = opened ? this._t("open") : o.off ? this._t("off") : known ? this._t("on") : o.txt;
              if (opened) { E.chip.hidden = false; E.chip.textContent = this._t("ph_open"); }
              E.sm.textContent = last ? this._t("last", { when: when(last.e), d: WI.dur(last.e - last.s, lg) }) : "";
              const m0 = new Date(now); m0.setDate(1); m0.setHours(0, 0, 0, 0);
              const mon = runs.filter((r) => r.s >= m0);
              if (mon.length) more.push(this._t("month", { n: mon.length }));
            }
            if (state !== "wait" && o.low.length) {
              const x = o.low.map((k) => this._t(`f_${k}`)).join(", ");
              note = { warn: true, low: true, b: this._t("fill_t", { x }), s: this._t("fill_s") };
              if (state === "idle" && !opened) { E.chip.hidden = false; E.chip.textContent = this._t("fill"); }
            }
          }
          ft.push(...more.filter(Boolean));
          if (this._was === "run" && state === "done") card.classList.add("pop");
          this._was = state;
        }
      } else {
        const w = num(this._power.state), endMs = END[kind] * MIN, price = priceFn(h, c);
        const { runs, cur } = this._cycles(now, endMs, price);
        const last = runs.at(-1);
        if (cur) {
          state = "run";
          const est = kind === "oven" ? null : estimate(cur, runs, now);
          phase = phaseOf(kind, cur, w, est, now);
          E.chip.hidden = false;
          E.chip.textContent = this._t(`ph_${phase}`);
          if (est) {
            E.big.textContent = est.left >= MIN ? long(est.left) : this._t("almost");
            E.sm.textContent = est.left >= MIN ? this._t("left_s", { time: WI.time(now + est.left, fl) }) : "";
            if (est.left >= MIN) short = `${this._t(`ph_${phase}`)} · ${WI.time(now + est.left, fl)}`;
            steps = [[Math.min(1, (now - cur.s) / est.total)]];
            if (est.left >= MIN) lcd = hm(est.left);
          } else {
            E.big.textContent = long(now - cur.s);
            lcd = hm(now - cur.s);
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
            lcd = "End";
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
      if (note) { E.note.classList.toggle("warn", !!note.warn); E.note.classList.toggle("bad", !!note.bad); E.nb.textContent = note.b; E.ns.textContent = note.s || ""; E.ns.hidden = !note.s; }
      const pop = card.classList.contains("pop") && state === "done";
      E.adv.textContent = note?.warn ? note.r || note.b : short || E.sm.textContent || (state === "run" ? E.chip.textContent : "");
      E.adv.classList.toggle("warn", !!note?.warn);
      E.adv.title = E.adv.textContent;
      E.prog.textContent = prog; E.prog.hidden = !prog || state === "idle";
      E.bar.hidden = !steps;
      if (steps) {
        const [marks, names] = steps;
        while (E.bar.children.length > marks.length) E.bar.lastChild.remove();
        while (E.bar.children.length < marks.length) el("i", null, E.bar);
        marks.forEach((k, i) => E.bar.children[i].style.setProperty("--k", (+k).toFixed(3)));
        E.lab.hidden = !names;
        E.lab.replaceChildren(...(names || []).map(([x, now]) => el("span", now ? "now" : null, null, x)));
      }
      const open = !!(o?.door || (o && h.states[c.door_entity]?.state === "on"));
      this._look = { cls: `k-${kind} s-${state}${phase ? ` ph-${phase}` : ""}${dark ? "" : " lt"}${pop ? " pop" : ""}${open ? " dopen" : ""}${note?.low ? " low" : ""}${c.animations === false || reduceMotion() ? " still" : ""}`, paint: paint(c.color) || USUAL[kind], heat, lcd };
      this._draw(card, this._a, `f-${LY.of(c)}${note ? " noted" : ""}`);
      if (this._pic) this._draw(this._pic.stage, this._pic.a, "stage");
      this._pause();
      this._sheetView?.refresh();
    }

    /* The steps of a programme and how far it is: [[how full each is], [[its name, is it now]]]. */
    _steps(kind, o, cur, now) {
      const all = this._t("steps").split("|"), ks = ["wash", "rinse", "spin", "dry", "cool"], of = { washer: ["wash", "rinse", "spin", ...(o.dries ? ["dry"] : [])], dishwasher: ["wash", "rinse", "dry"], dryer: ["dry", "cool"] }[kind];
      const p = o.phase === "heat" ? "wash" : o.phase === "cool" && kind !== "dryer" ? "dry" : o.phase, at = of.indexOf(p), total = o.total || (cur && o.left !== null ? now - cur.s + o.left : null);
      if (!DOING.includes(o.p) || at < 0) return total && o.left !== null ? [[Math.min(1, Math.max(0.02, 1 - o.left / total))]] : null;
      return [of.map((_, i) => (i < at ? 1 : i === at ? 0.5 : 0)), of.map((k, i) => [all[ks.indexOf(k)], i === at])];
    }
    _draw(host, a, cls) {
      const L = this._look;
      host.className = `${L.cls} ${cls}`;
      host.style.setProperty("--paint", L.paint);
      if (L.heat) host.style.setProperty("--heat", L.heat); else host.style.removeProperty("--heat");
      a.lcd.textContent = L.lcd;
    }
    _art() {
      const host = el("div"), root = host.attachShadow({ mode: "open" });
      host.style.cssText = "width:100%";
      el("style", null, root, VIEW_CSS);
      const stage = el("div", "stage", root), a = art(this._kind);
      stage.append(a.root);
      this._pic = { stage, a };
      if (this._look) this._draw(stage, a, "stage");
      return host;
    }

    /* The fullscreen view: what the card shows now on top, and the chosen range's cycles below. */
    _sheet() {
      const h = this._hass, c = this._config, kind = this._kind, E = this._e;
      return {
        name: c.name || this._t(`k_${kind}`), sub: E.chip.hidden ? "" : E.chip.textContent, rgb: RGB[kind], light: !isDark(h, c),
        big: E.big.textContent, chips: [E.sm.textContent && [E.sm.textContent, "c"], !E.prog.hidden && [E.prog.textContent], ...[...E.ft.children].map((x) => [x.textContent]), !E.note.hidden && [E.nb.textContent, E.note.classList.contains("warn") ? "warn" : ""]],
        ranges: ["7d", "30d", "90d"], range: "30d", entity: c.entity, art: this._look ? () => this._art() : null, build: (k, t0, t1) => this._sheetBuild(k, t0, t1),
      };
    }

    async _sheetBuild(k, t0, t1) {
      const h = this._hass, c = this._config, kind = this._kind, lg = this._lg, fl = WI.fmtLang(h, c), t = (x, v) => this._t(x, v);
      const o = this._now, id = this._src;
      if (!o && !this._power) return [SHV.empty(lg)];
      const span = t1 - t0, F = WC.fmt(h, c, lg), cur$ = WI.currency(h, c), cmp = k !== "90d";
      const [H, price] = await Promise.all([SHV.hist(h, [id, o?.power].filter(Boolean), cmp ? t0 - span : t0, t1), WC.price(h, c, t0, t1)]);
      let v = 0;
      const pts = bridge((H[id] || []).map((p) => ({ ...p, away: !!o && p.s === "unavailable" }))).map((p) => ({ t: p.t, v: o ? (v = this._asW(p.s, v)) : p.v ?? 0 })), plug = o ? (o.power ? H[o.power] || [] : []).map((p) => ({ t: p.t, v: p.v ?? 0, away: p.v === null })) : pts;
      const all = cyclesOf(pts, t1, this._endMs(), price).runs.filter((r) => !o?.power || !this._idle(r, plug)), runs = all.filter((r) => r.s >= t0), prev = all.filter((r) => r.s < t0);
      if (o) all.forEach((r) => { this._spent(r, plug, price); r.dried = this._driedOwn(r, pts); });
      // Each cycle by tariff period, and all of them together.
      const used = (l) => WC.sum(l.flatMap((r) => WC.held(plug, 1e-3, r.s, r.e)), price);
      for (const r of runs) { r.x = used([r]); if (price) r.cost = r.x.cost; }
      const energy = !o || all.some((r) => r.wh > 0);
      const nf = (v, d) => new Intl.NumberFormat(fl, { maximumFractionDigits: d }).format(v);
      const kwh = (wh) => `${nf(wh / 1000, wh < 10000 ? 2 : 1)} kWh`, money = (v) => WI.money(v, lg, cur$);
      const en = (wh, cost) => [kwh(wh), price && cost >= 0.01 ? money(cost) : ""].filter(Boolean).join(" · ");
      const date = (x) => new Date(x).toLocaleDateString(fl, { weekday: "short", day: "numeric", month: "short" });
      const sum = (a, f) => a.reduce((m, r) => m + f(r), 0), wh = sum(runs, (r) => r.wh), cost = sum(runs, (r) => r.cost);
      const ds = runs.map((r) => r.e - r.s), usual = med(ds), rl = SHV.rl(lg, k);
      let ins = runs.length ? t("a_runs", { r: rl, n: runs.length, e: energy ? en(wh, cost) : "@@" }).replace(/\s*[:：]\s*@@/, "") : t("a_none", { r: rl });
      if (runs.length) ins += t(energy ? "a_usual" : "a_usual0", { d: WI.dur(usual, lg), e: en(wh / runs.length, cost / runs.length) });
      const first = pts[0]?.t ?? t1;
      if (cmp && first <= t0 - span + DAY) ins += runs.length === prev.length ? t("a_same") : t(runs.length > prev.length ? "a_more" : "a_less", { n: Math.abs(runs.length - prev.length) });
      const dried = runs.filter((r) => r.dried).length;
      if (dried && kind === "washer") ins += t("a_dried", { n: dried });
      if (first > t0 + DAY) ins += t("a_kept", { date: new Date(first).toLocaleDateString(fl, { day: "numeric", month: "long" }) });
      const out = [SHV.ins(ins)], R = used(runs);
      if (!energy) out.push(F.hint("no_meter"));
      if (!runs.length) return out;
      // Each day (each week over 90 days): its energy, and the cycles and cost in the tip.
      const step = k === "90d" ? 7 : 1, cats = [];
      for (let a = SHV.day(t0); a < t1; ) {
        const b = SHV.day(a + step * DAY + 2 * HR), rs = runs.filter((r) => r.s >= a && r.s < b), w = sum(rs, (r) => r.wh);
        cats.push({ l: k === "7d" ? new Date(a).toLocaleDateString(fl, { weekday: "short" }) : new Date(a).toLocaleDateString(fl, { day: "numeric", month: "numeric" }), v: energy ? w / 1000 : rs.length, parts: energy ? F.parts(used(rs)) : [], tip: `${date(a)} · ${t("a_tip", { n: rs.length })}${rs.length && energy ? ` · ${en(w, sum(rs, (r) => r.cost))}` : ""}` });
        a = b;
      }
      out.push(SHV.box(t(step === 1 ? "a_day" : "a_week"), SHV.bars({ cats, rgb: RGB[kind], fmt: (v) => nf(v, 2), ...(energy ? { avg: wh / 1000 / cats.length } : {}) }), energy ? F.leg(R) : null));
      if (energy) out.push(F.box(R, true) || (price ? null : F.hint("no_price")));
      // The last cycle as the plug saw it: heating, washing, spinning, drying.
      const L = runs.at(-1), lp = plug.filter((p) => p.t >= L.s - MIN && p.t <= L.e + MIN).map((p) => [p.t, p.v]);
      if (energy) out.push(SHV.box(t("a_last", { when: `${date(L.s)} ${WI.time(L.s, fl)}` }), SHV.line({ t0: L.s - MIN, t1: L.e + MIN, min: 0, series: [{ pts: lp, rgb: RGB[kind], area: true, step: true }], fmt: (v) => `${nf(v, 0)} W`, h: 200 }), SHV.leg([[`rgb(${RGB[kind]})`, `${WI.dur(L.e - L.s, lg)} · ${en(L.wh, L.cost)}`]])));
      // When it starts: the hours of the day.
      const hrs = Array.from({ length: 24 }, (_, i) => ({ l: String(i), v: 0 }));
      runs.forEach((r) => { hrs[new Date(r.s).getHours()].v++; });
      hrs.forEach((x, i) => { x.tip = `${WI.hour(i, fl)} · ${t("a_tip", { n: x.v })}`; });
      out.push(SHV.box(t("a_hours"), SHV.bars({ cats: hrs, rgb: RGB[kind], fmt: (v) => nf(v, 0), h: 150 })));
      const lng = Math.max(...ds);
      out.push(SHV.box(t("a_sum"), SHV.stats([
        { l: t("a_s_n"), v: String(runs.length) },
        energy ? { l: t("a_s_e"), v: kwh(wh) } : null,
        price && energy ? { l: t("a_s_c"), v: money(cost), s: R.avg ? F.t("avg", { p: F.per(R.avg) }) : "", c: RGB.ok } : null,
        { l: t("a_s_d"), v: WI.dur(usual, lg) },
        !energy ? null : { l: t("a_s_p"), v: kwh(wh / runs.length), s: price ? money(cost / runs.length) : "" },
        { l: t("a_s_l"), v: WI.dur(lng, lg), s: date(runs[ds.indexOf(lng)].s) },
      ])));
      out.push(SHV.box(t("a_list"), SHV.list(runs.slice(-15).reverse().map((r) => ({ b: `${date(r.s)} · ${WI.time(r.s, fl)}`, s: [WI.dur(r.e - r.s, lg), r.dried ? t("a_dry") : "", F.say(r.x)].filter(Boolean).join(" · "), v: !energy ? "" : price && r.cost >= 0.01 ? money(r.cost) : kwh(r.wh), v2: price && r.cost >= 0.01 ? kwh(r.wh) : "", c: F.top(r.x) || (r.dried ? RGB.heat : RGB[kind]) })))));
      return out.filter(Boolean);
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
      const h = this._hass, dev = h.entities?.[this._power?.entity_id]?.device_id;
      if (!dev) return null;
      return Object.values(h.entities || {}).find((r) => r.device_id === dev && r.entity_id.startsWith("switch.") && !r.hidden_by && h.states[r.entity_id])?.entity_id || null;
    }
  }

  const ED_DEF = { theme: "auto", language: "auto", kind: "auto" , layout: "auto" };
  const edSchema = (lg, plug) => {
    const sel = (o) => ({ select: { mode: "dropdown", options: o.map(([value, label]) => ({ value, label })) } });
    return [
      { name: "entity", required: true, selector: { entity: { domain: ["sensor", "binary_sensor"] } } },
      ...(plug ? [] : [{ name: "power_entity", selector: { entity: { domain: "sensor", device_class: "power" } } }]),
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

  /* The appliance and its colour, chosen by eye. */
  const LOOK_CSS = `:host{display:block;margin:4px 0 20px;color:var(--primary-text-color)}h4{display:flex;justify-content:space-between;align-items:center;margin:0 0 8px;font-size:14px;font-weight:500;min-height:32px}
button,.any{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent}button:focus-visible,.any:focus-within{outline:2px solid var(--primary-color,#03a9f4);outline-offset:3px}
.auto{font-size:13px;padding:6px 12px;border-radius:99px;border:1px solid var(--divider-color,#8884)}.auto[aria-pressed=true]{background:color-mix(in srgb,var(--primary-color,#03a9f4) 22%,transparent);border-color:var(--primary-color,#03a9f4)}
.kinds{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:16px}.kind{padding:8px 4px 10px;border-radius:14px;text-align:center;background:linear-gradient(#2a323d,#12151b);color:#fff;border:2px solid transparent;overflow:hidden}.kind[aria-pressed=true]{border-color:var(--primary-color,#03a9f4)}
.kind b{display:block;font-size:12px;font-weight:600;line-height:1.3;overflow-wrap:anywhere;hyphens:auto}
.dots{display:grid;grid-template-columns:repeat(9,minmax(0,40px));justify-content:space-between;gap:6px}.dot{position:relative;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 32% 26%,rgba(255,255,255,.65),transparent 42%),var(--c);box-shadow:inset 0 0 0 1px rgba(128,128,128,.4),inset 0 -6px 10px rgba(0,0,0,.25)}
.on{box-shadow:0 0 0 3px var(--card-background-color,#1c1c1c),0 0 0 5px var(--primary-color,#03a9f4)}.any{background:conic-gradient(#f43f5e,#f59e0b,#84cc16,#06b6d4,#6366f1,#d946ef,#f43f5e)}.any.on{background:var(--c)}.any input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}`;
  class ApplianceWowLook extends HTMLElement {
    set(h, c, emit) {
      const lg = WI.lang(h, c), t = (k) => T(lg, k), auto = !KINDS.includes(c.kind), cur = auto ? kindOf(h, c.entity) : c.kind, col = paint(c.color).toLowerCase(), key = [lg, auto, cur, col].join();
      this._emit = emit; this._cur = cur;
      if (key === this._k) return;
      this._k = key;
      if (!this.shadowRoot) this._build();
      const names = t("e_colors").split("|"), i = PAINTS.indexOf(col || USUAL[cur]);
      this._h[0].textContent = t("e_kind"); this._h[1].textContent = t("e_paint"); this._auto.textContent = t("e_auto");
      this._auto.setAttribute("aria-pressed", auto);
      for (const [k, x] of Object.entries(this._kinds)) { x.b.textContent = t(`k_${k}`); x.el.setAttribute("aria-pressed", k === cur); x.stage.style.setProperty("--paint", col || USUAL[k]); }
      this._dots.forEach((d, n) => { d.setAttribute("aria-label", names[n]); d.title = names[n]; d.setAttribute("aria-pressed", n === i); d.classList.toggle("on", n === i); });
      this._any.title = names[8]; this._any.firstChild.setAttribute("aria-label", names[8]);
      this._any.classList.toggle("on", i < 0); this._any.style.setProperty("--c", col);
      if (/^#[0-9a-f]{6}$/.test(col)) this._any.firstChild.value = col;
    }
    _build() {
      const r = this.attachShadow({ mode: "open" }), btn = (cls, p, fn) => { const b = el("button", cls, p); b.type = "button"; b.addEventListener("click", fn); return b; };
      el("style", null, r, LOOK_CSS);
      const h1 = el("h4", null, r), n1 = el("span", null, h1), kinds = el("div", "kinds", r);
      this._auto = btn("auto", h1, () => this._emit({ kind: undefined }));
      this._kinds = Object.fromEntries(KINDS.map((k) => {
        const e = btn("kind", kinds, () => this._emit({ kind: k })), root = el("div", null, e).attachShadow({ mode: "open" });
        el("style", null, root, `${VIEW_CSS}.stage .ap{font-size:4.6px}`);
        const stage = el("div", `stage still s-idle k-${k}`, root);
        stage.append(art(k).root);
        return [k, { el: e, stage, b: el("b", null, e) }];
      }));
      const h2 = el("h4", null, r), dots = el("div", "dots", r);
      this._h = [n1, el("span", null, h2)];
      this._dots = PAINTS.map((c) => { const b = btn("dot", dots, () => this._emit({ color: c === USUAL[this._cur] ? undefined : c })); b.style.setProperty("--c", c); return b; });
      this._any = el("label", "dot any", dots);
      const inp = el("input", null, this._any);
      inp.type = "color";
      inp.addEventListener("input", () => { clearTimeout(this._t); this._t = setTimeout(() => this._emit({ color: inp.value }), 60); });
    }
  }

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
        this._look = document.createElement("appliance-wow-look");
        this.append(this._look, this._form);
      }
      this._look.set(this._hass, this._config, (x) => { this._emit({ ...this._config, ...x }); this._render(); });
      this._form.hass = this._hass;
      globalThis.__wowDevice.form(this._form, edSchema(lg, isPower(this._hass.states[this._config.entity])), lg);
      this._form.data = WS.edIn({ ...ED_DEF, ...this._config });
      WS.edLink(this); // «WOW Cards settings» at the top of every editor
    }
  }

  if (!customElements.get("appliance-wow-look")) customElements.define("appliance-wow-look", ApplianceWowLook);
  if (!customElements.get("appliance-wow-editor")) customElements.define("appliance-wow-editor", ApplianceWowEditor);
  if (!customElements.get("appliance-wow-card")) {
    globalThis.__wowDevice.card(ApplianceWowCard); // a format per device
    customElements.define("appliance-wow-card", ApplianceWowCard);
    window.customCards = window.customCards || [];
    window.customCards.push({ type: "appliance-wow-card", name: "Appliance WOW Card", description: T(WI.haLang(), "card_desc"), preview: true });
    console.info(`%c APPLIANCE-WOW-CARD %c v${AP_VERSION} `, "background:#FF7A00;color:#fff;border-radius:3px 0 0 3px;padding:2px 4px", "background:#0f172a;color:#fff;border-radius:0 3px 3px 0;padding:2px 4px");
  }
})();
