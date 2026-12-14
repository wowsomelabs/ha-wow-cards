/*
 * Mapa de la colección: qué archivo define cada tarjeta y qué necesita antes.
 *
 * - file:  archivo en src/cards/
 * - tags:  elementos que el panel puede pedir (tarjetas y sus partes internas)
 * - deps:  archivos que deben cargarse ANTES. Hoy: energy aporta el tema claro, el
 *          formato por dispositivo y el editor a climate/weather, y la pantalla
 *          completa a consumption; radar toma prestadas las vistas de door y light;
 *          el migrador necesita todas. Con el núcleo wow-core, la mayoría desaparecen.
 * - cards: entradas del selector de tarjetas de Home Assistant (se muestran aunque
 *          el archivo aún no se haya cargado; al cargarse, el propio archivo las
 *          actualiza, por ejemplo con la descripción traducida).
 *
 * Al añadir una tarjeta nueva: añádela aquí, y el build, el cargador y las
 * pruebas la recogen solos.
 */
export const CARDS = [
  {
    id: "energy",
    file: "energy-wow-card.js",
    tags: ["energy-wow-card", "battery-wow-card", "energy-flow-wow-card", "battery-health-wow-card", "energy-wow-dialog", "energy-wow-editor"],
    deps: [],
    cards: [
      { type: "energy-wow-card", name: "Energy WOW Card", description: "Potencia viva con brillo, partículas y gráfico de 24 h. Al tocar: historial a pantalla completa." },
      { type: "battery-wow-card", name: "Battery WOW Card", description: "Batería con nivel líquido animado, estado y autonomía. Al tocar: historial a pantalla completa." },
      { type: "energy-flow-wow-card", name: "Energy Flow WOW Card", description: "Río de energía: de dónde viene y adónde va, cuánto pagas y cuánto ahorras." },
      { type: "battery-health-wow-card", name: "Battery Health WOW Card", description: "Salud de la batería: SOH, ciclos, equilibrio de celdas, temperaturas y corriente, con avisos." },
    ],
  },
  {
    id: "consumption",
    file: "consumption-wow-card.js",
    tags: ["consumption-wow-card", "consumption-wow-editor"],
    deps: ["energy"],
    cards: [{ type: "consumption-wow-card", name: "Consumption WOW Card", description: "Quién está gastando ahora: aparatos ordenados en vivo, reparto del total, cuánto lleva encendido cada uno, lo de hoy y lo que cuesta." }],
  },
  {
    id: "climate",
    file: "climate-wow-card.js",
    tags: ["climate-wow-card", "climate-wow-dialog", "climate-wow-editor"],
    deps: ["energy"],
    cards: [{ type: "climate-wow-card", name: "Climate WOW Card", description: "Termostato y agua caliente con dial, modos y historial a pantalla completa." }],
  },
  {
    id: "weather",
    file: "weather-wow-card.js",
    tags: ["weather-wow-card", "weather-wow-card-editor", "weather-wow-dialog"],
    deps: ["energy"],
    cards: [{ type: "weather-wow-card", name: "Weather WOW Card", description: "Tiempo animado con escena viva. Diseño automático o de 2, 3 o 4 filas por dispositivo, y pantalla completa con 9 paneles." }],
  },
  {
    id: "temperature",
    file: "temperature-wow-card.js",
    tags: ["temperature-wow-card", "temperature-wow-dialog", "temperature-wow-editor"],
    deps: [],
    cards: [{ type: "temperature-wow-card", name: "Temperature WOW Card", description: "Sensor de temperatura con color por grados, tendencia, mínima y máxima del día e historial a pantalla completa." }],
  },
  {
    id: "light",
    file: "light-wow-card.js",
    tags: ["light-wow-card", "light-wow-dialog", "light-wow-editor", "scene-wow-card", "scene-wow-editor"],
    deps: [],
    cards: [
      { type: "light-wow-card", name: "Light WOW Card", description: "Luces que se encienden de verdad en el dibujo, con su color y su brillo. Desliza de lado para regular y mantén pulsado para color y escenas." },
      { type: "scene-wow-card", name: "Scene WOW Card", description: "Escenas con los colores de sus luces: se encienden en cascada al tocarla y la tarjeta sabe si sigue puesta. Con varias, selector de ambientes de la habitación." },
    ],
  },
  {
    id: "cover",
    file: "cover-wow-card.js",
    tags: ["cover-wow-card", "cover-wow-dialog", "cover-wow-editor", "cover-wow-group-card", "cover-wow-group-editor"],
    deps: [],
    cards: [
      { type: "cover-wow-card", name: "Cover WOW Card", description: "Persianas, estores, venecianas, cortinas y toldos: arrastra en el dibujo y la ventana viaja a su velocidad real." },
      { type: "cover-wow-group-card", name: "Cover WOW Group", description: "Todas las persianas, estores o cortinas de una habitación en una fachada. Con «Juntas», arrastras una y se mueven todas." },
    ],
  },
  {
    id: "door",
    file: "door-wow-card.js",
    tags: ["door-wow-card", "door-wow-dialog", "door-wow-editor"],
    deps: [],
    cards: [{ type: "door-wow-card", name: "Door WOW Card", description: "Puertas, portones y barreras que se abren de verdad en el dibujo, con aviso si se quedan abiertas e historial." }],
  },
  {
    id: "alarm",
    file: "alarm-wow-card.js",
    tags: ["alarm-wow-card", "alarm-wow-dialog", "alarm-wow-editor"],
    deps: [],
    cards: [{ type: "alarm-wow-card", name: "Alarm WOW Card", description: "Alarma con cuenta atrás en el escudo, todas las áreas en una tarjeta y teclado solo cuando hace falta. Compacta, baja, mediana y completa." }],
  },
  {
    id: "control",
    file: "control-wow-card.js",
    tags: ["control-wow-card", "control-wow-dialog", "control-wow-editor", "control-wow-button", "control-wow-button-editor"],
    deps: [],
    cards: [
      { type: "control-wow-card", name: "Control WOW Card", description: "Interruptores, botones, scripts y temporizadores que se vacían en directo hasta llegar a cero." },
      { type: "control-wow-button", name: "Control WOW Button", description: "Un interruptor, botón, script o temporizador a tamaño completo: botón grande, fila o ancho." },
    ],
  },
  {
    id: "person",
    file: "person-wow-card.js",
    tags: ["person-wow-card", "person-wow-dialog", "person-wow-editor"],
    deps: [],
    cards: [{ type: "person-wow-card", name: "Person WOW Card", description: "Quién está en casa de un vistazo: un anillo que se cierra al llegar y se abre con la distancia, con el día de cada persona." }],
  },
  {
    id: "radar",
    file: "radar-wow-card.js",
    tags: ["radar-wow-card", "radar-wow-dialog", "radar-wow-editor"],
    // Al tocar una puerta o una luz abre la pantalla completa de Door WOW o Light WOW,
    // solo si ya están cargadas (customElements.get). Las traemos con ella.
    deps: ["door", "light"],
    cards: [{ type: "radar-wow-card", name: "Radar WOW Card", description: "Lo que está pasando ahora en casa: puertas y ventanas abiertas, presencia, fugas o luces encendidas, en una lista viva." }],
  },
  {
    id: "migrator",
    file: "wow-migrator-card.js",
    tags: ["wow-migrator-card", "wow-migrator-editor"],
    // Necesita TODAS las tarjetas definidas: si no, las marca como «falta instalar».
    // Es una herramienta de uso puntual, así que el peso extra no importa.
    deps: ["energy", "consumption", "climate", "weather", "temperature", "light", "cover", "door", "alarm", "control", "person", "radar"],
    cards: [{ type: "wow-migrator-card", name: "WOW Migrator", description: "Cambia las tarjetas de tus paneles por tarjetas WOW, con vista previa, copia y deshacer.", preview: false }],
  },
];
