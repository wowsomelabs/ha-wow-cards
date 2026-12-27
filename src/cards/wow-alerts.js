/*
 * Alerts and actions: messages on the phone and what the home does by itself, set from the
 * fullscreen view of a card. It loads when a view that offers it opens (__wowLoader.load), so no
 * dashboard downloads it before.
 *
 * Everything is one ordinary Home Assistant automation per card, which works with no dashboard
 * open. The choices are kept in its `variables.wow`, so any device shows them as they are. Its mode
 * is "restart": each trigger replaces what was running, so a button in the message stops the
 * reminders and a second leak starts again with both places.
 *
 * Limits on purpose: it never opens the water, never closes a motorised door by itself and never
 * turns a light on while a gas detector is on.
 *
 * A card offers it with _alertSpec(), which returns { kind: "water" | "safety" | "door" | "custom", key, name, ... }.
 */
{
  const WI = globalThis.__wowI18n;
  const ICON = new URL("wow-icon.png", import.meta.url).pathname; // a fixed name: automations keep it
  const I18N = {
    en: {
      title: "Alerts and actions", intro: "A message on your phone when it matters, even with the dashboard closed.",
      say: "If {w}, {x}.", say_none: "Choose a phone or an action: right now it does nothing.", w_water: "there is water on the floor", w_safety: "a detector goes off", w_lost: "a sensor stops answering", w_door: "{n} is still not closed after {m} min", w_night: "{n} opens at night",
      s_tell: "message <b>{p}</b>", s_valve: "<b>close the main valve</b>", s_lights: "<b>turn on the lights</b>", s_run: "run <b>{x}</b>", and: " and ",
      ph: "Message", ev: "About", e_wet: "A leak", e_smoke: "Smoke", e_carbon_monoxide: "Carbon monoxide", e_gas: "Gas", e_heat: "Heat", e_lost: "A sensor with no battery or connection", e_open: "Left open", e_night: "Opened at night, 23:00 to 7:00",
      after: "Once it has been open for", less: "Fewer minutes", more: "More minutes", loud: "Sound even on silent", loud_d: "Allow critical alerts once in the phone's app",
      act: "And also do this", a_none: "Nothing else", a_valve: "Close the main valve", a_lights: "Turn on the lights", a_run: "Run a script or a scene", pick: "Script or scene", d_valve: "It only closes. Opening the water is always up to you.", d_gas: "With gas it never turns a light on: a spark is dangerous.", d_door: "It never closes by itself, in case someone is under it: the message has the button.",
      rem: "Remind me if nothing changes", never: "No", every: "Every {n} min", test: "Send a test message", tested: "Sent. If it does not arrive, check the notifications of the Home Assistant app.", unsent: "Home Assistant could not send it: {m}", saved: "Saved", failed: "It could not be saved. Check the connection and that automations.yaml is included in your configuration.",
      no_phones: "No phone with the Home Assistant app was found. Install it and sign in to get messages.", admin: "Only an administrator of Home Assistant can change this.", stale: "Your sensors have changed since you turned this on.", update: "Update", foot: "It is a normal automation of Home Assistant: you can see, edit or delete it there. It is not an alarm system: it needs Home Assistant and the internet.",
      auto: "{n}: alerts and actions", m_test: "If you can read this, the messages reach this phone.",
      m_water: "Water in {p}", m_smoke: "Smoke in {p}", m_carbon_monoxide: "Carbon monoxide in {p}", m_gas: "Gas in {p}", m_heat: "Too hot in {p}", m_lost: "{p}: the sensor has no battery or connection", m_lost_b: "It would not warn you until it is back.",
      v_closed: "The main valve is closed.", v_closing: "Closing the main valve…", v_failed: "The main valve did not close. Close it by hand now.", v_open: "The main valve is still open.", m_tip: "Close the water and unplug what is near.", m_ran: "«{x}» is running.", m_lights: "The lights are coming on.", m_out: "Get out and call {n}.", m_out0: "Get out and get help.",
      m_open: "Not closed for {m} min.", m_night: "It has just opened.", m_noclose: "It did not close. Check it.", b_see: "See the card", b_ok: "I'm on it", b_false: "False alarm", b_call: "Call {n}", b_valve: "Close the water", b_retry: "Try again", b_close: "Close", b_10: "In 10 min", b_60: "In 1 hour",
    },
    es: {
      title: "Avisos y acciones", intro: "Un mensaje en el móvil cuando importa, aunque el panel esté cerrado.",
      say: "Si {w}, {x}.", say_none: "Elige un móvil o una acción: ahora mismo no hace nada.", w_water: "hay agua en el suelo", w_safety: "salta un detector", w_lost: "un sensor deja de responder", w_door: "{n} sigue sin cerrarse {m} min", w_night: "{n} se abre de noche",
      s_tell: "avisa a <b>{p}</b>", s_valve: "<b>cierra la llave de paso</b>", s_lights: "<b>enciende las luces</b>", s_run: "lanza <b>{x}</b>", and: " y ",
      ph: "Avísame en", ev: "De qué", e_wet: "Fuga de agua", e_smoke: "Humo", e_carbon_monoxide: "Monóxido (CO)", e_gas: "Gas", e_heat: "Calor", e_lost: "Un sensor sin pila o sin conexión", e_open: "Se queda sin cerrar", e_night: "Se abre de noche, de 23:00 a 7:00",
      after: "Cuando lleve sin cerrar", less: "Menos minutos", more: "Más minutos", loud: "Que suene aunque esté en silencio", loud_d: "Hay que permitir los avisos críticos una vez en la app del móvil",
      act: "Y además, haz esto", a_none: "Nada más", a_valve: "Cerrar la llave de paso", a_lights: "Encender las luces", a_run: "Lanzar un script o una escena", pick: "Script o escena", d_valve: "Solo cierra. Abrir el agua lo decides siempre tú.", d_gas: "Con gas nunca enciende luces: una chispa es peligrosa.", d_door: "No se cierra sola, por si hay alguien debajo: el aviso lleva el botón.",
      rem: "Recordármelo si sigue igual", never: "No", every: "Cada {n} min", test: "Enviar un aviso de prueba", tested: "Enviado. Si no llega, revisa las notificaciones de la app de Home Assistant.", unsent: "Home Assistant no ha podido enviarlo: {m}", saved: "Guardado", failed: "No se ha podido guardar. Revisa la conexión y que tu configuración incluya automations.yaml.",
      no_phones: "No hay ningún móvil con la app de Home Assistant. Instálala e inicia sesión para recibir avisos.", admin: "Solo un administrador de Home Assistant puede cambiar esto.", stale: "Tus sensores han cambiado desde que activaste esto.", update: "Actualizar", foot: "Es una automatización normal de Home Assistant: allí se puede ver, editar o borrar. No sustituye a una alarma: necesita Home Assistant e internet.",
      auto: "{n}: avisos y acciones", m_test: "Si lees esto, los avisos llegan bien a este móvil.",
      m_water: "Agua en {p}", m_smoke: "Humo en {p}", m_carbon_monoxide: "Monóxido de carbono en {p}", m_gas: "Gas en {p}", m_heat: "Demasiado calor en {p}", m_lost: "{p}: el sensor no tiene pila o conexión", m_lost_b: "No te avisaría de nada hasta que vuelva.",
      v_closed: "La llave de paso está cerrada.", v_closing: "Cerrando la llave de paso…", v_failed: "La llave de paso no se ha cerrado. Ciérrala a mano ya.", v_open: "La llave de paso sigue abierta.", m_tip: "Cierra el agua y desenchufa lo que haya cerca.", m_ran: "«{x}» está en marcha.", m_lights: "Se están encendiendo las luces.", m_out: "Sal y llama al {n}.", m_out0: "Sal y pide ayuda.",
      m_open: "Sin cerrar desde hace {m} min.", m_night: "Se acaba de abrir.", m_noclose: "No se ha cerrado. Compruébalo.", b_see: "Ver la tarjeta", b_ok: "Voy yo", b_false: "Falsa alarma", b_call: "Llamar al {n}", b_valve: "Cerrar el agua", b_retry: "Reintentar", b_close: "Cerrar", b_10: "En 10 min", b_60: "En 1 hora",
    },
    ca: {
      title: "Avisos i accions", intro: "Un missatge al mòbil quan importa, encara que el tauler estigui tancat.",
      say: "Si {w}, {x}.", say_none: "Tria un mòbil o una acció: ara mateix no fa res.", w_water: "hi ha aigua a terra", w_safety: "salta un detector", w_lost: "un sensor deixa de respondre", w_door: "{n} continua sense tancar-se {m} min", w_night: "{n} s'obre de nit",
      s_tell: "avisa <b>{p}</b>", s_valve: "<b>tanca la clau de pas</b>", s_lights: "<b>encén els llums</b>", s_run: "llança <b>{x}</b>", and: " i ",
      ph: "Avisa'm a", ev: "De què", e_wet: "Fuita d'aigua", e_smoke: "Fum", e_carbon_monoxide: "Monòxid (CO)", e_gas: "Gas", e_heat: "Calor", e_lost: "Un sensor sense pila o sense connexió", e_open: "Es queda sense tancar", e_night: "S'obre de nit, de 23:00 a 7:00",
      after: "Quan porti sense tancar", less: "Menys minuts", more: "Més minuts", loud: "Que soni encara que estigui en silenci", loud_d: "Cal permetre els avisos crítics un cop a l'app del mòbil",
      act: "I a més, fes això", a_none: "Res més", a_valve: "Tancar la clau de pas", a_lights: "Encendre els llums", a_run: "Llançar un script o una escena", pick: "Script o escena", d_valve: "Només tanca. Obrir l'aigua ho decideixes sempre tu.", d_gas: "Amb gas mai no encén llums: una espurna és perillosa.", d_door: "No es tanca sola, per si hi ha algú a sota: l'avís porta el botó.",
      rem: "Recorda-m'ho si continua igual", never: "No", every: "Cada {n} min", test: "Enviar un avís de prova", tested: "Enviat. Si no arriba, revisa les notificacions de l'app de Home Assistant.", unsent: "Home Assistant no l'ha pogut enviar: {m}", saved: "Desat", failed: "No s'ha pogut desar. Revisa la connexió i que la teva configuració inclogui automations.yaml.",
      no_phones: "No hi ha cap mòbil amb l'app de Home Assistant. Instal·la-la i inicia sessió per rebre avisos.", admin: "Només un administrador de Home Assistant pot canviar això.", stale: "Els teus sensors han canviat des que vas activar això.", update: "Actualitzar", foot: "És una automatització normal de Home Assistant: allà es pot veure, editar o esborrar. No substitueix una alarma: necessita Home Assistant i internet.",
      auto: "{n}: avisos i accions", m_test: "Si llegeixes això, els avisos arriben bé a aquest mòbil.",
      m_water: "Aigua a {p}", m_smoke: "Fum a {p}", m_carbon_monoxide: "Monòxid de carboni a {p}", m_gas: "Gas a {p}", m_heat: "Massa calor a {p}", m_lost: "{p}: el sensor no té pila o connexió", m_lost_b: "No t'avisaria de res fins que torni.",
      v_closed: "La clau de pas està tancada.", v_closing: "Tancant la clau de pas…", v_failed: "La clau de pas no s'ha tancat. Tanca-la a mà ara.", v_open: "La clau de pas continua oberta.", m_tip: "Tanca l'aigua i desendolla el que hi hagi a prop.", m_ran: "«{x}» està en marxa.", m_lights: "S'estan encenent els llums.", m_out: "Surt i truca al {n}.", m_out0: "Surt i demana ajuda.",
      m_open: "Sense tancar des de fa {m} min.", m_night: "S'acaba d'obrir.", m_noclose: "No s'ha tancat. Comprova-ho.", b_see: "Veure la targeta", b_ok: "Hi vaig jo", b_false: "Falsa alarma", b_call: "Trucar al {n}", b_valve: "Tancar l'aigua", b_retry: "Reintentar", b_close: "Tancar", b_10: "En 10 min", b_60: "En 1 hora",
    },
    de: {
      title: "Meldungen und Aktionen", intro: "Eine Nachricht aufs Handy, wenn es darauf ankommt, auch bei geschlossenem Dashboard.",
      say: "Wenn {w}: {x}.", say_none: "Wähle ein Handy oder eine Aktion: Im Moment passiert nichts.", w_water: "Wasser auf dem Boden steht", w_safety: "ein Melder auslöst", w_lost: "ein Sensor nicht mehr antwortet", w_door: "{n} nach {m} min noch nicht geschlossen ist", w_night: "{n} nachts geöffnet wird",
      s_tell: "Nachricht an <b>{p}</b>", s_valve: "<b>Hauptventil schließen</b>", s_lights: "<b>Licht einschalten</b>", s_run: "<b>{x}</b> starten", and: " und ",
      ph: "Nachricht an", ev: "Worüber", e_wet: "Wasserleck", e_smoke: "Rauch", e_carbon_monoxide: "Kohlenmonoxid", e_gas: "Gas", e_heat: "Hitze", e_lost: "Ein Sensor ohne Batterie oder Verbindung", e_open: "Nicht geschlossen", e_night: "Nachts geöffnet, 23:00 bis 7:00",
      after: "Wenn offen seit", less: "Weniger Minuten", more: "Mehr Minuten", loud: "Auch bei Stummschaltung klingeln", loud_d: "Kritische Hinweise einmal in der App des Handys erlauben",
      act: "Und außerdem", a_none: "Nichts weiter", a_valve: "Hauptventil schließen", a_lights: "Licht einschalten", a_run: "Skript oder Szene starten", pick: "Skript oder Szene", d_valve: "Es schließt nur. Das Wasser öffnest immer du.", d_gas: "Bei Gas wird nie Licht eingeschaltet: Ein Funke ist gefährlich.", d_door: "Es schließt nie von selbst, falls jemand darunter steht: Die Nachricht hat den Knopf.",
      rem: "Erinnern, wenn sich nichts ändert", never: "Nein", every: "Alle {n} min", test: "Testnachricht senden", tested: "Gesendet. Kommt nichts an, prüfe die Mitteilungen der Home-Assistant-App.", unsent: "Home Assistant konnte sie nicht senden: {m}", saved: "Gespeichert", failed: "Speichern nicht möglich. Prüfe die Verbindung und ob automations.yaml in deiner Konfiguration eingebunden ist.",
      no_phones: "Kein Handy mit der Home-Assistant-App gefunden. Installiere sie und melde dich an, um Nachrichten zu erhalten.", admin: "Nur Administratoren von Home Assistant können das ändern.", stale: "Deine Sensoren haben sich seit dem Einschalten geändert.", update: "Aktualisieren", foot: "Eine normale Automatisierung von Home Assistant: Dort kannst du sie ansehen, ändern oder löschen. Kein Ersatz für eine Alarmanlage: Sie braucht Home Assistant und Internet.",
      auto: "{n}: Meldungen und Aktionen", m_test: "Wenn du das liest, kommen die Nachrichten auf diesem Handy an.",
      m_water: "Wasser: {p}", m_smoke: "Rauch: {p}", m_carbon_monoxide: "Kohlenmonoxid: {p}", m_gas: "Gas: {p}", m_heat: "Zu heiß: {p}", m_lost: "{p}: Sensor ohne Batterie oder Verbindung", m_lost_b: "Bis er zurück ist, warnt er dich nicht.",
      v_closed: "Das Hauptventil ist geschlossen.", v_closing: "Hauptventil wird geschlossen…", v_failed: "Das Hauptventil hat nicht geschlossen. Schließe es jetzt von Hand.", v_open: "Das Hauptventil ist noch offen.", m_tip: "Dreh das Wasser ab und zieh Stecker in der Nähe.", m_ran: "„{x}“ läuft.", m_lights: "Das Licht geht an.", m_out: "Geh raus und ruf {n} an.", m_out0: "Geh raus und hol Hilfe.",
      m_open: "Seit {m} min nicht geschlossen.", m_night: "Wurde gerade geöffnet.", m_noclose: "Nicht geschlossen. Bitte prüfen.", b_see: "Karte ansehen", b_ok: "Ich kümmere mich", b_false: "Fehlalarm", b_call: "{n} anrufen", b_valve: "Wasser abdrehen", b_retry: "Nochmal", b_close: "Schließen", b_10: "In 10 min", b_60: "In 1 Stunde",
    },
    nl: {
      title: "Meldingen en acties", intro: "Een bericht op je telefoon als het ertoe doet, ook als het dashboard dicht is.",
      say: "Als {w}: {x}.", say_none: "Kies een telefoon of een actie: nu gebeurt er niets.", w_water: "er water op de vloer ligt", w_safety: "een melder afgaat", w_lost: "een sensor niet meer reageert", w_door: "{n} na {m} min nog niet dicht is", w_night: "{n} 's nachts opengaat",
      s_tell: "bericht aan <b>{p}</b>", s_valve: "<b>hoofdkraan dicht</b>", s_lights: "<b>lampen aan</b>", s_run: "<b>{x}</b> starten", and: " en ",
      ph: "Bericht aan", ev: "Waarover", e_wet: "Waterlek", e_smoke: "Rook", e_carbon_monoxide: "Koolmonoxide", e_gas: "Gas", e_heat: "Hitte", e_lost: "Een sensor zonder batterij of verbinding", e_open: "Niet gesloten", e_night: "'s Nachts geopend, 23:00 tot 7:00",
      after: "Als hij open is sinds", less: "Minder minuten", more: "Meer minuten", loud: "Ook geluid in stille modus", loud_d: "Sta kritieke meldingen één keer toe in de app van de telefoon",
      act: "En doe ook dit", a_none: "Verder niets", a_valve: "Hoofdkraan dichtdraaien", a_lights: "Lampen aandoen", a_run: "Script of scène starten", pick: "Script of scène", d_valve: "Hij sluit alleen. Het water openen doe jij altijd zelf.", d_gas: "Bij gas gaat er nooit een lamp aan: een vonk is gevaarlijk.", d_door: "Hij sluit nooit vanzelf, voor het geval er iemand onder staat: het bericht heeft de knop.",
      rem: "Herinner me als er niets verandert", never: "Nee", every: "Elke {n} min", test: "Testbericht sturen", tested: "Verstuurd. Komt het niet aan, controleer dan de meldingen van de Home Assistant-app.", unsent: "Home Assistant kon het niet versturen: {m}", saved: "Opgeslagen", failed: "Opslaan lukte niet. Controleer de verbinding en of automations.yaml in je configuratie staat.",
      no_phones: "Geen telefoon met de Home Assistant-app gevonden. Installeer de app en log in om berichten te krijgen.", admin: "Alleen een beheerder van Home Assistant kan dit wijzigen.", stale: "Je sensoren zijn veranderd sinds je dit aanzette.", update: "Bijwerken", foot: "Het is een gewone automatisering van Home Assistant: daar kun je hem bekijken, aanpassen of verwijderen. Geen alarmsysteem: hij heeft Home Assistant en internet nodig.",
      auto: "{n}: meldingen en acties", m_test: "Als je dit leest, komen de berichten aan op deze telefoon.",
      m_water: "Water: {p}", m_smoke: "Rook: {p}", m_carbon_monoxide: "Koolmonoxide: {p}", m_gas: "Gas: {p}", m_heat: "Te heet: {p}", m_lost: "{p}: sensor zonder batterij of verbinding", m_lost_b: "Tot hij terug is, waarschuwt hij je niet.",
      v_closed: "De hoofdkraan is dicht.", v_closing: "Hoofdkraan gaat dicht…", v_failed: "De hoofdkraan ging niet dicht. Draai hem nu met de hand dicht.", v_open: "De hoofdkraan staat nog open.", m_tip: "Draai het water dicht en haal stekkers in de buurt eruit.", m_ran: "'{x}' is gestart.", m_lights: "De lampen gaan aan.", m_out: "Ga naar buiten en bel {n}.", m_out0: "Ga naar buiten en haal hulp.",
      m_open: "Al {m} min niet gesloten.", m_night: "Net geopend.", m_noclose: "Hij ging niet dicht. Controleer het.", b_see: "Kaart bekijken", b_ok: "Ik ga erheen", b_false: "Vals alarm", b_call: "Bel {n}", b_valve: "Water dichtdraaien", b_retry: "Opnieuw", b_close: "Sluiten", b_10: "Over 10 min", b_60: "Over 1 uur",
    },
    "zh-Hans": {
      title: "提醒与动作", intro: "重要时刻发送手机消息，关闭仪表板也有效。",
      say: "如果{w}，{x}。", say_none: "请选择手机或动作：目前不会执行任何操作。", w_water: "地面有水", w_safety: "探测器报警", w_lost: "传感器停止响应", w_door: "{n}超过 {m} 分钟未关闭", w_night: "{n}在夜间打开",
      s_tell: "通知 <b>{p}</b>", s_valve: "<b>关闭总阀</b>", s_lights: "<b>打开灯光</b>", s_run: "运行 <b>{x}</b>", and: "并",
      ph: "通知到", ev: "提醒内容", e_wet: "漏水", e_smoke: "烟雾", e_carbon_monoxide: "一氧化碳", e_gas: "燃气", e_heat: "高温", e_lost: "传感器没电或离线", e_open: "未关闭", e_night: "夜间打开（23:00 至 7:00）",
      after: "打开时长达到", less: "减少分钟", more: "增加分钟", loud: "静音时也响铃", loud_d: "需在手机应用中允许一次重要提醒",
      act: "同时执行", a_none: "无", a_valve: "关闭总阀", a_lights: "打开灯光", a_run: "运行脚本或场景", pick: "脚本或场景", d_valve: "只会关闭。开水始终由你决定。", d_gas: "检测到燃气时绝不开灯：火花很危险。", d_door: "不会自动关闭，以防下方有人：消息中有按钮。",
      rem: "情况未变时再次提醒", never: "否", every: "每 {n} 分钟", test: "发送测试消息", tested: "已发送。如未收到，请检查 Home Assistant 应用的通知设置。", unsent: "Home Assistant 无法发送：{m}", saved: "已保存", failed: "无法保存。请检查连接，以及配置中是否包含 automations.yaml。",
      no_phones: "未找到安装了 Home Assistant 应用的手机。请安装并登录以接收消息。", admin: "只有 Home Assistant 管理员可以更改此项。", stale: "启用后你的传感器已发生变化。", update: "更新", foot: "这是普通的 Home Assistant 自动化，可在其中查看、编辑或删除。它不能代替报警系统：需要 Home Assistant 和互联网。",
      auto: "{n}：提醒与动作", m_test: "看到这条消息，说明提醒可以送达此手机。",
      m_water: "漏水：{p}", m_smoke: "烟雾：{p}", m_carbon_monoxide: "一氧化碳：{p}", m_gas: "燃气：{p}", m_heat: "温度过高：{p}", m_lost: "{p}：传感器没电或离线", m_lost_b: "恢复之前它不会提醒你。",
      v_closed: "总阀已关闭。", v_closing: "正在关闭总阀…", v_failed: "总阀未能关闭。请立即手动关闭。", v_open: "总阀仍然打开。", m_tip: "请关闭水源并拔掉附近的插头。", m_ran: "“{x}”正在运行。", m_lights: "灯光正在打开。", m_out: "请离开并拨打 {n}。", m_out0: "请离开并求助。",
      m_open: "已 {m} 分钟未关闭。", m_night: "刚刚打开。", m_noclose: "未能关闭，请检查。", b_see: "查看卡片", b_ok: "我来处理", b_false: "误报", b_call: "拨打 {n}", b_valve: "关闭水源", b_retry: "重试", b_close: "关闭", b_10: "10 分钟后", b_60: "1 小时后",
    },
  };

  /* ---------- the automation ---------- */
  const J = JSON.stringify, clean = (s) => String(s ?? "").replace(/[{}%]/g, "").replace(/#/g, "").trim();
  const svc = (action, entity_id) => ({ action, target: { entity_id }, continue_on_error: true });
  const tpl = (value_template) => ({ condition: "template", value_template });
  const wait = (wait_template, seconds) => ({ wait_template, timeout: { seconds }, continue_on_timeout: true });
  const phonesOf = (h) => Object.keys(h.services?.notify || {}).filter((x) => x.startsWith("mobile_app_")).sort();
  const label = (p) => { const s = p.replace("mobile_app_", "").replace(/_/g, " "); return s.charAt(0).toUpperCase() + s.slice(1); };
  /* A call button is written differently on Android. The phone's device has the name its service comes from. */
  const slug = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  const android = (h, p) => { const d = Object.values(h.devices || {}).find((x) => (x.identifiers || []).some((i) => i[0] === "mobile_app") && `mobile_app_${slug(x.name)}` === p); return !!d && d.manufacturer !== "Apple"; };
  const runName = (h, id) => h.states[id]?.attributes?.friendly_name || id;
  /* A short, steady name for a list of entities. */
  const key = (ids) => { let n = 5381; for (const c of [...ids].sort().join()) n = ((n * 33) ^ c.charCodeAt(0)) >>> 0; return n.toString(36); };
  /* What the settings were made from: when it changes, the automation has to be made again. */
  const source = (Sp) => key([J([Sp.ids, Object.values(Sp.bat || {}), Sp.valve || null, Sp.close || null, Sp.src || null])]);

  /* Apple refuses a tag of more than 64 bytes, and with it the whole message, so entity ids stay out of it. */
  const tag = (id) => `wow_${key([id])}`;
  function data(id, o = {}) {
    const d = { tag: tag(id), group: "wow_cards", icon_url: ICON, url: o.path, clickAction: o.path };
    if (o.actions?.length) d.actions = o.actions;
    // Without this, an Android phone that is asleep gets it when it wakes up.
    if (!o.quiet) Object.assign(d, { ttl: 0, priority: "high" });
    if (o.loud) Object.assign(d, { channel: "alarm_stream", push: { sound: { name: "default", critical: 1, volume: 1 } } });
    else if (o.quiet) d.push = { "interruption-level": "passive" };
    return d;
  }

  function automation(h, Sp, set, t, path) {
    const id = autoId(Sp), K = id.toUpperCase(), phones = set.phones.filter((p) => h.services?.notify?.[p]), has = (e) => set.ev.includes(e);
    /* Each phone has a branch of its own, and so does the action: Home Assistant stops a sequence at a
       phone that no longer exists, and that must not silence the others or keep the water running. */
    let to = "";
    const go = (act, say) => {
      const b = [act, ...phones.map((p) => { to = p; return say(); })].filter((x) => x.length);
      return b.length > 1 ? [{ parallel: b.map((sequence) => ({ sequence })) }] : b[0] || [];
    };
    const tell = (title, message, o = {}) => [{ action: `notify.${to}`, data: { title, message, data: data(id, { path, ...o, actions: o.actions?.map((x) => (x.uri?.startsWith("tel:") && android(h, to) ? { ...x, uri: `deep-link://${x.uri}` } : x)), loud: o.loud ?? set.loud }) }, continue_on_error: true }];
    const clear = go([], () => [{ action: `notify.${to}`, data: { message: "clear_notification", data: { tag: tag(id) } }, continue_on_error: true }]);
    const btn = (k, title, x) => ({ action: `${K}_${k}`, title, ...x }), uri = (title, u) => ({ action: "URI", title, uri: u });
    const event = (k) => ({ trigger: "event", id: k, event_type: "mobile_app_notification_action", event_data: { action: `${K}_${k.toUpperCase()}` } });
    const by = (k) => ({ condition: "trigger", id: k });
    const run = set.act === "run" && set.run ? [{ ...svc(`${set.run.split(".")[0]}.turn_on`, set.run) }] : [];
    const base = (triggers, cond, choose, main, vars) => ({
      alias: t("auto", { n: clean(Sp.name) }), description: "WOW Cards", mode: Sp.kind === "custom" ? "queued" : "restart", max_exceeded: "silent",
      variables: { ...vars, wow: { v: 2, ...set, phones, src: source(Sp) } }, triggers, conditions: cond ? [tpl(cond)] : [], actions: [{ choose, default: main }],
    });
    // Until something changes, someone answers or it has been said a hundred times.
    const again = (still, say) => (set.remind ? [{ repeat: { while: [tpl("{{ repeat.index <= 100 }}"), tpl(still)], sequence: [{ delay: { minutes: set.remind } }, tpl(still), ...say()] } }] : []);

    if (Sp.kind === "custom") return { ...base(Sp.triggers, "", [], go([], () => tell(clean(Sp.name), "{{ message | trim }}", { loud: false })), { message: Sp.message }), conditions: Sp.conditions || [] };

    if (Sp.kind === "door") {
      const e = Sp.ids[0], S = J(Sp.open), still = `{{ states('${e}') in ${S} }}`, name = clean(Sp.name);
      const btns = [Sp.close && btn("CLOSE", t("b_close"), { authenticationRequired: true }), btn("L10", t("b_10")), btn("L60", t("b_60"))].filter(Boolean);
      const [a, b] = t("m_open", { m: "\u0000" }).split("\u0000"), msg = `${a}{{ ((now() - states['${e}'].last_changed).total_seconds() / 60) | round(0) | int }}${b}`;
      const say = () => tell(name, msg, { actions: btns }), loop = () => again(still, say), late = (m) => go([], () => [{ delay: { minutes: m } }, tpl(still), ...say(), ...loop()]);
      const triggers = [];
      if (has("open")) triggers.push({ trigger: "state", id: "on", entity_id: e, to: Sp.to, for: { minutes: set.after } });
      if (has("night")) triggers.push({ trigger: "state", id: "night", entity_id: e, to: Sp.to });
      triggers.push({ trigger: "state", id: "off", entity_id: e, to: Sp.closed }, event("l10"), event("l60"));
      if (Sp.close) triggers.push(event("close"));
      const choose = [
        { conditions: [by("off")], sequence: clear },
        { conditions: [by("l10")], sequence: late(10) },
        { conditions: [by("l60")], sequence: late(60) },
        { conditions: [by("night")], sequence: go(run, () => [...tell(name, t("m_night"), { actions: btns }), ...loop()]) },
      ];
      // A relay toggles, so it is only pressed while the sensor says open. Closing starts "off", which ends this run.
      if (Sp.close) choose.push({ conditions: [by("close")], sequence: [tpl(still), svc(Sp.close.action, Sp.close.id), wait(`{{ states('${e}') not in ${S} }}`, Sp.close.wait), tpl(still), ...go([], () => tell(name, t("m_noclose"), { actions: btns }))] });
      const cond = `{{ (trigger.id != 'off' or ${has("night")} or (trigger.from_state is not none and (trigger.to_state.last_changed - trigger.from_state.last_changed).total_seconds() >= ${set.after * 60 - 2})) and (trigger.id != 'night' or now().hour >= 23 or now().hour < 7) and (trigger.id not in ['on', 'night'] or trigger.from_state is not none) }}`;
      return base(triggers, cond, choose, go(run, () => [...say(), ...loop()]), {});
    }

    /* Leaks and detectors: several sensors, told apart by their place. */
    const water = Sp.kind === "water", ids = water ? Sp.ids : Sp.ids.filter((x) => has(Sp.dc[x])), main = water ? has("wet") : ids.length > 0, all = J(ids);
    const on = `${all} | select('is_state', 'on') | list`, still = `{{ (${on}) | count > 0 or (trigger.id == 'on' and not is_state(trigger.entity_id, 'off')) }}`;
    const names = Object.fromEntries(Sp.ids.map((x) => [x, water ? clean(Sp.names[x]) : clean(t(`m_${Sp.dc[x]}`, { p: Sp.names[x] }))]));
    const [pre, post] = water ? t("m_water", { p: "\u0000" }).split("\u0000") : ["", ""];
    const title = `{% set w = (${on}) or ([trigger.entity_id] if trigger.id == 'on' else []) %}{% if w %}${pre}{% for e in w %}{{ names.get(e, e) }}{{ '' if loop.last else '${water ? ", " : " · "}' }}{% endfor %}${post}{% else %}${clean(Sp.name)}{% endif %}`;
    const triggers = [], ok = btn("OK", t(water ? "b_ok" : "b_false"));
    if (main) triggers.push({ trigger: "state", id: "on", entity_id: ids, to: "on" }, { trigger: "state", id: "off", entity_id: ids, to: "off" }, event("ok"));
    if (has("lost")) {
      triggers.push({ trigger: "state", id: "lost", entity_id: Sp.ids, to: "unavailable", for: { minutes: 30 } });
      const num = [], bin = [];
      for (const b of Object.values(Sp.bat || {})) (b.startsWith("binary_sensor.") ? bin : num).push(b);
      if (num.length) triggers.push({ trigger: "numeric_state", id: "lost", entity_id: num, below: Sp.low });
      if (bin.length) triggers.push({ trigger: "state", id: "lost", entity_id: bin, to: "on" });
    }
    const owner = Object.fromEntries(Object.entries(Sp.bat || {}).map(([x, b]) => [b, x])), [la, lb] = t("m_lost", { p: "\u0000" }).split("\u0000"), places = Object.fromEntries(Sp.ids.map((x) => [x, clean(Sp.names[x])]));
    const vars = { names, places, owner };
    const choose = [{ conditions: [by("lost")], sequence: go([], () => tell(`${la}{% set e = owner.get(trigger.entity_id, trigger.entity_id) %}{{ places.get(e, e) }}${lb}`, t("m_lost_b"), { loud: false })) }];
    if (main) choose.push({ conditions: [by("off")], sequence: clear }, { conditions: [by("ok")], sequence: [] });
    // While something is on, a sensor that dries or fades must not interrupt what is running.
    const cond = `{{ trigger.id not in ['off', 'lost'] or (${on}) | count == 0 }}`, extra = run.length ? `${t("m_ran", { x: clean(runName(h, set.run)) })} ` : "";
    if (!main) return base(triggers, cond, choose, [], vars);

    if (!water) {
      const gas = Sp.ids.filter((x) => Sp.dc[x] === "gas"), body = Sp.number ? t("m_out", { n: Sp.number }) : t("m_out0"), actions = [Sp.number && uri(t("b_call", { n: Sp.number }), `tel:${Sp.number}`), ok].filter(Boolean);
      const dark = `{{ ${J(gas)} | select('is_state', 'on') | list | count == 0 }}`, lights = set.act === "lights";
      const say = (x) => tell(title, x + body, { actions });
      const first = () => (lights ? [{ if: [tpl(dark)], then: say(`${t("m_lights")} `), else: say("") }] : say(extra));
      const act = lights ? [{ if: [tpl(dark)], then: [svc("light.turn_on", "all")] }] : run;
      return base(triggers, cond, choose, go(act, () => [...first(), ...again(still, () => say(""))]), vars);
    }
    const V = Sp.valve, see = uri(t("b_see"), path);
    if (!V) { const say = (x) => tell(title, x + t("m_tip"), { actions: [ok] }); return base(triggers, cond, choose, go(run, () => [...say(extra), ...again(still, () => say(""))]), vars); }
    triggers.push(event("valve"));
    const shut = `is_state('${V.id}', '${V.closed}')`, there = `{{ ${shut} or states('${V.id}') in ['unavailable', 'unknown'] }}`, when = (then, els) => ({ if: [tpl(`{{ ${shut} }}`)], then, else: els });
    const state = (x) => [when(tell(title, x + t("v_closed"), { actions: [see, ok] }), tell(title, x + t("v_open"), { actions: [btn("VALVE", t("b_valve")), ok] }))];
    const loop = () => again(still, () => state(""));
    // The message never waits for the valve, and it only says closed when the valve says so.
    const close = go([svc(V.action, V.id)], () => [
      wait(there, 3),
      when(tell(title, t("v_closed"), { actions: [see, ok] }), [
        ...tell(title, t("v_closing"), { actions: [ok] }), wait(there, 30),
        when(tell(title, t("v_closed"), { actions: [see, ok], loud: false, quiet: true }), tell(title, t("v_failed"), { actions: [btn("VALVE", t("b_retry")), ok] })),
      ]),
      ...loop(),
    ]);
    choose.push({ conditions: [by("valve")], sequence: close });
    return base(triggers, cond, choose, set.act === "valve" ? close : go(run, () => [...state(extra), ...loop()]), vars);
  }
  const autoId = (Sp) => Sp.id || `wow_alert_${Sp.key}`;

  /* ---------- the block in the fullscreen view ---------- */
  const CSS = `
div:has(+.alerts)>.panel{min-height:0}
.al{margin-top:12px;color:inherit}.al [hidden]{display:none!important}
.al h2{font-size:17px;font-weight:600;margin:0;flex:1}.al p{margin:8px 0 0;font-size:14.5px;line-height:1.5}.al .say{font-size:17px;line-height:1.45}.al .say b{color:#8cc4ff}.lt .al .say b{color:#0b5cc4}
.al .hd,.al .r{display:flex;align-items:center;gap:14px;min-height:44px}.al .r{padding:12px 0;margin-top:12px;border-top:1px solid color-mix(in srgb,currentColor 14%,transparent);font-size:15px}.al .r+.r{margin-top:0}.al .r>div:first-child{flex:1;min-width:0}.al .r.v{display:block}
.al small{display:block;font-size:13px;line-height:1.4;opacity:.8;margin-top:2px}.al .ch{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.al button{font:inherit;font-size:14.5px;font-weight:600;color:inherit;border:0;cursor:pointer;min-height:44px;padding:0 16px;border-radius:99px;background:color-mix(in srgb,currentColor 11%,transparent)}.al button:disabled{opacity:.5;cursor:default}
.al button:focus-visible,.al select:focus-visible{outline:3px solid #3898ff;outline-offset:2px}.al .ch [aria-pressed=true],.al .go{background:#3898ff;color:#06121f}.al .go{width:100%;margin-top:4px;border-radius:14px}
.al .sw{position:relative;flex:none;width:56px;height:34px;min-height:34px;padding:0}.al .sw::before{content:"";position:absolute;inset:-5px}.al .sw::after{content:"";position:absolute;left:4px;top:4px;width:26px;height:26px;border-radius:50%;background:#fff;box-shadow:0 1px 3px #0006;transition:transform .2s}.al .sw[aria-checked=true]{background:#16a34a}.al .sw[aria-checked=true]::after{transform:translateX(22px)}
.al .n{display:flex;align-items:center;gap:4px;flex:none}.al .n button{width:44px;padding:0;font-size:20px}.al output{min-width:66px;text-align:center;font-weight:600;font-variant-numeric:tabular-nums}
.al select{font:inherit;font-size:16px;width:100%;min-height:46px;margin-top:10px;padding:0 12px;border-radius:12px;color:inherit;background:color-mix(in srgb,currentColor 9%,transparent);border:1px solid color-mix(in srgb,currentColor 25%,transparent)}.al option{color:#111;background:#fff}
@media(prefers-reduced-motion:reduce){.al .sw::after{transition:none}}`;
  const el = (tag, cls, kids, at) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const k in at || {}) e.setAttribute(k, at[k]); for (const x of [].concat(kids ?? [])) if (x != null && x !== false) e.append(x); return e; };
  const rich = (s) => s.split(/(<b>.*?<\/b>)/).map((x) => { const m = x.match(/^<b>(.*)<\/b>$/); return m ? el("b", "", m[1]) : x; });
  const EV = { water: () => ["wet", "lost"], safety: (Sp) => [...new Set(Sp.ids.map((x) => Sp.dc[x]))].concat("lost"), door: () => ["open", "night"], custom: () => [] };
  const ACT = { water: (Sp) => ["none", ...(Sp.valve ? ["valve"] : []), "run"], safety: () => ["none", "lights", "run"], door: () => ["none", "run"], custom: () => [] };
  const REMIND = [0, 2, 5, 30];

  async function refused(h, since) {
    try {
      const l = await h.callWS({ type: "system_log/list" });
      const e = l.find((x) => /mobile_app/.test(`${x.name} ${x.source?.[0]}`) && x.timestamp >= since);
      return e ? [].concat(e.message).at(-1) : "";
    } catch (e) { return ""; }
  }

  async function mount(host, card) {
    const Sp0 = card._alertSpec();
    if (!Sp0) return;
    const h = () => card._hass, lg = () => card._tl || card._lg, t = (k, v) => WI.t(I18N, lg(), k, v), id = autoId(Sp0), path = `config/automation/config/${id}`, phones = phonesOf(h()), kind = Sp0.kind;
    const live = () => Object.values(h().states).find((s) => s.entity_id.startsWith("automation.") && s.attributes.id === id);
    const box = el("div", "card al"), style = el("style", "", CSS);
    host.replaceChildren(style, box);
    const head = (x) => el("div", "hd", [el("h2", "", t("title"), { id: "al-t" }), x]);
    if (!h().user?.is_admin) return void box.append(head(), el("p", "", t("admin")));
    const events = EV[kind](Sp0), acts = ACT[kind](Sp0);
    const fresh = () => ({ phones: [...phones], ev: events.filter((x) => x !== "night"), act: "none", run: "", loud: kind === "water" || kind === "safety", remind: { water: 5, safety: 2, door: 30 }[kind] || 0, after: Sp0.after || 10 });
    let set = fresh(), on = false, exists = false, src = null, ver = 0;
    if (live()) {
      try {
        const c = await h().callApi("GET", path), w = c?.variables?.wow;
        exists = true; on = live().state !== "off"; src = w ? w.src : null; ver = w?.v || 0;
        const before = [...new Set(J(c?.actions || []).match(/mobile_app_\w+/g))];
        for (const k of Object.keys(set)) if (w && w[k] !== undefined) set[k] = w[k];
        if (!w) set.phones = before;
      } catch (e) { /* removed meanwhile, or written in YAML: it starts again */ }
    }
    if (!acts.includes(set.act)) set.act = "none";
    // Made by 1.7.0-beta.8, whose tags could be too long for Apple: made again as it is.
    const old = exists && on && src !== null && ver < 2;
    let good = JSON.stringify([set, on, exists, src]), timer = 0, busy = Promise.resolve();
    const status = el("p", "", "", { role: "status" });
    const make = () => automation(h(), card._alertSpec() || Sp0, set, t, location.pathname);
    const save = (note = t("saved")) => {
      clearTimeout(timer);
      // One at a time and in order: the last choice is the one that stays.
      busy = busy.then(async () => {
        try {
          if (on) {
            const a = make();
            await h().callApi("POST", path, a);
            exists = true; src = a.variables.wow.src;
            const s = live();
            if (s?.state === "off") await h().callService("automation", "turn_on", { entity_id: s.entity_id });
          } else if (exists) {
            const s = live();
            if (s) await h().callService("automation", "turn_off", { entity_id: s.entity_id }); else { await h().callApi("DELETE", path); exists = false; }
          }
          good = JSON.stringify([set, on, exists, src]);
          if (box.querySelector("#al-up")) draw();
          status.textContent = note;
        } catch (e) { [set, on, exists, src] = JSON.parse(good); draw(); status.textContent = t("failed"); }
      });
    };
    const change = (f, now) => { f(); status.textContent = ""; draw(); clearTimeout(timer); if (now) save(); else timer = setTimeout(save, 600); };
    const list = (l) => (l.length > 1 ? l.slice(0, -1).join(", ") + t("and") + l.at(-1) : l[0]);
    const say = () => {
      const m = { n: Sp0.name, m: set.after }, first = kind === "door" ? (set.ev.includes("open") ? "w_door" : set.ev.includes("night") ? "w_night" : "") : set.ev.some((x) => x !== "lost") ? `w_${kind}` : set.ev.includes("lost") ? "w_lost" : "";
      const p = set.phones.filter((x) => phones.includes(x)).map(label), w = [];
      if (p.length) w.push(t("s_tell", { p: list(p) }));
      if (first !== "w_lost" && set.act !== "none" && (set.act !== "run" || set.run)) w.push(t(`s_${set.act}`, { x: runName(h(), set.run) }));
      return first && w.length ? rich(t("say", { w: t(first, m), x: w.join(t("and")) })) : t("say_none");
    };
    const sw = (k, v, by, f) => { const b = el("button", "sw", "", { role: "switch", id: `al-${k}`, "aria-checked": String(!!v), "aria-labelledby": by }); b.addEventListener("click", f); return b; };
    const chips = (k, name, items, is, f, sub) => el("div", "r v", [el("div", "", [name, sub ? el("small", "", sub) : null], { id: `al-l-${k}` }), el("div", "ch", items.map(([v, l]) => { const b = el("button", "", l, { id: `al-${k}-${v}`, "aria-pressed": String(!!is(v)) }); b.addEventListener("click", () => f(v)); return b; }), { role: "group", "aria-labelledby": `al-l-${k}` })]);
    const flip = (k, v) => change(() => { set[k] = set[k].includes(v) ? set[k].filter((x) => x !== v) : [...set[k], v]; });
    function draw() {
      const at = box.getRootNode().activeElement?.id, kids = [head(sw("on", on, "al-t", () => change(() => { on = !on; }, true)))];
      if (!on) kids.push(el("p", "", Sp0.intro || t("intro")));
      if (!phones.length) kids.push(el("p", "", t("no_phones")));
      if (on) {
        if (kind !== "custom") kids.push(el("p", "say", say(), { "aria-live": "polite" })); else kids.push(el("p", "", Sp0.intro));
        if (src !== null && src !== source(card._alertSpec() || Sp0)) { const b = el("button", "", t("update"), { id: "al-up" }); b.addEventListener("click", () => change(() => {}, true)); kids.push(el("div", "r", [el("div", "", t("stale")), b])); }
        if (phones.length) kids.push(chips("ph", t("ph"), phones.map((p) => [p, label(p)]), (p) => set.phones.includes(p), (p) => flip("phones", p)));
        if (events.length) kids.push(chips("ev", t("ev"), events.map((e) => [e, t(`e_${e}`)]), (e) => set.ev.includes(e), (e) => flip("ev", e)));
        if (kind === "door" && set.ev.includes("open")) {
          const step = (d) => { const s = set.after + (d > 0 ? (set.after >= 5 ? 5 : 1) : set.after > 5 ? -5 : -1); change(() => { set.after = Math.min(240, Math.max(1, s)); }); }, b = (k, x, d) => { const e = el("button", "", x, { id: `al-${k}`, "aria-label": t(k) }); e.addEventListener("click", () => step(d)); return e; };
          kids.push(el("div", "r", [el("div", "", t("after")), el("div", "n", [b("less", "−", -1), el("output", "", `${set.after} min`), b("more", "+", 1)])]));
        }
        if (kind !== "custom") {
          if (phones.length) kids.push(el("div", "r", [el("div", "", [t("loud"), el("small", "", t("loud_d"))], { id: "al-l-loud" }), sw("loud", set.loud, "al-l-loud", () => change(() => { set.loud = !set.loud; }))]));
          const hint = kind === "water" ? (Sp0.valve ? t("d_valve") : "") : kind === "safety" ? (events.includes("gas") ? t("d_gas") : "") : Sp0.close ? t("d_door") : "";
          const row = chips("act", t("act"), acts.map((a) => [a, t(`a_${a}`)]), (a) => set.act === a, (a) => change(() => { set.act = a; }), hint);
          if (set.act === "run") {
            const s = el("select", "", [el("option", "", t("pick"), { value: "" }), ...Object.keys(h().states).filter((x) => /^(script|scene)\./.test(x)).map((x) => [x, runName(h(), x)]).sort((a, b) => a[1].localeCompare(b[1])).map(([v, l]) => el("option", "", l, { value: v }))], { id: "al-run", "aria-label": t("pick") });
            s.value = set.run; s.addEventListener("change", () => change(() => { set.run = s.value; })); row.append(s);
          }
          kids.push(row);
          if (phones.length) kids.push(chips("rem", t("rem"), REMIND.map((x) => [x, x ? t("every", { n: x }) : t("never")]), (x) => set.remind === x, (x) => change(() => { set.remind = x; })));
        }
        if (phones.length) {
          const b = el("button", "go", t("test"), { id: "al-test" });
          b.disabled = !set.phones.some((p) => phones.includes(p));
          b.addEventListener("click", async () => {
            b.disabled = true;
            const at = Date.now() / 1000 - 1, r = await Promise.allSettled(set.phones.filter((p) => phones.includes(p)).map((p) => h().callService("notify", p, { title: Sp0.name, message: t("m_test"), data: data(`${id}_test`, { path: location.pathname, loud: set.loud && kind !== "custom" }) })));
            let bad = r.find((x) => x.status === "rejected")?.reason;
            bad = bad && (bad.message || bad.body?.message || "?");
            // Home Assistant takes the message as sent even if Apple or Google refuse it: only its log says so.
            for (let i = 0; i < 4 && !bad; i++) { await new Promise((ok) => setTimeout(ok, 1000)); bad = await refused(h(), at); }
            b.disabled = false; status.textContent = bad ? t("unsent", { m: bad }) : t("tested");
          });
          kids.push(b);
        }
      }
      kids.push(status);
      if (on) kids.push(el("small", "", t("foot")));
      box.replaceChildren(...kids);
      if (at) [...box.querySelectorAll("[id]")].find((x) => x.id === at)?.focus({ preventScroll: true });
    }
    draw();
    if (old) save("");
  }

  globalThis.__wowAlerts = { v: 1, mount, key, automation: (card, set) => automation(card._hass, card._alertSpec(), set, (k, v) => WI.t(I18N, card._tl || card._lg, k, v), "/lovelace/0") };
}
