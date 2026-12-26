/*
 * Vacuum WOW Card
 * WOW moment: your home in 3D, with the robot going round it and the floor getting clean behind it. And
 * when it stops, the card says what to do («Fill the clean water tank»), not a code.
 *
 * The vacuum entity is enough: the rest of its device is found by kind and name. The home comes from the
 * robot's map; when it is not there, from the last good copy; without one, from the names of the rooms;
 * and the card always says which. wow-plan.js draws it. The DOM is built with textContent.
 */
(() => {
  const VC_VERSION = "1.0.0";
  const WI = globalThis.__wowI18n; // from wow-core.js (deps: ["core"])
  const WS = globalThis.__wowSettings;
  const LY = globalThis.__wowLayout; // from wow-layout.js (deps: ["layout"])
  const SHV = globalThis.__wowSheet; // from wow-sheet.js (deps: ["sheet"])
  const WC = globalThis.__wowCost; // from wow-cost.js (deps: ["cost"])
  const WP = globalThis.__wowPlan; // from wow-plan.js (deps: ["plan"])
  const MIN = 60e3, HR = 36e5, DAY = 864e5;
  const TEAL = "94,220,200", AMBER = "251,191,36", RED = "251,113,133", BLUE = "125,190,255", GREY = "148,163,184";

  /* Alerts are «what happens|what to do». */
  const I18N = {
    en: {
      title: "Robot vacuum", none_t: "Choose your robot", none_s: "Pick its vacuum entity in the editor: the card finds the rest on its own.", not_found: "Entity not found: {id}",
      p_vac: "Vacuuming", p_mop: "Mopping", p_both: "Vacuuming and mopping", p_wash: "Washing the mops", p_dry: "Drying the mops", p_empty: "Emptying the dust", p_back: "Going back to its base", p_charge: "Charging", p_dock: "On its base", p_pause: "Paused", p_idle: "Waiting", p_error: "Stopped", p_map: "Mapping the home",
      a_dirty: "Empty the dirty water tank|Put it back in place, and it can go on.", a_water: "Fill the clean water tank|It is empty.", a_tank: "The clean water tank is missing|Put it back in the base.", a_bag: "The dust bag is full|Change it for a new one.", a_nobag: "The dust bag is missing|Put one in the base.", a_bin: "Check the dust bin|Close it well, and put it back in the robot.",
      a_stuck: "The robot is stuck|Free it and press Continue.", a_brush: "Something is caught in the brush|Take it out, clean the brush and press Continue.", a_side: "Something is caught in the side brush|Take it out and press Continue.", a_wheel: "A wheel does not turn|Check that nothing is caught in it.", a_filter: "The filter is blocked|Clean it, or change it.", a_mop: "Check the mops|Fit them well, and check that they turn.",
      a_sensors: "Its sensors cannot see|Wipe them with a dry cloth.", a_battery: "It has a battery or charging problem|Check that it sits well on its base.", a_base: "The base needs attention|Check that it is plugged in and clean.", a_other: "The robot needs help|{x}", a_off: "The robot does not answer|Last heard {a}.", a_det: "Little detergent left|Refill it when you can.",
      a_blocked: "It could not get into: {r}|On the last clean. {w}", w_door: "A closed door.", w_step: "A step too high.", w_thing: "Something in the way.", a_parts: "{n} parts need care|{l}.", a_part: "{l}: clean or change it|Then press Done, in Parts.", resume: "It will go on where it left off.",
      go: "Clean it all", pause: "Pause", cont: "Continue", home: "To its base", clean1: "Clean {r}", cleann: "Clean {n} rooms", failed: "That could not be done. Try again.", battery: "battery", of: "{a} of {b} m²", last: "last clean, {a} m²",
      saved: "Saved plan, {a}", reload: "Refresh", drawn: "Drawn with your rooms", noplan: "The robot gives no plan", pick: "Touch the rooms to clean",
      r_did: "It has cleaned <b>{n} times</b>: <b>{a} m²</b> in <b>{t}</b>. ", r_did0: "It has not cleaned in this time. ", r_usual: "A clean usually takes <b>{t}</b>. ", r_oldest: "<b>{r}</b> has gone the longest without a clean: {a}. ", r_stop: { one: "It could not finish <b>once</b>.", other: "It could not finish <b>{n} times</b>." },
      b_now: "Needs your attention", b_rooms: "Clean now", b_days: "Each day, m²", b_days_t: "Each day, minutes", b_sum: "In figures", b_last: "Last time in each room", b_parts: "Parts", b_base: "The base", b_list: "Last cleans", b_tell: "Tell me on my phone", b_kwh: "Energy",
      s_n: "Cleans", s_area: "Cleaned", s_time: "At work", s_total: "Since the first day", s_day: "{n} a day",
      k_main: "Main brush", k_side: "Side brush", k_filter: "Filter", k_sensor: "Sensors", k_wheel: "Wheels", k_mop: "Mops", left_h: "{n} h of use left", now_part: "change or clean it now", reset: "Done", sure: "Set to 100 %?", h_none: "no record", stopped: "not finished",
      e_empty: "Empty the dust", e_wash: "Wash the mops", e_dry: "Dry the mops", e_clean: "Clean the base", floor: "Floor",
      tell: "A message when it gets stuck, runs out of water, or its dirty water or dust has to be emptied. It creates an automation in Home Assistant, that works with the dashboard closed.", tell_none: "No phone with the Home Assistant app was found.", tell_admin: "Only an administrator can turn it on.", tell_auto: "Robot alerts · {n}",
      l_entity: "Robot", l_color: "Robot's colour", o_white: "White", o_black: "Black", l_rotation: "Turn the plan", l_map_entity: "Map (if it is not found on its own)", l_power_entity: "Power of the base (a smart plug)", l_energy_entity: "Energy of the base", o_mini: "Mini · 3 × 2", o_tile: "Medium · 6 × 4", o_panel: "Tablet · 12 × 5",
      card_desc: "Your home in 3D with the robot going round it: the floor gets clean as it passes, you touch the rooms to clean, and it says what to do when it stops.",
    },
    es: {
      title: "Robot aspirador", none_t: "Elige tu robot", none_s: "Elige en el editor su entidad de aspiradora: la tarjeta encuentra sola el resto.", not_found: "No se encuentra la entidad: {id}",
      p_vac: "Aspirando", p_mop: "Fregando", p_both: "Aspirando y fregando", p_wash: "Lavando las mopas", p_dry: "Secando las mopas", p_empty: "Vaciando el polvo", p_back: "Vuelve a la base", p_charge: "Cargando", p_dock: "En la base", p_pause: "En pausa", p_idle: "Esperando", p_error: "Parado", p_map: "Haciendo el plano",
      a_dirty: "Vacía el depósito de agua sucia|Vuelve a ponerlo en su sitio y podrá seguir.", a_water: "Llena el depósito de agua limpia|Se ha quedado vacío.", a_tank: "Falta el depósito de agua limpia|Vuelve a ponerlo en la base.", a_bag: "La bolsa de polvo está llena|Cámbiala por una nueva.", a_nobag: "Falta la bolsa de polvo|Pon una en la base.", a_bin: "Revisa el depósito de polvo|Ciérralo bien y vuelve a ponerlo en el robot.",
      a_stuck: "El robot está atascado|Libéralo y pulsa Seguir.", a_brush: "Hay algo enredado en el cepillo|Quítalo, limpia el cepillo y pulsa Seguir.", a_side: "Hay algo enredado en el cepillo lateral|Quítalo y pulsa Seguir.", a_wheel: "Una rueda no gira|Mira que no tenga nada enganchado.", a_filter: "El filtro está atascado|Límpialo o cámbialo.", a_mop: "Revisa las mopas|Colócalas bien y mira que giren.",
      a_sensors: "Sus sensores no ven bien|Pásales un paño seco.", a_battery: "Tiene un problema de batería o de carga|Mira que esté bien puesto en la base.", a_base: "La base necesita atención|Mira que esté enchufada y limpia.", a_other: "El robot necesita ayuda|{x}", a_off: "El robot no responde|Última señal {a}.", a_det: "Queda poco detergente|Rellénalo cuando puedas.",
      a_blocked: "No pudo entrar en: {r}|En la última limpieza. {w}", w_door: "Una puerta cerrada.", w_step: "Un escalón demasiado alto.", w_thing: "Había algo en medio.", a_parts: "{n} piezas necesitan cuidado|{l}.", a_part: "{l}: toca limpiar o cambiar|Después pulsa Hecho, en Piezas.", resume: "Seguirá solo donde lo dejó.",
      go: "Limpiar todo", pause: "Pausar", cont: "Seguir", home: "A la base", clean1: "Limpiar {r}", cleann: "Limpiar {n} habitaciones", failed: "No se ha podido hacer. Prueba otra vez.", battery: "batería", of: "{a} de {b} m²", last: "última limpieza, {a} m²",
      saved: "Plano guardado, {a}", reload: "Actualizar", drawn: "Casa dibujada con tus habitaciones", noplan: "El robot no da plano", pick: "Toca las habitaciones que quieras limpiar",
      r_did: "Ha limpiado <b>{n} veces</b>: <b>{a} m²</b> en <b>{t}</b>. ", r_did0: "No ha limpiado en este tiempo. ", r_usual: "Una limpieza suele durar <b>{t}</b>. ", r_oldest: "La que lleva más tiempo sin limpiar es <b>{r}</b>: {a}. ", r_stop: { one: "<b>Una vez</b> no pudo acabar.", other: "<b>{n} veces</b> no pudo acabar." },
      b_now: "Necesita tu atención", b_rooms: "Limpiar ahora", b_days: "Cada día, en m²", b_days_t: "Cada día, en minutos", b_sum: "En cifras", b_last: "Última vez en cada habitación", b_parts: "Piezas", b_base: "La base", b_list: "Últimas limpiezas", b_tell: "Avísame en el móvil", b_kwh: "Energía",
      s_n: "Limpiezas", s_area: "Limpiado", s_time: "Trabajando", s_total: "Desde el primer día", s_day: "{n} al día",
      k_main: "Cepillo principal", k_side: "Cepillo lateral", k_filter: "Filtro", k_sensor: "Sensores", k_wheel: "Ruedas", k_mop: "Mopas", left_h: "quedan {n} h de uso", now_part: "cámbialo o límpialo ya", reset: "Hecho", sure: "¿Poner al 100 %?", h_none: "sin datos", stopped: "sin acabar",
      e_empty: "Vaciar el polvo", e_wash: "Lavar las mopas", e_dry: "Secar las mopas", e_clean: "Limpiar la base", floor: "Planta",
      tell: "Un mensaje cuando se atasque, se quede sin agua o haya que vaciar el agua sucia o el polvo. Crea una automatización en Home Assistant, que funciona con el panel cerrado.", tell_none: "No se ha encontrado ningún móvil con la app de Home Assistant.", tell_admin: "Solo puede activarlo un administrador.", tell_auto: "Avisos del robot · {n}",
      l_entity: "Robot", l_color: "Color del robot", o_white: "Blanco", o_black: "Negro", l_rotation: "Girar el plano", l_map_entity: "Plano (si no lo encuentra solo)", l_power_entity: "Potencia de la base (un enchufe inteligente)", l_energy_entity: "Energía de la base", o_mini: "Mini · 3 × 2", o_tile: "Mediano · 6 × 4", o_panel: "Tableta · 12 × 5",
      card_desc: "Tu casa en 3D con el robot recorriéndola: el suelo se queda limpio por donde pasa, tocas las habitaciones que quieres limpiar y te dice qué hacer cuando se para.",
    },
    ca: {
      title: "Robot aspirador", none_t: "Tria el teu robot", none_s: "Tria a l'editor la seva entitat d'aspiradora: la targeta troba sola la resta.", not_found: "No es troba l'entitat: {id}",
      p_vac: "Aspirant", p_mop: "Fregant", p_both: "Aspirant i fregant", p_wash: "Rentant les mopes", p_dry: "Eixugant les mopes", p_empty: "Buidant la pols", p_back: "Torna a la base", p_charge: "Carregant", p_dock: "A la base", p_pause: "En pausa", p_idle: "Esperant", p_error: "Aturat", p_map: "Fent el plànol",
      a_dirty: "Buida el dipòsit d'aigua bruta|Torna'l a posar al seu lloc i podrà continuar.", a_water: "Omple el dipòsit d'aigua neta|S'ha quedat buit.", a_tank: "Falta el dipòsit d'aigua neta|Torna'l a posar a la base.", a_bag: "La bossa de la pols és plena|Canvia-la per una de nova.", a_nobag: "Falta la bossa de la pols|Posa'n una a la base.", a_bin: "Revisa el dipòsit de la pols|Tanca'l bé i torna'l a posar al robot.",
      a_stuck: "El robot està encallat|Allibera'l i prem Continua.", a_brush: "Hi ha alguna cosa enredada al raspall|Treu-la, neteja el raspall i prem Continua.", a_side: "Hi ha alguna cosa enredada al raspall lateral|Treu-la i prem Continua.", a_wheel: "Una roda no gira|Mira que no hi hagi res enganxat.", a_filter: "El filtre està embussat|Neteja'l o canvia'l.", a_mop: "Revisa les mopes|Col·loca-les bé i mira que girin.",
      a_sensors: "Els sensors no hi veuen bé|Passa'ls un drap sec.", a_battery: "Té un problema de bateria o de càrrega|Mira que estigui ben posat a la base.", a_base: "La base necessita atenció|Mira que estigui endollada i neta.", a_other: "El robot necessita ajuda|{x}", a_off: "El robot no respon|Últim senyal {a}.", a_det: "Queda poc detergent|Omple'l quan puguis.",
      a_blocked: "No va poder entrar a: {r}|A l'última neteja. {w}", w_door: "Una porta tancada.", w_step: "Un graó massa alt.", w_thing: "Hi havia alguna cosa al mig.", a_parts: "{n} peces necessiten cura|{l}.", a_part: "{l}: toca netejar o canviar|Després prem Fet, a Peces.", resume: "Continuarà sol on ho va deixar.",
      go: "Neteja-ho tot", pause: "Pausa", cont: "Continua", home: "A la base", clean1: "Neteja {r}", cleann: "Neteja {n} habitacions", failed: "No s'ha pogut fer. Torna-ho a provar.", battery: "bateria", of: "{a} de {b} m²", last: "última neteja, {a} m²",
      saved: "Plànol desat, {a}", reload: "Actualitza", drawn: "Casa dibuixada amb les teves habitacions", noplan: "El robot no dona plànol", pick: "Toca les habitacions que vulguis netejar",
      r_did: "Ha netejat <b>{n} vegades</b>: <b>{a} m²</b> en <b>{t}</b>. ", r_did0: "No ha netejat en aquest temps. ", r_usual: "Una neteja sol durar <b>{t}</b>. ", r_oldest: "La que fa més temps que no es neteja és <b>{r}</b>: {a}. ", r_stop: { one: "<b>Una vegada</b> no va poder acabar.", other: "<b>{n} vegades</b> no va poder acabar." },
      b_now: "Necessita la teva atenció", b_rooms: "Neteja ara", b_days: "Cada dia, en m²", b_days_t: "Cada dia, en minuts", b_sum: "En xifres", b_last: "Última vegada a cada habitació", b_parts: "Peces", b_base: "La base", b_list: "Últimes neteges", b_tell: "Avisa'm al mòbil", b_kwh: "Energia",
      s_n: "Neteges", s_area: "Netejat", s_time: "Treballant", s_total: "Des del primer dia", s_day: "{n} al dia",
      k_main: "Raspall principal", k_side: "Raspall lateral", k_filter: "Filtre", k_sensor: "Sensors", k_wheel: "Rodes", k_mop: "Mopes", left_h: "queden {n} h d'ús", now_part: "canvia-ho o neteja-ho ja", reset: "Fet", sure: "Posar al 100 %?", h_none: "sense dades", stopped: "sense acabar",
      e_empty: "Buida la pols", e_wash: "Renta les mopes", e_dry: "Eixuga les mopes", e_clean: "Neteja la base", floor: "Planta",
      tell: "Un missatge quan s'encalli, es quedi sense aigua o calgui buidar l'aigua bruta o la pols. Crea una automatització a Home Assistant, que funciona amb el tauler tancat.", tell_none: "No s'ha trobat cap mòbil amb l'app de Home Assistant.", tell_admin: "Només ho pot activar un administrador.", tell_auto: "Avisos del robot · {n}",
      l_entity: "Robot", l_color: "Color del robot", o_white: "Blanc", o_black: "Negre", l_rotation: "Gira el plànol", l_map_entity: "Plànol (si no el troba sol)", l_power_entity: "Potència de la base (un endoll intel·ligent)", l_energy_entity: "Energia de la base", o_mini: "Mini · 3 × 2", o_tile: "Mitjà · 6 × 4", o_panel: "Tauleta · 12 × 5",
      card_desc: "Casa teva en 3D amb el robot recorrent-la: el terra queda net per on passa, toques les habitacions que vols netejar i et diu què cal fer quan s'atura.",
    },
    de: {
      title: "Saugroboter", none_t: "Wähle deinen Roboter", none_s: "Wähle im Editor seine Staubsauger-Entität: Den Rest findet die Karte allein.", not_found: "Entität nicht gefunden: {id}",
      p_vac: "Saugt", p_mop: "Wischt", p_both: "Saugt und wischt", p_wash: "Wäscht die Mopps", p_dry: "Trocknet die Mopps", p_empty: "Leert den Staub", p_back: "Fährt zur Station", p_charge: "Lädt", p_dock: "In der Station", p_pause: "Pausiert", p_idle: "Wartet", p_error: "Angehalten", p_map: "Erstellt die Karte",
      a_dirty: "Schmutzwassertank leeren|Setz ihn wieder ein, dann geht es weiter.", a_water: "Frischwassertank füllen|Er ist leer.", a_tank: "Der Frischwassertank fehlt|Setz ihn wieder in die Station.", a_bag: "Der Staubbeutel ist voll|Tausch ihn gegen einen neuen.", a_nobag: "Der Staubbeutel fehlt|Setz einen in die Station ein.", a_bin: "Staubbehälter prüfen|Schließ ihn gut und setz ihn wieder ein.",
      a_stuck: "Der Roboter steckt fest|Befreie ihn und drücke Weiter.", a_brush: "In der Bürste hängt etwas|Entferne es, reinige die Bürste und drücke Weiter.", a_side: "In der Seitenbürste hängt etwas|Entferne es und drücke Weiter.", a_wheel: "Ein Rad dreht sich nicht|Schau, ob etwas darin hängt.", a_filter: "Der Filter ist verstopft|Reinige oder tausche ihn.", a_mop: "Mopps prüfen|Setz sie richtig ein und schau, ob sie sich drehen.",
      a_sensors: "Die Sensoren sehen schlecht|Wisch sie mit einem trockenen Tuch ab.", a_battery: "Problem mit Akku oder Laden|Schau, ob er richtig in der Station steht.", a_base: "Die Station braucht dich|Schau, ob sie Strom hat und sauber ist.", a_other: "Der Roboter braucht Hilfe|{x}", a_off: "Der Roboter antwortet nicht|Zuletzt gehört {a}.", a_det: "Wenig Reinigungsmittel|Füll es bei Gelegenheit nach.",
      a_blocked: "Nicht erreicht: {r}|Bei der letzten Reinigung. {w}", w_door: "Eine geschlossene Tür.", w_step: "Eine zu hohe Schwelle.", w_thing: "Etwas stand im Weg.", a_parts: "{n} Teile brauchen Pflege|{l}.", a_part: "{l}: reinigen oder tauschen|Drücke danach Erledigt bei den Teilen.", resume: "Er macht allein dort weiter, wo er war.",
      go: "Alles reinigen", pause: "Pause", cont: "Weiter", home: "Zur Station", clean1: "{r} reinigen", cleann: "{n} Räume reinigen", failed: "Das hat nicht geklappt. Versuch es noch einmal.", battery: "Akku", of: "{a} von {b} m²", last: "letzte Reinigung, {a} m²",
      saved: "Gespeicherter Plan, {a}", reload: "Aktualisieren", drawn: "Mit deinen Räumen gezeichnet", noplan: "Der Roboter liefert keinen Plan", pick: "Tippe auf die Räume, die er reinigen soll",
      r_did: "Er hat <b>{n}-mal</b> gereinigt: <b>{a} m²</b> in <b>{t}</b>. ", r_did0: "In dieser Zeit hat er nicht gereinigt. ", r_usual: "Eine Reinigung dauert meist <b>{t}</b>. ", r_oldest: "Am längsten nicht gereinigt: <b>{r}</b>, {a}. ", r_stop: { one: "<b>Einmal</b> wurde er nicht fertig.", other: "<b>{n}-mal</b> wurde er nicht fertig." },
      b_now: "Braucht dich", b_rooms: "Jetzt reinigen", b_days: "Jeder Tag, in m²", b_days_t: "Jeder Tag, in Minuten", b_sum: "In Zahlen", b_last: "Zuletzt in jedem Raum", b_parts: "Teile", b_base: "Die Station", b_list: "Letzte Reinigungen", b_tell: "Auf dem Handy melden", b_kwh: "Energie",
      s_n: "Reinigungen", s_area: "Gereinigt", s_time: "Bei der Arbeit", s_total: "Seit dem ersten Tag", s_day: "{n} am Tag",
      k_main: "Hauptbürste", k_side: "Seitenbürste", k_filter: "Filter", k_sensor: "Sensoren", k_wheel: "Räder", k_mop: "Mopps", left_h: "noch {n} h Nutzung", now_part: "jetzt tauschen oder reinigen", reset: "Erledigt", sure: "Auf 100 % setzen?", h_none: "keine Daten", stopped: "nicht fertig",
      e_empty: "Staub leeren", e_wash: "Mopps waschen", e_dry: "Mopps trocknen", e_clean: "Station reinigen", floor: "Etage",
      tell: "Eine Nachricht, wenn er feststeckt, kein Wasser mehr hat oder Schmutzwasser oder Staub geleert werden müssen. Dafür entsteht eine Automation in Home Assistant, die auch bei geschlossenem Dashboard läuft.", tell_none: "Kein Handy mit der Home-Assistant-App gefunden.", tell_admin: "Nur ein Administrator kann das einschalten.", tell_auto: "Robotermeldungen · {n}",
      l_entity: "Roboter", l_color: "Farbe des Roboters", o_white: "Weiß", o_black: "Schwarz", l_rotation: "Plan drehen", l_map_entity: "Karte (falls sie nicht gefunden wird)", l_power_entity: "Leistung der Station (Steckdose)", l_energy_entity: "Energie der Station", o_mini: "Mini · 3 × 2", o_tile: "Mittel · 6 × 4", o_panel: "Tablet · 12 × 5",
      card_desc: "Dein Zuhause in 3D mit dem Roboter unterwegs: Der Boden wird sauber, wo er fährt, du tippst auf die Räume, und er sagt, was zu tun ist, wenn er stehen bleibt.",
    },
    nl: {
      title: "Robotstofzuiger", none_t: "Kies je robot", none_s: "Kies in de editor de stofzuigerentiteit: de kaart vindt de rest zelf.", not_found: "Entiteit niet gevonden: {id}",
      p_vac: "Stofzuigt", p_mop: "Dweilt", p_both: "Stofzuigt en dweilt", p_wash: "Wast de dweilen", p_dry: "Droogt de dweilen", p_empty: "Leegt het stof", p_back: "Gaat terug naar het station", p_charge: "Laadt op", p_dock: "In het station", p_pause: "Gepauzeerd", p_idle: "Wacht", p_error: "Gestopt", p_map: "Maakt de plattegrond",
      a_dirty: "Leeg de vuilwatertank|Zet hem terug en hij kan verder.", a_water: "Vul de schoonwatertank|Hij is leeg.", a_tank: "De schoonwatertank ontbreekt|Zet hem terug in het station.", a_bag: "De stofzak is vol|Vervang hem door een nieuwe.", a_nobag: "De stofzak ontbreekt|Doe er een in het station.", a_bin: "Controleer het stofbakje|Sluit het goed en zet het terug in de robot.",
      a_stuck: "De robot zit vast|Maak hem los en druk op Verder.", a_brush: "Er zit iets in de borstel|Haal het eruit, maak de borstel schoon en druk op Verder.", a_side: "Er zit iets in de zijborstel|Haal het eruit en druk op Verder.", a_wheel: "Een wiel draait niet|Kijk of er iets in vastzit.", a_filter: "Het filter is verstopt|Maak het schoon of vervang het.", a_mop: "Controleer de dweilen|Bevestig ze goed en kijk of ze draaien.",
      a_sensors: "De sensoren zien slecht|Veeg ze af met een droge doek.", a_battery: "Probleem met accu of laden|Kijk of hij goed in het station staat.", a_base: "Het station heeft aandacht nodig|Kijk of het stroom heeft en schoon is.", a_other: "De robot heeft hulp nodig|{x}", a_off: "De robot reageert niet|Laatst gehoord {a}.", a_det: "Weinig schoonmaakmiddel|Vul het bij als je kunt.",
      a_blocked: "Kon niet naar binnen: {r}|Bij de laatste beurt. {w}", w_door: "Een dichte deur.", w_step: "Een te hoge drempel.", w_thing: "Er stond iets in de weg.", a_parts: "{n} onderdelen hebben zorg nodig|{l}.", a_part: "{l}: schoonmaken of vervangen|Druk daarna op Klaar bij Onderdelen.", resume: "Hij gaat vanzelf verder waar hij was.",
      go: "Alles schoonmaken", pause: "Pauze", cont: "Verder", home: "Naar station", clean1: "{r} schoonmaken", cleann: "{n} kamers schoonmaken", failed: "Dat lukte niet. Probeer het opnieuw.", battery: "accu", of: "{a} van {b} m²", last: "laatste beurt, {a} m²",
      saved: "Bewaarde plattegrond, {a}", reload: "Vernieuwen", drawn: "Getekend met je kamers", noplan: "De robot geeft geen plattegrond", pick: "Tik op de kamers die schoon moeten",
      r_did: "Hij heeft <b>{n} keer</b> schoongemaakt: <b>{a} m²</b> in <b>{t}</b>. ", r_did0: "Hij heeft in deze tijd niet schoongemaakt. ", r_usual: "Een beurt duurt meestal <b>{t}</b>. ", r_oldest: "Het langst niet schoongemaakt: <b>{r}</b>, {a}. ", r_stop: { one: "<b>Eén keer</b> kwam hij niet klaar.", other: "<b>{n} keer</b> kwam hij niet klaar." },
      b_now: "Heeft je aandacht nodig", b_rooms: "Nu schoonmaken", b_days: "Elke dag, in m²", b_days_t: "Elke dag, in minuten", b_sum: "In cijfers", b_last: "Laatste keer in elke kamer", b_parts: "Onderdelen", b_base: "Het station", b_list: "Laatste beurten", b_tell: "Meld het op mijn telefoon", b_kwh: "Energie",
      s_n: "Beurten", s_area: "Schoongemaakt", s_time: "Aan het werk", s_total: "Sinds de eerste dag", s_day: "{n} per dag",
      k_main: "Hoofdborstel", k_side: "Zijborstel", k_filter: "Filter", k_sensor: "Sensoren", k_wheel: "Wielen", k_mop: "Dweilen", left_h: "nog {n} u gebruik", now_part: "nu vervangen of schoonmaken", reset: "Klaar", sure: "Op 100 % zetten?", h_none: "geen gegevens", stopped: "niet klaar",
      e_empty: "Stof legen", e_wash: "Dweilen wassen", e_dry: "Dweilen drogen", e_clean: "Station schoonmaken", floor: "Verdieping",
      tell: "Een bericht als hij vastzit, geen water meer heeft, of als het vuile water of het stof geleegd moet worden. Het maakt een automatisering in Home Assistant, die ook werkt met het dashboard dicht.", tell_none: "Geen telefoon met de Home Assistant-app gevonden.", tell_admin: "Alleen een beheerder kan dit aanzetten.", tell_auto: "Robotmeldingen · {n}",
      l_entity: "Robot", l_color: "Kleur van de robot", o_white: "Wit", o_black: "Zwart", l_rotation: "Plattegrond draaien", l_map_entity: "Plattegrond (als die niet gevonden wordt)", l_power_entity: "Vermogen van het station (slimme stekker)", l_energy_entity: "Energie van het station", o_mini: "Mini · 3 × 2", o_tile: "Middel · 6 × 4", o_panel: "Tablet · 12 × 5",
      card_desc: "Je huis in 3D met de robot die rondrijdt: de vloer wordt schoon waar hij rijdt, je tikt op de kamers, en hij zegt wat je moet doen als hij stopt.",
    },
    "zh-Hans": {
      title: "扫地机器人", none_t: "选择你的机器人", none_s: "在编辑器中选择它的吸尘器实体：其余的卡片会自己找到。", not_found: "找不到实体：{id}",
      p_vac: "正在扫地", p_mop: "正在拖地", p_both: "正在扫拖", p_wash: "正在清洗拖布", p_dry: "正在烘干拖布", p_empty: "正在集尘", p_back: "正在返回基站", p_charge: "正在充电", p_dock: "在基站", p_pause: "已暂停", p_idle: "等待中", p_error: "已停止", p_map: "正在建图",
      a_dirty: "请倒掉污水箱|放回原位后即可继续。", a_water: "请给清水箱加水|水箱已空。", a_tank: "清水箱未安装|请放回基站。", a_bag: "尘袋已满|请更换新尘袋。", a_nobag: "尘袋未安装|请在基站中装入尘袋。", a_bin: "请检查尘盒|关紧后放回机器人。",
      a_stuck: "机器人被困住了|帮它脱困，然后按继续。", a_brush: "主刷被缠住了|取出异物，清洁主刷，然后按继续。", a_side: "边刷被缠住了|取出异物，然后按继续。", a_wheel: "轮子不转|检查是否有东西卡住。", a_filter: "滤网堵塞|请清洁或更换。", a_mop: "请检查拖布|装好并确认可以转动。",
      a_sensors: "传感器看不清|请用干布擦拭。", a_battery: "电池或充电有问题|检查它是否在基站上放好。", a_base: "基站需要处理|检查是否通电和干净。", a_other: "机器人需要帮助|{x}", a_off: "机器人没有响应|最后一次响应：{a}。", a_det: "清洁剂不足|有空时请补充。",
      a_blocked: "无法进入：{r}|上次清洁时。{w}", w_door: "门关着。", w_step: "门槛太高。", w_thing: "有东西挡住。", a_parts: "{n} 个部件需要保养|{l}。", a_part: "{l}：需要清洁或更换|完成后在“部件”中按完成。", resume: "它会从中断处自动继续。",
      go: "全屋清洁", pause: "暂停", cont: "继续", home: "回基站", clean1: "清洁{r}", cleann: "清洁 {n} 个房间", failed: "操作失败，请重试。", battery: "电量", of: "{a} / {b} m²", last: "上次清洁 {a} m²",
      saved: "已保存的地图，{a}", reload: "刷新", drawn: "按你的房间绘制", noplan: "机器人没有提供地图", pick: "点按要清洁的房间",
      r_did: "清洁了 <b>{n} 次</b>：<b>{a} m²</b>，用时 <b>{t}</b>。", r_did0: "这段时间没有清洁。", r_usual: "一次清洁通常需要 <b>{t}</b>。", r_oldest: "最久没有清洁的是 <b>{r}</b>：{a}。", r_stop: { one: "有 <b>1 次</b>未完成。", other: "有 <b>{n} 次</b>未完成。" },
      b_now: "需要你处理", b_rooms: "立即清洁", b_days: "每天，m²", b_days_t: "每天，分钟", b_sum: "数据", b_last: "每个房间上次清洁", b_parts: "部件", b_base: "基站", b_list: "最近清洁", b_tell: "手机提醒我", b_kwh: "能耗",
      s_n: "清洁次数", s_area: "已清洁", s_time: "工作时间", s_total: "自第一天起", s_day: "每天 {n}",
      k_main: "主刷", k_side: "边刷", k_filter: "滤网", k_sensor: "传感器", k_wheel: "轮子", k_mop: "拖布", left_h: "还可使用 {n} 小时", now_part: "请立即更换或清洁", reset: "完成", sure: "重置为 100 %？", h_none: "无记录", stopped: "未完成",
      e_empty: "集尘", e_wash: "清洗拖布", e_dry: "烘干拖布", e_clean: "清洁基站", floor: "楼层",
      tell: "当它被困、缺水，或需要倒污水、清理灰尘时发送消息。这会在 Home Assistant 中创建一个自动化，关闭仪表板也能工作。", tell_none: "没有找到安装了 Home Assistant 应用的手机。", tell_admin: "只有管理员可以开启。", tell_auto: "机器人提醒 · {n}",
      l_entity: "机器人", l_color: "机器人颜色", o_white: "白色", o_black: "黑色", l_rotation: "旋转地图", l_map_entity: "地图（如果没有自动找到）", l_power_entity: "基站功率（智能插座）", l_energy_entity: "基站能耗", o_mini: "迷你 · 3 × 2", o_tile: "中等 · 6 × 4", o_panel: "平板 · 12 × 5",
      card_desc: "你的家以 3D 呈现，机器人在其中穿行：走过的地方变干净，点按房间即可清洁，停下时告诉你该做什么。",
    },
  };
  const T = (lg, k, v) => WI.t(I18N, lg, k, v);
  const el = (tag, cls, parent, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; parent?.append(e); return e; };
  const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
  const gone = (s) => !s || s.state === "unavailable" || s.state === "unknown";
  const isDark = (h, c) => c.theme === "dark" || (c.theme !== "light" && !!h?.themes?.darkMode);
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cap = (s) => s && s[0].toUpperCase() + s.slice(1);

  /* What an error code is about: the first that matches. The same list writes the messages for the phone. */
  const FINE = /^(no_error|no error|none|ok|normal|0|unknown|unavailable|)$/i;
  const RULES = [["dirty", "dirty"], ["filter", "filter"], ["side", "side_?brush"], ["brush", "brush"], ["wheel", "wheel"], ["bag", "dust_?bag|bin_full|box_full|dustbin_full"], ["bin", "bin_|dustbin|^box|tankbox"], ["mop", "mop|washboard"], ["water", "water_?tank|waterbox|no_water|low_water|clean_tank|water_empty"], ["battery", "batter|charg"], ["stuck", "stuck|trapped|blocked|suffocat|drop|cliff|bumper|route|slippery|carpet|restricted|no_go|hidden|jammed|robot_"], ["sensors", "lds|laser|optical|infrared|camera|ultrasonic|edge|occlu|sensor|magnet|lidar|heart"], ["base", "station|drain|self_test|dock"]];
  const about = (code) => RULES.find(([, re]) => new RegExp(re).test(String(code).toLowerCase().replace(/ /g, "_")))?.[0] || "other";
  /* What each state of the tanks and the bag asks for. */
  const ASK = { low: [["tank", "not_installed"], ["water", "no_water|low_water"]], clean: [["tank", "not_installed"], ["water", "low_water|empty"]], dirty: [["dirty", "not_installed|full"]], bag: [["nobag", "not_installed"], ["bag", "check|full"]], det: [["det", "low"]] };
  const PARTS = [["main", /main_brush/], ["side", /side_brush/], ["filter", /filter/], ["sensor", /sensor_(dirty|time)/], ["wheel", /wheel/], ["mop", /mop_(pad_)?(left|time_left|life)/]];
  const BASE = [["empty", /start_auto_empty|empty_dustbin|start_empty/], ["wash", /self_clean|wash_mop/], ["dry", /manual_drying|dry_mop/], ["clean", /base_station_cleaning/]];
  const SEG = { dreame_vacuum: (h, id, s) => h.callService("dreame_vacuum", "vacuum_clean_segment", { entity_id: id, segments: s }), roborock: (h, id, s) => h.callService("vacuum", "send_command", { entity_id: id, command: "app_segment_clean", params: [{ segments: s }] }) };

  /* The robot's own entities: by the integration's key for each, or by their id. */
  const roles = (h, ids) => {
    const E = h.entities || {}, tag = (id) => `${E[id]?.translation_key || ""} ${id.split(".")[1]}`, of = (d) => ids.filter((id) => id.startsWith(`${d}.`)), S = of("sensor"), B = of("button");
    const one = (l, re, no) => l.find((id) => re.test(tag(id)) && !(no && no.test(tag(id)))) || null;
    return {
      error: one(S, /error/), low: one(S, /low_water/), clean: one(S, /clean_water/), dirty: one(S, /dirty_water/), bag: one(S, /dust_bag/), det: one(S, /detergent/), state: one(S, /_state\b/), room: one(S, /current_room/),
      area: one(S, /clean(ed|ing)_area/, /total/), time: one(S, /cleaning_time/, /total/), prog: one(S, /cleaning_progress/), bat: S.find((id) => h.states[id].attributes.device_class === "battery") || null, log: one(S, /cleaning_history/),
      tArea: one(S, /total_clean(ed|ing)_area/), tCount: one(S, /cleaning_count/), cams: of("camera").filter((id) => /map/.test(tag(id))),
      parts: PARTS.map(([k, re]) => ({ k, p: S.find((id) => re.test(tag(id)) && h.states[id].attributes.unit_of_measurement === "%") || null, h: S.find((id) => re.test(tag(id)) && h.states[id].attributes.unit_of_measurement === "h") || null, b: B.find((id) => /reset/.test(tag(id)) && re.test(tag(id).replace(/sensor\b/, "sensor_dirty").replace(/mop(_pad)?\b/, "mop_left"))) || null })).filter((x) => x.p || x.h),
      base: BASE.map(([k, re]) => [k, one(B, re)]).filter((x) => x[1]),
    };
  };
  /* How it is, from the robot's own state when it gives one: Home Assistant's says «cleaning» for all of it. */
  const phase = (st, own) => {
    const s = String(own || "").toLowerCase().replace(/ /g, "_");
    if (gone(st)) return "off";
    if (/error/.test(s) || st.state === "error") return "error";
    if (/paused/.test(s) || st.state === "paused") return "pause";
    if (/drying/.test(s)) return "dry";
    if (/return|back|heading/.test(s) || st.state === "returning") return "back";
    if (/washing|station_cleaning/.test(s)) return "wash";
    if (/empty/.test(s)) return "empty";
    if (/mapping|building/.test(s)) return "map";
    if (/sweep.*mop|vacuum.*mop/.test(s)) return "both";
    if (/mopping/.test(s)) return "mop";
    if (st.state === "cleaning") return "vac";
    if (/completed/.test(s)) return "dock";
    if (/charging/.test(s)) return "charge";
    return st.state === "docked" ? "dock" : "idle";
  };
  const WORK = ["vac", "mop", "both"];

  const SIZE = { mini: [3, 2], row: [6, 1], compact: [6, 2], tile: [6, 4], wide: [12, 2], panel: [12, 5] };
  const lay = (c) => {
    const L = c?.layout, g = c?.grid_options || {}, r = g.rows, w = g.columns === "full" ? 12 : g.columns ?? 12;
    if (SIZE[L] || L === "full") return L;
    if (typeof r !== "number") return "full";
    return r <= 1 ? "row" : r <= 2 ? (w >= 9 ? "wide" : w <= 4 ? "mini" : "compact") : w >= 9 ? "panel" : r <= 4 ? "tile" : "full";
  };

  const ROBOT = [["ellipse", { cx: 50, cy: 47, rx: 47, ry: 13, fill: "#0005" }], ["path", { d: "M4 27v13c0 11 21 19 46 19s46-8 46-19V27z", fill: "var(--b2)" }], ["ellipse", { cx: 50, cy: 27, rx: 46, ry: 20, fill: "var(--b1)" }], ["ellipse", { cx: 50, cy: 26, rx: 43, ry: 18, fill: "var(--b0)" }], ["path", { d: "M36 16v7c0 4 6 7 14 7s14-3 14-7v-7z", fill: "var(--t1)" }], ["ellipse", { cx: 50, cy: 16, rx: 14, ry: 6.5, fill: "var(--t0)" }], ["rect", { x: 40, y: 36, width: 20, height: 3.4, rx: 1.7, fill: "rgb(var(--rgb))" }]];
  const svg = (view, parts, cls) => { const N = "http://www.w3.org/2000/svg", s = document.createElementNS(N, "svg"); s.setAttribute("viewBox", view); s.setAttribute("aria-hidden", "true"); if (cls) s.setAttribute("class", cls); for (const [t, a] of parts) { const e = document.createElementNS(N, t); for (const k in a) e.setAttribute(k, a[k]); s.append(e); } return s; };
  const PLAY = "M8 5l11 7-11 7z", PAUSE = "M7 5h4v14H7zM14 5h4v14h-4z";

  const CSS = `:host{display:block;height:100%}[hidden]{display:none!important}
ha-card{--rgb:${TEAL};--acc:rgb(var(--rgb));--soft:#b4bdc7;--btn:#ffffff17;display:block;position:relative;height:100%;box-sizing:border-box;overflow:hidden;isolation:isolate;container-type:inline-size;border:1px solid #ffffff14;border-radius:var(--ha-card-border-radius,14px);color:#f8fafc;background:linear-gradient(160deg,#20252d,#0f1216);cursor:pointer;-webkit-tap-highlight-color:transparent}
ha-card.lt{--acc:color-mix(in srgb,rgb(var(--rgb)) 45%,#0b1f1c);--soft:#475569;--btn:#0f172a12;color:#0f172a;background:linear-gradient(160deg,#fff,#eef2f4);border-color:#0f172a1c}
ha-card.al{border-color:rgba(var(--rgb),.6);background:radial-gradient(120% 130% at 0 0,rgba(var(--rgb),.3),rgba(var(--rgb),.07) 65%),linear-gradient(160deg,#20252d,#0f1216)}ha-card.lt.al{background:radial-gradient(120% 130% at 0 0,rgba(var(--rgb),.34),rgba(var(--rgb),.08) 65%),linear-gradient(160deg,#fff,#eef2f4)}
.f-mini.al .st::before,.f-row.al .st::before,.f-compact.al .st::before{content:"!";display:inline-block;width:16px;height:16px;margin-right:5px;border-radius:50%;background:rgb(var(--rgb));color:#1c1206;font-size:12px;font-weight:800;line-height:16px;text-align:center}
ha-card:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.in{display:flex;flex-direction:column;height:100%;box-sizing:border-box}.hd{display:flex;gap:12px;align-items:flex-start;padding:14px 16px 0}.nm{flex:1;min-width:0}
.tt{font-size:16px;font-weight:600;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.st{font-size:13.5px;font-weight:600;color:var(--acc);line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nu{text-align:right;flex:none;font-variant-numeric:tabular-nums}.nu strong{display:block;font-size:30px;line-height:1.05;font-weight:700;letter-spacing:-.03em}.nu span{font-size:12.5px;color:var(--soft)}
.note{display:flex;gap:10px;align-items:center;margin:10px 14px 0;padding:10px 12px;border-radius:12px;background:rgba(var(--rgb),.2)}.note .ic{flex:none;width:26px;height:26px;border-radius:50%;background:rgb(var(--rgb));color:#1c1206;font-weight:800;font-size:16px;text-align:center;line-height:26px}.note.soft .ic{background:none;color:var(--acc);box-shadow:inset 0 0 0 2px var(--acc);line-height:26px}
.note b{display:block;font-size:14px;font-weight:650;line-height:1.3}.note span{display:block;font-size:12.5px;opacity:.9;margin-top:1px}.note em{margin-left:auto;font-style:normal;font-size:12px;font-weight:700;opacity:.85}
.sc{position:relative;flex:1;min-height:0;aspect-ratio:10/6.2}.src{padding:4px 16px 0;display:flex;gap:8px;align-items:center;font-size:12.5px;color:var(--soft)}
.src button,.ac button,.pp{all:unset;box-sizing:border-box;cursor:pointer;background:var(--btn);border-radius:12px;font-weight:600;text-align:center;-webkit-tap-highlight-color:transparent}.src button{padding:0 12px;line-height:44px;font-size:12.5px;color:inherit}
.bar{height:4px;border-radius:4px;background:var(--btn);margin:4px 16px 0;overflow:hidden}.bar i{display:block;height:100%;background:rgb(var(--rgb));transform-origin:0 0}
.ac{display:flex;gap:8px;padding:10px 14px 14px}.ac button{min-height:44px;line-height:44px;padding:0 16px;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ac .go{flex:1;background:rgb(var(--rgb));color:#06201c}
.er{padding:0 16px 10px;font-size:12.5px;color:var(--soft)}.er:empty{display:none}button:focus-visible,.pp:focus-visible{outline:2px solid var(--acc)!important;outline-offset:2px}
.pp{display:none;flex:none;width:44px;height:44px;border-radius:50%;place-items:center}.pp svg{width:20px;height:20px;fill:currentColor}.rb{display:none;flex:none;--b0:#fff;--b1:#dfe3e6;--b2:#a4adb4;--t0:#4b545c;--t1:#1e2429}.bk .rb{--b0:#525a63;--b1:#24292f;--b2:#14181c;--t0:#8a949e;--t1:#3a424a}
.f-row .in,.f-compact .in,.f-wide .in{flex-direction:row;align-items:center;gap:10px;padding:0 12px}.f-row .hd,.f-compact .hd,.f-wide .hd,.f-mini .hd{padding:0;flex:1;min-width:0;align-items:center}
.f-row .sc,.f-mini .sc,.f-row .nu,.f-row .bar,.f-row .ac,.f-row .note,.f-mini .bar,.f-mini .ac,.f-mini .note,.f-mini .tt,.f-compact .bar,.f-compact .ac,.f-compact .note,.f-wide .bar,.f-wide .ac,.f-tile .bar,.f-tile .ac,.f-panel .bar,.off .pp,.off .ac,.sm .src,.sm .er{display:none!important}
.f-row .rb{display:block;width:44px}.f-row .pp,.f-tile .pp,.f-wide .pp{display:grid}.f-row .tt,.f-compact .tt{font-size:14px}.f-row .st,.f-compact .st,.f-mini .st{font-size:12.5px}
.f-mini .in{align-items:flex-start;justify-content:center;gap:4px;padding:0 12px}.f-mini .rb{display:block;width:54px}.f-mini .hd{flex:none;flex-direction:column-reverse;align-items:flex-start;gap:0;width:100%}.f-mini .nm{width:100%;flex:none}.f-mini .nu{text-align:left}.f-mini .nu strong{font-size:22px}.f-mini .nu span,.f-compact .nu span{display:none}
.f-compact .hd{flex-direction:column;align-items:flex-start;gap:2px}.f-compact .nm{width:100%;flex:none}.f-compact .nu{text-align:left}.f-compact .nu strong{font-size:25px}.f-compact .sc{flex:none;width:47%;height:100%;aspect-ratio:auto;margin-right:-8px}
.f-compact.al .st,.f-mini.al .st{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;line-height:1.25}
.f-wide .sc{order:-1;flex:none;width:34%;height:100%;aspect-ratio:auto;margin-left:-6px}.f-wide .note{margin:0;flex:1.2}.f-wide.al .nu{display:none}.f-wide .nu strong{font-size:26px}
.f-tile .hd{padding:10px 64px 0 12px;min-height:46px}.f-tile .nu strong{font-size:22px}.f-tile .nu span{display:none}.f-tile .sc{aspect-ratio:auto}.f-tile .note{order:2;margin:0 8px 8px;padding:8px 10px}.f-tile .pp{position:absolute;top:8px;right:10px}
.f-panel .in{display:grid;grid-template-columns:minmax(0,1.9fr) minmax(0,1fr);grid-template-rows:1fr auto auto auto auto 1fr;padding-right:14px}.f-panel .sc{grid-column:1;grid-row:1/7;aspect-ratio:auto;height:100%}.f-panel .hd{grid-column:2;grid-row:2;flex-direction:column;padding:0;gap:4px}.f-panel .nm{width:100%}.f-panel .nu{text-align:left}.f-panel .nu strong{font-size:38px}.f-panel .note{grid-column:2;grid-row:3;margin:10px 0 0}.f-panel .ac{grid-column:2;grid-row:4;flex-direction:column;padding:12px 0 0}.f-panel .ac .go{flex:none}.f-panel .er{grid-column:2;grid-row:5;padding:6px 0 0}.f-panel .src{grid-column:2;grid-row:6;padding:8px 0 0;align-self:start}
.f-panel .note em,.f-tile .note em{display:none}.s-none .sc,.s-none .nu,.s-none .bar,.s-none .ac{display:none!important}.s-none .tt,.s-none .st{white-space:normal}.s-none .hd{padding:16px}.off .sc{opacity:.45}.off .src{padding-bottom:12px}
${WP.CSS}`;
  const VIEW_CSS = `.stage{--rgb:${TEAL};position:relative;height:clamp(250px,44vw,400px)}${WP.CSS}`;
  const CTL_CSS = `.vc{display:grid;gap:10px}.vc .w{display:flex;flex-wrap:wrap;gap:8px}.vc button{all:unset;box-sizing:border-box;cursor:pointer;min-height:44px;line-height:20px;padding:12px 16px;border-radius:14px;font-size:14px;font-weight:600;background:color-mix(in srgb,currentColor 11%,transparent)}
.vc button:focus-visible{outline:2px solid currentColor;outline-offset:2px}.vc button[aria-pressed=true]{background:rgb(${TEAL});color:#06201c}.vc .go{background:rgb(${TEAL});color:#06201c;text-align:center;flex:1}.vc button:disabled{opacity:.45;cursor:default}.vc p{margin:0;font-size:13.5px;opacity:.85}.vc p:empty{display:none}
.vc .pt{display:flex;align-items:center;gap:10px;min-height:44px;font-size:14.5px}.vc .pt>div{flex:1}.vc .pt small{display:block;font-size:12.5px;opacity:.8}.vc .tr{height:6px;border-radius:6px;margin-top:6px;background:color-mix(in srgb,currentColor 14%,transparent);overflow:hidden}.vc .tr i{display:block;height:100%;border-radius:6px;background:rgb(var(--k,${TEAL}))}
.vc .sw{position:relative;flex:none;width:54px;height:32px;min-height:32px;padding:0;border-radius:99px}.vc .sw::after{content:"";position:absolute;left:4px;top:4px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 1px 3px #0006;transition:transform .2s}.vc .sw::before{content:"";position:absolute;inset:-6px 0}.vc .sw[aria-checked=true]{background:#16a34a}.vc .sw[aria-checked=true]::after{transform:translateX(22px)}`;

  class VacuumWowCard extends HTMLElement {
    static getConfigElement() { return document.createElement("vacuum-wow-editor"); }
    static getStubConfig(h) { return { entity: Object.keys(h?.states || {}).find((e) => e.startsWith("vacuum.")) || "" }; }

    setConfig(c) {
      const was = this._config?.entity;
      this._config = { theme: "auto", ...(c || {}) };
      this._config.animations = WS.anim(this, c || {}); // card > device > home > default
      this._found = null; this._key = null;
      if (was !== this._config.entity) { this._home = null; this._homeKey = null; this._sel = []; this._seen = null; }
      this._build();
      if (this._hass) this._update();
    }
    set hass(h) { WS.hass(h); const was = this._hass; this._hass = h; if (this._card && (!was || !this._drawn || this._mine(was, h))) this._update(); }
    /* Whether something of the robot changed; and once a minute, for what counts time. */
    _mine(a, b) {
      const min = Math.floor(Date.now() / MIN), c = this._config;
      if (min !== this._min || !this._found || a.entities !== b.entities || a.devices !== b.devices || a.themes !== b.themes || a.locale !== b.locale || a.language !== b.language || a.user !== b.user) { this._min = min; return true; }
      return [c.entity, c.map_entity, ...this._found.ids].some((id) => a.states[id] !== b.states[id]);
    }
    getCardSize() { return SIZE[this._config?.layout]?.[1] || 6; }
    getGridOptions() { const s = SIZE[this._config?.layout]; return { columns: s?.[0] || 12, rows: s?.[1] || "auto", min_columns: 3, min_rows: 1 }; }
    connectedCallback() {
      this._io = new IntersectionObserver((en) => { this._visible = en[0].isIntersecting; if (this._visible && this._hass) { this._key = null; this._update(); } });
      this._io.observe(this);
    }
    disconnectedCallback() { this._io?.disconnect(); clearTimeout(this._backT); }
    get _lg() { return WI.lang(this._hass, this._config); }
    _t(k, v) { return T(this._lg, k, v); }
    _nf(v, d = 0) { return new Intl.NumberFormat(WI.fmtLang(this._hass, this._config), { maximumFractionDigits: d }).format(v); }
    _pct(v) { return `${this._nf(v)} %`; }

    _model() {
      const h = this._hass, c = this._config, id = c.entity, st = h?.states[id];
      if (!st) return null;
      const ents = h.entities || {}, n = Object.keys(h.states).length;
      if (this._found?.ents !== ents || this._found.n !== n) {
        const dev = ents[id]?.device_id, ids = dev ? Object.values(ents).filter((e) => e.device_id === dev && e.entity_id && !e.disabled_by && h.states[e.entity_id]).map((e) => e.entity_id).sort() : [];
        this._found = { ents, n, dev, ids, r: roles(h, ids), d: h.devices?.[dev] };
      }
      const { r, d, dev } = this._found, S = (x) => (x ? h.states[x] : null), V = (x) => (gone(S(x)) ? null : S(x).state), at = st.attributes || {};
      const ph = phase(st, at.vacuum_state || V(r.state) || at.status), work = WORK.includes(ph);
      // The map in use, and the one of each floor.
      const cams = (c.map_entity && S(c.map_entity) ? [c.map_entity] : r.cams), floors = cams.filter((x) => S(x).attributes.map_index && "selected" in S(x).attributes), live = cams.find((x) => !floors.includes(x)) || null, L = S(live)?.attributes || {};
      const sel = floors.find((x) => S(x).attributes.selected === true) || floors.find((x) => S(x).attributes.map_id === at.selected_map_id) || null, floor = floors.includes(this._floor) ? this._floor : sel;
      const map = floor || live, here = !floors.length || floor === sel, A = S(map)?.attributes || {};
      const names = at.rooms && typeof at.rooms === "object" ? (Array.isArray(at.rooms) ? at.rooms : at.rooms[A.map_name || at.selected_map] || Object.values(at.rooms).find(Array.isArray) || []) : [];
      const pos = L.vacuum_position, P = Array.isArray(pos) ? pos : pos && num(pos.x) !== null ? [pos.x, pos.y, pos.a ?? pos.angle ?? 0] : null;
      const room = at.current_segment ?? S(r.room)?.attributes?.room_id ?? null, area = num(V(r.area)) ?? num(at.cleaned_area), prog = num(V(r.prog)) ?? num(at.cleaning_progress);
      const m = {
        id, st, at, S, V, r, dev, ph, work, live, floors, floor, map, here, A, names: names.filter((x) => x && typeof x === "object"), pos: P && num(P[0]) !== null ? P : null, room, area, prog: prog > 0 || work ? prog : null,
        bat: num(V(r.bat)) ?? num(at.battery_level) ?? num(at.battery), docked: ["dock", "charge", "wash", "dry", "empty"].includes(ph) || at.docked === true, name: d?.name_by_user || d?.name || at.friendly_name || "", seg: SEG[ents[id]?.platform] || null, power: S(c.power_entity) ? c.power_entity : null, energy: S(c.energy_entity) ? c.energy_entity : null,
      };
      m.active = (Array.isArray(at.active_segments) && at.active_segments.length ? at.active_segments : Array.isArray(L.active_segments) && L.active_segments.length ? L.active_segments : null);
      m.busy = work || (m.active && ["pause", "back", "wash", "empty"].includes(ph)) || at.started === true;
      m.alerts = this._alerts(m);
      return m;
    }

    /* Everything it needs from someone, the most urgent first. lv: 3 it cannot go on, 2 soon, 1 when you can. */
    _alerts(m) {
      const out = [], t = (k, v) => this._t(k, v), add = (k, lv, v, more) => { if (out.some((x) => x.k === k)) return; const [b, s] = t(`a_${k}`, v).split("|"); out.push({ k, lv, b, s: [s, more].filter(Boolean).join(" ") }); }, S = m.S, r = m.r;
      if (m.ph === "off") { add("off", 3, { a: WI.ago(Date.now() - (Date.parse(m.st.last_changed) || Date.now()), this._lg) }); return out; }
      const e = S(r.error), code = e && !FINE.test(e.state) ? e.state : m.at.has_error === true || m.st.state === "error" ? m.at.error || m.at.status || "error" : "";
      const halt = m.ph === "pause" || m.ph === "error" || m.at.paused === true;
      if (code && !FINE.test(code)) { const k = about(code); add(k, 3, { x: cap(String(e?.attributes?.description || m.at.error || code).replace(/_/g, " ")) }, /dirty|water/.test(k) && halt ? t("resume") : ""); }
      for (const k of ["dirty", "low", "clean", "bag", "det"]) {
        const s = String(m.V(r[k]) || "").toLowerCase();
        if (!s || /no_warning|^installed$|dismiss/.test(s)) continue;
        const hit = ASK[k].find(([, re]) => new RegExp(re).test(s));
        if (hit) add(hit[0], hit[0] === "det" ? 1 : halt && k !== "bag" ? 3 : 2, {}, halt && k !== "bag" ? t("resume") : "");
      }
      const due = r.parts.filter((p) => { const v = num(m.V(p.p)) ?? (num(m.V(p.h)) === 0 ? 0 : null); return v !== null && v <= 5; });
      if (due.length) add(due.length > 1 ? "parts" : "part", 1, { n: due.length, l: due.map((p) => t(`k_${p.k}`)).join(", ") });
      const last = this._log(m)[0], blk = Object.entries(last?.blocked || {});
      if (blk.length && !m.busy && Date.now() - last.t < 1.5 * DAY) { const w = blk.map((x) => String(x[1])).join(" "); add("blocked", 1, { r: blk.map(([id]) => this._roomName(m, id)).join(", "), w: t(/door/i.test(w) ? "w_door" : /threshold|step/i.test(w) ? "w_step" : "w_thing") }); }
      return out.sort((a, b) => b.lv - a.lv);
    }
    _roomName(m, id) { return m.names.find((x) => String(x.id) === String(id))?.name || this._home?.rooms.find((x) => String(x.id) === String(id))?.name || String(id); }
    /* The cleans the robot remembers, the newest first. */
    _log(m) {
      const a = m.S(m.r.log)?.attributes;
      if (!a) return [];
      if (this._logOf !== a) { this._logOf = a; this._logs = Object.values(a).filter((x) => x && typeof x === "object" && num(x.timestamp) !== null).map((x) => ({ t: x.timestamp * 1e3, min: num(x.cleaning_time) || 0, m2: num(x.cleaned_area) || 0, ok: x.completed !== false, mop: /^installed/i.test(x.mop_pad || ""), blocked: x.blocked_rooms, why: x.interrupt_reason })).sort((p, q) => q.t - p.t); }
      return this._logs;
    }

    /* The home to draw. The copy is replaced when the robot's rooms change, never by an empty map. */
    async _plan(m, force) {
      const A = m.A, B = WP.boxes(A), id = String(A.map_id ?? A.map_index ?? (m.floors.length ? m.map : "0")).replace(/\W/g, "_"), key = `${m.dev || m.id.replace(/\W/g, "_")}_${id}`;
      const sig = B ? JSON.stringify([B.w, B.h, B.ox, B.oy, B.rooms, B.furn, B.rugs]) : "";
      const mark = `${key}|${sig.length}|${sig.split("").reduce((x, ch) => (x * 31 + ch.charCodeAt(0)) | 0, 7)}`, ask = `${mark}|${B ? "" : JSON.stringify(m.names)}`;
      if (this._homeKey === ask && !force) return;
      this._homeKey = ask;
      const turn = (this._turn = (this._turn || 0) + 1), put = (H, src) => { if (turn !== this._turn) return; this._home = H; this._src = src; this._key = null; this._update(); };
      if (B && !this._home) put({ ...B, at: 1 }, "live");
      const copy = await WP.load(this._hass, key);
      if (!B) return put(copy || { ...WP.virtual(m.names), at: 0 }, copy ? "saved" : m.names.length ? "drawn" : "none");
      if (copy?.mark === mark && copy.q === 2) return put({ ...copy, dock: B.dock || copy.dock }, "live");
      let H = null;
      try {
        const pic = A.entity_picture;
        if (pic) {
          const im = await createImageBitmap(await (await fetch(this._hass.hassUrl ? this._hass.hassUrl(pic) : pic, { credentials: "same-origin" })).blob()), cv = document.createElement("canvas");
          cv.width = im.width; cv.height = im.height;
          const x = cv.getContext("2d", { willReadFrequently: true });
          x.drawImage(im, 0, 0);
          H = WP.decode(A, x.getImageData(0, 0, cv.width, cv.height));
        }
      } catch (e) { /* the rooms' boxes will do */ }
      // The true shape of the same rooms, read another day, is better than their boxes.
      if (!H && copy?.q === 2 && `${copy.rooms.map((r) => r.id)}` === `${B.rooms.map((r) => r.id)}`) return put({ ...copy, dock: B.dock || copy.dock }, "live");
      H = { ...(H || B), at: Date.now(), mark };
      put(H, "live");
      if (turn === this._turn && (copy?.mark !== mark || (copy?.q || 0) < H.q)) WP.save(this._hass, key, H);
    }

    _build() {
      if (this._card) return;
      const root = this.attachShadow({ mode: "open" });
      el("style", null, root, CSS);
      const card = el("ha-card", null, root), inner = el("div", "in", card), hd = el("div", "hd", inner), nm = el("div", "nm", hd), e = { inner };
      inner.prepend(svg("0 0 100 62", ROBOT, "rb"));
      e.tt = el("div", "tt", nm); e.st = el("div", "st", nm);
      const nu = el("div", "nu", hd); e.n = el("strong", null, nu); e.ns = el("span", null, nu);
      const btn = (cls, p, fn) => { const b = el("button", cls, p); b.type = "button"; b.addEventListener("click", (ev) => { ev.stopPropagation(); fn(); }); return b; };
      e.note = el("div", "note", inner); e.note.setAttribute("role", "status");
      e.ic = el("i", "ic", e.note, "!"); e.ic.setAttribute("aria-hidden", "true");
      const nt = el("div", null, e.note); e.nb = el("b", null, nt); e.nsub = el("span", null, nt); e.more = el("em", null, e.note);
      e.sc = el("div", "sc", inner);
      e.src = el("div", "src", inner); e.srct = el("span", null, e.src); e.srcb = btn("", e.src, () => this._reload());
      e.bar = el("div", "bar", inner); e.fill = el("i", null, e.bar);
      e.ac = el("div", "ac", inner); e.go = btn("go", e.ac, () => this._go()); e.home = btn("", e.ac, () => this._call(() => this._hass.callService("vacuum", "return_to_base", { entity_id: this._config.entity })));
      e.er = el("div", "er", inner); e.er.setAttribute("role", "status");
      e.pp = btn("pp", inner, () => this._go()); e.icon = svg("0 0 24 24", [["path", { d: PLAY }]]); e.pp.append(e.icon);
      this._card = card; this._e = e; this._sel = [];
      SHV.bind(this, card);
      this._visible = true;
    }
    async _call(fn) { this._e.er.textContent = ""; try { await fn(); return true; } catch (e) { this._e.er.textContent = this._t("failed"); return false; } }
    async _go() {
      const m = this._model(), h = this._hass, id = this._config.entity;
      if (!m) return;
      const rooms = this._sel;
      if (rooms.length && m.seg) { if (await this._call(() => m.seg(h, id, rooms.map(Number)))) { this._sel = []; this._key = null; this._update(); } } else await this._call(() => h.callService("vacuum", m.work ? "pause" : "start", { entity_id: id }));
    }
    _pick(id) { this._sel = this._sel.includes(id) ? this._sel.filter((x) => x !== id) : [...this._sel, id]; this._key = null; this._update(); }
    async _reload() {
      const m = this._model();
      if (!m?.map) return;
      await this._call(() => this._hass.callService("homeassistant", "update_entity", { entity_id: m.map }));
      this._homeKey = null; this._plan(this._model(), true);
    }

    _update() {
      const h = this._hass, c = this._config;
      if (!h || !this._card) return;
      const m = this._model();
      if (m && this._visible) this._plan(m);
      const key = [this._lg, isDark(h, c), c.animations, h.locale?.time_format, this._sel, m && [m.ph, m.name, m.room, m.area, m.prog, m.bat, m.pos, m.map, m.busy, m.active, m.alerts.map((a) => a.b + a.s), m.floors.length, m.S(m.r.log)?.state, ...m.r.parts.map((p) => m.V(p.p))], this._home?.at, this._src].map((x) => JSON.stringify(x)).join("|");
      if (key === this._key) return;
      this._key = key;
      if (this._visible || !this._drawn) { this._drawn = true; this._render(m); }
    }

    _render(m) {
      const h = this._hass, c = this._config, card = this._card, E = this._e, t = (k, v) => this._t(k, v), L = lay(c), dark = isDark(h, c), small = ["mini", "row", "compact", "tile", "wide"].includes(L);
      const base = [dark ? "" : "lt", c.color === "black" ? "bk" : "", c.animations === false || still() ? "still" : "", small ? "sm" : ""];
      E.note.hidden = true;
      if (!m) {
        E.tt.textContent = c.entity ? t("not_found", { id: c.entity }) : t("none_t"); E.st.textContent = c.entity ? "" : t("none_s");
        card.className = ["s-none f-full", ...base].join(" ").trim();
        return;
      }
      const al = m.alerts, a = al[0], hot = a && a.lv > 1, rgb = m.ph === "off" ? GREY : hot ? (a.lv === 3 ? RED : AMBER) : TEAL, room = m.room !== null && m.busy ? this._roomName(m, m.room) : "";
      card.className = [`f-${L}`, ...base, hot && "al", m.ph === "off" && "off"].filter(Boolean).join(" ");
      card.style.setProperty("--rgb", rgb);
      E.tt.textContent = c.name || m.name || t("title");
      const status = m.ph === "off" ? t("unavailable") : t(`p_${m.ph}`), short = L === "mini" || L === "compact";
      E.st.textContent = hot && (small || L === "panel") && L !== "wide" && L !== "tile" && L !== "panel" ? a.b : short && room && m.work ? room : [status, m.work && room].filter(Boolean).join(" · ");
      E.st.title = E.st.textContent;
      const pct = m.busy && m.prog !== null ? m.prog : null;
      E.n.textContent = m.ph === "off" ? "" : pct !== null ? this._pct(pct) : m.busy && m.area !== null ? `${this._nf(m.area)} m²` : m.bat !== null ? this._pct(m.bat) : "";
      E.ns.textContent = m.ph === "off" ? "" : pct !== null ? (m.area !== null ? `${this._nf(m.area)} m²` : "") : m.busy ? "" : m.bat !== null ? t("battery") : "";
      if (a && (hot || L === "full" || L === "panel")) { E.note.hidden = false; E.note.classList.toggle("soft", !hot); E.nb.textContent = a.b; E.nsub.textContent = a.s; E.more.textContent = al.length > 1 ? `+${al.length - 1}` : ""; }
      E.bar.hidden = pct === null; E.fill.style.transform = `scaleX(${(pct || 0) / 100})`;
      const s = this._sel, go = s.length ? (s.length === 1 ? t("clean1", { r: this._roomName(m, s[0]) }) : t("cleann", { n: s.length })) : t(m.work ? "pause" : m.busy || m.ph === "pause" || m.ph === "error" ? "cont" : "go");
      E.go.textContent = go; E.pp.setAttribute("aria-label", go); E.icon.firstChild.setAttribute("d", m.work && !s.length ? PAUSE : PLAY);
      E.home.textContent = t("home"); E.home.hidden = m.docked || m.ph === "back"; E.go.disabled = m.ph === "off";
      const src = this._src;
      E.src.hidden = !this._home || src === "live"; E.srct.textContent = src === "saved" ? t("saved", { a: WI.ago(Date.now() - (this._home.at || 0), this._lg) }) : src === "drawn" ? t("drawn") : t("noplan"); E.srcb.textContent = t("reload"); E.srcb.hidden = src !== "saved";
      this._look = { rgb, status, m, dark };
      this._visit(m);
      if (!["row", "mini"].includes(L)) {
        const kind = small ? "s" : m.seg ? "t" : "l";
        if (this._viewKind !== kind) { this._view?.destroy(); this._viewKind = kind; this._view = new WP.View(E.sc, { px: small ? 300 : 640, labels: !small, pick: kind === "t" ? (id) => this._pick(id) : null }); }
        this._draw(this._view, m);
      }
      if (this._pic?.host.isConnected) { this._pic.stage.style.setProperty("--rgb", rgb); this._draw(this._pic.view, m); }
      this._ctl?.();
      this._sheetView?.refresh();
    }
    /* The rooms it has been in on this clean: the ones before are the clean ones. */
    _visit(m) {
      if (!m.busy) { this._seen = null; return; }
      if (!this._seen) {
        this._seen = [];
        const t0 = Date.parse(m.st.last_changed) || Date.now(), id = m.r.room;
        if (id && this._visible) SHV.hist(this._hass, [id], Math.max(t0 - 10 * MIN, Date.now() - 4 * HR), Date.now()).then((H) => { if (!this._seen) return; const by = new Map([...m.names, ...(this._home?.rooms || [])].map((x) => [x.name, x.id])); this._seen = [...new Set([...(H[id] || []).filter((p) => p.t >= t0 - MIN).map((p) => by.get(p.s)).filter((x) => x !== undefined), ...this._seen])]; this._key = null; this._update(); }).catch(() => {});
      }
      if (m.room !== null && m.work && !this._seen.includes(m.room)) this._seen.push(m.room);
    }
    _draw(view, m) {
      if (!this._home) return;
      const now = Date.now(), p = m.here ? m.pos : null, moved = `${p}`;
      if (moved !== this._posKey) { this._ms = this._posAt ? Math.min(4000, now - this._posAt) : 0; this._posAt = now; this._posKey = moved; }
      const done = Array.isArray(m.at.completed_segments) && m.at.completed_segments.length ? m.at.completed_segments : (this._seen || []).filter((x) => x !== m.room);
      const ids = this._home.rooms.map((r) => r.id), rest = m.active ? ids.filter((x) => !m.active.includes(x)) : [];
      view.set(this._home, this._config.rotation && this._config.rotation !== "auto" ? +this._config.rotation : "auto");
      view.state({ pos: this._src === "live" ? p : null, docked: m.docked && m.here, room: m.here ? m.room : null, on: m.busy && m.here ? m.room : null, dusty: m.busy && m.here, work: m.work, clean: [...done, ...rest], mop: m.ph === "mop", sel: this._sel, ms: this._config.animations === false || still() ? 0 : this._ms, black: this._config.color === "black" });
      view.root.setAttribute("aria-label", this._look.status);
    }

    _art() {
      const host = el("div"), root = host.attachShadow({ mode: "open" }), m = this._model();
      host.style.cssText = "width:100%";
      el("style", null, root, VIEW_CSS);
      const stage = el("div", "stage", root);
      this._pic?.view.destroy();
      this._pic = { host, stage, view: new WP.View(stage, { px: 760, labels: true, pick: m?.seg ? (id) => this._pick(id) : null }) };
      if (m && this._look) { stage.style.setProperty("--rgb", this._look.rgb); this._draw(this._pic.view, m); }
      return host;
    }
    _sheet() {
      const m = this._model(), l = this._look, a = m?.alerts[0];
      return {
        name: this._e.tt.textContent, sub: a && a.lv > 1 ? a.b : l?.status || "", rgb: l?.rgb || GREY, light: !isDark(this._hass, this._config), big: this._e.n.textContent || "—", unit: "",
        chips: m ? [m.bat !== null && [`${cap(this._t("battery"))} ${this._pct(m.bat)}`, "c"], m.area > 0 && [m.busy ? `${this._nf(m.area)} m²` : this._t("last", { a: this._nf(m.area) }), "c"]].filter(Boolean) : [],
        ranges: ["7d", "30d"], range: "7d", entity: this._config.entity, art: m ? () => this._art() : null, build: (k, t0, t1) => this._sheetBuild(k, t0, t1),
      };
    }

    async _sheetBuild(k, t0, t1) {
      const h = this._hass, lg = this._lg, fl = WI.fmtLang(h, this._config), t = (x, v) => this._t(x, v), m = this._model();
      if (!m) return [SHV.empty(lg)];
      const day = (x, o) => new Date(x).toLocaleDateString(fl, o), dur = (min) => WI.dur(min * MIN, lg);
      const [H, use] = await Promise.all([SHV.hist(h, [m.id, m.r.room].filter(Boolean), t0, t1).catch(() => ({})), m.energy || m.power ? WC.hours(h, m.energy, m.power, t0, t1).catch(() => []) : []]);
      let log = this._log(m).filter((x) => x.t >= t0 && x.t <= t1);
      // Robots without a memory of their own: from what Home Assistant saw them do.
      if (!m.r.log) (H[m.id] || []).forEach((p, i, l) => { if (p.s === "cleaning" && l[i - 1]?.s !== "cleaning") { const j = l.findIndex((q, n) => n > i && q.s !== "cleaning"), b = j < 0 ? t1 : l[j].t; if (b - p.t > MIN) log.push({ t: p.t, min: (b - p.t) / MIN, m2: 0, ok: l[j]?.s !== "error" }); } });
      log = log.sort((a, b) => b.t - a.t);
      const m2 = log.reduce((s, x) => s + x.m2, 0), min = log.reduce((s, x) => s + x.min, 0), mid = log.map((x) => x.min).filter((x) => x > 5).sort((a, b) => a - b), stop = log.filter((x) => !x.ok).length;
      // When each room was last visited.
      const rooms = m.names.length ? m.names : this._home?.rooms.filter((r) => r.name) || [], seen = new Map();
      (H[m.r.room] || []).forEach((p, i, l) => { const b = l[i + 1]?.t ?? t1; if (p.t > t0 && b - p.t > MIN) seen.set(p.s, p.t); });
      const last = seen.size ? rooms.map((r) => ({ n: r.name, t: seen.get(r.name) || 0 })).sort((a, b) => b.t - a.t) : [], old = last.at(-1);
      let ins = log.length ? t("r_did", { n: log.length, a: this._nf(m2), t: dur(min) }) : t("r_did0");
      if (log.length && !m2) ins = ins.replace(/: <b>0 m²<\/b>[^<]*/, " · ");
      if (mid.length > 2) ins += t("r_usual", { t: dur(mid[mid.length >> 1]) });
      if (old?.t && last.length > 1 && t1 - old.t > 2 * DAY) ins += t("r_oldest", { r: old.n, a: WI.ago(t1 - old.t, lg) });
      if (stop) ins += t("r_stop", { n: stop });
      const out = [SHV.ins(ins.trim())];
      if (m.alerts.length) out.unshift(SHV.box(t("b_now"), SHV.list(m.alerts.map((a) => ({ b: a.b, s: a.s, v: "", c: a.lv === 3 ? RED : a.lv === 2 ? AMBER : GREY })))));
      out.push(this._controls(m));
      out.push(SHV.box(t("b_tell"), await this._tell(m)));
      const days = [];
      for (let d = SHV.day(t0); d <= t1; d = SHV.day(d + 1.5 * DAY)) days.push(d);
      if (log.length) {
        out.push(SHV.box(t(m2 ? "b_days" : "b_days_t"), SHV.bars({ cats: days.map((d) => { const l = log.filter((x) => SHV.day(x.t) === d), v = l.reduce((s, x) => s + (m2 ? x.m2 : x.min), 0); return { l: day(d, k === "7d" ? { weekday: "short" } : { day: "numeric" }), v, rgb: TEAL, tip: `${day(d, { weekday: "long", day: "numeric", month: "short" })} · ${m2 ? `${this._nf(v)} m² · ` : ""}${dur(l.reduce((s, x) => s + x.min, 0))}` }; }), fmt: (v) => this._nf(v) })));
        out.push(SHV.box(t("b_sum"), SHV.stats([{ l: t("s_n"), v: this._nf(log.length), s: t("s_day", { n: this._nf(log.length / Math.max(1, days.length - 1), 1) }), c: TEAL }, m2 ? { l: t("s_area"), v: `${this._nf(m2)} m²`, c: BLUE } : null, { l: t("s_time"), v: dur(min), c: AMBER }, m.V(m.r.tArea) ? { l: t("s_total"), v: `${this._nf(num(m.V(m.r.tArea)))} m²`, s: m.V(m.r.tCount) ? `${this._nf(num(m.V(m.r.tCount)))} ${t("s_n").toLowerCase()}` : "", c: GREY } : null])));
      }
      if (use.length) {
        const F = WC.fmt(h, this._config, lg), price = await WC.price(h, this._config, t0, t1), R = WC.sum(use, price);
        out.push(SHV.box(t("b_kwh"), SHV.stats(F.stats(R, { days: use.length / 24, prev: null }))), F.box(R) || (price ? null : F.hint("no_price")));
      }
      if (last.length) out.push(SHV.box(t("b_last"), SHV.list(last.map((x) => ({ b: x.n, s: x.t ? `${day(x.t, { weekday: "short", day: "numeric" })} · ${WI.time(x.t, fl)}` : t("h_none"), v: x.t ? WI.ago(t1 - x.t, lg) : "", c: !x.t || t1 - x.t > 4 * DAY ? AMBER : TEAL })))));
      if (m.r.parts.length) out.push(SHV.box(t("b_parts"), this._parts(m)));
      if (m.r.base.length) out.push(SHV.box(t("b_base"), this._pads(m.r.base.map(([x, id]) => [t(`e_${x}`), () => h.callService("button", "press", { entity_id: id }), gone(m.S(id)) && m.S(id).state === "unavailable"]))));
      if (log.length) out.push(SHV.box(t("b_list"), SHV.list(log.slice(0, 8).map((x) => ({ b: `${day(x.t, { weekday: "short", day: "numeric" })} · ${WI.time(x.t, fl)}`, s: x.ok ? (x.mop ? t("p_mop") : t("p_vac")) : cap(t("stopped")), v: x.m2 ? `${this._nf(x.m2)} m²` : dur(x.min), v2: x.m2 ? dur(x.min) : "", c: x.ok ? TEAL : AMBER })))));
      return out.filter(Boolean);
    }

    _wrap() { const w = el("div", "vc"); el("style", null, w, CTL_CSS); return w; }
    _btn(p, txt, fn, cls) { const b = el("button", cls, p, txt); b.type = "button"; b.addEventListener("click", fn); return b; }
    /* Buttons that send something, with a line for what goes wrong. */
    _pads(l) {
      const w = this._wrap(), r = el("div", "w", w), er = el("p", null, w);
      er.setAttribute("role", "status");
      for (const [txt, fn, off] of l) { const b = this._btn(r, txt, async () => { er.textContent = ""; b.disabled = true; try { await fn(); } catch (e) { er.textContent = this._t("failed"); } b.disabled = false; }); b.disabled = !!off; }
      return w;
    }
    _controls(m) {
      const w = this._wrap(), t = (k, v) => this._t(k, v);
      if (m.floors.length > 1) { const f = el("div", "w", w); for (const id of m.floors) { const A = m.S(id).attributes, b = this._btn(f, A.custom_name || A.map_name || `${t("floor")} ${A.map_index}`, () => { this._floor = id; this._sel = []; this._key = null; this._update(); this._sheetView?.refresh(); [...f.children].forEach((x) => x.setAttribute("aria-pressed", String(x === b))); fill(); }); b.setAttribute("aria-pressed", String(id === m.floor)); } }
      const hint = el("p", null, w), r = el("div", "w", w), a = el("div", "w", w), go = this._btn(a, "", () => this._go(), "go"), home = this._btn(a, t("home"), () => this._call(() => this._hass.callService("vacuum", "return_to_base", { entity_id: m.id })));
      let of = [];
      const fill = () => { const now = this._model(), rooms = now?.seg && now.here ? (now.names.length ? now.names : this._home?.rooms || []) : []; hint.textContent = rooms.length ? t("pick") : ""; r.replaceChildren(); of = rooms.map((x) => [x.id, this._btn(r, x.name, () => this._pick(x.id))]); this._ctl?.(); };
      this._ctl = () => { go.textContent = this._e.go.textContent; go.disabled = this._e.go.disabled; home.hidden = this._e.home.hidden; home.style.display = home.hidden ? "none" : ""; for (const [id, b] of of) b.setAttribute("aria-pressed", String(this._sel.includes(id))); };
      fill();
      return SHV.box(t("b_rooms"), w);
    }
    _parts(m) {
      const w = this._wrap(), t = (k, v) => this._t(k, v);
      for (const p of m.r.parts) {
        const v = num(m.V(p.p)), hh = num(m.V(p.h));
        if (v === null && hh === null) continue;
        const due = (v ?? (hh === 0 ? 0 : 100)) <= 5, row = el("div", "pt", w), d = el("div", null, row, t(`k_${p.k}`)), sub = el("small", null, d, due ? t("now_part") : [v !== null && this._pct(v), hh !== null && t("left_h", { n: this._nf(hh) })].filter(Boolean).join(" · "));
        const bar = v === null ? null : el("i", null, el("div", "tr", d));
        if (bar) { bar.style.width = `${Math.max(v, 2)}%`; if (v <= 20) bar.style.setProperty("--k", v <= 5 ? RED : AMBER); }
        if (due && p.b) {
          // It cannot be undone: the first tap asks.
          let sure = 0;
          const b = this._btn(row, t("reset"), async () => {
            if (!sure) { b.textContent = t("sure"); sure = setTimeout(() => { sure = 0; b.textContent = t("reset"); }, 5000); return; }
            clearTimeout(sure); sure = 0;
            try { await this._hass.callService("button", "press", { entity_id: p.b }); b.remove(); sub.textContent = this._pct(100); if (bar) { bar.style.width = "100%"; bar.style.setProperty("--k", TEAL); } } catch (e) { b.textContent = t("reset"); sub.textContent = t("failed"); }
          });
          b.setAttribute("aria-label", `${t("reset")} · ${t(`k_${p.k}`)}`);
        }
      }
      return w;
    }

    /* ---------- messages on the phone: an automation of Home Assistant, which works with no card open ---------- */
    get _autoId() { return `wow_vacuum_${this._config.entity.split(".")[1]}`; }
    _automation(m, phones) {
      const t = (k, v) => this._t(k, v), r = m.r, txt = (k) => { const [b, s] = t(`a_${k}`, { x: "" }).split("|"); return `${b}. ${s}`.replace(/[{}%]/g, "").trim(); }, pick = (rules) => rules.map(([k, re], i) => `{% ${i ? "elif" : "if"} s is search('${re}') %}${txt(k)}`).join("");
      const ids = [m.id, r.error, r.low, r.clean, r.dirty, r.bag].filter(Boolean), by = [["low", r.low], ["clean", r.clean], ["dirty", r.dirty], ["bag", r.bag]].filter((x) => x[1]);
      const msg = `{% set s = trigger.to_state.state | lower | replace(' ', '_') %}{% set e = trigger.entity_id %}{% if s in ['no_error', 'none', 'ok', 'no_warning', 'installed', 'unknown', 'unavailable', '0', ''] or 'dismiss' in s %}{% elif e == '${m.id}' %}{% if s == 'error'${r.error ? " and false" : ""} %}${txt("other")}{% endif %}${r.error ? `{% elif e == '${r.error}' %}${pick(RULES)}{% else %}{{ state_attr(e, 'description') or '' }}{% endif %}` : ""}${by.map(([k, id]) => `{% elif e == '${id}' %}${pick(ASK[k])}{% endif %}`).join("")}{% endif %}`;
      const name = this._e.tt.textContent;
      return {
        alias: t("tell_auto", { n: name }), description: "WOW Cards", mode: "queued",
        triggers: [{ trigger: "state", entity_id: ids, to: null, for: { seconds: 15 } }], variables: { message: msg },
        conditions: [{ condition: "template", value_template: "{{ message | trim != '' and trigger.from_state is not none and trigger.from_state.state not in ['unavailable', 'unknown'] }}" }],
        actions: phones.map((p) => ({ action: `notify.${p}`, data: { title: name, message: "{{ message | trim }}", data: { tag: this._autoId, group: "wow_vacuum" } } })),
      };
    }
    async _tell(m) {
      const w = this._wrap(), h = this._hass, t = (k, v) => this._t(k, v), phones = Object.keys(h.services?.notify || {}).filter((x) => x.startsWith("mobile_app_")).sort();
      el("p", null, w, phones.length ? t("tell") : t("tell_none"));
      if (!phones.length) return w;
      if (!h.user?.is_admin) { el("p", null, w, t("tell_admin")); return w; }
      const path = `config/automation/config/${this._autoId}`;
      let on = [];
      if (Object.values(h.states).some((s) => s.entity_id.startsWith("automation.") && s.attributes.id === this._autoId)) try { on = ((await h.callApi("GET", path))?.actions || []).map((x) => String(x.action || "").replace("notify.", "")).filter(Boolean); } catch (e) { /* removed meanwhile */ }
      const er = document.createElement("p"), rows = [];
      er.setAttribute("role", "status");
      for (const p of phones) {
        const row = el("div", "pt", w), lab = el("div", null, row, cap(p.replace("mobile_app_", "").replace(/_/g, " "))), b = this._btn(row, "", async () => {
          const next = on.includes(p) ? on.filter((x) => x !== p) : [...on, p];
          er.textContent = ""; rows.forEach((x) => (x.disabled = true));
          try { if (next.length) await h.callApi("POST", path, this._automation(this._model(), next)); else await h.callApi("DELETE", path); on = next; } catch (e) { er.textContent = t("failed"); }
          rows.forEach((x, i) => { x.disabled = false; x.setAttribute("aria-checked", String(on.includes(phones[i]))); });
        }, "sw");
        lab.id = `t-${p}`; b.setAttribute("role", "switch"); b.setAttribute("aria-labelledby", lab.id); b.setAttribute("aria-checked", String(on.includes(p))); rows.push(b);
      }
      w.append(er);
      return w;
    }
  }

  /* ---------- editor ---------- */
  const ED_DEF = { theme: "auto", language: "auto", layout: "auto", color: "white", rotation: "auto" };
  const edSchema = (lg) => {
    const sel = (o) => ({ select: { mode: "dropdown", options: o.map(([value, label]) => ({ value, label })) } }), ent = (domain, device_class) => ({ entity: { filter: { domain, device_class } } }), L = Object.fromEntries(LY.opts(lg));
    return [
      { name: "entity", required: true, selector: { entity: { filter: { domain: "vacuum" } } } },
      { name: "name", selector: { text: {} } },
      { name: "color", selector: sel([["white", T(lg, "o_white")], ["black", T(lg, "o_black")]]) },
      { name: "rotation", selector: sel([["auto", T(lg, "o_auto")], ...["0", "90", "180", "270"].map((x) => [x, `${x}°`])]) },
      { name: "map_entity", selector: { entity: { filter: { domain: "camera" } } } },
      { name: "power_entity", selector: ent("sensor", "power") },
      { name: "energy_entity", selector: ent("sensor", "energy") },
      { name: "layout", selector: sel(["auto", "mini", "row", "compact", "tile", "wide", "panel", "full"].map((k) => [k, ["mini", "tile", "panel"].includes(k) ? T(lg, `o_${k}`) : L[k]])) },
      { name: "tap_action", selector: SHV.tapSel(lg) },
      { name: "theme", selector: sel([["auto", T(lg, "o_auto_theme")], ["light", T(lg, "o_light")], ["dark", T(lg, "o_dark")]]) },
      { name: "animations", selector: WS.animSel(lg) },
      { name: "language", selector: sel([["auto", T(lg, "o_auto_lang")], ...WI.LANGS.map((l) => [l, WI.NAMES[l]])]) },
    ];
  };
  class VacuumWowEditor extends HTMLElement {
    setConfig(c) { this._config = { ...c }; this._render(); }
    set hass(h) { this._hass = h; this._render(); }
    _emit(v) {
      for (const k of Object.keys(v)) { const x = v[k]; if (x === "" || x == null || ED_DEF[k] === x) delete v[k]; }
      this._config = v;
      this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: WS.edOut(v) }, bubbles: true, composed: true }));
    }
    async _render() {
      if (!this._hass || !this._config) return;
      const lang = () => WI.lang(this._hass, this._config), lg = lang();
      if (!customElements.get("ha-form") && !this._loading) {
        this._loading = true;
        try { const h = await window.loadCardHelpers?.(); const e = await h?.createCardElement({ type: "entities", entities: [] }); await e?.constructor?.getConfigElement?.(); } catch (e) { /* card helpers not available */ }
      }
      if (!this._form) {
        this._form = document.createElement("ha-form");
        this._form.computeLabel = (s) => (s.name === "layout" ? LY.label(lang()) : T(lang(), `l_${s.name}`));
        this._form.computeHelper = (s) => (s.name === "layout" ? LY.help(lang()) : undefined);
        this._form.addEventListener("value-changed", (ev) => { ev.stopPropagation(); this._emit({ ...ev.detail.value }); });
        this.append(this._form);
      }
      this._form.hass = this._hass;
      globalThis.__wowDevice.form(this._form, edSchema(lg), lg);
      this._form.data = WS.edIn({ ...ED_DEF, ...this._config });
      WS.edLink(this); // «WOW Cards settings» at the top of every editor
    }
  }

  if (!customElements.get("vacuum-wow-editor")) customElements.define("vacuum-wow-editor", VacuumWowEditor);
  if (!customElements.get("vacuum-wow-card")) {
    globalThis.__wowDevice.card(VacuumWowCard); // a format per device
    customElements.define("vacuum-wow-card", VacuumWowCard);
    window.customCards = window.customCards || [];
    window.customCards.push({ type: "vacuum-wow-card", name: "Vacuum WOW Card", description: T(WI.haLang(), "card_desc"), preview: true });
    console.info(`%c VACUUM-WOW-CARD %c v${VC_VERSION} `, "background:#FF7A00;color:#fff;border-radius:3px 0 0 3px;padding:2px 4px", "background:#0f172a;color:#fff;border-radius:0 3px 3px 0;padding:2px 4px");
  }
})();
