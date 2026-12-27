<p align="center">
  <img src="docs/images/hero.gif" alt="WOW Cards for Home Assistant" width="100%">
</p>

<h1 align="center">WOW Cards for Home Assistant</h1>

<p align="center">
  29 animated dashboard cards, and badges, that react to what your home is doing.<br>
  Rooms · Energy · Battery · Electric car · Weather · Climate · Temperature · Lights · Scenes · Covers · Doors · Alarm · People · Controls · Radar · Smoke &amp; gas · Leaks · Water &amp; gas meters · Appliances · Fridge · Robot vacuum · Air quality · Tanks
</p>

<p align="center">
  <a href="https://my.home-assistant.io/redirect/hacs_repository/?owner=wowsomelabs&repository=ha-wow-cards&category=plugin"><img src="https://img.shields.io/badge/Home%20Assistant-Marketplace-41BDF5.svg?style=for-the-badge" alt="Marketplace"></a>
  <a href="https://github.com/wowsomelabs/ha-wow-cards/releases"><img src="https://img.shields.io/github/v/release/wowsomelabs/ha-wow-cards?include_prereleases&style=for-the-badge" alt="Release"></a>
  <a href="https://github.com/wowsomelabs/ha-wow-cards/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/wowsomelabs/ha-wow-cards/ci.yml?branch=main&style=for-the-badge&label=tests" alt="Tests"></a>
  <a href="https://scorecard.dev/viewer/?uri=github.com/wowsomelabs/ha-wow-cards"><img src="https://img.shields.io/ossf-scorecard/github.com/wowsomelabs/ha-wow-cards?style=for-the-badge&label=security" alt="OpenSSF Scorecard"></a>
  <a href="https://www.bestpractices.dev/projects/18266"><img src="https://img.shields.io/cii/level/18266?style=for-the-badge&label=openssf%20best%20practices" alt="OpenSSF Best Practices"></a>
</p>

---

## Why WOW Cards

- **Alive, not static.** Glow, particles, liquids and drawings follow the real value: the blind on the card moves at the real blind's speed, the lamp shines with the bulb's real colour.
- **Tap for the full story.** Cards open a fullscreen view with history (hours to weeks), a plain-language summary and touch-friendly charts. Long histories load day by day with a progress bar, and the gear on top opens Home Assistant's own dialog.
- **A format for each device.** Every card with several formats lets you pick one for the phone, another for the tablet and another for the desktop, on the same dashboard.
- **Visual editor for everything.** *Edit dashboard → Add card → search "WOW"*. YAML works too.
- **Only what you use is downloaded.** One tiny loader (≈1.5 KB) knows every card; each dashboard downloads only the cards it shows.
- **Go back in time.** In the fullscreen view of the car and the alarm, press play, move the slider or put a finger on a chart: the drawing on top lives that moment again, then returns to now.
- **It tells you, and it acts.** The water, smoke, door and vacuum cards send a message to your phone when it matters, with buttons to act on it, and a leak can close the main valve. See [Alerts and actions](#alerts-and-actions).
- **Light on your tablet.** Animations pause off-screen and respect *reduce motion*. Every release is measured for CPU use at rest (see [Quality](#quality-you-can-check)).
- **Light and dark themes**, following Home Assistant.

<p align="center">
  <img src="docs/images/wave.gif" alt="Arming the alarm sends a wave of light that seals every card; the open garage gets an amber warning" width="100%"><br>
  <em>Arm the alarm and the whole home is sealed. What you left open says so.</em>
</p>

> **Language:** every card speaks English, Spanish and Catalan (Radar and Consumption also German, Dutch and Simplified Chinese). Cards follow your Home Assistant language, or the `language` option of each card, and fall back to English. Missing your language? [Ask or help translate here](https://github.com/wowsomelabs/ha-wow-cards/issues).

## The cards

| | Card | What it shows |
|---|---|---|
| <img src="docs/images/energy.gif" width="200"> | [`energy-wow-card`](#energy-wow-card) | Live power (solar, consumption, battery, grid) with glow, particles, 24 h chart and today's kWh |
| <img src="docs/images/battery.gif" width="200"> | [`battery-wow-card`](#battery-wow-card) | Battery level as animated liquid, charge/discharge power and time to full or empty |
| <img src="docs/images/flow.gif" width="200"> | [`energy-flow-wow-card`](#energy-flow-wow-card) | Animated flow between sun, grid, home and battery, with what you pay and save |
| <img src="docs/images/health.gif" width="200"> | [`battery-health-wow-card`](#battery-health-wow-card) | State of health, cycles, cell balance, temperatures and BMS alarms |
| <img src="docs/images/consumption.gif" width="200"> | [`consumption-wow-card`](#consumption-wow-card) | What is using power right now: devices sorted live, share of the total, cost and an "unmeasured" row |
| <img src="docs/images/weather.gif" width="200"> | [`weather-wow-card`](#weather-wow-card) | A living sky, hourly and weekly forecast, and 9 detail panels |
| <img src="docs/images/climate.gif" width="200"> | [`climate-wow-card`](#climate-wow-card) | Thermostats and water heaters: compact or dial layout, modes and history |
| <img src="docs/images/temperature.gif" width="200"> | [`temperature-wow-card`](#temperature-wow-card) | The card's colour *is* the temperature, on the right scale for a room, the outdoors, water or a heating circuit |
| <img src="docs/images/light.gif" width="200"> | [`light-wow-card`](#light-wow-card) | 19 lamp drawings that light up with the bulb's real colour; slide sideways to dim |
| <img src="docs/images/scene.gif" width="200"> | [`scene-wow-card`](#scene-wow-card) | Scenes shown with their lights' colours; knows whether the scene is still on |
| <img src="docs/images/cover.gif" width="200"> | [`cover-wow-card`](#cover-wow-card) | Shutters, blinds, venetians, curtains and awnings: drag on the drawing and it travels at its real speed |
| <img src="docs/images/cover-group.gif" width="200"> | [`cover-wow-group-card`](#cover-wow-group-card) | Every window of a room in one facade; drag one and they all move |
| <img src="docs/images/door.gif" width="200"> | [`door-wow-card`](#door-wow-card) | Doors, gates and barriers (9 types) whose drawing really opens, with an open-too-long alert |
| <img src="docs/images/alarm.gif" width="200"> | [`alarm-wow-card`](#alarm-wow-card) | Any alarm panel: countdown around the shield, all Alarmo areas, keypad only when needed |
| <img src="docs/images/control.gif" width="200"> | [`control-wow-card`](#control-wow-card) | Switches, buttons, scripts and timers that drain live to zero |
| <img src="docs/images/control-button.gif" width="200"> | [`control-wow-button`](#control-wow-button) | One switch, button, script or timer as a whole card |
| <img src="docs/images/person.gif" width="200"> | [`person-wow-card`](#person-wow-card) | Who is home: a ring that closes on arrival and opens with distance |
| <img src="docs/images/radar.gif" width="200"> | [`radar-wow-card`](#radar-wow-card) | What is happening now: open doors and windows, presence, leaks or lights on, in a live list |
| <img src="docs/images/migrator.gif" width="200"> | [`wow-migrator-card`](#wow-migrator-card) | Swaps the cards on your dashboards for WOW Cards, with side-by-side preview, backup and undo |
| <img src="docs/images/room.gif" width="200"> | [`room-wow-card`](#room-wow-card) | A whole room from its area: it glows with its lamps' real colour, someone sits on the sofa when there is, and it only speaks up when something is off |
| <img src="docs/images/safety.gif" width="200"> | [`safety-wow-card`](#safety-wow-card) | Smoke, CO and gas detectors: all calm at a glance; when one goes off, what, where, what to do and a call in one tap |
| <img src="docs/images/water.gif" width="200"> | [`water-wow-card`](#water-wow-card) | Leak sensors and the main valve: all dry at a glance; on a leak, where, and closing the water in one tap |
| <img src="docs/images/meter.gif" width="200"> | [`meter-wow-card`](#meter-wow-card) | Water and gas meters: water running at the real flow, today's litres and cost, and a warning when it ran all night |
| <img src="docs/images/appliance.gif" width="200"> | [`appliance-wow-card`](#appliance-wow-card) | Washing machine, dryer, dishwasher or oven, drawn in 3D in your colour and working as yours does: how long is left, what it cost, and a nudge when the laundry is still inside. With a smart plug or its own integration |
| <img src="docs/images/air.gif" width="200"> | [`air-wow-card`](#air-wow-card) | Air quality: a room that breathes (specks for particles, haze for CO₂) and plain advice, «Open the window for 10 min» or «Keep the windows closed» |
| <img src="docs/images/tank.gif" width="200"> | [`tank-wow-card`](#tank-wow-card) | Tanks and pools: the level as a liquid, the days left at your real pace, refills and rain spotted by themselves, and «Order heating oil before 28 Dec» |
| <img src="docs/images/ev.gif" width="200"> | [`ev-wow-card`](#ev-wow-card) | Your electric car from its battery alone: your car drawn in its own colour, energy running down the cable green from the sun or amber from the grid, when it will be full, what each charge cost and what you saved against petrol |
| <img src="docs/images/fridge.gif" width="200"> | [`fridge-wow-card`](#fridge-wow-card) | Your fridge drawn as the one at home, in its model and colour: it opens when you open it, and warns if the door is left open |
| <img src="docs/images/vacuum.gif" width="200"> | [`vacuum-wow-card`](#vacuum-wow-card) | Your home in 3D with the robot going round it: touch the rooms to clean, and it says what to do when it stops |
| <img src="docs/images/settings.gif" width="200"> | [`wow-settings-card`](#wow-settings-card) | Settings every card shares, for the whole home and for this device, and the WOW Cards dashboard in the sidebar |

## Installation

### Home Assistant Marketplace (recommended)

[![Open in Home Assistant](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=wowsomelabs&repository=ha-wow-cards&category=plugin)

1. Click the button. On Home Assistant 2026.11 or newer it opens **Settings → Marketplace**; on older versions it opens HACS.
   Or add it yourself: **Settings → Marketplace → Add from link** → `https://github.com/wowsomelabs/ha-wow-cards` (type *Dashboard*).
2. **Install**, then reload the browser.

The Marketplace adds the dashboard resource for you. One small file (`wow-cards.js`) registers all 29 cards, plus the settings card.

### Manual

1. Download `wow-cards.zip` from the [latest release](https://github.com/wowsomelabs/ha-wow-cards/releases) and unzip **all** the files into `/config/www/wow-cards/`.
2. **Settings → Dashboards → ⋮ → Resources → Add resource**: `/local/wow-cards/wow-cards.js`, type *JavaScript module*.
3. Reload. In the companion app: *App settings → Debugging → Reset frontend cache*.

File names change with every release, so you never need `?v=` tricks to beat the cache.

### Staying up to date

Home Assistant shows new versions in **Settings → Updates**, with the release notes. Updates are not installed on their own. If you want them to be, this automation installs WOW Cards updates every night at 4:00:

```yaml
alias: Update WOW Cards
triggers:
  - trigger: time
    at: "04:00:00"
conditions:
  - condition: state
    entity_id: update.wow_cards_update   # check the exact id in Settings → Updates
    state: "on"
actions:
  - action: update.install
    target:
      entity_id: update.wow_cards_update
```

**Want new cards before everyone else?** Turn on the repository's *Pre-release* switch (Settings → Devices & services → Marketplace → WOW Cards; the switch entity is disabled by default, so enable it first). You'll get the betas. Turn it off to go back to stable.

## Quick start

Replace the entities with yours, or use the visual editor.

```yaml
type: custom:energy-wow-card
entity: sensor.solar_power
```

```yaml
type: custom:weather-wow-card
entity: weather.home
```

```yaml
type: custom:light-wow-card
entity: light.living_room
```

Already have a dashboard full of cards? Add `type: custom:wow-migrator-card` to any dashboard, tap **Find cards in my dashboards** and it shows each of your cards next to its WOW replacement before changing anything.

## Alerts and actions

Open the fullscreen view of the water, smoke, door or vacuum card, go down to **Alerts and actions** and turn it on. Everything is off until you do.

| Card | It tells you about | It can also | Buttons in the message |
|---|---|---|---|
| Water | A leak and where, a sensor with no battery or connection | Close the main valve, or run a script or a scene | Close the water · I'm on it |
| Smoke and gas | Smoke, carbon monoxide, gas or heat, a detector that does not answer | Turn on the lights, or run a script or a scene | Call the emergency number · False alarm |
| Door | Left open for the minutes you choose, opened at night | Run a script or a scene | Close · In 10 min · In 1 hour |
| Vacuum | Stuck, tanks, dust bag | – | – |

- **You choose** the phones, what to be told about, whether it sounds on silent and how often it reminds you. *Send a test message* checks that it arrives. On an iPhone, hold the message to see its buttons.
- **It checks the valve.** The message only says the water is closed when the valve says so. If it does not close, it tells you to do it by hand.
- **It works with every dashboard closed**, because it is a normal automation in Home Assistant that you can see, edit or delete. It needs an administrator, the Home Assistant app on the phone and `automation: !include automations.yaml` in the configuration, which is there unless you removed it.
- **What it never does:** open the water, close a motorised door by itself, or turn on a light while a gas detector is on.

> [!IMPORTANT]
> It is not an alarm system: it depends on Home Assistant, your network and the internet. Keep detectors that sound on their own.

## Card reference

Every option is also in the visual editor. Options shared by most cards: `theme` (`auto`, `light`, `dark`) and `animations` (`true` or `false`; leave it out to follow the [settings](#wow-settings-card) of your home and of this device; *reduce motion* is always respected).

### energy-wow-card

| Option | Default | Description |
|---|---|---|
| `entity` | required | Power sensor in W or kW |
| `name` | entity name | Title |
| `kind` | auto | `solar`, `consumption`, `charge`, `discharge`, `grid_buy`, `grid_sell`, `generic` (guessed from the name) |
| `color` | by kind | Custom colour (#hex) |
| `invert` | `false` | Flip the sign |
| `energy_entity` | – | Daily kWh sensor for "Today" (otherwise integrated from midnight) |
| `idle_threshold` | `10` | W below which the card rests |
| `max` | 24 h peak | Max power for the ring |
| `hours_to_show` | `24` | Hours in the mini chart |
| `default_range` | `24h` | `6h`, `24h`, `7d`, `30d` |
| `tap_action` | `history` | `history`, `more-info`, `none` |
| `language` | `auto` | `auto` (Home Assistant's), `en`, `es`, `ca` |

7 and 30 day ranges use long-term statistics (`state_class: measurement`).

### battery-wow-card

| Option | Default | Description |
|---|---|---|
| `entity` | required | State of charge in % |
| `power_entity` | – | One signed power sensor (+ charging) |
| `power_invert` | `false` | If your sensor uses + for discharging |
| `charge_entity` / `discharge_entity` | – | Separate charge and discharge power |
| `capacity_kwh` | – | Usable capacity, for a better time estimate |
| `reserve` | `0` | Minimum % used to compute "empty at" |
| `idle_threshold` | `20` | W to consider idle |
| `language` | `auto` | `auto` (Home Assistant's), `en`, `es`, `ca` |

### energy-flow-wow-card

| Option | Description |
|---|---|
| `solar_entity` | Solar production |
| `grid_buy_entity` / `grid_sell_entity` | Grid import and export, or `grid_entity` signed (+ import) with `grid_invert` |
| `battery_power_entity` | Signed battery power (+ charging), or `battery_charge_entity` / `battery_discharge_entity` |
| `battery_soc_entity` | Battery % (fills the battery node) |
| `home_entity` | Home consumption (otherwise calculated) |
| `max_power` | Scale for dot speed, default 6000 W |
| `solar_name`, `grid_name`, `home_name`, `battery_name` | Custom labels |
| `language` | `auto` (Home Assistant's), `en`, `es`, `ca` |

The electricity price is the home's, set once in the [WOW Cards settings](#wow-settings-card) for every energy card and device: a fixed price, a price by the hour (Spain 2.0TD, Italy F1·F2·F3, France HP/HC, UK Economy 7 or your own schedule) or a price sensor, which works with any price that changes during the day, in any country (PVPC, Octopus, Tibber, Nord Pool, EPEX Spot or ENTSO-e). Without a price, the money strip offers to set it. A price written in this card by an earlier version moves to the home settings the first time an administrator opens the dashboard. Tap any node to open its history.

### battery-health-wow-card

You don't have to fill in its fields one by one: when you add the card, it starts with the battery Home Assistant already has, and its editor shows a button for each battery it finds that fills in every field at once. It knows the sensors by what their integration says they are (Victron over MQTT, for example) or, for integrations that don't say, by the ids they give them (Victron GX over Modbus, BMS components).

Needs at least one of `soh_entity`, `cell_voltage_min_entity` / `cell_voltage_max_entity`, `cell_temp_max_entity` or `cell_entities`. Main extras: `chemistry` (`lfp` or `nmc`), `soc_entity`, `cycles_entity`, cell temperature min/max and their IDs, pack `voltage_entity` and `current_entity`, capacity, charged/discharged energy, BMS limits (CCL, DCL, CVL), module counts and `alarm_entities`. Thresholds: `delta_warn` 30 / `delta_alert` 60 mV, `temp_warn` 38 / `temp_alert` 45 °C, `cold_warn` 8 / `cold_alert` 0 °C, `soh_warn` 85 / `soh_alert` 70 %. `compact: true` gives a 6 × 2 version. Layout per device: `layout_phone`, `layout_tablet`, `layout_desktop`. `language`: `auto` (Home Assistant's), `en`, `es`, `ca`.

### consumption-wow-card

Without a list it finds every power sensor (W or kW) by itself and leaves out solar, grid, battery, inverter and total sensors.

| Option | Default | Description |
|---|---|---|
| `entities` | automatic | Power sensors; each one a string or `{entity, name, icon, color}` |
| `threshold` | `10` | Only devices using **more** than this (W) are shown |
| `max_items` | `8` | Visible rows; the rest go under "See N more" |
| `total_entity` | – | Whole-home consumption: big number, share and "Rest of the home" |
| `unmonitored` | `true` | "Unmeasured" row (total minus your plugs; needs `total_entity`). The card can create a helper sensor for it with one tap |
| `exclude` | – | Entities, prefixes or wildcards to hide (`sensor.victron_`, `"*_total*"`) |
| `name` | localised | Title |
| `clean_names` | `true` | Cleans names ("plug", "Power", repeated words) |
| `show_details` / `show_bar` / `show_cost` | `true` | On-time and today's kWh / share bar / money on the card |
| `tariff` | the home's | `inherit` (the home price, from the [settings](#wow-settings-card)), or a price of this card's own: `fixed`, `2.0td` (Spanish periods), `tou` (by the hour, see below) or `sensor` (any price sensor), with `buy_price`, `price_peak`/`price_flat`/`price_valley`, `tou` or `buy_price_entity` |
| `language` | `auto` | `auto`, `es`, `en`, `ca`, `de`, `nl`, `zh-Hans` |
| `currency` | Home Assistant's | ISO code or symbol |
| `tap_action` | `history` | `history`, `more-info`, `none` |
| `default_range` | `24h` | `6h`, `24h`, `7d`, `30d` |

### weather-wow-card

| Option | Default | Description |
|---|---|---|
| `entity` | required | Weather entity |
| `name` | localised ("Weather") | Header text |
| `sun_entity` | `sun.sun` | Day/night and sunrise/sunset |
| `uv_entity` | – | Your own UV sensor |
| `visibility_entity` | – | Visibility sensor (replaces the estimated fog risk) |
| `default_page` | `now` | `now`, `hourly`, `daily` |
| `autoplay` | `0` | Seconds between pages (0 = off) |
| `show_tabs` | `true` | Show the page tabs |
| `tap_action` | `fullscreen` | `fullscreen`, `more-info`, `none` |
| `language` | `auto` | `auto` (Home Assistant's), `en`, `es`, `ca` |

### climate-wow-card

| Option | Default | Description |
|---|---|---|
| `entity` | required | `climate.*` or `water_heater.*` |
| `layout` | `auto` | `auto`, `compact` (6 × 2) or `dial` (6 × 4); per device with `layout_phone` / `layout_tablet` / `layout_desktop` |
| `humidity_entity` | – | Humidity sensor if the thermostat has none |
| `heating_entity` | – | Water heater "heating" sensor (otherwise inferred) |
| `power_entity` / `energy_entity` | the device's own | Its power (W) or energy meter (kWh), for example from a smart plug: the fullscreen view then says what it used, what it cost and how much was peak or off-peak |
| `on_mode` | – | Mode used by the power button, e.g. `heat_cool` |
| `min_temp` / `max_temp` / `step` | from device | Dial scale |
| `dial_drag` | `false` | Drag the dial on the dashboard (always on in fullscreen) |
| `show_power` | `true` | Power button |
| `show_filter` | `true` | Warns when the filter of the device has 10 % of its life or less, if it has a sensor for it |
| `default_range` | `24h` | `6h`, `24h`, `3d`, `7d` |
| `tap_action` | `fullscreen` | `fullscreen`, `more-info`, `none` |
| `language` | `auto` | `auto` (Home Assistant's), `en`, `es`, `ca` |

### temperature-wow-card

| Option | Default | Description |
|---|---|---|
| `entity` | required | Temperature sensor |
| `name` | entity name | Title |
| `kind` | `auto` | `room` (14–30°), `outdoor` (−5–40°), `water` (20–65°) or `flow` (15–55°); guessed from the name |
| `icon_style` | `auto` | `thermo`, `room`, `outdoor`, `tank`, `floor`, `radiator`, `pipe`, `circuit`, `pool`, `fridge` |
| `humidity_entity` | – | Humidity sensor |
| `layout` | `auto` | `row` (1 row), `compact` (2 rows) or `big` (3 rows); per device with `layout_phone` / `layout_tablet` / `layout_desktop` |
| `min` / `max` | by kind | Colour scale |
| `decimals` | `1` | Decimals shown |
| `default_range` | `24h` | `6h`, `24h`, `3d`, `7d` |
| `tap_action` | `fullscreen` | `fullscreen`, `more-info`, `none` |
| `language` | `auto` | `auto` (Home Assistant's), `en`, `es`, `ca` |

°F sensors are shown in °F.

### light-wow-card

Works with `light.*`, and with `switch.*` / `input_boolean.*` that drive a light. Tap toggles, slide sideways to dim (it doesn't fight page scrolling), hold or right-click for fullscreen (brightness, white, colour, scenes, effects and the last 24 h).

| Option | Default | Description |
|---|---|---|
| `entity` | required | `light.*`, `switch.*` or `input_boolean.*` |
| `name` | entity name | Text on the card |
| `light_type` | `auto` | 19 drawings: `bulb`, `group`, `ceiling`, `downlight`, `spotlight`, `chandelier`, `pendant`, `ceiling_fan`, `panel`, `floor_lamp`, `table_lamp`, `desk_lamp`, `wall_light`, `stair_light`, `led_strip`, `floodlight`, `lantern`, `string_lights`, `pool` (guessed from the name). The Spanish names of earlier versions still work |
| `layout` | `auto` | `mini` (3 × 2), `compact` (6 × 2), `row` (6 × 1), `tile` (6 × 4), `wide` (12 × 2); per device with `layout_mobile` / `layout_tablet` / `layout_desktop` |
| `tap_action` | `toggle` | `toggle`, `fullscreen`, `more-info`, `none` |
| `hold_action` | `fullscreen` | `fullscreen`, `more-info`, `none` |
| `color` | `auto` | Drawing colour for lights without colour: `warm_white`, `neutral_white`, `cool_white`, `amber`, `red`, `green`, `blue`, `purple`, `pink`, `cyan` or `#hex`. The Spanish names of earlier versions still work |
| `icon` | – | An `mdi:` icon instead of the drawing |
| `scenes` | – | `{ name, brightness, color_temp }`, `{ name, brightness, color }` or `scene.xxx` |
| `scene_entities` | – | Home Assistant scenes |
| `default_scenes` / `show_scenes` | `true` | Built-in scenes / scenes on the card (`tile`, `wide`) |
| `transition` | – | Seconds to change |
| `live_drag` | `true` | The light follows your finger while dragging (sends every 350 ms). Turn off if your Zigbee network struggles |
| `language` | `auto` | `auto` (Home Assistant's), `en`, `es`, `ca` |

### scene-wow-card

One scene (`entity`) or a room's mood picker (`entities`, two or more). Each lamp of the scene shows the colour and brightness it will get; tap and they light up one after another. The card says **On** while the scene is still in place, and stops saying it as soon as someone changes a light.

| Option | Default | Description |
|---|---|---|
| `entity` | – | One `scene.*` |
| `entities` | – | Several scenes: mood picker. Each one can be `{ entity, name, lights }` |
| `lights` | automatic | The scene's lights, if it can't find them (Hue, Zigbee2MQTT…) |
| `name` | scene name | Title |
| `layout` | `auto` | One scene only: `mini`, `compact`, `row`, `tile`, `wide`; per device too |
| `tap_action` | `activate` | `activate`, `more-info`, `none` |
| `hold_action` | `more-info` | `more-info`, `activate`, `none` |
| `transition` | `1` | Seconds the lights take; `0` for none |
| `language` | `auto` | `auto` (Home Assistant's), `en`, `es`, `ca` |

### cover-wow-card

| Option | Default | Description |
|---|---|---|
| `entity` | required | `cover.*` |
| `cover_type` | `auto` | `roller_shutter`, `roller_blind`, `venetian` (with tilt), `curtain`, `awning`. The Spanish names of earlier versions still work |
| `opening` | `center` | Curtains only: `center`, `left` or `right` |
| `layout` | `auto` | `compact` (6 × 2), `row` (6 × 1), `tile` (6 × 4) or `wide` (12 × 2); per device with `layout_phone` / `layout_tablet` / `layout_desktop` |
| `tap_action` | `fullscreen` | Tap outside the drawing: `fullscreen`, `toggle`, `more-info`, `none` |
| `show_buttons` | `true` | Up, stop and down buttons |
| `fabric_color` | by type | Fabric colour (#hex) |
| `invert_position` | `false` | For motors that report 100 % when closed |
| `travel_time` | `20` | Seconds end to end, until the card learns the real speed |
| `sun_entity` | `sun.sun` | Day and night sky in the drawing |
| `default_range` | `24h` | `24h` or `7d` |
| `language` | `auto` | `auto` (Home Assistant's), `en`, `es`, `ca` |

Drag on the drawing to set the position (sent on release). Venetians: drag sideways to tilt. Snaps to 0 %, 100 % and your usual positions.

### cover-wow-group-card

`entities` (left to right; each item can be an object with any `cover-wow-card` option), `name` (default: the words all names share), `layout` (`auto`, `split`, `stacked`; per device with `layout_phone` / `layout_tablet` / `layout_desktop`), `linked` (`true`: start with *Together* on), `show_buttons`, `travel_time`, `language`. Tap a window to open its fullscreen view.

### door-wow-card

| Option | Default | Description |
|---|---|---|
| `entity` | required | `binary_sensor.*` (on = open) or `cover.*` |
| `door_type` | `auto` | `tilt` (up-and-over garage), `sectional` (sectional garage), `roller` (roller shutter), `sliding` (sliding gate), `swing` (double swing gate), `pedestrian` (pedestrian gate), `pedestrian_outer` (pedestrian gate in the outer wall), `entrance` (front door), `barrier` (parking barrier). The Spanish names of earlier versions still work |
| `control_entity` | – | What moves it: `switch`, `button`, `input_button`, `script`, `cover`, `lock`, `input_boolean` or `automation`. Not needed when `entity` is a cover |
| `confirm` | `open` | Hold to confirm: `open`, `always` or `never` |
| `warn_after` | `10` | Minutes open before the card turns red; `0` turns it off |
| `invert` | `false` | For sensors that are on when closed |
| `travel_time` | `15` | Seconds the door takes to move: drives the animation and tells the card where the door is while it moves |
| `pulse_mode` | `stop_opening` | With a momentary `control_entity` (button, relay, script), what a press does while the door moves: `stop_opening` (stops it while opening, reverses it while closing, as many up-and-over doors do), `reverse` (always reverses it, as most sliding gates do) or `stop` (always stops it: open, stop, close, stop). The button stays available while the door moves, so it can always be stopped or turned back |
| `tap_action` | `toggle` | `toggle` (hold to open, tap to close), `fullscreen`, `more-info`, `none` |
| `double_tap_action` | `fullscreen` | `fullscreen`, `more-info`, `none` |
| `layout` | `auto` | `compact` (6 × 2), `tile` (6 × 3), `row` (6 × 1) or `wide` (12 × 2); per device with `layout_phone` / `layout_tablet` / `layout_desktop` |
| `show_button` | `true` | Action label |
| `default_range` | `24h` | `24h` or `7d` |
| `language` | `auto` | `auto` (Home Assistant's), `en`, `es`, `ca` |

If a contact sensor misses the door closing and stays open, its fullscreen view lets an administrator mark it as closed, with a second tap to confirm. Home Assistant keeps it closed until the sensor reports again, and automations and alarms see it closed too.

### alarm-wow-card

| Option | Default | Description |
|---|---|---|
| `entity` | required | `alarm_control_panel.*` |
| `layout` | `medium` | `compact` (6 × 1), `small` (6 × 2), `medium` (6 × 3) or `full` (6 × 8); per device with `layout_phone` / `layout_tablet` / `layout_desktop` |
| `name` | auto | Title |
| `areas` | auto | Other alarm panels in the same card; detected when `entity` is the Alarmo master |
| `show_areas` | `true` | `false` hides the areas |
| `modes` | supported | Any of `away`, `home`, `night`, `vacation`, `custom` |
| `default_mode` | `away` | Mode armed by the compact card's quick button |
| `sensors` | – | Door and window `binary_sensor`s to warn about before arming |
| `exit_delay` / `entry_delay` | – | Countdown seconds if your alarm doesn't report them (Alarmo does) |
| `wave` | `full` | Wave of light when arming and disarming: `full`, `soft` (only the cards' edges) or `off` |
| `language` | `auto` | `auto` (Home Assistant's), `en`, `es`, `ca` |

Only the buttons that do something are shown: no *Disarm* while it is disarmed, and the mode it is armed in stays marked.

Tap the status for its fullscreen view: the card's own controls inside a 24-hour clock of when it was armed, how long and how often, protected nights, the usual time, alarms, a timetable of the last 7 or 30 days, which doors and windows opened (and which did while armed), what is open now, low sensor batteries, and the activity with who did it. Doors and windows are the ones in `sensors` or, without it, the house's own. `tap_action` can be `fullscreen` (default), `more-info` or `none`.

Arming sends a wave of light from the shield over every WOW Card in sight, which seals each one as it passes, except a card with a door or window still open: that one gets an amber warning for five seconds, or until you shut it; disarming wakes them up in a warm colour. `wave: soft` keeps only the glow on the cards' edges, `wave: off` turns it off (both also in the editor), and it respects *reduce motion*.

Uses only the standard `alarm_control_panel` services and respects each integration's `code_format` and `code_arm_required`. With Alarmo it adds the exact countdown, *Arm now*, who armed it, the sensor that triggered it and *Arm anyway*.

### control-wow-card

Switches (`input_boolean`, `switch`, `light`, `fan`, `automation`, `siren`, `humidifier`), buttons (`button`, `input_button`, `scene`), scripts, timers and timestamp sensors in one list. Tap: the action. Double tap or right-click: a fullscreen panel with statistics. Hold: Home Assistant's more-info.


**Fans and humidifiers** come alive: the blades spin at the fan's real speed (and the other way round in reverse), the fan sways while it oscillates, and a humidifier's drop lets out mist while it works. Slide the row sideways to set the speed or the target humidity (the arrow keys do the same); a tap still switches it. The row reads «On · 66 % · oscillating» or «On · humidifying · target 50 % · now 43 %».

| Option | Default | Description |
|---|---|---|
| `entities` | required | Entities, or objects with the row options below |
| `title` | – | Title; with a title, the header shows the next timer to finish |
| `double_tap_action` | `fullscreen` | `fullscreen`, `more-info`, `none` (`none` makes taps respond instantly) |
| `default_range` | `24h` | `24h` or `7d` in the statistics panel |
| `language` | `auto` | `auto` (Home Assistant's), `en`, `es`, `ca` |

Row options: `entity`, `name`, `icon`, `color` (`blue`, `green`, `yellow`, `amber`, `red`, `pink`, `teal` or `#hex`), `confirm` (`auto`, `never`, `on`, `always`), `duration` (for timers, e.g. `"0:05:00"`). Rows whose name mentions alarm, police, fire, smoke, leaks, panic or sirens turn red and ask you to hold to activate.

### control-wow-button

One control as a whole card: `entity`, `layout` (`auto`, `button`, `row`, `wide`), `language` (`auto`, `en`, `es`, `ca`) plus the row options of `control-wow-card`.

### person-wow-card

With no options it shows everyone.

| Option | Default | Description |
|---|---|---|
| `entities` | all | `person.*` list; each one a string or `{entity, name, image, battery_entity}` |
| `title` | *People*, in the card's language | Title; `""` removes it |
| `layout` | `auto` | `auto`, `list` or `bubbles`; per device with `layout_phone` / `layout_tablet` / `layout_desktop` |
| `tap_action` | `details` | `details` (fullscreen day), `more-info`, `none` |
| `show_summary` / `show_distance` / `show_battery` | `true` | Header summary / distance from home / low phone battery warning |
| `battery_warn` | `20` | % below which it warns (not while charging) |
| `just_minutes` | `10` | Minutes "Just arrived" is shown; `0` turns it off |
| `default_range` | `24h` | `24h` or `7d` |
| `language` | `auto` | `auto` (Home Assistant's), `en`, `es`, `ca` |

### radar-wow-card

Finds the sensors by their type: no lists to maintain. When nothing is active it folds into one calm line ("All closed since 17:31").

<img src="docs/images/radar-safety.gif" width="300" alt="Radar in safety mode: tampering, then smoke in the kitchen goes first"> <img src="docs/images/radar-care.gif" width="300" alt="Radar in maintenance mode: low batteries and a firmware update">

`preset: safety` watches smoke, CO, gas and heat detectors, glass break and tampering: the most serious kind first, as an alarm that says where ("Smoke! Kitchen"); tampering is a warning. A detector that stops answering is listed too.

`preset: care` is the house's to-do list, most urgent first: problems, devices offline for more than 30 minutes, low batteries (with how many days each one has left, from its last week) and updates, with a button to install them. When nothing needs attention it says how many batteries it watches and the lowest one. Batteries that have given no reading for 30 minutes are one quiet line at the end, which opens the list.

| Option | Default | Description |
|---|---|---|
| `preset` | `doors` | `doors`, `windows`, `presence`, `leaks`, `lights` (with *Turn all off* and undo), `safety`, `care` (maintenance) or `custom` |
| `name` | by preset | Title |
| `entities` | automatic | Your own list (string or `{entity, name, icon}`); required for `custom` |
| `exclude` / `exclude_prefix` | – | Entities (wildcards allowed) / name or id prefixes to hide |
| `area` | – | Only one area (`area_id`) |
| `warn_after` | `10` doors, `30` windows | Minutes open before turning red; `0` = no warning |
| `battery_low` | `20` | `care`: batteries at or below this % are listed |
| `active_states` | on, open, detected, home… | Active states for `custom` |
| `undo_seconds` | `5` | Lights: seconds to undo turning one off |
| `max_items` | `6` | Visible rows |
| `show_unavailable` | `true` (all but `presence` and `lights`) | Show offline sensors in grey; in `care`, the devices offline |
| `hide_when_empty` | `false` | Hide the card when nothing is active |
| `invert` | `false` | For sensors that are on at rest |
| `tap_action` | `fullscreen` | `fullscreen`, `more-info`, `none` |
| `language` | `auto` | `auto`, `es`, `en`, `ca`, `de`, `nl`, `zh-Hans` |

### wow-migrator-card

```yaml
type: custom:wow-migrator-card
```

Scans every dashboard (including cards inside stacks, grids, sections, conditionals and custom containers), shows your current card and its WOW replacement side by side with live data, and only changes what you tick. Before writing anything it saves a full copy of each dashboard in your Home Assistant user data; **Undo** restores it exactly. YAML dashboards get a *Copy YAML* button instead. Needs an administrator to save.

It recognises your devices by what Home Assistant knows about them (the integration, the device class, the unit), so it works in any language and with names you picked yourself; the name is only a last resort, and those guesses are never ticked for you. A list of sensors from one battery becomes a Battery Health card with every field that battery has. Home Assistant's area cards become Room cards for the same area, with their name and size. An electric car's battery, or a list of the car's sensors, becomes one EV card per view, which finds the rest of the car and its charger. The recognition is tested against every entity in Home Assistant Core's own tests (`make bench`). What it can't recognise is listed by kind after the review, with a summary you can send us (**Tell us on GitHub**): it only says the domain, device class, unit and integration of each entity, never names, rooms or values, and nothing is sent unless you open the issue yourself.

| Option | Default | Description |
|---|---|---|
| `title` | WOW Migrator | Title |
| `group_by` | `dashboard` | `dashboard` or `view` |
| `dashboards` | all | Only these dashboards (`lovelace` is the main one) |
| `categories` | all | Categories ticked when reviewing: `energy`, `battery`, `climate`, `temp`, `door`, `weather`, `consumption` (formerly `consumo`, still accepted), `radar`, `room`… |
| `size` | `full` | `full` (12 columns) or `half` (6) |
| `max_height` | `0` | Max list height in px (0 = no limit) |
| `language` | `auto` | `auto` (Home Assistant's), `en`, `es`, `ca` |

### wow-settings-card

```yaml
type: custom:wow-settings-card
```

Settings every card shares, so you change them once instead of card by card:

- **Home:** for every device and every user, saved in Home Assistant and applied at once. Only an administrator can change them; everyone else sees them. Needs Home Assistant 2025.12 or later; on older versions they are kept in that browser.
  - **Electricity price:** a fixed price, a price by the hour or a price sensor (found with a search that suggests your price sensors first), and an optional selling price or sensor. Energy Flow, Energy, Battery and Consumption use it; Energy and Consumption can still have a price of their own.
  - **By the hour:** pick your tariff (Spain 2.0TD, Italy F1·F2·F3, France HP/HC, UK Economy 7) and write the price of each period. The 24-hour strips show the schedule for weekdays, Saturdays and Sundays and holidays; tap or drag over them to paint hours with another period, and the schedule becomes your own (2 or 3 periods, by the half hour). A line below says which period it is now and when it changes. Holidays come from Home Assistant's Workday integration when you have it, and the Spanish template also knows the national ones. In YAML, a card of its own takes `tariff: tou` with `tou: { tpl: it, prices: [0.31, 0.27, 0.22] }`, or `tpl: mine` with `n`, `prices` and `wk`, `sat`, `sun`: 48 digits each, one per half hour from 0:00, 0 being the dearest period.
- **This device:** only in this browser, for example to turn off animations on an old wall tablet.

An option written in a card always wins, then this device, then the home. Each card's editor tells you where its value comes from. You don't need to add this card anywhere: every card editor has a **WOW Cards settings** line at the top that opens them over the page (energy cards show the home price there), and Energy Flow without a price offers to set it. The settings can also create the **WOW Cards** dashboard in the sidebar, with the settings and the migrator.

| Option | Default | Description |
|---|---|---|
| `theme` | `auto` | `auto`, `light`, `dark` |
| `language` | `auto` | `auto` (Home Assistant's), `en`, `es`, `ca` |

### safety-wow-card

Every smoke, carbon monoxide, gas and heat detector in the house, with no setup: it finds the binary sensors of those classes by itself.

- **Calm:** a green shield and how many detectors are watching. Each detector shows its room (the Home Assistant area) and kind.
- **Needs attention:** a detector that stopped answering, or whose battery (from the same device) is low, turns amber and goes first.
- **Alarm:** the whole card turns red and says what and where in large type («Smoke in Kitchen!»), since when, what to do, and a button that calls the emergency number. Smoke, CO, gas and heat, in that order of severity.

Tapping a detector opens its Home Assistant details.

```yaml
type: custom:safety-wow-card
```

| Option | Default | Description |
|---|---|---|
| `entities` | all detectors | Only these detectors |
| `name` | Smoke & gas | Title while calm |
| `emergency_number` | from your country (112, 911…) | The number the alarm button calls; `none` hides the button |
| `battery_low` | `20` | Battery percentage under which a detector asks for attention |
| `layout` | `auto` | `auto` (the size you give it on a sections dashboard picks the format), `row` (6 × 1), `compact` (6 × 2), `tile` (6 × 3), `wide` (12 × 2), `full` (everything, as tall as it needs); per device with `layout_phone` / `layout_tablet` / `layout_desktop` |
| `tap_action` | `fullscreen` | `fullscreen` (when each detector went off over 7, 30 or 90 days, and the ones that went offline), `more-info`, `none` |
| `theme` | `auto` | `auto`, `light`, `dark` |
| `animations` | `true` | The alarm glow breathes; off keeps it still |
| `language` | `auto` | `auto` (Home Assistant's), `en`, `es`, `ca`, `de`, `nl`, `zh-Hans` |

### water-wow-card

Every leak sensor in the house and the main water valve, with no setup: it finds the binary sensors of class moisture by itself.

- **Calm:** a drop and how many sensors keep the house dry, each one with its room. Underneath, the main valve and the last leak in the history («Last leak: Laundry · 3 days ago»).
- **Needs attention:** a sensor that stopped answering, or whose battery (from the same device) is low, turns amber and goes first.
- **Leak:** water rises from the bottom of the card, it says where in large type («Water in Bathroom!»), since when and what to do, and one big button closes the water. When an automation closed it, it says so («Closed by itself at 10:42, on detecting water»).
- **Opening the water again** takes a press and hold (Enter from the keyboard), so it never happens by accident while the leak is still there.

The valve is found by itself only when it is clearly the main one: a `valve` of class water, or a valve or switch named like one («Main valve», «Shut-off», «Llave de paso»). Irrigation valves («Front garden», «Zone 2») and gas valves are never taken for it. If yours is not found, set `valve:`.

Tapping a sensor or the valve opens its Home Assistant details.

```yaml
type: custom:water-wow-card
valve: valve.main_water   # optional
```

| Option | Default | Description |
|---|---|---|
| `entities` | all leak sensors | Only these sensors |
| `valve` | found by itself | The main valve: a `valve` or a `switch`; `none` hides it |
| `invert_valve` | `false` | For a switch that closes the water when it is on |
| `name` | Water leaks | Title while dry |
| `battery_low` | `20` | Battery percentage under which a sensor asks for attention |
| `layout` | `auto` | `auto` (the size you give it on a sections dashboard picks the format), `row` (6 × 1), `compact` (6 × 2), `tile` (6 × 3), `wide` (12 × 2), `full` (everything, as tall as it needs); per device with `layout_phone` / `layout_tablet` / `layout_desktop` |
| `tap_action` | `fullscreen` | `fullscreen` (when each sensor got wet over 7, 30 or 90 days, and when the valve closed), `more-info`, `none` |
| `theme` | `auto` | `auto`, `light`, `dark` |
| `animations` | `true` | The rising water and its waves; off keeps it still |
| `language` | `auto` | `auto` (Home Assistant's), `en`, `es`, `ca`, `de`, `nl`, `zh-Hans` |

### meter-wow-card

Your water and gas meters, with no setup: it takes them, and their price, from Home Assistant's Energy dashboard; without it, from the sensors of class water or gas.

- **Today:** the litres (or m³ of gas), what they cost and how they compare with yesterday at this time («20 % less than yesterday at this time»).
- **Now:** water runs through a pipe across the card at the real flow («Now 6 L/min»), and stops when nothing runs. The flow comes from a flow sensor on the meter's device, or from the meter itself.
- **Hour by hour:** today in 24 bars.
- **Night warning (water):** when every hour from 1:00 to 5:00 had water, it says so in amber, since when («Water ran all night since 01:00: a cistern or a tap?»), with no leak sensor at all. A meter that counts in steps of 10 litres can miss a small drip, so it only warns when it is clear. Gas has no night warning: a boiler heating at night is normal.
- **Water and gas:** with both meters, a switch on the card goes from one to the other.

```yaml
type: custom:meter-wow-card
```

| Option | Default | Description |
|---|---|---|
| `kind` | `auto` | `auto`, `water` or `gas` |
| `entity` | the Energy dashboard's | The meter: a sensor of class water or gas |
| `flow_entity` | on the meter's device | A flow sensor, for the flow right now |
| `price` | the Energy dashboard's | Price per m³ (water and gas), per kWh (gas in kWh) or per gallon |
| `name` | Water / Gas | Title |
| `layout` | `auto` | `auto` (the size you give it on a sections dashboard picks the format), `row` (6 × 1), `compact` (6 × 2), `tile` (6 × 3), `wide` (12 × 2), `full` (everything, as tall as it needs); per device with `layout_phone` / `layout_tablet` / `layout_desktop` |
| `tap_action` | `fullscreen` | `fullscreen` (each day (or month), what it cost, when you use it and the nights it never stopped), `more-info`, `none` |
| `theme` | `auto` | `auto`, `light`, `dark` |
| `animations` | `true` | Water running in the pipe; off keeps it still |
| `language` | `auto` | `auto` (Home Assistant's), `en`, `es`, `ca`, `de`, `nl`, `zh-Hans` |

### appliance-wow-card

Your washing machine, dryer, dishwasher or oven, drawn in 3D in its own colour, with nothing more than the smart plug it is on, or with its own integration. With a plug, the card reads the plug's power and learns the appliance's cycles from the last 30 days of its history, so it knows them from the first day.

- **While it runs:** the drawing works as the appliance does (the drum turns the laundry in the water and spins fast at the end, the dishwasher sprays the plates behind its door, the oven glows), with what it is doing («Heating the water», «Washing», «Spinning»), how long is left and when it will finish («45 min · Done at about 12:45»), and the power, energy and cost so far.
- **How long is left:** the usual length of its last cycles; once the last heavy block of a cycle starts (the final spin, the drying), what usually follows it, so the estimate tightens at the end. With no past cycle yet, it says how long it has been on.
- **Done:** a tick and «Done!», with when it finished and how long it took.
- **Washer-dryers:** it tells the drying from the plug's power alone (a long, steady heating block after the spin), shows «Drying» with warm air in the drum, then «Cooling down» while the drum turns slowly to keep the laundry from creasing. A name like «Washer dryer» or «Lavadora-secadora» is detected as a washing machine.
- **The laundry still inside:** if a washing machine or dryer stays on standby 30 minutes after the end, it says so in amber («The laundry has been waiting for 1 h 05 min»); after a washer-dryer has dried, the nudge is about creases, not damp. Switching it off, or a door sensor opening, clears it.
- **At rest:** the last cycle, and this month's cycles, energy and cost. With a time-of-use tariff in the WOW Cards settings, when its usual cycle is cheaper («Cheaper from 00:00: €0.07 instead of €0.20»).
- **The plug switched off:** it says so, with a button to turn it on.
- **Appliances with their own integration** (LG ThinQ, Home Connect, SmartThings, Miele…): pick any of its entities and the card finds the rest on its device: the programme, the phase in whatever language it comes, the time left (it keeps counting between two readings), errors with their text, and the salt, rinse aid, detergent or softener to refill. The dishwasher's door opens on the card when it opens at home, and the oven shows its temperature on the way to the one you chose, with a warning after three hours on.
- **Both together:** add its plug as `power_entity` for the energy and cost; if the integration stops answering, the card carries on with the plug alone.

```yaml
type: custom:appliance-wow-card
entity: sensor.washing_machine_plug_power
```

| Option | Default | Description |
|---|---|---|
| `entity` | required | The plug's power sensor (W), or any entity of the appliance's own integration |
| `power_entity` | none | The power of its plug (W), next to its own integration: energy, cost and a fallback |
| `color` | white; steel for the dishwasher, black for the oven | Its colour, chosen from the editor's dots, or a CSS colour such as `"#1d1f24"` or `white` |
| `kind` | `auto` | `auto` (from its name), `washer`, `dryer`, `dishwasher`, `oven` |
| `door_entity` | the appliance's own | A door sensor: opening it after the end clears the nudge |
| `price` | the shared one | Price per kWh, instead of the one in the WOW Cards settings |
| `name` | Washing machine, Dryer… | Title |
| `layout` | `auto` | `auto` (the size you give it on a sections dashboard picks the format), `row` (6 × 1), `compact` (6 × 2), `tile` (6 × 3), `wide` (12 × 2), `full` (everything, as tall as it needs); per device with `layout_phone` / `layout_tablet` / `layout_desktop` |
| `tap_action` | `fullscreen` | `fullscreen` (every cycle of the last 7, 30 or 90 days: energy, cost, the last cycle's power and when you run it), `more-info`, `none` |
| `theme` | `auto` | `auto`, `light`, `dark` |
| `animations` | `true` | The drawing at work; off keeps it still |
| `language` | `auto` | `auto` (Home Assistant's), `en`, `es`, `ca`, `de`, `nl`, `zh-Hans` |

### air-wow-card

The air of a room, or of your town. Pick one sensor and the card finds the rest on the same device or in the same room: CO₂, PM2.5, PM10, PM1, VOC, AQI, NO₂, O₃, radon and humidity. The worst of them leads the card, and instead of a list of numbers it tells you what to do.

- **A room that breathes:** behind its window float as many specks as there are particles, the air clouds over as CO₂ builds up, beads run down the glass when it is too humid, and the panes swing open with a breeze when the window sensor opens.
- **How long to air it:** «Open the window for 10 min», from the CO₂ (it halves about every 6 minutes with the window open). With poor air outside, only a short airing.
- **Before it gets stuffy:** «Stuffy at about 23:10», from how fast CO₂ has risen in the last 45 minutes.
- **While airing:** the CO₂ since the window opened («CO₂ 1,400 → 900 ppm»), and «You can close the window» once the air is fresh.
- **Particles, chemicals, radon, humidity:** each with its own advice (the extractor hood, a purifier, mould, dry air).
- **The last 24 hours** as a strip in the colours of each half hour.
- **Without indoor sensors:** pick the sensor of an outdoor station, from integrations such as **WAQI**, **Google Air Quality** or **Sensor.Community**. The card then tells whether this is a good time to air the house or to keep the windows closed, and when the air is usually cleaner («It is usually cleaner at about 15:00», from the last week).

Thresholds: the WHO 2021 guidelines for particles, NO₂ and O₃, 800 / 1,200 / 2,000 ppm for CO₂, the US AQI, and the WHO and EU reference levels for radon.

```yaml
type: custom:air-wow-card
entity: sensor.bedroom_co2
outdoor_entity: sensor.city_pm25
window_entity: binary_sensor.bedroom_window
```

| Option | Default | Description |
|---|---|---|
| `entity` | required | Any air sensor: CO₂, particles, AQI, VOC… The others on its device or room are found by themselves |
| `outdoor_entity` | none | The air outside (PM2.5, PM10 or AQI), so the advice takes it into account |
| `window_entity` | none | The room's window sensor, to follow an airing |
| `place` | `auto` | `auto` (an outdoor station's integration or name), `indoor`, `outdoor` |
| `layout` | `auto` | `auto` (the size you give it on a sections dashboard picks the format), `row` (6 × 1: the value and the advice in one line), `compact` (6 × 2), `tile` (6 × 3, with the advice box), `wide` (12 × 2, the advice beside the value), `full` (everything, as tall as it needs); per device with `layout_phone` / `layout_tablet` / `layout_desktop` |
| `tap_action` | `fullscreen` | `fullscreen` (each measure against its levels over 24 hours, 7 or 30 days, and how much each airing helped), `more-info`, `none` |
| `name` | the room's | Title |
| `theme` | `auto` | `auto`, `light`, `dark` |
| `animations` | `true` | Specks, haze and breeze; off keeps it still |
| `language` | `auto` | `auto` (Home Assistant's), `en`, `es`, `ca`, `de`, `nl`, `zh-Hans` |

### tank-wow-card

Water tanks, rainwater cisterns, heating oil, gas, pellet silos and pools. One level sensor is enough: in %, litres, kilos, or the distance an ultrasonic sensor measures. Instead of a gauge, it tells you how long it lasts and when to act.

- **It fills like a liquid:** each tank has its own drawing (a cistern under its cloud, an oil tank, a propane bottle, a pellet silo where the grains pile up, a pool), and the level rises from empty the first time you see it. The surface only moves while the level changes: ripples and bubbles while it fills, a slow drift while it empties.
- **Days left at your real pace:** from 30 days of history it tells what was used from what came in, and counts the days left («≈ 19 days»).
- **When to order:** for heating oil, gas and pellets, «Order heating oil before 28 Dec», counting the days your supplier takes; «Order heating oil now» when it is late. With a price, what filling it costs («Filling it: 740 L · €777.00»).
- **Refills and rain, spotted by themselves:** «+340 L from the rain · 7 h ago», «+800 L refilled», with a dot on the month's line.
- **Rainwater:** «The tank is full: the next rain will overflow, a good time to water the garden».
- **Pools:** how much it drops a day, and a leak warning when it is more than evaporation.
- **Ultrasonic sensors:** give the distance it reads with the tank empty (the editor shows the reading now) and the card turns it into a level.

```yaml
type: custom:tank-wow-card
entity: sensor.heating_oil_level
capacity: 1000
price: 1.05
```

| Option | Default | Description |
|---|---|---|
| `entity` | required | The level sensor: in %, litres (or m³, gallons), kilos, or a distance |
| `kind` | `auto` | `auto` (from the name and unit), `water`, `rain`, `fuel` (heating oil or diesel), `gas`, `pellets`, `pool` |
| `capacity` | none | When full, in litres (or the sensor's unit, or kilos for pellets). With it you see what is left and what filling it costs |
| `empty_distance` | none | Distance sensors: what it reads with the tank empty |
| `full_distance` | `0` | Distance sensors: what it reads when full (usually 20–30 cm, as level sensors cannot measure right below them) |
| `low` | `20` | Warn below this level, in % |
| `order_days` | `7` | Heating oil, gas and pellets: the days your supplier takes, to tell you in time |
| `price` | none | Heating oil, gas and pellets: price per litre or kilo, for the cost of filling it |
| `currency` | Home Assistant's | Currency code (EUR, USD…) |
| `layout` | `auto` | `auto` (the size you give it on a sections dashboard picks the format), `row` (6 × 1: the level and the advice in one line), `compact` (6 × 2), `tile` (6 × 3, with the advice box), `wide` (12 × 2, the advice beside the level), `full` (everything, with the month's line); per device with `layout_phone` / `layout_tablet` / `layout_desktop` |
| `tap_action` | `fullscreen` | `fullscreen` (the level over 7, 30 or 90 days, what it uses each day and every refill), `more-info`, `none` |
| `name` | the sensor's | Title |
| `theme` | `auto` | `auto`, `light`, `dark` |
| `animations` | `true` | Ripples, bubbles and rain while the level changes; off keeps it still |
| `language` | `auto` | `auto` (Home Assistant's), `en`, `es`, `ca`, `de`, `nl`, `zh-Hans` |

### room-wow-card

A whole room in one card. Pick one of your Home Assistant areas and nothing else: the card finds what is in it (lights, presence and motion sensors, windows and doors, the thermostat, temperature, humidity, power sensors and media players) and leaves out hidden and configuration entities.

- **The room, drawn alive:** it glows with the real colour and brightness of each lamp, someone sits on the sofa while the room is occupied, the window swings open with its sensor, and the radiator warms up while heating. At night the window shows the stars, and the room goes dark when every light is off.
- **What matters now, in a few words:** «Someone is here · 2 lights on», «Empty for 40 min · Lights off». It only speaks up when something is off: «2 lights on and nobody here» after a quarter of an hour, or «Window open with the heating on».
- **A tap on a lamp switches it;** a tap on the room opens its day.
- **Presence that makes sense:** a presence sensor wins over motion (someone sitting still is still there), and a motion sensor counts for 10 minutes after it settles.
- **Light groups** whose lamps are in the room too are left out, so nothing counts twice.

```yaml
type: custom:room-wow-card
area: living_room
```

| Option | Default | Description |
|---|---|---|
| `area` | required | The Home Assistant area (its id or its name) |
| `layout` | `auto` | `auto` (the size you give it on a sections dashboard picks the format), `row` (6 × 1: the temperature and the room's state in one line), `compact` (6 × 2), `tile` (6 × 3, with the lamps), `wide` (12 × 2, the state and the lamps beside the drawing), `full` (everything); per device with `layout_phone` / `layout_tablet` / `layout_desktop` |
| `tap_action` | `fullscreen` | `fullscreen` (the last 24 hours or 7 days: presence, every light, the windows and the climate on one timeline, the temperature and humidity, how long the lights were on with nobody there, the energy used and its cost by tariff period, and everything in the room now), `more-info`, `none` |
| `name` | the area's | Title |
| `theme` | `auto` | `auto`, `light`, `dark` |
| `animations` | `true` | The breeze at an open window and the heat over the radiator; off keeps it still |
| `language` | `auto` | `auto` (Home Assistant's), `en`, `es`, `ca`, `de`, `nl`, `zh-Hans` |

### ev-wow-card

<img src="docs/images/rewind.gif" alt="The fullscreen view of the car going back over two days: trips, a charge at night and the car parked" width="420">

An electric car and its charger. Pick the car's battery level and nothing else: the card finds the rest of the car on its device (range, charging state, charge limit, doors, windows, boot, tyres, lock, sentry mode, temperatures, odometer) and the charger on its own (the one device with a plug or charging sensor and a power sensor). It works with any integration, Tesla, Kia, Volkswagen, Renault… and any charger, V2C, Wallbox, easee, Zaptec…

- **The car, drawn alive:** an illustrated electric saloon, SUV or compact in **your car's colour**, with its glass roof, seats, lights and wheels. The battery shows through the floor, twelve cells lit up to its level, with a mark at the charge limit. While it charges, energy runs down the cable, faster with more kilowatts: **green** when most of it comes from your solar panels, **blue** in off-peak hours and **amber** from the grid. A ring of light on the charger shows the level too. A door, the bonnet, the boot or a window left open is drawn open, and a soft tyre turns orange.
- **What matters now:** the charging power, at the top right and in the colour of the energy («⚡ 7.1 kW»), «+49 km/h», «90 % at 06:58», what this charge has cost so far and how much came from the sun. Parked, when it would be full if you plug it in, or in the next off-peak hours with a time-of-use tariff.
- **It warns** about an open door, boot or window, low tyre pressure, and the car left unlocked with nobody inside.
- **The nerd view** (tap): every charge with its energy, peak power, cost and the battery and range it gained, **split by where it came from**: the sun, the home battery and the grid, in which tariff period and at what price; the battery over time, when it charged and how much each day; kilometres driven, kWh per 100 km, cost per 100 km and **what the same kilometres would have cost in petrol**; the temperature inside and outside and the pressure of each tyre over time, when the car reports them; and charging controls.
- **Controls that never fire by accident:** charge now or stop, the charge limit and the charger's current, only in the full view and each with a second tap to confirm. Never doors or the boot.

```yaml
type: custom:ev-wow-card
entity: sensor.my_car_battery_level
```

| Option | Default | Description |
|---|---|---|
| `entity` | required | The car's battery level (%); the rest of the car is found on its device |
| `charger` | found on its own | Any entity of the charger, when there is more than one or it is not found |
| `power_meter` | the charger's | A power sensor that shows the charge live. It decides at once whether the car is charging, however long ago the car last reported; without a meter, the car's and the charger's own state count |
| `battery_discharge_entity` | – | The home battery's discharging power, to tell how much of each charge came from it |
| `battery_power_entity`, `battery_power_invert` | –, `false` | The same with a single signed sensor (+ charging); `battery_power_invert` turns the sign |
| `battery_price` | the off-peak price | What a kWh from the home battery is worth |
| `body` | `auto` | The car that is drawn: `saloon` (like a Model 3), `suv` (like a Model Y) or `compact` (any electric car). `auto` recognises a Tesla by its device, draws other makes as the compact and starts from the saloon |
| `color` | grey | The car's paint, chosen from the editor's dots, or a CSS colour such as `"#1d3a6e"` or `white` |
| `fuel_consumption` | `6` | Litres per 100 km of the petrol car to compare with |
| `fuel_price` | `1.55` | Petrol price per litre, in your currency |
| `battery_capacity` | estimated | Usable battery in kWh, for the «full at» time when the car does not say it; estimated from the range |
| `charge_power` | `7` | Charging power in kW, for the same estimate while it is not charging |
| `layout` | `auto` | `auto` (the size you give it on a sections dashboard picks the format), `row` (6 × 1), `compact` (6 × 2), `tile` (6 × 3), `wide` (12 × 2), `full` (everything); per device with `layout_phone` / `layout_tablet` / `layout_desktop` |
| `tap_action` | `fullscreen` | `fullscreen` (the last 24 hours, 7 or 30 days: charges, battery, costs, petrol, tyres and controls), `more-info`, `none` |
| `name` | the car's | Title |
| `theme` | `auto` | `auto`, `light`, `dark` |
| `animations` | `true` | Energy running down the cable and over the battery; off keeps it still |
| `language` | `auto` | `auto` (Home Assistant's), `en`, `es`, `ca`, `de`, `nl`, `zh-Hans` |

The electricity price comes from the WOW Cards settings (fixed, time-of-use or a sensor); charging from the sun counts as free. The sun a charge gets is what your panels make once the rest of the home is served, when the charger measures the home; without that measurement, all they make. The home battery follows the same rule, the home first, and the grid gives the rest: it is worked out from the power readings, minute by minute (hour by hour over 30 days).

### fridge-wow-card

Your fridge, drawn in 3D as the one at home: a combi, a side by side or one with the freezer on top, in its own colour. Pick any of its entities and nothing else: the card finds the rest on its device (doors, temperatures, express and eco modes).

- **It opens when you open it:** the door swings, the light comes on over the food and a breath of cold air falls out. With a sensor on each door, each opens on its own.
- **It warns** when the door has been open too long, when a thermometer inside stays too warm for an hour, when today it uses clearly more energy than on the last days at the same hour, and when the fridge stops answering.
- **Express freezing** grows ice crystals over the freezer's door.
- **What today costs**, next to its energy, when it has a meter and the WOW Cards settings know your electricity price.
- **The fullscreen view** (tap) changes the temperatures, within the range the appliance allows, and its modes; and tells the last 24 hours, 7 or 30 days: how many times it was opened and when, the longest openings, and, with its power or energy, what it used, what it cost, a day and a year, and how much was peak, standard or off-peak.
- **It does not pretend.** Many fridges report the temperature they were *set* to, not a measured one, and the card says which it is. Some integrations (SmartThinQ among them) only ask the door every few minutes: openings are not counted then. A contact sensor on the door, or a thermometer inside, solves each.

```yaml
type: custom:fridge-wow-card
entity: climate.my_fridge
model: side
color: "#1d1f24"
```

| Option | Default | Description |
|---|---|---|
| `entity` | required | Any entity of the fridge; the rest is found on its device |
| `model` | `auto` | The fridge that is drawn: `combi` (freezer below), `side` (side by side) or `top` (freezer on top). `auto` reads the maker's model code when there is one and starts from the combi |
| `color` | steel | Its colour, chosen from the editor's dots, or a CSS colour such as `"#1d1f24"` or `white` |
| `dispenser` | `true` | Water and ice in the door, on the side by side |
| `door_entity`, `freezer_door_entity` | the fridge's own | Contact sensors on the doors |
| `door_minutes` | `3` | Minutes with the door open before it warns |
| `temperature_entity`, `freezer_temperature_entity` | the fridge's own | Thermometers inside, shown as measured |
| `power_entity` | the fridge's own | Its power, for example from a smart plug |
| `energy_entity` | from the power | An energy meter (kWh) for the fridge alone |
| `layout` | `auto` | `auto` (the size you give it on a sections dashboard picks the format), `row` (6 × 1), `compact` (6 × 2), `tile` (6 × 3), `wide` (12 × 2), `full` (everything); per device with `layout_phone` / `layout_tablet` / `layout_desktop` |
| `tap_action` | `fullscreen` | `fullscreen`, `more-info`, `none` |
| `name` | the fridge's | Title |
| `theme` | `auto` | `auto`, `light`, `dark` |
| `animations` | `true` | The doors, the cold air and the ice; off keeps it still |
| `language` | `auto` | `auto` (Home Assistant's), `en`, `es`, `ca`, `de`, `nl`, `zh-Hans` |

The electricity price comes from the WOW Cards settings.

### vacuum-wow-card

Your home in 3D, with the robot vacuum going round it and the floor getting clean behind it. Pick the vacuum entity and nothing else: the card finds the rest on its device (map, rooms, tanks, dust bag, parts, base).

- **It says what to do when it stops**, not a code: free it, fill the clean water, empty the dirty water, change the dust bag, clean the brush. The whole card changes colour, in every format, and the most urgent goes first.
- **Messages on your phone** for the same things, turned on from the fullscreen view: see [Alerts and actions](#alerts-and-actions).
- **The home is yours.** Walls, floors and furniture come from the robot's own map. A copy is kept in Home Assistant, so the plan is still there when the robot does not give it. Without a map, the card draws a home with the names of your rooms, and says so.
- **Touch the rooms** on the plan to clean only those (Dreame and Roborock).
- **What was not cleaned is in grey**: the rooms left out of the clean and, with Dreame, the ones it could not get into, with the reason. Going across a room does not count as cleaning it.
- **Its trail is still there when you come back** from another dashboard, with what it did meanwhile when the live map of dreame-vacuum shows the path.
- **The fullscreen view** (tap) tells the last 7 or 30 days: square metres a day, how long a clean takes, the ones it could not finish, when each room was last cleaned, what is left of each part, with a button to set it back to 100 %, and the buttons of the base.

```yaml
type: custom:vacuum-wow-card
entity: vacuum.my_robot
```

| Option | Default | Description |
|---|---|---|
| `entity` | required | The vacuum; the rest is found on its device |
| `color` | `white` | The robot and its base: `white` or `black` |
| `rotation` | `auto` | Turns the plan: `0`, `90`, `180` or `270`. `auto` lays it on its long side |
| `map_entity` | the robot's own | A camera with the map, when it is not on the same device |
| `power_entity` | – | Power of the base, for example from a smart plug: adds what it uses and costs |
| `energy_entity` | from the power | An energy meter (kWh) for the base alone |
| `layout` | `auto` | `auto` (the size you give it on a sections dashboard picks the format), `mini` (3 × 2), `row` (6 × 1), `compact` (6 × 2), `tile` (6 × 4), `wide` (12 × 2), `panel` (12 × 5, for a tablet), `full` (everything); per device with `layout_phone` / `layout_tablet` / `layout_desktop` |
| `tap_action` | `fullscreen` | `fullscreen`, `more-info`, `none` |
| `name` | the robot's | Title |
| `theme` | `auto` | `auto`, `light`, `dark` |
| `animations` | `true` | The robot's movement; off makes it jump from place to place |
| `language` | `auto` | `auto` (Home Assistant's), `en`, `es`, `ca`, `de`, `nl`, `zh-Hans` |

How much it shows depends on the integration. With [dreame-vacuum](https://github.com/Tasshack/dreame-vacuum) it has everything above. Any other vacuum gets its state, battery, controls and history, and its map when it comes as a camera with the rooms in its attributes.

### wow-badge

Badges for the top of a view and for section headings that draw what they show, instead of a grey pill with an icon:

- **A battery** fills in its colour and turns orange and then red as it runs low; with `charging_entity`, a bolt shows while it charges.
- **A temperature** takes the colour of its scale, the same as the temperature card: a room, the outdoors and hot water each read differently («22 °C» is comfortable indoors and mild outdoors).
- **Power** pulses faster the more it draws, reads kW from a kilowatt («2.54 kW») and turns green while it is exported.
- **Humidity** fills a drop, **a range** in km drives a small car, **current and voltage** draw a wave, and **doors, windows and motion** glow while they are on.
- **The last 24 hours** are drawn faintly behind the value, with an arrow when it rose or fell in the last hour.
- **A tap** opens its fullscreen view: the history of 24 hours, 7 or 30 days, with its lowest, highest and average, and how long it was at each value; for a heated tank or room, how many times it warmed up and how fast it cools; for power and energy, the cost by tariff period (or, for something that switches, when and how long it was on).

In a view's badges it is a pill; in a section heading's badges it is drawn inline, like Home Assistant's own.

```yaml
badges:
  - type: custom:wow-badge
    entity: sensor.car_battery
    charging_entity: binary_sensor.car_charging
```

| Option | Default | Description |
|---|---|---|
| `entity` | required | Any entity |
| `kind` | `auto` | The drawing: `battery`, `temperature`, `humidity`, `power`, `energy`, `electric`, `distance`, `binary`, `value`; automatic from the device class and unit |
| `name` | entity name | Name, shown with `show_name` |
| `show_name` | `false` | The name above the value |
| `icon` | – | Home Assistant's icon instead of the drawing |
| `graph` | `true` | The last 24 hours behind the value |
| `charging_entity` | – | A sensor that says the battery is charging |
| `color` | `auto` | `blue`, `green`, `yellow`, `amber`, `red`, `pink`, `teal`, `violet`, `grey` or `#hex` |
| `spacing` | `0` | Extra space on the right, in pixels; negative (down to `-8`) brings the next badge closer |
| `tap_action` | `fullscreen` | `fullscreen`, `more-info`, `none` |
| `theme` | `auto` | `auto`, `light`, `dark` |
| `animations` | `true` | Off keeps the drawings still |
| `language` | `auto` | `auto` (Home Assistant's), `en`, `es`, `ca`, `de`, `nl`, `zh-Hans` |

From its fullscreen view you can also change what it shows: a slider or a box for `number`, a list for `select`, and a switch or a button for the entities that have one.


## Quality you can check

Every change and every release goes through automatic checks on GitHub. If one fails, nothing is published:

- **Security.** Every card is rendered with entity names that try to inject code (HTML tags and quotes, also in the fullscreen views). Static analysis (ESLint security rules and GitHub CodeQL) runs on every change, and the number of places that build HTML from data can only go down.
- **Battery.** CPU use of every card is measured at rest and while Home Assistant sends 10 unrelated updates per second.
- **Weight.** Each card has a size budget; the loader that every dashboard downloads must stay under 6 KB.
- **Real Home Assistant.** Every night all 29 cards and the settings card are loaded in the current stable **and beta** Home Assistant, so breaking changes are caught before you update.
- **Light and dark.** Every card is rendered in both themes, with screenshots in the test report.
- **Accessibility.** Every card, in both themes and in its fullscreen view, is checked with axe for serious and critical problems (controls inside controls, missing names, keyboard access, contrast). The ones still open are listed in `tests/known-issues.json`.
- **Provenance.** Release files are signed with GitHub build provenance: `gh attestation verify wow-cards.js -R wowsomelabs/ha-wow-cards`. Each release also carries the signed bundle (`wow-cards-vX.Y.Z.sigstore.json`) for offline checks.

Known issues that are being worked on are listed openly in [`tests/known-issues.json`](tests/known-issues.json).

## Troubleshooting

- **"Custom element doesn't exist" right after updating:** reload the page. In the companion app: *App settings → Debugging → Reset frontend cache*.
- **A card says it couldn't load:** same as above; it happens when the browser keeps an old copy during an update.
- **You manage dashboard resources in YAML:** the Marketplace can't add the resource for you. Add `/local/community/ha-wow-cards/wow-cards.js` (type `module`) yourself.
- **A card inside an unusual custom container doesn't appear:** use `wow-cards-all.js` as the resource instead of `wow-cards.js`. It loads every card up front.

## Support the project

WOW Cards are free and will stay free. If they made your dashboard better:

- ⭐ **Star the repo.** It helps other people find it.
- ☕ **[Support us on Ko-fi](https://ko-fi.com/wowsomelabs)**, one-off.
- ❤️ **[Become a GitHub Sponsor](https://github.com/sponsors/wowsomelabs)**, monthly.

## Contributing

Bug reports and ideas are welcome in [Issues](https://github.com/wowsomelabs/ha-wow-cards/issues). To work on the code, see [CONTRIBUTING.md](CONTRIBUTING.md). Security problems: please report them privately, see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
