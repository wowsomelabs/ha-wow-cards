"""Past history for the test Home Assistant, so cards show a real day from the first minute.

On the first start it writes three days of states and thirty days of hourly statistics for the
lab entities. The curves are the same ones the template sensors in configuration.yaml follow
live, so the past joins the present without a jump. States go straight to the recorder queue,
not through the event bus, so automations and the thermostat never see them.
"""

from __future__ import annotations

import math
from datetime import datetime, timedelta
from pathlib import Path

from homeassistant.components.recorder import get_instance
from homeassistant.components.recorder.models import StatisticData, StatisticMeanType, StatisticMetaData
from homeassistant.components.recorder.statistics import async_import_statistics
from homeassistant.const import EVENT_HOMEASSISTANT_STARTED, EVENT_STATE_CHANGED
from homeassistant.core import Event, HomeAssistant, State
from homeassistant.util import dt as dt_util

DOMAIN = "wow_lab"
DAYS = 3
STATS_DAYS = 30
STEP = timedelta(minutes=5)


def hours(t: datetime) -> float:
    return t.hour + t.minute / 60


def clouds(t: datetime) -> float:
    """A different sky each day, between 0.55 and 1."""
    return 0.775 + 0.225 * math.sin(t.timetuple().tm_yday * 1.7)


def solar(t: datetime) -> float:
    h = hours(t)
    return round(3200 * math.sin(math.pi * (h - 7) / 12) * clouds(t)) if 7 < h < 19 else 0


def house(t: datetime) -> float:
    h = hours(t)
    g = lambda c, w, a: a * math.exp(-(((h - c) / w) ** 2))  # noqa: E731
    return round(300 + g(8, 1, 500) + g(14, 1.5, 600) + g(21, 1.5, 900))


def battery_power(t: datetime) -> float:
    h = hours(t)
    if 9 <= h < 16:
        return round(1600 * math.sin(math.pi * (h - 9) / 7) * clouds(t))
    return -450 if h >= 18 or h < 7 else 0


def battery_soc(t: datetime) -> float:
    h = hours(t)
    if h < 7:
        return round(40 - 15 * (h + 6) / 13)
    if h < 9:
        return 25
    if h < 16:
        return round(25 + 65 * (h - 9) / 7)
    if h < 18:
        return 90
    return round(90 - 50 * (h - 18) / 6)


def temperature(t: datetime) -> float:
    return round(20.5 + 1.5 * math.sin(math.pi * (hours(t) - 9) / 12), 1)


# A washing machine cycle at 10:00 each day, as a real plug sees it (watts, minutes): it heats the water,
# washes, spins hard and then waits on standby with the laundry inside until someone switches it off.
WASH = [(60, 5), (1950, 5), (110, 40), (260, 5), (1220, 20), (35, 10), (8, 25)]


def washer(t: datetime) -> float:
    m = (t - t.replace(hour=10, minute=0)).total_seconds() / 60
    for w, d in WASH:
        if 0 <= m < d:
            return w
        m -= d
    return 0


def bedroom_co2(t: datetime) -> float:
    """Someone sleeps with the door closed from 23:00, the window opens at 7:30, the room is empty by day."""
    h = hours(t)
    if h >= 23:
        return round(650 + 110 * (h - 23))
    if h < 7.5:
        return round(760 + 100 * h)
    if h < 8:
        return round(1510 - 2000 * (h - 7.5))
    if h < 19:
        return 480
    return round(480 + 50 * (h - 19))


def city_pm25(t: datetime) -> float:
    """Traffic: dirtier air in the morning and evening rush, cleanest in the afternoon."""
    h = hours(t)
    return round(14 + 30 * math.exp(-((h - 9) ** 2) / 3) + 34 * math.exp(-((h - 20.5) ** 2) / 4) - 6 * math.exp(-((h - 15) ** 2) / 2))


# The tanks count back from the moment the history is written, so the past ends where the sliders start.
ANCHOR: list[datetime] = []


def ago(t: datetime) -> float:
    return (ANCHOR[0] - t).total_seconds() / 86400 if ANCHOR else 0


def oil_level(t: datetime) -> float:
    """1000 L of heating oil, 14 L a day, refilled with 550 L 24 days ago."""
    d = ago(t)
    return round(26 + 1.4 * d - (55 if d >= 24 else 0), 1)


def rain_volume(t: datetime) -> float:
    """A 5000 L cistern that waters the garden (60 L a day); rain last night and 12 days ago."""
    d = ago(t)
    return round(3200 + 60 * d - (340 if d >= 8 / 24 else 0) - (1500 if d >= 12 else 0))


def pellets(t: datetime) -> float:
    """A pellet stove burns 18 kg a day; 700 kg delivered 20 days ago."""
    d = ago(t)
    return round(420 + 18 * d - (700 if d >= 20 else 0))


NUMERIC = {
    "sensor.solar_power": solar,
    "sensor.house_consumption": house,
    "sensor.battery_power": battery_power,
    "sensor.battery_soc": battery_soc,
    "sensor.living_room_temperature": temperature,
    "sensor.washing_machine_plug_power": washer,
    "sensor.bedroom_co2": bedroom_co2,
    "sensor.city_air_pm2_5_outdoor": city_pm25,
    "sensor.heating_oil_level": oil_level,
    "sensor.rainwater_cistern": rain_volume,
    "sensor.pellet_silo": pellets,
}


def changes(day: datetime) -> list[tuple[datetime, str, str, dict]]:
    """A normal day at home: blind up and down, the lamp in the evening, the garage, Alex out."""
    at = lambda h, m=0: day.replace(hour=h, minute=m)  # noqa: E731
    return [
        (at(7, 40), "cover.office_blind", "open", {"current_position": 100}),
        (at(21, 30), "cover.office_blind", "closed", {"current_position": 0}),
        (at(19, 50), "light.living_room_lamp", "on", {}),
        (at(23, 40), "light.living_room_lamp", "off", {}),
        (at(8, 15), "binary_sensor.garage_door", "on", {}),
        (at(8, 17), "binary_sensor.garage_door", "off", {}),
        (at(18, 5), "binary_sensor.garage_door", "on", {}),
        (at(18, 7), "binary_sensor.garage_door", "off", {}),
        (at(8, 16), "person.alex", "not_home", {}),
        (at(18, 6), "person.alex", "home", {}),
        (at(20, 0), "alarm_control_panel.home", "disarmed", {}),
        (at(23, 55), "alarm_control_panel.home", "armed_home", {}),
    ]


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    # Two phones that keep what they are told as events, for tests/ha-smoke/alerts.mjs.
    for phone in ("mobile_app_ana_phone", "mobile_app_kitchen_tablet"):
        hass.services.async_register("notify", phone, lambda call, phone=phone: hass.bus.fire("wow_lab_message", {"phone": phone, **call.data}))

    marker = Path(hass.config.path(".wow_lab_history"))

    async def fill(_event: Event) -> None:
        if marker.exists():
            return
        recorder = get_instance(hass)
        now = dt_util.now().replace(second=0, microsecond=0)
        ANCHOR[:] = [now]
        start = now - timedelta(days=DAYS)

        def record(entity_id: str, value: str, attrs: dict, when: datetime) -> None:
            state = State(entity_id, value, attrs, last_changed=when, last_updated=when, last_reported=when)
            recorder.queue_task(Event(EVENT_STATE_CHANGED, {"entity_id": entity_id, "old_state": None, "new_state": state}, time_fired_timestamp=when.timestamp()))

        def attrs_of(entity_id: str, extra: dict | None = None) -> dict:
            cur = hass.states.get(entity_id)
            return {**(dict(cur.attributes) if cur else {}), **(extra or {})}

        for entity_id, curve in NUMERIC.items():
            attrs, t, last = attrs_of(entity_id), start, None
            while t < now:
                v = curve(t)
                if v != last:
                    record(entity_id, str(v), attrs, t)
                    last = v
                t += STEP

        events = sorted(e for d in range(DAYS + 1) for e in changes(start + timedelta(days=d)) if start <= e[0] < now)
        for when, entity_id, value, extra in events:
            record(entity_id, value, attrs_of(entity_id, extra), when)

        # Hourly statistics, so week and month views have data too.
        first = (now - timedelta(days=STATS_DAYS)).replace(minute=0)
        for entity_id, curve in NUMERIC.items():
            cur = hass.states.get(entity_id)
            unit = cur.attributes.get("unit_of_measurement") if cur else None
            rows = []
            hour = first
            while hour < now.replace(minute=0):
                vals = [curve(hour + timedelta(minutes=m)) for m in range(0, 60, 5)]
                rows.append(StatisticData(start=hour, mean=sum(vals) / len(vals), min=min(vals), max=max(vals)))
                hour += timedelta(hours=1)
            meta = StatisticMetaData(
                mean_type=StatisticMeanType.ARITHMETIC, has_sum=False, name=None, source="recorder",
                statistic_id=entity_id, unit_class=None, unit_of_measurement=unit,
            )
            async_import_statistics(hass, meta, rows)

        await hass.async_add_executor_job(marker.write_text, now.isoformat())

    hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STARTED, fill)
    return True
