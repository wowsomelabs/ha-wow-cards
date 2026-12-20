/*
 * What the migrator should propose for an entity, decided only from what Home Assistant knows about it:
 * domain, device class, unit and the integration's translation_key. Never from its name, so the answer
 * does not change with the language of the house or with the names its owner picked.
 *
 * Returns the list of acceptable answers. `null` in the list means "no WOW card" is acceptable; "skip:energy"
 * means it should be listed as skipped with the energy explanation. `undefined` means the bench does not score
 * the entity (the right answer is not knowable from the registry alone).
 */
const POWER_UNITS = ["W", "kW", "MW"];
const TEMP_UNITS = ["°C", "°F"];
const ENERGY_UNITS = ["Wh", "kWh", "MWh", "GWh"];

// state of health of a battery, as integrations name it
const SOH_KEY = /(^|_)(soh|state_of_health|battery_health)(_|$)/;

export function expected(e) {
  const { domain, dc, unit, key = "" } = e;
  switch (domain) {
    case "climate":
    case "water_heater":
      return ["climate-wow-card"];
    case "weather":
      return ["weather-wow-card"];
    case "alarm_control_panel":
      return ["alarm-wow-card"];
    case "light":
      return ["light-wow-card"];
    case "cover":
      return ["garage", "gate", "door"].includes(dc) ? ["door-wow-card"] : ["cover-wow-card"];
    case "scene":
      return ["scene-wow-card"];
    case "switch":
      // a switch may well drive a lamp, but only its owner knows: a low-confidence light is acceptable
      return ["control-wow-button", "light-wow-card~low"];
    case "fan":
    case "siren":
    case "humidifier":
    case "button":
      return ["control-wow-button"];
    case "binary_sensor":
      if (dc === "door" || dc === "garage_door") return ["door-wow-card"];
      // "opening" is any opening: a door, but also a mailbox or a fridge
      if (dc === "opening") return /door|gate|garage/.test(key) ? ["door-wow-card", "door-wow-card~low"] : ["door-wow-card~low", null];
      // smoke, CO, gas and heat detectors have their own card
      if (["smoke", "carbon_monoxide", "gas", "heat"].includes(dc)) return ["safety-wow-card"];
      // and so do leak sensors
      if (dc === "moisture") return ["water-wow-card"];
      return [null];
    case "sensor":
      if (SOH_KEY.test(key) && (unit === "%" || !unit)) return ["battery-health-wow-card"];
      // water and gas meters
      if (dc === "water" || dc === "gas") return ["meter-wow-card"];
      // air quality: CO₂, particles, AQI, VOC, NO₂ and ozone
      if (["carbon_dioxide", "pm25", "pm10", "pm1", "aqi", "volatile_organic_compounds", "volatile_organic_compounds_parts", "nitrogen_dioxide", "ozone"].includes(dc)) return ["air-wow-card"];
      // a tank's stored volume
      if (dc === "volume_storage") return ["tank-wow-card"];
      // a power sensor may be the plug of a washing machine or an oven, which only its name tells: either card is right
      if (dc === "power" || POWER_UNITS.includes(unit)) return /produc|return|export|generat/.test(key) ? ["energy-wow-card"] : ["energy-wow-card", "appliance-wow-card"];
      // a temperature difference (kelvin, "temperature_delta") is not a room or water temperature
      if (dc === "temperature" || (!dc && TEMP_UNITS.includes(unit))) return ["temperature-wow-card"];
      if (dc === "battery") return ["battery-wow-card", "battery-wow-card~low"];
      if (dc === "energy" || ENERGY_UNITS.includes(unit)) return ["skip:energy"];
      return [null];
    default:
      // lock, valve, vacuum, lawn mower, media player: no WOW card yet
      return [null];
  }
}
