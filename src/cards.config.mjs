/*
 * Collection manifest: which file defines each card and what it must load first.
 *
 * - file:  source file in src/cards/
 * - tags:  custom elements a dashboard may request (cards and their internal parts)
 * - deps:  chunks that must be loaded BEFORE this one. "core" (wow-core.js) holds the
 *          shared translation helpers and defines no card; "tariff" (wow-tariff.js) the
 *          electricity price by the hour, for the energy cards and the settings; "cost" (wow-cost.js)
 *          what a device used and cost by tariff period; "layout"
 *          (wow-layout.js) the row, compact, medium, wide and full formats; "sheet"
 *          (wow-sheet.js) the fullscreen view the newer cards open on a tap; "view"
 *          (wow-view.js) what every fullscreen view shares: history in pieces with its
 *          progress, the gear and the controls; "device" (wow-device.js) a format per
 *          device, for every card with several; "bms"
 *          (wow-bms.js) which sensor of a battery goes to which Battery Health field. Besides
 *          that, energy provides
 *          the fullscreen view to consumption; radar reuses the door and light
 *          dialogs; the migrator needs all of them. Most of these go away once a
 *          shared wow-core module exists.
 * - cards: entries for the Home Assistant card picker. They are listed before the
 *          file is loaded; once loaded, the file re-registers them (for example
 *          with a translated description).
 *
 * New cards only need to be added here; the build, the loader and the tests
 * pick them up automatically.
 */
export const CARDS = [
  {
    id: "core",
    file: "wow-core.js",
    tags: [],
    deps: [],
    cards: [],
  },
  {
    id: "tariff",
    file: "wow-tariff.js",
    tags: [],
    deps: ["core"],
    cards: [],
  },
  {
    id: "cost",
    file: "wow-cost.js",
    tags: [],
    deps: ["tariff", "view", "core"],
    cards: [],
  },
  {
    id: "plan",
    file: "wow-plan.js",
    tags: [],
    deps: [],
    cards: [],
  },
  {
    id: "layout",
    file: "wow-layout.js",
    tags: [],
    deps: ["device", "core"],
    cards: [],
  },
  {
    // Loaded by the fullscreen views that offer it, when they open.
    id: "alerts",
    file: "wow-alerts.js",
    cards: [],
    deps: ["core"],
    tags: [],
  },
  {
    id: "sheet",
    file: "wow-sheet.js",
    tags: ["wow-sheet"],
    deps: ["view", "core"],
    cards: [],
  },
  {
    id: "view",
    file: "wow-view.js",
    tags: [],
    deps: ["core"],
    cards: [],
  },
  {
    id: "device",
    file: "wow-device.js",
    tags: [],
    deps: ["core"],
    cards: [],
  },
  {
    id: "bms",
    file: "wow-bms.js",
    tags: [],
    deps: ["core"],
    cards: [],
  },
  {
    id: "energy",
    file: "energy-wow-card.js",
    tags: ["energy-wow-card", "battery-wow-card", "energy-flow-wow-card", "battery-health-wow-card", "energy-wow-dialog", "energy-wow-editor"],
    deps: ["bms", "tariff", "view", "device", "core"],
    cards: [
      { type: "energy-wow-card", name: "Energy WOW Card", description: "Live power with glow, particles and a 24 h chart. Tap for fullscreen history." },
      { type: "battery-wow-card", name: "Battery WOW Card", description: "Battery with an animated liquid level, status and estimated runtime. Tap for fullscreen history." },
      { type: "energy-flow-wow-card", name: "Energy Flow WOW Card", description: "Energy flow: where power comes from, where it goes, what it costs and what it saves." },
      { type: "battery-health-wow-card", name: "Battery Health WOW Card", description: "Battery health: SOH, cycles, cell balance, temperatures and current, with warnings." },
    ],
  },
  {
    id: "consumption",
    file: "consumption-wow-card.js",
    tags: ["consumption-wow-card", "consumption-wow-editor"],
    deps: ["energy", "tariff", "core"],
    cards: [{ type: "consumption-wow-card", name: "Consumption WOW Card", description: "What is using power right now: devices ranked live, share of the total, runtime, today's usage and cost." }],
  },
  {
    id: "climate",
    file: "climate-wow-card.js",
    tags: ["climate-wow-card", "climate-wow-dialog", "climate-wow-editor"],
    deps: ["view", "cost", "core"],
    cards: [{ type: "climate-wow-card", name: "Climate WOW Card", description: "Thermostat and hot water with a dial, modes and fullscreen history." }],
  },
  {
    id: "weather",
    file: "weather-wow-card.js",
    tags: ["weather-wow-card", "weather-wow-card-editor", "weather-wow-dialog"],
    deps: ["view", "core"],
    cards: [{ type: "weather-wow-card", name: "Weather WOW Card", description: "Animated weather with a live scene. Automatic or 2, 3 or 4-row layouts per device, and a fullscreen view with 9 panels." }],
  },
  {
    id: "temperature",
    file: "temperature-wow-card.js",
    tags: ["temperature-wow-card", "temperature-wow-dialog", "temperature-wow-editor"],
    deps: ["view", "device", "core"],
    cards: [{ type: "temperature-wow-card", name: "Temperature WOW Card", description: "Temperature sensor coloured by degree, with trend, daily min/max and fullscreen history." }],
  },
  {
    id: "light",
    file: "light-wow-card.js",
    tags: ["light-wow-card", "light-wow-dialog", "light-wow-editor", "scene-wow-card", "scene-wow-editor"],
    deps: ["view", "core"],
    cards: [
      { type: "light-wow-card", name: "Light WOW Card", description: "Lights that glow in the illustration with their real colour and brightness. Swipe to dim, long-press for colour and scenes." },
      { type: "scene-wow-card", name: "Scene WOW Card", description: "Scenes shown in the colours of their lights, which cascade on when tapped; the card knows whether the scene is still active. With several, a room mood selector." },
    ],
  },
  {
    id: "cover",
    file: "cover-wow-card.js",
    tags: ["cover-wow-card", "cover-wow-dialog", "cover-wow-editor", "cover-wow-group-card", "cover-wow-group-editor"],
    deps: ["view", "device", "core"],
    cards: [
      { type: "cover-wow-card", name: "Cover WOW Card", description: "Roller shutters, blinds, venetians, curtains and awnings: drag the illustration and it moves at its real speed." },
      { type: "cover-wow-group-card", name: "Cover WOW Group", description: "Every shutter, blind or curtain in a room on one facade. In linked mode, dragging one moves them all." },
    ],
  },
  {
    id: "door",
    file: "door-wow-card.js",
    tags: ["door-wow-card", "door-wow-dialog", "door-wow-editor"],
    deps: ["view", "device", "core"],
    cards: [{ type: "door-wow-card", name: "Door WOW Card", description: "Doors, gates and barriers that open in the illustration, with left-open warnings and history." }],
  },
  {
    id: "alarm",
    file: "alarm-wow-card.js",
    tags: ["alarm-wow-card", "alarm-wow-dialog", "alarm-wow-editor"],
    deps: ["device", "sheet", "core"],
    cards: [{ type: "alarm-wow-card", name: "Alarm WOW Card", description: "Alarm panel with a countdown on the shield, every area in one card and a keypad only when needed. Compact, low, medium and full sizes." }],
  },
  {
    id: "control",
    file: "control-wow-card.js",
    tags: ["control-wow-card", "control-wow-dialog", "control-wow-editor", "control-wow-button", "control-wow-button-editor"],
    deps: ["view", "device", "core"],
    cards: [
      { type: "control-wow-card", name: "Control WOW Card", description: "Switches, buttons, scripts and timers that drain live down to zero." },
      { type: "control-wow-button", name: "Control WOW Button", description: "A single switch, button, script or timer at full size: large button, row or wide." },
    ],
  },
  {
    id: "person",
    file: "person-wow-card.js",
    tags: ["person-wow-card", "person-wow-dialog", "person-wow-editor"],
    deps: ["view", "device", "core"],
    cards: [{ type: "person-wow-card", name: "Person WOW Card", description: "Who is home at a glance: a ring that closes on arrival and opens with distance, plus each person's day." }],
  },
  {
    id: "radar",
    file: "radar-wow-card.js",
    tags: ["radar-wow-card", "radar-wow-dialog", "radar-wow-editor"],
    // Tapping a door or light opens the Door WOW or Light WOW dialog, but only if
    // that element is already defined (customElements.get), so both are preloaded.
    deps: ["door", "light", "view", "core"],
    cards: [{ type: "radar-wow-card", name: "Radar WOW Card", description: "What is happening at home right now: open doors and windows, presence, leaks or lights on, in a live list." }],
  },
  {
    id: "settings",
    file: "wow-settings-card.js",
    tags: ["wow-settings-card"],
    deps: ["tariff", "core"],
    cards: [{ type: "wow-settings-card", name: "WOW Cards settings", description: "Settings for every WOW card: for the whole home and for this device.", preview: false }],
  },
  {
    id: "migrator",
    file: "wow-migrator-card.js",
    tags: ["wow-migrator-card", "wow-migrator-editor"],
    // Requires every card to be defined; otherwise it reports them as not installed.
    // It is a one-off tool, so the extra download size is acceptable.
    deps: ["energy", "consumption", "climate", "weather", "temperature", "light", "cover", "door", "alarm", "control", "person", "radar", "safety", "water", "meter", "appliance", "air", "tank", "room", "ev", "badge", "bms", "sheet", "core"],
    cards: [{ type: "wow-migrator-card", name: "WOW Migrator", description: "Replace dashboard cards with WOW cards, with preview, backup and undo.", preview: false }],
  },
  {
    id: "safety",
    file: "safety-wow-card.js",
    tags: ["safety-wow-card", "safety-wow-editor"],
    deps: ["layout", "sheet", "core"],
    cards: [{ type: "safety-wow-card", name: "Safety WOW Card", description: "Smoke, CO and gas detectors: all calm at a glance and, when one goes off, what, where and a call in one tap." }],
  },
  {
    id: "water",
    file: "water-wow-card.js",
    tags: ["water-wow-card", "water-wow-editor"],
    deps: ["layout", "sheet", "core"],
    cards: [{ type: "water-wow-card", name: "Water WOW Card", description: "Leak sensors and the main valve: all dry at a glance and, on a leak, where and closing the water in one tap." }],
  },
  {
    id: "meter",
    file: "meter-wow-card.js",
    tags: ["meter-wow-card", "meter-wow-editor"],
    deps: ["layout", "sheet", "core"],
    cards: [{ type: "meter-wow-card", name: "Meter WOW Card", description: "Water and gas meters: water running at the real flow, today's litres and cost, and a warning when it ran all night." }],
  },
  {
    id: "appliance",
    file: "appliance-wow-card.js",
    tags: ["appliance-wow-card", "appliance-wow-editor"],
    deps: ["layout", "sheet", "tariff", "cost", "core"],
    cards: [{ type: "appliance-wow-card", name: "Appliance WOW Card", description: "Washing machine, dryer, dishwasher or oven: how long is left, what it costs, and a nudge when the laundry is still inside. With a smart plug or its own integration." }],
  },
  {
    id: "air",
    file: "air-wow-card.js",
    tags: ["air-wow-card", "air-wow-editor"],
    deps: ["layout", "sheet", "core"],
    cards: [{ type: "air-wow-card", name: "Air WOW Card", description: "Air quality: CO₂, particles and more, a room that breathes, and when to air it and for how long." }],
  },
  {
    id: "tank",
    file: "tank-wow-card.js",
    tags: ["tank-wow-card", "tank-wow-editor"],
    deps: ["layout", "sheet", "core"],
    cards: [{ type: "tank-wow-card", name: "Tank WOW Card", description: "Tanks of water, rainwater, heating oil, gas or pellets and pools: the level as a liquid, the days left, refills and rain, and when to order." }],
  },
  {
    id: "room",
    file: "room-wow-card.js",
    tags: ["room-wow-card"],
    deps: ["layout", "sheet", "cost", "core"],
    cards: [{ type: "room-wow-card", name: "Room WOW Card", description: "A whole room in one card: its lights, presence, windows, climate and power, drawn alive, and a word only when something is off." }],
  },
  {
    id: "ev",
    file: "ev-wow-card.js",
    tags: ["ev-wow-card", "ev-wow-editor"],
    deps: ["layout", "sheet", "core", "tariff"],
    cards: [{ type: "ev-wow-card", name: "EV WOW Card", description: "Your electric car alive: its battery level, energy flowing in from the sun or the grid, when it will be full and what it costs, and every charge in detail." }],
  },
  {
    id: "badge",
    file: "wow-badge.js",
    tags: ["wow-badge", "wow-badge-editor"],
    deps: ["core", "cost", "sheet"],
    cards: [],
    // badges: entries for Home Assistant's badge picker (window.customBadges), for views and headings
    badges: [{ type: "wow-badge", name: "WOW Badge", description: "A badge that draws what it shows: a battery that fills, a thermometer in its colour, power that flows, with the last 24 hours behind." }],
  },
  {
    id: "fridge",
    file: "fridge-wow-card.js",
    tags: ["fridge-wow-card", "fridge-wow-editor"],
    deps: ["layout", "sheet", "cost", "core", "tariff"],
    cards: [{ type: "fridge-wow-card", name: "Fridge WOW Card", description: "Your fridge drawn as the one at home: it opens when you open it, warns if the door is left open, and shows its temperatures, modes and energy." }],
  },
  {
    id: "vacuum",
    file: "vacuum-wow-card.js",
    tags: ["vacuum-wow-card", "vacuum-wow-editor"],
    deps: ["layout", "sheet", "cost", "plan", "core", "tariff"],
    cards: [{ type: "vacuum-wow-card", name: "Vacuum WOW Card", description: "Your home in 3D with the robot going round it: the floor gets clean as it passes, you touch the rooms to clean, and it says what to do when it stops." }],
  },
];
